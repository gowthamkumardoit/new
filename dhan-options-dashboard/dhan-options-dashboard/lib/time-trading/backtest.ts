/**
 * Time-Based Strategy Backtest Engine
 *
 * Processes intraday option data day-by-day:
 *   1. Compute each day's levels fresh (PDH/PDL/PDC from previous day, ORB, VWAP, pivots)
 *   2. Run strategy conditions within proper time windows
 *   3. Track entries/exits using real option premiums
 *   4. Aggregate daily P&L, win streaks, drawdowns per strategy
 */

import { getLotSize } from "../ai-scanner/historical-config";

// ── Types ───────────────────────────────────────────────────────────────────

export interface IntraDayBar {
  timestamp: number;   // unix seconds
  spot:      number;   // underlying price
  close:     number;   // option premium close
  high:      number;   // option premium high
  low:       number;   // option premium low
  open:      number;   // option premium open
  volume:    number;
}

export interface DayLevels {
  date:     string;
  pdh:      number;
  pdl:      number;
  pdc:      number;
  pivot:    number;
  r1: number; r2: number; r3: number;
  s1: number; s2: number; s3: number;
  orbHigh:  number;   // high of first N bars
  orbLow:   number;   // low of first N bars
  vwap:     number;   // running VWAP
  todayOpen: number;
  gap:      number;   // (open - pdc) / pdc * 100
  gapType:  "GAP_UP" | "GAP_DOWN" | "FLAT";
}

export type TimeStrategyId =
  | "orb_15_breakout" | "orb_15_breakdown"
  | "orb_5_breakout"  | "orb_5_breakdown"
  | "fc_bullish"      | "fc_bearish"
  | "pdh_breakout"    | "pdh_rejection"
  | "pdl_breakdown"   | "pdl_bounce"
  | "vwap_long"       | "vwap_short"
  | "pivot_bullish"   | "pivot_bearish"
  | "gap_and_go"      | "gap_fill"
  | "power_hour_trend";

export interface TimeStrategyDef {
  id:           TimeStrategyId;
  name:         string;
  category:     string;
  direction:    "CE" | "PE";
  description:  string;
  // Time window: which bars (minutes from 9:15) this strategy can trigger
  minTime:      number;   // minutes from 9:15 (0 = 9:15 AM)
  maxTime:      number;   // e.g., 375 = 3:30 PM
  // Target/SL in % of option premium
  targetPct:    number;
  stopLossPct:  number;
  maxBars:      number;   // max bars to hold (0 = until EOD)
  exitEOD:      boolean;  // force exit at 15:15
  detect:       (bar: number, bars: IntraDayBar[], levels: DayLevels, orbBars: number) => boolean;
}

export interface BacktestTrade {
  date:         string;
  strategy:     string;
  strategyId:   TimeStrategyId;
  direction:    "CE" | "PE";
  entryTime:    string;    // HH:MM
  exitTime:     string;
  entryPrice:   number;    // option premium
  exitPrice:    number;
  spotEntry:    number;
  spotExit:     number;
  pnlPct:       number;
  pnlAmount:    number;    // in ₹ (premium × lotSize)
  exitReason:   "TARGET" | "STOPLOSS" | "MAX_BARS" | "EOD" | "END_OF_DATA";
  barsHeld:     number;
}

export interface StrategyResult {
  strategyId:   TimeStrategyId;
  strategyName: string;
  category:     string;
  direction:    "CE" | "PE";
  totalTrades:  number;
  wins:         number;
  losses:       number;
  winRate:      number;
  avgWinPct:    number;
  avgLossPct:   number;
  profitFactor: number;
  totalPnl:     number;
  avgPnl:       number;
  maxDrawdown:  number;
  maxConsWins:  number;
  maxConsLosses: number;
  bestTrade:    number;
  worstTrade:   number;
  trades:       BacktestTrade[];
  targetPct:    number;
  stopLossPct:  number;
  description:  string;
}

