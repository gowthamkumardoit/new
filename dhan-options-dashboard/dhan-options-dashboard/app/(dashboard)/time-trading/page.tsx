"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useAccounts } from "@/lib/hooks";
import { getEncryptedToken } from "@/lib/firestore";
import { cn } from "@/lib/utils";
import { isMarketOpen } from "@/lib/market-hours";
import {
  runAllTimeStrategies, computeDailyPnL, TIME_STRATEGIES,
  type IntraDayBar, type StrategyResult, type TimeStrategyId,
} from "@/lib/time-trading/backtest";
import {
  RefreshCw, AlertCircle, TrendingUp, TrendingDown,
  Activity, ChevronDown, Clock, Target, Shield, Zap,
  BarChart3, ArrowUp, ArrowDown, Minus, CheckCircle2,
  XCircle, Bell, Radio, Play, Pause, Timer, Crosshair,
  Gauge, FlaskConical,
} from "lucide-react";

// ── Types & Constants ───────────────────────────────────────────────────────

type IndexKey = "NIFTY" | "BANKNIFTY";

const INDEX_META: Record<IndexKey, { label: string; secId: string; segment: string; step: number; lotSize: number }> = {
  NIFTY:     { label: "NIFTY 50",   secId: "13", segment: "NSE_FNO", step: 50,  lotSize: 75 },
  BANKNIFTY: { label: "BANK NIFTY", secId: "25", segment: "NSE_FNO", step: 100, lotSize: 30 },
};

type SessionPhase = "PRE_MARKET" | "OPENING" | "MORNING_TREND" | "LUNCH" | "AFTERNOON" | "POWER_HOUR" | "CLOSING" | "AFTER_HOURS";

interface KeyLevels {
  pdh: number;            // previous day high
  pdl: number;            // previous day low
  pdc: number;            // previous day close
  pivot: number;
  r1: number; r2: number; r3: number;
  s1: number; s2: number; s3: number;
  orbHigh: number;        // opening range high
  orbLow: number;         // opening range low
  vwap: number;
  todayOpen: number;
  todayHigh: number;
  todayLow: number;
}

type SignalAction = "BUY_CE" | "BUY_PE" | "SELL_CE" | "SELL_PE" | "NO_TRADE" | "EXIT";
type SignalStrength = "STRONG" | "MODERATE" | "WEAK";

interface Signal {
  id: string;
  time: Date;
  strategy: string;
  action: SignalAction;
  strength: SignalStrength;
  strike: string;
  entry: string;
  stoploss: string;
  target: string;
  reasoning: string;
  conditions: string[];   // which conditions were met
}

interface StrategyCondition {
  id: string;
  name: string;
  category: "orb" | "first_candle" | "pdhl" | "time_window" | "gap" | "vwap" | "pivot" | "expiry";
  enabled: boolean;
  description: string;
}

// ── Session Phase Logic ─────────────────────────────────────────────────────

function getSessionPhase(now: Date): { phase: SessionPhase; label: string; color: string; timeLeft: string } {
  const h = now.getHours(), m = now.getMinutes();
  const t = h * 60 + m;
  const day = now.getDay();

  if (day === 0 || day === 6 || t < 555) {
    return { phase: "PRE_MARKET", label: "Pre-Market", color: "text-muted-foreground", timeLeft: t < 555 ? `${Math.floor((555 - t) / 60)}h ${(555 - t) % 60}m to open` : "Weekend" };
  }
  if (t >= 555 && t < 570) return { phase: "OPENING", label: "Opening Volatility", color: "text-amber-400", timeLeft: `${570 - t}m left` };
  if (t >= 570 && t < 600) return { phase: "OPENING", label: "Trend Establishment", color: "text-cyan-400", timeLeft: `${600 - t}m left` };
  if (t >= 600 && t < 690) return { phase: "MORNING_TREND", label: "Morning Trend", color: "text-emerald-400", timeLeft: `${690 - t}m left` };
  if (t >= 690 && t < 780) return { phase: "LUNCH", label: "Lunch Session", color: "text-muted-foreground", timeLeft: `${780 - t}m left` };
  if (t >= 780 && t < 840) return { phase: "AFTERNOON", label: "Afternoon Setup", color: "text-blue-400", timeLeft: `${840 - t}m left` };
  if (t >= 840 && t < 900) return { phase: "POWER_HOUR", label: "Power Hour", color: "text-violet-400", timeLeft: `${900 - t}m left` };
  if (t >= 900 && t <= 930) return { phase: "CLOSING", label: "Closing Session", color: "text-red-400", timeLeft: `${930 - t}m left` };
  return { phase: "AFTER_HOURS", label: "After Hours", color: "text-muted-foreground", timeLeft: "Market closed" };
}

function getGapType(todayOpen: number, pdc: number): { type: "GAP_UP" | "GAP_DOWN" | "FLAT"; pct: number } {
  if (!todayOpen || !pdc) return { type: "FLAT", pct: 0 };
  const pct = ((todayOpen - pdc) / pdc) * 100;
  if (pct > 0.2) return { type: "GAP_UP", pct };
  if (pct < -0.2) return { type: "GAP_DOWN", pct };
  return { type: "FLAT", pct };
}

// ── Default Strategies ──────────────────────────────────────────────────────

