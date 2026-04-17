"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { cn } from "@/lib/utils";
import {
  RefreshCw, Search, TrendingUp, TrendingDown, ArrowUpDown,
  ChevronDown, BarChart3, Flame, Target, Activity,
  Layers, Zap, Shield, Award, AlertCircle, Filter,
  ArrowUp, ArrowDown, Minus,
} from "lucide-react";

// ── Types ────────────────────────────────────────────────────────────────────

interface Stock {
  symbol: string; open: number; dayHigh: number; dayLow: number;
  lastPrice: number; previousClose: number; change: number; pChange: number;
  yearHigh: number; yearLow: number; totalTradedVolume: number;
  totalTradedValue: number; lastUpdateTime: string;
  nearWKH: number; nearWKL: number; perChange365d: number; perChange30d: number;
  chartTodayPath: string; chart365dPath: string;
}

type ScanType = "all" | "top_gainers" | "top_losers" | "52wk_high" | "52wk_low" | "volume_spike" | "high_momentum" | "oversold" | "breakout" | "large_cap";
type IndexFilter = "NIFTY 200" | "NIFTY 50" | "NIFTY BANK" | "NIFTY NEXT 50" | "NIFTY MIDCAP 50" | "NIFTY IT" | "NIFTY PHARMA" | "NIFTY AUTO" | "NIFTY FINANCIAL SERVICES" | "NIFTY METAL" | "NIFTY ENERGY" | "NIFTY FMCG" | "NIFTY REALTY";
type SortCol = "symbol" | "lastPrice" | "pChange" | "perChange30d" | "perChange365d" | "totalTradedVolume" | "totalTradedValue" | "nearWKH" | "nearWKL" | "dayRange";

const INDICES: { key: IndexFilter; label: string; short: string }[] = [
  { key: "NIFTY 200",                label: "NIFTY 200",      short: "N200" },
  { key: "NIFTY 50",                 label: "NIFTY 50",       short: "N50" },
  { key: "NIFTY BANK",              label: "Bank Nifty",     short: "BNK" },
  { key: "NIFTY NEXT 50",           label: "Next 50",        short: "NXT" },
  { key: "NIFTY MIDCAP 50",         label: "Midcap 50",      short: "MID" },
  { key: "NIFTY IT",                 label: "IT",              short: "IT" },
  { key: "NIFTY PHARMA",            label: "Pharma",          short: "PHR" },
  { key: "NIFTY AUTO",              label: "Auto",            short: "AUT" },
  { key: "NIFTY FINANCIAL SERVICES", label: "Fin Services",    short: "FIN" },
  { key: "NIFTY METAL",             label: "Metal",           short: "MTL" },
  { key: "NIFTY ENERGY",            label: "Energy",          short: "NRG" },
  { key: "NIFTY FMCG",              label: "FMCG",            short: "FMC" },
  { key: "NIFTY REALTY",            label: "Realty",          short: "RLT" },
];

const SCANS: { key: ScanType; label: string; icon: typeof Flame; desc: string }[] = [
  { key: "all",           label: "All Stocks",     icon: Layers,      desc: "Full index" },
  { key: "top_gainers",   label: "Top Gainers",    icon: TrendingUp,  desc: "Highest % gain today" },
  { key: "top_losers",    label: "Top Losers",     icon: TrendingDown,desc: "Biggest % drop today" },
  { key: "52wk_high",     label: "52W High",       icon: Award,       desc: "Near 52-week high" },
  { key: "52wk_low",      label: "52W Low",        icon: Target,      desc: "Near 52-week low" },
  { key: "volume_spike",  label: "Volume Spike",   icon: Activity,    desc: "Abnormally high volume" },
  { key: "high_momentum", label: "Momentum",       icon: Zap,         desc: "Strong 30d + 365d returns" },
  { key: "oversold",      label: "Oversold",       icon: Shield,      desc: "Big 30d drop, potential bounce" },
  { key: "breakout",      label: "Breakout",       icon: Flame,       desc: "Price > previous resistance" },
  { key: "large_cap",     label: "Large Cap",      icon: BarChart3,   desc: "Highest traded value" },
];

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtNum(n: number) {
  if (Math.abs(n) >= 10_000_000) return `${(n / 10_000_000).toFixed(1)}Cr`;
  if (Math.abs(n) >= 100_000)    return `${(n / 100_000).toFixed(1)}L`;
  if (Math.abs(n) >= 1_000)      return `${(n / 1_000).toFixed(0)}K`;
  return n.toLocaleString("en-IN");
}

