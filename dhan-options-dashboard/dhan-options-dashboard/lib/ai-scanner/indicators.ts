/**
 * Technical Indicator Computation Engine
 * Pure TypeScript — no external dependencies.
 * All functions take arrays and return arrays of the same length (null-padded for warmup).
 */

// ── Moving Averages ──────────────────────────────────────────────────────────

export function sma(data: number[], period: number): (number | null)[] {
  const result: (number | null)[] = new Array(data.length).fill(null);
  for (let i = period - 1; i < data.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += data[j];
    result[i] = sum / period;
  }
  return result;
}

export function ema(data: number[], period: number): (number | null)[] {
  const result: (number | null)[] = new Array(data.length).fill(null);
  const k = 2 / (period + 1);
  // Seed with SMA
  let sum = 0;
  for (let i = 0; i < period && i < data.length; i++) sum += data[i];
  if (data.length < period) return result;
  result[period - 1] = sum / period;
  for (let i = period; i < data.length; i++) {
    result[i] = data[i] * k + (result[i - 1] as number) * (1 - k);
  }
  return result;
}

// ── RSI (Relative Strength Index) ────────────────────────────────────────────

export function rsi(close: number[], period = 14): (number | null)[] {
  const result: (number | null)[] = new Array(close.length).fill(null);
  if (close.length < period + 1) return result;

  let avgGain = 0, avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const change = close[i] - close[i - 1];
    if (change > 0) avgGain += change;
    else avgLoss += Math.abs(change);
  }
  avgGain /= period;
  avgLoss /= period;

  result[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < close.length; i++) {
    const change = close[i] - close[i - 1];
    avgGain = (avgGain * (period - 1) + (change > 0 ? change : 0)) / period;
    avgLoss = (avgLoss * (period - 1) + (change < 0 ? Math.abs(change) : 0)) / period;
    result[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return result;
}

// ── MACD ─────────────────────────────────────────────────────────────────────

export interface MACDResult {
  macd:      (number | null)[];
  signal:    (number | null)[];
  histogram: (number | null)[];
}

export function macd(close: number[], fast = 12, slow = 26, sig = 9): MACDResult {
  const emaFast = ema(close, fast);
  const emaSlow = ema(close, slow);
  const macdLine: (number | null)[] = new Array(close.length).fill(null);

  for (let i = 0; i < close.length; i++) {
    if (emaFast[i] !== null && emaSlow[i] !== null) {
      macdLine[i] = (emaFast[i] as number) - (emaSlow[i] as number);
    }
  }

  // Signal line = EMA of MACD
  const macdVals = macdLine.filter(v => v !== null) as number[];
  const signalEma = ema(macdVals, sig);

  const signal: (number | null)[] = new Array(close.length).fill(null);
  const histogram: (number | null)[] = new Array(close.length).fill(null);

  let idx = 0;
  for (let i = 0; i < close.length; i++) {
    if (macdLine[i] !== null) {
      signal[i] = signalEma[idx] ?? null;
      if (signal[i] !== null) {
        histogram[i] = (macdLine[i] as number) - (signal[i] as number);
      }
      idx++;
    }
  }

  return { macd: macdLine, signal, histogram };
}

// ── Bollinger Bands ──────────────────────────────────────────────────────────

export interface BollingerResult {
  upper:  (number | null)[];
  middle: (number | null)[];
  lower:  (number | null)[];
  width:  (number | null)[];  // bandwidth as percentage
}

export function bollinger(close: number[], period = 20, stdDev = 2): BollingerResult {
  const middle = sma(close, period);
  const upper:  (number | null)[] = new Array(close.length).fill(null);
  const lower:  (number | null)[] = new Array(close.length).fill(null);
  const width:  (number | null)[] = new Array(close.length).fill(null);

  for (let i = period - 1; i < close.length; i++) {
    const mid = middle[i] as number;
    let sumSq = 0;
    for (let j = i - period + 1; j <= i; j++) sumSq += (close[j] - mid) ** 2;
    const sd = Math.sqrt(sumSq / period);
    upper[i] = mid + stdDev * sd;
    lower[i] = mid - stdDev * sd;
    width[i] = mid > 0 ? ((upper[i] as number) - (lower[i] as number)) / mid * 100 : 0;
  }

  return { upper, middle, lower, width };
}

// ── ATR (Average True Range) ─────────────────────────────────────────────────

export function atr(high: number[], low: number[], close: number[], period = 14): (number | null)[] {
  const result: (number | null)[] = new Array(high.length).fill(null);
  if (high.length < 2) return result;

  // True Range
  const tr: number[] = [high[0] - low[0]];
  for (let i = 1; i < high.length; i++) {
    tr.push(Math.max(high[i] - low[i], Math.abs(high[i] - close[i - 1]), Math.abs(low[i] - close[i - 1])));
  }

  // ATR = EMA of TR
  if (tr.length < period) return result;
  let sum = 0;
  for (let i = 0; i < period; i++) sum += tr[i];
  result[period - 1] = sum / period;
  for (let i = period; i < tr.length; i++) {
    result[i] = ((result[i - 1] as number) * (period - 1) + tr[i]) / period;
  }
  return result;
}

// ── ADX (Average Directional Index) ──────────────────────────────────────────

export interface ADXResult {
  adx:      (number | null)[];
  plusDI:   (number | null)[];
  minusDI:  (number | null)[];
}

export function adx(high: number[], low: number[], close: number[], period = 14): ADXResult {
  const len = high.length;
  const result: ADXResult = {
    adx:     new Array(len).fill(null),
    plusDI:  new Array(len).fill(null),
    minusDI: new Array(len).fill(null),
  };
  if (len < period + 1) return result;

  const tr: number[] = [0];
  const plusDM: number[] = [0];
  const minusDM: number[] = [0];

  for (let i = 1; i < len; i++) {
    tr.push(Math.max(high[i] - low[i], Math.abs(high[i] - close[i - 1]), Math.abs(low[i] - close[i - 1])));
    const up = high[i] - high[i - 1];
    const down = low[i - 1] - low[i];
    plusDM.push(up > down && up > 0 ? up : 0);
    minusDM.push(down > up && down > 0 ? down : 0);
  }

  const smoothTR = ema(tr, period);
  const smoothPlusDM = ema(plusDM, period);
  const smoothMinusDM = ema(minusDM, period);

  const dx: number[] = [];
  for (let i = 0; i < len; i++) {
    if (smoothTR[i] && smoothPlusDM[i] !== null && smoothMinusDM[i] !== null && (smoothTR[i] as number) > 0) {
      const pdi = ((smoothPlusDM[i] as number) / (smoothTR[i] as number)) * 100;
      const mdi = ((smoothMinusDM[i] as number) / (smoothTR[i] as number)) * 100;
      result.plusDI[i] = pdi;
      result.minusDI[i] = mdi;
      dx.push(pdi + mdi > 0 ? Math.abs(pdi - mdi) / (pdi + mdi) * 100 : 0);
    } else {
      dx.push(0);
    }
  }

  const adxLine = ema(dx, period);
  for (let i = 0; i < len; i++) result.adx[i] = adxLine[i];

  return result;
}

// ── OBV (On-Balance Volume) ──────────────────────────────────────────────────

export function obv(close: number[], volume: number[]): number[] {
  const result = [0];
  for (let i = 1; i < close.length; i++) {
    if (close[i] > close[i - 1]) result.push(result[i - 1] + volume[i]);
    else if (close[i] < close[i - 1]) result.push(result[i - 1] - volume[i]);
    else result.push(result[i - 1]);
  }
  return result;
}

// ── SuperTrend ───────────────────────────────────────────────────────────────

export interface SuperTrendResult {
  value:     (number | null)[];
  direction: (1 | -1 | null)[];  // 1 = bullish, -1 = bearish
}

export function superTrend(high: number[], low: number[], close: number[], period = 7, multiplier = 3): SuperTrendResult {
  const atrValues = atr(high, low, close, period);
  const len = high.length;
  const value: (number | null)[] = new Array(len).fill(null);
  const dir:   (1 | -1 | null)[] = new Array(len).fill(null);

  let prevUpper = 0, prevLower = 0, prevDir: 1 | -1 = 1;

  for (let i = period; i < len; i++) {
    const a = atrValues[i] as number;
    if (!a) continue;

    const mid = (high[i] + low[i]) / 2;
    let upper = mid + multiplier * a;
    let lower = mid - multiplier * a;

    upper = prevUpper > 0 && close[i - 1] <= prevUpper ? Math.min(upper, prevUpper) : upper;
    lower = prevLower > 0 && close[i - 1] >= prevLower ? Math.max(lower, prevLower) : lower;

    let d: 1 | -1;
    if (prevDir === 1) d = close[i] < lower ? -1 : 1;
    else d = close[i] > upper ? 1 : -1;

    value[i] = d === 1 ? lower : upper;
    dir[i] = d;

    prevUpper = upper;
    prevLower = lower;
    prevDir = d;
  }

  return { value, direction: dir };
}

// ── VWAP (Volume Weighted Average Price) ─────────────────────────────────────

export function vwap(high: number[], low: number[], close: number[], volume: number[]): (number | null)[] {
  const result: (number | null)[] = [];
  let cumTPV = 0, cumVol = 0;

  for (let i = 0; i < close.length; i++) {
    const tp = (high[i] + low[i] + close[i]) / 3;
    cumTPV += tp * volume[i];
    cumVol += volume[i];
    result.push(cumVol > 0 ? cumTPV / cumVol : null);
  }
  return result;
}

// ── Rate of Change (ROC) ─────────────────────────────────────────────────────

export function roc(close: number[], period = 12): (number | null)[] {
  const result: (number | null)[] = new Array(close.length).fill(null);
  for (let i = period; i < close.length; i++) {
    result[i] = close[i - period] !== 0 ? ((close[i] - close[i - period]) / close[i - period]) * 100 : 0;
  }
  return result;
}

// ── IV Percentile & IV Rank ──────────────────────────────────────────────────

export function ivPercentile(ivData: number[], lookback = 252): (number | null)[] {
  const result: (number | null)[] = new Array(ivData.length).fill(null);
  for (let i = lookback; i < ivData.length; i++) {
    const window = ivData.slice(i - lookback, i);
    const below = window.filter(v => v < ivData[i]).length;
    result[i] = (below / lookback) * 100;
  }
  return result;
}

export function ivRank(ivData: number[], lookback = 252): (number | null)[] {
  const result: (number | null)[] = new Array(ivData.length).fill(null);
  for (let i = lookback; i < ivData.length; i++) {
    const window = ivData.slice(i - lookback, i);
    const min = Math.min(...window);
    const max = Math.max(...window);
    result[i] = max > min ? ((ivData[i] - min) / (max - min)) * 100 : 50;
  }
  return result;
}

// ── OI Change Rate ───────────────────────────────────────────────────────────

export function oiChangeRate(oi: number[], period = 5): (number | null)[] {
  const result: (number | null)[] = new Array(oi.length).fill(null);
  for (let i = period; i < oi.length; i++) {
    result[i] = oi[i - period] !== 0 ? ((oi[i] - oi[i - period]) / oi[i - period]) * 100 : 0;
  }
  return result;
}

// ── Premium Decay Rate ───────────────────────────────────────────────────────

export function premiumDecayRate(premiums: number[], period = 5): (number | null)[] {
  const result: (number | null)[] = new Array(premiums.length).fill(null);
  for (let i = period; i < premiums.length; i++) {
    result[i] = premiums[i - period] !== 0 ? ((premiums[i] - premiums[i - period]) / premiums[i - period]) * 100 : 0;
  }
  return result;
}

// ── Stochastic RSI ───────────────────────────────────────────────────────────

export function stochRSI(close: number[], rsiPeriod = 14, stochPeriod = 14): (number | null)[] {
  const rsiVals = rsi(close, rsiPeriod);
  const result: (number | null)[] = new Array(close.length).fill(null);

  for (let i = rsiPeriod + stochPeriod; i < close.length; i++) {
    const window: number[] = [];
    for (let j = i - stochPeriod + 1; j <= i; j++) {
      if (rsiVals[j] !== null) window.push(rsiVals[j] as number);
    }
    if (window.length < stochPeriod) continue;
    const min = Math.min(...window);
    const max = Math.max(...window);
    result[i] = max > min ? ((rsiVals[i] as number) - min) / (max - min) * 100 : 50;
  }
  return result;
}

// ── Donchian Channel ─────────────────────────────────────────────────────────

export interface DonchianResult {
  upper:  (number | null)[];
  lower:  (number | null)[];
  middle: (number | null)[];
}

export function donchian(high: number[], low: number[], period = 20): DonchianResult {
  const upper:  (number | null)[] = new Array(high.length).fill(null);
  const lower:  (number | null)[] = new Array(high.length).fill(null);
  const middle: (number | null)[] = new Array(high.length).fill(null);

  for (let i = period - 1; i < high.length; i++) {
    let maxH = -Infinity, minL = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      if (high[j] > maxH) maxH = high[j];
      if (low[j] < minL) minL = low[j];
    }
    upper[i] = maxH;
    lower[i] = minL;
    middle[i] = (maxH + minL) / 2;
  }
  return { upper, lower, middle };
}
