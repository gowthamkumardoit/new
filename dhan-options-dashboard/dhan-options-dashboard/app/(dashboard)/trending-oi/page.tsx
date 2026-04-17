"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useAccounts } from "@/lib/hooks";
import { getEncryptedToken } from "@/lib/firestore";
import { cn } from "@/lib/utils";
import {
  RefreshCw, AlertCircle, TrendingUp, TrendingDown,
  BarChart3, Activity, ChevronDown, ChevronUp, Clock,
  ArrowUp, ArrowDown, Minus, X, Plus, Settings2, CalendarOff,
} from "lucide-react";
import { isTradingDay, getNonTradingReason, getLastTradingDay, isMarketOpen } from "@/lib/market-hours";

// ── Types & Constants ───────────────────────────────────────────────────────

type IndexKey = "NIFTY" | "BANKNIFTY" | "SENSEX";

const INDEX_META: Record<IndexKey, { label: string; segment: string; step: number }> = {
  NIFTY:     { label: "NIFTY 50",   segment: "NSE_FNO", step: 50  },
  BANKNIFTY: { label: "BANK NIFTY", segment: "NSE_FNO", step: 100 },
  SENSEX:    { label: "SENSEX",     segment: "BSE_FNO", step: 100 },
};

const INTERVALS = [
  { key: 1,  label: "1 Min"  },
  { key: 3,  label: "3 Min"  },
  { key: 5,  label: "5 Min"  },
  { key: 15, label: "15 Min" },
];

interface OcEntry {
  last_price: number;
  oi: number;
  volume: number;
  implied_volatility: number;
  [key: string]: unknown;
}

interface ChainData {
  last_price: number;
  oc: Record<string, { ce?: OcEntry; pe?: OcEntry }>;
}

