import { NextRequest, NextResponse } from "next/server";
import { decryptToken } from "@/lib/crypto";

const DHAN_BASE = "https://api.dhan.co/v2";

/** POST /api/dhan/ledger — fetch ledger report for a date range */
export async function POST(req: NextRequest) {
  try {
    const { encryptedToken, clientId, fromDate, toDate } = await req.json() as {
      encryptedToken: string; clientId: string;
      fromDate: string; toDate: string;
    };
    const token = decryptToken(encryptedToken);
    if (!token) return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });

    const url = `${DHAN_BASE}/ledger?from-date=${fromDate}&to-date=${toDate}`;
    const res = await fetch(url, {
      method:  "GET",
      headers: {
        "Content-Type": "application/json",
        "access-token": token,
        "client-id":    clientId,
      },
    });
    const data = await res.json();
    if (data?.errorCode || data?.status === "failure")
      return NextResponse.json({ error: data?.message ?? "Dhan API error" }, { status: 502 });
    // data is an array of ledger entries
    return NextResponse.json(Array.isArray(data) ? data : []);
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? "Internal error" }, { status: 500 });
  }
}
