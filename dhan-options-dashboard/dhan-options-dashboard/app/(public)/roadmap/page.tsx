import { Rocket, CheckCircle2, Clock, Sparkles, ArrowRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type Status = "shipped" | "building" | "planned" | "researching";

const STATUS: Record<Status, { label: string; cls: string; dot: string }> = {
  shipped:     { label: "Shipped",     cls: "bg-primary/15 text-primary border-primary/20",          dot: "bg-primary"      },
  building:    { label: "Building",    cls: "bg-amber-500/15 text-amber-400 border-amber-500/20",     dot: "bg-amber-400 animate-pulse"   },
  planned:     { label: "Planned",     cls: "bg-indigo-500/15 text-indigo-400 border-indigo-500/20",  dot: "bg-indigo-400"   },
  researching: { label: "Researching", cls: "bg-violet-500/15 text-violet-400 border-violet-500/20",  dot: "bg-violet-400"   },
};

const QUARTERS: {
  period: string;
  label: string;
  items: { title: string; desc: string; status: Status }[];
}[] = [
  {
    period: "Q1 2025",
    label: "Shipped",
    items: [
      { title: "Control Panel v1",           desc: "Kill switch, P&L exit, and fund limit overview across all accounts.",            status: "shipped"  },
      { title: "Notifications System",        desc: "Real-time Firestore-backed alerts for trades, signals, and risk events.",        status: "shipped"  },
      { title: "Settings & Risk Controls",    desc: "Global trading defaults, per-account risk limits, and account group labels.",    status: "shipped"  },
      { title: "Topbar & Login Redesign",     desc: "Fully redesigned navigation with live market ticker and UserMenu.",              status: "shipped"  },
    ],
  },
  {
    period: "Q2 2025",
    label: "In Progress",
    items: [
      { title: "Options Chain v2 — Full Greeks", desc: "Complete chain with live Delta/Gamma/Theta/Vega, IV smile, and OI heatmap.",  status: "building"  },
      { title: "Strategy Templates Library",     desc: "Pre-built Iron Condor, Bull Call Spread, Straddle, and Strangle templates.",  status: "building"  },
      { title: "Mobile Responsive Dashboard",    desc: "Full mobile optimization so you can monitor positions on the go.",            status: "building"  },
      { title: "Webhook Integrations",           desc: "Send signals and alerts to external services via configurable webhooks.",     status: "planned"   },
      { title: "Paper Trading Mode",             desc: "Simulate strategy execution without real capital. Perfect for testing.",       status: "planned"   },
    ],
  },
  {
    period: "Q3 2025",
    label: "Planned",
    items: [
      { title: "AI Signal Engine",               desc: "Machine learning model trained on NSE options data to surface high-probability setups.",   status: "planned"    },
      { title: "Multi-Expiry Strategy Chains",   desc: "Link strategies across different expiries for calendar spread automation.",               status: "planned"    },
      { title: "Advanced Backtesting",           desc: "Monte Carlo simulations, walk-forward analysis, and slippage modeling.",                  status: "planned"    },
      { title: "Team Accounts (Sub-users)",      desc: "Invite team members with role-based access to strategies and accounts.",                  status: "researching"},
      { title: "Telegram / WhatsApp Alerts",     desc: "Push trade confirmations and risk alerts directly to messaging apps.",                    status: "planned"    },
    ],
  },
  {
    period: "Q4 2025",
    label: "Planned",
    items: [
      { title: "Broker Expansion — Zerodha",     desc: "Connect Zerodha Kite accounts alongside Dhan for cross-broker strategy execution.",        status: "researching"},
      { title: "Portfolio-Level Risk Dashboard", desc: "Aggregate delta, vega, and net P&L across all accounts and strategies.",                   status: "planned"    },
      { title: "White-Label Enterprise Portal",  desc: "Custom branding, domain, and dedicated infrastructure for prop desks.",                   status: "planned"    },
      { title: "Audit Log & Compliance Reports", desc: "Full trade audit trail with SEBI-compliant reporting for professional desks.",             status: "researching"},
    ],
  },
];

export default function RoadmapPage() {
  return (
    <div className="relative">
      <div className="absolute -top-20 right-0 h-[500px] w-[500px] orb-violet opacity-10 pointer-events-none" />

      {/* Header */}
      <section className="py-20 border-b border-white/[0.05] text-center relative z-10">
        <div className="mx-auto max-w-2xl px-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-4 py-1.5 mb-5">
            <Rocket className="h-3.5 w-3.5 text-primary" />
            <span className="text-[11px] font-bold uppercase tracking-widest text-white/55">What's Coming</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight mb-4">Product Roadmap</h1>
          <p className="text-base text-white/40 leading-relaxed">
            Where we've been and where we're going. We ship fast and always in public.
            Upvote features or suggest new ones — your feedback shapes our priorities.
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center justify-center gap-4 mt-8">
          {(Object.entries(STATUS) as [Status, typeof STATUS[Status]][]).map(([, s]) => (
            <div key={s.label} className="flex items-center gap-2">
              <div className={cn("h-2 w-2 rounded-full", s.dot)} />
              <span className="text-xs text-white/40">{s.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Quarters */}
      <section className="py-16">
        <div className="mx-auto max-w-4xl px-6 space-y-14">
          {QUARTERS.map(q => (
            <div key={q.period}>
              {/* Quarter header */}
              <div className="flex items-center gap-4 mb-6">
                <div className="flex flex-col">
                  <span className="font-mono text-xs font-bold uppercase tracking-widest text-primary">{q.label}</span>
                  <span className="text-2xl font-extrabold text-white">{q.period}</span>
                </div>
                <div className="flex-1 h-px bg-white/[0.06]" />
              </div>

              {/* Items grid */}
              <div className="grid md:grid-cols-2 gap-4">
                {q.items.map(item => (
                  <div key={item.title} className={cn(
                    "rounded-2xl border p-5 transition-all hover:border-white/[0.12]",
                    item.status === "shipped"
                      ? "border-primary/15 bg-primary/[0.04]"
                      : item.status === "building"
                        ? "border-amber-500/15 bg-amber-500/[0.03]"
                        : "border-white/[0.07] bg-white/[0.02]",
                  )}>
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <h3 className="text-sm font-bold text-white">{item.title}</h3>
                      <span className={cn(
                        "rounded-md border px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider shrink-0",
                        STATUS[item.status].cls,
                      )}>
                        {STATUS[item.status].label}
                      </span>
                    </div>
                    <p className="text-xs text-white/45 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Request feature */}
      <section className="py-16 border-t border-white/[0.05]">
        <div className="mx-auto max-w-xl px-6 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-primary/60 mb-4" />
          <h3 className="text-xl font-bold text-white mb-2">Have a feature request?</h3>
          <p className="text-sm text-white/40 mb-6">
            We read every suggestion. Tell us what would make ThiranAlgo 10x better for your trading.
          </p>
          <Link href="/contact"
            className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white hover:shadow-lg hover:shadow-primary/20 hover:-translate-y-0.5 transition-all"
            style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
            Submit a Request <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