function fmtCr(n: number) {
  return `₹${(n / 10000000).toFixed(1)}Cr`;
}

function pctColor(pct: number) {
  return pct > 0 ? "text-emerald-400" : pct < 0 ? "text-red-400" : "text-muted-foreground";
}

function pctBg(pct: number) {
  return pct > 2 ? "bg-emerald-500/15 text-emerald-400" : pct > 0 ? "bg-emerald-500/10 text-emerald-400" : pct < -2 ? "bg-red-500/15 text-red-400" : pct < 0 ? "bg-red-500/10 text-red-400" : "bg-white/5 text-muted-foreground";
}

// Day range bar: where lastPrice sits between dayLow and dayHigh
function DayRangeBar({ low, high, price }: { low: number; high: number; price: number }) {
  const range = high - low;
  const pct   = range > 0 ? ((price - low) / range) * 100 : 50;
  return (
    <div className="flex items-center gap-2 min-w-[120px]">
      <span className="text-[9px] text-muted-foreground font-mono w-12 text-right">{low.toFixed(0)}</span>
      <div className="flex-1 h-1.5 rounded-full bg-border/30 relative">
        <div className="absolute h-full rounded-full bg-gradient-to-r from-red-400 via-amber-400 to-emerald-400" style={{ width: "100%", opacity: 0.3 }} />
        <div className="absolute top-1/2 -translate-y-1/2 h-3 w-3 rounded-full bg-foreground border-2 border-background shadow-sm" style={{ left: `${Math.min(100, Math.max(0, pct))}%`, marginLeft: -6 }} />
      </div>
      <span className="text-[9px] text-muted-foreground font-mono w-12">{high.toFixed(0)}</span>
    </div>
  );
}

