import type { OHLCBar, IndicatorSeries, PivotLevels } from "./indicators";

// ── Signal sources ─────────────────────────────────────────────────────────────

export type SignalSource =
  | "close" | "open" | "high" | "low"
  | "ema9"  | "ema20" | "ema50" | "ema200"
  | "vwap"
  | "supertrend"
  | "pivot_pp" | "pivot_r1" | "pivot_r2" | "pivot_r3"
  | "pivot_s1" | "pivot_s2" | "pivot_s3";

export type RuleOp = "crosses_above" | "crosses_below" | "above" | "below";

export interface SignalRule {
  left:  SignalSource;
  op:    RuleOp;
  right: SignalSource;
}

export const SIGNAL_LABELS: Record<SignalSource, string> = {
  close: "Close",  open: "Open", high: "High", low: "Low",
  ema9: "EMA 9",   ema20: "EMA 20", ema50: "EMA 50", ema200: "EMA 200",
  vwap: "VWAP",
  supertrend: "SuperTrend",
  pivot_pp: "Pivot PP",  pivot_r1: "Pivot R1", pivot_r2: "Pivot R2", pivot_r3: "Pivot R3",
  pivot_s1: "Pivot S1",  pivot_s2: "Pivot S2", pivot_s3: "Pivot S3",
};

export const OP_LABELS: Record<RuleOp, string> = {
  crosses_above: "Crosses Above",
  crosses_below: "Crosses Below",
  above:         "Is Above",
  below:         "Is Below",
};

// ── Strategy config ────────────────────────────────────────────────────────────

export interface SignalStrategyConfig {
  entryRules:    SignalRule[];
  entryLogic:    "AND" | "OR";
  exitTarget:    SignalSource;   // "close above this" for BUY, "close below this" for SELL
  exitSL:        SignalSource;   // "close below this" for BUY, "close above this" for SELL
  exitOnSTFlip:  boolean;
  isIntraday:    boolean;        // true for sub-daily intervals
  squareOffTime: string;         // "15:10" — intraday only; force exit at this time
  // Option params
  direction:     "BUY" | "SELL";
  optionType:    "CE" | "PE";
  strikeLabel:   string;
  expiryType:    "WEEK" | "MONTH";
  lots:          number;
  lotSize:       number;
  strikeStep:    number;
}

// ── Signal trade ───────────────────────────────────────────────────────────────

export interface SignalTrade {
  idx:             number;
  entryDate:       string;
  entryTime:       string;
  exitDate:        string;
  exitTime:        string;
  entryUnderlying: number;
  exitUnderlying:  number;
  optionEntryPrice:number;
  optionExitPrice: number;
  strike:          number;
  strikeLabel:     string;
  pnl:             number;
  pnlPct:          number;
  holdingBars:     number;
  exitReason:      "TARGET" | "STOPLOSS" | "ST_FLIP" | "SQUARE_OFF" | "END_OF_DATA";
  cumulPnl:        number;
}

export interface SignalBacktestResult {
  trades:           SignalTrade[];
  totalTrades:      number;
  wins:             number;
  losses:           number;
  winRate:          number;
  netPnl:           number;
  bestTrade:        number;
  worstTrade:       number;
  maxDrawdown:      number;
  profitFactor:     number;
  signalDates:      { date: string; type: "ENTRY" | "EXIT"; price: number }[];
}

// ── Signal data accessor ───────────────────────────────────────────────────────

function getPivotField(levels: PivotLevels | null, field: string): number | null {
  if (!levels) return null;
  return (levels as unknown as Record<string, number>)[field.replace("pivot_", "")] ?? null;
}

function getVal(
  bars: OHLCBar[],
  ind:  IndicatorSeries,
  src:  SignalSource,
  i:    number,
): number | null {
  if (i < 0 || i >= bars.length) return null;
  switch (src) {
    case "close": return bars[i].close;
    case "open":  return bars[i].open;
    case "high":  return bars[i].high;
    case "low":   return bars[i].low;
    case "ema9":  return ind.ema9[i];
    case "ema20": return ind.ema20[i];
    case "ema50": return ind.ema50[i];
    case "ema200":return ind.ema200[i];
    case "vwap":  return ind.vwap[i];
    case "supertrend": return ind.stValue[i];
    default: {
      // pivot family
      const p = ind.pivot[i] ?? ind.fib[i];
      return getPivotField(p, src);
    }
  }
}

// ── Rule evaluation ────────────────────────────────────────────────────────────

