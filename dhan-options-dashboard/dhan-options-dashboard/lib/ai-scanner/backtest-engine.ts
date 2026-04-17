/**
 * AI Pattern Backtest Engine
 *
 * Takes historical option data + indicator context, runs patterns,
 * tracks actual option P&L using real premiums.
 */

import type { PatternDef, PatternDirection } from "./patterns";
import { getLotSize } from "./historical-config";

// ── Types ────────────────────────────────────────────────────────────────────

export interface IndicatorContext {
  // Spot (underlying) data
  spot:         number[];
  spotOpen:     number[];
  spotHigh:     number[];
  spotLow:      number[];
  spotVol:      number[];
  timestamp:    number[];

  // Option data (CE or PE depending on pattern direction)
  optionClose:  number[];     // option premium close
  optionOpen?:  number[];
  optionHigh?:  number[];
  optionLow?:   number[];
  optionVol?:   number[];
  iv?:          number[];     // implied volatility
  oi?:          number[];     // open interest

  // Computed indicators on spot
  ema9:         (number | null)[];
  ema20:        (number | null)[];
  ema50:        (number | null)[];
  rsi:          (number | null)[];
  macd:         (number | null)[];
  macdSignal:   (number | null)[];
  macdHist:     (number | null)[];
  bbUpper:      (number | null)[];
  bbLower:      (number | null)[];
  bbWidth:      (number | null)[];
  atr:          (number | null)[];
  adx:          (number | null)[];
  plusDI:       (number | null)[];
  minusDI:      (number | null)[];
  stDir:        (number | null)[];  // 1 = bull, -1 = bear
  stValue:      (number | null)[];
  stochRSI:     (number | null)[];
  obv:          number[];
  donchianUpper: (number | null)[];
  donchianLower: (number | null)[];

  // Option-specific computed
  ivPercentile: (number | null)[];
  ivRank:       (number | null)[];
  oiChangeRate: (number | null)[];

  // Strike data from rolling option API
  strike?:      number[];     // actual strike price at each bar
}

export interface BacktestTrade {
  entryBar:     number;
  exitBar:      number;
  entryTime:    number;     // timestamp
  exitTime:     number;
  entryPrice:   number;     // option premium at entry
  exitPrice:    number;     // option premium at exit
  spotEntry:    number;
  spotExit:     number;
  strikePrice:  number;     // actual strike price used
  optionType:   string;     // "CE" or "PE"
  pnlPct:       number;     // (exit - entry) / entry * 100
  pnlAmount:    number;     // (exit - entry) * lotSize
  exitReason:   "TARGET" | "STOPLOSS" | "MAX_BARS" | "END_OF_DATA";
  barsHeld:     number;
}

export interface PatternResult {
  patternId:    string;
  patternName:  string;
  direction:    PatternDirection;
  category:     string;
  totalTrades:  number;
  wins:         number;
  losses:       number;
  winRate:      number;       // %
  avgWinPct:    number;
  avgLossPct:   number;
  profitFactor: number;
  totalPnl:     number;       // ₹ using correct lot sizes
  avgPnl:       number;
  maxDrawdown:  number;
  sharpeRatio:  number;
  trades:       BacktestTrade[];
  description:  string;
  targetPct:    number;
  stopLossPct:  number;
}

// ── Engine ───────────────────────────────────────────────────────────────────

export interface ExecutionConfig {
  exitEOD:         boolean;
  maxReEntries:    number;  // max trades per day per pattern (0 = unlimited)
  dailyWinLimit:   number;  // stop after N wins in a day (0 = off)
  dailyLossLimit:  number;  // stop after N losses in a day (0 = off)
  dailyProfitStop: number;  // stop after +₹X daily P&L (0 = off)
  dailyLossStop:   number;  // stop after -₹X daily loss (0 = off)
  trailingTarget:  boolean; // trail the target after partial profit
}

export const DEFAULT_EXEC_CONFIG: ExecutionConfig = {
  exitEOD: false, maxReEntries: 0, dailyWinLimit: 0, dailyLossLimit: 0,
  dailyProfitStop: 0, dailyLossStop: 0, trailingTarget: false,
};

