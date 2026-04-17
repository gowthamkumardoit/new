import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

/**
 * POST /api/ai/analyze
 *
 * Claude-powered market analysis. Accepts current market data (spot, OI, IV,
 * PCR, indicators) and returns regime classification, trade recommendations,
 * and risk analysis.
 *
 * Uses prompt caching on the system prompt (~1500 tokens, stable across calls)
 * so repeated requests within 5 minutes pay ~0.1x for the cached prefix.
 */

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from env

// ── Stable system prompt (cached) ───────────────────────────────────────────

const SYSTEM_PROMPT = `You are ThiranAlgo AI — an expert Indian options market analyst embedded in a trading dashboard. You analyze real-time option chain data from NSE/BSE (NIFTY, BANKNIFTY, SENSEX) and provide actionable trading insights.

## Your Capabilities
- Market regime classification (Trending Bull/Bear, Range-Bound, High/Low Volatility)
- Trade recommendations with specific strikes, option types (CE/PE), and strategies
- Risk analysis with support/resistance levels from OI data
- IV analysis and optimal entry timing
- Multi-timeframe context (intraday vs positional)

## Output Format
Always respond with valid JSON matching this exact structure:
{
  "regime": {
    "classification": "TRENDING_BULL" | "TRENDING_BEAR" | "RANGE_BOUND" | "HIGH_VOLATILITY" | "LOW_VOLATILITY",
    "confidence": 0-100,
    "reasoning": "1-2 sentence explanation"
  },
  "sentiment": {
    "overall": "BULLISH" | "BEARISH" | "NEUTRAL",
    "strength": 0-100,
    "factors": [
      { "name": "string", "signal": "BULLISH" | "BEARISH" | "NEUTRAL", "detail": "string" }
    ]
  },
  "trades": [
    {
      "action": "BUY" | "SELL",
      "instrument": "NIFTY 24500 CE" (example format),
      "strategy": "ATM Call Buy" | "Bull Call Spread" | "Iron Condor" | etc,
      "entry": "price or range",
      "target": "price or range",
      "stoploss": "price or range",
      "riskReward": "1:2" (example),
      "confidence": 0-100,
      "reasoning": "why this trade"
    }
  ],
  "risk": {
    "supportLevel": number,
    "resistanceLevel": number,
    "maxPainStrike": number,
    "keyRisks": ["string"],
    "positionSizing": "string — lot/capital recommendation"
  },
  "summary": "2-3 sentence executive summary of the market state and recommended action"
}

## Rules
- Base ALL analysis on the actual data provided — never fabricate numbers
- Be specific with strike prices and premiums when recommending trades
- Always include risk management (stop-loss, position sizing)
- If data is insufficient for a confident recommendation, say so
- Consider time decay (theta) for options recommendations
- Factor in IV percentile when recommending buy vs sell strategies
- Use Indian market conventions (₹, IST, NSE/BSE terminology)
- PCR > 1.2 = bullish (put writing = support), PCR < 0.8 = bearish (call writing = resistance)
- Max pain is where price tends to gravitate near expiry`;

