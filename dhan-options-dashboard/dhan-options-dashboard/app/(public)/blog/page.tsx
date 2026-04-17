import { BookOpen, Clock, ChevronRight, ArrowRight, TrendingUp } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const CATEGORIES = ["All", "Strategy", "Risk Management", "Options Theory", "Platform Updates", "Market Insights"];

const POSTS = [
  {
    slug:     "iron-condor-automation",
    category: "Strategy",
    title:    "Automating an Iron Condor: From Manual to Fully Systematic",
    excerpt:  "We walk through converting a manual weekly NIFTY Iron Condor into a fully automated strategy with entry rules, adjustment logic, and time-based exits.",
    date:     "April 6, 2025",
    readTime: "8 min read",
    author:   "Karthik Rajan",
    initials: "KR",
    avatarBg: "bg-primary/20 text-primary",
    featured: true,
  },
  {
    slug:     "iv-rank-explained",
    category: "Options Theory",
    title:    "IV Rank vs IV Percentile: What Actually Matters for Option Sellers",
    excerpt:  "The difference between IV Rank and IV Percentile is subtle but crucial. Understanding it can significantly improve your premium-selling entry timing.",
    date:     "March 28, 2025",
    readTime: "6 min read",
    author:   "Divya Krishnan",
    initials: "DK",
    avatarBg: "bg-cyan-500/20 text-cyan-400",
    featured: true,
  },
  {
    slug:     "multi-account-risk",
    category: "Risk Management",
    title:    "Managing Risk Across 10+ Accounts Without Losing Your Mind",
    excerpt:  "When you run the same strategy across many accounts, correlated risk compounds dangerously fast. Here's how we approach position-level and portfolio-level risk.",
    date:     "March 18, 2025",
    readTime: "7 min read",
    author:   "Arun Venkatesan",
    initials: "AV",
    avatarBg: "bg-amber-500/20 text-amber-400",
    featured: true,
  },
  {
    slug:     "backtest-pitfalls",
    category: "Strategy",
    title:    "5 Backtesting Mistakes That Make Strategies Look Better Than They Are",
    excerpt:  "Look-ahead bias, survivorship bias, and unrealistic slippage assumptions are the biggest culprits. Learn how to spot and fix them in your backtests.",
    date:     "March 10, 2025",
    readTime: "9 min read",
    author:   "Karthik Rajan",
    initials: "KR",
    avatarBg: "bg-primary/20 text-primary",
  },
  {
    slug:     "oi-analysis",
    category: "Options Theory",
    title:    "Reading Open Interest to Predict Support and Resistance",
    excerpt:  "MaxPain, PCR, and OI buildup are powerful complements to price action. Here's how professional traders use them to improve entry timing.",
    date:     "March 2, 2025",
    readTime: "7 min read",
    author:   "Divya Krishnan",
    initials: "DK",
    avatarBg: "bg-cyan-500/20 text-cyan-400",
  },
  {
    slug:     "kill-switch-case-study",
    category: "Risk Management",
    title:    "How Our Kill Switch Saved a Client ₹3 Lakh on a Gap-Down Day",
    excerpt:  "A real case study from February 2025. How automated kill switch triggers protected a user's account during a sudden 2% gap-down open.",
    date:     "February 22, 2025",
    readTime: "5 min read",
    author:   "Meera Subramaniam",
    initials: "MS",
    avatarBg: "bg-violet-500/20 text-violet-400",
  },
  {
    slug:     "thiranalgov2-launch",
    category: "Platform Updates",
    title:    "Introducing ThiranAlgo 2.0: A Complete Rebuild for Professional Traders",
    excerpt:  "We rebuilt everything from the ground up. New architecture, new UI, backtesting engine, multi-account sync, and institutional-grade risk controls. Here's what changed.",
    date:     "February 1, 2025",
    readTime: "5 min read",
    author:   "Karthik Rajan",
    initials: "KR",
    avatarBg: "bg-primary/20 text-primary",
  },
  {
    slug:     "vix-and-options",
    category: "Market Insights",
    title:    "India VIX is at 12 — What It Means for Option Sellers in 2025",
    excerpt:  "With VIX near multi-year lows, premium has compressed. We analyse what historical VIX levels mean for theta strategies and how to adjust position sizing accordingly.",
    date:     "January 28, 2025",
    readTime: "6 min read",
    author:   "Divya Krishnan",
    initials: "DK",
    avatarBg: "bg-cyan-500/20 text-cyan-400",
  },
];

