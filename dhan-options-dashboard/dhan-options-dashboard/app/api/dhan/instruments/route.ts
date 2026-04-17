import { NextRequest, NextResponse } from "next/server";

/**
 * GET /api/dhan/instruments?symbol=NIFTY&expiry=2024-10-17&segment=NSE_FNO
 *
 * Fetches the public Dhan scrip-master CSV (no auth required), parses it,
 * and returns a list of { securityId, strike, optionType } for the given
 * underlying + expiry + exchange segment.
 *
 * The CSV is cached by Next.js for 1 hour to avoid hammering the CDN.
 */

const CSV_URL =
  "https://images.dhan.co/api-data/api-scrip-master.csv";

/** Split one CSV line respecting quoted fields */
function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = "";
  let inQuote = false;
  for (const ch of line) {
    if (ch === '"') { inQuote = !inQuote; continue; }
    if (ch === "," && !inQuote) { result.push(cur.trim()); cur = ""; continue; }
    cur += ch;
  }
  result.push(cur.trim());
  return result;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const symbol  = searchParams.get("symbol")?.toUpperCase();  // e.g. NIFTY
    const expiry  = searchParams.get("expiry");                  // e.g. 2024-10-17
    const segment = searchParams.get("segment");                 // e.g. NSE_FNO

    if (!symbol || !expiry || !segment) {
      return NextResponse.json({ error: "Missing symbol, expiry or segment" }, { status: 400 });
    }

    // Fetch CSV — Next.js will cache this response for 1 hour
    const res = await fetch(CSV_URL, { next: { revalidate: 3600 } });
    if (!res.ok) {
      return NextResponse.json({ error: "Failed to fetch instrument master" }, { status: 502 });
    }

    const text = await res.text();
    const lines = text.split(/\r?\n/);
    if (lines.length < 2) {
      return NextResponse.json({ error: "Empty instrument master" }, { status: 502 });
    }

    // Parse header row — find column indices defensively
    const headers = splitCsvLine(lines[0]).map(h => h.toUpperCase());

    const col = (names: string[]) => {
      for (const n of names) {
        const i = headers.indexOf(n.toUpperCase());
        if (i !== -1) return i;
      }
      return -1;
    };

    const iSecId    = col(["SEM_SMST_SECURITY_ID", "SECURITY_ID"]);
    const iSymbol   = col(["SM_SYMBOL_NAME", "SYMBOL_NAME", "UNDERLYING"]);
    const iSegment  = col(["SEM_SEGMENT", "SEGMENT"]);
    const iExpiry   = col(["SEM_EXPIRY_DATE", "EXPIRY_DATE"]);
    const iStrike   = col(["SM_STRIKE_PRICE_2", "STRIKE_PRICE", "STRIKEPRICE"]);
    const iOptType  = col(["SEM_OPTION_TYPE", "OPTION_TYPE"]);
    const iInstr    = col(["SEM_INSTRUMENT_NAME", "INSTRUMENT_NAME"]);

    if (iSecId === -1 || iSymbol === -1 || iSegment === -1) {
      return NextResponse.json(
        { error: "Unexpected CSV format — column headers not found", headers },
        { status: 502 }
      );
    }

    type InstrRow = { securityId: string; strike: number; optionType: string };
    const result: InstrRow[] = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) continue;

      const cols = splitCsvLine(line);

      // Filter by segment
      if (cols[iSegment] !== segment) continue;

      // Filter by underlying symbol
      if (cols[iSymbol]?.toUpperCase() !== symbol) continue;

      // Only options (CE/PE)
      const optType = cols[iOptType]?.toUpperCase();
      if (optType !== "CE" && optType !== "PE") continue;

      // Filter by expiry — CSV has "2024-10-17 00:00:00", param is "2024-10-17"
      if (iExpiry !== -1 && !cols[iExpiry]?.startsWith(expiry)) continue;

      const securityId = cols[iSecId];
      const strike     = iStrike !== -1 ? Math.round(parseFloat(cols[iStrike])) : NaN;

      if (!securityId || isNaN(strike)) continue;

      result.push({ securityId, strike, optionType: optType });
    }

    return NextResponse.json({ data: result, count: result.length });
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? "Internal error" }, { status: 500 });
  }
}
