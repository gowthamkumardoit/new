import { NextRequest, NextResponse } from "next/server";
import { decryptToken } from "@/lib/crypto";

const DHAN_BASE = "https://api.dhan.co/v2";

/** POST /api/dhan/fund-limit — fetch fund limits for an account */
export async function POST(req: NextRequest) {
  try {
    const { encryptedToken, clientId } = await req.json() as {
      encryptedToken: string; clientId: string;
    };
    const token = decryptToken(encryptedToken);
    if (!token) return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });

    const res = await fetch(`${DHAN_BASE}/fundlimit`, {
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
    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? "Internal error" }, { status: 500 });
  }
}
