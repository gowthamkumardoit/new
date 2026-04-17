import { NextRequest, NextResponse } from "next/server";
import { decryptToken } from "@/lib/crypto";

const DHAN_BASE = "https://api.dhan.co/v2";

/** DELETE — cancel a specific order */
export async function DELETE(
  req: NextRequest,
  { params }: { params: { orderId: string } }
) {
  try {
    const { searchParams } = new URL(req.url);
    const encryptedToken = searchParams.get("encryptedToken");
    const clientId       = searchParams.get("clientId");

    if (!encryptedToken || !clientId) {
      return NextResponse.json({ error: "Missing required params" }, { status: 400 });
    }

    const token = decryptToken(encryptedToken);
    if (!token) return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });

    const res = await fetch(`${DHAN_BASE}/orders/${params.orderId}`, {
      method: "DELETE",
      headers: { "access-token": token, "client-id": clientId },
    });
    const data = await res.json();
    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? "Internal error" }, { status: 500 });
  }
}