export function runBacktest(
  pattern: PatternDef,
  ctx: IndicatorContext,
  index: string,
  execCfg: ExecutionConfig = DEFAULT_EXEC_CONFIG,
): PatternResult {
  const trades: BacktestTrade[] = [];
  const n = ctx.spot.length;
  let inTrade = false;
  let entryBar = 0;
  let entryPrice = 0;
  let spotEntry = 0;
  let entryStrike = 0;

  // ── Pre-compute expiry boundaries ──────────────────────────────────────
  // Detect where the rolling option data switches to a new expiry contract.
  // Signs of expiry roll:
  //   1. Strike price changes (most reliable)
  //   2. Premium jumps >100% in one bar (price goes from ~0 to new contract)
  //   3. Date changes AND premium changes dramatically
  const isExpiryRoll = new Set<number>();
  for (let i = 1; i < n; i++) {
    const prevStrike = ctx.strike?.[i - 1] ?? 0;
    const currStrike = ctx.strike?.[i] ?? 0;
    const prevClose  = ctx.optionClose[i - 1] ?? 0;
    const currClose  = ctx.optionClose[i] ?? 0;

    // Strike changed = definite expiry roll
    if (prevStrike > 0 && currStrike > 0 && prevStrike !== currStrike) {
      isExpiryRoll.add(i);
      continue;
    }

    // Premium jumped >200% or dropped >80% in one bar = likely roll
    if (prevClose > 1 && currClose > 1) {
      const changePct = Math.abs((currClose - prevClose) / prevClose) * 100;
      if (changePct > 200) {
        isExpiryRoll.add(i);
        continue;
      }
    }

    // Premium went from near-zero (<1) to significant (>50) = new contract
    if (prevClose < 1 && currClose > 50) {
      isExpiryRoll.add(i);
    }
  }

  // ── Daily tracking state ────────────────────────────────────────────────
  let currentDayStr = "";
  let dayTradeCount = 0;
  let dayWins = 0;
  let dayLosses = 0;
  let dayPnl = 0;
  let dayLocked = false;  // skip entries for rest of the day

  // Trailing target state
  let trailHigh = 0;

  function resetDayCounters(dayStr: string) {
    currentDayStr = dayStr;
    dayTradeCount = 0;
    dayWins = 0;
    dayLosses = 0;
    dayPnl = 0;
    dayLocked = false;
  }

  function recordDayTrade(pnlAmount: number) {
    dayTradeCount++;
    if (pnlAmount > 0) dayWins++;
    else dayLosses++;
    dayPnl += pnlAmount;

    // Check daily limits after each trade
    if (execCfg.dailyWinLimit > 0 && dayWins >= execCfg.dailyWinLimit) dayLocked = true;
    if (execCfg.dailyLossLimit > 0 && dayLosses >= execCfg.dailyLossLimit) dayLocked = true;
    if (execCfg.dailyProfitStop > 0 && dayPnl >= execCfg.dailyProfitStop) dayLocked = true;
    if (execCfg.dailyLossStop > 0 && dayPnl <= -execCfg.dailyLossStop) dayLocked = true;
  }

  // ── Main backtest loop ─────────────────────────────────────────────────
  for (let i = 1; i < n; i++) {

    // Track day boundaries for daily limits
    const barDay = new Date(ctx.timestamp[i] * 1000).toISOString().slice(0, 10);
    if (barDay !== currentDayStr) resetDayCounters(barDay);

    // Force-close any open trade at expiry boundary
    if (inTrade && isExpiryRoll.has(i)) {
      const exitPrice = ctx.optionClose[i - 1] ?? 0;
      if (exitPrice > 0) {
        const pnlPct = ((exitPrice - entryPrice) / entryPrice) * 100;
        const date = new Date(ctx.timestamp[entryBar] * 1000).toISOString().slice(0, 10);
        const lotSize = getLotSize(index, date);
        const pnlAmount = (exitPrice - entryPrice) * lotSize;

        trades.push({
          entryBar, exitBar: i - 1,
          entryTime: ctx.timestamp[entryBar],
          exitTime: ctx.timestamp[i - 1],
          entryPrice, exitPrice,
          spotEntry, spotExit: ctx.spot[i - 1],
          strikePrice: entryStrike,
          optionType: pattern.direction === "CE" ? "CE" : "PE",
          pnlPct, pnlAmount,
          exitReason: "MAX_BARS",
          barsHeld: (i - 1) - entryBar,
        });
        recordDayTrade(pnlAmount);
      }
      inTrade = false;
    }

    if (!inTrade) {
      // Don't enter at an expiry roll bar
      if (isExpiryRoll.has(i)) continue;

      // Don't enter if day is locked (daily limits reached)
      if (dayLocked) continue;

      // Don't enter if max re-entries for the day reached
      if (execCfg.maxReEntries > 0 && dayTradeCount >= execCfg.maxReEntries) continue;

      // Check if pattern triggers
      try {
        if (pattern.detect(i, ctx) && ctx.optionClose[i] > 0) {
          inTrade = true;
          entryBar = i;
          entryPrice = ctx.optionClose[i];
          spotEntry = ctx.spot[i];
          entryStrike = ctx.strike?.[i] ?? Math.round(spotEntry / 50) * 50;
          trailHigh = entryPrice;
        }
      } catch {
        // Pattern detection error — skip this bar
      }
    } else {
      // Check exit conditions
      const currentPrice = ctx.optionClose[i];
      if (currentPrice <= 0) continue;

      const pnlPct = ((currentPrice - entryPrice) / entryPrice) * 100;
      const barsHeld = i - entryBar;

      // Update trailing high
      if (currentPrice > trailHigh) trailHigh = currentPrice;

      let exitReason: BacktestTrade["exitReason"] | null = null;

      // EOD exit: if entry and current bar are on different days, force close
      if (execCfg.exitEOD) {
        const entryDay = new Date(ctx.timestamp[entryBar] * 1000).getDate();
        const currentDay = new Date(ctx.timestamp[i] * 1000).getDate();
        if (entryDay !== currentDay) exitReason = "MAX_BARS";
      }

      // Trailing target: once price exceeds half the target, trail from the high
      if (!exitReason && execCfg.trailingTarget && pnlPct > pattern.targetPct * 0.5) {
        const trailPnlPct = ((currentPrice - trailHigh) / trailHigh) * 100;
        // Trail stop at 40% retracement from high
        if (trailPnlPct < -(pattern.targetPct * 0.4)) exitReason = "TARGET";
      }

      if (!exitReason && pnlPct >= pattern.targetPct) exitReason = "TARGET";
      else if (!exitReason && pnlPct <= -pattern.stopLossPct) exitReason = "STOPLOSS";
      else if (!exitReason && pattern.maxBars > 0 && barsHeld >= pattern.maxBars) exitReason = "MAX_BARS";
      else if (!exitReason && i === n - 1) exitReason = "END_OF_DATA";

      if (exitReason) {
        const date = new Date(ctx.timestamp[entryBar] * 1000).toISOString().slice(0, 10);
        const lotSize = getLotSize(index, date);
        const pnlAmount = (currentPrice - entryPrice) * lotSize;

        trades.push({
          entryBar, exitBar: i,
          entryTime: ctx.timestamp[entryBar],
          exitTime: ctx.timestamp[i],
          entryPrice, exitPrice: currentPrice,
          spotEntry, spotExit: ctx.spot[i],
          strikePrice: entryStrike,
          optionType: pattern.direction === "CE" ? "CE" : "PE",
          pnlPct, pnlAmount,
          exitReason, barsHeld,
        });

        recordDayTrade(pnlAmount);
        inTrade = false;
      }
    }
  }

  // Compute stats
  const wins    = trades.filter(t => t.pnlAmount > 0);
  const losses  = trades.filter(t => t.pnlAmount <= 0);
  const winRate = trades.length > 0 ? (wins.length / trades.length) * 100 : 0;
  const avgWinPct  = wins.length > 0 ? wins.reduce((s, t) => s + t.pnlPct, 0) / wins.length : 0;
  const avgLossPct = losses.length > 0 ? losses.reduce((s, t) => s + Math.abs(t.pnlPct), 0) / losses.length : 0;
  const totalPnl   = trades.reduce((s, t) => s + t.pnlAmount, 0);
  const avgPnl     = trades.length > 0 ? totalPnl / trades.length : 0;

  const grossWins   = wins.reduce((s, t) => s + t.pnlAmount, 0);
  const grossLosses = Math.abs(losses.reduce((s, t) => s + t.pnlAmount, 0));
  const profitFactor = grossLosses > 0 ? grossWins / grossLosses : grossWins > 0 ? 999 : 0;

  // Max drawdown
  let peak = 0, maxDD = 0, cumPnl = 0;
  for (const t of trades) {
    cumPnl += t.pnlAmount;
    if (cumPnl > peak) peak = cumPnl;
    const dd = peak - cumPnl;
    if (dd > maxDD) maxDD = dd;
  }

  // Sharpe ratio (annualized, assuming ~252 trading days)
  const returns = trades.map(t => t.pnlPct);
  const avgReturn = returns.length > 0 ? returns.reduce((s, r) => s + r, 0) / returns.length : 0;
  const stdDev = returns.length > 1
    ? Math.sqrt(returns.reduce((s, r) => s + (r - avgReturn) ** 2, 0) / (returns.length - 1))
    : 1;
  const sharpeRatio = stdDev > 0 ? (avgReturn / stdDev) * Math.sqrt(252 / Math.max(1, trades.length)) : 0;

  return {
    patternId:    pattern.id,
    patternName:  pattern.name,
    direction:    pattern.direction,
    category:     pattern.category,
    totalTrades:  trades.length,
    wins:         wins.length,
    losses:       losses.length,
    winRate,
    avgWinPct,
    avgLossPct,
    profitFactor,
    totalPnl:     Math.round(totalPnl),
    avgPnl:       Math.round(avgPnl),
    maxDrawdown:  Math.round(maxDD),
    sharpeRatio:  Math.round(sharpeRatio * 100) / 100,
    trades,
    description:  pattern.description,
    targetPct:    pattern.targetPct,
    stopLossPct:  pattern.stopLossPct,
  };
}

