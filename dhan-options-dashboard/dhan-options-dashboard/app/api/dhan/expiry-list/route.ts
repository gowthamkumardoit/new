import { NextRequest, NextResponse } from "next/server";
import { decryptToken } from "@/lib/crypto";

const DHAN_BASE = "https://api.dhan.co/v2";

const INDEX_MAP = {
  NIFTY:     { scrip: 13, segment: "IDX_I" },
  BANKNIFTY: { scrip: 25, segment: "IDX_I" },
  SENSEX:    { scrip: 51, segment: "IDX_I" },
} as const;

// Cache for 30s — expiry list rarely changes
const cache = new Map<string, { data: unknown; ts: number }>();
const CACHE_TTL = 30000;

export async function POST(req: NextRequest) {
  try {
    const { encryptedToken, clientId, index } =
      await req.json() as { encryptedToken: string; clientId: string; index: keyof typeof INDEX_MAP };

    if (!encryptedToken || !clientId || !index) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const meta = INDEX_MAP[index];
    if (!meta) return NextResponse.json({ error: "Unknown index" }, { status: 400 });

    // Check cache
    const key = `expiry:${index}`;
    const cached = cache.get(key);
    if (cached && Date.now() - cached.ts < CACHE_TTL) return NextResponse.json(cached.data);

    const token = decryptToken(encryptedToken);
    if (!token) return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });

    const res = await fetch(`${DHAN_BASE}/optionchain/expirylist`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "access-token": token, "client-id": clientId },
      body: JSON.stringify({ UnderlyingScrip: meta.scrip, UnderlyingSeg: meta.segment }),
    });

    const data = await res.json();
    if (data?.errorCode || data?.status === "failure") {
      return NextResponse.json({ error: data?.message ?? "Dhan API error" }, { status: 502 });
    }

    cache.set(key, { data, ts: Date.now() });
    return NextResponse.json(data);
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Internal error" }, { status: 500 });
  }
}
