"use client";

import { useState, useCallback, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Play, Loader2, Plus, X, AlertCircle, ChevronDown, ChevronUp,
  CheckCircle2, XCircle, Download, Save, LineChart, Settings2, Zap,
} from "lucide-react";
import { useAccounts } from "@/lib/hooks";
import { getEncryptedToken, addStrategy } from "@/lib/firestore";
import { cn } from "@/lib/utils";
import {
  computeIndicators, barsFromApiResponse, DEFAULT_IND_CONFIG,
  type OHLCBar, type IndicatorSeries, type IndicatorConfig,
} from "./indicators";
import {
  runSignalBacktest,
  SIGNAL_LABELS, OP_LABELS,
  type SignalSource, type RuleOp, type SignalRule,
  type SignalStrategyConfig, type SignalBacktestResult,
} from "./strategy-engine";
import { TradingChart, type OverlayLine, type HorizontalLine, type TradeMarker } from "@/components/charts/TradingChart";
import { fmtInr } from "../backtest/engine";

// ── Constants ──────────────────────────────────────────────────────────────────

type IndexKey = "NIFTY" | "BANKNIFTY" | "SENSEX";

const INDEX_META: Record<IndexKey, {
  securityId: string; segment: string; fnoSegment: string;
  lotSize: number; strikeStep: number;
}> = {
  NIFTY:     { securityId: "13", segment: "IDX_I", fnoSegment: "NSE_FNO", lotSize: 65,  strikeStep: 50  },
  BANKNIFTY: { securityId: "25", segment: "IDX_I", fnoSegment: "NSE_FNO", lotSize: 30,  strikeStep: 100 },
  SENSEX:    { securityId: "51", segment: "IDX_I", fnoSegment: "BSE_FNO", lotSize: 20,  strikeStep: 100 },
};

interface TF {
  v: string;   // value sent to API
  l: string;   // label
  intraday: boolean;
  maxDays: number;
  chartWindow: number;   // default visible candles
  periods: { key: string; label: string; days: number }[];
}

const TIMEFRAMES: TF[] = [
  {
    v: "1",  l: "1 min",  intraday: true,  maxDays: 5,  chartWindow: 120,
    periods: [
      { key:"1D", label:"1 Day",   days: 1  },
      { key:"3D", label:"3 Days",  days: 3  },
      { key:"5D", label:"5 Days",  days: 5  },
    ],
  },
  {
    v: "3",  l: "3 min",  intraday: true,  maxDays: 10, chartWindow: 120,
    periods: [
      { key:"1D", label:"1 Day",   days: 1  },
      { key:"5D", label:"5 Days",  days: 5  },
      { key:"10D",label:"10 Days", days: 10 },
    ],
  },
  {
    v: "5",  l: "5 min",  intraday: true,  maxDays: 30, chartWindow: 100,
    periods: [
      { key:"5D",  label:"5 Days",  days: 5  },
      { key:"15D", label:"15 Days", days: 15 },
      { key:"30D", label:"1 Month", days: 30 },
    ],
  },
  {
    v: "15", l: "15 min", intraday: true,  maxDays: 60, chartWindow: 100,
    periods: [
      { key:"15D", label:"15 Days", days: 15 },
      { key:"30D", label:"1 Month", days: 30 },
      { key:"60D", label:"2 Months",days: 60 },
    ],
  },
  {
    v: "25", l: "25 min", intraday: true,  maxDays: 90, chartWindow: 80,
    periods: [
      { key:"30D", label:"1 Month",  days: 30 },
      { key:"60D", label:"2 Months", days: 60 },
      { key:"90D", label:"3 Months", days: 90 },
    ],
  },
  {
    v: "60", l: "60 min", intraday: true,  maxDays: 180, chartWindow: 90,
    periods: [
      { key:"1M",  label:"1 Month",  days: 30  },
      { key:"3M",  label:"3 Months", days: 90  },
      { key:"6M",  label:"6 Months", days: 180 },
    ],
  },
  {
    v: "D",  l: "Daily",  intraday: false, maxDays: 365, chartWindow: 90,
    periods: [
      { key:"1M",  label:"1 Month",  days: 30  },
      { key:"3M",  label:"3 Months", days: 90  },
      { key:"6M",  label:"6 Months", days: 180 },
      { key:"1Y",  label:"1 Year",   days: 365 },
    ],
  },
];