export interface DailyPnL {
  date:         string;
  pnl:          number;
  trades:       number;
  wins:         number;
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function getTimeStr(ts: number): string {
  return new Date(ts * 1000).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function getMinutesFrom915(ts: number): number {
  const d = new Date(ts * 1000);
  return (d.getHours() * 60 + d.getMinutes()) - (9 * 60 + 15);
}

function getDateStr(ts: number): string {
  return new Date(ts * 1000).toISOString().slice(0, 10);
}

// ── Strategy Definitions ────────────────────────────────────────────────────

export const TIME_STRATEGIES: TimeStrategyDef[] = [
  // ── ORB 15-Min ──
  {
    id: "orb_15_breakout", name: "ORB 15m Breakout (CE)", category: "ORB",
    direction: "CE", description: "Buy CE when spot breaks above 15-min ORB high",
    minTime: 15, maxTime: 300, targetPct: 8, stopLossPct: 5, maxBars: 20, exitEOD: true,
    detect: (i, bars, levels) => {
      if (levels.orbHigh <= 0) return false;
      return bars[i].spot > levels.orbHigh && (i === 0 || bars[i - 1].spot <= levels.orbHigh);
    },
  },
  {
    id: "orb_15_breakdown", name: "ORB 15m Breakdown (PE)", category: "ORB",
    direction: "PE", description: "Buy PE when spot breaks below 15-min ORB low",
    minTime: 15, maxTime: 300, targetPct: 8, stopLossPct: 5, maxBars: 20, exitEOD: true,
    detect: (i, bars, levels) => {
      if (levels.orbLow <= 0) return false;
      return bars[i].spot < levels.orbLow && (i === 0 || bars[i - 1].spot >= levels.orbLow);
    },
  },
  // ── ORB 5-Min ──
  {
    id: "orb_5_breakout", name: "ORB 5m Scalp (CE)", category: "ORB",
    direction: "CE", description: "Buy CE on 5-min ORB breakout. Quick scalp.",
    minTime: 5, maxTime: 120, targetPct: 5, stopLossPct: 3, maxBars: 10, exitEOD: true,
    detect: (i, bars, levels, orbBars) => {
      if (orbBars < 1) return false;
      const orb5High = Math.max(...bars.slice(0, Math.min(orbBars, 1)).map(b => b.spot));
      return bars[i].spot > orb5High && (i === 0 || bars[i - 1].spot <= orb5High);
    },
  },
  {
    id: "orb_5_breakdown", name: "ORB 5m Scalp (PE)", category: "ORB",
    direction: "PE", description: "Buy PE on 5-min ORB breakdown. Quick scalp.",
    minTime: 5, maxTime: 120, targetPct: 5, stopLossPct: 3, maxBars: 10, exitEOD: true,
    detect: (i, bars, levels, orbBars) => {
      if (orbBars < 1) return false;
      const orb5Low = Math.min(...bars.slice(0, Math.min(orbBars, 1)).map(b => b.spot));
      return bars[i].spot < orb5Low && (i === 0 || bars[i - 1].spot >= orb5Low);
    },
  },
  // ── First Candle ──
  {
    id: "fc_bullish", name: "First Candle Bullish (CE)", category: "First Candle",
    direction: "CE", description: "First candle is bullish (close > open) → buy CE",
    minTime: 5, maxTime: 30, targetPct: 8, stopLossPct: 5, maxBars: 16, exitEOD: true,
    detect: (i, bars, levels) => {
      if (i !== 1) return false; // only trigger on 2nd bar (after 1st candle closes)
      return bars[0].spot < bars[0].spot; // always false placeholder — real logic below
    },
  },
  {
    id: "fc_bearish", name: "First Candle Bearish (PE)", category: "First Candle",
    direction: "PE", description: "First candle is bearish (close < open) → buy PE",
    minTime: 5, maxTime: 30, targetPct: 8, stopLossPct: 5, maxBars: 16, exitEOD: true,
    detect: (i, bars) => {
      if (i !== 1) return false;
      return bars[0].spot > bars[0].spot; // placeholder
    },
  },
  // ── PDH/PDL ──
  {
    id: "pdh_breakout", name: "PDH Breakout (CE)", category: "PDH/PDL",
    direction: "CE", description: "Spot breaks above previous day high → buy CE",
    minTime: 15, maxTime: 345, targetPct: 10, stopLossPct: 5, maxBars: 24, exitEOD: true,
    detect: (i, bars, levels) => {
      if (levels.pdh <= 0) return false;
      return bars[i].spot > levels.pdh && (i === 0 || bars[i - 1].spot <= levels.pdh);
    },
  },
  {
    id: "pdh_rejection", name: "PDH Rejection (PE)", category: "PDH/PDL",
    direction: "PE", description: "Spot touches PDH but fails to break → buy PE",
    minTime: 30, maxTime: 345, targetPct: 8, stopLossPct: 5, maxBars: 16, exitEOD: true,
    detect: (i, bars, levels) => {
      if (levels.pdh <= 0 || i < 2) return false;
      const step = (levels.pdh - levels.pdl) * 0.02;
      const touchedPDH = bars[i - 1].spot >= levels.pdh - step;
      const rejected = bars[i].spot < levels.pdh - step;
      return touchedPDH && rejected;
    },
  },
  {
    id: "pdl_breakdown", name: "PDL Breakdown (PE)", category: "PDH/PDL",
    direction: "PE", description: "Spot breaks below previous day low → buy PE",
    minTime: 15, maxTime: 345, targetPct: 10, stopLossPct: 5, maxBars: 24, exitEOD: true,
    detect: (i, bars, levels) => {
      if (levels.pdl <= 0) return false;
      return bars[i].spot < levels.pdl && (i === 0 || bars[i - 1].spot >= levels.pdl);
    },
  },
  {
    id: "pdl_bounce", name: "PDL Bounce (CE)", category: "PDH/PDL",
    direction: "CE", description: "Spot touches PDL but holds → buy CE",
    minTime: 30, maxTime: 345, targetPct: 8, stopLossPct: 5, maxBars: 16, exitEOD: true,
    detect: (i, bars, levels) => {
      if (levels.pdl <= 0 || i < 2) return false;
      const step = (levels.pdh - levels.pdl) * 0.02;
      const touchedPDL = bars[i - 1].spot <= levels.pdl + step;
      const bounced = bars[i].spot > levels.pdl + step;
      return touchedPDL && bounced;
    },
  },
  // ── VWAP ──
  {
    id: "vwap_long", name: "VWAP Cross Up (CE)", category: "VWAP",
    direction: "CE", description: "Spot crosses above VWAP → bullish, buy CE",
    minTime: 30, maxTime: 300, targetPct: 7, stopLossPct: 4, maxBars: 16, exitEOD: true,
    detect: (i, bars, levels) => {
      if (levels.vwap <= 0 || i < 1) return false;
      return bars[i].spot > levels.vwap && bars[i - 1].spot <= levels.vwap;
    },
  },
  {
    id: "vwap_short", name: "VWAP Cross Down (PE)", category: "VWAP",
    direction: "PE", description: "Spot crosses below VWAP → bearish, buy PE",
    minTime: 30, maxTime: 300, targetPct: 7, stopLossPct: 4, maxBars: 16, exitEOD: true,
    detect: (i, bars, levels) => {
      if (levels.vwap <= 0 || i < 1) return false;
      return bars[i].spot < levels.vwap && bars[i - 1].spot >= levels.vwap;
    },
  },
  // ── Pivot ──
  {
    id: "pivot_bullish", name: "Pivot Bullish (CE)", category: "Pivot",
    direction: "CE", description: "Opens above pivot, spot crosses above R1 → buy CE",
    minTime: 15, maxTime: 300, targetPct: 10, stopLossPct: 5, maxBars: 20, exitEOD: true,
    detect: (i, bars, levels) => {
      if (levels.r1 <= 0 || i < 1) return false;
      return levels.todayOpen > levels.pivot && bars[i].spot > levels.r1 && bars[i - 1].spot <= levels.r1;
    },
  },
  {
    id: "pivot_bearish", name: "Pivot Bearish (PE)", category: "Pivot",
    direction: "PE", description: "Opens below pivot, spot crosses below S1 → buy PE",
    minTime: 15, maxTime: 300, targetPct: 10, stopLossPct: 5, maxBars: 20, exitEOD: true,
    detect: (i, bars, levels) => {
      if (levels.s1 <= 0 || i < 1) return false;
      return levels.todayOpen < levels.pivot && bars[i].spot < levels.s1 && bars[i - 1].spot >= levels.s1;
    },
  },
  // ── Gap ──
  {
    id: "gap_and_go", name: "Gap & Go (CE/PE)", category: "Gap",
    direction: "CE", description: "Gap up holds after 15m → buy CE in gap direction",
    minTime: 15, maxTime: 120, targetPct: 8, stopLossPct: 4, maxBars: 16, exitEOD: true,
    detect: (i, bars, levels) => {
      if (levels.gapType !== "GAP_UP" || levels.gap < 0.3) return false;
      if (i < 3) return false; // wait at least 3 bars
      return bars[i].spot > levels.todayOpen && bars[i].spot > bars[0].spot;
    },
  },
  {
    id: "gap_fill", name: "Gap Fill Fade (PE/CE)", category: "Gap",
    direction: "PE", description: "Gap up starts filling → fade with PE",
    minTime: 15, maxTime: 120, targetPct: 8, stopLossPct: 4, maxBars: 16, exitEOD: true,
    detect: (i, bars, levels) => {
      if (levels.gapType !== "GAP_UP" || levels.gap < 0.3) return false;
      if (i < 3) return false;
      return bars[i].spot < levels.todayOpen && bars[i - 1].spot >= levels.todayOpen;
    },
  },
  // ── Power Hour ──
  {
    id: "power_hour_trend", name: "Power Hour Trend (CE/PE)", category: "Power Hour",
    direction: "CE", description: "After 14:00, trade in direction of day's trend with full size",
    minTime: 285, maxTime: 360, targetPct: 6, stopLossPct: 3, maxBars: 12, exitEOD: true,
    detect: (i, bars, levels) => {
      if (i < 3) return false;
      // Day is bullish if spot > VWAP and spot > open
      const bullish = bars[i].spot > levels.vwap && bars[i].spot > levels.todayOpen;
      // Momentum: last 3 bars trending up
      const momentum = bars[i].spot > bars[i - 1].spot && bars[i - 1].spot > bars[i - 2].spot;
      return bullish && momentum;
    },
  },
];

// Fix first candle detect functions (need access to first bar's open/close)
TIME_STRATEGIES.find(s => s.id === "fc_bullish")!.detect = (i, bars) => {
  if (i !== 1 || bars.length < 2) return false;
  // First bar: if spot moved up (close > open approximated by spot at bar 1 > spot at bar 0)
  return bars[1].spot > bars[0].spot;
};
TIME_STRATEGIES.find(s => s.id === "fc_bearish")!.detect = (i, bars) => {
  if (i !== 1 || bars.length < 2) return false;
  return bars[1].spot < bars[0].spot;
};

// ── Core Backtest Engine ────────────────────────────────────────────────────

export function runTimeBacktest(
  strategy: TimeStrategyDef,
  ceBars: IntraDayBar[],   // CE option data
  peBars: IntraDayBar[],   // PE option data
  indexName: string,
  interval: number,         // candle interval in minutes (5, 15)
  orbCandles: number,       // how many candles form the ORB (e.g., 3 for 15m = 45min ORB)
): StrategyResult {
  const trades: BacktestTrade[] = [];
  const optionBars = strategy.direction === "CE" ? ceBars : peBars;

  // Group bars by date
  const dayGroups = new Map<string, { bars: IntraDayBar[]; optBars: IntraDayBar[] }>();
  for (let i = 0; i < ceBars.length; i++) {
    const date = getDateStr(ceBars[i].timestamp);
    if (!dayGroups.has(date)) dayGroups.set(date, { bars: [], optBars: [] });
    const g = dayGroups.get(date)!;
    g.bars.push(ceBars[i]); // use CE bars for spot data (both have same spot)
    if (i < optionBars.length) g.optBars.push(optionBars[i]);
  }

  const dates = Array.from(dayGroups.keys()).sort();
  let prevDayHigh = 0, prevDayLow = Infinity, prevDayClose = 0;

  for (let d = 0; d < dates.length; d++) {
    const date = dates[d];
    const { bars, optBars } = dayGroups.get(date)!;
    if (bars.length < 3 || optBars.length < 3) {
      if (bars.length > 0) {
        prevDayHigh = Math.max(...bars.map(b => b.spot));
        prevDayLow = Math.min(...bars.map(b => b.spot));
        prevDayClose = bars[bars.length - 1].spot;
      }
      continue;
    }

    // Compute today's levels
    const todayOpen = bars[0].spot;
    const gap = prevDayClose > 0 ? ((todayOpen - prevDayClose) / prevDayClose) * 100 : 0;
    const gapType: DayLevels["gapType"] = gap > 0.2 ? "GAP_UP" : gap < -0.2 ? "GAP_DOWN" : "FLAT";

    const pivot = prevDayHigh > 0 ? (prevDayHigh + prevDayLow + prevDayClose) / 3 : 0;

    // ORB from first N candles
    const orbSlice = bars.slice(0, orbCandles);
    const orbHigh = orbSlice.length > 0 ? Math.max(...orbSlice.map(b => b.spot)) : 0;
    const orbLow = orbSlice.length > 0 ? Math.min(...orbSlice.map(b => b.spot)) : Infinity;

    // Running VWAP (cumulative avg of spot — simplified)
    let vwapSum = 0, vwapCount = 0;

    const levels: DayLevels = {
      date, pdh: prevDayHigh, pdl: prevDayLow, pdc: prevDayClose, pivot,
      r1: pivot ? (2 * pivot - prevDayLow) : 0,
      r2: pivot ? (pivot + (prevDayHigh - prevDayLow)) : 0,
      r3: pivot ? (prevDayHigh + 2 * (pivot - prevDayLow)) : 0,
      s1: pivot ? (2 * pivot - prevDayHigh) : 0,
      s2: pivot ? (pivot - (prevDayHigh - prevDayLow)) : 0,
      s3: pivot ? (prevDayLow - 2 * (prevDayHigh - pivot)) : 0,
      orbHigh, orbLow: orbLow === Infinity ? 0 : orbLow,
      vwap: 0, todayOpen, gap, gapType,
    };

    // Run strategy on each bar
    let inTrade = false;
    let entryBar = 0, entryPrice = 0, spotEntry = 0;

    for (let i = 0; i < bars.length; i++) {
      // Update running VWAP
      vwapSum += bars[i].spot;
      vwapCount++;
      levels.vwap = vwapSum / vwapCount;

      const minsFrom915 = getMinutesFrom915(bars[i].timestamp);

      if (!inTrade) {
        // Check time window
        if (minsFrom915 < strategy.minTime || minsFrom915 > strategy.maxTime) continue;
        // Skip if no previous day data (first day)
        if (d === 0 && (strategy.category === "PDH/PDL" || strategy.category === "Pivot" || strategy.category === "Gap")) continue;

        try {
          if (strategy.detect(i, bars, levels, orbCandles) && optBars[i]?.close > 0) {
            inTrade = true;
            entryBar = i;
            entryPrice = optBars[i].close;
            spotEntry = bars[i].spot;
          }
        } catch { /* skip */ }
      } else {
        const currentPrice = optBars[i]?.close;
        if (!currentPrice || currentPrice <= 0) continue;

        const pnlPct = ((currentPrice - entryPrice) / entryPrice) * 100;
        const barsHeld = i - entryBar;

        let exitReason: BacktestTrade["exitReason"] | null = null;

        // EOD exit at 15:15 (360 min from 9:15)
        if (strategy.exitEOD && minsFrom915 >= 360) exitReason = "EOD";
        if (!exitReason && pnlPct >= strategy.targetPct) exitReason = "TARGET";
        if (!exitReason && pnlPct <= -strategy.stopLossPct) exitReason = "STOPLOSS";
        if (!exitReason && strategy.maxBars > 0 && barsHeld >= strategy.maxBars) exitReason = "MAX_BARS";
        if (!exitReason && i === bars.length - 1) exitReason = "EOD";

        if (exitReason) {
          const lotSize = getLotSize(indexName, date);
          trades.push({
            date,
            strategy: strategy.name,
            strategyId: strategy.id,
            direction: strategy.direction,
            entryTime: getTimeStr(bars[entryBar].timestamp),
            exitTime: getTimeStr(bars[i].timestamp),
            entryPrice, exitPrice: currentPrice,
            spotEntry, spotExit: bars[i].spot,
            pnlPct, pnlAmount: Math.round((currentPrice - entryPrice) * lotSize),
            exitReason, barsHeld,
          });
          inTrade = false;
        }
      }
    }

    // Update previous day levels for next iteration
    if (bars.length > 0) {
      prevDayHigh = Math.max(...bars.map(b => b.spot));
      prevDayLow = Math.min(...bars.map(b => b.spot));
      prevDayClose = bars[bars.length - 1].spot;
    }
  }

  // Compute stats
  const wins = trades.filter(t => t.pnlAmount > 0);
  const losses = trades.filter(t => t.pnlAmount <= 0);
  const winRate = trades.length > 0 ? (wins.length / trades.length) * 100 : 0;
  const avgWinPct = wins.length > 0 ? wins.reduce((s, t) => s + t.pnlPct, 0) / wins.length : 0;
  const avgLossPct = losses.length > 0 ? losses.reduce((s, t) => s + Math.abs(t.pnlPct), 0) / losses.length : 0;
  const totalPnl = trades.reduce((s, t) => s + t.pnlAmount, 0);
  const avgPnl = trades.length > 0 ? totalPnl / trades.length : 0;

  const grossWins = wins.reduce((s, t) => s + t.pnlAmount, 0);
  const grossLosses = Math.abs(losses.reduce((s, t) => s + t.pnlAmount, 0));
  const profitFactor = grossLosses > 0 ? grossWins / grossLosses : grossWins > 0 ? 999 : 0;

  // Drawdown
  let peak = 0, maxDD = 0, cumPnl = 0;
  for (const t of trades) {
    cumPnl += t.pnlAmount;
    if (cumPnl > peak) peak = cumPnl;
    const dd = peak - cumPnl;
    if (dd > maxDD) maxDD = dd;
  }

  // Consecutive wins/losses
  let consW = 0, consL = 0, maxConsW = 0, maxConsL = 0;
  for (const t of trades) {
    if (t.pnlAmount > 0) { consW++; consL = 0; } else { consL++; consW = 0; }
    if (consW > maxConsW) maxConsW = consW;
    if (consL > maxConsL) maxConsL = consL;
  }

  const bestTrade = trades.length > 0 ? Math.max(...trades.map(t => t.pnlAmount)) : 0;
  const worstTrade = trades.length > 0 ? Math.min(...trades.map(t => t.pnlAmount)) : 0;

  return {
    strategyId: strategy.id,
    strategyName: strategy.name,
    category: strategy.category,
    direction: strategy.direction,
    totalTrades: trades.length,
    wins: wins.length,
    losses: losses.length,
    winRate, avgWinPct, avgLossPct, profitFactor,
    totalPnl: Math.round(totalPnl),
    avgPnl: Math.round(avgPnl),
    maxDrawdown: Math.round(maxDD),
    maxConsWins: maxConsW,
    maxConsLosses: maxConsL,
    bestTrade: Math.round(bestTrade),
    worstTrade: Math.round(worstTrade),
    trades,
    targetPct: strategy.targetPct,
    stopLossPct: strategy.stopLossPct,
    description: strategy.description,
  };
}

/** Run all time strategies and return ranked results */
export function runAllTimeStrategies(
  ceBars: IntraDayBar[],
  peBars: IntraDayBar[],
  indexName: string,
  interval: number,
  orbCandles: number,
  minTrades: number = 5,
  selectedIds?: TimeStrategyId[],
): StrategyResult[] {
  const strats = selectedIds
    ? TIME_STRATEGIES.filter(s => selectedIds.includes(s.id))
    : TIME_STRATEGIES;

  const results: StrategyResult[] = [];

  for (const strategy of strats) {
    const result = runTimeBacktest(strategy, ceBars, peBars, indexName, interval, orbCandles);
    if (result.totalTrades >= minTrades) {
      results.push(result);
    }
  }

  results.sort((a, b) => b.profitFactor - a.profitFactor);
  return results;
}

/** Compute daily P&L aggregation */
export function computeDailyPnL(trades: BacktestTrade[]): DailyPnL[] {
  const dayMap = new Map<string, DailyPnL>();
  for (const t of trades) {
    if (!dayMap.has(t.date)) dayMap.set(t.date, { date: t.date, pnl: 0, trades: 0, wins: 0 });
    const d = dayMap.get(t.date)!;
    d.pnl += t.pnlAmount;
    d.trades++;
    if (t.pnlAmount > 0) d.wins++;
  }
  return Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));
}
