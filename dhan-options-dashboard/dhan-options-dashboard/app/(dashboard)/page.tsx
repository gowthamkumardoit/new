"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  TrendingUp, TrendingDown, Zap, Shield, BarChart3, Layers,
  Bell, Activity, ArrowRight, CheckCircle2, ChevronRight,
  Star, Users, LineChart, Lock, Rocket, Globe,
  Brain, Target, BarChart2, RefreshCw, AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { MarketingNavbar } from "@/components/marketing/Navbar";
import { MarketingFooter } from "@/components/marketing/Footer";

// ── Static data ───────────────────────────────────────────────────────────────

const INDICES = [
  { name: "NIFTY 50",   value: "22,450.75", pct: "+0.56%", change: "+124.30", up: true,  color: "text-indigo-400"  },
  { name: "BANKNIFTY",  value: "48,120.45", pct: "-0.18%", change: "-87.20",  up: false, color: "text-violet-400"  },
  { name: "SENSEX",     value: "73,880.10", pct: "+0.42%", change: "+312.50", up: true,  color: "text-pink-400"    },
  { name: "INDIA VIX",  value: "13.45",     pct: "-1.61%", change: "-0.22",   up: false, color: "text-amber-400"   },
  { name: "FINNIFTY",   value: "21,340.60", pct: "+0.31%", change: "+66.10",  up: true,  color: "text-cyan-400"    },
  { name: "MIDCAP 150", value: "52,680.25", pct: "+0.78%", change: "+408.15", up: true,  color: "text-emerald-400" },
];

const FEATURES = [
  {
    icon: Brain,
    title: "AI-Powered Strategies",
    desc: "Build and deploy sophisticated options strategies with our intelligent strategy engine. Backtest on years of historical data before going live.",
    color: "from-violet-500/20 to-violet-500/5",
    border: "border-violet-500/20",
    iconBg: "bg-violet-500/15",
    iconColor: "text-violet-400",
  },
  {
    icon: Users,
    title: "Multi-Account Management",
    desc: "Control unlimited trading accounts from a single unified dashboard. Group accounts, sync strategies, and monitor all positions in real-time.",
    color: "from-primary/20 to-primary/5",
    border: "border-primary/20",
    iconBg: "bg-primary/15",
    iconColor: "text-primary",
  },
  {
    icon: Shield,
    title: "Advanced Risk Controls",
    desc: "Protect your capital with automated kill switches, P&L exit triggers, per-account loss limits, and real-time position monitoring.",
    color: "from-rose-500/20 to-rose-500/5",
    border: "border-rose-500/20",
    iconBg: "bg-rose-500/15",
    iconColor: "text-rose-400",
  },
  {
    icon: Zap,
    title: "Real-time Execution",
    desc: "Sub-second order routing directly via Dhan API v2. Market, limit, SL orders with smart retry logic and execution confirmation.",
    color: "from-amber-500/20 to-amber-500/5",
    border: "border-amber-500/20",
    iconBg: "bg-amber-500/15",
    iconColor: "text-amber-400",
  },
  {
    icon: BarChart3,
    title: "Options Analytics",
    desc: "Full options chain with real-time Greeks, IV rank, PCR, MaxPain, OI analysis and built-in signal detection for every expiry.",
    color: "from-cyan-500/20 to-cyan-500/5",
    border: "border-cyan-500/20",
    iconBg: "bg-cyan-500/15",
    iconColor: "text-cyan-400",
  },
  {
    icon: Bell,
    title: "Smart Notifications",
    desc: "Never miss a signal. Instant alerts for entries, exits, risk breaches, and system events with customizable delivery channels.",
    color: "from-indigo-500/20 to-indigo-500/5",
    border: "border-indigo-500/20",
    iconBg: "bg-indigo-500/15",
    iconColor: "text-indigo-400",
  },
];

const STEPS = [
  {
    num: "01",
    icon: Globe,
    title: "Connect Your Accounts",
    desc: "Link your Dhan trading accounts using secure API credentials. Your tokens are AES-256 encrypted and never leave your environment.",
  },
  {
    num: "02",
    icon: Target,
    title: "Configure Your Strategy",
    desc: "Use our visual strategy builder to define entry/exit rules, position sizing, risk parameters, and execution conditions.",
  },
  {
    num: "03",
    icon: Rocket,
    title: "Deploy & Automate",
    desc: "Go live with one click. Monitor real-time P&L, receive instant alerts, and let ThiranAlgo handle execution 24/7.",
  },
];

