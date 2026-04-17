import { Play, BookOpen, Clock, ArrowRight, Filter, Star } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type Level = "Beginner" | "Intermediate" | "Advanced";

const LEVEL_STYLE: Record<Level, string> = {
  Beginner:     "bg-primary/15 text-primary border-primary/20",
  Intermediate: "bg-amber-500/15 text-amber-400 border-amber-500/20",
  Advanced:     "bg-rose-500/15 text-rose-400 border-rose-500/20",
};

const TUTORIALS: {
  title: string;
  desc: string;
  duration: string;
  level: Level;
  category: string;
  featured?: boolean;
}[] = [
  {
    title: "Platform Quickstart: Up & Running in 10 Minutes",
    desc: "Connect your Dhan account, configure your first strategy, and go live. The fastest path from zero to automated trading.",
    duration: "10 min",
    level: "Beginner",
    category: "Getting Started",
    featured: true,
  },
  {
    title: "Building an Iron Condor Strategy",
    desc: "Step-by-step setup of a NIFTY Iron Condor with automated entry, pre-defined stop-loss, and time-based exits.",
    duration: "18 min",
    level: "Intermediate",
    category: "Strategies",
    featured: true,
  },
  {
    title: "Multi-Account Order Deployment",
    desc: "Learn how to sync a single strategy across 10+ accounts simultaneously with custom lot sizing per account.",
    duration: "14 min",
    level: "Intermediate",
    category: "Accounts",
    featured: true,
  },
  {
    title: "Reading the Options Chain",
    desc: "How to use ThiranAlgo's live options chain to find high-probability setups using OI analysis and IV rank.",
    duration: "12 min",
    level: "Beginner",
    category: "Analytics",
  },
  {
    title: "Setting Up Automated Risk Controls",
    desc: "Configure kill switches, P&L exits, and daily loss limits to protect capital across all accounts automatically.",
    duration: "9 min",
    level: "Beginner",
    category: "Risk",
  },
  {
    title: "Backtesting Strategies on 3 Years of Data",
    desc: "Use the backtesting engine to validate a BankNifty straddle strategy across different market conditions.",
    duration: "22 min",
    level: "Advanced",
    category: "Backtesting",
  },
  {
    title: "Signal Builder: Creating Custom Indicators",
    desc: "Build custom entry signals using RSI, EMA crossovers, and IV percentile thresholds in the visual signal editor.",
    duration: "20 min",
    level: "Advanced",
    category: "Signal Builder",
  },
  {
    title: "Deploying a Theta-Decay Strategy",
    desc: "Automate a weekly options selling strategy with automatic adjustment rules as expiry approaches.",
    duration: "16 min",
    level: "Intermediate",
    category: "Strategies",
  },
  {
    title: "Reading the Control Panel Dashboard",
    desc: "Navigate the admin overview, understand fund utilisation bars, and respond to risk events in real time.",
    duration: "8 min",
    level: "Beginner",
    category: "Getting Started",
  },
  {
    title: "Exporting Trade Data & Ledger Reports",
    desc: "Download CSV trade history, ledger entries, and P&L summaries for accounting and tax filing.",
    duration: "6 min",
    level: "Beginner",
    category: "Statements",
  },
  {
    title: "Advanced Strategy Combinations",
    desc: "Chain multiple strategies with conditional logic — run a hedge strategy only when primary strategy is active.",
    duration: "25 min",
    level: "Advanced",
    category: "Strategies",
  },
  {
    title: "API Integration Walkthrough",
    desc: "Build a custom script that pulls live positions from ThiranAlgo's API and sends alerts to Telegram.",
    duration: "30 min",
    level: "Advanced",
    category: "API",
  },
];

const CATEGORIES = ["All", "Getting Started", "Strategies", "Analytics", "Risk", "Backtesting", "Accounts", "API"];

export default function TutorialsPage() {
  const featured = TUTORIALS.filter(t => t.featured);
  const rest      = TUTORIALS.filter(t => !t.featured);

  return (
    <div className="relative">
      <div className="absolute -top-20 left-1/4 h-[500px] w-[500px] orb-violet opacity-10 pointer-events-none" />

      {/* Header */}
      <section className="py-20 border-b border-white/[0.05] relative z-10">
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-4 py-1.5 mb-5">
              <Play className="h-3.5 w-3.5 text-primary" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-white/55">Learning Hub</span>
            </div>
            <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight mb-4">Tutorials</h1>
            <p className="text-base text-white/40 leading-relaxed">
              Practical, step-by-step guides for every skill level. From your first strategy
              to advanced multi-account automation.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6 py-16">

        {/* Featured */}
        <div className="mb-16">
          <div className="flex items-center gap-2 mb-6">
            <Star className="h-4 w-4 text-amber-400" />
            <h2 className="text-lg font-bold text-white">Featured Tutorials</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            {featured.map(t => (
              <div key={t.title}
                className="group rounded-2xl border border-primary/20 bg-gradient-to-b from-primary/[0.06] to-transparent p-6 hover:border-primary/35 hover:-translate-y-1 transition-all cursor-pointer">
                <div className="flex items-center justify-between mb-4">
                  <span className={cn("rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider", LEVEL_STYLE[t.level])}>
                    {t.level}
                  </span>
                  <div className="flex items-center gap-1.5 text-white/35">
                    <Clock className="h-3 w-3" />
                    <span className="text-xs">{t.duration}</span>
                  </div>
                </div>
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15">
                  <Play className="h-6 w-6 text-primary" />
                </div>
                <h3 className="text-sm font-bold text-white mb-2 leading-snug group-hover:text-primary transition-colors">{t.title}</h3>
                <p className="text-xs text-white/45 leading-relaxed">{t.desc}</p>
                <div className="mt-4 flex items-center gap-1 text-primary text-xs font-semibold">
                  Watch Tutorial <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Category filter placeholder */}
        <div className="flex flex-wrap gap-2 mb-8">
          {CATEGORIES.map((cat, i) => (
            <button key={cat} className={cn(
              "rounded-xl border px-4 py-1.5 text-xs font-semibold transition-all",
              i === 0
                ? "border-primary/30 bg-primary/10 text-primary"
                : "border-white/[0.08] bg-white/[0.02] text-white/45 hover:text-white hover:border-white/[0.15]",
            )}>
              {cat}
            </button>
          ))}
        </div>

        {/* All tutorials */}
        <div className="space-y-3">
          {rest.map(t => (
            <div key={t.title}
              className="group flex items-start gap-5 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-6 py-5 hover:border-white/[0.13] hover:bg-white/[0.04] transition-all cursor-pointer">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] group-hover:bg-primary/10 transition-colors">
                <Play className="h-4 w-4 text-white/40 group-hover:text-primary transition-colors" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <h3 className="text-sm font-semibold text-white group-hover:text-primary transition-colors">{t.title}</h3>
                </div>
                <p className="text-xs text-white/40 leading-relaxed">{t.desc}</p>
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                <span className={cn("rounded-md border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider", LEVEL_STYLE[t.level])}>
                  {t.level}
                </span>
                <div className="flex items-center gap-1 text-white/30">
                  <Clock className="h-3 w-3" />
                  <span className="text-[10px] font-mono">{t.duration}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
