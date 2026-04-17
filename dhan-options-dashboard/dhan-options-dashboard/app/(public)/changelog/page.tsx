import { CheckCircle2, Zap, Shield, BarChart3, Bell, Bug, ArrowRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type ChangeType = "feature" | "improvement" | "fix" | "security";

const BADGE: Record<ChangeType, { label: string; cls: string }> = {
  feature:     { label: "New",         cls: "bg-primary/15 text-primary border-primary/20"          },
  improvement: { label: "Improved",    cls: "bg-indigo-500/15 text-indigo-400 border-indigo-500/20" },
  fix:         { label: "Fixed",       cls: "bg-amber-500/15 text-amber-400 border-amber-500/20"    },
  security:    { label: "Security",    cls: "bg-rose-500/15 text-rose-400 border-rose-500/20"        },
};

const RELEASES: {
  version: string;
  date: string;
  headline: string;
  highlight?: boolean;
  changes: { type: ChangeType; text: string }[];
}[] = [
  {
    version: "v2.4.0",
    date: "April 8, 2025",
    headline: "Live Options Chain + Greeks Dashboard",
    highlight: true,
    changes: [
      { type: "feature",     text: "Full-screen options chain with real-time Greeks (Delta, Gamma, Theta, Vega)" },
      { type: "feature",     text: "PCR, MaxPain, IV Rank, and OI heatmap integrated into chain view"           },
      { type: "feature",     text: "1-second auto-refresh toggle with WebSocket support"                        },
      { type: "improvement", text: "Options page layout redesigned for faster scanning across strikes"          },
      { type: "fix",         text: "Fixed incorrect ATM strike highlighting when spot crosses strike boundary"   },
    ],
  },
  {
    version: "v2.3.0",
    date: "March 22, 2025",
    headline: "Control Panel: Kill Switch & P&L Exit",
    changes: [
      { type: "feature",     text: "Admin-level kill switch to instantly halt all strategies across all accounts" },
      { type: "feature",     text: "P&L exit automation: set profit target or loss limit for auto-exit"           },
      { type: "feature",     text: "Fund limit overview across all accounts with utilization bar"                  },
      { type: "feature",     text: "Paginated ledger and trade history with CSV export"                           },
      { type: "improvement", text: "Control Panel tab redesigned with bulk action support"                        },
    ],
  },
  {
    version: "v2.2.0",
    date: "March 5, 2025",
    headline: "Notifications System",
    changes: [
      { type: "feature",     text: "Real-time notifications for trade entries, exits, signals, and risk breaches"  },
      { type: "feature",     text: "Filter by type (TRADE, SIGNAL, RISK, ERROR, SYSTEM) with unread count badges" },
      { type: "feature",     text: "Bulk mark-as-read and clear-read actions"                                      },
      { type: "improvement", text: "Bell icon in header and sidebar now shows live unread count"                   },
      { type: "fix",         text: "Notifications now correctly scoped per authenticated user"                     },
    ],
  },
  {
    version: "v2.1.0",
    date: "February 18, 2025",
    headline: "Settings & Account Configuration",
    changes: [
      { type: "feature",     text: "Trading defaults: index, product type, expiry, lots, and auto square-off time" },
      { type: "feature",     text: "Risk controls: max daily loss, max profit, position limits, and auto square-off toggle" },
      { type: "feature",     text: "Account group labels (A/B/C) with live badge preview"                          },
      { type: "feature",     text: "API connectivity test per account from settings page"                          },
      { type: "improvement", text: "All settings persisted to Firestore with per-section dirty state tracking"     },
    ],
  },
  {
    version: "v2.0.0",
    date: "February 1, 2025",
    headline: "ThiranAlgo 2.0 — Full Platform Rewrite",
    changes: [
      { type: "feature",     text: "Complete UI overhaul with dark glass-morphism design system"           },
      { type: "feature",     text: "New multi-account dashboard with real-time P&L aggregation"            },
      { type: "feature",     text: "Backtesting engine with 3-year historical data support"                },
      { type: "feature",     text: "Signal builder with 15+ technical indicators"                          },
      { type: "feature",     text: "Strategy deployment and live monitoring panel"                         },
      { type: "security",    text: "AES-256 token encryption for all Dhan API credentials"                 },
      { type: "improvement", text: "10x performance improvement on options chain load time"                 },
    ],
  },
  {
    version: "v1.5.2",
    date: "December 14, 2024",
    headline: "Bug Fixes & Stability",
    changes: [
      { type: "fix",         text: "Fixed order placement failing silently when market is closed"           },
      { type: "fix",         text: "Resolved race condition in multi-account sync causing duplicate orders" },
      { type: "security",    text: "Updated all dependencies to patch 3 medium-severity CVEs"              },
      { type: "improvement", text: "Improved WebSocket reconnection logic with exponential backoff"         },
    ],
  },
];

export default function ChangelogPage() {
  return (
    <div className="relative">
      <div className="absolute -top-20 left-1/2 -translate-x-1/2 h-96 w-96 orb-green opacity-15 pointer-events-none" />

      {/* Header */}
      <section className="py-20 border-b border-white/[0.05] text-center relative z-10">
        <div className="mx-auto max-w-2xl px-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-4 py-1.5 mb-5">
            <Zap className="h-3.5 w-3.5 text-primary" />
            <span className="text-[11px] font-bold uppercase tracking-widest text-white/55">What's New</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight mb-4">
            Changelog
          </h1>
          <p className="text-base text-white/40 leading-relaxed">
            Every feature we ship, bug we fix, and improvement we make — documented here.
            We ship fast and we ship quality.
          </p>
        </div>
      </section>

      {/* Releases */}
      <section className="py-16">
        <div className="mx-auto max-w-3xl px-6">
          <div className="space-y-10">
            {RELEASES.map(rel => (
              <div key={rel.version} className={cn(
                "rounded-2xl border p-7 transition-all",
                rel.highlight
                  ? "border-primary/25 bg-gradient-to-b from-primary/8 to-transparent"
                  : "border-white/[0.07] bg-white/[0.02] hover:border-white/[0.1]",
              )}>
                {/* Release header */}
                <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
                  <div>
                    <div className="flex items-center gap-3 mb-1.5">
                      <span className="font-mono text-xl font-extrabold text-white">{rel.version}</span>
                      {rel.highlight && (
                        <span className="rounded-full bg-primary px-2.5 py-0.5 text-[9px] font-extrabold uppercase tracking-widest text-white">
                          Latest
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-white/80">{rel.headline}</h3>
                  </div>
                  <span className="text-xs text-white/30 font-mono shrink-0">{rel.date}</span>
                </div>

                {/* Changes */}
                <ul className="space-y-2.5">
                  {rel.changes.map((c, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span className={cn(
                        "mt-0.5 rounded-md border px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider shrink-0",
                        BADGE[c.type].cls,
                      )}>
                        {BADGE[c.type].label}
                      </span>
                      <span className="text-sm text-white/55 leading-snug">{c.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Subscribe CTA */}
      <section className="py-16 border-t border-white/[0.05]">
        <div className="mx-auto max-w-xl px-6 text-center">
          <Bell className="mx-auto h-10 w-10 text-primary/60 mb-4" />
          <h3 className="text-xl font-bold text-white mb-2">Stay up to date</h3>
          <p className="text-sm text-white/40 mb-6">Get notified when we ship new features and improvements.</p>
          <div className="flex gap-3 max-w-sm mx-auto">
            <input
              type="email"
              placeholder="you@example.com"
              className="flex-1 rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 py-2.5 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-primary/40"
            />
            <button
              className="rounded-xl px-5 py-2.5 text-sm font-bold text-white shrink-0"
              style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
              Subscribe
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
