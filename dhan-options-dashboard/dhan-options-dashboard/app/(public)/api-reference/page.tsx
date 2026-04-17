import { Code2, Lock, ChevronRight, Copy, ArrowRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const ENDPOINTS = [
  {
    group: "Authentication",
    color: "text-rose-400",
    items: [
      { method: "POST", path: "/api/auth/login",           desc: "Authenticate with email and password. Returns a session token." },
      { method: "POST", path: "/api/auth/logout",          desc: "Invalidate the current session token."                          },
      { method: "GET",  path: "/api/auth/me",              desc: "Returns the currently authenticated user's profile."            },
    ],
  },
  {
    group: "Accounts",
    color: "text-primary",
    items: [
      { method: "GET",    path: "/api/accounts",           desc: "List all connected trading accounts."                           },
      { method: "POST",   path: "/api/accounts",           desc: "Add a new Dhan trading account."                                },
      { method: "GET",    path: "/api/accounts/:id",       desc: "Get details for a specific account."                            },
      { method: "DELETE", path: "/api/accounts/:id",       desc: "Remove a trading account."                                      },
    ],
  },
  {
    group: "Market Data",
    color: "text-cyan-400",
    items: [
      { method: "POST", path: "/api/dhan/market-quote",    desc: "Fetch real-time quotes for indices (NIFTY, BANKNIFTY, etc.)."   },
      { method: "POST", path: "/api/dhan/option-chain",    desc: "Get full options chain with OI, LTP, and Greeks."               },
      { method: "POST", path: "/api/dhan/historical",      desc: "Fetch historical OHLCV candle data for backtesting."            },
      { method: "POST", path: "/api/dhan/expiry-list",     desc: "List available expiries for a given instrument."                },
    ],
  },
  {
    group: "Orders & Portfolio",
    color: "text-amber-400",
    items: [
      { method: "POST",   path: "/api/dhan/orders",        desc: "Place a new buy or sell order."                                 },
      { method: "GET",    path: "/api/dhan/orders",        desc: "List all orders for the day."                                   },
      { method: "DELETE", path: "/api/dhan/orders/:id",    desc: "Cancel a pending order."                                        },
      { method: "GET",    path: "/api/dhan/portfolio",     desc: "Get current holdings and open positions."                       },
    ],
  },
  {
    group: "Risk & Control",
    color: "text-rose-400",
    items: [
      { method: "GET",    path: "/api/dhan/killswitch",    desc: "Check current kill switch status for an account."               },
      { method: "POST",   path: "/api/dhan/killswitch",    desc: "Activate or deactivate the kill switch."                        },
      { method: "POST",   path: "/api/dhan/pnl-exit",      desc: "Configure or trigger P&L-based exit."                          },
      { method: "DELETE", path: "/api/dhan/pnl-exit",      desc: "Remove an existing P&L exit configuration."                    },
      { method: "POST",   path: "/api/dhan/fund-limit",    desc: "Get fund limits and utilisation for an account."                },
    ],
  },
  {
    group: "Statements",
    color: "text-indigo-400",
    items: [
      { method: "POST", path: "/api/dhan/ledger",          desc: "Fetch account ledger for a date range."                         },
      { method: "POST", path: "/api/dhan/trade-history",   desc: "Get paginated trade history between two dates."                 },
    ],
  },
];

const METHOD_STYLE: Record<string, string> = {
  GET:    "bg-primary/15 text-primary",
  POST:   "bg-indigo-500/15 text-indigo-400",
  DELETE: "bg-rose-500/15 text-rose-400",
  PUT:    "bg-amber-500/15 text-amber-400",
};

const CODE_EXAMPLE = `// Authenticate
const res = await fetch("/api/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    email: "trader@example.com",
    password: "••••••••"
  }),
});
const { token } = await res.json();

// Fetch options chain
const chain = await fetch("/api/dhan/option-chain", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": \`Bearer \${token}\`
  },
  body: JSON.stringify({
    encryptedToken: enc,
    clientId: "DHAN123",
    underlyingSymbol: "NIFTY",
    expiryDate: "2025-05-29"
  }),
});
const data = await chain.json();`;

export default function ApiReferencePage() {
  return (
    <div className="relative">
      <div className="absolute -top-20 right-0 h-[500px] w-[500px] orb-indigo opacity-10 pointer-events-none" />

      {/* Header */}
      <section className="py-20 border-b border-white/[0.05] relative z-10">
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-4 py-1.5 mb-5">
              <Code2 className="h-3.5 w-3.5 text-primary" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-white/55">Developer Reference</span>
            </div>
            <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight mb-4">API Reference</h1>
            <p className="text-base text-white/40 leading-relaxed mb-6">
              ThiranAlgo exposes a RESTful API for integrations, automations, and custom tooling.
              All endpoints require authentication. Requests and responses are JSON.
            </p>
            <div className="flex flex-wrap gap-3">
              {[
                { icon: Lock, label: "Bearer Auth"   },
                { icon: Code2, label: "JSON REST API"  },
                { icon: Code2, label: "Base: /api/v2"  },
              ].map(({ icon: Icon, label }) => (
                <div key={label} className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-1.5">
                  <Icon className="h-3.5 w-3.5 text-primary/70" />
                  <span className="text-xs font-mono text-white/50">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid lg:grid-cols-[1fr_340px] gap-12">

          {/* Endpoints */}
          <div className="space-y-12">
            {ENDPOINTS.map(group => (
              <div key={group.group}>
                <h2 className={cn("text-sm font-extrabold uppercase tracking-widest mb-5", group.color)}>
                  {group.group}
                </h2>
                <div className="space-y-3">
                  {group.items.map(ep => (
                    <div key={ep.path}
                      className="flex items-start gap-4 rounded-xl border border-white/[0.07] bg-white/[0.02] px-5 py-4 hover:border-white/[0.12] hover:bg-white/[0.03] transition-all cursor-pointer group">
                      <span className={cn(
                        "mt-0.5 rounded-md px-2 py-0.5 text-[10px] font-extrabold font-mono uppercase shrink-0",
                        METHOD_STYLE[ep.method] ?? "bg-white/10 text-white/50",
                      )}>
                        {ep.method}
                      </span>
                      <div className="flex-1 min-w-0">
                        <code className="text-sm font-mono text-white/80 group-hover:text-white transition-colors">
                          {ep.path}
                        </code>
                        <p className="text-xs text-white/40 mt-1">{ep.desc}</p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-white/20 group-hover:text-primary transition-colors shrink-0 mt-0.5" />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Sidebar: code example */}
          <div className="space-y-6 lg:sticky lg:top-24 self-start">
            <div className="rounded-2xl border border-white/[0.08] bg-[#0a1020] overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.06]">
                <span className="text-[11px] font-bold uppercase tracking-widest text-white/35">Quick Example</span>
                <button className="text-white/25 hover:text-white/60 transition-colors">
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
              <pre className="p-5 text-[11px] font-mono text-white/60 leading-relaxed overflow-x-auto">
                <code>{CODE_EXAMPLE}</code>
              </pre>
            </div>

            {/* Auth note */}
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.05] p-4">
              <div className="flex items-start gap-2.5">
                <Lock className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-amber-400 mb-1">Authentication Required</p>
                  <p className="text-xs text-white/45 leading-relaxed">
                    All API calls must include a valid Bearer token in the Authorization header.
                    Tokens are obtained via <code className="text-primary">/api/auth/login</code>.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
              <p className="text-xs font-semibold text-white/50 mb-3">Response Format</p>
              <pre className="text-[11px] font-mono text-white/50 leading-relaxed">
{`{
  "data": { ... },
  "error": null,
  "status": "success"
}`}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