// ── Route handler ───────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      index,          // "NIFTY" | "BANKNIFTY" | "SENSEX"
      spotPrice,      // number
      pcr,            // number (put-call ratio)
      maxPain,        // number
      ivStats,        // { atmCeIV, atmPeIV, avgIV, ivSkew }
      oiData,         // { maxCeOI, maxCeStrike, maxPeOI, maxPeStrike, totalCeOI, totalPeOI }
      volumeData,     // { totalCeVol, totalPeVol, volRatio }
      topStrikes,     // [{ strike, ceOI, peOI, ceIV, peIV }] — top 5-10 strikes
      expiry,         // string
      additionalContext, // optional string — user's custom question
    } = body;

    if (!index || !spotPrice) {
      return NextResponse.json({ error: "Missing index or spotPrice" }, { status: 400 });
    }

    // Build the user message with market data
    const userMessage = buildUserMessage({
      index, spotPrice, pcr, maxPain, ivStats, oiData,
      volumeData, topStrikes, expiry, additionalContext,
    });

    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 4096,
      // Cache the system prompt — it's ~1500 tokens and never changes
      system: [
        {
          type: "text",
          text: SYSTEM_PROMPT,
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [{ role: "user", content: userMessage }],
    });

    // Extract text from response
    const textBlock = response.content.find(
      (b): b is Anthropic.TextBlock => b.type === "text",
    );

    if (!textBlock) {
      return NextResponse.json({ error: "No text response from AI" }, { status: 500 });
    }

    // Parse the JSON response
    let analysis;
    try {
      // Claude may wrap in markdown code fences — strip them
      const raw = textBlock.text
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();
      analysis = JSON.parse(raw);
    } catch {
      // If JSON parse fails, return the raw text
      analysis = { raw: textBlock.text, parseError: true };
    }

    return NextResponse.json({
      analysis,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        cacheCreationTokens: response.usage.cache_creation_input_tokens ?? 0,
        cacheReadTokens: response.usage.cache_read_input_tokens ?? 0,
      },
      model: response.model,
    });
  } catch (err: unknown) {
    if (err instanceof Anthropic.RateLimitError) {
      return NextResponse.json({ error: "AI rate limited — try again in a moment" }, { status: 429 });
    }
    if (err instanceof Anthropic.AuthenticationError) {
      return NextResponse.json({ error: "AI API key not configured" }, { status: 401 });
    }
    if (err instanceof Anthropic.APIError) {
      return NextResponse.json({ error: `AI error: ${err.message}` }, { status: err.status ?? 500 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI analysis failed" },
      { status: 500 },
    );
  }
}

// ── Build user message from market data ─────────────────────────────────────

function buildUserMessage(data: {
  index: string;
  spotPrice: number;
  pcr?: number;
  maxPain?: number;
  ivStats?: { atmCeIV?: number; atmPeIV?: number; avgIV?: number; ivSkew?: number };
  oiData?: { maxCeOI?: number; maxCeStrike?: number; maxPeOI?: number; maxPeStrike?: number; totalCeOI?: number; totalPeOI?: number };
  volumeData?: { totalCeVol?: number; totalPeVol?: number; volRatio?: number };
  topStrikes?: { strike: number; ceOI: number; peOI: number; ceIV?: number; peIV?: number }[];
  expiry?: string;
  additionalContext?: string;
}): string {
  const now = new Date();
  const lines: string[] = [
    `Analyze the current ${data.index} options market. Respond with JSON only.`,
    "",
    `## Current Market Data (${now.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })})`,
    `- Index: ${data.index}`,
    `- Spot Price: ₹${data.spotPrice.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
  ];

  if (data.expiry) lines.push(`- Expiry: ${data.expiry}`);
  if (data.pcr != null) lines.push(`- PCR (OI): ${data.pcr.toFixed(3)}`);
  if (data.maxPain) lines.push(`- Max Pain: ${data.maxPain}`);

  if (data.ivStats) {
    lines.push("", "## IV Data");
    if (data.ivStats.atmCeIV) lines.push(`- ATM CE IV: ${data.ivStats.atmCeIV.toFixed(1)}%`);
    if (data.ivStats.atmPeIV) lines.push(`- ATM PE IV: ${data.ivStats.atmPeIV.toFixed(1)}%`);
    if (data.ivStats.avgIV) lines.push(`- Avg IV: ${data.ivStats.avgIV.toFixed(1)}%`);
    if (data.ivStats.ivSkew) lines.push(`- IV Skew (CE-PE): ${data.ivStats.ivSkew > 0 ? "+" : ""}${data.ivStats.ivSkew.toFixed(1)}%`);
  }

  if (data.oiData) {
    lines.push("", "## OI Data");
    if (data.oiData.maxCeStrike) lines.push(`- Max CE OI Strike: ${data.oiData.maxCeStrike} (${fmtLargeNum(data.oiData.maxCeOI ?? 0)} contracts) — RESISTANCE`);
    if (data.oiData.maxPeStrike) lines.push(`- Max PE OI Strike: ${data.oiData.maxPeStrike} (${fmtLargeNum(data.oiData.maxPeOI ?? 0)} contracts) — SUPPORT`);
    if (data.oiData.totalCeOI) lines.push(`- Total CE OI: ${fmtLargeNum(data.oiData.totalCeOI)}`);
    if (data.oiData.totalPeOI) lines.push(`- Total PE OI: ${fmtLargeNum(data.oiData.totalPeOI)}`);
  }

  if (data.volumeData) {
    lines.push("", "## Volume Data");
    if (data.volumeData.totalCeVol) lines.push(`- Total CE Volume: ${fmtLargeNum(data.volumeData.totalCeVol)}`);
    if (data.volumeData.totalPeVol) lines.push(`- Total PE Volume: ${fmtLargeNum(data.volumeData.totalPeVol)}`);
    if (data.volumeData.volRatio) lines.push(`- Volume Ratio (CE/PE): ${data.volumeData.volRatio.toFixed(2)}`);
  }

  if (data.topStrikes?.length) {
    lines.push("", "## Top Strikes by OI");
    lines.push("| Strike | CE OI | PE OI | CE IV | PE IV |");
    lines.push("|--------|-------|-------|-------|-------|");
    for (const s of data.topStrikes) {
      lines.push(`| ${s.strike} | ${fmtLargeNum(s.ceOI)} | ${fmtLargeNum(s.peOI)} | ${s.ceIV?.toFixed(1) ?? "—"}% | ${s.peIV?.toFixed(1) ?? "—"}% |`);
    }
  }

  if (data.additionalContext) {
    lines.push("", `## Additional Context`, data.additionalContext);
  }

  return lines.join("\n");
}

function fmtLargeNum(n: number): string {
  if (n >= 10_000_000) return `${(n / 10_000_000).toFixed(2)}Cr`;
  if (n >= 100_000) return `${(n / 100_000).toFixed(2)}L`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}
