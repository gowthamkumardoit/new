"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAccounts } from "@/lib/hooks";
import { getEncryptedToken } from "@/lib/firestore";
import { cn } from "@/lib/utils";
import {
  RefreshCw, AlertCircle, ChevronDown, Search,
  TrendingUp, TrendingDown, Activity, Flame, Eye,
  BarChart3, Zap, Target, ArrowUpDown, Filter,
  Radar, SlidersHorizontal, Layers, Gauge,
} from "lucide-react";

// ── Constants ────────────────────────────────────────────────────────────────

type IndexKey = "NIFTY" | "BANKNIFTY" | "SENSEX";

const INDEX_META: Record<IndexKey, { label: string; segment: string; lotSize: number }> = {
  NIFTY:     { label: "NIFTY 50",   segment: "NSE_FNO", lotSize: 65  },
  BANKNIFTY: { label: "BANK NIFTY", segment: "NSE_FNO", lotSize: 30  },
  SENSEX:    { label: "SENSEX",     segment: "BSE_FNO", lotSize: 20  },
};

type ScanType = "oi_buildup" | "iv_surge" | "volume_spike" | "high_gamma" | "wide_spread" | "itm_cheap" | "all";

const SCAN_TYPES: { key: ScanType; label: string; icon: typeof Flame; desc: string }[] = [
  { key: "all",           label: "All Contracts",  icon: Layers,      desc: "Show all option strikes" },
  { key: "oi_buildup",    label: "OI Buildup",     icon: BarChart3,   desc: "High open interest concentration" },
  { key: "iv_surge",      label: "IV Surge",       icon: Flame,       desc: "Unusually high implied volatility" },
  { key: "volume_spike",  label: "Volume Spike",   icon: Activity,    desc: "High volume relative to OI" },
  { key: "high_gamma",    label: "High Gamma",     icon: Zap,         desc: "Max price sensitivity near expiry" },
  { key: "wide_spread",   label: "Wide Spread",    icon: SlidersHorizontal, desc: "Wide bid-ask = low liquidity" },
  { key: "itm_cheap",     label: "ITM Value",      icon: Target,      desc: "In-the-money options with value" },
];

// ── Types ────────────────────────────────────────────────────────────────────

interface OcEntry {
  last_price: number; oi: number; volume: number; implied_volatility: number;
  top_bid_price: number; top_ask_price: number;
  greeks?: { delta: number; gamma: number; theta: number; vega: number };
  [key: string]: unknown;
}

interface ChainData {
  last_price: number;
  oc: Record<string, { ce?: OcEntry; pe?: OcEntry }>;
}

interface ScanRow {
  strike:       number;
  type:         "CE" | "PE";
  ltp:          number;
  bid:          number;
  ask:          number;
  spread:       number;
  spreadPct:    number;
  oi:           number;
  volume:       number;
  volOiRatio:   number;
  iv:           number;
  delta:        number;
  gamma:        number;
  theta:        number;
  vega:         number;
  intrinsic:    number;
  extrinsic:    number;
  moneyness:    "ITM" | "ATM" | "OTM";
  tags:         string[];
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtNum(n: number, d = 1) {
  if (Math.abs(n) >= 10_000_000) return `${(n / 10_000_000).toFixed(d)}Cr`;
  if (Math.abs(n) >= 100_000)    return `${(n / 100_000).toFixed(d)}L`;
  if (Math.abs(n) >= 1_000)      return `${(n / 1_000).toFixed(d)}K`;
  return n.toLocaleString("en-IN");
}

function tagColor(tag: string) {
  if (tag.includes("OI"))     return "bg-blue-500/15 text-blue-400 border-blue-500/20";
  if (tag.includes("IV"))     return "bg-amber-500/15 text-amber-400 border-amber-500/20";
  if (tag.includes("Vol"))    return "bg-violet-500/15 text-violet-400 border-violet-500/20";
  if (tag.includes("Gamma"))  return "bg-cyan-500/15 text-cyan-400 border-cyan-500/20";
  if (tag.includes("Spread")) return "bg-rose-500/15 text-rose-400 border-rose-500/20";
  if (tag.includes("ITM"))    return "bg-emerald-500/15 text-emerald-400 border-emerald-500/20";
  return "bg-white/10 text-white/50 border-white/15";
}

// ── Main Page ────────────────────────────────────────────────────────────────

type SortCol = "strike" | "ltp" | "oi" | "volume" | "iv" | "volOiRatio" | "spread" | "gamma" | "delta" | "theta";

export default function ScannerPage() {
  const { accounts, loading: accLoading } = useAccounts();

  const [index, setIndex]             = useState<IndexKey>("NIFTY");
  const [expiryList, setExpiryList]   = useState<string[]>([]);
  const [expiry, setExpiry]           = useState("");
  const [dataAccountId, setDataAccountId] = useState("");
  const [chainData, setChainData]     = useState<ChainData | null>(null);
  const [loading, setLoading]         = useState(false);
  const [expiryLoading, setExpiryLoading] = useState(false);
  const [error, setError]             = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const [scanType, setScanType]       = useState<ScanType>("all");
  const [optionFilter, setOptionFilter] = useState<"ALL" | "CE" | "PE">("ALL");
  const [search, setSearch]           = useState("");
  const [sortCol, setSortCol]         = useState<SortCol>("oi");
  const [sortAsc, setSortAsc]         = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);

