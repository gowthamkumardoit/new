import { NextRequest, NextResponse } from "next/server";
import { decryptToken } from "@/lib/crypto";

const DHAN_BASE = "https://api.dhan.co/v2";

/**
 * POST /api/dhan/oi-snapshot
 *
 * Fetches historical OI for ALL strikes (ATM-10 to ATM+10) on specific dates.
 * Returns max CE OI strike, max PE OI strike, and full OI map per date.
 *
 * Used for: Positional level calculation (expiry transition OI analysis)
 *
 * Body: {
 *   encryptedToken, clientId,
 *   securityId, exchangeSegment, instrument,
 *   expiryFlag: "MONTH",
 *   fromDate: "YYYY-MM-DD",   // e.g., last day of previous expiry
 *   toDate: "YYYY-MM-DD",     // e.g., first day of new expiry + 1
 *   strikeRange: 10            // ATM ±N (default 10)
 * }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      encryptedToken, clientId,
      securityId, exchangeSegment = "NSE_FNO", instrument = "OPTIDX",
      expiryFlag = "MONTH", fromDate, toDate,
      strikeRange = 10, expiryCode = 1,
    } = body;

    if (!encryptedToken || !clientId || !securityId || !fromDate || !toDate) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const token = decryptToken(encryptedToken);
    if (!token) return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });

    // Build all strike keys: ATM-10 to ATM+10
    const strikeKeys: string[] = ["ATM"];
    for (let i = 1; i <= strikeRange; i++) {
      strikeKeys.push(`ATM+${i}`);
      strikeKeys.push(`ATM-${i}`);
    }

    // Fetch CE and PE for each strike — use 60min candles, take last candle per day
    const fetchStrike = async (strike: string, optionType: "CALL" | "PUT") => {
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
            expiryCode, expiryFlag, strike, drvOptionType: optionType,
            interval: "60",  // 1-hour candles — take last of each day for EOD snapshot
            requiredData: ["close", "oi", "volume", "strike", "spot"],
            fromDate, toDate,
          }),
        });

        if (res.status === 204) return null;
        const text = await res.text();
        if (!text) return null;

        const data = JSON.parse(text);
        if (data?.errorCode || data?.status === "failure") return null;

        const inner = data.data ?? data;
        const source = inner.ce ?? inner.pe ?? inner;

        return {
          strikeKey: strike,
          optionType,
          close: source.close ?? [],
          oi: source.oi ?? [],
          volume: source.volume ?? [],
          strike: source.strike ?? [],
          spot: source.spot ?? [],
          timestamp: source.timestamp ?? [],
        };
      } catch {
        return null;
      }
    };

    // Batch requests: 6 at a time to avoid Dhan rate limits
    type StrikeResult = {
      strikeKey: string;
      optionType: string;
      close: number[];
      oi: number[];
      volume: number[];
      strike: number[];
      spot: number[];
      timestamp: number[];
    } | null;

    const allJobs: { strike: string; optionType: "CALL" | "PUT" }[] = [];
    for (const sk of strikeKeys) {
      allJobs.push({ strike: sk, optionType: "CALL" });
      allJobs.push({ strike: sk, optionType: "PUT" });
    }

    const valid: NonNullable<StrikeResult>[] = [];
    const BATCH = 6;
    for (let b = 0; b < allJobs.length; b += BATCH) {
      const batch = allJobs.slice(b, b + BATCH);
      const results = await Promise.all(
        batch.map(j => fetchStrike(j.strike, j.optionType))
      );
      for (const r of results) {
        if (r) valid.push(r);
      }
    }

    // Build per-date OI snapshot
    // Each result has arrays — map timestamp to date and aggregate
    interface StrikeOI {
      strike: number;
      ceOI: number;
      peOI: number;
      ceClose: number;
      peClose: number;
      ceVolume: number;
      peVolume: number;
    }

    interface DateSnapshot {
      date: string;
      spot: number;
      strikes: Record<number, StrikeOI>;
      maxCeOIStrike: number;
      maxCeOI: number;
      maxPeOIStrike: number;
      maxPeOI: number;
      totalCeOI: number;
      totalPeOI: number;
    }

    const dateMap = new Map<string, Map<number, StrikeOI>>();
    const spotByDate = new Map<string, number>();

    // For each strike result, find the LAST candle per day (EOD snapshot)
    // Group candles by date first, then take the latest timestamp per date
    for (const r of valid) {
      // Group indices by date
      const dayIndices = new Map<string, number[]>();
      for (let i = 0; i < (r.timestamp?.length ?? 0); i++) {
        const ts = r.timestamp[i];
        const date = new Date(ts * 1000).toISOString().slice(0, 10);
        if (!dayIndices.has(date)) dayIndices.set(date, []);
        dayIndices.get(date)!.push(i);
      }

      // For each date, take the LAST candle (highest timestamp = EOD)
      for (const date of Array.from(dayIndices.keys())) {
        const indices = dayIndices.get(date)!;
        // Last index has the latest timestamp = EOD values
        const lastIdx = indices[indices.length - 1];
        const strikeVal = r.strike?.[lastIdx] ?? 0;
        const spot = r.spot?.[lastIdx] ?? 0;

        // Sum volume across all candles of the day
        let dayVol = 0;
        for (const idx of indices) dayVol += r.volume?.[idx] ?? 0;

        if (!dateMap.has(date)) dateMap.set(date, new Map());
        if (spot > 0) spotByDate.set(date, spot);

        const strikeMap = dateMap.get(date)!;
        if (!strikeMap.has(strikeVal)) {
          strikeMap.set(strikeVal, {
            strike: strikeVal, ceOI: 0, peOI: 0,
            ceClose: 0, peClose: 0, ceVolume: 0, peVolume: 0,
          });
        }

        const entry = strikeMap.get(strikeVal)!;
        if (r.optionType === "CALL") {
          entry.ceOI = r.oi[lastIdx] ?? 0;       // EOD OI (snapshot)
          entry.ceClose = r.close[lastIdx] ?? 0;  // EOD close price
          entry.ceVolume += dayVol;                // Full day volume
        } else {
          entry.peOI = r.oi[lastIdx] ?? 0;
          entry.peClose = r.close[lastIdx] ?? 0;
          entry.peVolume += dayVol;
        }
      }
    }

    // Build final snapshots per date
    const snapshots: DateSnapshot[] = [];

    for (const date of Array.from(dateMap.keys())) {
      const strikeMap = dateMap.get(date)!;
      const strikesObj: Record<number, StrikeOI> = {};
      let maxCeOI = 0, maxCeOIStrike = 0, maxPeOI = 0, maxPeOIStrike = 0;
      let totalCeOI = 0, totalPeOI = 0;

      for (const strike of Array.from(strikeMap.keys())) {
        const data = strikeMap.get(strike)!;
        strikesObj[strike] = data;
        totalCeOI += data.ceOI;
        totalPeOI += data.peOI;
        if (data.ceOI > maxCeOI) { maxCeOI = data.ceOI; maxCeOIStrike = strike; }
        if (data.peOI > maxPeOI) { maxPeOI = data.peOI; maxPeOIStrike = strike; }
      }

      snapshots.push({
        date,
        spot: spotByDate.get(date) ?? 0,
        strikes: strikesObj,
        maxCeOIStrike, maxCeOI,
        maxPeOIStrike, maxPeOI,
        totalCeOI, totalPeOI,
      });
    }

    // Sort by date
    snapshots.sort((a, b) => a.date.localeCompare(b.date));

    return NextResponse.json({
      snapshots,
      meta: {
        fromDate, toDate,
        strikesQueried: strikeKeys.length,
        responsesReceived: valid.length,
        datesFound: snapshots.length,
      },
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Internal error" }, { status: 500 });
  }
}
