"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { recordReferral } from "@/lib/firestore";
import {
  Eye, EyeOff, AlertCircle, ArrowRight,
  Zap, Shield, BarChart3, Layers,
  Lock, CheckCircle2, Star, User, Mail,
  Users, TrendingUp, TrendingDown, Clock, Sparkles, Rocket, Crown, Gift,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ── Ticker data ──────────────────────────────────────────────────────────────

const INDICES = [
  { name: "NIFTY",     value: "22,450.75", pct: "+0.56%", up: true,  color: "text-indigo-400"  },
  { name: "BANKNIFTY", value: "48,120.45", pct: "-0.18%", up: false, color: "text-violet-400"  },
  { name: "SENSEX",    value: "73,880.10", pct: "+0.42%", up: true,  color: "text-pink-400"    },
  { name: "INDIA VIX", value: "13.45",     pct: "-1.61%", up: false, color: "text-amber-400"   },
  { name: "FINNIFTY",  value: "21,340.60", pct: "+0.31%", up: true,  color: "text-cyan-400"    },
  { name: "MIDCAP",    value: "52,680.25", pct: "+0.78%", up: true,  color: "text-emerald-400" },
];

function TickerStrip() {
  const items = [...INDICES, ...INDICES];
  return (
    <div className="relative z-10 overflow-hidden border-b border-white/[0.05] bg-black/25 py-2.5">
      <div className="flex animate-ticker whitespace-nowrap">
        {items.map((idx, i) => (
          <span key={i} className="inline-flex items-center gap-2.5 px-5 shrink-0">
            <span className={cn("text-[11px] font-bold uppercase tracking-widest", idx.color)}>
              {idx.name}
            </span>
            <span className="font-mono text-sm font-semibold text-white/85">{idx.value}</span>
            <span className={cn(
              "flex items-center gap-0.5 font-mono text-[11px] font-bold",
              idx.up ? "text-emerald-400" : "text-red-400",
            )}>
              {idx.up
                ? <TrendingUp  className="h-3 w-3" />
                : <TrendingDown className="h-3 w-3" />}
              {idx.pct}
            </span>
            <span className="text-white/[0.08] px-1">|</span>
          </span>
        ))}
      </div>
    </div>
  );
}

// ── Plan data ────────────────────────────────────────────────────────────────

const PLANS = [
  {
    name: "Starter",
    price: "₹2,999",
    period: "/mo",
    icon: Rocket,
    features: ["2 accounts", "5 strategies", "Real-time data", "Community support"],
    gradient: "from-blue-500/20 to-cyan-500/20",
    border: "border-blue-500/20",
    iconColor: "text-blue-400",
  },
  {
    name: "Professional",
    price: "₹14,999",
    period: "/mo",
    icon: Crown,
    badge: "Popular",
    features: ["10 accounts", "15 strategies", "Backtesting", "Priority support"],
    gradient: "from-primary/20 to-emerald-400/20",
    border: "border-primary/25",
    iconColor: "text-primary",
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    icon: Shield,
    features: ["Unlimited", "White-label", "Dedicated infra", "SLA 99.9%"],
    gradient: "from-violet-500/20 to-purple-500/20",
    border: "border-violet-500/20",
    iconColor: "text-violet-400",
  },
];

const FEATURES_LEFT = [
  { icon: Zap,       title: "Real-time Execution",     desc: "Sub-second order routing via Dhan API v2"   },
  { icon: Shield,    title: "Smart Risk Controls",      desc: "Auto kill-switch & P&L protection per desk"  },
  { icon: BarChart3, title: "Multi-Account Management", desc: "Unified view across unlimited trading desks" },
  { icon: Layers,    title: "Strategy Automation",      desc: "Deploy, backtest & monitor live strategies"  },
];

// ── Main Signup Page ─────────────────────────────────────────────────────────

export default function SignupPage() {
  const { signUp }       = useAuth();
  const router           = useRouter();
  const searchParams     = useSearchParams();
  const refCode          = searchParams.get("ref") ?? "";
  const [name,     setName]     = useState("");
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [showPw,   setShowPw]   = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState("");
  const [mounted,  setMounted]  = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 50);
    return () => clearTimeout(t);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const cred = await signUp(email, password, name);

      // Track referral if code present
      if (refCode) {
        try {
          const { getAuth } = await import("firebase/auth");
          const uid = getAuth().currentUser?.uid;
          if (uid) await recordReferral(refCode, uid, email);
        } catch { /* non-critical */ }
      }

      router.push("/choose-plan");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      if (msg.includes("email-already-in-use")) {
        setError("An account with this email already exists. Please sign in.");
      } else if (msg.includes("weak-password")) {
        setError("Password is too weak. Use at least 6 characters.");
      } else if (msg.includes("invalid-email")) {
        setError("Please enter a valid email address.");
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex overflow-hidden" style={{ background: "#070c18" }}>

      {/* ── LEFT PANEL ──────────────────────────────────────────────────────── */}
      <div className="relative hidden lg:flex lg:w-[55%] flex-col overflow-hidden">
        <div className="absolute inset-0" style={{
          background: "linear-gradient(135deg, #070c18 0%, #0b1525 50%, #080e1c 100%)",
        }} />
        <div className="absolute inset-0 grid-pattern opacity-50" />

        <div className="absolute -top-40 -left-40 h-[500px] w-[500px] animate-float-slow orb-green opacity-60" />
        <div className="absolute top-1/3 -right-32  h-[420px] w-[420px] animate-float-slow-rev orb-indigo opacity-50" />
        <div className="absolute -bottom-32 left-1/4 h-[380px] w-[380px] animate-float-slow orb-violet opacity-40" />

        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[600px] w-[600px] rounded-full border border-white/[0.025] animate-spin-slow pointer-events-none" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[450px] w-[450px] rounded-full border border-white/[0.02] animate-spin-slow pointer-events-none" style={{ animationDirection: "reverse", animationDuration: "30s" }} />

        <TickerStrip />

        <div className="relative z-10 flex-1 flex flex-col justify-center px-12 xl:px-16 py-8">
          {/* Logo */}
          <div className="flex items-center gap-3 mb-12">
            <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 shadow-lg shadow-primary/10">
              <span className="text-2xl font-extrabold text-primary">T</span>
              <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-primary blur-[3px] opacity-60" />
            </div>
            <div className="leading-none">
              <div className="text-lg font-extrabold tracking-tight text-white">
                Thiran<span className="bg-gradient-to-r from-primary to-emerald-300 bg-clip-text text-transparent">Algo</span>
              </div>
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/35 mt-0.5">
                Professional Trading Platform
              </div>
            </div>
          </div>

          {/* Hero */}
          <div className="mb-10">
            <h1 className="text-[44px] xl:text-[54px] font-extrabold tracking-tight leading-[1.05] text-white mb-5">
              Join the<br />
              <span className="bg-gradient-to-r from-primary via-emerald-300 to-cyan-300 bg-clip-text text-transparent">
                Algo Revolution.
              </span>
            </h1>
            <p className="text-base text-white/40 leading-relaxed max-w-[440px]">
              Create your account in seconds. Choose a plan that fits your
              trading needs and start automating your options strategies today.
            </p>
          </div>

          {/* Feature grid */}
          <div className="grid grid-cols-2 gap-3 mb-10">
            {FEATURES_LEFT.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="group flex items-start gap-3 rounded-xl border border-white/[0.055] bg-white/[0.02] p-4 hover:bg-white/[0.04] hover:border-white/[0.09] transition-all duration-200 cursor-default"
              >
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/15 group-hover:bg-primary/20 transition-colors">
                  <Icon className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-[12px] font-semibold text-white/75 mb-0.5">{title}</p>
                  <p className="text-[11px] text-white/35 leading-snug">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Plans preview */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/25 mb-4">
              Plans starting at ₹2,999/month
            </p>
            <div className="grid grid-cols-3 gap-3">
              {PLANS.map(p => {
                const Icon = p.icon;
                return (
                  <div key={p.name} className={cn(
                    "rounded-xl border bg-gradient-to-br p-4",
                    p.border, p.gradient,
                  )}>
                    <div className="flex items-center gap-2 mb-2">
                      <Icon className={cn("h-4 w-4", p.iconColor)} />
                      <span className="text-[12px] font-bold text-white/70">{p.name}</span>
                      {p.badge && (
                        <span className="ml-auto rounded-full bg-primary/20 px-2 py-0.5 text-[8px] font-bold text-primary uppercase">
                          {p.badge}
                        </span>
                      )}
                    </div>
                    <div className="flex items-end gap-0.5 mb-2">
                      <span className="text-lg font-extrabold text-white/80">{p.price}</span>
                      {p.period && <span className="text-[11px] text-white/30 mb-0.5">{p.period}</span>}
                    </div>
                    <div className="space-y-1">
                      {p.features.map(f => (
                        <div key={f} className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-3 w-3 text-white/20" />
                          <span className="text-[10px] text-white/40">{f}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ── RIGHT PANEL ─────────────────────────────────────────────────────── */}
      <div className="relative flex flex-1 flex-col items-center justify-center px-8 py-10"
        style={{ background: "linear-gradient(180deg, #080d1c 0%, #060b18 100%)" }}
      >
        <div className="absolute inset-0 grid-pattern opacity-20" />
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />
        <div className="absolute inset-y-0 left-0 w-px hidden lg:block"
          style={{ background: "linear-gradient(180deg, transparent, rgba(16,185,129,0.15) 30%, rgba(16,185,129,0.15) 70%, transparent)" }}
        />

        {/* Decorative orbs */}
        <div className="absolute -top-24 -right-24 h-[300px] w-[300px] orb-indigo opacity-20 pointer-events-none" />
        <div className="absolute -bottom-20 -left-20 h-[250px] w-[250px] orb-green opacity-15 pointer-events-none" />

        {/* Mobile logo */}
        <div className="lg:hidden flex items-center gap-2.5 mb-8 relative z-10">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/30 bg-primary/10">
            <span className="text-lg font-extrabold text-primary">T</span>
          </div>
          <span className="text-lg font-bold text-white">
            Thiran<span className="bg-gradient-to-r from-primary to-emerald-300 bg-clip-text text-transparent">Algo</span>
          </span>
        </div>

        {/* Form wrapper */}
        <div className={cn(
          "relative z-10 w-full max-w-[460px] transition-all duration-700 ease-out",
          mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6",
        )}>

          {/* Outer glow */}
          <div className="absolute -inset-[1px] rounded-3xl pointer-events-none"
            style={{
              background: "linear-gradient(135deg, rgba(16,185,129,0.2) 0%, transparent 50%, rgba(99,102,241,0.15) 100%)",
              borderRadius: "24px",
            }}
          />

          {/* Card */}
          <div
            className="relative rounded-3xl border border-white/[0.08] backdrop-blur-2xl px-10 py-10 shadow-2xl"
            style={{ background: "rgba(10,15,30,0.85)" }}
          >
            <div className="absolute top-0 left-10 right-10 h-px"
              style={{ background: "linear-gradient(90deg, transparent, rgba(16,185,129,0.4), transparent)" }}
            />

            {/* Desktop logo */}
            <div className="hidden lg:flex items-center gap-3 mb-8">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/30 bg-primary/10">
                <span className="text-lg font-extrabold text-primary">T</span>
              </div>
              <div className="leading-none">
                <div className="text-base font-extrabold tracking-tight text-white">
                  Thiran<span className="bg-gradient-to-r from-primary to-emerald-300 bg-clip-text text-transparent">Algo</span>
                </div>
                <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/30 mt-0.5">
                  Trading Platform
                </div>
              </div>
            </div>

            {/* Heading */}
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-3">
                <div className="h-5 w-0.5 rounded-full bg-gradient-to-b from-primary to-emerald-400" />
                <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary/80">
                  Create Account
                </span>
              </div>
              <h2 className="text-3xl font-extrabold text-white mb-2 tracking-tight">
                Get started
              </h2>
              <p className="text-[15px] text-white/40 leading-snug">
                Create your account and choose a plan to begin trading
              </p>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/[0.07] px-4 py-3.5 mb-6">
                <AlertCircle className="h-4.5 w-4.5 text-red-400 shrink-0" />
                <p className="text-sm text-red-400">{error}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Name field */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold uppercase tracking-[0.15em] text-white/40">
                  Full name
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="John Doe"
                    required
                    className={cn(
                      "w-full rounded-xl border border-white/[0.08] px-4 py-3.5 pl-12",
                      "text-[15px] text-white placeholder:text-white/20",
                      "bg-white/[0.04]",
                      "focus:outline-none focus:border-primary/50 focus:bg-primary/[0.03] focus:ring-1 focus:ring-primary/25",
                      "transition-all duration-200",
                    )}
                  />
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-white/20" />
                </div>
              </div>

              {/* Email field */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold uppercase tracking-[0.15em] text-white/40">
                  Email address
                </label>
                <div className="relative">
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    className={cn(
                      "w-full rounded-xl border border-white/[0.08] px-4 py-3.5 pl-12",
                      "text-[15px] text-white placeholder:text-white/20",
                      "bg-white/[0.04]",
                      "focus:outline-none focus:border-primary/50 focus:bg-primary/[0.03] focus:ring-1 focus:ring-primary/25",
                      "transition-all duration-200",
                    )}
                  />
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-white/20" />
                </div>
              </div>

              {/* Password field */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold uppercase tracking-[0.15em] text-white/40">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPw ? "text" : "password"}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    required
                    className={cn(
                      "w-full rounded-xl border border-white/[0.08] px-4 py-3.5 pr-12 pl-12",
                      "text-[15px] text-white placeholder:text-white/20",
                      "bg-white/[0.04]",
                      "focus:outline-none focus:border-primary/50 focus:bg-primary/[0.03] focus:ring-1 focus:ring-primary/25",
                      "transition-all duration-200",
                    )}
                  />
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-white/20" />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPw(!showPw)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-white/25 hover:text-white/55 transition-colors"
                  >
                    {showPw
                      ? <EyeOff className="h-5 w-5" />
                      : <Eye    className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              {/* Trial badge */}
              <div className="flex items-center gap-2.5 rounded-xl bg-primary/[0.06] border border-primary/15 px-4 py-3">
                <Sparkles className="h-4 w-4 text-primary shrink-0" />
                <p className="text-[13px] text-primary/80">
                  All plans include a <span className="font-bold text-primary">14-day free trial</span>
                </p>
              </div>

              {/* Referral badge */}
              {refCode && (
                <div className="flex items-center gap-2.5 rounded-xl bg-amber-500/[0.06] border border-amber-500/15 px-4 py-3">
                  <Gift className="h-4 w-4 text-amber-400 shrink-0" />
                  <p className="text-[13px] text-amber-400/80">
                    Referred by code: <span className="font-bold text-amber-400 font-mono">{refCode}</span>
                  </p>
                </div>
              )}

              {/* Submit button */}
              <button
                type="submit"
                disabled={loading}
                className={cn(
                  "group relative mt-1 w-full overflow-hidden rounded-xl py-4",
                  "text-[15px] font-bold text-white tracking-wide",
                  "disabled:opacity-50 disabled:cursor-not-allowed",
                  "transition-all duration-200",
                  "hover:shadow-xl hover:shadow-primary/20 hover:-translate-y-0.5",
                  "active:translate-y-0",
                )}
                style={{ background: "linear-gradient(135deg, hsl(160,84%,39%) 0%, hsl(160,84%,34%) 100%)" }}
              >
                <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/15 to-transparent" />
                <span className="relative flex items-center justify-center gap-2.5">
                  {loading ? (
                    <>
                      <span className="h-5 w-5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                      Creating account…
                    </>
                  ) : (
                    <>
                      Create Account & Choose Plan
                      <ArrowRight className="h-5 w-5 group-hover:translate-x-0.5 transition-transform duration-150" />
                    </>
                  )}
                </span>
              </button>
            </form>

            {/* Divider */}
            <div className="flex items-center gap-3 my-7">
              <div className="flex-1 h-px bg-white/[0.06]" />
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/20">
                or
              </span>
              <div className="flex-1 h-px bg-white/[0.06]" />
            </div>

            {/* Sign in link (prominent button) */}
            <a
              href="/login"
              className="group flex items-center justify-center gap-2 w-full rounded-xl border border-white/[0.1] py-3.5 text-[15px] font-semibold text-white/70 hover:text-white hover:border-primary/30 hover:bg-primary/[0.04] transition-all duration-200"
            >
              Already have an account? Sign in
            </a>
          </div>
        </div>

        {/* Social proof below card */}
        <div className={cn(
          "relative z-10 mt-8 w-full max-w-[460px] transition-all duration-1000 delay-200",
          mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4",
        )}>
          {/* Stats strip */}
          <div className="flex items-center justify-between px-1 mb-5">
            {[
              { icon: Users, val: "500+", label: "Active Traders" },
              { icon: TrendingUp, val: "₹12Cr+", label: "Volume Managed" },
              { icon: Clock, val: "99.9%", label: "Uptime" },
            ].map(s => (
              <div key={s.label} className="flex items-center gap-2.5">
                <s.icon className="h-4 w-4 text-primary/40" />
                <div>
                  <span className="block text-sm font-bold text-white/60">{s.val}</span>
                  <span className="block text-[10px] text-white/25">{s.label}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Testimonial */}
          <div className="rounded-2xl border border-white/[0.05] bg-white/[0.02] px-6 py-5">
            <div className="flex items-center gap-1 mb-3">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              ))}
            </div>
            <p className="text-[14px] text-white/50 leading-relaxed italic mb-4">
              &ldquo;Moved from manual trading to ThiranAlgo and never looked back.
              The strategy automation and risk controls are game-changing.&rdquo;
            </p>
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-full bg-cyan-500/20 flex items-center justify-center text-[11px] font-bold text-cyan-400">
                RK
              </div>
              <div>
                <p className="text-[13px] font-semibold text-white/60">Rajiv Kumar</p>
                <p className="text-[11px] text-white/25">Prop Desk Manager, Bangalore</p>
              </div>
            </div>
          </div>

          {/* Trust bar */}
          <div className="flex items-center justify-between px-2 mt-5">
            {[
              { icon: Shield,       label: "AES-256 Encrypted" },
              { icon: Lock,         label: "SOC 2 Compliant"   },
              { icon: CheckCircle2, label: "SEBI Ready"        },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-1.5">
                <Icon className="h-3.5 w-3.5 text-white/20" />
                <span className="text-[11px] font-medium text-white/25">{label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Corner branding */}
        <div className={cn(
          "absolute bottom-6 right-6 hidden xl:flex items-center gap-1.5 transition-all duration-1000 delay-500",
          mounted ? "opacity-100" : "opacity-0",
        )}>
          <div className="h-1.5 w-1.5 rounded-full bg-primary/50 animate-pulse" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-white/20">
            ThiranAlgo · v2.0
          </span>
        </div>
      </div>
    </div>
  );
}
