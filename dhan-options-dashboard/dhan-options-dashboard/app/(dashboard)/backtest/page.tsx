"use client";

import { useState, useMemo, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Play, Loader2, TrendingUp, TrendingDown, AlertCircle,
  CheckCircle2, XCircle, Clock, BarChart2, Download,
  Target, Shield, RefreshCw, Zap, FlaskConical,
} from "lucide-react";
import { useAccounts, useStrategies } from "@/lib/hooks";
import { getEncryptedToken } from "@/lib/firestore";
import { cn } from "@/lib/utils";
import {
  simulate, buildUnderlyingMap, fmtInr, fmtMins,
  type BacktestResult, type BacktestConfig, type Candle,
} from "./engine";
import { PnlCurveChart, TradePnlBars, MonthlyHeatmap, DrawdownChart } from "./charts";
import type { FirestoreStrategy } from "@/lib/types";

// ── Constants ─────────────────────────────────────────────────────────────────

type IndexKey = "NIFTY" | "BANKNIFTY" | "SENSEX";

const INDEX_META: Record<IndexKey, {
  label: string; securityId: string; segment: string; fnoSegment: string;
  lotSize: number; strikeStep: number;
}> = {
  NIFTY:     { label: "NIFTY 50",   securityId: "13", segment: "IDX_I", fnoSegment: "NSE_FNO", lotSize: 65,  strikeStep: 50  },
  BANKNIFTY: { label: "BANK NIFTY", securityId: "25", segment: "IDX_I", fnoSegment: "NSE_FNO", lotSize: 30,  strikeStep: 100 },
  SENSEX:    { label: "SENSEX",     securityId: "51", segment: "IDX_I", fnoSegment: "BSE_FNO", lotSize: 20,  strikeStep: 100 },
};

const PERIODS = [
  { key: "15D", label: "15 Days",  days: 15  },
  { key: "30D", label: "1 Month",  days: 30  },
  { key: "3M",  label: "3 Months", days: 90  },
  { key: "6M",  label: "6 Months", days: 180 },
  { key: "1Y",  label: "1 Year",   days: 365 },
] as const;
type PeriodKey = typeof PERIODS[number]["key"];

const INTERVALS = [
  { v: "1",  l: "1 min"  },
  { v: "3",  l: "3 min"  },
  { v: "5",  l: "5 min"  },
  { v: "15", l: "15 min" },
  { v: "25", l: "25 min" },
  { v: "60", l: "60 min" },
] as const;

const STRIKES = ["ATM-3","ATM-2","ATM-1","ATM","ATM+1","ATM+2","ATM+3"] as const;

