import { NextRequest, NextResponse } from "next/server";
import { getSubscription } from "@/lib/firestore";

/**
 * GET /api/subscription/status?userId=xxx
 *
 * Returns the current subscription state for a user.
 * Used by server-side rendering or external polling.
 */
export async function GET(req: NextRequest) {
  try {
    const userId = req.nextUrl.searchParams.get("userId");
    if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });

    const sub = await getSubscription(userId);
    if (!sub) {
      return NextResponse.json({ plan: "free", status: "active", subscription: null });
    }
    return NextResponse.json({ plan: sub.plan, status: sub.status, subscription: sub });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