// 52-week range bar
function YearRangeBar({ low, high, price }: { low: number; high: number; price: number }) {
  const range = high - low;
  const pct   = range > 0 ? ((price - low) / range) * 100 : 50;
  return (
    <div className="w-16 h-1.5 rounded-full bg-border/30 relative">
      <div className="absolute h-full rounded-full bg-gradient-to-r from-red-400 to-emerald-400" style={{ width: "100%", opacity: 0.2 }} />
      <div className="absolute top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-primary" style={{ left: `${Math.min(100, Math.max(0, pct))}%`, marginLeft: -4 }} />
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────

export default function EquityScannerPage() {
  const [stocks, setStocks]         = useState<Stock[]>([]);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const [lastFetched, setLastFetched] = useState<Date | null>(null);

  const [indexFilter, setIndexFilter] = useState<IndexFilter>("NIFTY 200");
  const [scanType, setScanType]       = useState<ScanType>("all");
  const [search, setSearch]           = useState("");
  const [sortCol, setSortCol]         = useState<SortCol>("pChange");
  const [sortAsc, setSortAsc]         = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);

  const fetchStocks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/equity-scanner?indices=${encodeURIComponent(indexFilter)}`);
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setStocks(data.stocks ?? []);
      setLastFetched(new Date());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to fetch");
    } finally { setLoading(false); }
  }, [indexFilter]);

  useEffect(() => { fetchStocks(); }, [fetchStocks]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => {
      const now = new Date();
      const d = now.getDay(), h = now.getHours(), m = now.getMinutes();
      if (d > 0 && d < 6 && (h * 60 + m) >= 555 && (h * 60 + m) <= 930) fetchStocks();
    }, 60_000);
    return () => clearInterval(id);
  }, [autoRefresh, fetchStocks]);

  function toggleSort(col: SortCol) {
    if (sortCol === col) setSortAsc(!sortAsc);
    else { setSortCol(col); setSortAsc(col === "symbol"); }
  }

  // ── Compute avg volume for spike detection ─────────────────────────────────
  const avgVolume = useMemo(() => {
    if (!stocks.length) return 0;
    return stocks.reduce((s, st) => s + st.totalTradedVolume, 0) / stocks.length;
  }, [stocks]);

  // ── Filter + sort ──────────────────────────────────────────────────────────

  const filtered = useMemo(() => {
    let rows = stocks;

    // Search
    if (search) {
      const q = search.toUpperCase();
      rows = rows.filter(s => s.symbol.includes(q));
    }

    // Scan type filter
    switch (scanType) {
      case "top_gainers":   rows = rows.filter(s => s.pChange > 0).sort((a, b) => b.pChange - a.pChange); break;
      case "top_losers":    rows = rows.filter(s => s.pChange < 0).sort((a, b) => a.pChange - b.pChange); break;
      case "52wk_high":     rows = rows.filter(s => s.nearWKH <= 5 && s.nearWKH >= 0); break; // within 5% of 52w high
      case "52wk_low":      rows = rows.filter(s => s.nearWKL >= -5 && s.nearWKL <= 0); break; // within 5% of 52w low
      case "volume_spike":  rows = rows.filter(s => s.totalTradedVolume > avgVolume * 2).sort((a, b) => b.totalTradedVolume - a.totalTradedVolume); break;
      case "high_momentum": rows = rows.filter(s => s.perChange30d > 5 && s.perChange365d > 15); break;
      case "oversold":      rows = rows.filter(s => s.perChange30d < -10); break;
      case "breakout":      rows = rows.filter(s => s.lastPrice > s.previousClose * 1.02 && s.totalTradedVolume > avgVolume * 1.5); break;
      case "large_cap":     rows = [...rows].sort((a, b) => b.totalTradedValue - a.totalTradedValue); break;
    }

    // Sort (skip if scan already sorted)
    if (scanType === "all" || (scanType !== "top_gainers" && scanType !== "top_losers" && scanType !== "volume_spike" && scanType !== "large_cap")) {
      rows = [...rows].sort((a, b) => {
        const dir = sortAsc ? 1 : -1;
        if (sortCol === "symbol") return a.symbol.localeCompare(b.symbol) * dir;
        if (sortCol === "dayRange") return ((a.lastPrice - a.dayLow) / (a.dayHigh - a.dayLow || 1) - (b.lastPrice - b.dayLow) / (b.dayHigh - b.dayLow || 1)) * dir;
        return ((a[sortCol] as number) - (b[sortCol] as number)) * dir;
      });
    }

    return rows;
  }, [stocks, search, scanType, sortCol, sortAsc, avgVolume]);

  // ── Stats ──────────────────────────────────────────────────────────────────

  const stats = useMemo(() => {
    const gainers  = stocks.filter(s => s.pChange > 0).length;
    const losers   = stocks.filter(s => s.pChange < 0).length;
    const unchanged = stocks.length - gainers - losers;
    const avgChange = stocks.length > 0 ? stocks.reduce((s, st) => s + st.pChange, 0) / stocks.length : 0;
    const totalVol  = stocks.reduce((s, st) => s + st.totalTradedValue, 0);
    const near52H   = stocks.filter(s => s.nearWKH <= 3 && s.nearWKH >= 0).length;
    const near52L   = stocks.filter(s => s.nearWKL >= -3 && s.nearWKL <= 0).length;
    const volSpikes = stocks.filter(s => s.totalTradedVolume > avgVolume * 2).length;
    return { gainers, losers, unchanged, avgChange, totalVol, near52H, near52L, volSpikes };
  }, [stocks, avgVolume]);

  // ── Render ─────────────────────────────────────────────────────────────────

  const hasData = stocks.length > 0;

  const thCls = "px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 whitespace-nowrap";
  const thSort = cn(thCls, "cursor-pointer hover:text-foreground transition-colors select-none");

  return (
    <div className="p-6 space-y-5 min-h-full grid-pattern">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" />
            Equity Scanner
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Scan NSE stocks — gainers, losers, 52W highs, momentum, volume spikes & more
          </p>
        </div>
        <div className="flex items-center gap-2">
          {lastFetched && <span className="text-[11px] text-muted-foreground">Updated {lastFetched.toLocaleTimeString("en-IN")}</span>}
          <button onClick={() => setAutoRefresh(!autoRefresh)}
            className={cn("rounded-lg px-3 py-1.5 text-xs font-medium border transition-all",
              autoRefresh ? "bg-primary/15 text-primary border-primary/30" : "bg-card text-muted-foreground border-border/50 hover:text-foreground")}>
            {autoRefresh ? "Auto: ON" : "Auto: OFF"}
          </button>
          <button onClick={fetchStocks} disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-border/50 px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-all disabled:opacity-40">
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} /> Scan
          </button>
        </div>
      </div>

      {/* Index selector */}
      <div className="flex flex-wrap gap-2">
        {INDICES.map(idx => (
          <button key={idx.key} onClick={() => setIndexFilter(idx.key)}
            className={cn("rounded-xl px-3 py-2 text-xs font-medium border transition-all",
              indexFilter === idx.key ? "bg-primary/15 text-primary border-primary/30" : "border-border/40 text-muted-foreground hover:text-foreground bg-card")}>
            {idx.label}
          </button>
        ))}
      </div>

      {/* Stats */}
      {hasData && (
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
          {[
            { label: "Total",       value: String(stocks.length),          color: "text-foreground" },
            { label: "Gainers",     value: String(stats.gainers),          color: "text-emerald-400" },
            { label: "Losers",      value: String(stats.losers),           color: "text-red-400" },
            { label: "Unchanged",   value: String(stats.unchanged),        color: "text-muted-foreground" },
            { label: "Avg Change",  value: `${stats.avgChange > 0 ? "+" : ""}${stats.avgChange.toFixed(2)}%`, color: pctColor(stats.avgChange) },
            { label: "Turnover",    value: fmtCr(stats.totalVol),          color: "text-blue-400" },
            { label: "Near 52W H",  value: String(stats.near52H),          color: "text-amber-400" },
            { label: "Vol Spikes",  value: String(stats.volSpikes),        color: "text-violet-400" },
          ].map(s => (
            <div key={s.label} className="rounded-2xl border border-border/50 bg-card p-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">{s.label}</p>
              <p className={cn("text-lg font-extrabold font-mono", s.color)}>{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Scan tabs */}
      <div className="flex flex-wrap gap-2">
        {SCANS.map(s => {
          const Icon = s.icon;
          const active = scanType === s.key;
          return (
            <button key={s.key} onClick={() => setScanType(s.key)}
              className={cn("flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium border transition-all",
                active ? "bg-primary/15 text-primary border-primary/30" : "border-border/40 text-muted-foreground hover:text-foreground hover:border-border/70 bg-card")}>
              <Icon className="h-3.5 w-3.5" />
              {s.label}
            </button>
          );
        })}
      </div>

      {/* Search + count */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search symbol..."
            className="w-full rounded-xl border border-border/50 bg-card pl-10 pr-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/50 transition-all" />
        </div>
        <span className="text-xs text-muted-foreground ml-auto">{filtered.length} stocks</span>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] px-5 py-4 flex items-center gap-3">
          <AlertCircle className="h-5 w-5 text-rose-400 shrink-0" />
          <p className="text-sm text-rose-400">{error}</p>
        </div>
      )}

      {/* Loading */}
      {loading && !hasData && (
        <div className="flex justify-center py-20">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
            <p className="text-xs text-muted-foreground">Scanning {indexFilter}...</p>
          </div>
        </div>
      )}

      {/* Table */}
      {hasData && (
        <div className="rounded-2xl border border-border/50 bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/40">
                  <th className={thSort} onClick={() => toggleSort("symbol")}>
                    <span className="inline-flex items-center gap-1">Symbol <ArrowUpDown className="h-2.5 w-2.5" /></span></th>
                  <th className={thSort} onClick={() => toggleSort("lastPrice")}>
                    <span className="inline-flex items-center gap-1">LTP <ArrowUpDown className="h-2.5 w-2.5" /></span></th>
                  <th className={thSort} onClick={() => toggleSort("pChange")}>
                    <span className="inline-flex items-center gap-1">Chg % <ArrowUpDown className="h-2.5 w-2.5" /></span></th>
                  <th className={thCls}>Day Range</th>
                  <th className={thSort} onClick={() => toggleSort("totalTradedVolume")}>
                    <span className="inline-flex items-center gap-1">Volume <ArrowUpDown className="h-2.5 w-2.5" /></span></th>
                  <th className={thSort} onClick={() => toggleSort("totalTradedValue")}>
                    <span className="inline-flex items-center gap-1">Turnover <ArrowUpDown className="h-2.5 w-2.5" /></span></th>
                  <th className={thCls}>52W Range</th>
                  <th className={thSort} onClick={() => toggleSort("nearWKH")}>
                    <span className="inline-flex items-center gap-1">From 52H <ArrowUpDown className="h-2.5 w-2.5" /></span></th>
                  <th className={thSort} onClick={() => toggleSort("perChange30d")}>
                    <span className="inline-flex items-center gap-1">30D % <ArrowUpDown className="h-2.5 w-2.5" /></span></th>
                  <th className={thSort} onClick={() => toggleSort("perChange365d")}>
                    <span className="inline-flex items-center gap-1">1Y % <ArrowUpDown className="h-2.5 w-2.5" /></span></th>
                  <th className={thCls}>Signal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20">
                {filtered.slice(0, 200).map(s => {
                  // Auto-generate signals
                  const signals: { label: string; cls: string }[] = [];
                  if (s.nearWKH >= 0 && s.nearWKH <= 2) signals.push({ label: "52W High", cls: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20" });
                  if (s.nearWKL >= -2 && s.nearWKL <= 0) signals.push({ label: "52W Low", cls: "bg-red-500/15 text-red-400 border-red-500/20" });
                  if (s.totalTradedVolume > avgVolume * 2.5) signals.push({ label: "Vol Spike", cls: "bg-violet-500/15 text-violet-400 border-violet-500/20" });
                  if (s.perChange30d > 10 && s.perChange365d > 20) signals.push({ label: "Momentum", cls: "bg-blue-500/15 text-blue-400 border-blue-500/20" });
                  if (s.perChange30d < -15) signals.push({ label: "Oversold", cls: "bg-amber-500/15 text-amber-400 border-amber-500/20" });
                  if (s.pChange > 3 && s.totalTradedVolume > avgVolume * 1.5) signals.push({ label: "Breakout", cls: "bg-cyan-500/15 text-cyan-400 border-cyan-500/20" });

                  return (
                    <tr key={s.symbol} className="hover:bg-accent/30 transition-colors">
                      {/* Symbol */}
                      <td className="px-4 py-3">
                        <span className="text-sm font-bold text-foreground">{s.symbol}</span>
                      </td>

                      {/* LTP */}
                      <td className="px-4 py-3 font-mono text-sm font-semibold text-foreground">
                        ₹{s.lastPrice.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>

                      {/* Change % */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className={cn("rounded-md px-2 py-0.5 text-xs font-bold font-mono", pctBg(s.pChange))}>
                            {s.pChange > 0 ? "+" : ""}{s.pChange.toFixed(2)}%
                          </span>
                          <span className={cn("text-[10px] font-mono", pctColor(s.change))}>
                            {s.change > 0 ? "+" : ""}{s.change.toFixed(2)}
                          </span>
                        </div>
                      </td>

                      {/* Day Range */}
                      <td className="px-4 py-3">
                        <DayRangeBar low={s.dayLow} high={s.dayHigh} price={s.lastPrice} />
                      </td>

                      {/* Volume */}
                      <td className="px-4 py-3">
                        <span className={cn("text-xs font-mono",
                          s.totalTradedVolume > avgVolume * 2 ? "text-violet-400 font-bold" : "text-muted-foreground")}>
                          {fmtNum(s.totalTradedVolume)}
                        </span>
                      </td>

                      {/* Turnover */}
                      <td className="px-4 py-3 text-xs text-muted-foreground font-mono">
                        {fmtCr(s.totalTradedValue)}
                      </td>

                      {/* 52W Range */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <YearRangeBar low={s.yearLow} high={s.yearHigh} price={s.lastPrice} />
                          <div className="text-[9px] text-muted-foreground font-mono leading-tight">
                            <div>{s.yearLow.toFixed(0)}</div>
                            <div>{s.yearHigh.toFixed(0)}</div>
                          </div>
                        </div>
                      </td>

                      {/* From 52W High */}
                      <td className="px-4 py-3">
                        <span className={cn("text-xs font-mono font-medium",
                          s.nearWKH <= 2 ? "text-emerald-400" : s.nearWKH <= 10 ? "text-muted-foreground" : "text-red-400")}>
                          {s.nearWKH > 0 ? "-" : ""}{Math.abs(s.nearWKH).toFixed(1)}%
                        </span>
                      </td>

                      {/* 30D % */}
                      <td className="px-4 py-3">
                        <span className={cn("text-xs font-mono font-medium", pctColor(s.perChange30d))}>
                          {s.perChange30d > 0 ? "+" : ""}{s.perChange30d.toFixed(1)}%
                        </span>
                      </td>

                      {/* 1Y % */}
                      <td className="px-4 py-3">
                        <span className={cn("text-xs font-mono font-medium", pctColor(s.perChange365d))}>
                          {s.perChange365d > 0 ? "+" : ""}{s.perChange365d.toFixed(1)}%
                        </span>
                      </td>

                      {/* Signals */}
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {signals.map(sig => (
                            <span key={sig.label} className={cn("rounded-full border px-2 py-0.5 text-[8px] font-bold uppercase whitespace-nowrap", sig.cls)}>
                              {sig.label}
                            </span>
                          ))}
                          {signals.length === 0 && <span className="text-[10px] text-muted-foreground/30">—</span>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filtered.length > 200 && (
            <div className="px-4 py-3 text-center text-xs text-muted-foreground border-t border-border/30">
              Showing 200 of {filtered.length} stocks
            </div>
          )}
        </div>
      )}

      {/* Empty */}
      {!hasData && !loading && !error && (
        <div className="flex flex-col items-center justify-center py-20">
          <BarChart3 className="h-12 w-12 text-muted-foreground/20 mb-4" />
          <p className="text-base text-muted-foreground">Select an index to scan</p>
        </div>
      )}
    </div>
  );
}
