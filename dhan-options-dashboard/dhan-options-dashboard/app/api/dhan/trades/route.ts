import { NextRequest, NextResponse } from "next/server";
import { decryptToken } from "@/lib/crypto";

const DHAN_BASE = "https://api.dhan.co/v2";

/**
 * POST /api/dhan/trades
 *
 * Fetches today's trade book from Dhan.
 * Dhan endpoint: GET /v2/trades
 *
 * Body: { encryptedToken, clientId }
 */
export async function POST(req: NextRequest) {
  try {
    const { encryptedToken, clientId } = await req.json() as {
      encryptedToken: string;
      clientId: string;
    };

    const token = decryptToken(encryptedToken);
    if (!token) return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });

    const res = await fetch(`${DHAN_BASE}/trades`, {
      method: "GET",
      headers: {
        "Accept":       "application/json",
        "Content-Type":  "application/json",
        "access-token":  token,
        "client-id":     clientId,
      },
    });

    if (res.status === 204) return NextResponse.json([]);

    const text = await res.text();
    if (!text || text.trim() === "") return NextResponse.json([]);

    let data;
    try { data = JSON.parse(text); } catch { return NextResponse.json([]); }

    if (data?.errorCode || data?.status === "failure") {
      return NextResponse.json({ error: data?.message ?? "Dhan API error" }, { status: 502 });
    }

    return NextResponse.json(Array.isArray(data) ? data : []);
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Internal error" }, { status: 500 });
  }
}
