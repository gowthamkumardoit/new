import { NextRequest, NextResponse } from "next/server";
import { decryptToken } from "@/lib/crypto";

const DHAN_BASE = "https://api.dhan.co/v2";

function headers(token: string, clientId: string) {
  return {
    "Content-Type":  "application/json",
    "access-token":  token,
    "client-id":     clientId,
  };
}

/** GET /api/dhan/killswitch — fetch current kill switch status */
export async function GET(req: NextRequest) {
  try {
    const enc      = req.nextUrl.searchParams.get("encryptedToken") ?? "";
    const clientId = req.nextUrl.searchParams.get("clientId") ?? "";
    const token    = decryptToken(enc);
    if (!token) return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });

    const res  = await fetch(`${DHAN_BASE}/killswitch`, {
      method:  "GET",
      headers: headers(token, clientId),
    });
    const data = await res.json();
    if (data?.errorCode || data?.status === "failure")
      return NextResponse.json({ error: data?.message ?? "Dhan API error" }, { status: 502 });
    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? "Internal error" }, { status: 500 });
  }
}

/** POST /api/dhan/killswitch — activate or deactivate kill switch */
export async function POST(req: NextRequest) {
  try {
    const { encryptedToken, clientId, action } = await req.json() as {
      encryptedToken: string; clientId: string; action: "ACTIVATE" | "DEACTIVATE";
    };
    const token = decryptToken(encryptedToken);
    if (!token) return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });

    const url = `${DHAN_BASE}/killswitch?killSwitchStatus=${action}`;
    const res = await fetch(url, { method: "POST", headers: headers(token, clientId) });
    const data = await res.json();
    if (data?.errorCode || data?.status === "failure")
      return NextResponse.json({ error: data?.message ?? "Dhan API error" }, { status: 502 });
    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? "Internal error" }, { status: 500 });
  }
}