const EXIT_REASONS_COLORS: Record<string, string> = {
  TARGET:      "bg-emerald-500/15 text-emerald-400",
  STOPLOSS:    "bg-red-500/15 text-red-400",
  TRAILING_SL: "bg-orange-500/15 text-orange-400",
  TIME_EXIT:   "bg-blue-500/15 text-blue-400",
  EXPIRY:      "bg-secondary text-muted-foreground",
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function getRange(days: number) {
  const to   = new Date(); to.setDate(to.getDate() - 1);
  const from = new Date(to); from.setDate(from.getDate() - days);
  const fmt  = (d: Date) => d.toISOString().split("T")[0];
  return { fromDate: fmt(from), toDate: fmt(to) };
}

// ── Stat card ─────────────────────────────────────────────────────────────────

function Stat({ label, value, sub, color = "text-foreground", small = false }: {
  label: string; value: string | number; sub?: string; color?: string; small?: boolean;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/60 p-3">
      <p className="text-[9px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("font-bold font-mono mt-0.5", small ? "text-base" : "text-lg", color)}>{value}</p>
      {sub && <p className="text-[9px] text-muted-foreground mt-0.5">{sub}</p>}
    </div>
  );
}

// ── Toggle group helper ───────────────────────────────────────────────────────

function ToggleGroup<T extends string>({
  options, value, onChange, colorFn,
}: {
  options: { v: T; l: string }[];
  value: T;
  onChange: (v: T) => void;
  colorFn?: (v: T, active: boolean) => string;
}) {
  return (
    <div className="flex rounded-lg border border-border overflow-hidden">
      {options.map(({ v, l }) => (
        <button key={v} onClick={() => onChange(v)}
          className={cn(
            "flex-1 py-2 text-[11px] font-medium transition-colors",
            colorFn ? colorFn(v, value === v) : value === v
              ? "bg-primary/20 text-primary"
              : "text-muted-foreground hover:bg-accent"
          )}
        >{l}</button>
      ))}
    </div>
  );
}

// ── Section label ─────────────────────────────────────────────────────────────

function Label({ children }: { children: React.ReactNode }) {
  return <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">{children}</label>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><Label>{label}</Label>{children}</div>;
}

const selectCls = "w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary";
const inputCls  = "w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary";

// ── Main page ─────────────────────────────────────────────────────────────────

export default function BacktestPage() {
  const { accounts } = useAccounts();
  const { strategies } = useStrategies();

  // ── Config state ──
  const [index,         setIndex]         = useState<IndexKey>("NIFTY");
  const [direction,     setDirection]     = useState<"BUY" | "SELL">("BUY");
  const [optionType,    setOptionType]    = useState<"CE" | "PE">("CE");
  const [strike,        setStrike]        = useState("ATM");
  const [expiryType,    setExpiryType]    = useState<"WEEK" | "MONTH">("WEEK");
  const [simMode,       setSimMode]       = useState<"INTRADAY" | "EXPIRY">("INTRADAY");
  const [interval,      setInterval]      = useState("15");
  const [entryTime,     setEntryTime]     = useState("09:20");
  const [exitTime,      setExitTime]      = useState("15:10");
  const [targetPct,     setTargetPct]     = useState(30);
  const [slPct,         setSlPct]         = useState(50);
  const [trailingSlPct, setTrailingSlPct] = useState(0);
  const [reEntry,       setReEntry]       = useState<"NONE" | "ONCE" | "TWICE">("NONE");
  const [lots,          setLots]          = useState(1);
  const [period,        setPeriod]        = useState<PeriodKey>("3M");
  const [accountId,     setAccountId]     = useState("");
  const [strategyId,    setStrategyId]    = useState("");
  const [activeTab,     setActiveTab]     = useState<"curve" | "bars" | "monthly" | "drawdown">("curve");

  // ── Run state ──
  const [running,  setRunning]  = useState(false);
  const [error,    setError]    = useState<string | null>(null);
  const [result,   setResult]   = useState<BacktestResult | null>(null);
  const [progress, setProgress] = useState("");

  const account = useMemo(
    () => accounts.find(a => a.id === accountId) ?? accounts[0] ?? null,
    [accounts, accountId],
  );

  // ── Load strategy preset ──
  function loadStrategy(sid: string) {
    setStrategyId(sid);
    if (!sid) return;
    const s = strategies.find(s => s.id === sid);
    if (!s) return;
    if (["NIFTY","BANKNIFTY","SENSEX"].includes(s.index)) setIndex(s.index as IndexKey);
    setDirection(s.direction ?? "BUY");
    setOptionType(s.optionType === "BOTH" ? "CE" : s.optionType);
    setStrike(s.strike ?? "ATM");
    setExpiryType(s.expiry === "Monthly" || s.expiry === "Next Monthly" ? "MONTH" : "WEEK");
    setTargetPct(s.targetPct);
    setSlPct(s.slPct);
    setLots(s.lotsPerAccount);
    setTrailingSlPct(s.trailingSlPct ?? 0);
    setReEntry(s.reEntryAllowed ?? "NONE");
  }

  // ── Run backtest ──
  const handleRun = useCallback(async () => {
    if (!account) return;
    setRunning(true); setError(null); setResult(null);

    try {
      const meta             = INDEX_META[index];
      const days             = PERIODS.find(p => p.key === period)!.days;
      const { fromDate, toDate } = getRange(days);
      const enc              = await getEncryptedToken(account.id);

      // Fetch underlying daily OHLC + option candles in parallel
      setProgress("Fetching market data…");
      const [undRes, optRes] = await Promise.all([
        fetch("/api/dhan/historical", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            encryptedToken: enc, clientId: account.dhanId,
            securityId: meta.securityId,
            exchangeSegment: meta.segment,
            instrument: "INDEX",
            fromDate, toDate,
          }),
        }).then(r => r.json()),

        fetch("/api/dhan/options-history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            encryptedToken: enc, clientId: account.dhanId,
            exchangeSegment: meta.fnoSegment,
            securityId: meta.securityId,
            instrument: "OPTIDX",
            expiryFlag: expiryType,
            expiryCode: 1,
            strike,
            drvOptionType: optionType === "CE" ? "CALL" : "PUT",
            interval,
            fromDate, toDate,
          }),
        }).then(r => r.json()),
      ]);

      if (undRes?.error)  throw new Error(`Underlying: ${undRes.error}`);
      if (optRes?.error)  throw new Error(`Options: ${optRes.error}`);

      const optData = optRes?.data as {
        open: number[]; high: number[]; low: number[]; close: number[]; timestamp: number[];
      };
      if (!optData?.timestamp?.length) {
        throw new Error("No option price data returned. Try a shorter period or different interval.");
      }

      setProgress("Running simulation…");

      // Build underlying map (date → open price)
      const underlyingMap = buildUnderlyingMap(
        undRes?.open && undRes?.timestamp ? undRes : { open: [], timestamp: [] }
      );

      // Build candles
      const candles: Candle[] = optData.timestamp.map((ts, i) => ({
        open:      optData.open[i]  ?? 0,
        high:      optData.high[i]  ?? 0,
        low:       optData.low[i]   ?? 0,
        close:     optData.close[i] ?? 0,
        timestamp: ts,
      })).filter(c => c.open > 0);

      if (!candles.length) throw new Error("All candles filtered out (zero open prices).");

      // Build config
      const cfg: BacktestConfig = {
        direction, optionType, strikeLabel: strike, expiryType, simMode,
        entryTime, exitTime,
        targetPct, slPct, trailingSlPct, reEntry, lots,
        lotSize:    meta.lotSize,
        strikeStep: meta.strikeStep,
      };

      const res = simulate(candles, underlyingMap, cfg);
      if (!res.totalTrades) throw new Error("No trades generated. Adjust target/SL or try a longer period.");
      setResult(res);
      setProgress("");
    } catch (e: any) {
      setError(e.message ?? "Backtest failed");
    } finally {
      setRunning(false);
    }
  }, [account, index, direction, optionType, strike, expiryType, simMode,
      interval, entryTime, exitTime, targetPct, slPct, trailingSlPct, reEntry, lots, period]);

  // ── CSV export ──
  function exportCsv() {
    if (!result) return;
    const rows = [
      ["#","Entry Date","Entry Time","Exit Date","Exit Time","Strike","Underlying ₹","Entry ₹","Exit ₹","P&L ₹","P&L %","Exit Reason","Holding","Cumul P&L ₹","Re-entry"],
      ...result.trades.map(t => [
        t.idx, t.entryDate, t.entryTime, t.exitDate, t.exitTime,
        t.strikeLabel, t.underlying, t.entryPrice, t.exitPrice,
        t.pnl, t.pnlPct, t.exitReason, fmtMins(t.holdingMins), t.cumulPnl, t.reEntryNum,
      ]),
    ];
    const csv = rows.map(r => r.join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `backtest_${index}_${strike}_${optionType}_${period}.csv`;
    a.click();
  }

  const meta = INDEX_META[index];

  // ── Render ──
  return (
    <div className="p-4 md:p-6 h-full flex flex-col gap-4">

      {/* Header */}
      <div className="flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-5 w-5 text-primary" />
          <div>
            <h1 className="text-lg font-semibold leading-none">Backtesting Engine</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Simulate strategies on real historical option data
            </p>
          </div>
        </div>
        {result && (
          <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5" onClick={exportCsv}>
            <Download className="h-3 w-3" /> Export CSV
          </Button>
        )}
      </div>

      <div className="flex gap-5 flex-1 min-h-0 overflow-hidden">

        {/* ── Config panel ── */}
        <div className="w-64 shrink-0 flex flex-col gap-3 overflow-y-auto pr-1 pb-4">

          {/* Load from strategy */}
          {strategies.length > 0 && (
            <Field label="Load Strategy">
              <select value={strategyId} onChange={e => loadStrategy(e.target.value)} className={selectCls}>
                <option value="">— Custom Config —</option>
                {strategies.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </Field>
          )}

          {/* Account */}
          <Field label="Account">
            <select value={account?.id ?? ""} onChange={e => setAccountId(e.target.value)} className={selectCls}>
              {accounts.map(a => (
                <option key={a.id} value={a.id}>{a.name} ({a.dhanId})</option>
              ))}
            </select>
          </Field>

          {/* Index */}
          <Field label="Index">
            <ToggleGroup
              options={[{v:"NIFTY" as IndexKey,l:"NIFTY"},{v:"BANKNIFTY" as IndexKey,l:"BNKN"},{v:"SENSEX" as IndexKey,l:"SENS"}]}
              value={index} onChange={setIndex}
            />
          </Field>

          {/* Simulation Mode */}
          <Field label="Simulation Mode">
            <ToggleGroup
              options={[{v:"INTRADAY" as const,l:"Intraday"},{v:"EXPIRY" as const,l:"Expiry Cycle"}]}
              value={simMode} onChange={setSimMode}
            />
          </Field>

          {/* Direction */}
          <Field label="Direction">
            <ToggleGroup
              options={[{v:"BUY" as const,l:"BUY"},{v:"SELL" as const,l:"SELL"}]}
              value={direction} onChange={setDirection}
              colorFn={(v, active) => active
                ? v === "BUY" ? "bg-emerald-600 text-white" : "bg-red-600 text-white"
                : "text-muted-foreground hover:bg-accent"
              }
            />
          </Field>

          {/* Option Type */}
          <Field label="Option Type">
            <ToggleGroup
              options={[{v:"CE" as const,l:"CE (Call)"},{v:"PE" as const,l:"PE (Put)"}]}
              value={optionType} onChange={setOptionType}
              colorFn={(v, active) => active
                ? v === "CE" ? "bg-blue-600 text-white" : "bg-rose-600 text-white"
                : "text-muted-foreground hover:bg-accent"
              }
            />
          </Field>

          {/* Strike & Expiry */}
          <div className="grid grid-cols-2 gap-2">
            <Field label="Strike">
              <select value={strike} onChange={e => setStrike(e.target.value)} className={selectCls}>
                {STRIKES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Expiry">
              <ToggleGroup
                options={[{v:"WEEK" as const,l:"Wkly"},{v:"MONTH" as const,l:"Mnth"}]}
                value={expiryType} onChange={setExpiryType}
              />
            </Field>
          </div>

          {/* Candle interval */}
          <Field label="Candle Interval">
            <div className="flex flex-wrap gap-1">
              {INTERVALS.map(({ v, l }) => (
                <button key={v} onClick={() => setInterval(v)}
                  className={cn("rounded px-2 py-1 text-[10px] font-medium border transition-colors",
                    interval === v
                      ? "bg-primary/20 text-primary border-primary/40"
                      : "border-border text-muted-foreground hover:text-foreground"
                  )}>{l}</button>
              ))}
            </div>
          </Field>

          {/* Intraday times */}
          {simMode === "INTRADAY" && (
            <div className="grid grid-cols-2 gap-2">
              <Field label="Entry Time">
                <input type="time" value={entryTime} onChange={e => setEntryTime(e.target.value)}
                  className={inputCls} />
              </Field>
              <Field label="Exit Time">
                <input type="time" value={exitTime} onChange={e => setExitTime(e.target.value)}
                  className={inputCls} />
              </Field>
            </div>
          )}

          {/* Target & SL */}
          <div className="grid grid-cols-2 gap-2">
            <Field label="Target %">
              <input type="number" value={targetPct} min={1} max={500} step={5}
                onChange={e => setTargetPct(+e.target.value)} className={inputCls} />
            </Field>
            <Field label="SL %">
              <input type="number" value={slPct} min={1} max={100} step={5}
                onChange={e => setSlPct(+e.target.value)} className={inputCls} />
            </Field>
          </div>

          {/* Trailing SL */}
          <Field label={`Trailing SL % ${trailingSlPct > 0 ? `(${trailingSlPct}%)` : "(off)"}`}>
            <input type="range" min={0} max={30} step={1} value={trailingSlPct}
              onChange={e => setTrailingSlPct(+e.target.value)}
              className="w-full accent-primary" />
            <div className="flex justify-between text-[9px] text-muted-foreground mt-0.5">
              <span>Off</span><span>15%</span><span>30%</span>
            </div>
          </Field>

          {/* Re-entry */}
          <Field label="Re-entry on SL">
            <ToggleGroup
              options={[{v:"NONE" as const,l:"None"},{v:"ONCE" as const,l:"1×"},{v:"TWICE" as const,l:"2×"}]}
              value={reEntry} onChange={setReEntry}
            />
          </Field>

          {/* Lots */}
          <Field label={`Lots  (lot size: ${meta.lotSize})`}>
            <input type="number" value={lots} min={1} max={200}
              onChange={e => setLots(+e.target.value)} className={inputCls} />
          </Field>

          {/* Period */}
          <div>
            <Label>Backtest Period</Label>
            <div className="flex flex-wrap gap-1.5">
              {PERIODS.map(p => (
                <button key={p.key} onClick={() => setPeriod(p.key)}
                  className={cn("rounded-full px-2.5 py-1 text-[10px] font-medium border transition-colors",
                    period === p.key
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  )}>{p.label}</button>
              ))}
            </div>
          </div>

          {/* Run button */}
          <Button className="w-full gap-2 mt-1" onClick={handleRun}
            disabled={running || !account}>
            {running
              ? <><Loader2 className="h-4 w-4 animate-spin" />{progress || "Running…"}</>
              : <><Play className="h-4 w-4" />Run Backtest</>
            }
          </Button>

          {!account && (
            <p className="text-[10px] text-amber-400 text-center">Add an account to run backtests</p>
          )}
        </div>

        {/* ── Results panel ── */}
        <div className="flex-1 min-w-0 overflow-y-auto space-y-4 pb-4">

          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
              <AlertCircle className="h-4 w-4 shrink-0" />{error}
            </div>
          )}

          {!result && !running && !error && (
            <div className="flex flex-col items-center justify-center h-72 text-center gap-3">
              <BarChart2 className="h-14 w-14 text-muted-foreground/20" />
              <p className="text-sm text-muted-foreground font-medium">
                Configure your strategy and click <strong>Run Backtest</strong>
              </p>
              <p className="text-[11px] text-muted-foreground/50">
                Real option OHLC data · Strike execution detail · Trailing SL · Re-entry simulation
              </p>
            </div>
          )}

          {running && (
            <div className="flex flex-col items-center justify-center h-72 gap-3">
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">{progress}</p>
            </div>
          )}

          {result && (
            <>
              {/* Strategy summary badge */}
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <Badge variant="outline" className="gap-1 font-mono">
                  {index} · {strike} {optionType}
                </Badge>
                <Badge variant={direction === "BUY" ? "profit" : "destructive"} className="gap-1">
                  {direction === "BUY" ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  {direction}
                </Badge>
                <Badge variant="outline" className="gap-1">
                  <Target className="h-3 w-3 text-emerald-400" /> {targetPct}%
                </Badge>
                <Badge variant="outline" className="gap-1">
                  <Shield className="h-3 w-3 text-red-400" /> {slPct}%
                </Badge>
                {trailingSlPct > 0 && (
                  <Badge variant="outline" className="gap-1">
                    <Zap className="h-3 w-3 text-orange-400" /> Trail {trailingSlPct}%
                  </Badge>
                )}
                {reEntry !== "NONE" && (
                  <Badge variant="outline" className="gap-1">
                    <RefreshCw className="h-3 w-3 text-blue-400" /> Re-entry {reEntry}
                  </Badge>
                )}
                <span className="text-muted-foreground ml-auto">
                  {simMode === "INTRADAY" ? `Intraday ${entryTime}–${exitTime}` : `Expiry cycle (${expiryType})`}
                  {" · "}{PERIODS.find(p => p.key === period)?.label}
                  {" · "}{INTERVALS.find(i => i.v === interval)?.l} candles
                </span>
              </div>

              {/* Stats grid — primary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <Stat label="Total Trades" value={result.totalTrades}
                  sub={`${result.wins}W · ${result.losses}L · ${result.neutral}E`} />
                <Stat label="Win Rate"
                  value={`${result.winRate.toFixed(1)}%`}
                  color={result.winRate >= 50 ? "text-emerald-400" : "text-red-400"} />
                <Stat label="Net P&L"
                  value={fmtInr(result.netPnl)}
                  color={result.netPnl >= 0 ? "text-emerald-400" : "text-red-400"} />
                <Stat label="Avg P&L / Trade"
                  value={fmtInr(result.avgPnl)}
                  color={result.avgPnl >= 0 ? "text-emerald-400" : "text-red-400"} />
              </div>

              {/* Stats grid — secondary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <Stat label="Best Trade"  value={fmtInr(result.bestTrade)}  color="text-emerald-400" small />
                <Stat label="Worst Trade" value={fmtInr(result.worstTrade)} color="text-red-400"     small />
                <Stat label="Max Drawdown"
                  value={fmtInr(result.maxDrawdown)}
                  sub={`${result.maxDrawdownPct.toFixed(1)}% of peak`}
                  color="text-amber-400" small />
                <Stat label="Profit Factor"
                  value={result.profitFactor === 999 ? "∞" : result.profitFactor.toFixed(2)}
                  color={result.profitFactor >= 1.5 ? "text-emerald-400" : result.profitFactor >= 1 ? "text-amber-400" : "text-red-400"}
                  small />
              </div>

              {/* Stats grid — advanced */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <Stat label="Sharpe Ratio"
                  value={result.sharpeRatio.toFixed(2)}
                  color={result.sharpeRatio >= 1 ? "text-emerald-400" : result.sharpeRatio >= 0 ? "text-amber-400" : "text-red-400"}
                  small />
                <Stat label="Win/Loss Ratio"
                  value={result.winLossRatio === 999 ? "∞" : result.winLossRatio.toFixed(2)}
                  sub={`Avg +${fmtInr(result.avgWin)} / -${fmtInr(result.avgLoss)}`}
                  color={result.winLossRatio >= 1.5 ? "text-emerald-400" : "text-muted-foreground"}
                  small />
                <Stat label="Max Consec."
                  value={`${result.maxConsecWins}W / ${result.maxConsecLosses}L`}
                  small />
                <Stat label="Recovery Factor"
                  value={result.recoveryFactor === 999 ? "∞" : result.recoveryFactor.toFixed(2)}
                  sub={`Avg holding: ${fmtMins(result.avgHoldingMins)}`}
                  color={result.recoveryFactor >= 2 ? "text-emerald-400" : "text-muted-foreground"}
                  small />
              </div>

              {/* Chart area */}
              <Card className="glass">
                <CardHeader className="py-2.5 px-4 border-b border-border/50">
                  <div className="flex items-center gap-1">
                    {(["curve","bars","monthly","drawdown"] as const).map(tab => (
                      <button key={tab} onClick={() => setActiveTab(tab)}
                        className={cn("px-3 py-1 rounded text-[10px] font-medium uppercase tracking-wider transition-colors",
                          activeTab === tab
                            ? "bg-primary/20 text-primary"
                            : "text-muted-foreground hover:text-foreground"
                        )}>
                        {tab === "curve" ? "P&L Curve" : tab === "bars" ? "Trade Bars" : tab === "monthly" ? "Monthly" : "Drawdown"}
                      </button>
                    ))}
                  </div>
                </CardHeader>
                <CardContent className="p-4">
                  {activeTab === "curve"   && <PnlCurveChart  trades={result.trades} />}
                  {activeTab === "bars"    && <TradePnlBars   trades={result.trades} />}
                  {activeTab === "monthly" && <MonthlyHeatmap data={result.monthlyReturns} />}
                  {activeTab === "drawdown"&& <DrawdownChart  trades={result.trades} />}
                </CardContent>
              </Card>

              {/* Chart legend for bars */}
              {activeTab === "bars" && (
                <div className="flex gap-3 text-[10px] text-muted-foreground px-1">
                  {[
                    ["bg-emerald-500", "Target hit"],
                    ["bg-red-500",    "Stop loss"],
                    ["bg-orange-500", "Trailing SL"],
                    ["bg-blue-500",   "Time exit"],
                    ["bg-gray-500",   "Expiry"],
                  ].map(([bg, label]) => (
                    <span key={label} className="flex items-center gap-1">
                      <span className={cn("h-2 w-2 rounded-sm", bg, "opacity-80")} />{label}
                    </span>
                  ))}
                </div>
              )}

              {/* Trade log table */}
              <Card className="glass">
                <CardHeader className="py-2.5 px-4 border-b border-border/50">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      Trade Log — {result.totalTrades} executions
                    </CardTitle>
                    <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3 text-emerald-400" />{result.wins} wins
                      </span>
                      <span className="flex items-center gap-1">
                        <XCircle className="h-3 w-3 text-red-400" />{result.losses} losses
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3 text-muted-foreground" />{result.neutral} neutral
                      </span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border/30">
                          {["#","Entry","Exit","Strike","Underlying ₹","Entry ₹","Exit ₹","P&L ₹","P&L %","Duration","Reason","Cumul ₹"].map(h => (
                            <th key={h} className="px-2.5 py-2 text-left font-medium text-muted-foreground whitespace-nowrap">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {result.trades.map(t => (
                          <tr key={t.idx} className={cn(
                            "border-b border-border/20 hover:bg-accent/30 transition-colors",
                            t.pnl > 0 ? "bg-emerald-500/[0.02]" : t.pnl < 0 ? "bg-red-500/[0.02]" : "",
                          )}>
                            <td className="px-2.5 py-2 text-muted-foreground">
                              {t.idx}
                              {t.reEntryNum > 0 && (
                                <span className="ml-1 text-[9px] text-blue-400">↺{t.reEntryNum}</span>
                              )}
                            </td>
                            <td className="px-2.5 py-2 font-mono whitespace-nowrap">
                              <span className="block">{t.entryDate}</span>
                              <span className="text-[10px] text-muted-foreground">{t.entryTime}</span>
                            </td>
                            <td className="px-2.5 py-2 font-mono whitespace-nowrap">
                              <span className="block">{t.exitDate}</span>
                              <span className="text-[10px] text-muted-foreground">{t.exitTime}</span>
                            </td>
                            <td className="px-2.5 py-2 font-mono font-semibold">
                              <span className={cn("text-[11px]",
                                t.strikeLabel.endsWith("CE") ? "text-blue-400" : "text-rose-400"
                              )}>{t.strikeLabel}</span>
                            </td>
                            <td className="px-2.5 py-2 font-mono text-muted-foreground">
                              {t.underlying > 0 ? t.underlying.toLocaleString("en-IN") : "—"}
                            </td>
                            <td className="px-2.5 py-2 font-mono">₹{t.entryPrice}</td>
                            <td className="px-2.5 py-2 font-mono">₹{t.exitPrice}</td>
                            <td className={cn("px-2.5 py-2 font-mono font-semibold",
                              t.pnl > 0 ? "text-emerald-400" : t.pnl < 0 ? "text-red-400" : "text-muted-foreground"
                            )}>
                              {t.pnl > 0 ? "+" : ""}₹{t.pnl.toLocaleString("en-IN")}
                            </td>
                            <td className={cn("px-2.5 py-2 font-mono text-[11px]",
                              t.pnlPct > 0 ? "text-emerald-400" : t.pnlPct < 0 ? "text-red-400" : "text-muted-foreground"
                            )}>
                              {t.pnlPct > 0 ? "+" : ""}{t.pnlPct.toFixed(1)}%
                            </td>
                            <td className="px-2.5 py-2 text-muted-foreground text-[10px]">{fmtMins(t.holdingMins)}</td>
                            <td className="px-2.5 py-2">
                              <span className={cn("rounded px-1.5 py-0.5 text-[9px] font-medium whitespace-nowrap",
                                EXIT_REASONS_COLORS[t.exitReason] ?? "bg-secondary text-muted-foreground"
                              )}>{t.exitReason.replace("_", " ")}</span>
                            </td>
                            <td className={cn("px-2.5 py-2 font-mono text-[11px]",
                              t.cumulPnl >= 0 ? "text-emerald-400" : "text-red-400"
                            )}>
                              {t.cumulPnl > 0 ? "+" : ""}₹{t.cumulPnl.toLocaleString("en-IN")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
