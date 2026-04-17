/**
 * Pattern Definitions for AI Scanner — Options Buying
 *
 * KEY PRINCIPLE: Options (especially ATM) decay fast.
 * Targets must be tight (5-15%), exits quick (5-20 bars on 15m = 1-5 hours).
 * The edge comes from HIGH win rate at small targets, not big winners.
 *
 * Each pattern defines:
 *  - detect(i, ctx): checks if pattern triggers at bar i
 *  - targetPct: take profit at +X% premium gain
 *  - stopLossPct: cut loss at -X% premium loss
 *  - maxBars: max bars to hold (on 15m: 4 bars = 1 hour)
 */

import type { IndicatorContext } from "./backtest-engine";

export type PatternDirection = "CE" | "PE";
export type PatternCategory  = "trend" | "momentum" | "volatility" | "volume" | "price_action" | "iv" | "oi" | "time" | "combined" | "scalp";

export interface PatternDef {
  id:          string;
  name:        string;
  description: string;
  category:    PatternCategory;
  direction:   PatternDirection;
  detect:      (i: number, ctx: IndicatorContext) => boolean;
  targetPct:   number;
  stopLossPct: number;
  maxBars:     number;
}

function v(arr: (number | null)[] | undefined, i: number): number {
  return (arr?.[i] ?? NaN) as number;
}
function ok(arr: (number | null)[] | undefined, i: number): boolean {
  return arr !== undefined && arr[i] !== null && arr[i] !== undefined;
}

