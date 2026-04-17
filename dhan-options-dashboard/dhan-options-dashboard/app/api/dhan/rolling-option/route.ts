import { NextRequest, NextResponse } from "next/server";
import { decryptToken } from "@/lib/crypto";

const DHAN_BASE = "https://api.dhan.co/v2";

/**
 * POST /api/dhan/rolling-option
 *
 * Fetches expired/rolling option data from Dhan.
 * Dhan endpoint: POST /v2/charts/rollingoption
 *
 * Auto-chunks requests into 30-day windows (Dhan limit).
 *
 * Body: {
 *   encryptedToken, clientId,
 *   securityId, exchangeSegment, instrument,
 *   expiryFlag: "WEEK" | "MONTH",
 *   strike: "ATM" | "ATM+1" | "ATM-1" | ... | "ATM+10" | "ATM-10",
 *   drvOptionType: "CALL" | "PUT",
 *   interval: 1 | 5 | 15 | 25 | 60,
 *   requiredData: ["open","high","low","close","volume","iv","oi","strike","spot"],
 *   fromDate: "YYYY-MM-DD",
 *   toDate: "YYYY-MM-DD"
 * }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      encryptedToken, clientId,
      securityId, exchangeSegment = "NSE_FNO", instrument = "OPTIDX",
      expiryFlag = "WEEK", strike = "ATM", drvOptionType = "CALL",
      interval = 5, requiredData = ["open", "high", "low", "close", "volume", "iv", "oi", "spot"],
      fromDate, toDate, expiryCode = 1,
    } = body;

    if (!encryptedToken || !clientId || !securityId || !fromDate || !toDate) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const token = decryptToken(encryptedToken);
    if (!token) return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });

    // Split into 29-day chunks (Dhan max is 30 days, toDate is non-inclusive)
    const chunks: { from: string; to: string }[] = [];
    let cursor = new Date(fromDate + "T00:00:00");
    const end  = new Date(toDate + "T00:00:00");

    while (cursor < end) {
      const chunkEnd = new Date(cursor);
      chunkEnd.setDate(chunkEnd.getDate() + 29);
      if (chunkEnd > end) chunkEnd.setTime(end.getTime());

      const fromStr = cursor.toISOString().slice(0, 10);
      const toStr   = chunkEnd.toISOString().slice(0, 10);
      if (fromStr !== toStr) chunks.push({ from: fromStr, to: toStr });

      cursor = new Date(chunkEnd);
    }

    // Fetch all chunks
    const allData: Record<string, number[]> = {};

    for (const chunk of chunks) {
      try {
        const res = await fetch(`${DHAN_BASE}/charts/rollingoption`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "access-token": token,
            "client-id": clientId,
          },
          body: JSON.stringify({
            exchangeSegment, securityId, instrument,
            expiryCode, expiryFlag, strike, drvOptionType,
            interval: String(interval),
            requiredData,
            fromDate: chunk.from,
            toDate: chunk.to,
          }),
        });

        if (res.status === 204) continue;
        const text = await res.text();
        if (!text) continue;

        const data = JSON.parse(text);
        if (data?.errorCode || data?.status === "failure") continue;

        // Merge arrays from this chunk into allData
        // Response structure: { data: { ce: { iv:[], close:[], ... } } }
        // or { data: { pe: { ... } } } or flat { open:[], close:[], ... }
        const inner = data.data ?? data;
        const source = inner.ce ?? inner.pe ?? inner;
        for (const key of Object.keys(source)) {
          if (Array.isArray(source[key])) {
            if (!allData[key]) allData[key] = [];
            allData[key].push(...source[key]);
          }
        }
      } catch {
        // Skip failed chunks
      }
    }

    return NextResponse.json({
      data: allData,
      meta: {
        chunks: chunks.length,
        fromDate, toDate,
        strike, drvOptionType, expiryFlag, interval,
        dataPoints: allData.close?.length ?? 0,
      },
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Internal error" }, { status: 500 });
  }
}
