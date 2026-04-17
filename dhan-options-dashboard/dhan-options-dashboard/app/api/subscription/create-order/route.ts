import { NextRequest, NextResponse } from "next/server";
import Razorpay from "razorpay";

const rzp = new Razorpay({
  key_id:     process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

const PLAN_IDS: Record<string, string | undefined> = {
  starter:      process.env.RAZORPAY_PLAN_STARTER,
  professional: process.env.RAZORPAY_PLAN_PROFESSIONAL,
};

/**
 * POST /api/subscription/create-order
 *
 * Body: { userId, plan, email, name, trial?: boolean }
 *
 * Creates a Razorpay Subscription for the given plan.
 * Returns { subscriptionId } to open in Razorpay Checkout client-side.
 */
export async function POST(req: NextRequest) {
  try {
    const { userId, plan, email, name, trial = true } = await req.json() as {
      userId: string;
      plan:   string;
      email:  string;
      name:   string;
      trial?: boolean;
    };

    if (plan !== "starter" && plan !== "professional") {
      return NextResponse.json({ error: "Invalid plan. Choose 'starter' or 'professional'." }, { status: 400 });
    }

    const planId = PLAN_IDS[plan];
    if (!planId) {
      return NextResponse.json({ error: `Razorpay plan ID not configured for '${plan}'.` }, { status: 500 });
    }

    // Build subscription payload
    const payload: Record<string, unknown> = {
      plan_id:      planId,
      total_count:  12,          // max 12 billing cycles (1 year)
      quantity:     1,
      customer_notify: 1,
      notes: {
        userId,
        email,
        name,
        plan,
        platform: "ThiranAlgo",
      },
    };

    // 14-day trial: delay first charge by 14 days
    if (trial) {
      payload.start_at = Math.floor(Date.now() / 1000) + 14 * 24 * 60 * 60;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const subscription = await rzp.subscriptions.create(payload as any);

    return NextResponse.json({
      subscriptionId: subscription.id,
      status:         subscription.status,
      shortUrl:       subscription.short_url,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