const DEFAULT_STRATEGIES: StrategyCondition[] = [
  // ORB
  { id: "orb_15", name: "ORB 15-Min Breakout", category: "orb", enabled: true, description: "Buy CE above 15m high, PE below 15m low. SL = opposite side." },
  { id: "orb_5", name: "ORB 5-Min Scalp", category: "orb", enabled: true, description: "Quick breakout on first 5-min candle range. Tight SL, 1:1 R:R." },
  { id: "orb_30", name: "ORB 30-Min Confirmed", category: "orb", enabled: false, description: "Higher reliability ORB. Wait for full 30-min range to set." },
  // First candle
  { id: "fc_bull", name: "First Candle Bullish", category: "first_candle", enabled: true, description: "If first 5m/15m candle is bullish, buy CE. SL = candle low." },
  { id: "fc_bear", name: "First Candle Bearish", category: "first_candle", enabled: true, description: "If first 5m/15m candle is bearish, buy PE. SL = candle high." },
  { id: "fc_doji", name: "First Candle Doji → Wait", category: "first_candle", enabled: true, description: "Doji opening = indecision. Wait for 2nd candle breakout." },
  // PDH/PDL
  { id: "pdh_reject", name: "PDH Rejection", category: "pdhl", enabled: true, description: "Price tests PDH and reverses → sell signal. Buy PE." },
  { id: "pdh_break", name: "PDH Breakout", category: "pdhl", enabled: true, description: "Price breaks above PDH with volume → buy CE. SL = PDH." },
  { id: "pdl_bounce", name: "PDL Bounce", category: "pdhl", enabled: true, description: "Price tests PDL and bounces → buy CE. SL = PDL - buffer." },
  { id: "pdl_break", name: "PDL Breakdown", category: "pdhl", enabled: true, description: "Price breaks below PDL with volume → buy PE. SL = PDL." },
  // Time window
  { id: "tw_no_open", name: "No Trade 9:15-9:30", category: "time_window", enabled: true, description: "Avoid first 15 min volatility. Let ORB range establish." },
  { id: "tw_trend", name: "Trend Trade 9:30-11:30", category: "time_window", enabled: true, description: "Trade in direction of first candle / ORB breakout." },
  { id: "tw_avoid_lunch", name: "Avoid Lunch 11:30-13:00", category: "time_window", enabled: true, description: "Low volume, choppy. Exit or reduce size." },
  { id: "tw_power", name: "Power Hour 14:00-15:00", category: "time_window", enabled: true, description: "Strongest moves. Breakout trades with full size." },
  { id: "tw_close", name: "Theta Play 15:00-15:30", category: "time_window", enabled: false, description: "Sell options for theta decay. Only on expiry days." },
  // Gap
  { id: "gap_fill", name: "Gap Fill Trade", category: "gap", enabled: true, description: "If gap > 0.5%, wait 15m. If filling → trade the fill." },
  { id: "gap_go", name: "Gap & Go", category: "gap", enabled: true, description: "If gap > 0.5% and holds after 15m → trade in gap direction." },
  // VWAP
  { id: "vwap_above", name: "VWAP Long Bias", category: "vwap", enabled: true, description: "Price above VWAP → bullish. Buy dips to VWAP." },
  { id: "vwap_below", name: "VWAP Short Bias", category: "vwap", enabled: true, description: "Price below VWAP → bearish. Sell rallies to VWAP." },
  { id: "vwap_cross_up", name: "VWAP Cross Up", category: "vwap", enabled: true, description: "Price crosses above VWAP → buy CE signal." },
  { id: "vwap_cross_down", name: "VWAP Cross Down", category: "vwap", enabled: true, description: "Price crosses below VWAP → buy PE signal." },
  // Pivot
  { id: "piv_above", name: "Pivot Bullish Open", category: "pivot", enabled: true, description: "Opens above pivot → target R1, then R2." },
  { id: "piv_below", name: "Pivot Bearish Open", category: "pivot", enabled: true, description: "Opens below pivot → target S1, then S2." },
  { id: "piv_r1_reject", name: "R1 Rejection", category: "pivot", enabled: true, description: "Price hits R1 and reverses → short-term sell." },
  { id: "piv_s1_bounce", name: "S1 Bounce", category: "pivot", enabled: true, description: "Price hits S1 and bounces → short-term buy." },
  // Expiry
  { id: "exp_straddle", name: "Expiry Straddle Sell", category: "expiry", enabled: false, description: "Sell ATM straddle at 9:20 on expiry. Exit by 15:15." },
  { id: "exp_directional", name: "Expiry Directional", category: "expiry", enabled: false, description: "After 10:00 on expiry, trade strong direction with ATM options." },
];

const CATEGORY_META: Record<string, { label: string; icon: typeof Clock; color: string }> = {
  orb:          { label: "Opening Range Breakout", icon: Target, color: "text-cyan-400" },
  first_candle: { label: "First Candle",           icon: Zap, color: "text-amber-400" },
  pdhl:         { label: "PDH / PDL",              icon: Shield, color: "text-blue-400" },
  time_window:  { label: "Time Window",            icon: Clock, color: "text-violet-400" },
  gap:          { label: "Gap Strategy",           icon: ArrowUp, color: "text-emerald-400" },
  vwap:         { label: "VWAP",                   icon: Activity, color: "text-orange-400" },
  pivot:        { label: "Pivot Levels",           icon: Crosshair, color: "text-pink-400" },
  expiry:       { label: "Expiry Day",             icon: Timer, color: "text-red-400" },
};

// ── Signal Engine ───────────────────────────────────────────────────────────