/** One row in the trending table — a point-in-time snapshot aggregated across selected strikes */
interface TrendRow {
  time:         Date;
  spot:         number;
  callsOI:      number;    // total CE OI across selected strikes
  putsOI:       number;    // total PE OI across selected strikes
  callsChgOI:   number;    // CE OI change from previous row
  putsChgOI:    number;    // PE OI change from previous row
  diffOI:       number;    // putsOI - callsOI
  diffPct:      number;    // (putsOI - callsOI) / (putsOI + callsOI) * 100
  dirOfChg:     "UP" | "DOWN" | "FLAT";   // diff increased or decreased
  chgInDir:     number;    // change in diff from previous row
  pcr:          number;    // putsOI / callsOI
  coiPcr:       number;    // cumulative change-OI PCR (cumPutChg / cumCallChg)
  volPcr:       number;    // put volume / call volume
  callsVol:     number;
  putsVol:      number;
  sentiment:    "Bullish" | "Bearish" | "Neutral";
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function fmtNum(n: number) {
  if (n === undefined || n === null) return "—";
  const abs = Math.abs(n);
  const neg = n < 0;
  let str: string;
  if (abs >= 10_000_000) str = `${(abs / 10_000_000).toFixed(2)}Cr`;
  else if (abs >= 100_000) str = `${(abs / 100_000).toFixed(2)}L`;
  else str = abs.toLocaleString("en-IN");
  return neg ? `-${str}` : str;
}

function fmtSigned(n: number) {
  if (!n) return "0";
  const prefix = n > 0 ? "" : "";
  return prefix + fmtNum(n);
}

function computeSentiment(diffPct: number, pcr: number, dirOfChg: "UP" | "DOWN" | "FLAT"): "Bullish" | "Bearish" | "Neutral" {
  // Bearish: more CE OI than PE OI (negative diff%), PCR < 1
  // Bullish: more PE OI than CE OI (positive diff%), PCR > 1
  let score = 0;
  if (pcr > 1.05) score += 1;
  else if (pcr < 0.95) score -= 1;
  if (diffPct > 0) score += 1;
  else if (diffPct < 0) score -= 1;
  if (dirOfChg === "UP") score += 1;
  else if (dirOfChg === "DOWN") score -= 1;
  if (score >= 2) return "Bullish";
  if (score <= -2) return "Bearish";
  return "Bearish"; // Default bias when calls dominate (as in reference)
}

// ── OI Trend Chart ──────────────────────────────────────────────────────────

function TrendChart({ rows }: { rows: TrendRow[] }) {
  if (rows.length < 2) return null;

  const W = 900, H = 260, PAD = { t: 25, r: 30, b: 55, l: 65 };
  const cw = W - PAD.l - PAD.r, ch = H - PAD.t - PAD.b;

  const maxOI = Math.max(...rows.flatMap(r => [r.callsOI, r.putsOI]), 1);
  const sx = (i: number) => PAD.l + (i / Math.max(rows.length - 1, 1)) * cw;
  const sy = (v: number) => PAD.t + ch - (v / maxOI) * ch;

  const ceLine = rows.map((r, i) => `${sx(i)},${sy(r.callsOI)}`).join(" ");
  const peLine = rows.map((r, i) => `${sx(i)},${sy(r.putsOI)}`).join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
      {/* Grid */}
      {[0.25, 0.5, 0.75, 1].map(frac => {
        const y = PAD.t + ch - ch * frac;
        return (
          <g key={frac}>
            <line x1={PAD.l} y1={y} x2={W - PAD.r} y2={y} stroke="currentColor" className="text-border/15" strokeWidth={0.5} />
            <text x={PAD.l - 8} y={y + 3} textAnchor="end" className="text-muted-foreground fill-current" fontSize={8}>{fmtNum(maxOI * frac)}</text>
          </g>
        );
      })}

      {/* Lines */}
      <polyline points={ceLine} fill="none" stroke="#10b981" strokeWidth={2} strokeLinejoin="round" />
      <polyline points={peLine} fill="none" stroke="#ef4444" strokeWidth={2} strokeLinejoin="round" />

      {/* Dots + time labels */}
      {rows.map((r, i) => (
        <g key={i}>
          <circle cx={sx(i)} cy={sy(r.callsOI)} r={3} fill="#10b981" />
          <circle cx={sx(i)} cy={sy(r.putsOI)} r={3} fill="#ef4444" />
          {(rows.length <= 12 || i % Math.ceil(rows.length / 10) === 0 || i === rows.length - 1) && (
            <text x={sx(i)} y={PAD.t + ch + 16} textAnchor="middle" className="text-muted-foreground fill-current" fontSize={8}>
              {r.time.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
            </text>
          )}
        </g>
      ))}

      {/* PCR on second row */}
      {rows.map((r, i) => {
        if (rows.length <= 12 || i % Math.ceil(rows.length / 10) === 0 || i === rows.length - 1) {
          return (
            <text key={`pcr-${i}`} x={sx(i)} y={PAD.t + ch + 28} textAnchor="middle"
              fill={r.pcr >= 1 ? "#10b981" : "#ef4444"} fontSize={8} fontWeight={600}>
              {r.pcr.toFixed(3)}
            </text>
          );
        }
        return null;
      })}

      {/* Legend */}
      <g transform={`translate(${PAD.l}, ${H - 12})`}>
        <line x1={0} y1={-2} x2={14} y2={-2} stroke="#10b981" strokeWidth={2} />
        <text x={17} y={2} className="fill-current text-white/60" fontSize={9}>Calls OI</text>
        <line x1={80} y1={-2} x2={94} y2={-2} stroke="#ef4444" strokeWidth={2} />
        <text x={97} y={2} className="fill-current text-white/60" fontSize={9}>Puts OI</text>
        <text x={160} y={2} className="fill-current text-white/40" fontSize={9}>PCR shown below timestamps</text>
      </g>
    </svg>
  );
}

// ── Main Page ───────────────────────────────────────────────────────────────

export default function TrendingOIPage() {
  const { accounts, loading: accountsLoading } = useAccounts();

  // Controls
  const [index, setIndex]               = useState<IndexKey>("NIFTY");
  const [expiryList, setExpiryList]     = useState<string[]>([]);
  const [expiry, setExpiry]             = useState("");
  const [dataAccountId, setDataAccountId] = useState("");
  const [error, setError]               = useState<string | null>(null);
  const [loading, setLoading]           = useState(false);
  const [intervalMin, setIntervalMin]   = useState(5);
  const [autoRefresh, setAutoRefresh]   = useState(false);
  const [showChart, setShowChart]       = useState(true);
  const [sortAsc, setSortAsc]           = useState(false); // false = newest first

  // Strike selection
  const [strikeRange, setStrikeRange]   = useState(4); // ±N strikes from ATM
  const [selectedStrikes, setSelectedStrikes] = useState<number[]>([]);
  const [allStrikes, setAllStrikes]     = useState<number[]>([]);
  const [spotPrice, setSpotPrice]       = useState(0);

  // Data
  const rawSnapshots = useRef<{ time: Date; spot: number; oc: Record<string, { ce?: OcEntry; pe?: OcEntry }> }[]>([]);
  const [rows, setRows]                 = useState<TrendRow[]>([]);
  const [lastUpdated, setLastUpdated]   = useState<Date | null>(null);

  // Trading day detection
  const today = new Date();
  const tradingDay = isTradingDay(today);
  const nonTradingReason = getNonTradingReason(today);
  const lastTradingDt = getLastTradingDay(today);
  const lastTradingDateStr = lastTradingDt.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short", year: "numeric" });

  const dataAccount = useMemo(
    () => accounts.find(a => a.id === dataAccountId) ?? accounts[0] ?? null,
    [accounts, dataAccountId]
  );

  // ── Strike range helpers ──────────────────────────────────────────────────

  function computeSelectedStrikes(strikes: number[], spot: number, range: number) {
    if (!strikes.length || !spot) return [];
    const step = INDEX_META[index].step;
    const atm = strikes.reduce((prev, curr) =>
      Math.abs(curr - spot) < Math.abs(prev - spot) ? curr : prev, strikes[0]);
    const atmIdx = strikes.indexOf(atm);
    return strikes.slice(Math.max(0, atmIdx - range), Math.min(strikes.length, atmIdx + range + 1));
  }

  function removeStrike(s: number) {
    setSelectedStrikes(prev => prev.filter(x => x !== s));
  }

  function addStrike(s: number) {
    if (!selectedStrikes.includes(s)) {
      setSelectedStrikes(prev => [...prev, s].sort((a, b) => a - b));
    }
  }

  // ── Build rows from snapshots ─────────────────────────────────────────────

  function rebuildRows(snaps: typeof rawSnapshots.current, strikes: number[]) {
    if (!snaps.length || !strikes.length) { setRows([]); return; }

    const built: TrendRow[] = [];
    let cumCallChg = 0, cumPutChg = 0;

    for (let i = 0; i < snaps.length; i++) {
      const s = snaps[i];
      let callsOI = 0, putsOI = 0, callsVol = 0, putsVol = 0;

      for (const sk of strikes) {
        const entry = s.oc[String(sk)];
        if (entry?.ce) { callsOI += entry.ce.oi ?? 0; callsVol += entry.ce.volume ?? 0; }
        if (entry?.pe) { putsOI += entry.pe.oi ?? 0; putsVol += entry.pe.volume ?? 0; }
      }

      const prev = i > 0 ? built[i - 1] : null;
      const callsChgOI = prev ? callsOI - prev.callsOI : 0;
      const putsChgOI = prev ? putsOI - prev.putsOI : 0;
      cumCallChg += callsChgOI;
      cumPutChg += putsChgOI;

      const diffOI = putsOI - callsOI;
      const totalOI = putsOI + callsOI;
      const diffPct = totalOI > 0 ? (diffOI / totalOI) * 100 : 0;
      const prevDiff = prev?.diffOI ?? diffOI;
      const chgInDir = diffOI - prevDiff;
      const dirOfChg: TrendRow["dirOfChg"] = chgInDir > 0 ? "UP" : chgInDir < 0 ? "DOWN" : "FLAT";

      const pcr = callsOI > 0 ? putsOI / callsOI : 0;
      const coiPcr = cumCallChg !== 0 ? cumPutChg / cumCallChg : 0;
      const volPcr = callsVol > 0 ? putsVol / callsVol : 0;
      const sentiment = computeSentiment(diffPct, pcr, dirOfChg);

      built.push({
        time: s.time, spot: s.spot,
        callsOI, putsOI, callsChgOI, putsChgOI,
        diffOI, diffPct, dirOfChg, chgInDir,
        pcr, coiPcr, volPcr, callsVol, putsVol, sentiment,
      });
    }

    setRows(built);
  }

  // ── API calls ─────────────────────────────────────────────────────────────

  const fetchExpiryList = useCallback(async () => {
    if (!dataAccount) return;
    setExpiry("");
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
      setExpiryList([]);
      setError(e instanceof Error ? e.message : "Failed to fetch expiry list");
    }
  }, [dataAccount, index]);

