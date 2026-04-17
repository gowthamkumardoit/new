import { NextRequest, NextResponse } from "next/server";
import { decryptToken } from "@/lib/crypto";

const DHAN_BASE = "https://api.dhan.co/v2";

interface OrderPayload {
  transactionType:  "BUY" | "SELL";
  exchangeSegment:  string;
  productType:      string;
  orderType:        string;
  validity:         string;
  securityId:       string;
  tradingSymbol:    string;
  quantity:         number;
  price:            number;
  triggerPrice:     number;
  disclosedQuantity?: number;
  afterMarketOrder?: boolean;
}

interface AccountTarget {
  encryptedToken: string;
  clientId:       string;
  accountName:    string;
}

/** GET  — fetch order book for a single account */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const encryptedToken = searchParams.get("encryptedToken");
    const clientId       = searchParams.get("clientId");

    if (!encryptedToken || !clientId) {
      return NextResponse.json({ error: "Missing required params" }, { status: 400 });
    }

    const token = decryptToken(encryptedToken);
    if (!token) return NextResponse.json({ error: "Failed to decrypt token" }, { status: 400 });

    const res = await fetch(`${DHAN_BASE}/orders`, {
      headers: { "access-token": token, "client-id": clientId },
    });
    const data = await res.json();
    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? "Internal error" }, { status: 500 });
  }
}

/** POST — place orders for one or more accounts (parallel) */
export async function POST(req: NextRequest) {
  try {
    const { accounts, order } = await req.json() as {
      accounts: AccountTarget[];
      order:    OrderPayload;
    };

    if (!accounts?.length || !order) {
      return NextResponse.json({ error: "Missing accounts or order payload" }, { status: 400 });
    }

    const settled = await Promise.allSettled(
      accounts.map(async acc => {
        const token = decryptToken(acc.encryptedToken);
        const res = await fetch(`${DHAN_BASE}/orders`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "access-token": token,
            "client-id":    acc.clientId,
          },
          body: JSON.stringify({
            dhanClientId:      acc.clientId,
            transactionType:   order.transactionType,
            exchangeSegment:   order.exchangeSegment,
            productType:       order.productType,
            orderType:         order.orderType,
            validity:          order.validity,
            securityId:        order.securityId,
            tradingSymbol:     order.tradingSymbol,
            quantity:          order.quantity,
            price:             order.price,
            triggerPrice:      order.triggerPrice,
            disclosedQuantity: order.disclosedQuantity ?? 0,
            afterMarketOrder:  order.afterMarketOrder ?? false,
          }),
        });
        return { accountName: acc.accountName, clientId: acc.clientId, data: await res.json() };
      })
    );

    const results = settled.map((r, i) =>
      r.status === "fulfilled"
        ? { accountName: accounts[i].accountName, status: "ok",    data: r.value.data }
        : { accountName: accounts[i].accountName, status: "error", error: (r.reason as Error)?.message ?? "Unknown" }
    );

    return NextResponse.json({ results });
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? "Internal error" }, { status: 500 });
  }
}