function evalRule(bars: OHLCBar[], ind: IndicatorSeries, rule: SignalRule, i: number): boolean {
  const l  = getVal(bars, ind, rule.left, i);
  const r  = getVal(bars, ind, rule.right, i);
  if (l === null || r === null) return false;

  if (rule.op === "above")  return l > r;
  if (rule.op === "below")  return l < r;

  // crosses: need previous bar
  const lp = getVal(bars, ind, rule.left, i - 1);
  const rp = getVal(bars, ind, rule.right, i - 1);
  if (lp === null || rp === null) return false;

  if (rule.op === "crosses_above") return lp <= rp && l > r;
  if (rule.op === "crosses_below") return lp >= rp && l < r;
  return false;
}

function evalEntry(bars: OHLCBar[], ind: IndicatorSeries, cfg: SignalStrategyConfig, i: number): boolean {
  if (cfg.entryRules.length === 0) return false;
  if (cfg.entryLogic === "AND") return cfg.entryRules.every(r => evalRule(bars, ind, r, i));
  return cfg.entryRules.some(r => evalRule(bars, ind, r, i));
}

// ── Strike resolution ──────────────────────────────────────────────────────────

function parseStrikeOffset(label: string): number {
  if (label === "ATM") return 0;
  const m = label.match(/ATM([+-]\d+)/);
  return m ? parseInt(m[1]) : 0;
}

function resolveStrike(spot: number, strikeLabel: string, step: number): number {
  const atm = Math.round(spot / step) * step;
  return atm + parseStrikeOffset(strikeLabel) * step;
}

// ── Time helpers ──────────────────────────────────────────────────────────────

function barDateStr(ts: number)  { return new Date(ts * 1000).toISOString().split("T")[0]; }
function barTimeStr(ts: number)  {
  const d = new Date(ts * 1000);
  return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
}
function barTimeMins(ts: number) {
  const d = new Date(ts * 1000);
  return d.getHours() * 60 + d.getMinutes();
}
function squareOffMins(t: string) { const [h, m] = t.split(":").map(Number); return h*60+m; }

// ── Backtest runner ────────────────────────────────────────────────────────────

