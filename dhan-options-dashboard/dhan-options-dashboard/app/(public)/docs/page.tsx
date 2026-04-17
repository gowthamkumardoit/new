import { BookOpen, Zap, Shield, BarChart3, Users, Settings, ArrowRight, ChevronRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const SECTIONS = [
  {
    icon: Zap,
    title: "Getting Started",
    color: "bg-primary/15 text-primary",
    border: "border-primary/20",
    desc: "Set up your first account and deploy a strategy in under 10 minutes.",
    articles: [
      { title: "Platform Overview",              time: "3 min" },
      { title: "Connecting Your Dhan Account",   time: "5 min" },
      { title: "Your First Strategy",            time: "8 min" },
      { title: "Understanding the Dashboard",    time: "4 min" },
    ],
  },
  {
    icon: BarChart3,
    title: "Strategies",
    color: "bg-violet-500/15 text-violet-400",
    border: "border-violet-500/20",
    desc: "Build, configure, and deploy automated options strategies.",
    articles: [
      { title: "Strategy Builder Overview",      time: "6 min" },
      { title: "Entry & Exit Conditions",        time: "7 min" },
      { title: "Position Sizing Rules",          time: "5 min" },
      { title: "Using Strategy Templates",       time: "4 min" },
    ],
  },
  {
    icon: Shield,
    title: "Risk Management",
    color: "bg-rose-500/15 text-rose-400",
    border: "border-rose-500/20",
    desc: "Configure kill switches, P&L exits, and automated stop-loss rules.",
    articles: [
      { title: "Kill Switch Setup",              time: "4 min" },
      { title: "P&L Exit Automation",            time: "5 min" },
      { title: "Per-Account Loss Limits",        time: "3 min" },
      { title: "Risk Control Best Practices",    time: "6 min" },
    ],
  },
  {
    icon: Users,
    title: "Multi-Account",
    color: "bg-amber-500/15 text-amber-400",
    border: "border-amber-500/20",
    desc: "Manage and synchronise multiple Dhan trading accounts.",
    articles: [
      { title: "Adding Multiple Accounts",       time: "5 min" },
      { title: "Account Groups (A/B/C)",         time: "3 min" },
      { title: "Syncing Strategies Across Accounts", time: "6 min" },
      { title: "Bulk Order Execution",           time: "5 min" },
    ],
  },
  {
    icon: BarChart3,
    title: "Backtesting",
    color: "bg-cyan-500/15 text-cyan-400",
    border: "border-cyan-500/20",
    desc: "Validate strategies on historical NSE/BSE data before going live.",
    articles: [
      { title: "Running Your First Backtest",    time: "7 min" },
      { title: "Interpreting Backtest Results",  time: "8 min" },
      { title: "Walk-Forward Analysis",          time: "6 min" },
      { title: "Optimising Strategy Parameters", time: "9 min" },
    ],
  },
  {
    icon: Settings,
    title: "Settings & Config",
    color: "bg-indigo-500/15 text-indigo-400",
    border: "border-indigo-500/20",
    desc: "Manage trading defaults, notifications, and platform preferences.",
    articles: [
      { title: "Trading Defaults",               time: "3 min" },
      { title: "Notification Preferences",       time: "3 min" },
      { title: "API Connectivity Test",          time: "2 min" },
      { title: "Data Management & Export",       time: "4 min" },
    ],
  },
];

const QUICK_LINKS = [
  { label: "API Reference",    href: "/api-reference", desc: "REST API docs for integrations"      },
  { label: "Video Tutorials",  href: "/tutorials",     desc: "Step-by-step video walkthroughs"     },
  { label: "Changelog",        href: "/changelog",     desc: "See what's new in each release"     },
  { label: "Contact Support",  href: "/contact",       desc: "Get help from our team"              },
];

export default function DocsPage() {
  return (
    <div className="relative">
      <div className="absolute -top-20 left-0 h-[500px] w-[500px] orb-green opacity-12 pointer-events-none" />

      {/* Header */}
      <section className="py-20 border-b border-white/[0.05] relative z-10">
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-4 py-1.5 mb-5">
              <BookOpen className="h-3.5 w-3.5 text-primary" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-white/55">Documentation</span>
            </div>
            <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight mb-4">
              ThiranAlgo Docs
            </h1>
            <p className="text-base text-white/40 leading-relaxed mb-8">
              Everything you need to set up, configure, and get the most out of the platform.
              From first connection to advanced strategy automation.
            </p>
            {/* Search bar */}
            <div className="flex items-center gap-3 rounded-2xl border border-white/[0.1] bg-white/[0.04] px-5 py-3.5 max-w-lg">
              <BookOpen className="h-4 w-4 text-white/30 shrink-0" />
              <input
                type="text"
                placeholder="Search documentation…"
                className="flex-1 bg-transparent text-sm text-white placeholder:text-white/25 focus:outline-none"
              />
              <span className="text-[10px] font-mono text-white/20 border border-white/[0.1] rounded px-1.5 py-0.5">⌘K</span>
            </div>
          </div>
        </div>
      </section>

      {/* Quick links */}
      <section className="py-10 border-b border-white/[0.05]">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {QUICK_LINKS.map(l => (
              <Link key={l.label} href={l.href}
                className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3.5 hover:border-white/[0.15] hover:bg-white/[0.04] transition-all group">
                <div>
                  <p className="text-sm font-semibold text-white group-hover:text-primary transition-colors">{l.label}</p>
                  <p className="text-xs text-white/35 mt-0.5">{l.desc}</p>
                </div>
                <ChevronRight className="h-4 w-4 text-white/25 group-hover:text-primary transition-colors shrink-0" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Sections grid */}
      <section className="py-16">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {SECTIONS.map(sec => (
              <div key={sec.title} className={cn(
                "rounded-2xl border p-6 hover:border-white/[0.15] hover:bg-white/[0.04] transition-all",
                sec.border,
                "bg-white/[0.02]",
              )}>
                <div className={cn("mb-4 flex h-10 w-10 items-center justify-center rounded-xl", sec.color.split(" ")[0])}>
                  <sec.icon className={cn("h-5 w-5", sec.color.split(" ")[1])} />
                </div>
                <h3 className="text-base font-bold text-white mb-1.5">{sec.title}</h3>
                <p className="text-xs text-white/40 mb-5 leading-relaxed">{sec.desc}</p>
                <ul className="space-y-2">
                  {sec.articles.map(a => (
                    <li key={a.title}>
                      <a href="#" className="flex items-center justify-between group/link">
                        <span className="text-sm text-white/55 group-hover/link:text-white transition-colors flex items-center gap-1.5">
                          <ChevronRight className="h-3 w-3 text-white/25 group-hover/link:text-primary transition-colors" />
                          {a.title}
                        </span>
                        <span className="text-[10px] text-white/25 font-mono">{a.time}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Help CTA */}
      <section className="py-16 border-t border-white/[0.05]">
        <div className="mx-auto max-w-xl px-6 text-center">
          <h3 className="text-xl font-bold text-white mb-2">Can't find what you're looking for?</h3>
          <p className="text-sm text-white/40 mb-6">
            Our support team typically responds within 2 hours on business days.
          </p>
          <Link href="/contact"
            className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white hover:shadow-lg hover:shadow-primary/20 hover:-translate-y-0.5 transition-all"
            style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
            Contact Support <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
