import { NextRequest, NextResponse } from "next/server";
import Razorpay from "razorpay";
import { updateSubscription } from "@/lib/firestore";

const rzp = new Razorpay({
  key_id:     process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

/**
 * POST /api/subscription/cancel
 *
 * Cancels a Razorpay subscription at period end (not immediately).
 * Body: { userId, razorpaySubscriptionId, immediately?: boolean }
 */
export async function POST(req: NextRequest) {
  try {
    const { userId, razorpaySubscriptionId, immediately = false } = await req.json() as {
      userId:                  string;
      razorpaySubscriptionId:  string;
      immediately?:            boolean;
    };

    // Cancel in Razorpay
    await rzp.subscriptions.cancel(razorpaySubscriptionId, immediately);

    // Mark in Firestore
    if (immediately) {
      await updateSubscription(userId, { status: "canceled", cancelAtPeriodEnd: false });
    } else {
      await updateSubscription(userId, { cancelAtPeriodEnd: true });
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