const STRIKES  = ["ATM-3","ATM-2","ATM-1","ATM","ATM+1","ATM+2","ATM+3"] as const;
const ALL_SRCS: SignalSource[] = [
  "close","open","high","low",
  "ema9","ema20","ema50","ema200","vwap","supertrend",
  "pivot_pp","pivot_r1","pivot_r2","pivot_r3",
  "pivot_s1","pivot_s2","pivot_s3",
];
const ALL_OPS: RuleOp[] = ["crosses_above","crosses_below","above","below"];

// ── Helpers ────────────────────────────────────────────────────────────────────

function getRange(days: number) {
  const to   = new Date(); to.setDate(to.getDate() - 1);
  const from = new Date(to); from.setDate(from.getDate() - days);
  return { fromDate: from.toISOString().split("T")[0], toDate: to.toISOString().split("T")[0] };
}

const sel = "rounded-lg border border-border bg-secondary px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary";
const inp = "rounded-lg border border-border bg-secondary px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary";

function Label({ children }: { children: React.ReactNode }) {
  return <label className="text-[10px] uppercase tracking-wider text-muted-foreground block mb-1">{children}</label>;
}
function Stat({ label, value, color = "text-foreground" }: { label: string; value: string | number; color?: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/60 p-3">
      <p className="text-[9px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("text-base font-bold font-mono mt-0.5", color)}>{value}</p>
    </div>
  );
}

// ── Rule row ───────────────────────────────────────────────────────────────────

