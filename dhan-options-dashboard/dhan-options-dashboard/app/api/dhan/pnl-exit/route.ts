import { NextRequest, NextResponse } from "next/server";
import { decryptToken } from "@/lib/crypto";

const DHAN_BASE = "https://api.dhan.co/v2";

function headers(token: string, clientId: string) {
  return {
    "Content-Type": "application/json",
    "access-token": token,
    "client-id":    clientId,
  };
}

/** GET /api/dhan/pnl-exit — fetch current P&L exit config */
export async function GET(req: NextRequest) {
  try {
    const enc      = req.nextUrl.searchParams.get("encryptedToken") ?? "";
    const clientId = req.nextUrl.searchParams.get("clientId") ?? "";
    const token    = decryptToken(enc);
    if (!token) return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });

    const res  = await fetch(`${DHAN_BASE}/pnlExit`, { method: "GET", headers: headers(token, clientId) });
    const data = await res.json();
    if (data?.errorCode || data?.status === "failure")
      return NextResponse.json({ error: data?.message ?? "Dhan API error" }, { status: 502 });
    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? "Internal error" }, { status: 500 });
  }
}

/** POST /api/dhan/pnl-exit — set P&L exit */
export async function POST(req: NextRequest) {
  try {
    const { encryptedToken, clientId, profitValue, lossValue, productType, enableKillSwitch } =
      await req.json() as {
        encryptedToken: string; clientId: string;
        profitValue: number; lossValue: number;
        productType: string[]; enableKillSwitch: boolean;
      };
    const token = decryptToken(encryptedToken);
    if (!token) return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });

    const res = await fetch(`${DHAN_BASE}/pnlExit`, {
      method:  "POST",
      headers: headers(token, clientId),
      body:    JSON.stringify({ profitValue, lossValue, productType, enableKillSwitch }),
    });
    const data = await res.json();
    if (data?.errorCode || data?.status === "failure")
      return NextResponse.json({ error: data?.message ?? "Dhan API error" }, { status: 502 });
    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? "Internal error" }, { status: 500 });
  }
}

/** DELETE /api/dhan/pnl-exit — stop P&L exit */
export async function DELETE(req: NextRequest) {
  try {
    const { encryptedToken, clientId } = await req.json() as {
      encryptedToken: string; clientId: string;
    };
    const token = decryptToken(encryptedToken);
    if (!token) return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });

    const res  = await fetch(`${DHAN_BASE}/pnlExit`, { method: "DELETE", headers: headers(token, clientId) });
    const data = await res.json();
    if (data?.errorCode || data?.status === "failure")
      return NextResponse.json({ error: data?.message ?? "Dhan API error" }, { status: 502 });
    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? "Internal error" }, { status: 500 });
  }
}