  const dataAccount = useMemo(
    () => accounts.find(a => a.id === dataAccountId) ?? accounts[0] ?? null,
    [accounts, dataAccountId]
  );

  // ── Build scan rows from chain data ────────────────────────────────────────

  const allRows: ScanRow[] = useMemo(() => {
    if (!chainData) return [];
    const spot = chainData.last_price;
    const rows: ScanRow[] = [];

    for (const [strikeStr, data] of Object.entries(chainData.oc)) {
      const strike = parseFloat(strikeStr);

      for (const type of ["CE", "PE"] as const) {
        const entry = type === "CE" ? data.ce : data.pe;
        if (!entry || entry.last_price <= 0) continue;

        const ltp     = entry.last_price;
        const bid     = entry.top_bid_price ?? 0;
        const ask     = entry.top_ask_price ?? 0;
        const spread  = ask - bid;
        const spreadPct = bid > 0 ? (spread / bid) * 100 : 0;
        const oi      = entry.oi ?? 0;
        const volume  = entry.volume ?? 0;
        const volOiRatio = oi > 0 ? volume / oi : 0;
        const iv      = entry.implied_volatility ?? 0;
        const delta   = entry.greeks?.delta ?? 0;
        const gamma   = entry.greeks?.gamma ?? 0;
        const theta   = entry.greeks?.theta ?? 0;
        const vega    = entry.greeks?.vega ?? 0;

        // Moneyness
        const isITM = type === "CE" ? spot > strike : spot < strike;
        const isATM = Math.abs(spot - strike) / spot < 0.003; // within 0.3%
        const moneyness: ScanRow["moneyness"] = isATM ? "ATM" : isITM ? "ITM" : "OTM";

        // Intrinsic / extrinsic
        const intrinsic = type === "CE"
          ? Math.max(0, spot - strike)
          : Math.max(0, strike - spot);
        const extrinsic = Math.max(0, ltp - intrinsic);

        // Tags
        const tags: string[] = [];
        if (oi > 500_000) tags.push("High OI");
        if (iv > 25) tags.push("High IV");
        if (volOiRatio > 0.5) tags.push("Vol Spike");
        if (gamma > 0.005) tags.push("High Gamma");
        if (spreadPct > 3) tags.push("Wide Spread");
        if (moneyness === "ITM" && extrinsic < intrinsic * 0.1) tags.push("ITM Value");

        rows.push({ strike, type, ltp, bid, ask, spread, spreadPct, oi, volume, volOiRatio, iv, delta, gamma, theta, vega, intrinsic, extrinsic, moneyness, tags });
      }
    }
    return rows;
  }, [chainData]);

  // ── Filter rows ────────────────────────────────────────────────────────────

  const filteredRows = useMemo(() => {
    let rows = allRows;

    // Option type filter
    if (optionFilter !== "ALL") rows = rows.filter(r => r.type === optionFilter);

    // Search
    if (search) {
      const q = search.toLowerCase();
      rows = rows.filter(r => String(r.strike).includes(q) || r.type.toLowerCase().includes(q) || r.moneyness.toLowerCase().includes(q));
    }

    // Scan type filter
    switch (scanType) {
      case "oi_buildup":   rows = rows.filter(r => r.oi > 100_000); break;
      case "iv_surge":     rows = rows.filter(r => r.iv > 20); break;
      case "volume_spike": rows = rows.filter(r => r.volOiRatio > 0.3); break;
      case "high_gamma":   rows = rows.filter(r => r.gamma > 0.002); break;
      case "wide_spread":  rows = rows.filter(r => r.spreadPct > 2); break;
      case "itm_cheap":    rows = rows.filter(r => r.moneyness === "ITM" && r.extrinsic < r.intrinsic * 0.15); break;
    }

    // Sort
    rows = [...rows].sort((a, b) => {
      const dir = sortAsc ? 1 : -1;
      const av = a[sortCol] as number;
      const bv = b[sortCol] as number;
      return (av - bv) * dir;
    });

    return rows;
  }, [allRows, optionFilter, search, scanType, sortCol, sortAsc]);

