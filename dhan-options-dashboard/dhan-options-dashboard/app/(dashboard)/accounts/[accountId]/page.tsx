"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft, TrendingUp, TrendingDown, RefreshCw,
  BarChart3, Wallet, Activity, AlertCircle, Loader2,
  ChevronRight,
} from "lucide-react";
import { getAccountById, getEncryptedToken } from "@/lib/firestore";
import type { FirestoreAccount, AccountStatus, AccountGroup } from "@/lib/types";
import { formatINR, cn } from "@/lib/utils";

// ── Dhan API types ─────────────────────────────────────────────────────────────
interface DhanHolding {
  exchange:       string;
  tradingSymbol:  string;
  securityId:     string;
  isin:           string;
  totalQty:       number;
  dpQty:          number;
  t1Qty:          number;
  availableQty:   number;
  collateralQty:  number;
  avgCostPrice:   number;
}

interface DhanPosition {
  dhanClientId:        string;
  tradingSymbol:       string;
  securityId:          string;
  positionType:        "LONG" | "SHORT" | "CLOSED";
  exchangeSegment:     string;
  productType:         string;
  buyAvg:              number;    // Today's buy average (intraday only)
  buyQty:              number;    // Total buy qty
  costPrice:           number;    // Actual weighted avg cost (includes carry-forward)
  sellAvg:             number;    // Today's sell average
  sellQty:             number;    // Total sell qty
  netQty:              number;    // Current net position
  realizedProfit:      number;    // Booked P&L
  unrealizedProfit:    number;    // MTM P&L
  dayBuyQty:           number;    // Bought today
  daySellQty:          number;    // Sold today
  dayBuyValue:         number;    // Today's buy value
  daySellValue:        number;    // Today's sell value
  multiplier:          number;    // Lot multiplier
  drvExpiryDate:       string;
  drvOptionType:       "CALL" | "PUT" | null;
  drvStrikePrice:      number;
  crossCurrency:       boolean;
}

type AccountRow = Omit<FirestoreAccount, "accessToken">;
type Tab = "positions" | "holdings";
type PositionFilter = "ALL" | "LONG" | "SHORT" | "CLOSED" | "FNO" | "EQ";

// ── Helpers ────────────────────────────────────────────────────────────────────
function isOption(p: DhanPosition) {
  return p.exchangeSegment?.includes("FNO") || p.exchangeSegment?.includes("F&O");
}

function formatExpiry(dateStr: string) {
  if (!dateStr || dateStr === "0001-01-01") return null;
  try {
    return new Date(dateStr).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" });
  } catch { return dateStr; }
}

function optionLabel(p: DhanPosition) {
  const base   = p.tradingSymbol.replace(/-?\d{2}[A-Z]{3}\d{2,}.*/, "").replace(/[_-]/, "");
  const expiry = formatExpiry(p.drvExpiryDate) ?? "";
  const strike = p.drvStrikePrice > 0 ? `${p.drvStrikePrice}` : "";
  const type   = p.drvOptionType === "CALL" ? "CE" : p.drvOptionType === "PUT" ? "PE" : "";
  return { base, expiry, strike, type };
}

// ── Sub-components ─────────────────────────────────────────────────────────────
function StatusPill({ status }: { status: AccountStatus }) {
  const map: Record<AccountStatus, string> = {
    ACTIVE: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    IDLE:   "bg-amber-500/10  text-amber-400  border-amber-500/20",
    ERROR:  "bg-red-500/10   text-red-400   border-red-500/20",
  };
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 font-sans text-[11px] font-semibold", map[status])}>
      <span className="h-1.5 w-1.5 rounded-full mr-1.5 bg-current opacity-70" />
      {status}
    </span>
  );
}

function GroupPill({ group }: { group: AccountGroup }) {
  if (group === "NONE") return null;
  const color = { A: "bg-indigo-500/10 text-indigo-400", B: "bg-violet-500/10 text-violet-400", C: "bg-pink-500/10 text-pink-400" }[group];
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 font-sans text-[11px] font-semibold", color)}>
      Group {group}
    </span>
  );
}

function StatBox({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="rounded-xl border border-border/50 bg-card px-4 py-3">
      <p className="font-sans text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">{label}</p>
      <p className={cn("font-mono text-xl font-bold", color ?? "text-foreground")}>{value}</p>
      {sub && <p className="font-sans text-[10px] text-muted-foreground mt-0.5">{sub}</p>}
    </div>
  );
}

