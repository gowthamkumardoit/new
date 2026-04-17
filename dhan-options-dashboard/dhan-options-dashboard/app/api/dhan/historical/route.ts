import { NextRequest, NextResponse } from "next/server";
import { decryptToken } from "@/lib/crypto";

const DHAN_BASE = "https://api.dhan.co/v2";

/**
 * POST /api/dhan/historical
 *
 * Proxies to Dhan's chart APIs:
 *  - /charts/intraday  — when `interval` is provided (1, 3, 5, 15, 25, 60 min)
 *  - /charts/historical — when no interval (daily OHLC)
 */
export async function POST(req: NextRequest) {
  try {
    const { encryptedToken, clientId, securityId, exchangeSegment, instrument, fromDate, toDate, interval } =
      await req.json() as {
        encryptedToken: string; clientId: string;
        securityId: string; exchangeSegment: string; instrument: string;
        fromDate: string; toDate: string;
        interval?: string;
      };

    const token = decryptToken(encryptedToken);
    if (!token) return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });

    // Choose endpoint based on interval
    const isIntraday = !!interval;
    const endpoint = isIntraday ? `${DHAN_BASE}/charts/intraday` : `${DHAN_BASE}/charts/historical`;

    const body: Record<string, unknown> = {
      securityId, exchangeSegment, instrument,
      fromDate, toDate,
    };

    if (isIntraday) {
      body.interval = interval;
    } else {
      body.expiryCode = 0;
      body.oi = false;
    }

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "access-token": token,
        "client-id":    clientId,
      },
      body: JSON.stringify(body),
    });

    const data = await res.json();
    if (data?.errorCode || data?.status === "failure") {
      return NextResponse.json({ error: data?.errorMessage ?? data?.message ?? "Dhan API error" }, { status: 502 });
    }
    return NextResponse.json(data);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
