import { NextRequest, NextResponse } from "next/server";
import { decryptToken } from "@/lib/crypto";

const DHAN_BASE = "https://api.dhan.co/v2";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { encryptedToken } = body as { encryptedToken: string };

    if (!encryptedToken) {
      return NextResponse.json({ error: "encryptedToken is required" }, { status: 400 });
    }

    const token = decryptToken(encryptedToken);
    if (!token) {
      return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });
    }

    const headers: HeadersInit = {
      "Content-Type": "application/json",
      "access-token": token,
    };

    // Fetch holdings and positions in parallel
    const [holdingsRes, positionsRes] = await Promise.all([
      fetch(`${DHAN_BASE}/holdings`, { headers }),
      fetch(`${DHAN_BASE}/positions`, { headers }),
    ]);

    const [holdingsData, positionsData] = await Promise.all([
      holdingsRes.json(),
      positionsRes.json(),
    ]);

    // Dhan returns an errorCode field on failure
    if (holdingsData?.errorCode || positionsData?.errorCode) {
      const msg = holdingsData?.message ?? positionsData?.message ?? "Dhan API error";
      return NextResponse.json({ error: msg }, { status: 502 });
    }

    return NextResponse.json({
      holdings:  Array.isArray(holdingsData)  ? holdingsData  : [],
      positions: Array.isArray(positionsData) ? positionsData : [],
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? "Internal error" }, { status: 500 });
  }
}