export default function BlogPage() {
  const featured = POSTS.filter(p => p.featured);
  const rest      = POSTS.filter(p => !p.featured);

  return (
    <div className="relative">
      <div className="absolute -top-20 right-0 h-[500px] w-[500px] orb-indigo opacity-10 pointer-events-none" />

      {/* Header */}
      <section className="py-20 border-b border-white/[0.05] relative z-10">
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-4 py-1.5 mb-5">
              <BookOpen className="h-3.5 w-3.5 text-primary" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-white/55">ThiranAlgo Blog</span>
            </div>
            <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight mb-4">
              Insights for{" "}
              <span className="bg-gradient-to-r from-primary to-emerald-300 bg-clip-text text-transparent">
                algorithmic traders
              </span>
            </h1>
            <p className="text-base text-white/40 leading-relaxed">
              Strategy deep-dives, risk management frameworks, options theory, and platform updates —
              written by traders, for traders.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6 py-16">
        {/* Category pills */}
        <div className="flex flex-wrap gap-2 mb-12">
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

        {/* Featured grid */}
        <div className="grid lg:grid-cols-3 gap-6 mb-14">
          {featured.map((p, i) => (
            <article key={p.slug} className={cn(
              "group rounded-2xl border border-white/[0.08] bg-white/[0.02] overflow-hidden hover:border-white/[0.15] hover:bg-white/[0.04] hover:-translate-y-1 transition-all cursor-pointer",
              i === 0 && "lg:col-span-2",
            )}>
              {/* Placeholder image area */}
              <div className={cn(
                "h-40 grid-pattern flex items-center justify-center border-b border-white/[0.06]",
                i === 0 ? "h-52" : "h-40",
              )}>
                <TrendingUp className="h-10 w-10 text-primary/20" />
              </div>
              <div className="p-6">
                <div className="flex items-center gap-3 mb-3">
                  <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-bold text-primary uppercase tracking-wider">
                    {p.category}
                  </span>
                  <span className="flex items-center gap-1 text-[10px] text-white/30">
                    <Clock className="h-3 w-3" /> {p.readTime}
                  </span>
                </div>
                <h2 className="text-sm font-bold text-white mb-2 leading-snug group-hover:text-primary transition-colors">
                  {p.title}
                </h2>
                <p className="text-xs text-white/45 leading-relaxed mb-4">{p.excerpt}</p>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={cn("flex h-6 w-6 items-center justify-center rounded-lg text-[10px] font-bold", p.avatarBg)}>
                      {p.initials}
                    </div>
                    <span className="text-xs text-white/35">{p.author}</span>
                  </div>
                  <span className="text-[10px] text-white/25">{p.date}</span>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* All posts list */}
        <h2 className="text-base font-bold text-white/60 uppercase tracking-widest mb-6">More Articles</h2>
        <div className="space-y-3">
          {rest.map(p => (
            <article key={p.slug}
              className="group flex items-start gap-5 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-6 py-5 hover:border-white/[0.13] hover:bg-white/[0.04] transition-all cursor-pointer">
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5 mb-1.5">
                  <span className="text-[10px] font-bold text-primary uppercase tracking-wider">{p.category}</span>
                  <span className="text-white/15">·</span>
                  <span className="text-[10px] text-white/30">{p.date}</span>
                </div>
                <h3 className="text-sm font-semibold text-white group-hover:text-primary transition-colors mb-1 leading-snug">
                  {p.title}
                </h3>
                <p className="text-xs text-white/40 leading-relaxed">{p.excerpt}</p>
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                <div className="flex items-center gap-1.5 text-white/30">
                  <Clock className="h-3 w-3" />
                  <span className="text-xs">{p.readTime}</span>
                </div>
                <ChevronRight className="h-4 w-4 text-white/20 group-hover:text-primary transition-colors" />
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
