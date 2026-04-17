"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useSubscription } from "@/lib/subscription-context";
import { PLAN_LIMITS, PLAN_PRICE_INR } from "@/lib/types";
import type { SubscriptionPlan } from "@/lib/types";
import {
  CheckCircle2, AlertCircle, ArrowRight, Zap, Shield, BarChart3,
  Users, Layers, Star, Crown, Rocket, Lock,
} from "lucide-react";
import { cn } from "@/lib/utils";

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

const PLANS: {
  key:       SubscriptionPlan;
  name:      string;
  price:     number;
  priceStr:  string;
  period:    string;
  badge:     string | null;
  icon:      typeof Zap;
  gradient:  string;
  features:  string[];
}[] = [
  {
    key:      "starter",
    name:     "Starter",
    price:    PLAN_PRICE_INR.starter,
    priceStr: `₹${PLAN_PRICE_INR.starter.toLocaleString("en-IN")}`,
    period:   "/month",
    badge:    null,
    icon:     Rocket,
    gradient: "from-blue-500 to-cyan-400",
    features: [
      `${PLAN_LIMITS.starter.maxAccounts} trading accounts`,
      `${PLAN_LIMITS.starter.maxStrategies} active strategies`,
      "Real-time market data",
      "Basic options analytics",
      "Community support",
      "Standard execution speed",
    ],
  },
  {
    key:      "professional",
    name:     "Professional",
    price:    PLAN_PRICE_INR.professional,
    priceStr: `₹${PLAN_PRICE_INR.professional.toLocaleString("en-IN")}`,
    period:   "/month",
    badge:    "Most Popular",
    icon:     Crown,
    gradient: "from-primary to-emerald-300",
    features: [
      `Up to ${PLAN_LIMITS.professional.maxAccounts} trading accounts`,
      "15 active strategies",
      "Backtesting engine",
      "Kill switch & P&L exit",
      "Advanced analytics & greeks",
      "Priority support",
      "Custom alerts & webhooks",
      "Signal builder",
    ],
  },
  {
    key:      "enterprise",
    name:     "Enterprise",
    price:    0,
    priceStr: "Custom",
    period:   "",
    badge:    null,
    icon:     Shield,
    gradient: "from-violet-500 to-purple-400",
    features: [
      "Unlimited accounts",
      "White-label branding",
      "Dedicated infrastructure",
      "SLA guarantee (99.9%)",
      "Dedicated account manager",
      "On-premise deployment",
      "Custom API integrations",
      "Team management",
    ],
  },
];