function RuleRow({ rule, onChange, onRemove }: {
  rule: SignalRule; onChange: (r: SignalRule) => void; onRemove: () => void;
}) {
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <select value={rule.left} onChange={e => onChange({ ...rule, left: e.target.value as SignalSource })}
        className={cn(sel, "flex-1 min-w-[88px]")}>
        {ALL_SRCS.map(s => <option key={s} value={s}>{SIGNAL_LABELS[s]}</option>)}
      </select>
      <select value={rule.op} onChange={e => onChange({ ...rule, op: e.target.value as RuleOp })}
        className={cn(sel, "min-w-[112px]")}>
        {ALL_OPS.map(o => <option key={o} value={o}>{OP_LABELS[o]}</option>)}
      </select>
      <select value={rule.right} onChange={e => onChange({ ...rule, right: e.target.value as SignalSource })}
        className={cn(sel, "flex-1 min-w-[88px]")}>
        {ALL_SRCS.map(s => <option key={s} value={s}>{SIGNAL_LABELS[s]}</option>)}
      </select>
      <button onClick={onRemove}
        className="rounded p-1 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────

export default function SignalBuilderPage() {
  const { accounts } = useAccounts();

  // ── Data state ──
  const [index,     setIndex]     = useState<IndexKey>("NIFTY");
  const [tfIdx,     setTfIdx]     = useState(6);     // default: Daily
  const [periodKey, setPeriodKey] = useState("3M");
  const [accountId, setAccountId] = useState("");
  const [bars,      setBars]      = useState<OHLCBar[]>([]);
  const [optBars,   setOptBars]   = useState<OHLCBar[]>([]);
  const [ind,       setInd]       = useState<IndicatorSeries | null>(null);
  const [indCfg,    setIndCfg]    = useState<IndicatorConfig>(DEFAULT_IND_CONFIG);
  const [loadErr,   setLoadErr]   = useState<string | null>(null);
  const [loading,   setLoading]   = useState(false);

  // ── Rules state ──
  const [entryRules,    setEntryRules]    = useState<SignalRule[]>([{ left: "close", op: "crosses_above", right: "supertrend" }]);
  const [entryLogic,    setEntryLogic]    = useState<"AND" | "OR">("AND");
  const [exitTarget,    setExitTarget]    = useState<SignalSource>("pivot_r1");
  const [exitSL,        setExitSL]        = useState<SignalSource>("pivot_s1");
  const [exitOnSTFlip,  setExitOnSTFlip]  = useState(true);
  const [squareOffTime, setSquareOffTime] = useState("15:10");
  const [direction,     setDirection]     = useState<"BUY" | "SELL">("BUY");
  const [optionType,    setOptionType]    = useState<"CE" | "PE">("CE");
  const [strikeLabel,   setStrikeLabel]   = useState("ATM");
  const [expiryType,    setExpiryType]    = useState<"WEEK" | "MONTH">("WEEK");
  const [lots,          setLots]          = useState(1);
  const [stratName,     setStratName]     = useState("");

  // ── Run state ──
  const [result,  setResult]  = useState<SignalBacktestResult | null>(null);
  const [running, setRunning] = useState(false);
  const [runErr,  setRunErr]  = useState<string | null>(null);
  const [saving,  setSaving]  = useState(false);
  const [saved,   setSaved]   = useState(false);

  // ── Panel toggles ──
  const [chartOpen, setChartOpen] = useState(true);
  const [rulesOpen, setRulesOpen] = useState(true);

  const tf      = TIMEFRAMES[tfIdx];
  const meta    = INDEX_META[index];
  const account = accounts.find(a => a.id === accountId) ?? accounts[0] ?? null;

  // Current period def
  const period  = useMemo(
    () => tf.periods.find(p => p.key === periodKey) ?? tf.periods.at(-1)!,
    [tf, periodKey],
  );

  // Sync period key when timeframe changes
  function switchTf(i: number) {
    setTfIdx(i);
    setPeriodKey(TIMEFRAMES[i].periods.at(-1)!.key);
    setBars([]); setInd(null); setResult(null);
  }

  // ── Load data ──
  const handleLoad = useCallback(async () => {
    if (!account) return;
    setLoading(true); setLoadErr(null); setBars([]); setInd(null); setResult(null);
    try {
      const enc = await getEncryptedToken(account.id);
      const { fromDate, toDate } = getRange(period.days);
      const isIntraday = tf.intraday;

      const [undRes, optRes] = await Promise.all([
        fetch("/api/dhan/historical", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            encryptedToken: enc, clientId: account.dhanId,
            securityId: meta.securityId, exchangeSegment: meta.segment,
            instrument: "INDEX", fromDate, toDate,
            ...(isIntraday ? { interval: tf.v } : {}),
          }),
        }).then(r => r.json()),

        fetch("/api/dhan/options-history", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            encryptedToken: enc, clientId: account.dhanId,
            exchangeSegment: meta.fnoSegment, securityId: meta.securityId,
            instrument: "OPTIDX", expiryFlag: expiryType, expiryCode: 1,
            strike: strikeLabel, drvOptionType: optionType === "CE" ? "CALL" : "PUT",
            interval: isIntraday ? tf.v : "D",
            fromDate, toDate,
          }),
        }).then(r => r.json()).catch(() => null),
      ]);

      if (undRes?.error) throw new Error(undRes.error);
      const loadedBars = barsFromApiResponse(undRes);
      if (!loadedBars.length) throw new Error("No data returned. Dhan may not support intraday INDEX data for this interval.");

      const cfg: IndicatorConfig = { ...indCfg, isIntraday };
      setIndCfg(cfg);
      const loadedInd = computeIndicators(loadedBars, cfg);
      setBars(loadedBars); setInd(loadedInd);

      if (optRes?.data?.timestamp?.length) setOptBars(barsFromApiResponse(optRes.data));
      else setOptBars([]);
    } catch (e: any) {
      setLoadErr(e.message ?? "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, [account, index, tf, period, expiryType, optionType, strikeLabel, indCfg]);

  // Toggle indicator (live recompute without re-fetch)
  function toggleInd<K extends keyof IndicatorConfig>(key: K, val: IndicatorConfig[K]) {
    const next = { ...indCfg, [key]: val };
    setIndCfg(next);
    if (bars.length) setInd(computeIndicators(bars, next));
  }

  // ── Run backtest ──
  const handleRun = useCallback(() => {
    if (!bars.length || !ind) { setRunErr("Load chart data first."); return; }
    if (!entryRules.length)   { setRunErr("Add at least one entry condition."); return; }
    setRunErr(null); setRunning(true);
    try {
      const cfg: SignalStrategyConfig = {
        entryRules, entryLogic, exitTarget, exitSL, exitOnSTFlip,
        isIntraday: tf.intraday, squareOffTime,
        direction, optionType, strikeLabel, expiryType, lots,
        lotSize: meta.lotSize, strikeStep: meta.strikeStep,
      };
      const res = runSignalBacktest(bars, ind, cfg, optBars.length ? optBars : undefined);
      if (!res.totalTrades) throw new Error("No trades generated. Adjust conditions or load more data.");
      setResult(res);
    } catch (e: any) {
      setRunErr(e.message ?? "Backtest failed");
    } finally {
      setRunning(false);
    }
  }, [bars, ind, optBars, entryRules, entryLogic, exitTarget, exitSL, exitOnSTFlip,
      tf, squareOffTime, direction, optionType, strikeLabel, expiryType, lots, meta]);

  // ── Save ──
  async function handleSave() {
    if (!stratName.trim()) { alert("Enter a strategy name first."); return; }
    setSaving(true);
    try {
      await addStrategy({
        name: stratName.trim(), direction, category: "CUSTOM",
        index, optionType, strike: strikeLabel,
        expiry: expiryType === "WEEK" ? "Weekly" : "Monthly",
        entryPremium: 0, targetPct: 30, slPct: 50,
        lotsPerAccount: lots, trailingSlPct: 0, reEntryAllowed: "NONE",
      });
      setSaved(true); setTimeout(() => setSaved(false), 3000);
    } finally { setSaving(false); }
  }

  // ── CSV export ──
  function exportCsv() {
    if (!result) return;
    const rows = [
      ["#","Entry Date","Entry Time","Exit Date","Exit Time","Strike","Spot Entry","Spot Exit","Opt Entry","Opt Exit","P&L ₹","P&L %","Holding","Exit","Cumul ₹"],
      ...result.trades.map(t => [
        t.idx, t.entryDate, t.entryTime, t.exitDate, t.exitTime,
        t.strikeLabel, t.entryUnderlying, t.exitUnderlying,
        t.optionEntryPrice || "—", t.optionExitPrice || "—",
        t.pnl, t.pnlPct, t.holdingBars + " bars", t.exitReason, t.cumulPnl,
      ]),
    ];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([rows.map(r => r.join(",")).join("\n")], { type: "text/csv" }));
    a.download = `signals_${index}_${tf.l.replace(" ","")}_${period.key}.csv`;
    a.click();
  }

  const [panelOpen, setPanelOpen] = useState(true);
  const [panelTab, setPanelTab]   = useState<"config" | "rules" | "results">("config");

  return (
    <div className="flex flex-col h-full overflow-hidden">

      {/* Header bar */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border/40 flex-shrink-0 bg-card/40">
        <div className="flex items-center gap-3">
          <LineChart className="h-4 w-4 text-primary" />
          <h1 className="text-sm font-bold">Signal Builder</h1>
          <span className="text-[10px] text-muted-foreground">{index} · {tf.l} · {period.label}</span>
          {bars.length > 0 && <span className="text-[9px] text-muted-foreground/50">({bars.length} bars)</span>}
        </div>
        <div className="flex items-center gap-2">
          {result && (
            <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5" onClick={exportCsv}>
              <Download className="h-3 w-3" /> CSV
            </Button>
          )}
          <button onClick={() => setPanelOpen(o => !o)}
            className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border transition-all",
              panelOpen ? "bg-primary/15 text-primary border-primary/30" : "border-border/50 text-muted-foreground hover:text-foreground")}>
            <Settings2 className="h-3.5 w-3.5" />
            {panelOpen ? "Hide Panel" : "Show Panel"}
          </button>
        </div>
      </div>

      <div className="flex flex-1 min-h-0 overflow-hidden">

        {/* ── CHART (fills all available space) ── */}
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
          {/* Chart area */}
          <div className="flex-1 min-h-0 p-2 overflow-hidden">
            {bars.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
                <LineChart className="h-12 w-12 text-muted-foreground/20 mb-3" />
                <p className="text-sm font-medium">Load chart data to begin</p>
                <p className="text-xs text-muted-foreground/60 mt-1">Open the panel and click Load</p>
              </div>
            ) : (
              (() => {
                const overlays: OverlayLine[] = [];
                const indicators = ind ?? { ema9:[],ema20:[],ema50:[],ema200:[],vwap:[],stValue:[],stDir:[],pivot:[],fib:[] };
                if (indCfg.ema9)  overlays.push({ key: "ema9",  label: "EMA 9",   color: "#f59e0b", values: indicators.ema9 });
                if (indCfg.ema20) overlays.push({ key: "ema20", label: "EMA 20",  color: "#60a5fa", values: indicators.ema20 });
                if (indCfg.ema50) overlays.push({ key: "ema50", label: "EMA 50",  color: "#a78bfa", values: indicators.ema50 });
                if (indCfg.ema200) overlays.push({ key: "ema200", label: "EMA 200", color: "#f472b6", values: indicators.ema200 });
                if (indCfg.vwap) overlays.push({ key: "vwap", label: "VWAP", color: "#fbbf24", values: indicators.vwap, dash: "4,2" });
                if (indCfg.superTrend) overlays.push({ key: "st", label: "SuperTrend", color: "#22c55e", values: indicators.stValue, width: 2 });

                const hLines: HorizontalLine[] = [];
                const pivotColors: Record<string, string> = { r3: "#ef4444", r2: "#ef4444", r1: "#ef4444", pp: "#ffffff", s1: "#22c55e", s2: "#22c55e", s3: "#22c55e" };
                const lastPivot = indicators.pivot.filter(p => p !== null).pop();
                if (lastPivot && indCfg.pivotType !== "NONE") {
                  for (const [k, v] of Object.entries(lastPivot)) {
                    hLines.push({ price: v, color: pivotColors[k] ?? "#888", label: k.toUpperCase(), dash: "3,3" });
                  }
                }

                const tradeMarkers: TradeMarker[] = [];
                if (result?.signalDates) {
                  for (const s of result.signalDates) {
                    const ts = new Date(s.date).getTime() / 1000;
                    if (s.type === "ENTRY") tradeMarkers.push({ time: ts, side: "BUY", price: s.price, label: "E" });
                    else tradeMarkers.push({ time: ts, side: "SELL", price: s.price, label: "X" });
                  }
                }

                return (
                  <TradingChart
                    candles={bars.map(b => ({ timestamp: b.timestamp, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume }))}
                    height={Math.max(400, typeof window !== "undefined" ? window.innerHeight - 180 : 600)}
                    overlays={overlays}
                    horizontalLines={hLines}
                    trades={tradeMarkers}
                  />
                );
              })()
            )}
          </div>

          {/* Result stats bar (bottom of chart) */}
          {result && (
            <div className="flex items-center gap-3 px-4 py-2 border-t border-border/30 bg-card/40 flex-shrink-0 overflow-x-auto">
              {[
                { label: "Trades", value: String(result.totalTrades), color: "text-foreground" },
                { label: "Win%", value: `${result.winRate.toFixed(0)}%`, color: result.winRate >= 50 ? "text-emerald-400" : "text-red-400" },
                { label: "P&L", value: fmtInr(result.netPnl), color: result.netPnl >= 0 ? "text-emerald-400" : "text-red-400" },
                { label: "PF", value: result.profitFactor === 999 ? "∞" : result.profitFactor.toFixed(2), color: result.profitFactor >= 1.5 ? "text-emerald-400" : "text-red-400" },
                { label: "W/L", value: `${result.wins}/${result.losses}`, color: "text-foreground" },
                { label: "Best", value: fmtInr(result.bestTrade), color: "text-emerald-400" },
                { label: "Worst", value: fmtInr(result.worstTrade), color: "text-red-400" },
                { label: "DD", value: fmtInr(result.maxDrawdown), color: "text-amber-400" },
              ].map(s => (
                <div key={s.label} className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[9px] text-muted-foreground/60 uppercase">{s.label}</span>
                  <span className={cn("text-xs font-bold font-mono", s.color)}>{s.value}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── RIGHT PANEL (collapsible sidebar) ── */}
        {panelOpen && (
          <div className="w-72 shrink-0 border-l border-border/40 bg-card/30 flex flex-col overflow-hidden">
            {/* Panel tabs */}
            <div className="flex border-b border-border/30 flex-shrink-0">
              {([
                { key: "config" as const, label: "Chart Config" },
                { key: "rules" as const, label: "Strategy Rules" },
                { key: "results" as const, label: "Trade Log" },
              ]).map(t => (
                <button key={t.key} onClick={() => setPanelTab(t.key)}
                  className={cn("flex-1 py-2.5 text-[10px] font-semibold uppercase tracking-wider transition-all border-b-2 -mb-px",
                    panelTab === t.key ? "border-primary text-primary" : "border-transparent text-muted-foreground/60 hover:text-muted-foreground")}>
                  {t.label}
                </button>
              ))}
            </div>

            {/* Panel content */}
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {panelTab === "config" && (
                <div className="space-y-3">

          {/* Account + Index */}
          <div className="grid grid-cols-2 gap-1.5">
            <div><Label>Account</Label>
              <select value={account?.id ?? ""} onChange={e => setAccountId(e.target.value)} className={cn(sel,"w-full")}>
                {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div><Label>Index</Label>
              <select value={index} onChange={e => setIndex(e.target.value as IndexKey)} className={cn(sel,"w-full")}>
                {(["NIFTY","BANKNIFTY","SENSEX"] as IndexKey[]).map(k => <option key={k} value={k}>{k}</option>)}
              </select>
            </div>
          </div>

          {/* Timeframe selector */}
          <div>
            <Label>Timeframe</Label>
            <div className="flex flex-wrap gap-1">
              {TIMEFRAMES.map((t, i) => (
                <button key={t.v} onClick={() => switchTf(i)}
                  className={cn("px-2 py-1 rounded text-[10px] font-semibold border transition-colors",
                    tfIdx === i
                      ? "bg-primary/20 text-primary border-primary/40"
                      : "border-border text-muted-foreground hover:text-foreground hover:border-primary/30"
                  )}>{t.l}</button>
              ))}
            </div>
          </div>

          {/* Period pills */}
          <div>
            <Label>Period</Label>
            <div className="flex flex-wrap gap-1">
              {tf.periods.map(p => (
                <button key={p.key} onClick={() => setPeriodKey(p.key)}
                  className={cn("px-2.5 py-1 rounded-full text-[10px] font-medium border transition-colors",
                    periodKey === p.key
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  )}>{p.label}</button>
              ))}
            </div>
          </div>

          {/* Indicators */}
          <div className="rounded-xl border border-border/60 bg-card/40 p-3 space-y-2">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground flex items-center gap-1">
              <Settings2 className="h-3 w-3" /> Indicators
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(["ema9","ema20","ema50","ema200","vwap","superTrend"] as const).map(k => (
                <button key={k} onClick={() => toggleInd(k, !indCfg[k])}
                  className={cn("px-2 py-0.5 rounded text-[10px] font-medium border transition-colors",
                    indCfg[k]
                      ? "bg-primary/20 text-primary border-primary/40"
                      : "border-border text-muted-foreground hover:text-foreground"
                  )}>
                  {k === "superTrend" ? "SuperTrend" : k.toUpperCase()}
                </button>
              ))}
            </div>
            <div><Label>Pivot Type</Label>
              <div className="flex gap-1">
                {(["NONE","STANDARD","FIBONACCI"] as const).map(pt => (
                  <button key={pt} onClick={() => toggleInd("pivotType", pt)}
                    className={cn("flex-1 py-1 rounded text-[9px] font-medium border transition-colors",
                      indCfg.pivotType === pt
                        ? "bg-primary/20 text-primary border-primary/40"
                        : "border-border text-muted-foreground hover:text-foreground"
                    )}>{pt === "FIBONACCI" ? "Fib" : pt === "STANDARD" ? "Std" : "Off"}</button>
                ))}
              </div>
            </div>
            {indCfg.superTrend && (
              <div className="grid grid-cols-2 gap-1.5">
                <div><Label>ST Period</Label>
                  <input type="number" value={indCfg.stPeriod} min={1} max={50}
                    onChange={e => toggleInd("stPeriod", +e.target.value)} className={cn(inp,"w-full")} />
                </div>
                <div><Label>ST Mult</Label>
                  <input type="number" value={indCfg.stMult} min={0.5} max={10} step={0.5}
                    onChange={e => toggleInd("stMult", +e.target.value)} className={cn(inp,"w-full")} />
                </div>
              </div>
            )}
          </div>

          {/* Option params */}
          <div className="rounded-xl border border-border/60 bg-card/40 p-3 space-y-2">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Option Setup</p>
            <div className="grid grid-cols-2 gap-1.5">
              <div><Label>Direction</Label>
                <div className="flex rounded-lg border border-border overflow-hidden">
                  {(["BUY","SELL"] as const).map(d => (
                    <button key={d} onClick={() => setDirection(d)}
                      className={cn("flex-1 py-1.5 text-[10px] font-semibold transition-colors",
                        direction === d
                          ? d === "BUY" ? "bg-emerald-600 text-white" : "bg-red-600 text-white"
                          : "text-muted-foreground hover:bg-accent"
                      )}>{d}</button>
                  ))}
                </div>
              </div>
              <div><Label>Type</Label>
                <div className="flex rounded-lg border border-border overflow-hidden">
                  {(["CE","PE"] as const).map(t => (
                    <button key={t} onClick={() => setOptionType(t)}
                      className={cn("flex-1 py-1.5 text-[10px] font-semibold transition-colors",
                        optionType === t
                          ? t === "CE" ? "bg-blue-600 text-white" : "bg-rose-600 text-white"
                          : "text-muted-foreground hover:bg-accent"
                      )}>{t}</button>
                  ))}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div><Label>Strike</Label>
                <select value={strikeLabel} onChange={e => setStrikeLabel(e.target.value)} className={cn(sel,"w-full")}>
                  {STRIKES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div><Label>Expiry</Label>
                <div className="flex rounded-lg border border-border overflow-hidden">
                  {(["WEEK","MONTH"] as const).map(e => (
                    <button key={e} onClick={() => setExpiryType(e)}
                      className={cn("flex-1 py-1 text-[10px] transition-colors",
                        expiryType === e ? "bg-primary/20 text-primary" : "text-muted-foreground hover:bg-accent"
                      )}>{e === "WEEK" ? "Wkly" : "Mnth"}</button>
                  ))}
                </div>
              </div>
            </div>
            <div><Label>Lots (lot sz: {meta.lotSize})</Label>
              <input type="number" value={lots} min={1} max={200}
                onChange={e => setLots(+e.target.value)} className={cn(inp,"w-full")} />
            </div>
          </div>

          {/* Load button */}
          <Button className="w-full gap-2" variant="outline" onClick={handleLoad}
            disabled={loading || !account}>
            {loading
              ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Loading…</>
              : <>Load {tf.l} Chart · {period.label}</>
            }
          </Button>

          {loadErr && (
            <p className="text-[10px] text-red-400 flex items-start gap-1">
              <AlertCircle className="h-3 w-3 mt-0.5 shrink-0" />{loadErr}
            </p>
          )}

          {/* Save */}
          {result && (
            <div className="pt-1 space-y-1.5 border-t border-border/50">
              <div><Label>Strategy Name</Label>
                <input type="text" value={stratName} onChange={e => setStratName(e.target.value)}
                  placeholder="e.g. VWAP + ST 15m" className={cn(inp,"w-full")} />
              </div>
              <Button className="w-full gap-2" onClick={handleSave}
                disabled={saving || !stratName.trim()}>
                {saved
                  ? <><CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />Saved!</>
                  : saving
                  ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Saving…</>
                  : <><Save className="h-3.5 w-3.5" />Save Strategy</>
                }
              </Button>
            </div>
          )}
                </div>
              )}

              {/* ── Rules Tab ── */}
              {panelTab === "rules" && (
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-[10px] uppercase tracking-wider text-emerald-400 font-medium">Entry</span>
                      <div className="flex rounded border border-border overflow-hidden">
                        {(["AND","OR"] as const).map(l => (
                          <button key={l} onClick={() => setEntryLogic(l)}
                            className={cn("px-2 py-0.5 text-[9px] font-semibold transition-colors",
                              entryLogic === l ? "bg-primary/20 text-primary" : "text-muted-foreground hover:bg-accent"
                            )}>{l}</button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      {entryRules.map((rule, i) => (
                        <RuleRow key={i} rule={rule}
                          onChange={r => setEntryRules(prev => prev.map((x, j) => j === i ? r : x))}
                          onRemove={() => setEntryRules(prev => prev.filter((_, j) => j !== i))} />
                      ))}
                    </div>
                    {entryRules.length < 4 && (
                      <button onClick={() => setEntryRules(prev => [...prev, { left: "close", op: "above", right: "ema20" }])}
                        className="mt-2 flex items-center gap-1 text-[10px] text-primary hover:underline">
                        <Plus className="h-3 w-3" />Add Condition
                      </button>
                    )}
                  </div>
                  <div className="pt-3 border-t border-border/40 space-y-2">
                    <span className="text-[10px] uppercase tracking-wider text-red-400 font-medium">Exit</span>
                    <div><Label>Take Profit</Label>
                      <select value={exitTarget} onChange={e => setExitTarget(e.target.value as SignalSource)} className={cn(sel,"w-full")}>
                        {ALL_SRCS.map(s => <option key={s} value={s}>{SIGNAL_LABELS[s]}</option>)}
                      </select>
                    </div>
                    <div><Label>Stop Loss</Label>
                      <select value={exitSL} onChange={e => setExitSL(e.target.value as SignalSource)} className={cn(sel,"w-full")}>
                        {ALL_SRCS.map(s => <option key={s} value={s}>{SIGNAL_LABELS[s]}</option>)}
                      </select>
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={exitOnSTFlip} onChange={e => setExitOnSTFlip(e.target.checked)} className="accent-primary rounded" />
                      <span className="text-[10px] text-muted-foreground">Exit on SuperTrend flip</span>
                    </label>
                  </div>
                  <div className="pt-3 border-t border-border/40">
                    <Button className="w-full gap-2" onClick={handleRun} disabled={running || !bars.length}>
                      {running ? <><Loader2 className="h-4 w-4 animate-spin" />Running…</> : <><Play className="h-4 w-4" />Run Backtest</>}
                    </Button>
                  </div>
                </div>
              )}

              {/* ── Trade Log Tab ── */}
              {panelTab === "results" && (
                result ? (
                  <div className="space-y-1">
                    {result.trades.map(t => (
                      <div key={t.idx} className={cn("rounded-lg border p-2 text-[10px]",
                        t.pnl > 0 ? "border-emerald-500/15 bg-emerald-500/[0.03]" : t.pnl < 0 ? "border-red-500/15 bg-red-500/[0.03]" : "border-border/30")}>
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="font-semibold text-foreground">#{t.idx} {t.strikeLabel}</span>
                          <span className={cn("font-mono font-bold", t.pnl >= 0 ? "text-emerald-400" : "text-red-400")}>
                            {t.pnl > 0 ? "+" : ""}₹{t.pnl.toLocaleString("en-IN")}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[9px] text-muted-foreground">
                          <span>{t.entryDate} → {t.exitDate}</span>
                          <span className={cn("rounded px-1 py-0.5 font-semibold text-[8px]",
                            t.exitReason === "TARGET" ? "bg-emerald-500/15 text-emerald-400" :
                            t.exitReason === "STOPLOSS" ? "bg-red-500/15 text-red-400" :
                            "bg-accent text-muted-foreground")}>{t.exitReason.replace("_"," ")}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center text-xs text-muted-foreground">Run a backtest to see results</div>
                )
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