const PRICING = [
  {
    name: "Starter",
    price: "₹2,999",
    period: "/month",
    desc: "Perfect for getting started with algorithmic trading.",
    features: [
      "2 trading accounts",
      "5 active strategies",
      "Basic options analytics",
      "Real-time market data",
      "Email notifications",
      "Community support",
    ],
    cta: "Start 14-Day Trial",
    highlight: false,
    badge: null,
  },
  {
    name: "Professional",
    price: "₹14,999",
    period: "/month",
    desc: "For serious traders who demand full automation and scale.",
    features: [
      "Up to 10 trading accounts",
      "15 active strategies",
      "Advanced options analytics",
      "Backtesting engine",
      "Kill switch & P&L exit",
      "Priority support",
      "Multi-account sync",
      "Custom alerts & webhooks",
    ],
    cta: "Start 14-Day Trial",
    highlight: true,
    badge: "Most Popular",
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    desc: "White-label solution for prop desks and institutions.",
    features: [
      "Unlimited accounts",
      "White-label branding",
      "Dedicated infrastructure",
      "Custom strategy modules",
      "SLA guarantee (99.9%)",
      "Dedicated account manager",
      "API access & integrations",
      "On-premise deployment",
    ],
    cta: "Contact Sales",
    highlight: false,
    badge: null,
  },
];

const TESTIMONIALS = [
  {
    name: "Arjun Mehta",
    role: "Independent Options Trader, Mumbai",
    avatar: "AM",
    color: "bg-violet-500/20 text-violet-400",
    quote: "ThiranAlgo transformed how I trade. Managing 8 accounts simultaneously while keeping risk perfectly controlled — something I couldn't imagine before. The kill-switch alone saved me ₹3L on a bad day.",
    stars: 5,
  },
  {
    name: "Priya Krishnamurthy",
    role: "Prop Desk Head, Chennai",
    avatar: "PK",
    color: "bg-primary/20 text-primary",
    quote: "The backtesting engine is phenomenal. We validated 3 years of strategy data before going live. The options analytics and real-time Greeks give our desk a genuine edge over manual trading.",
    stars: 5,
  },
  {
    name: "Rahul Sharma",
    role: "NIFTY & BankNIFTY Specialist, Delhi",
    avatar: "RS",
    color: "bg-amber-500/20 text-amber-400",
    quote: "I was skeptical at first, but the automated execution and multi-account sync is flawless. The P&L dashboard gives me a real-time view across all positions. Absolutely worth every rupee.",
    stars: 5,
  },
];

const STATS = [
  { label: "Active Traders",        val: "500+",    icon: Users    },
  { label: "Strategies Deployed",   val: "2,400+",  icon: Layers   },
  { label: "Daily Trades Executed", val: "18,000+", icon: Zap      },
  { label: "Platform Uptime",       val: "99.9%",   icon: Activity },
];

const OPTION_ROWS = [
  { strike: 22400, callLTP: "148.50", callChg: "+8.3%", putLTP: "92.40",  putChg: "-5.1%",  atm: false },
  { strike: 22450, callLTP: "115.25", callChg: "+6.2%", putLTP: "118.75", putChg: "-7.8%",  atm: false },
  { strike: 22500, callLTP: "88.60",  callChg: "+4.1%", putLTP: "152.30", putChg: "-11.2%", atm: true  },
  { strike: 22550, callLTP: "64.20",  callChg: "-1.4%", putLTP: "192.40", putChg: "-14.8%", atm: false },
  { strike: 22600, callLTP: "44.80",  callChg: "-3.9%", putLTP: "240.10", putChg: "-20.1%", atm: false },
];

// ── Sub-components ────────────────────────────────────────────────────────────

