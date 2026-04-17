// ── Types ──────────────────────────────────────────────────────────────────────

export interface OHLCBar {
  open:  number; high: number; low: number; close: number;
  volume: number; timestamp: number;
}

export interface PivotLevels {
  pp: number; r1: number; r2: number; r3: number;
  s1: number; s2: number; s3: number;
}

export interface SuperTrendResult {
  value:     (number | null)[];
  direction: (1 | -1 | null)[];   // 1 = bullish, -1 = bearish
}

export interface IndicatorSeries {
  ema9:    (number | null)[];
  ema20:   (number | null)[];
  ema50:   (number | null)[];
  ema200:  (number | null)[];
  vwap:    (number | null)[];
  stValue: (number | null)[];
  stDir:   (1 | -1 | null)[];
  pivot:   (PivotLevels | null)[];
  fib:     (PivotLevels | null)[];
}

export interface IndicatorConfig {
  ema9:       boolean;
  ema20:      boolean;
  ema50:      boolean;
  ema200:     boolean;
  vwap:       boolean;
  superTrend: boolean;
  stPeriod:   number;
  stMult:     number;
  pivotType:  "NONE" | "STANDARD" | "FIBONACCI";
  isIntraday: boolean;   // true for any sub-daily interval
}

export const DEFAULT_IND_CONFIG: IndicatorConfig = {
  ema9: true, ema20: true, ema50: false, ema200: false,
  vwap: false,
  superTrend: true, stPeriod: 7, stMult: 3,
  pivotType: "STANDARD",
  isIntraday: false,
};

// ── Helpers ────────────────────────────────────────────────────────────────────

function barDate(b: OHLCBar): string {
  return new Date(b.timestamp * 1000).toISOString().split("T")[0];
}

// ── EMA ────────────────────────────────────────────────────────────────────────

export function calcEMA(closes: number[], period: number): (number | null)[] {
  if (closes.length < period) return closes.map(() => null);
  const k   = 2 / (period + 1);
  const out: (number | null)[] = Array(period - 1).fill(null);
  let   ema = closes.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out.push(ema);
  for (let i = period; i < closes.length; i++) {
    ema = closes[i] * k + ema * (1 - k);
    out.push(ema);
  }
  return out;
}

// ── ATR (Wilder smoothing) ─────────────────────────────────────────────────────

function calcATR(bars: OHLCBar[], period: number): (number | null)[] {
  const trs = bars.map((b, i) => {
    if (i === 0) return b.high - b.low;
    const pc = bars[i - 1].close;
    return Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc));
  });
  const out: (number | null)[] = Array(period - 1).fill(null);
  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out.push(atr);
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
    out.push(atr);
  }
  return out;
}

// ── SuperTrend ─────────────────────────────────────────────────────────────────

export function calcSuperTrend(bars: OHLCBar[], period = 7, mult = 3): SuperTrendResult {
  const atrs  = calcATR(bars, period);
  const value: (number | null)[] = [];
  const direction: (1 | -1 | null)[] = [];
  const fub: number[] = [];
  const flb: number[] = [];

  for (let i = 0; i < bars.length; i++) {
    const atr = atrs[i];
    if (atr === null) {
      fub.push(0); flb.push(0); value.push(null); direction.push(null);
      continue;
    }
    const hl2    = (bars[i].high + bars[i].low) / 2;
    const bub    = hl2 + mult * atr;
    const blb    = hl2 - mult * atr;
    const prevFUB = fub.at(-1) ?? bub;
    const prevFLB = flb.at(-1) ?? blb;
    const prevClose = i > 0 ? bars[i - 1].close : bars[i].close;

    const curFUB = (bub < prevFUB || prevClose > prevFUB) ? bub : prevFUB;
    const curFLB = (blb > prevFLB || prevClose < prevFLB) ? blb : prevFLB;
    fub.push(curFUB); flb.push(curFLB);

    const prevDir = direction.at(-1);
    let dir: 1 | -1;
    let st: number;
    if (prevDir === null) {
      dir = bars[i].close > hl2 ? 1 : -1;
      st  = dir === 1 ? curFLB : curFUB;
    } else if (prevDir === 1) {
      dir = bars[i].close >= curFLB ? 1 : -1;
      st  = dir === 1 ? curFLB : curFUB;
    } else {
      dir = bars[i].close <= curFUB ? -1 : 1;
      st  = dir === -1 ? curFUB : curFLB;
    }
    value.push(st); direction.push(dir);
  }
  return { value, direction };
}

// ── VWAP ───────────────────────────────────────────────────────────────────────
// Intraday: resets at the start of each trading session (day).
// Daily: cumulative from the first bar.

export function calcVWAP(bars: OHLCBar[], isIntraday: boolean): (number | null)[] {
  let cumTPV = 0, cumVol = 0, lastDate = "";
  return bars.map(b => {
    if (isIntraday) {
      const d = barDate(b);
      if (d !== lastDate) { cumTPV = 0; cumVol = 0; lastDate = d; }
    }
    const tp  = (b.high + b.low + b.close) / 3;
    const vol = b.volume || 1;
    cumTPV += tp * vol;
    cumVol += vol;
    return cumVol > 0 ? cumTPV / cumVol : null;
  });
}

// ── Pivot helpers ──────────────────────────────────────────────────────────────

