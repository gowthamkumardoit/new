"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { useSubscription } from "@/lib/subscription-context";
import { getPaymentHistory } from "@/lib/firestore";
import type { PaymentRecord, SubscriptionPlan } from "@/lib/types";
import { PLAN_LIMITS, PLAN_PRICE_INR } from "@/lib/types";
import {
  CreditCard, CheckCircle2, AlertCircle, Clock, ArrowRight,
  Download, RefreshCw, AlertTriangle, Zap, Shield, BarChart3,
  Users, Layers, Star, ChevronRight, XCircle, TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtDate(ts: { toMillis: () => number } | null | undefined) {
  if (!ts) return "—";
  return new Date(ts.toMillis()).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });
}

function fmtINR(n: number) {
  return `₹${n.toLocaleString("en-IN")}`;
}

declare global {
  interface Window { Razorpay: new (opts: object) => { open(): void }; }
}

async function loadRazorpayScript(): Promise<boolean> {
  return new Promise(resolve => {
    if (document.getElementById("razorpay-sdk")) { resolve(true); return; }
    const s = document.createElement("script");
    s.id  = "razorpay-sdk";
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload  = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

// ── Plan card data ─────────────────────────────────────────────────────────────

const PLANS: {
  key:      SubscriptionPlan;
  name:     string;
  price:    string;
  period:   string;
  badge:    string | null;
  features: string[];
  cta:      string;
  ctaStyle: "primary" | "outline" | "muted";
}[] = [
  {
    key:     "starter",
    name:    "Starter",
    price:   `₹${PLAN_PRICE_INR.starter.toLocaleString("en-IN")}`,
    period:  "/month",
    badge:   null,
    features: [
      `${PLAN_LIMITS.starter.maxAccounts} trading accounts`,
      `${PLAN_LIMITS.starter.maxStrategies} active strategies`,
      "Real-time market data",
      "Basic options analytics",
      "Community support",
    ],
    cta:      "Switch to Starter",
    ctaStyle: "muted",
  },
  {
    key:     "professional",
    name:    "Professional",
    price:   `₹${PLAN_PRICE_INR.professional.toLocaleString("en-IN")}`,
    period:  "/month",
    badge:   "Most Popular",
    features: [
      `Up to ${PLAN_LIMITS.professional.maxAccounts} trading accounts`,
      "15 active strategies",
      "Backtesting engine",
      "Kill switch & P&L exit",
      "Advanced analytics",
      "Priority support",
      "Custom alerts & webhooks",
    ],
    cta:      "Upgrade to Professional",
    ctaStyle: "primary",
  },
  {
    key:     "enterprise",
    name:    "Enterprise",
    price:   "Custom",
    period:  "",
    badge:   null,
    features: [
      "Unlimited accounts",
      "White-label branding",
      "Dedicated infrastructure",
      "SLA guarantee (99.9%)",
      "Dedicated account manager",
      "On-premise deployment",
    ],
    cta:      "Contact sales",
    ctaStyle: "outline",
  },
];

// ── Sub-components ────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
    trialing:  { label: "Trial",      cls: "bg-amber-500/15 text-amber-400 border-amber-500/25",   icon: <Clock    className="h-3 w-3" /> },
    active:    { label: "Active",     cls: "bg-primary/15 text-primary border-primary/25",          icon: <CheckCircle2 className="h-3 w-3" /> },
    past_due:  { label: "Past Due",   cls: "bg-rose-500/15 text-rose-400 border-rose-500/25",       icon: <AlertCircle  className="h-3 w-3" /> },
    canceled:  { label: "Canceled",   cls: "bg-white/10 text-white/50 border-white/15",             icon: <XCircle  className="h-3 w-3" /> },
    expired:   { label: "Expired",    cls: "bg-white/10 text-white/50 border-white/15",             icon: <XCircle  className="h-3 w-3" /> },
  };
  const s = map[status] ?? map.active;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold", s.cls)}>
      {s.icon} {s.label}
    </span>
  );
}