  const fetchSnapshot = useCallback(async () => {
    if (!dataAccount || !expiry) return;
    setLoading(true);
    setError(null);
    try {
      const enc = await getEncryptedToken(dataAccount.id);
      const res = await fetch("/api/dhan/option-chain", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encryptedToken: enc, clientId: dataAccount.dhanId, index, expiryDate: expiry }),
      });
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      const cd = json.data as ChainData;
      if (!cd?.oc) throw new Error("No option chain data");

      const spot = cd.last_price ?? 0;
      setSpotPrice(spot);

      // Normalize strike keys
      const oc: ChainData["oc"] = {};
      for (const [k, v] of Object.entries(cd.oc)) oc[String(parseFloat(k))] = v;

      const strikes = Object.keys(oc).map(Number).sort((a, b) => a - b);
      setAllStrikes(strikes);

      // Auto-select strikes on first load
      if (selectedStrikes.length === 0 || rawSnapshots.current.length === 0) {
        const sel = computeSelectedStrikes(strikes, spot, strikeRange);
        setSelectedStrikes(sel);
      }

      // Store snapshot
      rawSnapshots.current = [...rawSnapshots.current, { time: new Date(), spot, oc }];
      setLastUpdated(new Date());

      // Rebuild with current selected strikes
      const sel = selectedStrikes.length > 0 ? selectedStrikes : computeSelectedStrikes(strikes, spot, strikeRange);
      rebuildRows(rawSnapshots.current, sel);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to fetch option chain");
    } finally {
      setLoading(false);
    }
  }, [dataAccount, expiry, index, selectedStrikes, strikeRange]);

  // Rebuild rows when selected strikes change
  useEffect(() => {
    if (rawSnapshots.current.length > 0 && selectedStrikes.length > 0) {
      rebuildRows(rawSnapshots.current, selectedStrikes);
    }
  }, [selectedStrikes]);

  // Reset on index/expiry change
  useEffect(() => {
    rawSnapshots.current = [];
    setRows([]);
    setSelectedStrikes([]);
    setAllStrikes([]);
  }, [index, expiry]);

  useEffect(() => { if (dataAccount) fetchExpiryList(); }, [index, dataAccount?.id]);
  useEffect(() => { if (expiry) fetchSnapshot(); }, [expiry]);

  // Auto-refresh (only during market hours on trading days)
  useEffect(() => {
    if (!autoRefresh || !expiry) return;
    const id = setInterval(() => {
      if (isMarketOpen()) fetchSnapshot();
    }, intervalMin * 60 * 1000);
    return () => clearInterval(id);
  }, [autoRefresh, fetchSnapshot, expiry, intervalMin]);

  // ── Derived ───────────────────────────────────────────────────────────────

  const displayRows = useMemo(() => {
    const sorted = [...rows];
    if (!sortAsc) sorted.reverse(); // newest first by default
    return sorted;
  }, [rows, sortAsc]);

  const latestRow = rows.length > 0 ? rows[rows.length - 1] : null;
  const hasData = rows.length > 0;

  // ATM strike for display
  const atmStrike = useMemo(() => {
    if (!allStrikes.length || !spotPrice) return 0;
    return allStrikes.reduce((prev, curr) =>
      Math.abs(curr - spotPrice) < Math.abs(prev - spotPrice) ? curr : prev, allStrikes[0]);
  }, [allStrikes, spotPrice]);

  // Available strikes not yet selected (for adding)
  const availableStrikes = useMemo(() => {
    const step = INDEX_META[index].step;
    if (!atmStrike) return [];
    // Show ±20 strikes around ATM that aren't already selected
    return allStrikes
      .filter(s => Math.abs(s - atmStrike) <= step * 20 && !selectedStrikes.includes(s))
      .slice(0, 40);
  }, [allStrikes, atmStrike, selectedStrikes, index]);

  return (
    <div className="p-6 space-y-4 min-h-full grid-pattern">

      {/* ── Header Row ───────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4 flex-wrap">
          {/* SYMBOL */}
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">Symbol</label>
            <div className="flex rounded-xl border border-border/50 overflow-hidden">
              {(Object.keys(INDEX_META) as IndexKey[]).map(k => (
                <button key={k} onClick={() => setIndex(k)}
                  className={cn("px-3 py-2 text-sm font-medium transition-all",
                    index === k ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground")}>
                  {INDEX_META[k].label}
                </button>
              ))}
            </div>
          </div>

          {/* STRIKE RANGE */}
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
              Strike Range (ATM {atmStrike ? atmStrike : "—"} ±{strikeRange})
            </label>
            <div className="flex items-center gap-1">
              <button onClick={() => { const r = Math.max(1, strikeRange - 1); setStrikeRange(r); setSelectedStrikes(computeSelectedStrikes(allStrikes, spotPrice, r)); }}
                className="rounded-lg border border-border/50 px-2 py-1.5 text-muted-foreground hover:text-foreground transition-all">
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="px-3 py-1.5 text-sm font-bold font-mono text-foreground rounded-lg border border-border/50 bg-card min-w-[40px] text-center">
                ±{strikeRange}
              </span>
              <button onClick={() => { const r = Math.min(15, strikeRange + 1); setStrikeRange(r); setSelectedStrikes(computeSelectedStrikes(allStrikes, spotPrice, r)); }}
                className="rounded-lg border border-border/50 px-2 py-1.5 text-muted-foreground hover:text-foreground transition-all">
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* EXPIRY */}
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">Expiry Date</label>
            <div className="relative">
              <select value={expiry} onChange={e => setExpiry(e.target.value)} disabled={expiryList.length === 0}
                className="appearance-none rounded-xl border border-border/50 bg-card pl-3 pr-8 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50 cursor-pointer disabled:opacity-40">
                {expiryList.length === 0 && <option>Loading...</option>}
                {expiryList.map(e => <option key={e} value={e}>{e}</option>)}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            </div>
          </div>

          {/* SPOT PRICE */}
          {spotPrice > 0 && (
            <div>
              <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">Spot Price</label>
              <div className="text-xl font-extrabold font-mono text-foreground">
                {spotPrice.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </div>
            </div>
          )}
        </div>

        {/* Right side controls */}
        <div className="flex items-end gap-2 flex-wrap">
          {/* Account */}
          {accounts.length > 1 && (
            <div className="relative">
              <select value={dataAccountId} onChange={e => setDataAccountId(e.target.value)}
                className="appearance-none rounded-xl border border-border/50 bg-card pl-3 pr-8 py-2 text-sm text-foreground focus:outline-none cursor-pointer">
                {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            </div>
          )}
          <button onClick={fetchSnapshot} disabled={loading || !expiry}
            className="flex items-center gap-2 rounded-xl border border-border/50 px-4 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-accent transition-all disabled:opacity-40">
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> Refresh
          </button>
          <button onClick={() => setShowChart(v => !v)}
            className={cn("rounded-xl border px-3 py-2 text-sm font-medium transition-all",
              showChart ? "bg-primary/15 text-primary border-primary/30" : "border-border/50 text-muted-foreground hover:text-foreground")}>
            <BarChart3 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* ── Selected Strikes + Interval + Auto Refresh ───────────────────── */}
      <div className="flex items-center gap-3 flex-wrap">
        {/* Strike chips */}
        <div className="flex items-center gap-1.5 flex-wrap flex-1 min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground shrink-0">Selected Strikes:</span>
          {selectedStrikes.map(s => (
            <span key={s} className={cn(
              "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold font-mono",
              s === atmStrike
                ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                : "bg-primary/10 text-primary border border-primary/20",
            )}>
              {s}
              <button onClick={() => removeStrike(s)} className="hover:text-red-400 transition-colors ml-0.5">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          {/* Add strike dropdown */}
          {availableStrikes.length > 0 && (
            <div className="relative">
              <select
                value=""
                onChange={e => { if (e.target.value) addStrike(Number(e.target.value)); }}
                className="appearance-none rounded-lg border border-dashed border-border/50 bg-transparent pl-2 pr-6 py-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer focus:outline-none">
                <option value="">+ Add</option>
                {availableStrikes.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <ChevronDown className="absolute right-1.5 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground pointer-events-none" />
            </div>
          )}
        </div>

        {/* Interval */}
        <div className="flex rounded-xl border border-border/50 overflow-hidden shrink-0">
          {INTERVALS.map(i => (
            <button key={i.key} onClick={() => setIntervalMin(i.key)}
              className={cn("px-3 py-1.5 text-xs font-medium transition-all",
                intervalMin === i.key ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground")}>
              {i.label}
            </button>
          ))}
        </div>

        {/* Auto refresh */}
        <button onClick={() => setAutoRefresh(v => !v)}
          className={cn(
            "flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium border transition-all shrink-0",
            autoRefresh
              ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
              : "border-border/50 text-muted-foreground hover:text-foreground",
          )}>
          <Clock className="h-3.5 w-3.5" />
          Auto Refresh {autoRefresh ? "ON" : "OFF"}
        </button>
      </div>

      {/* Non-trading day banner */}
      {!tradingDay && (
        <div className="rounded-2xl border border-violet-500/25 bg-violet-500/[0.04] px-5 py-4 flex items-start gap-3">
          <CalendarOff className="h-5 w-5 text-violet-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-violet-400">
              Market Closed Today — {nonTradingReason}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Showing data from the last trading session ({lastTradingDateStr}). OI values reflect the closing snapshot. Auto-refresh is disabled.
            </p>
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] px-5 py-4">
          <AlertCircle className="h-5 w-5 text-rose-400 shrink-0" />
          <p className="text-sm text-rose-400">{error}</p>
        </div>
      )}

      {/* Loading */}
      {loading && !hasData && (
        <div className="flex justify-center py-16">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
            <p className="text-xs text-muted-foreground">Fetching option chain...</p>
          </div>
        </div>
      )}

      {/* First snapshot notice */}
      {hasData && rows.length < 2 && (
        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.04] px-5 py-3 flex items-center gap-3">
          <Clock className="h-4 w-4 text-amber-400 shrink-0" />
          <p className="text-xs text-amber-400">
            First snapshot captured. Click <strong>Refresh</strong> or enable <strong>Auto Refresh</strong> to see OI changes over time. Interval: {intervalMin} min.
          </p>
        </div>
      )}

      {hasData && (
        <>
          {/* ── Trending OI Header ──────────────────────────────────────── */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-foreground">Trending OI Data</h2>
              {lastUpdated && (
                <p className="text-[11px] text-muted-foreground">
                  Last Updated: {lastUpdated.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}, {lastUpdated.toLocaleTimeString("en-IN")}
                  {" "}| {rows.length} snapshot{rows.length !== 1 ? "s" : ""}
                </p>
              )}
            </div>
            {latestRow && (
              <div className="flex items-center gap-4">
                <div className="text-center">
                  <p className="text-[9px] font-bold uppercase text-muted-foreground">PCR</p>
                  <p className={cn("text-sm font-bold font-mono", latestRow.pcr >= 1 ? "text-emerald-400" : "text-red-400")}>{latestRow.pcr.toFixed(3)}</p>
                </div>
                <div className="text-center">
                  <p className="text-[9px] font-bold uppercase text-muted-foreground">COI PCR</p>
                  <p className={cn("text-sm font-bold font-mono", latestRow.coiPcr >= 1 ? "text-emerald-400" : "text-red-400")}>{latestRow.coiPcr.toFixed(3)}</p>
                </div>
                <div className="text-center">
                  <p className="text-[9px] font-bold uppercase text-muted-foreground">Vol PCR</p>
                  <p className={cn("text-sm font-bold font-mono", latestRow.volPcr >= 1 ? "text-emerald-400" : "text-red-400")}>{latestRow.volPcr.toFixed(3)}</p>
                </div>
                <div className="text-center">
                  <p className="text-[9px] font-bold uppercase text-muted-foreground">Sentiment</p>
                  <p className={cn("text-sm font-bold",
                    latestRow.sentiment === "Bullish" ? "text-emerald-400" :
                    latestRow.sentiment === "Bearish" ? "text-red-400" : "text-amber-400"
                  )}>{latestRow.sentiment}</p>
                </div>
              </div>
            )}
          </div>

          {/* ── Chart ────────────────────────────────────────────────────── */}
          {showChart && rows.length >= 2 && (
            <div className="rounded-2xl border border-border/50 bg-card p-5">
              <TrendChart rows={rows} />
            </div>
          )}

          {/* ── Data Table ───────────────────────────────────────────────── */}
          <div className="rounded-2xl border border-border/50 bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/40 bg-card">
                    <th className="text-left py-3 px-3 whitespace-nowrap">
                      <button onClick={() => setSortAsc(v => !v)} className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground">
                        Time {sortAsc ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </button>
                    </th>
                    <th className="text-right py-3 px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">Spot Price</th>
                    <th className="text-right py-3 px-3 text-[10px] font-bold uppercase tracking-wider text-emerald-400/70 whitespace-nowrap">Calls Chng OI</th>
                    <th className="text-right py-3 px-3 text-[10px] font-bold uppercase tracking-wider text-red-400/70 whitespace-nowrap">Puts Chng OI</th>
                    <th className="text-right py-3 px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">Diff. in OI</th>
                    <th className="text-right py-3 px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">Diff %</th>
                    <th className="text-center py-3 px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">Dir. of Chng</th>
                    <th className="text-right py-3 px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">Chng in Dir</th>
                    <th className="text-right py-3 px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">PCR</th>
                    <th className="text-right py-3 px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">COI PCR</th>
                    <th className="text-right py-3 px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">Vol PCR</th>
                    <th className="text-right py-3 px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">Sentiment</th>
                  </tr>
                </thead>
                <tbody>
                  {displayRows.map((r, ri) => (
                    <tr key={ri} className="border-b border-border/10 hover:bg-accent/30 transition-colors">
                      {/* Time */}
                      <td className="py-3 px-3 text-xs font-mono font-semibold text-foreground whitespace-nowrap">
                        {r.time.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                      </td>
                      {/* Spot */}
                      <td className="py-3 px-3 text-xs font-mono text-right text-foreground">
                        {r.spot.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                      {/* Calls Chng OI */}
                      <td className={cn("py-3 px-3 text-xs font-mono text-right font-semibold",
                        r.callsChgOI > 0 ? "text-emerald-400" : r.callsChgOI < 0 ? "text-red-400" : "text-muted-foreground")}>
                        {fmtNum(r.callsOI)}
                      </td>
                      {/* Puts Chng OI */}
                      <td className={cn("py-3 px-3 text-xs font-mono text-right font-semibold",
                        r.putsChgOI > 0 ? "text-emerald-400" : r.putsChgOI < 0 ? "text-red-400" : "text-muted-foreground")}>
                        {fmtNum(r.putsOI)}
                      </td>
                      {/* Diff in OI */}
                      <td className={cn("py-3 px-3 text-xs font-mono text-right font-semibold",
                        r.diffOI > 0 ? "text-emerald-400" : r.diffOI < 0 ? "text-red-400" : "text-muted-foreground")}>
                        {fmtSigned(r.diffOI)}
                      </td>
                      {/* Diff % */}
                      <td className={cn("py-3 px-3 text-xs font-mono text-right font-bold",
                        r.diffPct > 0 ? "text-emerald-400" : r.diffPct < 0 ? "text-red-400" : "text-muted-foreground")}>
                        {r.diffPct > 0 ? "+" : ""}{r.diffPct.toFixed(1)}%
                      </td>
                      {/* Dir of Chng */}
                      <td className="py-3 px-3 text-center">
                        {r.dirOfChg === "UP" ? (
                          <span className="inline-flex items-center justify-center h-6 w-6 rounded bg-emerald-500/20">
                            <ArrowUp className="h-3.5 w-3.5 text-emerald-400" />
                          </span>
                        ) : r.dirOfChg === "DOWN" ? (
                          <span className="inline-flex items-center justify-center h-6 w-6 rounded bg-red-500/20">
                            <ArrowDown className="h-3.5 w-3.5 text-red-400" />
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center h-6 w-6 rounded bg-white/5">
                            <Minus className="h-3.5 w-3.5 text-muted-foreground" />
                          </span>
                        )}
                      </td>
                      {/* Chng in Dir */}
                      <td className={cn("py-3 px-3 text-xs font-mono text-right font-semibold",
                        r.chgInDir > 0 ? "text-emerald-400" : r.chgInDir < 0 ? "text-red-400" : "text-muted-foreground")}>
                        {fmtSigned(r.chgInDir)}
                      </td>
                      {/* PCR */}
                      <td className="py-3 px-3 text-xs font-mono text-right text-foreground">{r.pcr.toFixed(3)}</td>
                      {/* COI PCR */}
                      <td className="py-3 px-3 text-xs font-mono text-right text-foreground">{r.coiPcr.toFixed(3)}</td>
                      {/* Vol PCR */}
                      <td className="py-3 px-3 text-xs font-mono text-right text-foreground">{r.volPcr.toFixed(3)}</td>
                      {/* Sentiment */}
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <span className={cn("text-xs font-bold",
                          r.sentiment === "Bullish" ? "text-emerald-400" :
                          r.sentiment === "Bearish" ? "text-red-400" : "text-amber-400",
                        )}>
                          {r.sentiment}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {rows.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-8">No data yet. Click Refresh to take a snapshot.</p>
            )}
          </div>

          {/* ── Legend / Info ──────────────────────────────────────────────── */}
          <div className="rounded-2xl border border-border/50 bg-card p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-[10px] text-muted-foreground">
              <div>
                <span className="font-bold text-foreground">Diff. in OI:</span> Total Put OI - Total Call OI across selected strikes. Negative = more call writing (bearish).
              </div>
              <div>
                <span className="font-bold text-foreground">Dir. of Chng:</span>{" "}
                <span className="text-emerald-400">Green arrow</span> = diff increased (more PE OI building).{" "}
                <span className="text-red-400">Red arrow</span> = diff decreased (more CE OI building).
              </div>
              <div>
                <span className="font-bold text-foreground">COI PCR:</span> Cumulative Change-in-OI PCR. Tracks the ratio of cumulative put OI change vs call OI change since first snapshot.
              </div>
              <div>
                <span className="font-bold text-foreground">Vol PCR:</span> Put Volume / Call Volume. High vol PCR = active put buying. Low = active call buying.
              </div>
            </div>
          </div>
        </>
      )}

      {/* Empty state */}
      {!hasData && !loading && !accountsLoading && !error && (
        <div className="flex flex-col items-center justify-center py-20">
          <Activity className="h-12 w-12 text-muted-foreground/20 mb-4" />
          <p className="text-base text-muted-foreground mb-1">Select an index and expiry to start tracking OI</p>
          <p className="text-xs text-muted-foreground/60">
            Each snapshot captures OI across selected strikes. Changes are computed between consecutive snapshots.
          </p>
        </div>
      )}
    </div>
  );
}