function SkeletonTable({ rows = 5, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
      <table className="w-full">
        <thead>
          <tr className="border-b border-border/50 bg-background/40">
            {Array.from({ length: cols }).map((_, i) => (
              <th key={i} className="px-4 py-3">
                <div className="h-3 rounded bg-secondary animate-pulse" style={{ width: `${40 + Math.random() * 40}%` }} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/30">
          {Array.from({ length: rows }).map((_, i) => (
            <tr key={i}>
              {Array.from({ length: cols }).map((_, j) => (
                <td key={j} className="px-4 py-3.5">
                  <div className="h-3.5 rounded bg-secondary animate-pulse" style={{ width: `${50 + Math.random() * 40}%` }} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Positions table (open + closed) ───────────────────────────────────────────
function PositionsTable({ positions }: { positions: DhanPosition[] }) {
  const [filter, setFilter] = useState<PositionFilter>("ALL");

  const filtered = positions.filter(p => {
    if (filter === "ALL")    return true;
    if (filter === "LONG")   return p.positionType === "LONG";
    if (filter === "SHORT")  return p.positionType === "SHORT";
    if (filter === "CLOSED") return p.positionType === "CLOSED";
    if (filter === "FNO")    return p.exchangeSegment?.includes("FNO");
    if (filter === "EQ")     return p.exchangeSegment?.includes("EQ");
    return true;
  });

  const closedCount = positions.filter(p => p.positionType === "CLOSED").length;
  const openCount   = positions.filter(p => p.positionType !== "CLOSED").length;

  const filters: { key: PositionFilter; label: string }[] = [
    { key: "ALL",    label: `All (${positions.length})` },
    { key: "LONG",   label: `Long (${positions.filter(p => p.positionType === "LONG").length})` },
    { key: "SHORT",  label: `Short (${positions.filter(p => p.positionType === "SHORT").length})` },
    { key: "CLOSED", label: `Closed (${closedCount})` },
    { key: "FNO",    label: `F&O (${positions.filter(p => p.exchangeSegment?.includes("FNO")).length})` },
    { key: "EQ",     label: `Equity (${positions.filter(p => p.exchangeSegment?.includes("EQ")).length})` },
  ];

  if (positions.length === 0) {
    return (
      <div className="rounded-xl border border-border/50 bg-card py-14 flex flex-col items-center gap-2">
        <Activity className="h-8 w-8 text-muted-foreground/30" />
        <p className="font-sans text-sm font-semibold text-muted-foreground">No positions today</p>
        <p className="font-sans text-xs text-muted-foreground/60">This account has no open or closed positions for today.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Filter pills */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {filters.map(f => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              "px-3 py-1.5 rounded-xl font-sans text-xs font-semibold transition-all",
              filter === f.key ? "bg-primary text-white shadow-sm shadow-primary/20" : "bg-card border border-border/50 text-muted-foreground hover:text-foreground hover:bg-accent"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Summary banner */}
      <div className="flex items-center gap-4 px-4 py-2.5 rounded-xl bg-accent/40 border border-border/30 text-xs">
        <span className="text-muted-foreground">{openCount} open · {closedCount} closed</span>
        <span className="text-muted-foreground/30">|</span>
        <span className={cn("font-mono font-bold", filtered.reduce((s, p) => s + (p.realizedProfit ?? 0), 0) >= 0 ? "text-emerald-400" : "text-red-400")}>
          Realized: {formatINR(filtered.reduce((s, p) => s + (p.realizedProfit ?? 0), 0))}
        </span>
        <span className={cn("font-mono font-bold", filtered.filter(p => p.positionType !== "CLOSED").reduce((s, p) => s + (p.unrealizedProfit ?? 0), 0) >= 0 ? "text-emerald-400" : "text-red-400")}>
          Unrealized: {formatINR(filtered.filter(p => p.positionType !== "CLOSED").reduce((s, p) => s + (p.unrealizedProfit ?? 0), 0))}
        </span>
      </div>

      <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border/50 bg-background/40">
                {["Instrument", "Segment", "Status", "Product", "Qty", "Entry Price", "Today Buy", "Today Sell", "Cost P&L", "Unrealized", "Realized", "Total P&L"].map(h => (
                  <th key={h} className="px-3.5 py-3 text-left font-sans font-semibold text-[10px] uppercase tracking-wider text-muted-foreground whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/30">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-4 py-8 text-center text-xs text-muted-foreground">
                    No positions match this filter.
                  </td>
                </tr>
              ) : filtered.map((p, i) => {
                const isOpt  = isOption(p);
                const opt    = isOpt ? optionLabel(p) : null;
                const uPnl   = p.unrealizedProfit ?? 0;
                const rPnl   = p.realizedProfit   ?? 0;
                const isClosed = p.positionType === "CLOSED";

                // costPrice = actual acquisition cost (includes carry-forward from previous days)
                // buyAvg = only today's buy average (intraday)
                const entryCost = p.costPrice > 0 ? p.costPrice : p.buyAvg;
                const isCarryForward = p.costPrice > 0 && p.dayBuyQty === 0 && p.positionType !== "CLOSED";

                // Cost basis P&L using actual entry cost
                const costBasisPnl = isClosed
                  ? (p.sellAvg - entryCost) * Math.max(p.buyQty, p.sellQty)
                  : p.positionType === "LONG"
                    ? p.sellQty > 0 ? (p.sellAvg - entryCost) * p.sellQty : 0
                    : p.positionType === "SHORT" && p.buyQty > 0
                      ? ((p.costPrice > 0 ? p.costPrice : p.sellAvg) - p.buyAvg) * p.buyQty
                      : 0;

                const totalPnl = uPnl + rPnl;

                return (
                  <tr key={i} className={cn(
                    "transition-colors",
                    isClosed ? "opacity-70 hover:opacity-100 bg-accent/10" : "hover:bg-accent/30",
                  )}>
                    {/* Instrument */}
                    <td className="px-3.5 py-3">
                      {isOpt && opt ? (
                        <div>
                          <p className="font-sans font-semibold text-foreground">{opt.base}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {opt.strike && <span className="font-mono text-[10px] text-muted-foreground">{opt.strike}</span>}
                            {opt.type && (
                              <span className={cn("rounded px-1 py-0.5 text-[9px] font-bold",
                                opt.type === "CE" ? "bg-blue-500/15 text-blue-400" : "bg-red-500/15 text-red-400")}>{opt.type}</span>
                            )}
                            {opt.expiry && <span className="font-sans text-[10px] text-muted-foreground">{opt.expiry}</span>}
                          </div>
                        </div>
                      ) : (
                        <span className="font-sans font-semibold">{p.tradingSymbol}</span>
                      )}
                    </td>
                    {/* Segment */}
                    <td className="px-3.5 py-3">
                      <span className="font-mono text-[10px] text-muted-foreground">{p.exchangeSegment}</span>
                    </td>
                    {/* Status */}
                    <td className="px-3.5 py-3">
                      <span className={cn(
                        "inline-flex items-center rounded-full px-2 py-0.5 font-sans text-[10px] font-bold",
                        p.positionType === "LONG"   ? "bg-emerald-500/10 text-emerald-400" :
                        p.positionType === "SHORT"  ? "bg-red-500/10 text-red-400" :
                        "bg-white/10 text-muted-foreground border border-border/30"
                      )}>
                        {p.positionType}
                      </span>
                    </td>
                    {/* Product */}
                    <td className="px-3.5 py-3">
                      <span className="font-sans text-[10px] text-muted-foreground">{p.productType}</span>
                    </td>
                    {/* Qty */}
                    <td className="px-3.5 py-3">
                      <div className="font-mono font-semibold">
                        {isClosed ? (
                          <span className="text-muted-foreground">{Math.max(p.buyQty, p.sellQty)}</span>
                        ) : (
                          <span>{p.netQty}</span>
                        )}
                      </div>
                      {!isClosed && (p.buyQty > 0 || p.sellQty > 0) && (
                        <div className="text-[9px] text-muted-foreground/60 mt-0.5">
                          B:{p.buyQty} S:{p.sellQty}
                        </div>
                      )}
                    </td>
                    {/* Entry Price (costPrice = actual cost including carry-forward) */}
                    <td className="px-3.5 py-3">
                      {entryCost > 0 ? (
                        <div>
                          <span className="font-mono font-semibold text-foreground">₹{entryCost.toFixed(2)}</span>
                          {isCarryForward && (
                            <span className="block text-[8px] font-bold text-amber-400 uppercase mt-0.5">Carry Fwd</span>
                          )}
                        </div>
                      ) : <span className="text-muted-foreground/40">—</span>}
                    </td>
                    {/* Today's Buy Avg */}
                    <td className="px-3.5 py-3 font-mono text-[11px] text-muted-foreground">
                      {p.dayBuyQty > 0 ? (
                        <div>
                          <span>₹{p.buyAvg.toFixed(2)}</span>
                          <span className="block text-[9px] text-muted-foreground/50">×{p.dayBuyQty}</span>
                        </div>
                      ) : <span className="text-muted-foreground/30">—</span>}
                    </td>
                    {/* Today's Sell Avg */}
                    <td className="px-3.5 py-3 font-mono text-[11px] text-muted-foreground">
                      {p.daySellQty > 0 ? (
                        <div>
                          <span>₹{p.sellAvg.toFixed(2)}</span>
                          <span className="block text-[9px] text-muted-foreground/50">×{p.daySellQty}</span>
                        </div>
                      ) : <span className="text-muted-foreground/30">—</span>}
                    </td>
                    {/* Cost Basis P&L */}
                    <td className="px-3.5 py-3">
                      {costBasisPnl !== 0 ? (
                        <span className={cn("font-mono text-[11px] font-medium",
                          costBasisPnl >= 0 ? "text-emerald-400" : "text-red-400")}>
                          {costBasisPnl >= 0 ? "+" : ""}{formatINR(Math.round(costBasisPnl))}
                        </span>
                      ) : <span className="text-muted-foreground/40">—</span>}
                    </td>
                    {/* Unrealized */}
                    <td className="px-3.5 py-3">
                      {isClosed ? (
                        <span className="text-muted-foreground/40">—</span>
                      ) : (
                        <span className={cn("font-mono font-bold", uPnl >= 0 ? "text-emerald-400" : "text-red-400")}>
                          {uPnl >= 0 ? "+" : ""}{formatINR(uPnl)}
                        </span>
                      )}
                    </td>
                    {/* Realized */}
                    <td className="px-3.5 py-3">
                      <span className={cn("font-mono font-semibold", rPnl >= 0 ? "text-emerald-400" : "text-red-400")}>
                        {rPnl !== 0 ? `${rPnl >= 0 ? "+" : ""}${formatINR(rPnl)}` : "—"}
                      </span>
                    </td>
                    {/* Total P&L = costBasis + unrealized */}
                    <td className="px-3.5 py-3">
                      {(() => {
                        const rowTotal = costBasisPnl + (isClosed ? 0 : uPnl);
                        return rowTotal !== 0 ? (
                          <span className={cn("font-mono font-extrabold text-sm",
                            rowTotal > 0 ? "text-emerald-400" : "text-red-400")}>
                            {rowTotal > 0 ? "+" : ""}{formatINR(Math.round(rowTotal))}
                          </span>
                        ) : <span className="text-muted-foreground/40">—</span>;
                      })()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Holdings table ─────────────────────────────────────────────────────────────
function HoldingsTable({ holdings }: { holdings: DhanHolding[] }) {
  if (holdings.length === 0) {
    return (
      <div className="rounded-xl border border-border/50 bg-card py-14 flex flex-col items-center gap-2">
        <Wallet className="h-8 w-8 text-muted-foreground/30" />
        <p className="font-sans text-sm font-semibold text-muted-foreground">No holdings</p>
        <p className="font-sans text-xs text-muted-foreground/60">This account has no long-term holdings.</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border/50 bg-background/40">
              {["Symbol", "Exchange", "Total Qty", "Demat", "T+1 Pending", "Available", "Collateral", "Avg Cost"].map(h => (
                <th key={h} className="px-4 py-3 text-left font-sans font-semibold text-[10px] uppercase tracking-wider text-muted-foreground whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/30">
            {holdings.map((h, i) => (
              <tr key={i} className="hover:bg-accent/30 transition-colors">
                <td className="px-4 py-3.5 font-sans font-semibold">{h.tradingSymbol}</td>
                <td className="px-4 py-3.5 font-mono text-[10px] text-muted-foreground">{h.exchange}</td>
                <td className="px-4 py-3.5 font-mono font-semibold">{h.totalQty}</td>
                <td className="px-4 py-3.5 font-mono text-muted-foreground">{h.dpQty}</td>
                <td className="px-4 py-3.5">
                  {h.t1Qty > 0
                    ? <span className="font-mono text-amber-400 font-semibold">{h.t1Qty}</span>
                    : <span className="font-mono text-muted-foreground">—</span>}
                </td>
                <td className="px-4 py-3.5 font-mono text-emerald-400">{h.availableQty}</td>
                <td className="px-4 py-3.5 font-mono text-muted-foreground">
                  {h.collateralQty > 0 ? h.collateralQty : "—"}
                </td>
                <td className="px-4 py-3.5 font-mono">₹{h.avgCostPrice?.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function AccountDetailPage() {
  const { accountId } = useParams<{ accountId: string }>();
  const router = useRouter();

  const [account,   setAccount]   = useState<AccountRow | null>(null);
  const [holdings,  setHoldings]  = useState<DhanHolding[]>([]);
  const [positions, setPositions] = useState<DhanPosition[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState<string | null>(null);
  const [tab,       setTab]       = useState<Tab>("positions");

  const fetchPortfolio = async () => {
    setLoading(true);
    setError(null);
    try {
      const [acct, encToken] = await Promise.all([
        getAccountById(accountId),
        getEncryptedToken(accountId),
      ]);

      if (!acct) throw new Error("Account not found.");
      setAccount(acct);

      const res = await fetch("/api/dhan/portfolio", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ encryptedToken: encToken }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to fetch portfolio from Dhan.");

      setHoldings(data.holdings  ?? []);
      setPositions(data.positions ?? []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPortfolio(); }, [accountId]);

  // ── derived stats ────────────────────────────────────────────────────────────
  const openPositions    = positions.filter(p => p.positionType !== "CLOSED");
  const closedPositions  = positions.filter(p => p.positionType === "CLOSED");
  const totalUnrealized  = openPositions.reduce((s, p) => s + (p.unrealizedProfit ?? 0), 0);
  const totalRealized    = positions.reduce((s, p) => s + (p.realizedProfit ?? 0), 0);

  // Cost basis P&L: use costPrice (actual acquisition cost, not today's buyAvg)
  // costPrice is the weighted average cost of the position including carry-forward
  // buyAvg is only today's intraday buy average
  const totalCostBasisPnl = positions.reduce((s, p) => {
    const entryCost = p.costPrice > 0 ? p.costPrice : p.buyAvg; // costPrice is the real cost
    if (p.positionType === "CLOSED") {
      // Closed: profit = (sellAvg - entryCost) × qty
      return s + (p.sellAvg - entryCost) * Math.max(p.buyQty, p.sellQty);
    }
    if (p.positionType === "LONG" && p.sellQty > 0) {
      // Partial exit from long: profit on exited portion
      return s + (p.sellAvg - entryCost) * p.sellQty;
    }
    if (p.positionType === "SHORT" && p.buyQty > 0) {
      // Partial cover of short: profit on covered portion
      const exitCost = p.costPrice > 0 ? p.costPrice : p.sellAvg;
      return s + (exitCost - p.buyAvg) * p.buyQty;
    }
    return s;
  }, 0);

  // Net P&L = cost basis P&L + unrealized on remaining open positions
  const netPnl           = totalCostBasisPnl + totalUnrealized;
  const fnoPositions     = openPositions.filter(p => p.exchangeSegment?.includes("FNO"));

  return (
    <div className="p-6 space-y-5 max-w-7xl">

      {/* Back nav */}
      <button
        onClick={() => router.push("/accounts")}
        className="flex items-center gap-1.5 font-sans text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Accounts
      </button>

      {/* Account header */}
      {account && (
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center font-sans text-base font-bold text-primary shrink-0">
              {account.name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-sans text-xl font-bold">{account.name}</h1>
                <StatusPill status={account.status} />
                <GroupPill group={account.group} />
              </div>
              <p className="font-mono text-xs text-muted-foreground mt-0.5">{account.dhanId}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`/accounts/${accountId}/diary`}
              className="flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 font-sans text-xs font-semibold text-amber-400 hover:bg-amber-500/20 transition-all"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Trader Diary
            </a>
            <button
              onClick={fetchPortfolio}
              disabled={loading}
              className="flex items-center gap-1.5 rounded-xl border border-border/50 px-3 py-2 font-sans text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors disabled:opacity-50"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
              Refresh
            </button>
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3">
          <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
          <div>
            <p className="font-sans text-xs font-semibold text-red-400">{error}</p>
            <p className="font-sans text-[11px] text-red-400/70 mt-0.5">
              Verify the account's Dhan access token is valid and not expired.
            </p>
          </div>
        </div>
      )}

      {/* Stats row */}
      {!error && (
        <div className="space-y-3">
          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="rounded-xl border border-border/50 bg-card px-4 py-3 animate-pulse space-y-2">
                  <div className="h-2.5 w-20 rounded bg-secondary" />
                  <div className="h-6 w-16 rounded bg-secondary" />
                </div>
              ))}
            </div>
          ) : (
            <>
              {/* Hero: Net P&L — full width, emphasized */}
              <div className={cn(
                "rounded-2xl border-2 px-6 py-5 flex items-center justify-between",
                netPnl >= 0
                  ? "border-emerald-500/30 bg-gradient-to-r from-emerald-500/[0.06] to-emerald-500/[0.02]"
                  : "border-red-500/30 bg-gradient-to-r from-red-500/[0.06] to-red-500/[0.02]",
              )}>
                <div>
                  <p className="font-sans text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Net P&L Today</p>
                  <p className={cn("font-mono text-3xl font-extrabold", netPnl >= 0 ? "text-emerald-400" : "text-red-400")}>
                    {netPnl >= 0 ? "+" : ""}{formatINR(netPnl)}
                  </p>
                  <p className="font-sans text-xs text-muted-foreground mt-1">
                    Cost Basis P&L + Unrealized MTM · {openPositions.length} open · {closedPositions.length} closed
                  </p>
                </div>
                <div className={cn("h-14 w-14 rounded-2xl flex items-center justify-center",
                  netPnl >= 0 ? "bg-emerald-500/15" : "bg-red-500/15")}>
                  {netPnl >= 0 ? <TrendingUp className="h-7 w-7 text-emerald-400" /> : <TrendingDown className="h-7 w-7 text-red-400" />}
                </div>
              </div>

              {/* Secondary stats */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {/* Cost Basis P&L — highlighted */}
                <div className={cn(
                  "rounded-xl border px-4 py-3",
                  totalCostBasisPnl >= 0
                    ? "border-emerald-500/20 bg-emerald-500/[0.04]"
                    : "border-red-500/20 bg-red-500/[0.04]",
                )}>
                  <p className="font-sans text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Cost Basis P&L
                  </p>
                  <p className={cn("font-mono text-xl font-bold", totalCostBasisPnl >= 0 ? "text-emerald-400" : "text-red-400")}>
                    {totalCostBasisPnl >= 0 ? "+" : ""}{formatINR(Math.round(totalCostBasisPnl))}
                  </p>
                  <p className="font-sans text-[10px] text-muted-foreground mt-0.5">From actual entry prices (costPrice)</p>
                </div>

                <StatBox
                  label="Unrealized P&L"
                  value={`${totalUnrealized >= 0 ? "+" : ""}${formatINR(totalUnrealized)}`}
                  sub="MTM on open positions"
                  color={totalUnrealized >= 0 ? "text-emerald-400" : "text-red-400"}
                />
                <StatBox
                  label="Realized P&L"
                  value={`${totalRealized >= 0 ? "+" : ""}${formatINR(totalRealized)}`}
                  sub="Dhan reported (intraday)"
                  color={totalRealized >= 0 ? "text-emerald-400" : "text-red-400"}
                />
                <StatBox
                  label="Positions"
                  value={`${openPositions.length} / ${positions.length}`}
                  sub={`${fnoPositions.length} F&O · ${holdings.length} holdings`}
                  color="text-foreground"
                />
              </div>
            </>
          )}
        </div>
      )}

      {/* Tabs */}
      {!error && (
        <>
          <div className="flex items-center gap-1 rounded-lg border border-border/50 bg-card p-1 w-fit">
            {([
              { key: "positions" as Tab, label: "Positions", icon: TrendingUp },
              { key: "holdings"  as Tab, label: "Holdings",  icon: BarChart3  },
            ]).map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={cn(
                  "flex items-center gap-1.5 px-4 py-2 rounded-md font-sans text-xs font-semibold transition-colors",
                  tab === key ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <SkeletonTable rows={5} cols={tab === "positions" ? 11 : 8} />
          ) : tab === "positions" ? (
            <PositionsTable positions={positions} />
          ) : (
            <HoldingsTable holdings={holdings} />
          )}
        </>
      )}
    </div>
  );
}