  // ── Insight cards data ─────────────────────────────────────────────────────

  const insights = useMemo(() => {
    if (!allRows.length) return null;

    const ceRows = allRows.filter(r => r.type === "CE");
    const peRows = allRows.filter(r => r.type === "PE");

    const highestCeOI = ceRows.reduce((max, r) => r.oi > max.oi ? r : max, ceRows[0]);
    const highestPeOI = peRows.reduce((max, r) => r.oi > max.oi ? r : max, peRows[0]);
    const highestIV   = allRows.reduce((max, r) => r.iv > max.iv ? r : max, allRows[0]);
    const highestVol  = allRows.reduce((max, r) => r.volume > max.volume ? r : max, allRows[0]);
    const highestGamma = allRows.reduce((max, r) => r.gamma > max.gamma ? r : max, allRows[0]);
    const highestVolOI = allRows.filter(r => r.oi > 1000).reduce((max, r) => r.volOiRatio > max.volOiRatio ? r : max, allRows[0]);

    const totalCeOI  = ceRows.reduce((s, r) => s + r.oi, 0);
    const totalPeOI  = peRows.reduce((s, r) => s + r.oi, 0);
    const totalCeVol = ceRows.reduce((s, r) => s + r.volume, 0);
    const totalPeVol = peRows.reduce((s, r) => s + r.volume, 0);
    const pcr        = totalCeOI > 0 ? totalPeOI / totalCeOI : 0;

    const avgCeIV    = ceRows.filter(r => r.iv > 0).reduce((s, r, _, a) => s + r.iv / a.length, 0);
    const avgPeIV    = peRows.filter(r => r.iv > 0).reduce((s, r, _, a) => s + r.iv / a.length, 0);

    return {
      highestCeOI, highestPeOI, highestIV, highestVol, highestGamma, highestVolOI,
      totalCeOI, totalPeOI, totalCeVol, totalPeVol, pcr, avgCeIV, avgPeIV,
      totalContracts: allRows.length,
      itmContracts: allRows.filter(r => r.moneyness === "ITM").length,
      highIVContracts: allRows.filter(r => r.iv > 25).length,
      volumeSpikes: allRows.filter(r => r.volOiRatio > 0.5).length,
    };
  }, [allRows]);

  // ── API calls ──────────────────────────────────────────────────────────────