export const PATTERNS: PatternDef[] = [

  // ═══════════════════════════════════════════════════════════════════════════
  // SCALP PATTERNS (quick in, quick out — 5-10% target, 3-8 bars)
  // These have the best chance of profitability for option buying
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "scalp_ema9_bounce_ce", name: "EMA9 Bounce Scalp → CE",
    description: "Price touches EMA9 from above and bounces — quick bullish scalp",
    category: "scalp", direction: "CE", targetPct: 8, stopLossPct: 5, maxBars: 6,
    detect: (i, ctx) => ok(ctx.ema9, i) && ok(ctx.ema9, i - 1) && i > 1
      && ctx.spotLow[i] <= v(ctx.ema9, i) * 1.001  // touched or pierced EMA9
      && ctx.spot[i] > v(ctx.ema9, i)               // closed above
      && ctx.spot[i] > ctx.spotOpen[i]              // green candle
      && ctx.spot[i - 1] > v(ctx.ema9, i - 1),     // was above before (uptrend)
  },
  {
    id: "scalp_ema9_bounce_pe", name: "EMA9 Rejection Scalp → PE",
    description: "Price touches EMA9 from below and rejects — quick bearish scalp",
    category: "scalp", direction: "PE", targetPct: 8, stopLossPct: 5, maxBars: 6,
    detect: (i, ctx) => ok(ctx.ema9, i) && ok(ctx.ema9, i - 1) && i > 1
      && ctx.spotHigh[i] >= v(ctx.ema9, i) * 0.999
      && ctx.spot[i] < v(ctx.ema9, i)
      && ctx.spot[i] < ctx.spotOpen[i]
      && ctx.spot[i - 1] < v(ctx.ema9, i - 1),
  },
  {
    id: "scalp_3_green_bars_ce", name: "3 Green Bars Momentum → CE",
    description: "3 consecutive green candles — ride the momentum",
    category: "scalp", direction: "CE", targetPct: 6, stopLossPct: 4, maxBars: 4,
    detect: (i, ctx) => i >= 3
      && ctx.spot[i] > ctx.spotOpen[i]
      && ctx.spot[i - 1] > ctx.spotOpen[i - 1]
      && ctx.spot[i - 2] > ctx.spotOpen[i - 2]
      && ctx.spot[i] > ctx.spot[i - 1],  // each close higher
  },
  {
    id: "scalp_3_red_bars_pe", name: "3 Red Bars Momentum → PE",
    description: "3 consecutive red candles — ride the fall",
    category: "scalp", direction: "PE", targetPct: 6, stopLossPct: 4, maxBars: 4,
    detect: (i, ctx) => i >= 3
      && ctx.spot[i] < ctx.spotOpen[i]
      && ctx.spot[i - 1] < ctx.spotOpen[i - 1]
      && ctx.spot[i - 2] < ctx.spotOpen[i - 2]
      && ctx.spot[i] < ctx.spot[i - 1],
  },
  {
    id: "scalp_vwap_reclaim_ce", name: "VWAP Reclaim Scalp → CE",
    description: "Price reclaims VWAP from below — institutional support",
    category: "scalp", direction: "CE", targetPct: 7, stopLossPct: 5, maxBars: 6,
    detect: (i, ctx) => ok(ctx.ema20, i) && i > 1
      && ctx.spot[i - 1] < v(ctx.ema20, i - 1)  // was below (using EMA20 as VWAP proxy)
      && ctx.spot[i] > v(ctx.ema20, i)            // now above
      && ctx.spot[i] > ctx.spotOpen[i],
  },
  {
    id: "scalp_vwap_reject_pe", name: "VWAP Rejection Scalp → PE",
    description: "Price fails at VWAP from above — institutional resistance",
    category: "scalp", direction: "PE", targetPct: 7, stopLossPct: 5, maxBars: 6,
    detect: (i, ctx) => ok(ctx.ema20, i) && i > 1
      && ctx.spot[i - 1] > v(ctx.ema20, i - 1)
      && ctx.spot[i] < v(ctx.ema20, i)
      && ctx.spot[i] < ctx.spotOpen[i],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // TREND PATTERNS (slightly wider targets, but still fast)
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "ema9_cross_above_ema20_ce", name: "EMA 9/20 Bullish Cross → CE",
    description: "EMA 9 crosses above EMA 20 — trend turning bullish",
    category: "trend", direction: "CE", targetPct: 10, stopLossPct: 7, maxBars: 12,
    detect: (i, ctx) => ok(ctx.ema9, i) && ok(ctx.ema9, i - 1) && ok(ctx.ema20, i) && ok(ctx.ema20, i - 1)
      && v(ctx.ema9, i) > v(ctx.ema20, i) && v(ctx.ema9, i - 1) <= v(ctx.ema20, i - 1),
  },
  {
    id: "ema9_cross_below_ema20_pe", name: "EMA 9/20 Bearish Cross → PE",
    description: "EMA 9 crosses below EMA 20 — trend turning bearish",
    category: "trend", direction: "PE", targetPct: 10, stopLossPct: 7, maxBars: 12,
    detect: (i, ctx) => ok(ctx.ema9, i) && ok(ctx.ema9, i - 1) && ok(ctx.ema20, i) && ok(ctx.ema20, i - 1)
      && v(ctx.ema9, i) < v(ctx.ema20, i) && v(ctx.ema9, i - 1) >= v(ctx.ema20, i - 1),
  },
  {
    id: "supertrend_flip_ce", name: "SuperTrend Bullish Flip → CE",
    description: "SuperTrend flips bullish — trend confirmed",
    category: "trend", direction: "CE", targetPct: 12, stopLossPct: 8, maxBars: 16,
    detect: (i, ctx) => ok(ctx.stDir, i) && ok(ctx.stDir, i - 1)
      && v(ctx.stDir, i) === 1 && v(ctx.stDir, i - 1) === -1,
  },
  {
    id: "supertrend_flip_pe", name: "SuperTrend Bearish Flip → PE",
    description: "SuperTrend flips bearish — trend confirmed",
    category: "trend", direction: "PE", targetPct: 12, stopLossPct: 8, maxBars: 16,
    detect: (i, ctx) => ok(ctx.stDir, i) && ok(ctx.stDir, i - 1)
      && v(ctx.stDir, i) === -1 && v(ctx.stDir, i - 1) === 1,
  },
  {
    id: "price_above_emas_ce", name: "Price Above EMA9 > EMA20 → CE",
    description: "Aligned uptrend: close > EMA9 > EMA20",
    category: "trend", direction: "CE", targetPct: 8, stopLossPct: 5, maxBars: 8,
    detect: (i, ctx) => ok(ctx.ema9, i) && ok(ctx.ema20, i)
      && ctx.spot[i] > v(ctx.ema9, i) && v(ctx.ema9, i) > v(ctx.ema20, i)
      && ctx.spot[i] > ctx.spotOpen[i],  // current bar is green
  },
  {
    id: "price_below_emas_pe", name: "Price Below EMA9 < EMA20 → PE",
    description: "Aligned downtrend: close < EMA9 < EMA20",
    category: "trend", direction: "PE", targetPct: 8, stopLossPct: 5, maxBars: 8,
    detect: (i, ctx) => ok(ctx.ema9, i) && ok(ctx.ema20, i)
      && ctx.spot[i] < v(ctx.ema9, i) && v(ctx.ema9, i) < v(ctx.ema20, i)
      && ctx.spot[i] < ctx.spotOpen[i],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // MOMENTUM PATTERNS (RSI, MACD — quick reversals)
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "rsi_oversold_bounce_ce", name: "RSI Oversold Bounce → CE",
    description: "RSI crosses above 30 — oversold bounce for quick scalp",
    category: "momentum", direction: "CE", targetPct: 8, stopLossPct: 5, maxBars: 8,
    detect: (i, ctx) => ok(ctx.rsi, i) && ok(ctx.rsi, i - 1)
      && v(ctx.rsi, i) > 30 && v(ctx.rsi, i - 1) <= 30,
  },
  {
    id: "rsi_overbought_drop_pe", name: "RSI Overbought Reversal → PE",
    description: "RSI crosses below 70 — overbought reversal",
    category: "momentum", direction: "PE", targetPct: 8, stopLossPct: 5, maxBars: 8,
    detect: (i, ctx) => ok(ctx.rsi, i) && ok(ctx.rsi, i - 1)
      && v(ctx.rsi, i) < 70 && v(ctx.rsi, i - 1) >= 70,
  },
  {
    id: "rsi_deep_oversold_ce", name: "RSI Deep Oversold (<25) → CE",
    description: "RSI drops below 25 and bounces — extreme fear, quick bounce",
    category: "momentum", direction: "CE", targetPct: 10, stopLossPct: 6, maxBars: 8,
    detect: (i, ctx) => ok(ctx.rsi, i) && ok(ctx.rsi, i - 1) && v(ctx.rsi, i) > 25 && v(ctx.rsi, i - 1) <= 25,
  },
  {
    id: "macd_bullish_cross_ce", name: "MACD Bullish Cross → CE",
    description: "MACD crosses above signal — momentum shifting bullish",
    category: "momentum", direction: "CE", targetPct: 10, stopLossPct: 7, maxBars: 12,
    detect: (i, ctx) => ok(ctx.macd, i) && ok(ctx.macd, i - 1) && ok(ctx.macdSignal, i) && ok(ctx.macdSignal, i - 1)
      && v(ctx.macd, i) > v(ctx.macdSignal, i) && v(ctx.macd, i - 1) <= v(ctx.macdSignal, i - 1),
  },
  {
    id: "macd_bearish_cross_pe", name: "MACD Bearish Cross → PE",
    description: "MACD crosses below signal — momentum shifting bearish",
    category: "momentum", direction: "PE", targetPct: 10, stopLossPct: 7, maxBars: 12,
    detect: (i, ctx) => ok(ctx.macd, i) && ok(ctx.macd, i - 1) && ok(ctx.macdSignal, i) && ok(ctx.macdSignal, i - 1)
      && v(ctx.macd, i) < v(ctx.macdSignal, i) && v(ctx.macd, i - 1) >= v(ctx.macdSignal, i - 1),
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // VOLATILITY PATTERNS (breakouts — slightly wider targets)
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "bb_squeeze_breakout_up_ce", name: "Bollinger Squeeze Breakout Up → CE",
    description: "BB width at 20-bar low + price breaks above upper band",
    category: "volatility", direction: "CE", targetPct: 12, stopLossPct: 7, maxBars: 10,
    detect: (i, ctx) => {
      if (!ok(ctx.bbWidth, i) || !ok(ctx.bbUpper, i) || i < 20) return false;
      let minW = Infinity;
      for (let j = i - 20; j < i; j++) if (ok(ctx.bbWidth, j) && v(ctx.bbWidth, j) < minW) minW = v(ctx.bbWidth, j);
      return v(ctx.bbWidth, i - 1) <= minW * 1.1 && ctx.spot[i] > v(ctx.bbUpper, i);
    },
  },
  {
    id: "bb_squeeze_breakout_down_pe", name: "Bollinger Squeeze Breakout Down → PE",
    description: "BB width at 20-bar low + price breaks below lower band",
    category: "volatility", direction: "PE", targetPct: 12, stopLossPct: 7, maxBars: 10,
    detect: (i, ctx) => {
      if (!ok(ctx.bbWidth, i) || !ok(ctx.bbLower, i) || i < 20) return false;
      let minW = Infinity;
      for (let j = i - 20; j < i; j++) if (ok(ctx.bbWidth, j) && v(ctx.bbWidth, j) < minW) minW = v(ctx.bbWidth, j);
      return v(ctx.bbWidth, i - 1) <= minW * 1.1 && ctx.spot[i] < v(ctx.bbLower, i);
    },
  },
  {
    id: "atr_expansion_green_ce", name: "ATR Expansion + Green → CE",
    description: "ATR spikes >50% above average with bullish candle — breakout move",
    category: "volatility", direction: "CE", targetPct: 10, stopLossPct: 6, maxBars: 6,
    detect: (i, ctx) => {
      if (!ok(ctx.atr, i) || i < 5) return false;
      let avg = 0; for (let j = i - 5; j < i; j++) avg += ok(ctx.atr, j) ? v(ctx.atr, j) : 0; avg /= 5;
      return v(ctx.atr, i) > avg * 1.5 && ctx.spot[i] > ctx.spotOpen[i];
    },
  },
  {
    id: "atr_expansion_red_pe", name: "ATR Expansion + Red → PE",
    description: "ATR spikes >50% with bearish candle — breakdown move",
    category: "volatility", direction: "PE", targetPct: 10, stopLossPct: 6, maxBars: 6,
    detect: (i, ctx) => {
      if (!ok(ctx.atr, i) || i < 5) return false;
      let avg = 0; for (let j = i - 5; j < i; j++) avg += ok(ctx.atr, j) ? v(ctx.atr, j) : 0; avg /= 5;
      return v(ctx.atr, i) > avg * 1.5 && ctx.spot[i] < ctx.spotOpen[i];
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // VOLUME PATTERNS
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "vol_spike_green_ce", name: "Volume Spike + Green → CE",
    description: "Volume >2x average + green candle — institutional buying",
    category: "volume", direction: "CE", targetPct: 8, stopLossPct: 5, maxBars: 6,
    detect: (i, ctx) => {
      if (i < 20 || !ctx.spotVol) return false;
      let avg = 0; for (let j = i - 20; j < i; j++) avg += ctx.spotVol[j] ?? 0; avg /= 20;
      return (ctx.spotVol[i] ?? 0) > avg * 2 && ctx.spot[i] > ctx.spotOpen[i];
    },
  },
  {
    id: "vol_spike_red_pe", name: "Volume Spike + Red → PE",
    description: "Volume >2x average + red candle — institutional selling",
    category: "volume", direction: "PE", targetPct: 8, stopLossPct: 5, maxBars: 6,
    detect: (i, ctx) => {
      if (i < 20 || !ctx.spotVol) return false;
      let avg = 0; for (let j = i - 20; j < i; j++) avg += ctx.spotVol[j] ?? 0; avg /= 20;
      return (ctx.spotVol[i] ?? 0) > avg * 2 && ctx.spot[i] < ctx.spotOpen[i];
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // PRICE ACTION PATTERNS
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "engulfing_bullish_ce", name: "Bullish Engulfing → CE",
    description: "Green candle engulfs previous red — reversal pattern",
    category: "price_action", direction: "CE", targetPct: 8, stopLossPct: 5, maxBars: 6,
    detect: (i, ctx) => i > 0
      && ctx.spotOpen[i - 1] > ctx.spot[i - 1]
      && ctx.spot[i] > ctx.spotOpen[i]
      && ctx.spotOpen[i] <= ctx.spot[i - 1]
      && ctx.spot[i] >= ctx.spotOpen[i - 1],
  },
  {
    id: "engulfing_bearish_pe", name: "Bearish Engulfing → PE",
    description: "Red candle engulfs previous green — reversal pattern",
    category: "price_action", direction: "PE", targetPct: 8, stopLossPct: 5, maxBars: 6,
    detect: (i, ctx) => i > 0
      && ctx.spotOpen[i - 1] < ctx.spot[i - 1]
      && ctx.spot[i] < ctx.spotOpen[i]
      && ctx.spotOpen[i] >= ctx.spot[i - 1]
      && ctx.spot[i] <= ctx.spotOpen[i - 1],
  },
  {
    id: "gap_up_hold_ce", name: "Gap Up + Hold → CE",
    description: "Opens >0.3% above previous close and holds green",
    category: "price_action", direction: "CE", targetPct: 7, stopLossPct: 4, maxBars: 5,
    detect: (i, ctx) => i > 0
      && ctx.spotOpen[i] > ctx.spot[i - 1] * 1.003
      && ctx.spot[i] > ctx.spotOpen[i],
  },
  {
    id: "gap_down_hold_pe", name: "Gap Down + Hold → PE",
    description: "Opens >0.3% below previous close and continues red",
    category: "price_action", direction: "PE", targetPct: 7, stopLossPct: 4, maxBars: 5,
    detect: (i, ctx) => i > 0
      && ctx.spotOpen[i] < ctx.spot[i - 1] * 0.997
      && ctx.spot[i] < ctx.spotOpen[i],
  },
  {
    id: "donchian_breakout_up_ce", name: "20-Bar High Breakout → CE",
    description: "Price breaks above 20-bar high — new high breakout",
    category: "price_action", direction: "CE", targetPct: 10, stopLossPct: 6, maxBars: 8,
    detect: (i, ctx) => ok(ctx.donchianUpper, i - 1) && i > 0
      && ctx.spot[i] > v(ctx.donchianUpper, i - 1) && ctx.spot[i - 1] <= v(ctx.donchianUpper, i - 1),
  },
  {
    id: "donchian_breakout_down_pe", name: "20-Bar Low Breakdown → PE",
    description: "Price breaks below 20-bar low — new low breakdown",
    category: "price_action", direction: "PE", targetPct: 10, stopLossPct: 6, maxBars: 8,
    detect: (i, ctx) => ok(ctx.donchianLower, i - 1) && i > 0
      && ctx.spot[i] < v(ctx.donchianLower, i - 1) && ctx.spot[i - 1] >= v(ctx.donchianLower, i - 1),
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // OI PATTERNS (option-specific)
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "oi_buildup_price_up_ce", name: "Long Buildup (OI↑ + Price↑) → CE",
    description: "OI rising + price rising = new longs being created",
    category: "oi", direction: "CE", targetPct: 8, stopLossPct: 5, maxBars: 8,
    detect: (i, ctx) => {
      if (!ctx.oi || i < 3) return false;
      return (ctx.oi[i] ?? 0) > (ctx.oi[i - 3] ?? 0) && ctx.spot[i] > ctx.spot[i - 3];
    },
  },
  {
    id: "oi_buildup_price_down_pe", name: "Short Buildup (OI↑ + Price↓) → PE",
    description: "OI rising + price falling = new shorts being created",
    category: "oi", direction: "PE", targetPct: 8, stopLossPct: 5, maxBars: 8,
    detect: (i, ctx) => {
      if (!ctx.oi || i < 3) return false;
      return (ctx.oi[i] ?? 0) > (ctx.oi[i - 3] ?? 0) && ctx.spot[i] < ctx.spot[i - 3];
    },
  },
  {
    id: "short_covering_ce", name: "Short Covering (OI↓ + Price↑) → CE",
    description: "OI dropping + price rising = shorts covering, bullish",
    category: "oi", direction: "CE", targetPct: 7, stopLossPct: 5, maxBars: 6,
    detect: (i, ctx) => {
      if (!ctx.oi || i < 3) return false;
      return (ctx.oi[i] ?? 0) < (ctx.oi[i - 3] ?? 0) && ctx.spot[i] > ctx.spot[i - 3];
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // COMBINED MULTI-FACTOR (highest conviction — tighter risk)
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "st_macd_aligned_ce", name: "SuperTrend + MACD Aligned → CE",
    description: "SuperTrend bullish + MACD above signal — dual confirmation",
    category: "combined", direction: "CE", targetPct: 10, stopLossPct: 6, maxBars: 10,
    detect: (i, ctx) => ok(ctx.stDir, i) && ok(ctx.macd, i) && ok(ctx.macdSignal, i)
      && v(ctx.stDir, i) === 1 && v(ctx.macd, i) > v(ctx.macdSignal, i)
      && ctx.spot[i] > ctx.spotOpen[i],
  },
  {
    id: "st_macd_aligned_pe", name: "SuperTrend + MACD Aligned → PE",
    description: "SuperTrend bearish + MACD below signal — dual confirmation",
    category: "combined", direction: "PE", targetPct: 10, stopLossPct: 6, maxBars: 10,
    detect: (i, ctx) => ok(ctx.stDir, i) && ok(ctx.macd, i) && ok(ctx.macdSignal, i)
      && v(ctx.stDir, i) === -1 && v(ctx.macd, i) < v(ctx.macdSignal, i)
      && ctx.spot[i] < ctx.spotOpen[i],
  },
  {
    id: "rsi_ema_vol_ce", name: "RSI + EMA + Volume → CE",
    description: "RSI bouncing from 30-45 + above EMA20 + volume spike",
    category: "combined", direction: "CE", targetPct: 10, stopLossPct: 6, maxBars: 8,
    detect: (i, ctx) => {
      if (!ok(ctx.rsi, i) || !ok(ctx.ema20, i) || !ctx.spotVol || i < 20) return false;
      let avg = 0; for (let j = i - 20; j < i; j++) avg += ctx.spotVol[j] ?? 0; avg /= 20;
      return v(ctx.rsi, i) > 30 && v(ctx.rsi, i) < 50
        && ctx.spot[i] > v(ctx.ema20, i)
        && (ctx.spotVol[i] ?? 0) > avg * 1.5;
    },
  },
  {
    id: "bb_rsi_oversold_ce", name: "Lower BB + RSI <30 → CE",
    description: "Price at lower Bollinger + RSI oversold — mean reversion",
    category: "combined", direction: "CE", targetPct: 8, stopLossPct: 5, maxBars: 8,
    detect: (i, ctx) => ok(ctx.bbLower, i) && ok(ctx.rsi, i)
      && ctx.spot[i] <= v(ctx.bbLower, i) * 1.003 && v(ctx.rsi, i) < 30,
  },
  {
    id: "bb_rsi_overbought_pe", name: "Upper BB + RSI >70 → PE",
    description: "Price at upper Bollinger + RSI overbought — mean reversion",
    category: "combined", direction: "PE", targetPct: 8, stopLossPct: 5, maxBars: 8,
    detect: (i, ctx) => ok(ctx.bbUpper, i) && ok(ctx.rsi, i)
      && ctx.spot[i] >= v(ctx.bbUpper, i) * 0.997 && v(ctx.rsi, i) > 70,
  },
  {
    id: "ema_cross_vol_ce", name: "EMA Cross + Volume Surge → CE",
    description: "EMA9 crosses EMA20 + volume >1.5x avg — confirmed breakout",
    category: "combined", direction: "CE", targetPct: 10, stopLossPct: 6, maxBars: 10,
    detect: (i, ctx) => {
      if (!ok(ctx.ema9, i) || !ok(ctx.ema9, i - 1) || !ok(ctx.ema20, i) || !ok(ctx.ema20, i - 1) || !ctx.spotVol || i < 20) return false;
      let avg = 0; for (let j = i - 20; j < i; j++) avg += ctx.spotVol[j] ?? 0; avg /= 20;
      return v(ctx.ema9, i) > v(ctx.ema20, i) && v(ctx.ema9, i - 1) <= v(ctx.ema20, i - 1) && (ctx.spotVol[i] ?? 0) > avg * 1.5;
    },
  },
];

export function getPatternsByCategory(category: PatternCategory): PatternDef[] {
  return PATTERNS.filter(p => p.category === category);
}

export function getPatternsByDirection(direction: PatternDirection): PatternDef[] {
  return PATTERNS.filter(p => p.direction === direction);
}