export default function ChoosePlanPage() {
  const { user }                          = useAuth();
  const { hasSubscription, refresh }      = useSubscription();
  const router                            = useRouter();
  const [selected, setSelected]           = useState<SubscriptionPlan>("professional");
  const [processing, setProcessing]       = useState(false);
  const [error, setError]                 = useState("");

  // If user already has subscription, redirect to dashboard
  if (hasSubscription) {
    router.replace("/dashboard");
    return null;
  }

  async function handleSubscribe() {
    if (!user) return;
    if (selected === "enterprise") {
      router.push("/contact");
      return;
    }

    setProcessing(true);
    setError("");

    try {
      // 1. Load Razorpay script
      const loaded = await loadRazorpayScript();
      if (!loaded) throw new Error("Could not load Razorpay. Check your connection.");

      // 2. Create subscription on server
      const res = await fetch("/api/subscription/create-order", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          userId: user.uid,
          plan:   selected,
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
          description:     `${selected === "starter" ? "Starter" : "Professional"} Plan — 14-day free trial`,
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
                plan:                     selected,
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

      refresh();
      router.push("/dashboard");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      if (msg !== "Payment cancelled") setError(msg);
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#070c18" }}>

      {/* Top bar */}
      <div className="flex items-center justify-between px-8 py-5 border-b border-white/[0.05]">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/30 bg-primary/10">
            <span className="text-base font-extrabold text-primary">T</span>
          </div>
          <span className="text-base font-bold text-white">
            Thiran<span className="bg-gradient-to-r from-primary to-emerald-300 bg-clip-text text-transparent">Algo</span>
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs text-white/30">
          <Lock className="h-3.5 w-3.5" />
          Secure checkout
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">

        {/* Header */}
        <div className="text-center mb-10 max-w-xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/8 px-3.5 py-1.5 mb-5">
            <Zap className="h-3 w-3 text-primary" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-primary">
              Choose Your Plan
            </span>
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-white mb-3 tracking-tight">
            Select a plan to get started
          </h1>
          <p className="text-sm text-white/40 leading-relaxed">
            All plans include a <span className="text-primary font-semibold">14-day free trial</span>.
            No charge until the trial ends. Cancel anytime.
          </p>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2.5 rounded-xl border border-red-500/20 bg-red-500/[0.07] px-5 py-3 mb-6 max-w-2xl w-full">
            <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
            <p className="text-sm text-red-400">{error}</p>
          </div>
        )}

        {/* Plan cards */}
        <div className="grid md:grid-cols-3 gap-5 max-w-4xl w-full mb-10">
          {PLANS.map(p => {
            const isSelected = selected === p.key;
            const Icon = p.icon;
            return (
              <button
                key={p.key}
                onClick={() => setSelected(p.key)}
                className={cn(
                  "relative rounded-2xl border p-6 text-left transition-all duration-300",
                  isSelected
                    ? "border-primary/40 bg-primary/[0.06] shadow-xl shadow-primary/10 scale-[1.02]"
                    : "border-white/[0.08] bg-white/[0.02] hover:border-white/[0.15] hover:bg-white/[0.04]",
                )}
              >
                {/* Badge */}
                {p.badge && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="rounded-full bg-primary px-3.5 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-white shadow-lg shadow-primary/30">
                      {p.badge}
                    </span>
                  </div>
                )}

                {/* Selection indicator */}
                <div className={cn(
                  "absolute top-4 right-4 h-5 w-5 rounded-full border-2 flex items-center justify-center transition-all",
                  isSelected
                    ? "border-primary bg-primary"
                    : "border-white/20",
                )}>
                  {isSelected && <CheckCircle2 className="h-3.5 w-3.5 text-white" />}
                </div>

                {/* Icon */}
                <div className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-xl mb-4",
                  isSelected ? "bg-primary/20" : "bg-white/[0.06]",
                )}>
                  <Icon className={cn("h-5 w-5", isSelected ? "text-primary" : "text-white/50")} />
                </div>

                {/* Plan info */}
                <h3 className="text-lg font-bold text-white mb-1">{p.name}</h3>
                <div className="flex items-end gap-1 mb-4">
                  <span className={cn(
                    "text-3xl font-extrabold",
                    isSelected ? "text-primary" : "text-white",
                  )}>
                    {p.priceStr}
                  </span>
                  {p.period && (
                    <span className="text-sm text-white/35 mb-1">{p.period}</span>
                  )}
                </div>

                {/* Features */}
                <ul className="space-y-2.5">
                  {p.features.map(f => (
                    <li key={f} className="flex items-center gap-2.5 text-xs text-white/50">
                      <CheckCircle2 className={cn(
                        "h-3.5 w-3.5 shrink-0",
                        isSelected ? "text-primary/70" : "text-white/25",
                      )} />
                      {f}
                    </li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>

        {/* CTA */}
        <div className="flex flex-col items-center gap-4">
          <button
            onClick={handleSubscribe}
            disabled={processing}
            className={cn(
              "group relative overflow-hidden rounded-xl px-10 py-4",
              "text-base font-bold text-white tracking-wide",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              "transition-all duration-200",
              "hover:shadow-xl hover:shadow-primary/25 hover:-translate-y-0.5",
              "active:translate-y-0",
            )}
            style={{ background: "linear-gradient(135deg, hsl(160,84%,39%) 0%, hsl(160,84%,34%) 100%)" }}
          >
            <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/15 to-transparent" />
            <span className="relative flex items-center gap-2">
              {processing ? (
                <>
                  <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Processing…
                </>
              ) : selected === "enterprise" ? (
                <>
                  Contact Sales
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                </>
              ) : (
                <>
                  Start 14-Day Free Trial
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                </>
              )}
            </span>
          </button>

          <p className="text-xs text-white/25">
            {selected !== "enterprise" ? (
              <>No charge during trial · Cancel anytime · Secure payment via Razorpay</>
            ) : (
              <>Custom pricing · Tailored infrastructure · SLA guarantee</>
            )}
          </p>
        </div>

        {/* Feature comparison */}
        <div className="mt-16 max-w-3xl w-full">
          <h3 className="text-center text-sm font-bold text-white/30 uppercase tracking-widest mb-6">
            What's included
          </h3>
          <div className="grid grid-cols-4 gap-px rounded-2xl border border-white/[0.06] overflow-hidden">
            {/* Header row */}
            <div className="bg-white/[0.02] p-4 text-xs font-bold text-white/40 uppercase tracking-wider">
              Feature
            </div>
            {["Starter", "Professional", "Enterprise"].map(name => (
              <div key={name} className="bg-white/[0.02] p-4 text-center text-xs font-bold text-white/40 uppercase tracking-wider">
                {name}
              </div>
            ))}

            {/* Feature rows */}
            {[
              { label: "Trading Accounts", vals: ["2", "10", "Unlimited"] },
              { label: "Active Strategies", vals: ["5", "15", "Unlimited"] },
              { label: "Backtesting",       vals: [false, true, true] },
              { label: "Advanced Analytics", vals: [false, true, true] },
              { label: "Kill Switch",       vals: [false, true, true] },
              { label: "White Label",       vals: [false, false, true] },
              { label: "Support",           vals: ["Community", "Priority", "Dedicated"] },
            ].map((row, i) => (
              <div key={row.label} className="contents">
                <div className={cn("p-4 text-xs text-white/50", i % 2 === 0 && "bg-white/[0.01]")}>
                  {row.label}
                </div>
                {row.vals.map((val, j) => (
                  <div key={j} className={cn("p-4 text-center text-xs", i % 2 === 0 && "bg-white/[0.01]")}>
                    {typeof val === "boolean" ? (
                      val ? <CheckCircle2 className="h-4 w-4 text-primary mx-auto" /> : <span className="text-white/15">—</span>
                    ) : (
                      <span className="text-white/60 font-medium">{val}</span>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="border-t border-white/[0.05] px-8 py-4 flex items-center justify-between text-[10px] text-white/20">
        <span>&copy; {new Date().getFullYear()} ThiranAlgo. All rights reserved.</span>
        <div className="flex items-center gap-4">
          <a href="/privacy" className="hover:text-white/40 transition-colors">Privacy Policy</a>
          <a href="/contact" className="hover:text-white/40 transition-colors">Contact</a>
        </div>
      </div>
    </div>
  );
}