  const fetchExpiryList = useCallback(async () => {
    if (!dataAccount) return;
    setExpiryLoading(true);
    setExpiry(""); setChainData(null);
    try {
      const enc = await getEncryptedToken(dataAccount.id);
      const res = await fetch("/api/dhan/expiry-list", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encryptedToken: enc, clientId: dataAccount.dhanId, index }),
      });
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      const raw = json.data;
      const list: string[] = Array.isArray(raw) ? raw : raw && typeof raw === "object" ? Object.values(raw as Record<string, string>) : [];
      setExpiryList(list);
      if (list.length > 0) setExpiry(list[0]);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to fetch expiry list");
    } finally { setExpiryLoading(false); }
  }, [dataAccount, index]);

  const fetchChain = useCallback(async () => {
    if (!dataAccount || !expiry) return;
    setLoading(true); setError(null);
    try {
      const enc = await getEncryptedToken(dataAccount.id);
      const res = await fetch("/api/dhan/option-chain", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encryptedToken: enc, clientId: dataAccount.dhanId, index, expiryDate: expiry }),
      });
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      const cd = json.data as ChainData;
      const oc: ChainData["oc"] = {};
      for (const [k, v] of Object.entries(cd?.oc ?? {})) oc[String(parseFloat(k))] = v;
      setChainData({ last_price: cd?.last_price ?? 0, oc });
      setLastUpdated(new Date());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to fetch chain");
    } finally { setLoading(false); }
  }, [dataAccount, expiry, index]);

  useEffect(() => { if (dataAccount) fetchExpiryList(); }, [index, dataAccount?.id]);
  useEffect(() => { if (expiry) fetchChain(); }, [expiry]);
  useEffect(() => {
    if (!autoRefresh || !expiry) return;
    const id = setInterval(() => {
      const now = new Date();
      const d = now.getDay(), h = now.getHours(), m = now.getMinutes();
      if (d > 0 && d < 6 && (h * 60 + m) >= 555 && (h * 60 + m) <= 930) fetchChain();
    }, 30_000);
    return () => clearInterval(id);
  }, [autoRefresh, fetchChain, expiry]);

  // ── Sort toggle ────────────────────────────────────────────────────────────

  function toggleSort(col: SortCol) {
    if (sortCol === col) setSortAsc(!sortAsc);
    else { setSortCol(col); setSortAsc(false); }
  }

  const spotPrice = chainData?.last_price ?? 0;
  const hasData = allRows.length > 0;

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="p-6 space-y-5 min-h-full grid-pattern">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Radar className="h-5 w-5 text-primary" />
            Market Scanner
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Scan NSE & BSE options for OI buildup, IV surge, volume spikes & unusual activity
          </p>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && <span className="text-[11px] text-muted-foreground">Updated {lastUpdated.toLocaleTimeString("en-IN")}</span>}
          <button onClick={() => setAutoRefresh(!autoRefresh)}
            className={cn("rounded-lg px-3 py-1.5 text-xs font-medium border transition-all",
              autoRefresh ? "bg-primary/15 text-primary border-primary/30" : "bg-card text-muted-foreground border-border/50 hover:text-foreground")}>
            {autoRefresh ? "Auto: ON" : "Auto: OFF"}
          </button>
          <button onClick={fetchChain} disabled={loading || !expiry}
            className="flex items-center gap-2 rounded-xl border border-border/50 px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-all disabled:opacity-40">
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} /> Scan
          </button>
        </div>
      </div>

      {/* Controls Row */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Index */}
        <div className="flex rounded-xl border border-border/50 overflow-hidden">
          {(Object.keys(INDEX_META) as IndexKey[]).map(k => (
            <button key={k} onClick={() => setIndex(k)}
              className={cn("px-4 py-2 text-sm font-medium transition-all",
                index === k ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-accent/50")}>
              {INDEX_META[k].label}
            </button>
          ))}
        </div>

        {/* Expiry */}
        <div className="relative">
          <select value={expiry} onChange={e => setExpiry(e.target.value)} disabled={expiryLoading || expiryList.length === 0}
            className="appearance-none rounded-xl border border-border/50 bg-card pl-3 pr-8 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50 cursor-pointer disabled:opacity-40">
            {expiryList.length === 0 && <option>Select expiry...</option>}
            {expiryList.map(e => <option key={e} value={e}>{e}</option>)}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        </div>

        {/* CE/PE filter */}
        <div className="flex rounded-xl border border-border/50 overflow-hidden">
          {(["ALL", "CE", "PE"] as const).map(t => (
            <button key={t} onClick={() => setOptionFilter(t)}
              className={cn("px-3 py-2 text-xs font-medium transition-all",
                optionFilter === t ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-accent/50")}>
              {t}
            </button>
          ))}
        </div>

        {/* Account */}
        {accounts.length > 1 && (
          <div className="relative">
            <select value={dataAccountId} onChange={e => setDataAccountId(e.target.value)}
              className="appearance-none rounded-xl border border-border/50 bg-card pl-3 pr-8 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50 cursor-pointer">
              {accounts.map(a => <option key={a.id} value={a.id}>{a.name} ({a.dhanId})</option>)}
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          </div>
        )}

        {/* Spot + search */}
        {spotPrice > 0 && (
          <span className="text-sm font-mono font-bold text-foreground ml-auto">
            Spot: {spotPrice.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </span>
        )}
      </div>

      {/* Scan type tabs */}
      <div className="flex flex-wrap gap-2">
        {SCAN_TYPES.map(s => {
          const Icon = s.icon;
          const active = scanType === s.key;
          const count = s.key === "all" ? allRows.length :
            s.key === "oi_buildup"   ? allRows.filter(r => r.oi > 100_000).length :
            s.key === "iv_surge"     ? allRows.filter(r => r.iv > 20).length :
            s.key === "volume_spike" ? allRows.filter(r => r.volOiRatio > 0.3).length :
            s.key === "high_gamma"   ? allRows.filter(r => r.gamma > 0.002).length :
            s.key === "wide_spread"  ? allRows.filter(r => r.spreadPct > 2).length :
            s.key === "itm_cheap"    ? allRows.filter(r => r.moneyness === "ITM" && r.extrinsic < r.intrinsic * 0.15).length : 0;

          return (
            <button key={s.key} onClick={() => setScanType(s.key)}
              className={cn(
                "flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium border transition-all",
                active ? "bg-primary/15 text-primary border-primary/30" : "border-border/40 text-muted-foreground hover:text-foreground hover:border-border/70 bg-card",
              )}>
              <Icon className="h-3.5 w-3.5" />
              {s.label}
              {hasData && <span className={cn("rounded-full px-1.5 py-0.5 text-[9px] font-bold",
                active ? "bg-primary/20 text-primary" : "bg-white/10 text-muted-foreground")}>{count}</span>}
            </button>
          );
        })}
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] px-5 py-4">
          <AlertCircle className="h-5 w-5 text-rose-400 shrink-0" />
          <p className="text-sm text-rose-400">{error}</p>
        </div>
      )}

      {/* Loading */}
      {loading && !hasData && (
        <div className="flex justify-center py-20">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
            <p className="text-xs text-muted-foreground">Scanning {INDEX_META[index].label} options...</p>
          </div>
        </div>
      )}

      {hasData && insights && (
        <>
          {/* ── Insight Cards ──────────────────────────────────────────────── */}
          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
            {[
              { label: "Total Contracts", value: String(insights.totalContracts),   color: "text-foreground",    icon: Layers },
              { label: "PCR (OI)",        value: insights.pcr.toFixed(2),            color: insights.pcr > 1 ? "text-emerald-400" : "text-red-400", icon: Gauge },
              { label: "Max CE OI",       value: `${fmtNum(insights.highestCeOI?.oi ?? 0)} @ ${insights.highestCeOI?.strike}`, color: "text-emerald-400", icon: TrendingUp },
              { label: "Max PE OI",       value: `${fmtNum(insights.highestPeOI?.oi ?? 0)} @ ${insights.highestPeOI?.strike}`, color: "text-red-400", icon: TrendingDown },
              { label: "Highest IV",      value: `${insights.highestIV?.iv.toFixed(1)}% ${insights.highestIV?.strike} ${insights.highestIV?.type}`, color: "text-amber-400", icon: Flame },
              { label: "Vol Spikes",      value: String(insights.volumeSpikes),      color: "text-violet-400",   icon: Activity },
              { label: "High IV Opts",    value: String(insights.highIVContracts),    color: "text-amber-400",    icon: Flame },
              { label: "Avg CE/PE IV",    value: `${insights.avgCeIV.toFixed(1)}/${insights.avgPeIV.toFixed(1)}%`, color: "text-blue-400", icon: Target },
            ].map(s => (
              <div key={s.label} className="rounded-2xl border border-border/50 bg-card p-3">
                <div className="flex items-center gap-1.5 mb-1">
                  <s.icon className="h-3 w-3 text-muted-foreground/50" />
                  <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">{s.label}</span>
                </div>
                <p className={cn("text-sm font-extrabold font-mono truncate", s.color)}>{s.value}</p>
              </div>
            ))}
          </div>

          {/* ── Unusual Activity Alerts ─────────────────────────────────────── */}
          {(insights.volumeSpikes > 3 || insights.highIVContracts > 5) && (
            <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.04] px-5 py-4">
              <div className="flex items-center gap-2 mb-2">
                <Eye className="h-4 w-4 text-amber-400" />
                <span className="text-sm font-bold text-amber-400">Unusual Activity Detected</span>
              </div>
              <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                {insights.volumeSpikes > 3 && (
                  <span>{insights.volumeSpikes} contracts with volume/OI ratio &gt; 50% — potential big move incoming</span>
                )}
                {insights.highIVContracts > 5 && (
                  <span>{insights.highIVContracts} contracts with IV &gt; 25% — elevated volatility expectations</span>
                )}
                {insights.highestVolOI && insights.highestVolOI.volOiRatio > 1 && (
                  <span>Highest Vol/OI: {insights.highestVolOI.strike} {insights.highestVolOI.type} ({(insights.highestVolOI.volOiRatio * 100).toFixed(0)}%) — possible institutional activity</span>
                )}
              </div>
            </div>
          )}

          {/* ── Search ──────────────────────────────────────────────────────── */}
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Search strike, CE/PE, ITM/OTM..."
                className="w-full rounded-xl border border-border/50 bg-card pl-10 pr-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/25 transition-all" />
            </div>
            <span className="text-xs text-muted-foreground">
              {filteredRows.length} results
            </span>
          </div>

          {/* ── Results Table ───────────────────────────────────────────────── */}
          <div className="rounded-2xl border border-border/50 bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/40">
                    {([
                      { col: "strike"     as SortCol, label: "Strike" },
                      { col: null,                    label: "Type" },
                      { col: null,                    label: "Moneyness" },
                      { col: "ltp"        as SortCol, label: "LTP" },
                      { col: "oi"         as SortCol, label: "OI" },
                      { col: "volume"     as SortCol, label: "Volume" },
                      { col: "volOiRatio" as SortCol, label: "Vol/OI" },
                      { col: "iv"         as SortCol, label: "IV %" },
                      { col: "delta"      as SortCol, label: "Delta" },
                      { col: "gamma"      as SortCol, label: "Gamma" },
                      { col: "theta"      as SortCol, label: "Theta" },
                      { col: "spread"     as SortCol, label: "Spread" },
                      { col: null,                    label: "Signals" },
                    ] as { col: SortCol | null; label: string }[]).map(h => (
                      <th key={h.label}
                        className={cn(
                          "px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 whitespace-nowrap",
                          h.col && "cursor-pointer hover:text-foreground transition-colors select-none",
                        )}
                        onClick={() => h.col && toggleSort(h.col)}
                      >
                        <span className="inline-flex items-center gap-1">
                          {h.label}
                          {h.col && <ArrowUpDown className="h-2.5 w-2.5" />}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/20">
                  {filteredRows.slice(0, 200).map((r, i) => (
                    <tr key={`${r.strike}-${r.type}-${i}`} className="hover:bg-accent/30 transition-colors">
                      <td className="px-4 py-3 font-mono text-sm font-semibold text-foreground">{r.strike}</td>
                      <td className="px-4 py-3">
                        <span className={cn("rounded-md px-2 py-0.5 text-[10px] font-bold",
                          r.type === "CE" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400")}>{r.type}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn("text-[10px] font-bold uppercase",
                          r.moneyness === "ITM" ? "text-primary" : r.moneyness === "ATM" ? "text-amber-400" : "text-muted-foreground")}>{r.moneyness}</span>
                      </td>
                      <td className="px-4 py-3 font-mono text-sm">{r.ltp.toFixed(2)}</td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{fmtNum(r.oi)}</td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{fmtNum(r.volume)}</td>
                      <td className="px-4 py-3">
                        <span className={cn("font-mono text-xs", r.volOiRatio > 0.5 ? "text-violet-400 font-bold" : "text-muted-foreground")}>
                          {(r.volOiRatio * 100).toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn("font-mono text-xs", r.iv > 25 ? "text-amber-400 font-bold" : "text-muted-foreground")}>
                          {r.iv > 0 ? `${r.iv.toFixed(1)}%` : "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{r.delta ? r.delta.toFixed(2) : "—"}</td>
                      <td className="px-4 py-3">
                        <span className={cn("font-mono text-xs", r.gamma > 0.005 ? "text-cyan-400 font-bold" : "text-muted-foreground")}>
                          {r.gamma ? r.gamma.toFixed(4) : "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{r.theta ? r.theta.toFixed(2) : "—"}</td>
                      <td className="px-4 py-3">
                        <span className={cn("font-mono text-xs", r.spreadPct > 3 ? "text-rose-400" : "text-muted-foreground")}>
                          {r.spread.toFixed(2)} ({r.spreadPct.toFixed(1)}%)
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {r.tags.map(t => (
                            <span key={t} className={cn("rounded-full border px-2 py-0.5 text-[8px] font-bold uppercase whitespace-nowrap", tagColor(t))}>{t}</span>
                          ))}
                          {r.tags.length === 0 && <span className="text-[10px] text-muted-foreground/30">—</span>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredRows.length > 200 && (
              <div className="px-4 py-3 text-center text-xs text-muted-foreground border-t border-border/30">
                Showing 200 of {filteredRows.length} results. Narrow your filters to see more.
              </div>
            )}
          </div>
        </>
      )}

      {/* Empty state */}
      {!hasData && !loading && !accLoading && !error && (
        <div className="flex flex-col items-center justify-center py-20">
          <Radar className="h-12 w-12 text-muted-foreground/20 mb-4" />
          <p className="text-base text-muted-foreground mb-1">Select an index and expiry to scan</p>
          <p className="text-xs text-muted-foreground/60">The scanner will analyze all option contracts for the selected expiry</p>
        </div>
      )}
    </div>
  );
}
