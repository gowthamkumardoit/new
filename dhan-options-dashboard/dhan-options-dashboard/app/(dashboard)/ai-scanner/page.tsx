"use client";

import { useState, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { useAccounts } from "@/lib/hooks";
import { getEncryptedToken } from "@/lib/firestore";
import { PATTERNS } from "@/lib/ai-scanner/patterns";
import { buildContext, runAllPatterns, type PatternResult, type ExecutionConfig } from "@/lib/ai-scanner/backtest-engine";
import { cn } from "@/lib/utils";
import {
  Brain, RefreshCw, TrendingUp, TrendingDown, Target, Award,
  BarChart3, Zap, ChevronDown, AlertCircle, Flame, Shield,
  Activity, Eye, Clock, CheckCircle2, Trophy, Filter,
  IndianRupee, Settings2,
} from "lucide-react";
import { getLotSize } from "@/lib/ai-scanner/historical-config";

// ── Constants ────────────────────────────────────────────────────────────────

const INDICES = [
  { key: "NIFTY",     label: "NIFTY 50",   secId: "13", exchange: "NSE_FNO" },
  { key: "BANKNIFTY", label: "BANK NIFTY", secId: "25", exchange: "NSE_FNO" },
];

const INTERVALS = [
  { key: "1",  label: "1m" },
  { key: "3",  label: "3m" },
  { key: "5",  label: "5m" },
  { key: "15", label: "15m" },
  { key: "25", label: "25m" },
  { key: "60", label: "1h" },
];

const PERIODS = [
  { key: "1m",  label: "1 Month",  days: 30 },
  { key: "3m",  label: "3 Months", days: 90 },
  { key: "6m",  label: "6 Months", days: 180 },
  { key: "1y",  label: "1 Year",   days: 365 },
];

const CATEGORY_ICONS: Record<string, typeof Flame> = {
  trend: TrendingUp, momentum: Zap, volatility: Activity,
  volume: BarChart3, price_action: Target, iv: Flame,
  oi: Shield, combined: Brain,
};

// ── Main Page ────────────────────────────────────────────────────────────────

export default function AIScannerPage() {
  const { user }       = useAuth();
  const { accounts }   = useAccounts();
  const [index, setIndex]         = useState("NIFTY");
  const [interval, setInterval]   = useState("15");
  const [period, setPeriod]       = useState("3m");
  const [results, setResults]     = useState<PatternResult[]>([]);
  const [loading, setLoading]     = useState(false);
  const [progress, setProgress]   = useState("");
  const [error, setError]         = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filterCat, setFilterCat] = useState<string>("all");
  const [filterDir, setFilterDir] = useState<string>("all");
  const [showSettings, setShowSettings] = useState(false);

  // Capital & risk settings
  const [capital, setCapital]         = useState(500000);
  const [lotsPerTrade, setLotsPerTrade] = useState(1);
  const [maxRiskPct, setMaxRiskPct]   = useState(2);
  const [maxLossPerTrade, setMaxLossPerTrade] = useState(10000); // independent amount
  const [showAllTrades, setShowAllTrades] = useState<string | null>(null);

  // Dynamic pattern parameters
  const [dynTargetPct, setDynTargetPct]   = useState(0);
  const [dynStopLossPct, setDynStopLossPct] = useState(0);
  const [dynMaxBars, setDynMaxBars]       = useState(0);
  const [dynMinRR, setDynMinRR]           = useState(0);
  const [dynExitEOD, setDynExitEOD]       = useState(false);

  // Advanced execution settings
  const [maxReEntries, setMaxReEntries]     = useState(0);   // 0 = unlimited re-entries per day
  const [dailyWinLimit, setDailyWinLimit]   = useState(0);   // 0 = no limit. Stop after N wins per day
  const [dailyLossLimit, setDailyLossLimit] = useState(0);   // 0 = no limit. Stop after N losses per day
  const [dailyProfitStop, setDailyProfitStop] = useState(0); // 0 = off. Stop trading after +₹X daily profit
  const [dailyLossStop, setDailyLossStop]   = useState(0);   // 0 = off. Stop trading after -₹X daily loss
  const [trailingTarget, setTrailingTarget] = useState(false); // trail target instead of fixed

  const idxConfig = INDICES.find(i => i.key === index)!;
  const periodConfig = PERIODS.find(p => p.key === period)!;

  // ── Run scanner ────────────────────────────────────────────────────────────

  const runScanner = useCallback(async () => {
    if (!user || !accounts.length) return;
    setLoading(true);
    setError(null);
    setResults([]);

    try {
      const acct = accounts[0];
      const encToken = await getEncryptedToken(acct.id);

      const toDate = new Date();
      const fromDate = new Date(toDate);
      fromDate.setDate(fromDate.getDate() - periodConfig.days);
      const fromStr = fromDate.toISOString().slice(0, 10);
      const toStr   = toDate.toISOString().slice(0, 10);

      // Fetch CE data
      setProgress("Fetching ATM CE data...");
      const ceRes = await fetch("/api/dhan/rolling-option", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          encryptedToken: encToken, clientId: acct.dhanId,
          securityId: idxConfig.secId, exchangeSegment: idxConfig.exchange,
          instrument: "OPTIDX", expiryCode: 1, expiryFlag: "WEEK", strike: "ATM",
          drvOptionType: "CALL", interval: Number(interval),
          requiredData: ["open", "high", "low", "close", "volume", "iv", "oi", "spot"],
          fromDate: fromStr, toDate: toStr,
        }),
      });
      const ceData = await ceRes.json();
      if (ceData.error) throw new Error(ceData.error);

      // Fetch PE data
      setProgress("Fetching ATM PE data...");
      const peRes = await fetch("/api/dhan/rolling-option", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          encryptedToken: encToken, clientId: acct.dhanId,
          securityId: idxConfig.secId, exchangeSegment: idxConfig.exchange,
          instrument: "OPTIDX", expiryCode: 1, expiryFlag: "WEEK", strike: "ATM",
          drvOptionType: "PUT", interval: Number(interval),
          requiredData: ["open", "high", "low", "close", "volume", "iv", "oi", "spot"],
          fromDate: fromStr, toDate: toStr,
        }),
      });
      const peData = await peRes.json();
      if (peData.error) throw new Error(peData.error);

      const ce = ceData.data ?? {};
      const pe = peData.data ?? {};

      if (!ce.close?.length || !pe.close?.length) {
        throw new Error("No option data returned. Try a shorter period or different index.");
      }

      // Build spot data from CE's spot field (same for both)
      setProgress(`Computing indicators on ${ce.close.length} bars...`);
      const spotData = {
        open:      ce.spot ?? ce.close, // spot may not have OHLC, use close as proxy
        high:      ce.spot ?? ce.close,
        low:       ce.spot ?? ce.close,
        close:     ce.spot ?? ce.close,
        volume:    ce.volume ?? [],
        timestamp: ce.timestamp ?? [],
      };

      // Build contexts
      const ceCtx = buildContext(spotData, {
        open: ce.open, high: ce.high, low: ce.low, close: ce.close,
        volume: ce.volume, iv: ce.iv, oi: ce.oi, strike: ce.strike,
      });

      const peCtx = buildContext(spotData, {
        open: pe.open, high: pe.high, low: pe.low, close: pe.close,
        volume: pe.volume, iv: pe.iv, oi: pe.oi, strike: pe.strike,
      });

      // Apply dynamic parameter overrides to patterns
      const adjustedPatterns = PATTERNS.map(p => ({
        ...p,
        targetPct:   dynTargetPct > 0 ? dynTargetPct : p.targetPct,
        stopLossPct: dynStopLossPct > 0 ? dynStopLossPct : p.stopLossPct,
        maxBars:     dynMaxBars > 0 ? dynMaxBars : p.maxBars,
      }));

      // Filter by min R:R ratio if set
      const filteredPatterns = dynMinRR > 0
        ? adjustedPatterns.filter(p => p.targetPct / p.stopLossPct >= dynMinRR)
        : adjustedPatterns;

      setProgress(`Running ${filteredPatterns.length} patterns...`);
      const execConfig: ExecutionConfig = {
        exitEOD: dynExitEOD, maxReEntries, dailyWinLimit, dailyLossLimit,
        dailyProfitStop, dailyLossStop, trailingTarget,
      };
      const allResults = runAllPatterns(filteredPatterns, ceCtx, peCtx, index, 3, execConfig);

      setResults(allResults);
      setProgress(`Done! ${allResults.length} patterns with 3+ trades.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Scanner failed");
    } finally {
      setLoading(false);
    }
  }, [user, accounts, index, interval, period, idxConfig, periodConfig,
      dynTargetPct, dynStopLossPct, dynMaxBars, dynMinRR, dynExitEOD,
      maxReEntries, dailyWinLimit, dailyLossLimit, dailyProfitStop, dailyLossStop, trailingTarget]);

  // ── Filter results ─────────────────────────────────────────────────────────

  const filtered = results.filter(r => {
    if (filterCat !== "all" && r.category !== filterCat) return false;
    if (filterDir !== "all" && r.direction !== filterDir) return false;
    return true;
  });

  // ── Top stats ──────────────────────────────────────────────────────────────

  // Recalculate P&L based on user's lots setting
  const scaledResults = filtered.map(r => {
    // Scale each trade's P&L by lotsPerTrade
    const scaledTrades = r.trades.map(t => ({
      ...t,
      pnlAmount: Math.round(t.pnlAmount * lotsPerTrade),
    }));
    const scaledTotalPnl = scaledTrades.reduce((s, t) => s + t.pnlAmount, 0);
    const returnOnCapital = capital > 0 ? (scaledTotalPnl / capital) * 100 : 0;
    return { ...r, trades: scaledTrades, scaledTotalPnl, returnOnCapital };
  });

  const topPattern   = scaledResults[0];
  const totalPatterns = scaledResults.length;
  const profitable   = scaledResults.filter(r => r.profitFactor > 1).length;
  const avgWinRate   = scaledResults.length > 0 ? scaledResults.reduce((s, r) => s + r.winRate, 0) / scaledResults.length : 0;
  const bestReturn = scaledResults.length > 0 ? Math.max(...scaledResults.map(r => (r as { returnOnCapital: number }).returnOnCapital)) : 0;

  return (
    <div className="p-6 space-y-5 grid-pattern">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-blue-500/10 border border-cyan-500/20 flex items-center justify-center">
              <Brain className="h-5 w-5 text-cyan-400" />
            </div>
            AI Pattern Scanner
          </h1>
          <p className="text-sm text-muted-foreground mt-1 ml-[52px]">
            Backtest {PATTERNS.length} patterns on historical option data — find what actually works
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-xl border border-border/50 overflow-hidden">
          {INDICES.map(i => (
            <button key={i.key} onClick={() => setIndex(i.key)}
              className={cn("px-4 py-2 text-sm font-medium transition-all",
                index === i.key ? "bg-cyan-500/15 text-cyan-400" : "text-muted-foreground hover:text-foreground")}>
              {i.label}
            </button>
          ))}
        </div>

        <div className="flex rounded-xl border border-border/50 overflow-hidden">
          {INTERVALS.map(i => (
            <button key={i.key} onClick={() => setInterval(i.key)}
              className={cn("px-3 py-2 text-xs font-medium transition-all",
                interval === i.key ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground")}>
              {i.label}
            </button>
          ))}
        </div>

        <div className="flex rounded-xl border border-border/50 overflow-hidden">
          {PERIODS.map(p => (
            <button key={p.key} onClick={() => setPeriod(p.key)}
              className={cn("px-3 py-2 text-xs font-medium transition-all",
                period === p.key ? "bg-amber-500/15 text-amber-400" : "text-muted-foreground hover:text-foreground")}>
              {p.label}
            </button>
          ))}
        </div>

        <button onClick={() => setShowSettings(s => !s)}
          className={cn("flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-medium border transition-all",
            showSettings ? "bg-amber-500/15 text-amber-400 border-amber-500/30" : "border-border/50 text-muted-foreground hover:text-foreground")}>
          <Settings2 className="h-3.5 w-3.5" /> Capital & Risk
        </button>

        <button onClick={runScanner} disabled={loading || !accounts.length}
          className="flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white transition-all hover:shadow-lg hover:shadow-cyan-500/20 hover:-translate-y-0.5 disabled:opacity-40"
          style={{ background: "linear-gradient(135deg, hsl(190,80%,45%), hsl(210,80%,40%))" }}>
          {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Brain className="h-4 w-4" />}
          {loading ? progress || "Scanning..." : "Run AI Scanner"}
        </button>
      </div>

      {/* Settings Panel — Capital + Strategy Parameters */}
      {showSettings && (
        <div className="space-y-4">
          {/* Capital & Risk */}
          <div className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.03] p-5">
            <h3 className="text-xs font-bold text-amber-400 uppercase tracking-widest mb-3 flex items-center gap-2">
              <IndianRupee className="h-3.5 w-3.5" /> Capital & Position Sizing
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Capital (₹)</label>
                <input type="number" value={capital} onChange={e => setCapital(Number(e.target.value))}
                  className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:border-primary/50" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Lots / Trade</label>
                <input type="number" value={lotsPerTrade} min={1} max={100} onChange={e => setLotsPerTrade(Number(e.target.value))}
                  className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:border-primary/50" />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Max Risk %</label>
                <input type="number" value={maxRiskPct} min={0.5} max={10} step={0.5}
                  onChange={e => { const v = Number(e.target.value); setMaxRiskPct(v); setMaxLossPerTrade(Math.round(capital * v / 100)); }}
                  className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:border-primary/50" />
                <p className="text-[8px] text-muted-foreground/40">Updates max loss amount</p>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Max Loss / Trade (₹)</label>
                <input type="number" value={maxLossPerTrade} min={0} step={500}
                  onChange={e => { const v = Number(e.target.value); setMaxLossPerTrade(v); if (capital > 0) setMaxRiskPct(Math.round((v / capital) * 1000) / 10); }}
                  className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm font-mono text-amber-400 font-bold focus:outline-none focus:border-amber-500/50" />
                <p className="text-[8px] text-muted-foreground/40">Direct amount — overrides %</p>
              </div>
            </div>
          </div>

          {/* Strategy Parameter Overrides */}
          <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/[0.03] p-5">
            <h3 className="text-xs font-bold text-cyan-400 uppercase tracking-widest mb-1 flex items-center gap-2">
              <Target className="h-3.5 w-3.5" /> Strategy Parameters
            </h3>
            <p className="text-[10px] text-muted-foreground/60 mb-3">Override pattern defaults. Set to 0 to use each pattern&apos;s built-in values. Changes apply on next scan.</p>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Target %</label>
                <div className="relative">
                  <input type="number" value={dynTargetPct} min={0} max={100} step={1} onChange={e => setDynTargetPct(Number(e.target.value))}
                    placeholder="Auto"
                    className="w-full rounded-lg border border-border/50 bg-background px-3 pr-7 py-2 text-sm font-mono focus:outline-none focus:border-primary/50" />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] text-muted-foreground">%</span>
                </div>
                <p className="text-[8px] text-muted-foreground/40">0 = pattern default (6-12%)</p>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Stop Loss %</label>
                <div className="relative">
                  <input type="number" value={dynStopLossPct} min={0} max={100} step={1} onChange={e => setDynStopLossPct(Number(e.target.value))}
                    placeholder="Auto"
                    className="w-full rounded-lg border border-border/50 bg-background px-3 pr-7 py-2 text-sm font-mono focus:outline-none focus:border-primary/50" />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] text-muted-foreground">%</span>
                </div>
                <p className="text-[8px] text-muted-foreground/40">0 = pattern default (4-8%)</p>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Max Bars Hold</label>
                <input type="number" value={dynMaxBars} min={0} max={200} step={1} onChange={e => setDynMaxBars(Number(e.target.value))}
                  placeholder="Auto"
                  className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:border-primary/50" />
                <p className="text-[8px] text-muted-foreground/40">0 = pattern default. On 15m: 4 bars = 1hr</p>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Min R:R Ratio</label>
                <input type="number" value={dynMinRR} min={0} max={5} step={0.1} onChange={e => setDynMinRR(Number(e.target.value))}
                  placeholder="Off"
                  className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:border-primary/50" />
                <p className="text-[8px] text-muted-foreground/40">0 = off. 1.5 = target must be 1.5x SL</p>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Force EOD Exit</label>
                <button onClick={() => setDynExitEOD(!dynExitEOD)}
                  className={cn("w-full rounded-lg border py-2 text-sm font-semibold transition-all",
                    dynExitEOD ? "bg-cyan-500/15 text-cyan-400 border-cyan-500/30" : "border-border/50 text-muted-foreground hover:text-foreground")}>
                  {dynExitEOD ? "ON — Intraday Only" : "OFF — Can Hold"}
                </button>
                <p className="text-[8px] text-muted-foreground/40">Close all trades at end of day</p>
              </div>
            </div>

            {/* Quick presets */}
            <div className="flex items-center gap-2 mt-3 pt-3 border-t border-border/20">
              <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Quick Presets:</span>
              {[
                { label: "Ultra Scalp", target: 5, sl: 3, bars: 4, eod: true },
                { label: "Scalp", target: 8, sl: 5, bars: 6, eod: true },
                { label: "Intraday", target: 12, sl: 7, bars: 16, eod: true },
                { label: "Swing", target: 20, sl: 10, bars: 50, eod: false },
                { label: "Reset", target: 0, sl: 0, bars: 0, eod: false },
              ].map(p => (
                <button key={p.label} onClick={() => {
                  setDynTargetPct(p.target);
                  setDynStopLossPct(p.sl);
                  setDynMaxBars(p.bars);
                  setDynExitEOD(p.eod);
                }}
                  className="rounded-lg border border-border/40 px-2.5 py-1 text-[9px] font-medium text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-all">
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Advanced Execution Settings */}
          <div className="rounded-2xl border border-violet-500/20 bg-violet-500/[0.03] p-5">
            <h3 className="text-xs font-bold text-violet-400 uppercase tracking-widest mb-1 flex items-center gap-2">
              <Shield className="h-3.5 w-3.5" /> Execution Controls
            </h3>
            <p className="text-[10px] text-muted-foreground/60 mb-3">Daily limits, re-entry caps, and trailing targets. Set to 0 to disable.</p>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Max Entries/Day</label>
                <input type="number" value={maxReEntries} min={0} max={50} step={1} onChange={e => setMaxReEntries(Number(e.target.value))}
                  placeholder="0"
                  className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:border-primary/50" />
                <p className="text-[8px] text-muted-foreground/40">0 = unlimited trades per day</p>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Daily Win Cap</label>
                <input type="number" value={dailyWinLimit} min={0} max={20} step={1} onChange={e => setDailyWinLimit(Number(e.target.value))}
                  placeholder="0"
                  className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:border-primary/50" />
                <p className="text-[8px] text-muted-foreground/40">0 = off. Stop after N wins</p>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Daily Loss Cap</label>
                <input type="number" value={dailyLossLimit} min={0} max={20} step={1} onChange={e => setDailyLossLimit(Number(e.target.value))}
                  placeholder="0"
                  className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:border-primary/50" />
                <p className="text-[8px] text-muted-foreground/40">0 = off. Stop after N losses</p>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Profit Stop (₹)</label>
                <input type="number" value={dailyProfitStop} min={0} max={1000000} step={1000} onChange={e => setDailyProfitStop(Number(e.target.value))}
                  placeholder="0"
                  className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:border-primary/50" />
                <p className="text-[8px] text-muted-foreground/40">0 = off. Stop at +₹X daily P&L</p>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Loss Stop (₹)</label>
                <input type="number" value={dailyLossStop} min={0} max={1000000} step={1000} onChange={e => setDailyLossStop(Number(e.target.value))}
                  placeholder="0"
                  className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:border-primary/50" />
                <p className="text-[8px] text-muted-foreground/40">0 = off. Stop at -₹X daily loss</p>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Trailing Target</label>
                <button onClick={() => setTrailingTarget(!trailingTarget)}
                  className={cn("w-full rounded-lg border py-2 text-sm font-semibold transition-all",
                    trailingTarget ? "bg-violet-500/15 text-violet-400 border-violet-500/30" : "border-border/50 text-muted-foreground hover:text-foreground")}>
                  {trailingTarget ? "ON — Trail" : "OFF — Fixed"}
                </button>
                <p className="text-[8px] text-muted-foreground/40">Trail from high after 50% of target</p>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Active Rules</label>
                <div className="rounded-lg border border-border/30 bg-accent/20 px-3 py-2 text-sm font-mono text-violet-400 font-bold">
                  {[maxReEntries > 0, dailyWinLimit > 0, dailyLossLimit > 0, dailyProfitStop > 0, dailyLossStop > 0, trailingTarget].filter(Boolean).length}/6
                </div>
                <p className="text-[8px] text-muted-foreground/40">Execution rules enabled</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] px-5 py-4 flex items-center gap-3">
          <AlertCircle className="h-5 w-5 text-rose-400 shrink-0" />
          <p className="text-sm text-rose-400">{error}</p>
        </div>
      )}

      {results.length > 0 && (
        <>
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/[0.04] p-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Patterns</p>
              <p className="text-xl font-extrabold text-cyan-400 font-mono">{totalPatterns}</p>
            </div>
            <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.04] p-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Profitable</p>
              <p className="text-xl font-extrabold text-emerald-400 font-mono">{profitable}</p>
            </div>
            <div className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.04] p-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Avg Win Rate</p>
              <p className="text-xl font-extrabold text-amber-400 font-mono">{avgWinRate.toFixed(0)}%</p>
            </div>
            <div className="rounded-2xl border border-violet-500/20 bg-violet-500/[0.04] p-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Best PF</p>
              <p className="text-xl font-extrabold text-violet-400 font-mono">{topPattern?.profitFactor.toFixed(2) ?? "—"}</p>
            </div>
            <div className="rounded-2xl border border-primary/20 bg-primary/[0.04] p-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Capital</p>
              <p className="text-xl font-extrabold text-primary font-mono">₹{(capital / 100000).toFixed(1)}L</p>
            </div>
            <div className="rounded-2xl border border-blue-500/20 bg-blue-500/[0.04] p-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">{lotsPerTrade} Lot(s)</p>
              <p className="text-xl font-extrabold text-blue-400 font-mono">{maxRiskPct}% Risk</p>
            </div>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-2">
            <Filter className="h-3.5 w-3.5 text-muted-foreground" />
            <div className="flex rounded-xl border border-border/50 overflow-hidden">
              {["all", "CE", "PE"].map(d => (
                <button key={d} onClick={() => setFilterDir(d)}
                  className={cn("px-3 py-1.5 text-xs font-medium transition-all",
                    filterDir === d ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground")}>
                  {d === "all" ? "All" : d}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1">
              {["all", "trend", "momentum", "volatility", "volume", "price_action", "iv", "oi", "combined"].map(c => (
                <button key={c} onClick={() => setFilterCat(c)}
                  className={cn("px-2.5 py-1 rounded-lg text-[10px] font-medium border transition-all",
                    filterCat === c ? "bg-cyan-500/15 text-cyan-400 border-cyan-500/30" : "border-border/40 text-muted-foreground hover:text-foreground capitalize")}>
                  {c === "all" ? "All" : c.replace("_", " ")}
                </button>
              ))}
            </div>
            <span className="text-xs text-muted-foreground ml-auto">{filtered.length} patterns</span>
          </div>

          {/* Results */}
          <div className="space-y-2">
            {scaledResults.map((r, rank) => {
              const isExpanded = expandedId === r.patternId;
              const Icon = CATEGORY_ICONS[r.category] ?? Brain;
              return (
                <div key={r.patternId} className={cn(
                  "rounded-2xl border bg-card transition-all",
                  r.profitFactor > 1.5 ? "border-emerald-500/20" : r.profitFactor > 1 ? "border-amber-500/15" : "border-red-500/15",
                )}>
                  <button onClick={() => setExpandedId(isExpanded ? null : r.patternId)}
                    className="w-full text-left px-5 py-4 flex items-center gap-4">

                    {/* Rank */}
                    <div className={cn("h-8 w-8 rounded-xl flex items-center justify-center text-xs font-extrabold shrink-0",
                      rank === 0 ? "bg-amber-500/20 text-amber-400" : rank < 3 ? "bg-primary/15 text-primary" : "bg-accent text-muted-foreground")}>
                      #{rank + 1}
                    </div>

                    {/* Pattern info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <Icon className="h-3.5 w-3.5 text-muted-foreground/50" />
                        <span className="text-sm font-bold text-foreground">{r.patternName}</span>
                        <span className={cn("rounded-md px-2 py-0.5 text-[9px] font-bold",
                          r.direction === "CE" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400")}>{r.direction}</span>
                        <span className="rounded-md border border-border/30 bg-accent/30 px-2 py-0.5 text-[8px] font-medium text-muted-foreground uppercase">{r.category.replace("_", " ")}</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground truncate">{r.description}</p>
                    </div>

                    {/* Key stats */}
                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-center min-w-[40px]">
                        <p className={cn("text-sm font-bold font-mono", r.winRate >= 55 ? "text-emerald-400" : r.winRate >= 45 ? "text-amber-400" : "text-red-400")}>{r.winRate.toFixed(0)}%</p>
                        <p className="text-[8px] text-muted-foreground uppercase">Win</p>
                      </div>
                      <div className="text-center min-w-[35px]">
                        <p className={cn("text-sm font-bold font-mono", r.profitFactor > 1.5 ? "text-emerald-400" : r.profitFactor > 1 ? "text-amber-400" : "text-red-400")}>{r.profitFactor.toFixed(1)}</p>
                        <p className="text-[8px] text-muted-foreground uppercase">PF</p>
                      </div>
                      <div className="text-center min-w-[30px]">
                        <p className="text-sm font-bold font-mono text-foreground">{r.totalTrades}</p>
                        <p className="text-[8px] text-muted-foreground uppercase">Trades</p>
                      </div>
                      <div className="text-center min-w-[65px]">
                        <p className={cn("text-sm font-bold font-mono", (r as { scaledTotalPnl: number }).scaledTotalPnl >= 0 ? "text-emerald-400" : "text-red-400")}>
                          {(r as { scaledTotalPnl: number }).scaledTotalPnl >= 0 ? "+" : ""}₹{Math.abs((r as { scaledTotalPnl: number }).scaledTotalPnl).toLocaleString("en-IN")}
                        </p>
                        <p className="text-[8px] text-muted-foreground uppercase">{lotsPerTrade}L P&L</p>
                      </div>
                      <div className="text-center min-w-[45px]">
                        <p className={cn("text-sm font-bold font-mono", (r as { returnOnCapital: number }).returnOnCapital >= 0 ? "text-emerald-400" : "text-red-400")}>
                          {(r as { returnOnCapital: number }).returnOnCapital >= 0 ? "+" : ""}{(r as { returnOnCapital: number }).returnOnCapital.toFixed(1)}%
                        </p>
                        <p className="text-[8px] text-muted-foreground uppercase">Return</p>
                      </div>
                      <ChevronDown className={cn("h-4 w-4 text-muted-foreground/40 transition-transform", isExpanded && "rotate-180")} />
                    </div>
                  </button>

                  {/* Expanded detail */}
                  {isExpanded && (
                    <div className="px-5 pb-5 pt-0 border-t border-border/20 space-y-4">
                      {/* Detailed stats */}
                      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-2 mt-3">
                        {[
                          { label: "Wins",     value: String(r.wins),     color: "text-emerald-400" },
                          { label: "Losses",   value: String(r.losses),   color: "text-red-400" },
                          { label: "Avg Win",  value: `+${r.avgWinPct.toFixed(1)}%`, color: "text-emerald-400" },
                          { label: "Avg Loss", value: `-${r.avgLossPct.toFixed(1)}%`, color: "text-red-400" },
                          { label: `P&L (${lotsPerTrade}L)`, value: `${(r as { scaledTotalPnl: number }).scaledTotalPnl >= 0 ? "+" : ""}₹${Math.abs((r as { scaledTotalPnl: number }).scaledTotalPnl).toLocaleString("en-IN")}`, color: (r as { scaledTotalPnl: number }).scaledTotalPnl >= 0 ? "text-emerald-400" : "text-red-400" },
                          { label: "Return %", value: `${(r as { returnOnCapital: number }).returnOnCapital >= 0 ? "+" : ""}${(r as { returnOnCapital: number }).returnOnCapital.toFixed(1)}%`, color: (r as { returnOnCapital: number }).returnOnCapital >= 0 ? "text-emerald-400" : "text-red-400" },
                          { label: "Max DD",   value: `₹${r.maxDrawdown.toLocaleString("en-IN")}`, color: "text-amber-400" },
                          { label: "Sharpe",   value: r.sharpeRatio.toFixed(2), color: r.sharpeRatio > 1 ? "text-emerald-400" : "text-muted-foreground" },
                        ].map(s => (
                          <div key={s.label} className="rounded-xl border border-border/30 bg-background/50 p-2 text-center">
                            <p className={cn("text-xs font-bold font-mono", s.color)}>{s.value}</p>
                            <p className="text-[7px] text-muted-foreground uppercase mt-0.5">{s.label}</p>
                          </div>
                        ))}
                      </div>

                      {/* Exit rules + capital info */}
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <div className="flex items-center gap-4">
                          <span>Target: <b className="text-emerald-400">+{r.targetPct}%</b></span>
                          <span>SL: <b className="text-red-400">-{r.stopLossPct}%</b></span>
                          <span>Avg Hold: <b className="text-foreground">{r.trades.length > 0 ? Math.round(r.trades.reduce((s, t) => s + t.barsHeld, 0) / r.trades.length) : 0} bars</b></span>
                        </div>
                        <span className="text-[10px]">
                          Capital: ₹{capital.toLocaleString("en-IN")} · {lotsPerTrade} lot(s) · Max risk {maxRiskPct}%
                        </span>
                      </div>

                      {/* ALL Trades table */}
                      <div className="rounded-xl border border-border/30 overflow-hidden">
                        <div className="px-4 py-2 border-b border-border/20 flex items-center justify-between">
                          <span className="text-[10px] font-bold text-muted-foreground uppercase">
                            {showAllTrades === r.patternId ? `All ${r.trades.length} Trades` : `Last 10 of ${r.trades.length} Trades`}
                          </span>
                          <button onClick={(e) => { e.stopPropagation(); setShowAllTrades(showAllTrades === r.patternId ? null : r.patternId); }}
                            className="text-[10px] font-semibold text-primary hover:underline">
                            {showAllTrades === r.patternId ? "Show Last 10" : `Show All ${r.trades.length}`}
                          </button>
                        </div>
                        <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
                          <table className="w-full text-[10px]">
                            <thead className="sticky top-0 bg-card z-[1]">
                              <tr className="border-b border-border/20">
                                {["#", "Strike", "Entry Date", "Exit Date", "Spot In", "Spot Out", "Premium In", "Premium Out", "P&L %", `P&L ₹ (${lotsPerTrade}L)`, "Cumul ₹", "Bars", "Exit"].map(h => (
                                  <th key={h} className="px-2 py-1.5 text-left font-bold text-muted-foreground/60 whitespace-nowrap">{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/10">
                              {(showAllTrades === r.patternId ? r.trades : r.trades.slice(-10)).map((t, i, arr) => {
                                // Cumulative P&L
                                const tradeIndex = showAllTrades === r.patternId ? i : r.trades.length - 10 + i;
                                let cumPnl = 0;
                                for (let j = 0; j <= (showAllTrades === r.patternId ? i : tradeIndex); j++) {
                                  cumPnl += r.trades[Math.min(j, r.trades.length - 1)]?.pnlAmount ?? 0;
                                }

                                return (
                                  <tr key={i} className={cn("hover:bg-accent/20",
                                    t.pnlAmount > 0 ? "bg-emerald-500/[0.02]" : t.pnlAmount < 0 ? "bg-red-500/[0.02]" : "")}>
                                    <td className="px-2 py-1.5 text-muted-foreground">{tradeIndex + 1}</td>
                                    <td className="px-2 py-1.5">
                                      <span className={cn("font-mono font-bold text-[10px]",
                                        t.optionType === "CE" ? "text-emerald-400" : "text-red-400")}>
                                        {t.strikePrice ?? "ATM"} {t.optionType ?? ""}
                                      </span>
                                    </td>
                                    <td className="px-2 py-1.5 font-mono whitespace-nowrap">
                                      {new Date(t.entryTime * 1000).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" })}
                                      <span className="text-muted-foreground/40 ml-1">{new Date(t.entryTime * 1000).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span>
                                    </td>
                                    <td className="px-2 py-1.5 font-mono whitespace-nowrap">
                                      {new Date(t.exitTime * 1000).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" })}
                                      <span className="text-muted-foreground/40 ml-1">{new Date(t.exitTime * 1000).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span>
                                    </td>
                                    <td className="px-2 py-1.5 font-mono">{(t.spotEntry ?? 0).toFixed(0)}</td>
                                    <td className="px-2 py-1.5 font-mono">{(t.spotExit ?? 0).toFixed(0)}</td>
                                    <td className="px-2 py-1.5 font-mono">₹{(t.entryPrice ?? 0).toFixed(2)}</td>
                                    <td className="px-2 py-1.5 font-mono">₹{(t.exitPrice ?? 0).toFixed(2)}</td>
                                    <td className={cn("px-2 py-1.5 font-mono font-bold", (t.pnlPct ?? 0) >= 0 ? "text-emerald-400" : "text-red-400")}>
                                      {(t.pnlPct ?? 0) > 0 ? "+" : ""}{(t.pnlPct ?? 0).toFixed(1)}%
                                    </td>
                                    <td className={cn("px-2 py-1.5 font-mono font-bold", (t.pnlAmount ?? 0) >= 0 ? "text-emerald-400" : "text-red-400")}>
                                      {(t.pnlAmount ?? 0) > 0 ? "+" : ""}₹{Math.abs(t.pnlAmount ?? 0).toLocaleString("en-IN")}
                                    </td>
                                    <td className={cn("px-2 py-1.5 font-mono", cumPnl >= 0 ? "text-emerald-400/70" : "text-red-400/70")}>
                                      {cumPnl > 0 ? "+" : ""}₹{Math.abs(cumPnl).toLocaleString("en-IN")}
                                    </td>
                                    <td className="px-2 py-1.5 text-muted-foreground">{t.barsHeld}</td>
                                    <td className="px-2 py-1.5">
                                      <span className={cn("rounded px-1 py-0.5 text-[8px] font-bold",
                                        t.exitReason === "TARGET" ? "bg-emerald-500/15 text-emerald-400" :
                                        t.exitReason === "STOPLOSS" ? "bg-red-500/15 text-red-400" :
                                        t.exitReason === "MAX_BARS" ? "bg-amber-500/15 text-amber-400" :
                                        "bg-accent text-muted-foreground")}>{t.exitReason}</span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Empty state */}
      {!loading && results.length === 0 && !error && (
        <div className="flex flex-col items-center justify-center py-20">
          <Brain className="h-16 w-16 text-muted-foreground/15 mb-4" />
          <p className="text-base text-muted-foreground mb-1">Select parameters and run the AI Scanner</p>
          <p className="text-xs text-muted-foreground/60">Tests {PATTERNS.length} patterns on historical option data using actual premiums</p>
        </div>
      )}
    </div>
  );
}