function TickerBanner() {
  const items = [...INDICES, ...INDICES];
  return (
    <div className="overflow-hidden border-y border-white/[0.05] bg-black/30 py-2.5">
      <div className="flex animate-ticker whitespace-nowrap">
        {items.map((idx, i) => (
          <span key={i} className="inline-flex items-center gap-2.5 px-6 shrink-0">
            <span className={cn("text-[10px] font-bold uppercase tracking-widest", idx.color)}>{idx.name}</span>
            <span className="font-mono text-xs font-semibold text-white/85">{idx.value}</span>
            <span className={cn("flex items-center gap-0.5 font-mono text-[10px] font-bold",
              idx.up ? "text-emerald-400" : "text-red-400")}>
              {idx.up ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
              {idx.pct}
            </span>
            <span className="text-white/[0.07] px-1">|</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function AnimatedOptionsChain() {
  const [scanRow, setScanRow]   = useState(2);
  const [tick, setTick]         = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setScanRow(r => (r + 1) % OPTION_ROWS.length);
      setTick(t => t + 1);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="rounded-2xl border border-white/[0.09] bg-[#0b1525]/80 backdrop-blur-xl overflow-hidden shadow-2xl shadow-black/50">
      <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          <span className="text-[11px] font-bold uppercase tracking-widest text-white/55">
            NIFTY 50 Live Options Chain
          </span>
        </div>
        <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[9px] font-bold text-primary uppercase tracking-wider">Live</span>
      </div>
      <div className="grid grid-cols-[1fr_70px_1fr] px-5 py-2 text-[9px] font-bold uppercase tracking-widest text-white/25 border-b border-white/[0.04]">
        <span>CALLS  LTP  Δ</span>
        <span className="text-center">STRIKE</span>
        <span className="text-right">Δ  LTP  PUTS</span>
      </div>
      {OPTION_ROWS.map((row, i) => (
        <div key={row.strike} className={cn(
          "grid grid-cols-[1fr_70px_1fr] px-5 py-2 text-[11px] transition-colors duration-300",
          row.atm  && "bg-primary/[0.06] border-y border-primary/[0.12]",
          !row.atm && scanRow === i && "bg-white/[0.025]",
        )}>
          <div className="flex items-center gap-2">
            <span className={cn("font-mono font-semibold", row.atm ? "text-emerald-300" : "text-white/75")}>{row.callLTP}</span>
            <span className="text-[9px] font-mono text-emerald-400/80">{row.callChg}</span>
          </div>
          <div className="flex items-center justify-center">
            <span className={cn("font-mono font-bold text-[11px]", row.atm ? "text-primary" : "text-white/40")}>
              {row.strike}
              {row.atm && <span className="ml-1 text-[7px] font-extrabold text-primary/70">ATM</span>}
            </span>
          </div>
          <div className="flex items-center justify-end gap-2">
            <span className="text-[9px] font-mono text-red-400/80">{row.putChg}</span>
            <span className={cn("font-mono font-semibold", row.atm ? "text-red-300" : "text-white/75")}>{row.putLTP}</span>
          </div>
        </div>
      ))}
      <div className="flex items-center justify-between px-5 py-2.5 border-t border-white/[0.04] bg-black/20">
        <div className="flex items-center gap-4">
          {[["PCR", "1.24"], ["MaxPain", "22,500"], ["IV Rank", "42%"]].map(([k, v]) => (
            <div key={k} className="flex items-center gap-1.5">
              <span className="text-[9px] text-white/25">{k}</span>
              <span className="font-mono text-[10px] font-semibold text-primary/70">{v}</span>
            </div>
          ))}
        </div>
        <span className="font-mono text-[9px] text-white/20">
          {tick % 2 === 0 ? "just now" : "1s ago"}
        </span>
      </div>
    </div>
  );
}

// ── Main Landing Page ─────────────────────────────────────────────────────────

export default function LandingPage() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 60);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="min-h-screen text-white" style={{ background: "#070c18" }}>
      <MarketingNavbar />

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <section className="relative min-h-screen flex flex-col overflow-hidden pt-20">
        {/* Background layers */}
        <div className="absolute inset-0 grid-pattern opacity-40" />
        <div className="absolute inset-0 orb-green opacity-30" style={{ top: "-20%", left: "-10%", width: "60%", height: "80%" }} />
        <div className="absolute orb-indigo opacity-25" style={{ bottom: "-10%", right: "-5%", width: "50%", height: "70%" }} />
        <div className="absolute orb-violet opacity-20" style={{ top: "40%", left: "40%", width: "40%", height: "50%" }} />
        {/* Rings */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[900px] w-[900px] rounded-full border border-white/[0.02] animate-spin-slow pointer-events-none" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[650px] w-[650px] rounded-full border border-white/[0.025] animate-spin-slow pointer-events-none" style={{ animationDirection: "reverse", animationDuration: "28s" }} />

        <div className="relative z-10 flex flex-1 items-center">
          <div className="mx-auto max-w-7xl px-6 py-20 w-full">
            <div className="grid lg:grid-cols-2 gap-16 items-center">

              {/* Left: text */}
              <div className={cn(
                "transition-all duration-700",
                mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6",
              )}>
                {/* Badge */}
                <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/8 px-4 py-1.5 mb-7">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-primary">
                    Now in Beta · 500+ Traders
                  </span>
                  <ChevronRight className="h-3 w-3 text-primary/60" />
                </div>

                {/* Headline */}
                <h1 className="text-5xl lg:text-6xl xl:text-7xl font-extrabold tracking-tight leading-[1.0] mb-6">
                  Trade Options<br />
                  With{" "}
                  <span className="bg-gradient-to-r from-primary via-emerald-300 to-cyan-300 bg-clip-text text-transparent">
                    Algorithmic
                  </span>
                  <br />Precision.
                </h1>

                {/* Subtext */}
                <p className="text-lg text-white/40 leading-relaxed mb-9 max-w-lg">
                  ThiranAlgo is a professional-grade SaaS platform for deploying, backtesting,
                  and automating options strategies across multiple Dhan accounts — with real-time
                  risk controls built in.
                </p>

                {/* CTAs */}
                <div className="flex flex-wrap items-center gap-4 mb-10">
                  <Link href="/signup"
                    className="group relative overflow-hidden rounded-2xl px-7 py-4 text-sm font-bold text-white transition-all hover:shadow-2xl hover:shadow-primary/25 hover:-translate-y-0.5"
                    style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
                    <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-600 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                    <span className="relative flex items-center gap-2">
                      Start 14-Day Free Trial
                      <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </Link>
                  <a href="#demo"
                    className="flex items-center gap-2 rounded-2xl border border-white/[0.1] px-7 py-4 text-sm font-semibold text-white/70 hover:text-white hover:border-white/25 hover:bg-white/[0.04] transition-all">
                    <BarChart2 className="h-4 w-4" />
                    Live Demo
                  </a>
                </div>

                {/* Social proof */}
                <div className="flex items-center gap-4">
                  <div className="flex -space-x-2">
                    {["AM", "PK", "RS", "VN", "DS"].map((init, i) => (
                      <div key={i} className={cn(
                        "flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#070c18] text-[10px] font-bold",
                        ["bg-violet-500/40 text-violet-300", "bg-primary/40 text-primary", "bg-amber-500/40 text-amber-300", "bg-cyan-500/40 text-cyan-300", "bg-rose-500/40 text-rose-300"][i],
                      )}>
                        {init}
                      </div>
                    ))}
                  </div>
                  <div>
                    <div className="flex items-center gap-1 mb-0.5">
                      {[0,1,2,3,4].map(i => <Star key={i} className="h-3 w-3 fill-amber-400 text-amber-400" />)}
                      <span className="ml-1 text-xs font-bold text-white/60">4.9</span>
                    </div>
                    <p className="text-[11px] text-white/35">Trusted by 500+ professional traders</p>
                  </div>
                </div>
              </div>

              {/* Right: animated UI mockup */}
              <div className={cn(
                "transition-all duration-700 delay-200",
                mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8",
              )}>
                <AnimatedOptionsChain />

                {/* Floating stat cards */}
                <div className="mt-4 grid grid-cols-3 gap-3">
                  {[
                    { label: "Total P&L",    val: "+₹2.34L", up: true  },
                    { label: "Win Rate",      val: "68.4%",   up: true  },
                    { label: "Active Trades", val: "12",      up: null  },
                  ].map(c => (
                    <div key={c.label} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3 text-center">
                      <p className={cn(
                        "font-mono text-base font-bold",
                        c.up === true ? "text-emerald-400" : c.up === false ? "text-red-400" : "text-white",
                      )}>
                        {c.val}
                      </p>
                      <p className="text-[10px] text-white/30 mt-0.5">{c.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="relative z-10 flex justify-center pb-10 animate-bounce">
          <div className="flex h-9 w-6 items-start justify-center rounded-full border border-white/[0.12] pt-1.5">
            <div className="h-1.5 w-0.5 rounded-full bg-white/40 animate-pulse" />
          </div>
        </div>
      </section>

      {/* ── TICKER ────────────────────────────────────────────────────────── */}
      <TickerBanner />

      {/* ── STATS ─────────────────────────────────────────────────────────── */}
      <section className="relative py-20 border-b border-white/[0.05]">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            {STATS.map(({ label, val, icon: Icon }) => (
              <div key={label} className="group rounded-2xl border border-white/[0.07] bg-white/[0.02] p-6 text-center hover:bg-white/[0.04] hover:border-white/[0.12] transition-all">
                <div className="flex justify-center mb-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 group-hover:bg-primary/15 transition-colors">
                    <Icon className="h-5 w-5 text-primary" />
                  </div>
                </div>
                <p className="font-mono text-3xl font-extrabold text-white mb-1">{val}</p>
                <p className="text-xs text-white/40 font-medium">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURES ──────────────────────────────────────────────────────── */}
      <section id="features" className="relative py-24">
        <div className="mx-auto max-w-7xl px-6">
          {/* Header */}
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-4 py-1.5 mb-5">
              <Zap className="h-3.5 w-3.5 text-primary" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-white/55">Platform Features</span>
            </div>
            <h2 className="text-4xl lg:text-5xl font-extrabold tracking-tight mb-5">
              Everything you need to{" "}
              <span className="bg-gradient-to-r from-primary to-emerald-300 bg-clip-text text-transparent">
                trade algorithmically
              </span>
            </h2>
            <p className="text-base text-white/40 max-w-2xl mx-auto leading-relaxed">
              From strategy conception to live execution, ThiranAlgo provides every tool
              a professional options trader needs in a single unified platform.
            </p>
          </div>

          {/* Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map(({ icon: Icon, title, desc, color, border, iconBg, iconColor }) => (
              <div key={title} className={cn(
                "group relative rounded-2xl border p-6 transition-all duration-300",
                "hover:-translate-y-1 hover:shadow-xl hover:shadow-black/30",
                border,
                "bg-gradient-to-br",
                color,
              )}>
                <div className={cn("mb-4 flex h-11 w-11 items-center justify-center rounded-2xl", iconBg)}>
                  <Icon className={cn("h-5 w-5", iconColor)} />
                </div>
                <h3 className="text-base font-bold text-white mb-2">{title}</h3>
                <p className="text-sm text-white/45 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ──────────────────────────────────────────────────── */}
      <section id="how-it-works" className="relative py-24 border-t border-white/[0.05]">
        <div className="absolute inset-0 orb-green opacity-10" style={{ left: "30%", top: "10%" }} />
        <div className="mx-auto max-w-7xl px-6 relative z-10">
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-4 py-1.5 mb-5">
              <RefreshCw className="h-3.5 w-3.5 text-primary" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-white/55">How It Works</span>
            </div>
            <h2 className="text-4xl lg:text-5xl font-extrabold tracking-tight mb-5">
              Up and running in{" "}
              <span className="bg-gradient-to-r from-primary to-emerald-300 bg-clip-text text-transparent">
                minutes
              </span>
            </h2>
            <p className="text-base text-white/40 max-w-xl mx-auto">
              No complex setup. Connect, configure, and deploy your first automated strategy in under 10 minutes.
            </p>
          </div>

          <div className="relative grid md:grid-cols-3 gap-8">
            {/* Connector line */}
            <div className="hidden md:block absolute top-16 left-1/3 right-1/3 h-px bg-gradient-to-r from-primary/30 via-primary/60 to-primary/30" />
            <div className="hidden md:block absolute top-16 right-1/3 w-1/3 h-px bg-gradient-to-r from-primary/30 to-primary/10" />

            {STEPS.map(({ num, icon: Icon, title, desc }) => (
              <div key={num} className="relative flex flex-col items-center text-center group">
                {/* Number circle */}
                <div className="relative mb-6">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 group-hover:bg-primary/15 group-hover:border-primary/50 transition-all shadow-lg shadow-primary/10">
                    <Icon className="h-7 w-7 text-primary" />
                  </div>
                  <div className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[10px] font-extrabold text-white shadow-lg shadow-primary/30">
                    {num.slice(-1)}
                  </div>
                </div>
                <h3 className="text-lg font-bold text-white mb-3">{title}</h3>
                <p className="text-sm text-white/40 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── LIVE DEMO ─────────────────────────────────────────────────────── */}
      <section id="demo" className="relative py-24 border-t border-white/[0.05] overflow-hidden">
        <div className="absolute inset-0 orb-indigo opacity-15" style={{ right: "-5%", top: "0%", width: "50%", height: "100%" }} />
        <div className="mx-auto max-w-7xl px-6 relative z-10">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-4 py-1.5 mb-6">
                <LineChart className="h-3.5 w-3.5 text-cyan-400" />
                <span className="text-[11px] font-bold uppercase tracking-widest text-white/55">Live Analytics</span>
              </div>
              <h2 className="text-4xl font-extrabold tracking-tight mb-5">
                Real-time Options{" "}
                <span className="bg-gradient-to-r from-cyan-400 to-primary bg-clip-text text-transparent">
                  Intelligence
                </span>
              </h2>
              <p className="text-base text-white/40 leading-relaxed mb-8">
                Every Greek, every OI change, every signal — live and refreshing every second.
                Make data-driven decisions with institutional-grade analytics at your fingertips.
              </p>

              <div className="space-y-4">
                {[
                  { icon: BarChart3,     label: "Full options chain with live Greeks (Delta, Gamma, Theta, Vega)" },
                  { icon: Target,        label: "MaxPain, PCR, IV Rank, and OI buildup signals" },
                  { icon: AlertTriangle, label: "Automated anomaly detection and entry signals"                   },
                  { icon: RefreshCw,     label: "1-second refresh with WebSocket data streaming"                  },
                ].map(({ icon: Icon, label }) => (
                  <div key={label} className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-cyan-500/15">
                      <Icon className="h-3.5 w-3.5 text-cyan-400" />
                    </div>
                    <p className="text-sm text-white/55 leading-snug">{label}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative">
              <AnimatedOptionsChain />
              {/* Glow behind chart */}
              <div className="absolute -inset-4 rounded-3xl bg-cyan-500/5 blur-2xl -z-10" />
            </div>
          </div>
        </div>
      </section>

      {/* ── PRICING ───────────────────────────────────────────────────────── */}
      <section id="pricing" className="relative py-24 border-t border-white/[0.05]">
        <div className="absolute inset-0 orb-violet opacity-10" style={{ left: "20%", top: "0%", width: "60%", height: "80%" }} />
        <div className="mx-auto max-w-7xl px-6 relative z-10">
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-4 py-1.5 mb-5">
              <Star className="h-3.5 w-3.5 text-amber-400" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-white/55">Pricing Plans</span>
            </div>
            <h2 className="text-4xl lg:text-5xl font-extrabold tracking-tight mb-5">
              Simple,{" "}
              <span className="bg-gradient-to-r from-amber-400 to-primary bg-clip-text text-transparent">
                transparent pricing
              </span>
            </h2>
            <p className="text-base text-white/40 max-w-lg mx-auto">
              Start free and scale as you grow. No hidden fees, no lock-in contracts.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 items-start">
            {PRICING.map(plan => (
              <div key={plan.name} className={cn(
                "relative rounded-2xl border p-7 transition-all duration-300",
                plan.highlight
                  ? "border-primary/40 bg-gradient-to-b from-primary/10 to-primary/[0.03] shadow-2xl shadow-primary/10 scale-[1.02]"
                  : "border-white/[0.08] bg-white/[0.02] hover:border-white/[0.15] hover:bg-white/[0.04]",
              )}>
                {plan.badge && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                    <span className="rounded-full bg-primary px-4 py-1 text-[10px] font-extrabold uppercase tracking-widest text-white shadow-lg shadow-primary/30">
                      {plan.badge}
                    </span>
                  </div>
                )}

                {/* Plan header */}
                <div className="mb-6">
                  <h3 className="text-lg font-bold text-white mb-1">{plan.name}</h3>
                  <p className="text-xs text-white/40 mb-5">{plan.desc}</p>
                  <div className="flex items-end gap-1">
                    <span className="text-4xl font-extrabold text-white">{plan.price}</span>
                    <span className="text-sm text-white/40 mb-1">{plan.period}</span>
                  </div>
                </div>

                {/* Features */}
                <ul className="space-y-2.5 mb-8">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-start gap-2.5">
                      <CheckCircle2 className={cn(
                        "h-4 w-4 mt-0.5 shrink-0",
                        plan.highlight ? "text-primary" : "text-white/30",
                      )} />
                      <span className="text-sm text-white/60">{f}</span>
                    </li>
                  ))}
                </ul>

                {/* CTA */}
                <Link href="/signup" className={cn(
                  "block w-full rounded-xl py-3.5 text-center text-sm font-bold transition-all",
                  plan.highlight
                    ? "text-white hover:shadow-lg hover:shadow-primary/20 hover:-translate-y-0.5"
                    : "border border-white/[0.1] text-white/70 hover:text-white hover:border-white/25 hover:bg-white/[0.04]",
                )}
                  style={plan.highlight ? { background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" } : undefined}>
                  {plan.cta}
                </Link>
              </div>
            ))}
          </div>

          <p className="text-center text-xs text-white/25 mt-8">
            All plans include a 14-day free trial. No credit card required to start.
          </p>
        </div>
      </section>

      {/* ── TESTIMONIALS ──────────────────────────────────────────────────── */}
      <section className="relative py-24 border-t border-white/[0.05]">
        <div className="mx-auto max-w-7xl px-6">
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-4 py-1.5 mb-5">
              <Star className="h-3.5 w-3.5 text-primary" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-white/55">Trader Stories</span>
            </div>
            <h2 className="text-4xl font-extrabold tracking-tight mb-5">
              Loved by{" "}
              <span className="bg-gradient-to-r from-primary to-emerald-300 bg-clip-text text-transparent">
                professional traders
              </span>
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {TESTIMONIALS.map(t => (
              <div key={t.name} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-6 hover:bg-white/[0.04] hover:border-white/[0.12] transition-all">
                {/* Stars */}
                <div className="flex items-center gap-1 mb-4">
                  {Array.from({ length: t.stars }).map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                {/* Quote */}
                <p className="text-sm text-white/55 leading-relaxed mb-6 italic">"{t.quote}"</p>
                {/* Author */}
                <div className="flex items-center gap-3">
                  <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold", t.color)}>
                    {t.avatar}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{t.name}</p>
                    <p className="text-[11px] text-white/35">{t.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FINAL CTA ─────────────────────────────────────────────────────── */}
      <section className="relative py-24 overflow-hidden border-t border-white/[0.05]">
        <div className="absolute inset-0 orb-green opacity-20" style={{ left: "20%", top: "-20%", width: "60%", height: "150%" }} />
        <div className="mx-auto max-w-4xl px-6 text-center relative z-10">
          <div className="rounded-3xl border border-primary/20 bg-gradient-to-b from-primary/10 to-transparent p-12 lg:p-16">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-4 py-1.5 mb-7">
              <Rocket className="h-3.5 w-3.5 text-primary" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-primary">Get Started Today</span>
            </div>
            <h2 className="text-4xl lg:text-5xl font-extrabold tracking-tight mb-5">
              Ready to trade{" "}
              <span className="bg-gradient-to-r from-primary via-emerald-300 to-cyan-300 bg-clip-text text-transparent">
                algorithmically?
              </span>
            </h2>
            <p className="text-base text-white/45 mb-10 max-w-lg mx-auto leading-relaxed">
              Join 500+ traders who have already automated their options strategies with ThiranAlgo.
              14-day free trial. No credit card required.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link href="/signup"
                className="group relative overflow-hidden rounded-2xl px-9 py-4 text-base font-bold text-white transition-all hover:shadow-2xl hover:shadow-primary/30 hover:-translate-y-0.5"
                style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
                <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-600 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                <span className="relative flex items-center gap-2">
                  Start 14-Day Free Trial
                  <ArrowRight className="h-5 w-5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </Link>
              <a href="#features"
                className="rounded-2xl border border-white/[0.12] px-9 py-4 text-base font-semibold text-white/65 hover:text-white hover:border-white/25 hover:bg-white/[0.04] transition-all">
                Explore Features
              </a>
            </div>
            {/* Trust row */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-6">
              {[
                { icon: Lock,         label: "AES-256 Encrypted"   },
                { icon: Shield,       label: "SOC2 Compliant"       },
                { icon: CheckCircle2, label: "99.9% Uptime SLA"     },
                { icon: RefreshCw,    label: "Cancel Anytime"       },
              ].map(({ icon: Icon, label }) => (
                <div key={label} className="flex items-center gap-2">
                  <Icon className="h-3.5 w-3.5 text-primary/60" />
                  <span className="text-xs text-white/35">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}
