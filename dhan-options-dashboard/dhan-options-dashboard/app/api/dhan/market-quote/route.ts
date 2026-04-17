import { NextRequest, NextResponse } from "next/server";
import { decryptToken } from "@/lib/crypto";

const DHAN_BASE = "https://api.dhan.co/v2";
const INSTRUMENTS = { IDX_I: [13, 25, 51, 8] };

// Server-side cache (3 seconds for quotes — they change fast)
let quoteCache: { data: unknown; ts: number } | null = null;
const CACHE_TTL = 3000;

export async function POST(req: NextRequest) {
  try {
    const { encryptedToken, clientId } =
      await req.json() as { encryptedToken: string; clientId: string };

    if (!encryptedToken || !clientId) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Check cache
    if (quoteCache && Date.now() - quoteCache.ts < CACHE_TTL) {
      return NextResponse.json(quoteCache.data);
    }

    const token = decryptToken(encryptedToken);
    if (!token) return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });

    const res = await fetch(`${DHAN_BASE}/marketfeed/ohlc`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "access-token": token, "client-id": clientId },
      body: JSON.stringify(INSTRUMENTS),
    });

    const data = await res.json();
    if (data?.errorCode || data?.status === "failure") {
      return NextResponse.json({ error: data?.message ?? "Dhan API error" }, { status: 502 });
    }

    quoteCache = { data, ts: Date.now() };
    return NextResponse.json(data);
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Internal error" }, { status: 500 });
  }
}