export function runSignalBacktest(
  bars:     OHLCBar[],
  ind:      IndicatorSeries,
  cfg:      SignalStrategyConfig,
  optBars?: OHLCBar[],
): SignalBacktestResult {

  // Build option price map: "date" or "date HH:MM" → close
  const optMap = new Map<string, number>();
  if (optBars) {
    for (const b of optBars) {
      const key = cfg.isIntraday
        ? `${barDateStr(b.timestamp)} ${barTimeStr(b.timestamp)}`
        : barDateStr(b.timestamp);
      if (b.close > 0) optMap.set(key, b.close);
    }
  }

  const getOptPrice = (i: number): number => {
    const key = cfg.isIntraday
      ? `${barDateStr(bars[i].timestamp)} ${barTimeStr(bars[i].timestamp)}`
      : barDateStr(bars[i].timestamp);
    return optMap.get(key) ?? 0;
  };

  const soMins = cfg.isIntraday ? squareOffMins(cfg.squareOffTime) : Infinity;
  const isBuy  = cfg.direction === "BUY";

  const rawTrades: Omit<SignalTrade, "cumulPnl">[] = [];
  const signalDates: SignalBacktestResult["signalDates"] = [];

  let inTrade          = false;
  let entryIdx         = -1;
  let optionEntryPrice = 0;

  for (let i = 1; i < bars.length; i++) {
    const bar = bars[i];

    if (!inTrade) {
      // Don't enter after square-off time
      if (cfg.isIntraday && barTimeMins(bar.timestamp) >= soMins) continue;

      if (evalEntry(bars, ind, cfg, i)) {
        inTrade          = true;
        entryIdx         = i;
        optionEntryPrice = getOptPrice(i);
        signalDates.push({ date: barDateStr(bar.timestamp), type: "ENTRY", price: bar.close });
      }
      continue;
    }

    // ── In trade: evaluate exits ──
    const price  = bar.close;
    const tgt    = getVal(bars, ind, cfg.exitTarget, i);
    const sl     = getVal(bars, ind, cfg.exitSL, i);

    let exitReason: SignalTrade["exitReason"] | null = null;

    // Square-off time (intraday only)
    if (cfg.isIntraday && barTimeMins(bar.timestamp) >= soMins) {
      exitReason = "SQUARE_OFF";
    }

    // SuperTrend flip
    if (!exitReason && cfg.exitOnSTFlip) {
      const prevDir = ind.stDir[i - 1];
      const curDir  = ind.stDir[i];
      if (prevDir !== null && curDir !== null && prevDir !== curDir) exitReason = "ST_FLIP";
    }

    // Target
    if (!exitReason && tgt !== null) {
      if (isBuy  && price >= tgt) exitReason = "TARGET";
      if (!isBuy && price <= tgt) exitReason = "TARGET";
    }

    // Stop loss
    if (!exitReason && sl !== null) {
      if (isBuy  && price <= sl) exitReason = "STOPLOSS";
      if (!isBuy && price >= sl) exitReason = "STOPLOSS";
    }

    // End of data
    if (!exitReason && i === bars.length - 1) exitReason = "END_OF_DATA";

    if (exitReason) {
      inTrade = false;
      const optExit    = getOptPrice(i);
      const entryU     = bars[entryIdx].close;
      const exitU      = price;
      const holdingBars = i - entryIdx;

      let pnl: number, pnlPct: number;
      if (optionEntryPrice > 0 && optExit > 0) {
        const mult = isBuy ? 1 : -1;
        pnl    = (optExit - optionEntryPrice) * mult * cfg.lots * cfg.lotSize;
        pnlPct = ((optExit - optionEntryPrice) / optionEntryPrice) * 100 * mult;
      } else {
        const diff = isBuy ? exitU - entryU : entryU - exitU;
        pnl    = diff * cfg.lots * cfg.lotSize;
        pnlPct = entryU > 0 ? (diff / entryU) * 100 : 0;
      }

      const actualStrike = entryU > 0 ? resolveStrike(entryU, cfg.strikeLabel, cfg.strikeStep) : 0;

      rawTrades.push({
        idx:              rawTrades.length + 1,
        entryDate:        barDateStr(bars[entryIdx].timestamp),
        entryTime:        barTimeStr(bars[entryIdx].timestamp),
        exitDate:         barDateStr(bar.timestamp),
        exitTime:         barTimeStr(bar.timestamp),
        entryUnderlying:  +entryU.toFixed(2),
        exitUnderlying:   +exitU.toFixed(2),
        optionEntryPrice: +optionEntryPrice.toFixed(2),
        optionExitPrice:  +optExit.toFixed(2),
        strike:           actualStrike,
        strikeLabel:      actualStrike > 0 ? `${actualStrike} ${cfg.optionType}` : `${cfg.strikeLabel} ${cfg.optionType}`,
        pnl:              +pnl.toFixed(2),
        pnlPct:           +pnlPct.toFixed(2),
        holdingBars,
        exitReason,
      });
      signalDates.push({ date: barDateStr(bar.timestamp), type: "EXIT", price: exitU });
    }
  }

  // Add cumulPnl
  let cumul = 0;
  const trades: SignalTrade[] = rawTrades.map(t => {
    cumul += t.pnl;
    return { ...t, cumulPnl: +cumul.toFixed(2) };
  });

  const wins    = trades.filter(t => t.pnl > 0).length;
  const losses  = trades.filter(t => t.pnl < 0).length;
  const netPnl  = trades.reduce((s, t) => s + t.pnl, 0);
  const best    = trades.length ? Math.max(...trades.map(t => t.pnl)) : 0;
  const worst   = trades.length ? Math.min(...trades.map(t => t.pnl)) : 0;

  let peak = 0, maxDD = 0, running = 0;
  for (const t of trades) {
    running += t.pnl;
    if (running > peak) peak = running;
    const dd = peak - running;
    if (dd > maxDD) maxDD = dd;
  }

  const gProfit = trades.filter(t => t.pnl > 0).reduce((s, t) => s + t.pnl, 0);
  const gLoss   = Math.abs(trades.filter(t => t.pnl < 0).reduce((s, t) => s + t.pnl, 0));
  const pf      = gLoss > 0 ? gProfit / gLoss : gProfit > 0 ? 999 : 0;

  return {
    trades, totalTrades: trades.length,
    wins, losses,
    winRate:      trades.length ? +(wins / trades.length * 100).toFixed(1) : 0,
    netPnl:       +netPnl.toFixed(2),
    bestTrade:    +best.toFixed(2),
    worstTrade:   +worst.toFixed(2),
    maxDrawdown:  +maxDD.toFixed(2),
    profitFactor: +pf.toFixed(2),
    signalDates,
  };
}