function standardFromHLC(h: number, l: number, c: number): PivotLevels {
  const pp    = (h + l + c) / 3;
  const range = h - l;
  return { pp, r1: 2*pp-l, r2: pp+range, r3: h+2*(pp-l), s1: 2*pp-h, s2: pp-range, s3: l-2*(h-pp) };
}

function fibFromHLC(h: number, l: number, c: number): PivotLevels {
  const pp    = (h + l + c) / 3;
  const range = h - l;
  return {
    pp,
    r1: pp + 0.382 * range, r2: pp + 0.618 * range, r3: pp + 1.000 * range,
    s1: pp - 0.382 * range, s2: pp - 0.618 * range, s3: pp - 1.000 * range,
  };
}

// ── Build per-session daily map (for intraday pivot calc) ──────────────────────

function buildDailySessionMap(bars: OHLCBar[]): Map<string, { h: number; l: number; c: number }> {
  const map = new Map<string, { h: number; l: number; c: number }>();
  for (const b of bars) {
    const d  = barDate(b);
    const ex = map.get(d);
    if (!ex) map.set(d, { h: b.high, l: b.low, c: b.close });
    else { ex.h = Math.max(ex.h, b.high); ex.l = Math.min(ex.l, b.low); ex.c = b.close; }
  }
  return map;
}

// ── Standard Pivot Points ─────────────────────────────────────────────────────
// Daily:   previous bar's H/L/C.
// Intraday:previous session's (day's) H/L/C — constant for all bars of the same day.

export function calcStandardPivots(bars: OHLCBar[], isIntraday: boolean): (PivotLevels | null)[] {
  if (!isIntraday) {
    return bars.map((_, i) => {
      if (i === 0) return null;
      const { high: h, low: l, close: c } = bars[i - 1];
      return standardFromHLC(h, l, c);
    });
  }
  const sessMap    = buildDailySessionMap(bars);
  const sortedDays = Array.from(sessMap.keys()).sort();
  return bars.map(b => {
    const d   = barDate(b);
    const idx = sortedDays.indexOf(d);
    if (idx <= 0) return null;
    const prev = sessMap.get(sortedDays[idx - 1])!;
    return standardFromHLC(prev.h, prev.l, prev.c);
  });
}

// ── Fibonacci Pivot Points ─────────────────────────────────────────────────────

export function calcFibPivots(bars: OHLCBar[], isIntraday: boolean): (PivotLevels | null)[] {
  if (!isIntraday) {
    return bars.map((_, i) => {
      if (i === 0) return null;
      const { high: h, low: l, close: c } = bars[i - 1];
      return fibFromHLC(h, l, c);
    });
  }
  const sessMap    = buildDailySessionMap(bars);
  const sortedDays = Array.from(sessMap.keys()).sort();
  return bars.map(b => {
    const d   = barDate(b);
    const idx = sortedDays.indexOf(d);
    if (idx <= 0) return null;
    const prev = sessMap.get(sortedDays[idx - 1])!;
    return fibFromHLC(prev.h, prev.l, prev.c);
  });
}

// ── Master compute ─────────────────────────────────────────────────────────────

export function computeIndicators(bars: OHLCBar[], cfg: IndicatorConfig): IndicatorSeries {
  const closes  = bars.map(b => b.close);
  const intra   = cfg.isIntraday;
  const st      = cfg.superTrend
    ? calcSuperTrend(bars, cfg.stPeriod, cfg.stMult)
    : { value: closes.map(() => null), direction: closes.map(() => null) as (1 | -1 | null)[] };
  const pivots  = cfg.pivotType === "STANDARD"  ? calcStandardPivots(bars, intra)
                : cfg.pivotType === "FIBONACCI"  ? calcFibPivots(bars, intra)
                : closes.map(() => null);
  const fibs    = cfg.pivotType === "FIBONACCI"  ? pivots : closes.map(() => null);

  return {
    ema9:    cfg.ema9    ? calcEMA(closes, 9)           : closes.map(() => null),
    ema20:   cfg.ema20   ? calcEMA(closes, 20)          : closes.map(() => null),
    ema50:   cfg.ema50   ? calcEMA(closes, 50)          : closes.map(() => null),
    ema200:  cfg.ema200  ? calcEMA(closes, 200)         : closes.map(() => null),
    vwap:    cfg.vwap    ? calcVWAP(bars, intra)        : closes.map(() => null),
    stValue: st.value,
    stDir:   st.direction,
    pivot:   cfg.pivotType === "STANDARD" ? pivots : closes.map(() => null),
    fib:     fibs,
  };
}

// ── API response → OHLCBar[] ───────────────────────────────────────────────────

export function barsFromApiResponse(res: {
  open: number[]; high: number[]; low: number[];
  close: number[]; volume?: number[]; timestamp: number[];
}): OHLCBar[] {
  return (res.timestamp ?? []).map((ts, i) => ({
    open:   res.open[i]     ?? 0,
    high:   res.high[i]     ?? 0,
    low:    res.low[i]      ?? 0,
    close:  res.close[i]    ?? 0,
    volume: res.volume?.[i] ?? 0,
    timestamp: ts,
  })).filter(b => b.open > 0);
}

// ── Unique session dates in a bar array ────────────────────────────────────────

export function sessionDates(bars: OHLCBar[]): string[] {
  const seen = new Set<string>();
  for (const b of bars) seen.add(barDate(b));
  return Array.from(seen).sort();
}
