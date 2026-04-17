import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { Timestamp } from "firebase/firestore";
import { setSubscription, getSubscription, addPaymentRecord } from "@/lib/firestore";
import type { SubscriptionPlan } from "@/lib/types";

const PLAN_IDS: Record<string, string | undefined> = {
  starter:      process.env.RAZORPAY_PLAN_STARTER,
  professional: process.env.RAZORPAY_PLAN_PROFESSIONAL,
};

/**
 * POST /api/subscription/verify
 *
 * Called after Razorpay Checkout succeeds on the client.
 * Verifies the payment signature, then activates the subscription in Firestore.
 *
 * Body: {
 *   userId, plan,
 *   razorpay_payment_id, razorpay_subscription_id, razorpay_signature
 * }
 */
export async function POST(req: NextRequest) {
  try {
    const {
      userId, plan,
      razorpay_payment_id,
      razorpay_subscription_id,
      razorpay_signature,
    } = await req.json() as {
      userId:                   string;
      plan:                     string;
      razorpay_payment_id:      string;
      razorpay_subscription_id: string;
      razorpay_signature:       string;
    };

    // ── 1. Verify signature ──────────────────────────────────────────────────
    const secret   = process.env.RAZORPAY_KEY_SECRET!;
    const body     = `${razorpay_payment_id}|${razorpay_subscription_id}`;
    const expected = crypto.createHmac("sha256", secret).update(body).digest("hex");

    if (expected !== razorpay_signature) {
      return NextResponse.json({ error: "Invalid payment signature." }, { status: 400 });
    }

    // ── 2. Determine role ────────────────────────────────────────────────────
    // First subscriber for this user gets "admin" role; if they already had a
    // subscription they keep their existing role.
    const existing = await getSubscription(userId);
    const role = existing?.role ?? "admin";

    // ── 3. Activate subscription in Firestore ────────────────────────────────
    const now       = Timestamp.now();
    const periodEnd = Timestamp.fromMillis(Date.now() + 30 * 24 * 60 * 60 * 1000); // +30 days

    await setSubscription(userId, {
      plan:                    plan as SubscriptionPlan,
      status:                  "trialing",           // trial until first charge
      role,
      razorpaySubscriptionId:  razorpay_subscription_id,
      razorpayCustomerId:      null,
      razorpayPlanId:          PLAN_IDS[plan] ?? null,
      currentPeriodStart:      now,
      currentPeriodEnd:        periodEnd,
      trialStart:              now,
      trialEnd:                Timestamp.fromMillis(Date.now() + 14 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd:       false,
    });

    // ── 4. Record the payment (₹0 for trial start) ───────────────────────────
    const planLabel = plan === "starter" ? "Starter" : "Professional";
    await addPaymentRecord({
      userId,
      amount:                  0,
      currency:                "INR",
      status:                  "captured",
      plan:                    plan as SubscriptionPlan,
      description:             `${planLabel} Plan — 14-day trial started`,
      razorpayPaymentId:       razorpay_payment_id,
      razorpayOrderId:         "",
      razorpaySubscriptionId:  razorpay_subscription_id,
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
