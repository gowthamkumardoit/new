/**
 * AI Market Analysis — types and frontend hook
 *
 * Calls POST /api/ai/analyze with current market data from the OC analytics
 * page and returns structured Claude analysis.
 */

import { useState, useCallback } from "react";

// ── Response types ──────────────────────────────────────────────────────────

export interface AIRegime {
  classification: "TRENDING_BULL" | "TRENDING_BEAR" | "RANGE_BOUND" | "HIGH_VOLATILITY" | "LOW_VOLATILITY";
  confidence: number;
  reasoning: string;
}

export interface AISentimentFactor {
  name: string;
  signal: "BULLISH" | "BEARISH" | "NEUTRAL";
  detail: string;
}

export interface AISentiment {
  overall: "BULLISH" | "BEARISH" | "NEUTRAL";
  strength: number;
  factors: AISentimentFactor[];
}

export interface AITrade {
  action: "BUY" | "SELL";
  instrument: string;
  strategy: string;
  entry: string;
  target: string;
  stoploss: string;
  riskReward: string;
  confidence: number;
  reasoning: string;
}

export interface AIRisk {
  supportLevel: number;
  resistanceLevel: number;
  maxPainStrike: number;
  keyRisks: string[];
  positionSizing: string;
}

export interface AIAnalysis {
  regime: AIRegime;
  sentiment: AISentiment;
  trades: AITrade[];
  risk: AIRisk;
  summary: string;
}

export interface AIUsage {
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
}

export interface AIAnalysisResponse {
  analysis: AIAnalysis;
  usage: AIUsage;
  model: string;
}

// ── Request payload ─────────────────────────────────────────────────────────

export interface AIAnalysisRequest {
  index: string;
  spotPrice: number;
  pcr?: number;
  maxPain?: number;
  ivStats?: {
    atmCeIV?: number;
    atmPeIV?: number;
    avgIV?: number;
    ivSkew?: number;
  };
  oiData?: {
    maxCeOI?: number;
    maxCeStrike?: number;
    maxPeOI?: number;
    maxPeStrike?: number;
    totalCeOI?: number;
    totalPeOI?: number;
  };
  volumeData?: {
    totalCeVol?: number;
    totalPeVol?: number;
    volRatio?: number;
  };
  topStrikes?: { strike: number; ceOI: number; peOI: number; ceIV?: number; peIV?: number }[];
  expiry?: string;
  additionalContext?: string;
}

// ── Hook ────────────────────────────────────────────────────────────────────

export function useAIAnalysis() {
  const [analysis, setAnalysis] = useState<AIAnalysis | null>(null);
  const [usage, setUsage]       = useState<AIUsage | null>(null);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState<string | null>(null);

  const analyze = useCallback(async (data: AIAnalysisRequest) => {
    setLoading(true);
    setError(null);
    setAnalysis(null);
    setUsage(null);

    try {
      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.error ?? `AI analysis failed (${res.status})`);
      }

      if (json.analysis?.parseError) {
        throw new Error("AI returned invalid JSON. Raw response available in console.");
      }

      setAnalysis(json.analysis as AIAnalysis);
      setUsage(json.usage as AIUsage);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "AI analysis failed");
    } finally {
      setLoading(false);
    }
  }, []);

  const clear = useCallback(() => {
    setAnalysis(null);
    setUsage(null);
    setError(null);
  }, []);

  return { analysis, usage, loading, error, analyze, clear };
}
