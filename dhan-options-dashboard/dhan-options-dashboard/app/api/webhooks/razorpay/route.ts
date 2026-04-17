import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { Timestamp } from "firebase/firestore";
import { setSubscription, updateSubscription, addPaymentRecord, getSubscription } from "@/lib/firestore";
import type { SubscriptionPlan } from "@/lib/types";

/**
 * POST /api/webhooks/razorpay
 *
 * Razorpay sends signed webhook events here.
 * Configure the URL in Razorpay Dashboard → Webhooks → Add New Webhook.
 *
 * Handled events:
 *  - subscription.activated   → plan goes active
 *  - subscription.charged     → record payment, extend period
 *  - subscription.halted      → past_due (payment failed 3x)
 *  - subscription.cancelled   → canceled
 *  - subscription.completed   → expired (all cycles done)
 *  - payment.failed           → mark payment record failed
 */
export async function POST(req: NextRequest) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET!;
  const body   = await req.text();
  const sig    = req.headers.get("x-razorpay-signature") ?? "";

  // ── 1. Verify webhook signature ────────────────────────────────────────────
  const expected = crypto.createHmac("sha256", secret).update(body).digest("hex");
  if (expected !== sig) {
    console.error("[Webhook] Signature mismatch");
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const event = JSON.parse(body) as {
    event:   string;
    payload: {
      subscription?: { entity: RazorpaySubscription };
      payment?:      { entity: RazorpayPayment };
    };
  };

  const sub     = event.payload.subscription?.entity;
  const payment = event.payload.payment?.entity;

  // Extract userId from notes (set when creating subscription)
  const userId = sub?.notes?.userId ?? payment?.notes?.userId;

  if (!userId) {
    console.warn("[Webhook] No userId in notes for event:", event.event);
    return NextResponse.json({ received: true });
  }

  // ── 2. Handle events ───────────────────────────────────────────────────────
  try {
    switch (event.event) {

      case "subscription.activated": {
        if (!sub) break;
        const planFromNotes = (sub.notes?.plan ?? "starter") as SubscriptionPlan;
        const existing = await getSubscription(userId);
        const role = existing?.role ?? "admin";
        await setSubscription(userId, {
          plan:                   planFromNotes,
          status:                 "trialing",
          role,
          razorpaySubscriptionId: sub.id,
          razorpayCustomerId:     sub.customer_id ?? null,
          razorpayPlanId:         sub.plan_id,
          currentPeriodStart:     Timestamp.fromMillis((sub.current_start ?? Date.now() / 1000) * 1000),
          currentPeriodEnd:       Timestamp.fromMillis((sub.current_end   ?? Date.now() / 1000 + 2592000) * 1000),
          trialStart:             sub.start_at ? Timestamp.fromMillis(sub.start_at * 1000) : null,
          trialEnd:               sub.start_at ? Timestamp.fromMillis(sub.start_at * 1000) : null,
          cancelAtPeriodEnd:      false,
        });
        break;
      }

      case "subscription.charged": {
        if (!sub || !payment) break;
        const periodStart = Timestamp.fromMillis((sub.current_start ?? Date.now() / 1000) * 1000);
        const periodEnd   = Timestamp.fromMillis((sub.current_end   ?? Date.now() / 1000 + 2592000) * 1000);
        const chargePlan  = ((sub.notes?.plan ?? "starter") as SubscriptionPlan);
        const chargePlanLabel = chargePlan === "starter" ? "Starter" : "Professional";

        await updateSubscription(userId, {
          status:             "active",
          currentPeriodStart: periodStart,
          currentPeriodEnd:   periodEnd,
          trialEnd:           null,
        });

        await addPaymentRecord({
          userId,
          amount:                  (payment.amount ?? 0) / 100,
          currency:                "INR",
          status:                  "captured",
          plan:                    chargePlan,
          description:             `${chargePlanLabel} Plan — ${new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" })}`,
          razorpayPaymentId:       payment.id,
          razorpayOrderId:         payment.order_id ?? "",
          razorpaySubscriptionId:  sub.id,
        });
        break;
      }

      case "subscription.halted": {
        await updateSubscription(userId, { status: "past_due" });
        break;
      }

      case "subscription.cancelled": {
        await updateSubscription(userId, { status: "canceled", cancelAtPeriodEnd: false });
        break;
      }

      case "subscription.completed": {
        await updateSubscription(userId, { status: "expired" });
        break;
      }

      case "payment.failed": {
        if (!payment) break;
        const failPlan = ((payment.notes?.plan ?? "starter") as SubscriptionPlan);
        const failPlanLabel = failPlan === "starter" ? "Starter" : "Professional";
        await addPaymentRecord({
          userId,
          amount:                  (payment.amount ?? 0) / 100,
          currency:                "INR",
          status:                  "failed",
          plan:                    failPlan,
          description:             `Payment failed — ${failPlanLabel} Plan`,
          razorpayPaymentId:       payment.id,
          razorpayOrderId:         payment.order_id ?? "",
          razorpaySubscriptionId:  payment.subscription_id ?? null,
        });
        break;
      }

      default:
        console.log("[Webhook] Unhandled event:", event.event);
    }
  } catch (err) {
    console.error("[Webhook] Handler error:", err);
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

// ── Minimal Razorpay entity types (avoid importing the full SDK) ──────────────
interface RazorpaySubscription {
  id:            string;
  plan_id:       string;
  customer_id?:  string;
  status:        string;
  current_start?: number;
  current_end?:   number;
  start_at?:      number;
  notes:         Record<string, string>;
}

interface RazorpayPayment {
  id:               string;
  amount:           number;
  currency:         string;
  order_id?:        string;
  subscription_id?: string;
  notes:            Record<string, string>;
}