/** Run all patterns and return ranked results */
export function runAllPatterns(
  patterns: PatternDef[],
  ceCtx: IndicatorContext,
  peCtx: IndicatorContext,
  index: string,
  minTrades = 10,
  execCfg: ExecutionConfig = DEFAULT_EXEC_CONFIG,
): PatternResult[] {
  const results: PatternResult[] = [];

  for (const pattern of patterns) {
    const ctx = pattern.direction === "CE" ? ceCtx : peCtx;
    const result = runBacktest(pattern, ctx, index, execCfg);

    // Only include patterns with enough trades
    if (result.totalTrades >= minTrades) {
      results.push(result);
    }
  }

  // Sort by profit factor (descending)
  results.sort((a, b) => b.profitFactor - a.profitFactor);

  return results;
}

/** Build indicator context from raw data */
export function buildContext(
  spotData: { open: number[]; high: number[]; low: number[]; close: number[]; volume: number[]; timestamp: number[] },
  optionData: { open?: number[]; high?: number[]; low?: number[]; close: number[]; volume?: number[]; iv?: number[]; oi?: number[]; strike?: number[] },
): IndicatorContext {
  // Lazy import to avoid circular deps
  const ind = require("./indicators");

  const close = spotData.close;
  const high  = spotData.high;
  const low   = spotData.low;

  const ema9Arr    = ind.ema(close, 9);
  const ema20Arr   = ind.ema(close, 20);
  const ema50Arr   = ind.ema(close, 50);
  const rsiArr     = ind.rsi(close, 14);
  const macdResult = ind.macd(close, 12, 26, 9);
  const bbResult   = ind.bollinger(close, 20, 2);
  const atrArr     = ind.atr(high, low, close, 14);
  const adxResult  = ind.adx(high, low, close, 14);
  const stResult   = ind.superTrend(high, low, close, 7, 3);
  const stochArr   = ind.stochRSI(close, 14, 14);
  const obvArr     = ind.obv(close, spotData.volume);
  const donResult  = ind.donchian(high, low, 20);

  const ivPctArr = optionData.iv ? ind.ivPercentile(optionData.iv, 100) : new Array(close.length).fill(null);
  const ivRnkArr = optionData.iv ? ind.ivRank(optionData.iv, 100) : new Array(close.length).fill(null);
  const oiCrArr  = optionData.oi ? ind.oiChangeRate(optionData.oi, 5) : new Array(close.length).fill(null);

  return {
    spot:         close,
    spotOpen:     spotData.open,
    spotHigh:     high,
    spotLow:      low,
    spotVol:      spotData.volume,
    timestamp:    spotData.timestamp,
    optionClose:  optionData.close,
    optionOpen:   optionData.open,
    optionHigh:   optionData.high,
    optionLow:    optionData.low,
    optionVol:    optionData.volume,
    iv:           optionData.iv,
    oi:           optionData.oi,
    ema9:         ema9Arr,
    ema20:        ema20Arr,
    ema50:        ema50Arr,
    rsi:          rsiArr,
    macd:         macdResult.macd,
    macdSignal:   macdResult.signal,
    macdHist:     macdResult.histogram,
    bbUpper:      bbResult.upper,
    bbLower:      bbResult.lower,
    bbWidth:      bbResult.width,
    atr:          atrArr,
    adx:          adxResult.adx,
    plusDI:       adxResult.plusDI,
    minusDI:      adxResult.minusDI,
    stDir:        stResult.direction,
    stValue:      stResult.value,
    stochRSI:     stochArr,
    obv:          obvArr,
    donchianUpper: donResult.upper,
    donchianLower: donResult.lower,
    ivPercentile: ivPctArr,
    ivRank:       ivRnkArr,
    oiChangeRate: oiCrArr,
    strike:       optionData.strike,
  };
}