function UsageBar({ label, used, max }: { label: string; used: number; max: number }) {
  const pct    = max < 0 ? 0 : Math.min(100, (used / max) * 100);
  const isOver = pct >= 90;
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs text-white/55">{label}</span>
        <span className="text-xs font-mono text-white/55">
          {used} / {max < 0 ? "∞" : max}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
        {max < 0 ? (
          <div className="h-full w-full bg-primary/30 rounded-full" />
        ) : (
          <div
            className={cn("h-full rounded-full transition-all duration-500", isOver ? "bg-rose-400" : pct > 70 ? "bg-amber-400" : "bg-primary")}
            style={{ width: `${pct}%` }}
          />
        )}
      </div>
    </div>
  );
}

function PaymentStatusChip({ status }: { status: string }) {
  if (status === "captured")
    return <span className="rounded-md bg-primary/15 px-2 py-0.5 text-[10px] font-bold text-primary uppercase">Paid</span>;
  if (status === "failed")
    return <span className="rounded-md bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-400 uppercase">Failed</span>;
  if (status === "refunded")
    return <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-400 uppercase">Refunded</span>;
  return null;
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function BillingPage() {
  const { user }                   = useAuth();
  const { subscription, plan, limits, isTrialing, daysLeftInTrial, refresh } = useSubscription();
  const [payments, setPayments]    = useState<PaymentRecord[]>([]);
  const [loadingPay, setLoadingPay]= useState(true);
  const [upgrading, setUpgrading]  = useState(false);
  const [canceling, setCanceling]  = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [toast, setToast]          = useState<{ msg: string; ok: boolean } | null>(null);

  useEffect(() => {
    if (!user) return;
    getPaymentHistory(user.uid)
      .then(setPayments)
      .finally(() => setLoadingPay(false));
  }, [user]);

  function showToast(msg: string, ok: boolean) {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 4000);
  }

  // ── Upgrade via Razorpay ───────────────────────────────────────────────────
  async function handleUpgrade() {
    if (!user) return;
    setUpgrading(true);
    try {
      // 1. Load Razorpay script
      const loaded = await loadRazorpayScript();
      if (!loaded) throw new Error("Could not load Razorpay. Check your connection.");

      // 2. Create subscription on server
      const res  = await fetch("/api/subscription/create-order", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          userId: user.uid,
          plan:   "professional",
          email:  user.email ?? "",
          name:   user.displayName ?? "Trader",
          trial:  true,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      // 3. Open Razorpay Checkout
      await new Promise<void>((resolve, reject) => {
        const rzp = new window.Razorpay({
          key:             process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
          subscription_id: data.subscriptionId,
          name:            "ThiranAlgo",
          description:     "Professional Plan — 14-day free trial",
          image:           "/logo.png",
          prefill: { email: user.email ?? "", name: user.displayName ?? "" },
          theme:   { color: "#10b981" },
          handler: async (resp: {
            razorpay_payment_id:      string;
            razorpay_subscription_id: string;
            razorpay_signature:       string;
          }) => {
            // 4. Verify on server
            const vRes = await fetch("/api/subscription/verify", {
              method:  "POST",
              headers: { "Content-Type": "application/json" },
              body:    JSON.stringify({
                userId:                   user.uid,
                plan:                     "professional",
                razorpay_payment_id:      resp.razorpay_payment_id,
                razorpay_subscription_id: resp.razorpay_subscription_id,
                razorpay_signature:       resp.razorpay_signature,
              }),
            });
            const vData = await vRes.json();
            if (vData.error) { reject(new Error(vData.error)); return; }
            resolve();
          },
          modal: { ondismiss: () => reject(new Error("Payment cancelled")) },
        });
        rzp.open();
      });

      showToast("🎉 Welcome to Professional! Your 14-day trial has started.", true);
      refresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      if (msg !== "Payment cancelled") showToast(msg, false);
    } finally {
      setUpgrading(false);
    }
  }

  // ── Cancel subscription ────────────────────────────────────────────────────
  async function handleCancel() {
    if (!user || !subscription?.razorpaySubscriptionId) return;
    setCanceling(true);
    try {
      const res  = await fetch("/api/subscription/cancel", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          userId:                  user.uid,
          razorpaySubscriptionId:  subscription.razorpaySubscriptionId,
          immediately:             false,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      showToast("Subscription cancelled. Access continues until period end.", true);
      setConfirmCancel(false);
      refresh();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to cancel", false);
    } finally {
      setCanceling(false);
    }
  }

  // ── Derived display values ─────────────────────────────────────────────────
  // Billing page is only accessible to admin with active subscription
  const safePlan   = plan ?? "starter";
  const safeLimits = limits ?? PLAN_LIMITS.starter;
  const planLabel  = safePlan === "starter" ? "Starter" : safePlan === "professional" ? "Professional" : "Enterprise";
  const planPrice  = PLAN_PRICE_INR[safePlan];
  const nextBill   = subscription?.currentPeriodEnd;
  const isCanceled = subscription?.cancelAtPeriodEnd;

  return (
    <div className="p-6 space-y-6 min-h-full grid-pattern">

      {/* Toast */}
      {toast && (
        <div className={cn(
          "fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-2xl border px-5 py-3.5 shadow-2xl text-sm font-medium animate-slide-up",
          toast.ok
            ? "border-primary/25 bg-card text-primary"
            : "border-rose-500/25 bg-card text-rose-400",
        )}>
          {toast.ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          {toast.msg}
        </div>
      )}

      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Billing & Subscription</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage your plan, usage, and payment history</p>
        </div>
        <button onClick={refresh} className="flex items-center gap-2 rounded-xl border border-border/50 px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-all">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {/* Trial banner */}
      {isTrialing && daysLeftInTrial !== null && (
        <div className="flex items-center justify-between rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15">
              <Clock className="h-4.5 w-4.5 text-amber-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-amber-400">
                {daysLeftInTrial} day{daysLeftInTrial !== 1 ? "s" : ""} left in your free trial
              </p>
              <p className="text-xs text-white/45 mt-0.5">
                Trial ends {fmtDate(subscription?.trialEnd)}. You'll be charged {fmtINR(planPrice)} after that.
              </p>
            </div>
          </div>
          <span className="hidden sm:block text-[10px] font-bold uppercase tracking-widest text-amber-400/70">
            No charge during trial
          </span>
        </div>
      )}

      {/* Past due / canceled banner */}
      {subscription?.status === "past_due" && (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] px-5 py-4">
          <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-rose-400">Payment overdue</p>
            <p className="text-xs text-white/45 mt-0.5">We couldn't charge your payment method. Please update your payment details to keep your account active.</p>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-5">

        {/* ── Current Plan Card ── */}
        <div className="lg:col-span-2 rounded-2xl border border-border/50 bg-card p-6 space-y-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2">Current Plan</p>
              <div className="flex items-center gap-3">
                <h2 className="text-2xl font-extrabold text-foreground">{planLabel}</h2>
                {subscription && <StatusBadge status={subscription.status} />}
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                {isCanceled
                  ? `Cancels on ${fmtDate(nextBill)}`
                  : `Renews ${fmtDate(nextBill)} · ${fmtINR(planPrice)}/mo`}
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-extrabold text-primary">
                {safePlan === "enterprise" ? "Custom" : fmtINR(planPrice)}
              </p>
              {safePlan !== "enterprise" && (
                <p className="text-xs text-muted-foreground">/month</p>
              )}
            </div>
          </div>

          {/* Plan features */}
          <div className="grid sm:grid-cols-2 gap-2">
            {[
              { icon: Users,    label: "Accounts",   val: safeLimits.maxAccounts  < 0 ? "Unlimited" : `Up to ${safeLimits.maxAccounts}`  },
              { icon: Layers,   label: "Strategies", val: safeLimits.maxStrategies < 0 ? "Unlimited" : `Up to ${safeLimits.maxStrategies}` },
              { icon: BarChart3,label: "Backtesting", val: safeLimits.backtesting        ? "Included"  : "Not included"                 },
              { icon: Shield,   label: "Kill Switch", val: safeLimits.killSwitch         ? "Included"  : "Not included"                 },
              { icon: Zap,      label: "Analytics",   val: safeLimits.advancedAnalytics  ? "Advanced"  : "Basic"                        },
              { icon: Star,     label: "Support",     val: safeLimits.support === "community" ? "Community" : safeLimits.support === "priority" ? "Priority" : "Dedicated" },
            ].map(({ icon: Icon, label, val }) => (
              <div key={label} className="flex items-center gap-3 rounded-xl border border-border/30 bg-background/50 px-3.5 py-2.5">
                <Icon className="h-4 w-4 text-primary/70 shrink-0" />
                <span className="text-xs text-muted-foreground">{label}</span>
                <span className="ml-auto text-xs font-semibold text-foreground">{val}</span>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border/40">
            {safePlan === "starter" && !isCanceled && (
              <button
                onClick={handleUpgrade}
                disabled={upgrading}
                className={cn(
                  "flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white transition-all",
                  "hover:shadow-lg hover:shadow-primary/20 hover:-translate-y-0.5 disabled:opacity-60",
                )}
                style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
                {upgrading
                  ? <><span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" /> Connecting…</>
                  : <><Zap className="h-4 w-4" /> Upgrade to Professional <ArrowRight className="h-4 w-4" /></>}
              </button>
            )}
            {safePlan === "professional" && !isCanceled && subscription?.razorpaySubscriptionId && (
              <button
                onClick={() => setConfirmCancel(true)}
                className="rounded-xl border border-border/50 px-4 py-2.5 text-sm text-muted-foreground hover:text-rose-400 hover:border-rose-500/30 transition-all">
                Cancel subscription
              </button>
            )}
            {isCanceled && (
              <p className="text-xs text-muted-foreground italic">
                Your subscription is set to cancel. Access continues until {fmtDate(nextBill)}.
              </p>
            )}
          </div>
        </div>

        {/* ── Usage Card ── */}
        <div className="rounded-2xl border border-border/50 bg-card p-6 space-y-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Usage</p>
            <p className="text-sm text-muted-foreground">This billing period</p>
          </div>

          <UsageBar label="Trading Accounts" used={2}  max={safeLimits.maxAccounts}   />
          <UsageBar label="Active Strategies" used={4}  max={safeLimits.maxStrategies} />
          <UsageBar label="API Calls (today)"  used={142} max={1000}               />
          <UsageBar label="Backtests Run"       used={3}  max={safeLimits.backtesting ? 50 : 0} />

          <div className="pt-2 border-t border-border/40">
            <p className="text-[10px] text-muted-foreground/60">
              Usage resets on {fmtDate(subscription?.currentPeriodEnd) || "plan renewal"}.
            </p>
          </div>
        </div>
      </div>

      {/* ── Plan Comparison ── */}
      <div className="rounded-2xl border border-border/50 bg-card p-6">
        <h3 className="text-base font-bold text-foreground mb-5">Choose a plan</h3>
        <div className="grid md:grid-cols-3 gap-4">
          {PLANS.map(p => {
            const isCurrent = p.key === safePlan;
            return (
              <div key={p.key} className={cn(
                "relative rounded-2xl border p-5 transition-all",
                isCurrent
                  ? "border-primary/30 bg-primary/[0.04]"
                  : "border-border/40 bg-background/40 hover:border-border/80",
                p.key === "professional" && !isCurrent && "border-primary/20",
              )}>
                {p.badge && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="rounded-full bg-primary px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-white shadow-lg shadow-primary/30">
                      {p.badge}
                    </span>
                  </div>
                )}
                {isCurrent && (
                  <div className="absolute -top-3 right-4">
                    <span className="rounded-full bg-card border border-primary/30 px-3 py-0.5 text-[10px] font-bold text-primary">
                      Current
                    </span>
                  </div>
                )}
                <div className="mb-4">
                  <h4 className="text-sm font-bold text-foreground">{p.name}</h4>
                  <div className="flex items-end gap-1 mt-1">
                    <span className="text-2xl font-extrabold text-foreground">{p.price}</span>
                    <span className="text-xs text-muted-foreground mb-1">{p.period}</span>
                  </div>
                </div>
                <ul className="space-y-2 mb-5">
                  {p.features.map(f => (
                    <li key={f} className="flex items-center gap-2 text-xs text-muted-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5 text-primary/60 shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
                {p.ctaStyle === "primary" && !isCurrent && (
                  <button
                    onClick={handleUpgrade}
                    disabled={upgrading}
                    className="w-full rounded-xl py-2.5 text-xs font-bold text-white transition-all hover:shadow-lg hover:shadow-primary/20 hover:-translate-y-0.5 disabled:opacity-60"
                    style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
                    {upgrading ? "Connecting…" : p.cta}
                  </button>
                )}
                {p.ctaStyle === "outline" && (
                  <a href="/contact" className="block w-full rounded-xl border border-border/50 py-2.5 text-center text-xs font-semibold text-muted-foreground hover:text-foreground hover:border-border transition-all">
                    {p.cta}
                  </a>
                )}
                {(p.ctaStyle === "muted" || isCurrent) && (
                  <div className="w-full rounded-xl border border-border/30 py-2.5 text-center text-xs text-muted-foreground/60">
                    {isCurrent ? "✓ Current plan" : p.cta}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Payment History ── */}
      <div className="rounded-2xl border border-border/50 bg-card p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-bold text-foreground">Payment History</h3>
          <button className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        </div>

        {loadingPay ? (
          <div className="flex justify-center py-10">
            <div className="h-6 w-6 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
          </div>
        ) : payments.length === 0 ? (
          <div className="py-12 text-center">
            <TrendingUp className="mx-auto h-10 w-10 text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground">No payment history yet.</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Payments will appear here after your first charge.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/40">
                  {["Date", "Description", "Amount", "Status", "Receipt"].map(h => (
                    <th key={h} className="pb-3 text-left text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20">
                {payments.map(p => (
                  <tr key={p.id} className="hover:bg-accent/30 transition-colors">
                    <td className="py-3.5 font-mono text-xs text-muted-foreground">
                      {fmtDate(p.createdAt)}
                    </td>
                    <td className="py-3.5 text-sm text-foreground">{p.description}</td>
                    <td className="py-3.5 font-mono text-sm font-semibold text-foreground">
                      {p.amount === 0 ? <span className="text-primary text-xs font-bold">Free Trial</span> : fmtINR(p.amount)}
                    </td>
                    <td className="py-3.5">
                      <PaymentStatusChip status={p.status} />
                    </td>
                    <td className="py-3.5">
                      {p.razorpayPaymentId && p.status === "captured" ? (
                        <button className="flex items-center gap-1 text-xs text-primary/70 hover:text-primary transition-colors">
                          <Download className="h-3 w-3" /> PDF
                        </button>
                      ) : <span className="text-muted-foreground/30 text-xs">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Cancel Confirmation Modal ── */}
      {confirmCancel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-border/60 bg-card p-7 shadow-2xl animate-slide-up">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 mb-5">
              <AlertTriangle className="h-6 w-6 text-rose-400" />
            </div>
            <h3 className="text-lg font-bold text-foreground mb-2">Cancel subscription?</h3>
            <p className="text-sm text-muted-foreground leading-relaxed mb-6">
              Your Professional plan will remain active until <strong className="text-foreground">{fmtDate(nextBill)}</strong>.
              After that, your account will revert to the Starter plan. You can re-subscribe at any time.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmCancel(false)}
                className="flex-1 rounded-xl border border-border/50 py-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition-all">
                Keep subscription
              </button>
              <button
                onClick={handleCancel}
                disabled={canceling}
                className="flex-1 rounded-xl bg-rose-500 py-2.5 text-sm font-semibold text-white hover:bg-rose-600 disabled:opacity-60 transition-all">
                {canceling ? "Canceling…" : "Yes, cancel"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
