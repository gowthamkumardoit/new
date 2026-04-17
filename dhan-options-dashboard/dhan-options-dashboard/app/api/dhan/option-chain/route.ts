import { NextRequest, NextResponse } from "next/server";
import { decryptToken } from "@/lib/crypto";

const DHAN_BASE = "https://api.dhan.co/v2";

const INDEX_MAP = {
  NIFTY:     { scrip: 13, segment: "IDX_I" },
  BANKNIFTY: { scrip: 25, segment: "IDX_I" },
  SENSEX:    { scrip: 51, segment: "IDX_I" },
} as const;

// ── Server-side cache (5 seconds) ────────────────────────────────────────────
const cache = new Map<string, { data: unknown; ts: number }>();
const CACHE_TTL = 5000; // 5 seconds

function getCached(key: string) {
  const entry = cache.get(key);
  if (entry && Date.now() - entry.ts < CACHE_TTL) return entry.data;
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const { encryptedToken, clientId, index, expiryDate } =
      await req.json() as {
        encryptedToken: string;
        clientId: string;
        index: keyof typeof INDEX_MAP;
        expiryDate: string;
      };

    if (!encryptedToken || !clientId || !index || !expiryDate) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const meta = INDEX_MAP[index];
    if (!meta) return NextResponse.json({ error: "Unknown index" }, { status: 400 });

    // Check cache first
    const cacheKey = `chain:${index}:${expiryDate}`;
    const cached = getCached(cacheKey);
    if (cached) return NextResponse.json(cached);

    const token = decryptToken(encryptedToken);
    if (!token) return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });

    const res = await fetch(`${DHAN_BASE}/optionchain`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "access-token": token,
        "client-id": clientId,
      },
      body: JSON.stringify({
        UnderlyingScrip: meta.scrip,
        UnderlyingSeg:   meta.segment,
        Expiry:          expiryDate,
      }),
    });

    const data = await res.json();
    if (data?.errorCode || data?.status === "failure") {
      return NextResponse.json(
        { error: data?.message ?? data?.errorMessage ?? "Dhan API error" },
        { status: 502 }
      );
    }

    // Cache the result
    cache.set(cacheKey, { data, ts: Date.now() });

    return NextResponse.json(data);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
