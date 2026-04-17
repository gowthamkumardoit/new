import { NextRequest, NextResponse } from "next/server";
import { decryptToken } from "@/lib/crypto";

const DHAN_BASE = "https://api.dhan.co/v2";

/**
 * POST /api/dhan/trade-history
 *
 * Fetches paginated trade history from Dhan.
 * Dhan endpoint: GET /v2/trades/{from-date}/{to-date}/{page}
 *
 * Body: { encryptedToken, clientId, fromDate (YYYY-MM-DD), toDate (YYYY-MM-DD), page? }
 */
export async function POST(req: NextRequest) {
  try {
    const { encryptedToken, clientId, fromDate, toDate, page = 0 } = await req.json() as {
      encryptedToken: string;
      clientId: string;
      fromDate: string;
      toDate: string;
      page?: number;
    };

    if (!encryptedToken || !fromDate || !toDate) {
      return NextResponse.json({ error: "encryptedToken, fromDate and toDate required" }, { status: 400 });
    }

    const token = decryptToken(encryptedToken);
    if (!token) return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });

    const url = `${DHAN_BASE}/trades/${fromDate}/${toDate}/${page}`;

    const res = await fetch(url, {
      method: "GET",
      headers: {
        "Accept":       "application/json",
        "Content-Type":  "application/json",
        "access-token":  token,
        "client-id":     clientId,
      },
    });

    // Dhan may return 204 No Content if no trades
    if (res.status === 204) {
      return NextResponse.json([]);
    }

    const text = await res.text();
    if (!text || text.trim() === "") {
      return NextResponse.json([]);
    }

    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return NextResponse.json({ error: "Invalid response from Dhan API" }, { status: 502 });
    }

    // Dhan error response
    if (data?.errorCode || data?.status === "failure") {
      return NextResponse.json({ error: data?.message ?? data?.remarks ?? "Dhan API error" }, { status: 502 });
    }

    return NextResponse.json(Array.isArray(data) ? data : []);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