function evaluateSignals(
  levels: KeyLevels,
  spot: number,
  strategies: StrategyCondition[],
  phase: SessionPhase,
  index: IndexKey,
): Signal[] {
  const signals: Signal[] = [];
  const enabled = strategies.filter(s => s.enabled);
  const step = INDEX_META[index].step;
  const atmStrike = Math.round(spot / step) * step;
  const now = new Date();

  // Helper
  const addSignal = (strategy: string, action: SignalAction, strength: SignalStrength, reasoning: string, conditions: string[], entryOverride?: string, slOverride?: string, targetOverride?: string) => {
    const strike = action === "BUY_CE" || action === "SELL_CE" ? `${atmStrike} CE` : action === "BUY_PE" || action === "SELL_PE" ? `${atmStrike} PE` : "—";
    signals.push({
      id: `${strategy}-${Date.now()}`,
      time: now,
      strategy,
      action,
      strength,
      strike,
      entry: entryOverride ?? spot.toFixed(2),
      stoploss: slOverride ?? "—",
      target: targetOverride ?? "—",
      reasoning,
      conditions,
    });
  };

  // ORB signals
  if (levels.orbHigh > 0 && levels.orbLow > 0 && phase !== "OPENING") {
    const orbRange = levels.orbHigh - levels.orbLow;
    if (enabled.find(s => s.id === "orb_15" || s.id === "orb_5")) {
      if (spot > levels.orbHigh) {
        addSignal("ORB Breakout", "BUY_CE", orbRange > 100 ? "MODERATE" : "STRONG",
          `Price ${spot.toFixed(0)} broke above ORB high ${levels.orbHigh.toFixed(0)}`,
          ["Price > ORB High", `ORB Range: ${orbRange.toFixed(0)} pts`],
          levels.orbHigh.toFixed(2), levels.orbLow.toFixed(2), (levels.orbHigh + orbRange).toFixed(2));
      }
      if (spot < levels.orbLow) {
        addSignal("ORB Breakdown", "BUY_PE", orbRange > 100 ? "MODERATE" : "STRONG",
          `Price ${spot.toFixed(0)} broke below ORB low ${levels.orbLow.toFixed(0)}`,
          ["Price < ORB Low", `ORB Range: ${orbRange.toFixed(0)} pts`],
          levels.orbLow.toFixed(2), levels.orbHigh.toFixed(2), (levels.orbLow - orbRange).toFixed(2));
      }
    }
  }

  // First Candle
  if (levels.todayOpen > 0 && (phase === "OPENING" || phase === "MORNING_TREND")) {
    const firstCandleBody = spot - levels.todayOpen;
    if (enabled.find(s => s.id === "fc_bull") && firstCandleBody > step * 0.3) {
      addSignal("First Candle Bullish", "BUY_CE", Math.abs(firstCandleBody) > step ? "STRONG" : "MODERATE",
        `Bullish opening candle: +${firstCandleBody.toFixed(0)} pts from open`,
        ["Close > Open", `Body: ${firstCandleBody.toFixed(0)} pts`],
        spot.toFixed(2), levels.todayLow.toFixed(2), (spot + Math.abs(firstCandleBody) * 2).toFixed(2));
    }
    if (enabled.find(s => s.id === "fc_bear") && firstCandleBody < -step * 0.3) {
      addSignal("First Candle Bearish", "BUY_PE", Math.abs(firstCandleBody) > step ? "STRONG" : "MODERATE",
        `Bearish opening candle: ${firstCandleBody.toFixed(0)} pts from open`,
        ["Close < Open", `Body: ${Math.abs(firstCandleBody).toFixed(0)} pts`],
        spot.toFixed(2), levels.todayHigh.toFixed(2), (spot - Math.abs(firstCandleBody) * 2).toFixed(2));
    }
  }

  // PDH/PDL
  if (levels.pdh > 0 && levels.pdl > 0) {
    const nearPDH = Math.abs(spot - levels.pdh) < step * 0.5;
    const nearPDL = Math.abs(spot - levels.pdl) < step * 0.5;

    if (enabled.find(s => s.id === "pdh_break") && spot > levels.pdh + step * 0.1) {
      addSignal("PDH Breakout", "BUY_CE", "STRONG", `Price broke above PDH ${levels.pdh.toFixed(0)}`,
        ["Price > PDH", "Breakout confirmed"], spot.toFixed(2), levels.pdh.toFixed(2), (levels.pdh + (levels.pdh - levels.pdl) * 0.5).toFixed(2));
    }
    if (enabled.find(s => s.id === "pdh_reject") && nearPDH && spot < levels.pdh) {
      addSignal("PDH Rejection", "BUY_PE", "MODERATE", `Price rejected at PDH ${levels.pdh.toFixed(0)}`,
        ["Price near PDH", "Failed to break"], spot.toFixed(2), (levels.pdh + step * 0.5).toFixed(2), levels.pivot.toFixed(2));
    }
    if (enabled.find(s => s.id === "pdl_break") && spot < levels.pdl - step * 0.1) {
      addSignal("PDL Breakdown", "BUY_PE", "STRONG", `Price broke below PDL ${levels.pdl.toFixed(0)}`,
        ["Price < PDL", "Breakdown confirmed"], spot.toFixed(2), levels.pdl.toFixed(2), (levels.pdl - (levels.pdh - levels.pdl) * 0.5).toFixed(2));
    }
    if (enabled.find(s => s.id === "pdl_bounce") && nearPDL && spot > levels.pdl) {
      addSignal("PDL Bounce", "BUY_CE", "MODERATE", `Price bouncing from PDL ${levels.pdl.toFixed(0)}`,
        ["Price near PDL", "Holding support"], spot.toFixed(2), (levels.pdl - step * 0.5).toFixed(2), levels.pivot.toFixed(2));
    }
  }

  // VWAP
  if (levels.vwap > 0) {
    const aboveVwap = spot > levels.vwap;
    if (enabled.find(s => s.id === "vwap_above") && aboveVwap) {
      addSignal("VWAP Long Bias", "BUY_CE", "MODERATE", `Price above VWAP ${levels.vwap.toFixed(0)} — bullish bias`,
        ["Price > VWAP"], spot.toFixed(2), levels.vwap.toFixed(2), levels.r1.toFixed(2));
    }
    if (enabled.find(s => s.id === "vwap_below") && !aboveVwap) {
      addSignal("VWAP Short Bias", "BUY_PE", "MODERATE", `Price below VWAP ${levels.vwap.toFixed(0)} — bearish bias`,
        ["Price < VWAP"], spot.toFixed(2), levels.vwap.toFixed(2), levels.s1.toFixed(2));
    }
  }

  // Pivot signals
  if (levels.pivot > 0) {
    if (enabled.find(s => s.id === "piv_above") && spot > levels.pivot && spot < levels.r1) {
      addSignal("Pivot Bullish Zone", "BUY_CE", "MODERATE", `Above Pivot ${levels.pivot.toFixed(0)}, targeting R1 ${levels.r1.toFixed(0)}`,
        ["Price > Pivot", "Below R1"], spot.toFixed(2), levels.pivot.toFixed(2), levels.r1.toFixed(2));
    }
    if (enabled.find(s => s.id === "piv_below") && spot < levels.pivot && spot > levels.s1) {
      addSignal("Pivot Bearish Zone", "BUY_PE", "MODERATE", `Below Pivot ${levels.pivot.toFixed(0)}, targeting S1 ${levels.s1.toFixed(0)}`,
        ["Price < Pivot", "Above S1"], spot.toFixed(2), levels.pivot.toFixed(2), levels.s1.toFixed(2));
    }
    if (enabled.find(s => s.id === "piv_r1_reject") && Math.abs(spot - levels.r1) < step * 0.3) {
      addSignal("R1 Rejection Zone", "BUY_PE", "WEAK", `Near R1 ${levels.r1.toFixed(0)} — potential resistance`,
        ["Price ≈ R1"], spot.toFixed(2), (levels.r1 + step).toFixed(2), levels.pivot.toFixed(2));
    }
    if (enabled.find(s => s.id === "piv_s1_bounce") && Math.abs(spot - levels.s1) < step * 0.3) {
      addSignal("S1 Bounce Zone", "BUY_CE", "WEAK", `Near S1 ${levels.s1.toFixed(0)} — potential support`,
        ["Price ≈ S1"], spot.toFixed(2), (levels.s1 - step).toFixed(2), levels.pivot.toFixed(2));
    }
  }

  // Gap signals
  if (levels.todayOpen > 0 && levels.pdc > 0) {
    const gap = getGapType(levels.todayOpen, levels.pdc);
    if (gap.type === "GAP_UP" && enabled.find(s => s.id === "gap_go") && spot > levels.todayOpen && phase !== "OPENING") {
      addSignal("Gap & Go (Up)", "BUY_CE", "MODERATE", `Gap up ${gap.pct.toFixed(1)}% holding — momentum continuation`,
        [`Gap Up: ${gap.pct.toFixed(1)}%`, "Price > Open"], spot.toFixed(2), levels.todayOpen.toFixed(2), levels.r1.toFixed(2));
    }
    if (gap.type === "GAP_DOWN" && enabled.find(s => s.id === "gap_go") && spot < levels.todayOpen && phase !== "OPENING") {
      addSignal("Gap & Go (Down)", "BUY_PE", "MODERATE", `Gap down ${gap.pct.toFixed(1)}% holding — momentum continuation`,
        [`Gap Down: ${gap.pct.toFixed(1)}%`, "Price < Open"], spot.toFixed(2), levels.todayOpen.toFixed(2), levels.s1.toFixed(2));
    }
    if (gap.type === "GAP_UP" && enabled.find(s => s.id === "gap_fill") && spot < levels.todayOpen && phase !== "OPENING") {
      addSignal("Gap Fill (Down)", "BUY_PE", "MODERATE", `Gap up ${gap.pct.toFixed(1)}% filling — fade the gap`,
        [`Gap Up filling`, "Price < Open"], spot.toFixed(2), levels.todayHigh.toFixed(2), levels.pdc.toFixed(2));
    }
    if (gap.type === "GAP_DOWN" && enabled.find(s => s.id === "gap_fill") && spot > levels.todayOpen && phase !== "OPENING") {
      addSignal("Gap Fill (Up)", "BUY_CE", "MODERATE", `Gap down ${gap.pct.toFixed(1)}% filling — fade the gap`,
        [`Gap Down filling`, "Price > Open"], spot.toFixed(2), levels.todayLow.toFixed(2), levels.pdc.toFixed(2));
    }
  }

  // Time window warnings
  if (enabled.find(s => s.id === "tw_no_open") && phase === "OPENING") {
    addSignal("Opening Volatility", "NO_TRADE", "STRONG", "First 15 min — high volatility, let ORB range establish",
      ["Time: 9:15-9:30", "High volatility zone"]);
  }
  if (enabled.find(s => s.id === "tw_avoid_lunch") && phase === "LUNCH") {
    addSignal("Lunch Session", "NO_TRADE", "MODERATE", "Low volume, choppy action. Consider reducing size or exiting.",
      ["Time: 11:30-13:00", "Low volume zone"]);
  }

  return signals;
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function fmtNum(n: number) { return n.toLocaleString("en-IN", { maximumFractionDigits: 2 }); }

const ACTION_META: Record<SignalAction, { label: string; color: string; bg: string }> = {
  BUY_CE:   { label: "BUY CE",   color: "text-emerald-400", bg: "bg-emerald-500/15" },
  BUY_PE:   { label: "BUY PE",   color: "text-red-400",     bg: "bg-red-500/15" },
  SELL_CE:  { label: "SELL CE",   color: "text-amber-400",   bg: "bg-amber-500/15" },
  SELL_PE:  { label: "SELL PE",   color: "text-cyan-400",    bg: "bg-cyan-500/15" },
  NO_TRADE: { label: "NO TRADE", color: "text-muted-foreground", bg: "bg-white/5" },
  EXIT:     { label: "EXIT",     color: "text-amber-400",   bg: "bg-amber-500/15" },
};

// ── Main Page ───────────────────────────────────────────────────────────────

export default function TimeTradingPage() {
  const { accounts } = useAccounts();
  const [index, setIndex]         = useState<IndexKey>("NIFTY");
  const [error, setError]         = useState<string | null>(null);
  const [loading, setLoading]     = useState(false);
  const [now, setNow]             = useState(new Date());
  const [spot, setSpot]           = useState(0);
  const [isLive, setIsLive]       = useState(false);
  const [strategies, setStrategies] = useState(DEFAULT_STRATEGIES);
  const [signals, setSignals]     = useState<Signal[]>([]);
  const [showStrategies, setShowStrategies] = useState(false);

  // Backtest state
  const [btLoading, setBtLoading]         = useState(false);
  const [btResults, setBtResults]         = useState<StrategyResult[]>([]);
  const [btPeriod, setBtPeriod]           = useState("3m");
  const [btInterval, setBtInterval]       = useState("15");
  const [btExpandedId, setBtExpandedId]   = useState<string | null>(null);
  const [showBacktest, setShowBacktest]   = useState(false);

  // Key levels
  const [levels, setLevels] = useState<KeyLevels>({
    pdh: 0, pdl: 0, pdc: 0, pivot: 0,
    r1: 0, r2: 0, r3: 0, s1: 0, s2: 0, s3: 0,
    orbHigh: 0, orbLow: 0, vwap: 0,
    todayOpen: 0, todayHigh: 0, todayLow: 0,
  });

  // Manual level overrides
  const [manualPDH, setManualPDH] = useState(0);
  const [manualPDL, setManualPDL] = useState(0);
  const [manualPDC, setManualPDC] = useState(0);

  const dataAccount = useMemo(() => accounts[0] ?? null, [accounts]);

  // Live clock
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const session = getSessionPhase(now);

  // ── Fetch previous day data ───────────────────────────────────────────────

  const fetchLevels = useCallback(async () => {
    if (!dataAccount) return;
    setLoading(true);
    setError(null);
    try {
      const enc = await getEncryptedToken(dataAccount.id);

      // Fetch yesterday's data for PDH/PDL/PDC
      const toDate = new Date();
      const fromDate = new Date(toDate);
      fromDate.setDate(fromDate.getDate() - 5); // last 5 days to ensure we get a trading day

      const res = await fetch("/api/dhan/rolling-option", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          encryptedToken: enc, clientId: dataAccount.dhanId,
          securityId: INDEX_META[index].secId, exchangeSegment: INDEX_META[index].segment,
          instrument: "OPTIDX", expiryCode: 1, expiryFlag: "WEEK", strike: "ATM",
          drvOptionType: "CALL", interval: "60",
          requiredData: ["open", "high", "low", "close", "volume", "spot"],
          fromDate: fromDate.toISOString().slice(0, 10),
          toDate: toDate.toISOString().slice(0, 10),
        }),
      });

      const json = await res.json();
      if (json.error) throw new Error(json.error);

      const data = json.data ?? {};
      const spots = data.spot ?? [];
      const timestamps = data.timestamp ?? [];
      const highs = data.high ?? [];
      const lows = data.low ?? [];

      if (spots.length === 0) throw new Error("No data returned");

      // Group by date to find previous day and today
      const dayData = new Map<string, { high: number; low: number; close: number; open: number; spots: number[] }>();

      for (let i = 0; i < timestamps.length; i++) {
        const date = new Date(timestamps[i] * 1000).toISOString().slice(0, 10);
        if (!dayData.has(date)) dayData.set(date, { high: -Infinity, low: Infinity, close: 0, open: 0, spots: [] });
        const d = dayData.get(date)!;
        const s = spots[i] ?? 0;
        if (s > d.high) d.high = s;
        if (s < d.low) d.low = s;
        if (d.spots.length === 0) d.open = s;
        d.close = s;
        d.spots.push(s);
      }

      const dates = Array.from(dayData.keys()).sort();
      const todayStr = new Date().toISOString().slice(0, 10);
      const prevDates = dates.filter(d => d < todayStr);
      const prevDay = prevDates.length > 0 ? dayData.get(prevDates[prevDates.length - 1]) : null;
      const today = dayData.get(todayStr) ?? dayData.get(dates[dates.length - 1]);

      const pdh = manualPDH || prevDay?.high || 0;
      const pdl = manualPDL || prevDay?.low || 0;
      const pdc = manualPDC || prevDay?.close || 0;

      // Pivot from previous day
      const pivot = pdh && pdl && pdc ? (pdh + pdl + pdc) / 3 : 0;

      // Today's data
      const todaySpots = today?.spots ?? [];
      const currentSpot = todaySpots.length > 0 ? todaySpots[todaySpots.length - 1] : spots[spots.length - 1];
      setSpot(currentSpot);

      // ORB from first few candles (hourly → first candle is 9:15-10:15 range)
      const orbH = today?.high ?? 0;
      const orbL = today?.low ?? Infinity;
      // For more accurate ORB, we'd need 15m candles. Using first hour as proxy
      const firstCandleHigh = todaySpots.length > 0 ? Math.max(...todaySpots.slice(0, 1)) : 0;
      const firstCandleLow = todaySpots.length > 0 ? Math.min(...todaySpots.slice(0, 1)) : 0;

      // Simple VWAP approximation (average of all today's spot prices)
      const vwap = todaySpots.length > 0 ? todaySpots.reduce((s, v) => s + v, 0) / todaySpots.length : 0;

      setLevels({
        pdh, pdl, pdc, pivot,
        r1: pivot ? (2 * pivot - pdl) : 0,
        r2: pivot ? (pivot + (pdh - pdl)) : 0,
        r3: pivot ? (pdh + 2 * (pivot - pdl)) : 0,
        s1: pivot ? (2 * pivot - pdh) : 0,
        s2: pivot ? (pivot - (pdh - pdl)) : 0,
        s3: pivot ? (pdl - 2 * (pdh - pivot)) : 0,
        orbHigh: today ? Math.max(today.open + INDEX_META[index].step * 0.8, firstCandleHigh) : 0,
        orbLow: today ? Math.min(today.open - INDEX_META[index].step * 0.8, firstCandleLow) : 0,
        vwap,
        todayOpen: today?.open ?? 0,
        todayHigh: today?.high ?? 0,
        todayLow: today?.low ?? (Infinity as number),
      });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to fetch levels");
    } finally {
      setLoading(false);
    }
  }, [dataAccount, index, manualPDH, manualPDL, manualPDC]);

  useEffect(() => { if (dataAccount) fetchLevels(); }, [index, dataAccount?.id]);

  // ── Backtest Runner ───────────────────────────────────────────────────────

  const runBacktest = useCallback(async () => {
    if (!dataAccount) return;
    setBtLoading(true);
    setBtResults([]);
    setError(null);

    try {
      const enc = await getEncryptedToken(dataAccount.id);
      const periodDays = btPeriod === "1m" ? 30 : btPeriod === "3m" ? 90 : btPeriod === "6m" ? 180 : 365;
      const toDate = new Date();
      const fromDate = new Date(toDate);
      fromDate.setDate(fromDate.getDate() - periodDays);

      // Fetch CE data
      const ceRes = await fetch("/api/dhan/rolling-option", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          encryptedToken: enc, clientId: dataAccount.dhanId,
          securityId: INDEX_META[index].secId, exchangeSegment: INDEX_META[index].segment,
          instrument: "OPTIDX", expiryCode: 1, expiryFlag: "WEEK", strike: "ATM",
          drvOptionType: "CALL", interval: Number(btInterval),
          requiredData: ["open", "high", "low", "close", "volume", "spot"],
          fromDate: fromDate.toISOString().slice(0, 10),
          toDate: toDate.toISOString().slice(0, 10),
        }),
      });
      const ceData = await ceRes.json();
      if (ceData.error) throw new Error(ceData.error);

      // Fetch PE data
      const peRes = await fetch("/api/dhan/rolling-option", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          encryptedToken: enc, clientId: dataAccount.dhanId,
          securityId: INDEX_META[index].secId, exchangeSegment: INDEX_META[index].segment,
          instrument: "OPTIDX", expiryCode: 1, expiryFlag: "WEEK", strike: "ATM",
          drvOptionType: "PUT", interval: Number(btInterval),
          requiredData: ["open", "high", "low", "close", "volume", "spot"],
          fromDate: fromDate.toISOString().slice(0, 10),
          toDate: toDate.toISOString().slice(0, 10),
        }),
      });
      const peData = await peRes.json();
      if (peData.error) throw new Error(peData.error);

      const ce = ceData.data ?? {};
      const pe = peData.data ?? {};

      if (!ce.close?.length || !pe.close?.length) {
        throw new Error("No option data returned for backtest.");
      }

      // Build IntraDayBar arrays
      const ceBars: IntraDayBar[] = ce.close.map((_: number, i: number) => ({
        timestamp: ce.timestamp?.[i] ?? 0,
        spot: ce.spot?.[i] ?? 0,
        close: ce.close?.[i] ?? 0,
        high: ce.high?.[i] ?? 0,
        low: ce.low?.[i] ?? 0,
        open: ce.open?.[i] ?? 0,
        volume: ce.volume?.[i] ?? 0,
      }));

      const peBars: IntraDayBar[] = pe.close.map((_: number, i: number) => ({
        timestamp: pe.timestamp?.[i] ?? 0,
        spot: pe.spot?.[i] ?? 0,
        close: pe.close?.[i] ?? 0,
        high: pe.high?.[i] ?? 0,
        low: pe.low?.[i] ?? 0,
        open: pe.open?.[i] ?? 0,
        volume: pe.volume?.[i] ?? 0,
      }));

      const orbCandles = btInterval === "5" ? 3 : btInterval === "15" ? 1 : 1;
      const results = runAllTimeStrategies(ceBars, peBars, index, Number(btInterval), orbCandles, 3);

      setBtResults(results);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Backtest failed");
    } finally {
      setBtLoading(false);
    }
  }, [dataAccount, index, btPeriod, btInterval]);

  // Evaluate signals when spot or levels change
  useEffect(() => {
    if (spot > 0 && levels.pivot > 0) {
      const newSignals = evaluateSignals(levels, spot, strategies, session.phase, index);
      setSignals(newSignals);
    }
  }, [spot, levels, strategies, session.phase, index]);

  // Auto-refresh during market hours
  useEffect(() => {
    if (!isLive) return;
    const id = setInterval(() => {
      if (isMarketOpen()) fetchLevels();
    }, 30_000);
    return () => clearInterval(id);
  }, [isLive, fetchLevels]);

  // Strategy toggle
  const toggleStrategy = (id: string) => {
    setStrategies(prev => prev.map(s => s.id === id ? { ...s, enabled: !s.enabled } : s));
  };

  const enabledCount = strategies.filter(s => s.enabled).length;
  const buySignals = signals.filter(s => s.action === "BUY_CE" || s.action === "BUY_PE");
  const noTradeSignals = signals.filter(s => s.action === "NO_TRADE");
  const gap = levels.todayOpen && levels.pdc ? getGapType(levels.todayOpen, levels.pdc) : null;

  return (
    <div className="p-6 space-y-4 min-h-full grid-pattern">

      {/* Header with Live Clock */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Timer className="h-5 w-5 text-primary" />
            Time-Based Trading
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {enabledCount} strategies active | {signals.length} signals | {buySignals.length} trade setups
          </p>
        </div>

        {/* Live Clock */}
        <div className="text-right">
          <p className="text-2xl font-extrabold font-mono text-foreground">
            {now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
          </p>
          <p className={cn("text-xs font-bold", session.color)}>
            {session.label} — {session.timeLeft}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-end gap-3 flex-wrap">
        <div>
          <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">Index</label>
          <div className="flex rounded-xl border border-border/50 overflow-hidden">
            {(Object.keys(INDEX_META) as IndexKey[]).map(k => (
              <button key={k} onClick={() => setIndex(k)}
                className={cn("px-4 py-2 text-sm font-medium transition-all",
                  index === k ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground")}>
                {INDEX_META[k].label}
              </button>
            ))}
          </div>
        </div>

        {/* PDH/PDL/PDC overrides */}
        <div className="flex gap-2">
          {[
            { label: "PDH", val: manualPDH, set: setManualPDH, placeholder: levels.pdh || "Auto" },
            { label: "PDL", val: manualPDL, set: setManualPDL, placeholder: levels.pdl || "Auto" },
            { label: "PDC", val: manualPDC, set: setManualPDC, placeholder: levels.pdc || "Auto" },
          ].map(f => (
            <div key={f.label} className="space-y-1">
              <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{f.label}</label>
              <input type="number" value={f.val || ""} placeholder={String(f.placeholder)}
                onChange={e => f.set(Number(e.target.value))}
                className="w-24 rounded-lg border border-border/50 bg-background px-2 py-2 text-xs font-mono focus:outline-none focus:border-primary/50" />
            </div>
          ))}
        </div>

        <button onClick={() => setShowStrategies(v => !v)}
          className={cn("flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-medium border transition-all",
            showStrategies ? "bg-amber-500/15 text-amber-400 border-amber-500/30" : "border-border/50 text-muted-foreground hover:text-foreground")}>
          <Gauge className="h-3.5 w-3.5" /> Strategies ({enabledCount}/{strategies.length})
        </button>

        <button onClick={fetchLevels} disabled={loading}
          className="flex items-center gap-2 rounded-xl border border-border/50 px-3 py-2.5 text-xs text-muted-foreground hover:text-foreground transition-all disabled:opacity-40">
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} /> Refresh
        </button>

        <button onClick={() => setIsLive(v => !v)}
          className={cn("flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white transition-all",
            isLive ? "bg-red-500 hover:bg-red-600" : "hover:shadow-lg hover:-translate-y-0.5")}
          style={!isLive ? { background: "linear-gradient(135deg, #10b981, #059669)" } : undefined}>
          {isLive ? <><Pause className="h-3.5 w-3.5" /> Stop</> : <><Play className="h-3.5 w-3.5" /> Go Live (30s)</>}
        </button>

        {spot > 0 && (
          <div className="ml-auto">
            <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground block">Spot</label>
            <p className="text-lg font-extrabold font-mono text-foreground">{fmtNum(spot)}</p>
          </div>
        )}
      </div>

      {/* Strategy toggles panel */}
      {showStrategies && (
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.03] p-5">
          <h3 className="text-xs font-bold text-amber-400 uppercase tracking-widest mb-4">Strategy Conditions</h3>
          <div className="space-y-4">
            {Object.entries(CATEGORY_META).map(([cat, meta]) => {
              const catStrategies = strategies.filter(s => s.category === cat);
              const Icon = meta.icon;
              return (
                <div key={cat}>
                  <div className="flex items-center gap-2 mb-2">
                    <Icon className={cn("h-3.5 w-3.5", meta.color)} />
                    <span className={cn("text-[10px] font-bold uppercase tracking-widest", meta.color)}>{meta.label}</span>
                  </div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {catStrategies.map(s => (
                      <button key={s.id} onClick={() => toggleStrategy(s.id)}
                        className={cn(
                          "flex items-start gap-2 rounded-lg border p-2.5 text-left transition-all",
                          s.enabled ? "border-primary/30 bg-primary/[0.05]" : "border-border/30 bg-transparent opacity-50 hover:opacity-75",
                        )}>
                        {s.enabled ? <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" /> : <XCircle className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />}
                        <div>
                          <p className="text-[10px] font-semibold text-foreground">{s.name}</p>
                          <p className="text-[9px] text-muted-foreground leading-snug">{s.description}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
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

      {spot > 0 && (
        <>
          {/* ── Session + Gap Status ─────────────────────────────────────── */}
          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
            <div className={cn("rounded-2xl border p-3.5", session.phase === "POWER_HOUR" ? "border-violet-500/30 bg-violet-500/[0.06]" : "border-border/50 bg-card")}>
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Session</p>
              <p className={cn("text-sm font-bold", session.color)}>{session.label}</p>
              <p className="text-[10px] text-muted-foreground">{session.timeLeft}</p>
            </div>
            {gap && (
              <div className={cn("rounded-2xl border p-3.5",
                gap.type === "GAP_UP" ? "border-emerald-500/20 bg-emerald-500/[0.04]" :
                gap.type === "GAP_DOWN" ? "border-red-500/20 bg-red-500/[0.04]" : "border-border/50 bg-card")}>
                <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Gap</p>
                <p className={cn("text-sm font-bold",
                  gap.type === "GAP_UP" ? "text-emerald-400" : gap.type === "GAP_DOWN" ? "text-red-400" : "text-muted-foreground")}>
                  {gap.type.replace("_", " ")} {gap.pct !== 0 && `(${gap.pct > 0 ? "+" : ""}${gap.pct.toFixed(2)}%)`}
                </p>
              </div>
            )}
            <div className="rounded-2xl border border-border/50 bg-card p-3.5">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Signals</p>
              <p className="text-sm font-bold text-foreground">{buySignals.length} setups</p>
              {noTradeSignals.length > 0 && <p className="text-[10px] text-amber-400">{noTradeSignals.length} warnings</p>}
            </div>
            <div className="rounded-2xl border border-border/50 bg-card p-3.5">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">ORB Range</p>
              <p className="text-sm font-bold font-mono text-foreground">
                {levels.orbHigh > 0 ? `${fmtNum(levels.orbLow)} — ${fmtNum(levels.orbHigh)}` : "Forming..."}
              </p>
            </div>
            <div className="rounded-2xl border border-border/50 bg-card p-3.5">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">VWAP</p>
              <p className={cn("text-sm font-bold font-mono", spot > levels.vwap ? "text-emerald-400" : "text-red-400")}>
                {levels.vwap > 0 ? fmtNum(levels.vwap) : "—"}
              </p>
              <p className="text-[10px] text-muted-foreground">{spot > levels.vwap ? "Above — Bullish" : "Below — Bearish"}</p>
            </div>
            <div className="rounded-2xl border border-border/50 bg-card p-3.5">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">PDH / PDL</p>
              <p className="text-[10px] font-mono">
                <span className="text-red-400">{fmtNum(levels.pdh)}</span>
                <span className="text-muted-foreground"> / </span>
                <span className="text-emerald-400">{fmtNum(levels.pdl)}</span>
              </p>
            </div>
          </div>

          {/* ── Key Levels Bar ────────────────────────────────────────────── */}
          <div className="rounded-2xl border border-border/50 bg-card p-4">
            <div className="flex items-center gap-2 mb-3">
              <Crosshair className="h-4 w-4 text-primary" />
              <h3 className="text-xs font-bold text-foreground uppercase tracking-widest">Key Levels</h3>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-2">
              {[
                { label: "R3", value: levels.r3, color: "text-red-500" },
                { label: "R2", value: levels.r2, color: "text-red-400" },
                { label: "R1", value: levels.r1, color: "text-red-300" },
                { label: "PDH", value: levels.pdh, color: "text-red-400" },
                { label: "ORB H", value: levels.orbHigh, color: "text-cyan-400" },
                { label: "Pivot", value: levels.pivot, color: "text-blue-400" },
                { label: "VWAP", value: levels.vwap, color: "text-orange-400" },
                { label: "ORB L", value: levels.orbLow, color: "text-cyan-400" },
                { label: "PDL", value: levels.pdl, color: "text-emerald-400" },
                { label: "S1", value: levels.s1, color: "text-emerald-300" },
                { label: "S2", value: levels.s2, color: "text-emerald-400" },
                { label: "S3", value: levels.s3, color: "text-emerald-500" },
              ].map(lv => (
                <div key={lv.label} className="text-center">
                  <p className="text-[8px] font-bold uppercase text-muted-foreground">{lv.label}</p>
                  <p className={cn("text-xs font-bold font-mono", lv.color)}>{lv.value > 0 ? fmtNum(lv.value) : "—"}</p>
                </div>
              ))}
            </div>
          </div>

          {/* ── Active Signals ────────────────────────────────────────────── */}
          <div className="rounded-2xl border border-border/50 bg-card p-5">
            <div className="flex items-center gap-2 mb-4">
              <Bell className="h-4 w-4 text-primary" />
              <h3 className="text-xs font-bold text-foreground uppercase tracking-widest">Active Signals</h3>
              {isLive && <span className="flex items-center gap-1 text-[10px] text-emerald-400"><Radio className="h-2.5 w-2.5 animate-pulse" /> Live</span>}
              <span className="ml-auto text-[10px] text-muted-foreground">{signals.length} signals from {enabledCount} active strategies</span>
            </div>

            {signals.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No signals currently active. Conditions not met or market closed.</p>
            ) : (
              <div className="space-y-2">
                {signals.map((s, i) => {
                  const meta = ACTION_META[s.action];
                  return (
                    <div key={i} className={cn("rounded-xl border p-4 transition-all",
                      s.action === "NO_TRADE" ? "border-amber-500/15 bg-amber-500/[0.02]" :
                      s.action === "BUY_CE" ? "border-emerald-500/15 bg-emerald-500/[0.02]" :
                      s.action === "BUY_PE" ? "border-red-500/15 bg-red-500/[0.02]" :
                      "border-border/30 bg-white/[0.01]",
                    )}>
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className={cn("inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold", meta.bg, meta.color)}>
                          {s.action.includes("BUY") ? <ArrowUp className="h-3 w-3" /> :
                           s.action.includes("SELL") ? <ArrowDown className="h-3 w-3" /> :
                           <Minus className="h-3 w-3" />}
                          {meta.label}
                        </span>
                        <span className="text-sm font-bold text-foreground">{s.strategy}</span>
                        {s.strike !== "—" && <span className="text-xs font-mono text-muted-foreground">{s.strike}</span>}
                        <span className={cn("text-[10px] font-bold rounded-full px-2 py-0.5",
                          s.strength === "STRONG" ? "bg-primary/15 text-primary" :
                          s.strength === "MODERATE" ? "bg-amber-500/15 text-amber-400" :
                          "bg-white/10 text-muted-foreground")}>
                          {s.strength}
                        </span>
                        <span className="ml-auto text-[10px] text-muted-foreground">
                          {s.time.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>

                      <p className="text-[11px] text-muted-foreground mt-2">{s.reasoning}</p>

                      {s.entry !== "—" && (
                        <div className="flex items-center gap-4 mt-2 text-[10px]">
                          <span className="text-muted-foreground">Entry: <span className="font-mono text-foreground font-bold">{s.entry}</span></span>
                          <span className="text-muted-foreground">SL: <span className="font-mono text-red-400 font-bold">{s.stoploss}</span></span>
                          <span className="text-muted-foreground">Target: <span className="font-mono text-emerald-400 font-bold">{s.target}</span></span>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {s.conditions.map((c, ci) => (
                          <span key={ci} className="inline-flex items-center gap-1 rounded bg-white/[0.05] px-1.5 py-0.5 text-[9px] text-muted-foreground">
                            <CheckCircle2 className="h-2.5 w-2.5 text-emerald-400" /> {c}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* ── Time Window Guide ─────────────────────────────────────────── */}
          <div className="rounded-2xl border border-border/50 bg-card p-5">
            <div className="flex items-center gap-2 mb-4">
              <Clock className="h-4 w-4 text-primary" />
              <h3 className="text-xs font-bold text-foreground uppercase tracking-widest">Trading Session Timeline</h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {[
                { time: "9:15-9:30", label: "Opening", action: "NO TRADE — Let ORB form", color: "bg-amber-500/10 border-amber-500/20", active: session.phase === "OPENING" },
                { time: "9:30-10:00", label: "Trend Setup", action: "ORB breakout + First candle", color: "bg-cyan-500/10 border-cyan-500/20", active: session.phase === "OPENING" },
                { time: "10:00-11:30", label: "Morning", action: "Ride trend, add on pullbacks", color: "bg-emerald-500/10 border-emerald-500/20", active: session.phase === "MORNING_TREND" },
                { time: "11:30-13:00", label: "Lunch", action: "Avoid or reduce size", color: "bg-white/5 border-border/30", active: session.phase === "LUNCH" },
                { time: "13:00-14:00", label: "Afternoon", action: "Watch for reversal setups", color: "bg-blue-500/10 border-blue-500/20", active: session.phase === "AFTERNOON" },
                { time: "14:00-15:00", label: "Power Hour", action: "Strongest moves, full size", color: "bg-violet-500/10 border-violet-500/20", active: session.phase === "POWER_HOUR" },
                { time: "15:00-15:30", label: "Closing", action: "Theta decay, exit positions", color: "bg-red-500/10 border-red-500/20", active: session.phase === "CLOSING" },
              ].map(w => (
                <div key={w.time} className={cn("rounded-xl border p-3 transition-all", w.color, w.active && "ring-2 ring-primary/30")}>
                  <p className="text-[10px] font-bold font-mono text-foreground">{w.time}</p>
                  <p className="text-[10px] font-bold text-foreground mt-1">{w.label}</p>
                  <p className="text-[9px] text-muted-foreground mt-0.5">{w.action}</p>
                  {w.active && <p className="text-[8px] text-primary font-bold mt-1">CURRENT SESSION</p>}
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ── Backtest Section ──────────────────────────────────────────── */}
      <div className="rounded-2xl border border-violet-500/20 bg-violet-500/[0.03] p-5">
        <div className="flex items-center gap-3 flex-wrap">
          <FlaskConical className="h-5 w-5 text-violet-400" />
          <h3 className="text-sm font-bold text-foreground">Backtest Time Strategies</h3>

          <div className="flex items-center gap-2 ml-auto flex-wrap">
            {/* Period */}
            <div className="flex rounded-lg border border-border/50 overflow-hidden">
              {[
                { key: "1m", label: "1M" }, { key: "3m", label: "3M" },
                { key: "6m", label: "6M" }, { key: "1y", label: "1Y" },
              ].map(p => (
                <button key={p.key} onClick={() => setBtPeriod(p.key)}
                  className={cn("px-2.5 py-1.5 text-[10px] font-medium transition-all",
                    btPeriod === p.key ? "bg-violet-500/15 text-violet-400" : "text-muted-foreground hover:text-foreground")}>
                  {p.label}
                </button>
              ))}
            </div>

            {/* Interval */}
            <div className="flex rounded-lg border border-border/50 overflow-hidden">
              {[
                { key: "5", label: "5m" }, { key: "15", label: "15m" },
              ].map(i => (
                <button key={i.key} onClick={() => setBtInterval(i.key)}
                  className={cn("px-2.5 py-1.5 text-[10px] font-medium transition-all",
                    btInterval === i.key ? "bg-violet-500/15 text-violet-400" : "text-muted-foreground hover:text-foreground")}>
                  {i.label}
                </button>
              ))}
            </div>

            <button onClick={runBacktest} disabled={btLoading || !dataAccount}
              className="flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-white transition-all hover:shadow-lg hover:-translate-y-0.5 disabled:opacity-40"
              style={{ background: "linear-gradient(135deg, hsl(270,80%,50%), hsl(250,80%,45%))" }}>
              {btLoading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <FlaskConical className="h-3.5 w-3.5" />}
              {btLoading ? "Running..." : "Run Backtest"}
            </button>
          </div>
        </div>

        {btLoading && (
          <div className="flex justify-center py-8">
            <div className="flex flex-col items-center gap-2">
              <div className="h-6 w-6 rounded-full border-2 border-violet-400/30 border-t-violet-400 animate-spin" />
              <p className="text-xs text-muted-foreground">Running {TIME_STRATEGIES.length} strategies on {btPeriod} of {btInterval}m data...</p>
            </div>
          </div>
        )}

        {/* Backtest Results */}
        {btResults.length > 0 && (
          <div className="mt-5 space-y-4">
            {/* Summary stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
              <div className="rounded-xl border border-border/40 bg-card p-3">
                <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Strategies</p>
                <p className="text-lg font-extrabold text-violet-400 font-mono">{btResults.length}</p>
              </div>
              <div className="rounded-xl border border-border/40 bg-card p-3">
                <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Profitable</p>
                <p className="text-lg font-extrabold text-emerald-400 font-mono">{btResults.filter(r => r.profitFactor > 1).length}</p>
              </div>
              <div className="rounded-xl border border-border/40 bg-card p-3">
                <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Best PF</p>
                <p className="text-lg font-extrabold text-emerald-400 font-mono">{btResults[0]?.profitFactor.toFixed(2) ?? "—"}</p>
              </div>
              <div className="rounded-xl border border-border/40 bg-card p-3">
                <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Avg Win Rate</p>
                <p className="text-lg font-extrabold text-amber-400 font-mono">
                  {(btResults.reduce((s, r) => s + r.winRate, 0) / btResults.length).toFixed(0)}%
                </p>
              </div>
              <div className="rounded-xl border border-border/40 bg-card p-3">
                <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Total P&L</p>
                <p className={cn("text-lg font-extrabold font-mono",
                  btResults.reduce((s, r) => s + r.totalPnl, 0) >= 0 ? "text-emerald-400" : "text-red-400")}>
                  {btResults.reduce((s, r) => s + r.totalPnl, 0) >= 0 ? "+" : ""}
                  {fmtNum(btResults.reduce((s, r) => s + r.totalPnl, 0))}
                </p>
              </div>
              <div className="rounded-xl border border-border/40 bg-card p-3">
                <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Total Trades</p>
                <p className="text-lg font-extrabold text-foreground font-mono">{btResults.reduce((s, r) => s + r.totalTrades, 0)}</p>
              </div>
            </div>

            {/* Strategy results table */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/30">
                    <th className="text-left py-2 px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Strategy</th>
                    <th className="text-center py-2 px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Dir</th>
                    <th className="text-right py-2 px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Trades</th>
                    <th className="text-right py-2 px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Win %</th>
                    <th className="text-right py-2 px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">PF</th>
                    <th className="text-right py-2 px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">P&L</th>
                    <th className="text-right py-2 px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Avg P&L</th>
                    <th className="text-right py-2 px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Max DD</th>
                    <th className="text-right py-2 px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Best</th>
                    <th className="text-right py-2 px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Worst</th>
                    <th className="text-right py-2 px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">W/L Streak</th>
                  </tr>
                </thead>
                <tbody>
                  {btResults.map(r => (
                    <>
                      <tr key={r.strategyId}
                        onClick={() => setBtExpandedId(btExpandedId === r.strategyId ? null : r.strategyId)}
                        className={cn("border-b border-border/10 hover:bg-accent/30 transition-colors cursor-pointer",
                          r.profitFactor > 1.5 && "bg-emerald-500/[0.03]",
                          r.profitFactor < 0.8 && "bg-red-500/[0.03]",
                        )}>
                        <td className="py-2.5 px-2">
                          <p className="text-xs font-semibold text-foreground">{r.strategyName}</p>
                          <p className="text-[9px] text-muted-foreground">{r.category} | {r.description.slice(0, 50)}...</p>
                        </td>
                        <td className={cn("py-2.5 px-2 text-center text-xs font-bold",
                          r.direction === "CE" ? "text-emerald-400" : "text-red-400")}>{r.direction}</td>
                        <td className="py-2.5 px-2 text-right text-xs font-mono text-foreground">{r.totalTrades}</td>
                        <td className={cn("py-2.5 px-2 text-right text-xs font-mono font-bold",
                          r.winRate >= 50 ? "text-emerald-400" : "text-red-400")}>{r.winRate.toFixed(0)}%</td>
                        <td className={cn("py-2.5 px-2 text-right text-xs font-mono font-bold",
                          r.profitFactor >= 1.5 ? "text-emerald-400" : r.profitFactor >= 1 ? "text-amber-400" : "text-red-400")}>
                          {r.profitFactor >= 100 ? "99+" : r.profitFactor.toFixed(2)}
                        </td>
                        <td className={cn("py-2.5 px-2 text-right text-xs font-mono font-bold",
                          r.totalPnl >= 0 ? "text-emerald-400" : "text-red-400")}>
                          {r.totalPnl >= 0 ? "+" : ""}{fmtNum(r.totalPnl)}
                        </td>
                        <td className={cn("py-2.5 px-2 text-right text-xs font-mono",
                          r.avgPnl >= 0 ? "text-emerald-400" : "text-red-400")}>{fmtNum(r.avgPnl)}</td>
                        <td className="py-2.5 px-2 text-right text-xs font-mono text-red-400">-{fmtNum(r.maxDrawdown)}</td>
                        <td className="py-2.5 px-2 text-right text-xs font-mono text-emerald-400">+{fmtNum(r.bestTrade)}</td>
                        <td className="py-2.5 px-2 text-right text-xs font-mono text-red-400">{fmtNum(r.worstTrade)}</td>
                        <td className="py-2.5 px-2 text-right text-xs font-mono text-foreground">
                          <span className="text-emerald-400">{r.maxConsWins}W</span> / <span className="text-red-400">{r.maxConsLosses}L</span>
                        </td>
                      </tr>
                      {/* Expanded trades */}
                      {btExpandedId === r.strategyId && (
                        <tr key={`${r.strategyId}-trades`}>
                          <td colSpan={11} className="p-0">
                            <div className="bg-accent/20 p-3 max-h-64 overflow-y-auto">
                              <table className="w-full text-[10px]">
                                <thead>
                                  <tr className="border-b border-border/20">
                                    <th className="py-1 px-1 text-left text-muted-foreground">Date</th>
                                    <th className="py-1 px-1 text-left text-muted-foreground">Entry</th>
                                    <th className="py-1 px-1 text-left text-muted-foreground">Exit</th>
                                    <th className="py-1 px-1 text-right text-muted-foreground">Premium In</th>
                                    <th className="py-1 px-1 text-right text-muted-foreground">Premium Out</th>
                                    <th className="py-1 px-1 text-right text-muted-foreground">P&L %</th>
                                    <th className="py-1 px-1 text-right text-muted-foreground">P&L</th>
                                    <th className="py-1 px-1 text-left text-muted-foreground">Exit Reason</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {r.trades.map((t, ti) => (
                                    <tr key={ti} className="border-b border-border/10">
                                      <td className="py-1 px-1 font-mono text-foreground">{t.date}</td>
                                      <td className="py-1 px-1 font-mono text-foreground">{t.entryTime}</td>
                                      <td className="py-1 px-1 font-mono text-foreground">{t.exitTime}</td>
                                      <td className="py-1 px-1 font-mono text-right">{t.entryPrice.toFixed(2)}</td>
                                      <td className="py-1 px-1 font-mono text-right">{t.exitPrice.toFixed(2)}</td>
                                      <td className={cn("py-1 px-1 font-mono text-right font-bold",
                                        t.pnlPct >= 0 ? "text-emerald-400" : "text-red-400")}>
                                        {t.pnlPct >= 0 ? "+" : ""}{t.pnlPct.toFixed(1)}%
                                      </td>
                                      <td className={cn("py-1 px-1 font-mono text-right font-bold",
                                        t.pnlAmount >= 0 ? "text-emerald-400" : "text-red-400")}>
                                        {t.pnlAmount >= 0 ? "+" : ""}{fmtNum(t.pnlAmount)}
                                      </td>
                                      <td className="py-1 px-1">
                                        <span className={cn("text-[9px] font-bold",
                                          t.exitReason === "TARGET" ? "text-emerald-400" :
                                          t.exitReason === "STOPLOSS" ? "text-red-400" : "text-muted-foreground")}>
                                          {t.exitReason}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {btResults.length === 0 && !btLoading && (
          <p className="text-xs text-muted-foreground mt-3">
            Select period and interval, then click Run Backtest. Tests all {TIME_STRATEGIES.length} time strategies on historical ATM option data.
          </p>
        )}
      </div>

      {/* Empty state */}
      {spot === 0 && !loading && !error && (
        <div className="flex flex-col items-center justify-center py-20">
          <Timer className="h-12 w-12 text-muted-foreground/20 mb-4" />
          <p className="text-base text-muted-foreground mb-1">Loading market data...</p>
          <p className="text-xs text-muted-foreground/60">Levels will populate automatically once data is fetched.</p>
        </div>
      )}
    </div>
  );
}
