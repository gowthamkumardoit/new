import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const NSE_BASE = "https://www.nseindia.com/api/equity-stockIndices";

const NSE_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Accept": "application/json",
  "Accept-Language": "en-US,en;q=0.9",
  "Referer": "https://www.nseindia.com/market-data/live-equity-market",
};

interface NSEStock {
  symbol:             string;
  identifier:         string;
  open:               number;
  dayHigh:            number;
  dayLow:             number;
  lastPrice:          number;
  previousClose:      number;
  change:             number;
  pChange:            number;
  yearHigh:           number;
  yearLow:            number;
  totalTradedVolume:  number;
  totalTradedValue:   number;
  lastUpdateTime:     string;
  nearWKH:            number;   // % from 52-week high
  nearWKL:            number;   // % from 52-week low
  perChange365d:      number;   // 1-year % change
  perChange30d:       number;   // 30-day % change
  chartTodayPath:     string;
  chart365dPath:      string;
}

/**
 * GET /api/equity-scanner?indices=NIFTY+50,NIFTY+BANK
 *
 * Fetches live stock data from NSE for the specified indices.
 * Default: NIFTY 200 (covers most of NSE)
 */
export async function GET(req: NextRequest) {
  try {
    const indicesParam = req.nextUrl.searchParams.get("indices") ?? "NIFTY 200";
    const indices = indicesParam.split(",").map(s => s.trim());

    const allStocks: NSEStock[] = [];
    const errors: string[] = [];

    // Fetch all indices in parallel
    const results = await Promise.allSettled(
      indices.map(async (index) => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        try {
          const res = await fetch(`${NSE_BASE}?index=${encodeURIComponent(index)}`, {
            headers: NSE_HEADERS,
            signal: controller.signal,
            next: { revalidate: 60 }, // Cache 1 minute
          });
          if (!res.ok) throw new Error(`NSE returned ${res.status}`);
          const data = await res.json();
          return (data.data ?? []) as NSEStock[];
        } finally {
          clearTimeout(timeout);
        }
      })
    );

    const seen = new Set<string>();
    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      if (r.status === "fulfilled") {
        for (const stock of r.value) {
          // Skip index rows and duplicates
          if (stock.symbol.includes(" ") || seen.has(stock.symbol)) continue;
          seen.add(stock.symbol);
          allStocks.push(stock);
        }
      } else {
        errors.push(`${indices[i]}: ${r.reason?.message ?? "Failed"}`);
      }
    }

    return NextResponse.json({
      stocks: allStocks,
      meta: {
        total: allStocks.length,
        indices,
        fetchedAt: new Date().toISOString(),
        errors: errors.length > 0 ? errors : undefined,
      },
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Internal error" }, { status: 500 });
  }
}
