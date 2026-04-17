import { NextRequest, NextResponse } from "next/server";
import { decryptToken } from "@/lib/crypto";

const DHAN_BASE  = "https://api.dhan.co/v2";
const CHUNK_DAYS = 29; // Dhan max is 30; use 29 for safety

function addDays(d: Date, n: number) {
  const r = new Date(d); r.setDate(r.getDate() + n); return r;
}
function fmt(d: Date) { return d.toISOString().split("T")[0]; }

/**
 * POST /api/dhan/options-history
 *
 * Proxies /charts/rollingoption with auto-chunking for periods > 30 days.
 * All chunks are fetched in parallel and merged into one response.
 */
export async function POST(req: NextRequest) {
  try {
    const {
      encryptedToken, clientId,
      exchangeSegment, securityId, instrument,
      expiryFlag, expiryCode, strike, drvOptionType,
      fromDate, toDate, interval,
    } = await req.json() as {
      encryptedToken: string; clientId: string;
      exchangeSegment: string; securityId: number | string; instrument: string;
      expiryFlag: string; expiryCode: number; strike: string; drvOptionType: string;
      fromDate: string; toDate: string; interval: string;
    };

    const token = decryptToken(encryptedToken);
    if (!token) return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });

    // Split date range into ≤ CHUNK_DAYS windows
    const start = new Date(fromDate);
    const end   = new Date(toDate);
    const chunks: { from: string; to: string }[] = [];
    let cur = start;
    while (cur < end) {
      const next = addDays(cur, CHUNK_DAYS);
      chunks.push({ from: fmt(cur), to: fmt(next < end ? next : end) });
      cur = next;
    }

    // Fetch all chunks in parallel
    const settled = await Promise.all(
      chunks.map(c =>
        fetch(`${DHAN_BASE}/charts/rollingoption`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "access-token": token,
            "client-id":    String(clientId),
          },
          body: JSON.stringify({
            exchangeSegment, securityId, instrument,
            expiryFlag, expiryCode, strike, drvOptionType,
            interval,
            requiredData: ["open", "high", "low", "close", "volume", "oi"],
            fromDate: c.from,
            toDate:   c.to,
          }),
        }).then(r => r.json()).catch(() => null)
      )
    );

    // Merge arrays from ce/pe side
    type Merged = Record<string, number[]>;
    const merged: Merged = {
      open: [], high: [], low: [], close: [], volume: [], timestamp: [],
    };

    for (const res of settled) {
      if (!res?.data) continue;
      const side = res.data.ce ?? res.data.pe;
      if (!side) continue;
      for (const key of Object.keys(merged) as (keyof Merged)[]) {
        const arr = side[key];
        if (Array.isArray(arr)) merged[key].push(...arr);
      }
    }

    return NextResponse.json({ data: merged, chunks: chunks.length });
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? "Internal error" }, { status: 500 });
  }
}
