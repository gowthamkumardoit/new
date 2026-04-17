// ── Types ─────────────────────────────────────────────────────────────────────

export type SimMode   = "INTRADAY" | "EXPIRY";
export type Direction = "BUY" | "SELL";
export type ExitReason = "TARGET" | "STOPLOSS" | "TRAILING_SL" | "TIME_EXIT" | "EXPIRY";

export interface Candle {
  open: number; high: number; low: number; close: number; timestamp: number;
}

export interface BacktestConfig {
  direction:      Direction;
  optionType:     "CE" | "PE";
  strikeLabel:    string;         // "ATM", "ATM+1", "ATM-1", etc.
  expiryType:     "WEEK" | "MONTH";
  simMode:        SimMode;
  entryTime:      string;         // "09:15" — intraday only
  exitTime:       string;         // "15:15" — intraday only
  targetPct:      number;
  slPct:          number;
  trailingSlPct:  number;         // 0 = disabled
  reEntry:        "NONE" | "ONCE" | "TWICE";
  lots:           number;
  lotSize:        number;
  strikeStep:     number;         // 50=NIFTY, 100=BANKNIFTY/SENSEX
}

export interface BacktestTrade {
  idx:          number;
  entryDate:    string;
  entryTime:    string;
  exitDate:     string;
  exitTime:     string;
  strike:       number;           // actual numeric strike
  strikeLabel:  string;           // "25400 CE"
  underlying:   number;           // spot price at entry
  entryPrice:   number;
  exitPrice:    number;
  pnl:          number;
  pnlPct:       number;
  exitReason:   ExitReason;
  holdingMins:  number;
  cumulPnl:     number;
  reEntryNum:   number;
}

export interface MonthlyReturn {
  month:  string;   // "2024-01"
  pnl:    number;
  trades: number;
  wins:   number;
}

export interface BacktestResult {
  trades:           BacktestTrade[];
  totalTrades:      number;
  wins:             number;
  losses:           number;
  neutral:          number;
  winRate:          number;
  netPnl:           number;
  avgPnl:           number;
  bestTrade:        number;
  worstTrade:       number;
  maxDrawdown:      number;
  maxDrawdownPct:   number;
  profitFactor:     number;
  sharpeRatio:      number;
  avgWin:           number;
  avgLoss:          number;
  winLossRatio:     number;
  maxConsecWins:    number;
  maxConsecLosses:  number;
  avgHoldingMins:   number;
  recoveryFactor:   number;
  monthlyReturns:   MonthlyReturn[];
}

// ── Candle helpers ─────────────────────────────────────────────────────────────

function tsDate(ts: number): string {
  return new Date(ts * 1000).toISOString().split("T")[0];
}

function tsTime(ts: number): string {
  const d = new Date(ts * 1000);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function timeMins(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function candleMins(ts: number): number {
  const d = new Date(ts * 1000);
  return d.getHours() * 60 + d.getMinutes();
}

// ── Strike resolution ──────────────────────────────────────────────────────────

export function parseStrikeOffset(label: string): number {
  if (label === "ATM") return 0;
  const m = label.match(/ATM([+-]\d+)/);
  return m ? parseInt(m[1]) : 0;
}

export function resolveStrike(spot: number, strikeLabel: string, step: number): number {
  const atm = Math.round(spot / step) * step;
  return atm + parseStrikeOffset(strikeLabel) * step;
}

// ── Core trade simulation ──────────────────────────────────────────────────────
// Returns null if candles slice is invalid.

function runTrade(
  candles:      Candle[],
  startIdx:     number,
  cfg:          BacktestConfig,
  underlying:   number,
  reEntryNum:   number,
): Omit<BacktestTrade, "idx" | "cumulPnl"> | null {
  if (startIdx >= candles.length) return null;

  const ec   = candles[startIdx];
  const entry = ec.open;
  if (!entry || entry <= 0) return null;

  const isBuy = cfg.direction === "BUY";
  const tgt   = isBuy ? entry * (1 + cfg.targetPct / 100) : entry * (1 - cfg.targetPct / 100);
  let   sl    = isBuy ? entry * (1 - cfg.slPct / 100)    : entry * (1 + cfg.slPct / 100);

  // trailing state
  let hwm     = entry;                      // high watermark (BUY) or low (SELL)
  const trail = cfg.trailingSlPct > 0;
  let trailActivated = false;

  // pre-compute for intraday
  const exitAtMins = timeMins(cfg.exitTime);

  // actual strike
  const actualStrike = underlying > 0
    ? resolveStrike(underlying, cfg.strikeLabel, cfg.strikeStep)
    : 0;

  let exitPrice  = candles[candles.length - 1].close;
  let exitReason: ExitReason = cfg.simMode === "INTRADAY" ? "TIME_EXIT" : "EXPIRY";
  let exitCandle = candles[candles.length - 1];

  for (let i = startIdx + 1; i < candles.length; i++) {
    const bar = candles[i];

    // — Update trailing SL —
    if (trail) {
      if (isBuy && bar.high > hwm) {
        hwm = bar.high;
        trailActivated = true;
        sl = Math.max(sl, hwm * (1 - cfg.trailingSlPct / 100));
      } else if (!isBuy && bar.low < hwm) {
        hwm = bar.low;
        trailActivated = true;
        sl = Math.min(sl, hwm * (1 + cfg.trailingSlPct / 100));
      }
    }

    // — Check target / SL —
    if (isBuy) {
      if (bar.high >= tgt) {
        exitPrice = tgt; exitReason = "TARGET"; exitCandle = bar; break;
      }
      if (bar.low <= sl) {
        exitPrice  = sl;
        exitReason = trailActivated ? "TRAILING_SL" : "STOPLOSS";
        exitCandle = bar; break;
      }
    } else {
      if (bar.low <= tgt) {
        exitPrice = tgt; exitReason = "TARGET"; exitCandle = bar; break;
      }
      if (bar.high >= sl) {
        exitPrice  = sl;
        exitReason = trailActivated ? "TRAILING_SL" : "STOPLOSS";
        exitCandle = bar; break;
      }
    }

    // — Intraday time-based exit —
    if (cfg.simMode === "INTRADAY" && candleMins(bar.timestamp) >= exitAtMins) {
      exitPrice = bar.open !== 0 ? bar.open : bar.close;
      exitReason = "TIME_EXIT";
      exitCandle = bar; break;
    }
  }

  const pnlPerUnit = isBuy ? exitPrice - entry : entry - exitPrice;
  const pnl       = pnlPerUnit * cfg.lotSize * cfg.lots;
  const pnlPct    = (pnlPerUnit / entry) * 100 * (isBuy ? 1 : 1);
  const holdingMins = Math.max(0, Math.round((exitCandle.timestamp - ec.timestamp) / 60));

  return {
    entryDate:   tsDate(ec.timestamp),
    entryTime:   tsTime(ec.timestamp),
    exitDate:    tsDate(exitCandle.timestamp),
    exitTime:    tsTime(exitCandle.timestamp),
    strike:      actualStrike,
    strikeLabel: actualStrike > 0 ? `${actualStrike} ${cfg.optionType}` : `${cfg.strikeLabel} ${cfg.optionType}`,
    underlying,
    entryPrice:  +entry.toFixed(2),
    exitPrice:   +exitPrice.toFixed(2),
    pnl:         +pnl.toFixed(2),
    pnlPct:      +pnlPct.toFixed(2),
    exitReason,
    holdingMins,
    reEntryNum,
  };
}

// ── Intraday mode: one trade per trading day ───────────────────────────────────

function groupByDate(candles: Candle[]): Map<string, Candle[]> {
  const map = new Map<string, Candle[]>();
  for (const c of candles) {
    const d = tsDate(c.timestamp);
    if (!map.has(d)) map.set(d, []);
    map.get(d)!.push(c);
  }
  return map;
}

function simulateIntraday(
  candles:       Candle[],
  underlyingMap: Map<string, number>,
  cfg:           BacktestConfig,
): Omit<BacktestTrade, "idx" | "cumulPnl">[] {
  const byDate    = groupByDate(candles);
  const sortedDates = Array.from(byDate.keys()).sort();
  const trades: Omit<BacktestTrade, "idx" | "cumulPnl">[] = [];
  const entryAtMins = timeMins(cfg.entryTime);

  for (const date of sortedDates) {
    const dayCands  = byDate.get(date)!;
    const underlying = underlyingMap.get(date) ?? 0;

    // Find first candle at/after entry time
    const entryIdx = dayCands.findIndex(c => candleMins(c.timestamp) >= entryAtMins);
    if (entryIdx < 0) continue;

    const t0 = runTrade(dayCands, entryIdx, cfg, underlying, 0);
    if (!t0) continue;
    trades.push(t0);

    // Re-entry after SL
    if (cfg.reEntry === "NONE") continue;
    if (t0.exitReason !== "STOPLOSS" && t0.exitReason !== "TRAILING_SL") continue;

    const r1Idx = dayCands.findIndex(c => tsTime(c.timestamp) > t0.exitTime);
    if (r1Idx < 0) continue;
    const t1 = runTrade(dayCands, r1Idx, cfg, underlying, 1);
    if (!t1) continue;
    trades.push(t1);

    if (cfg.reEntry !== "TWICE") continue;
    if (t1.exitReason !== "STOPLOSS" && t1.exitReason !== "TRAILING_SL") continue;

    const r2Idx = dayCands.findIndex(c => tsTime(c.timestamp) > t1.exitTime);
    if (r2Idx < 0) continue;
    const t2 = runTrade(dayCands, r2Idx, cfg, underlying, 2);
    if (t2) trades.push(t2);
  }
  return trades;
}

// ── Expiry-cycle mode: one trade per expiry period ────────────────────────────

function splitExpiryCycles(candles: Candle[], expiryType: "WEEK" | "MONTH"): Candle[][] {
  const cycles: Candle[][] = [];
  let cur: Candle[] = [];

  for (const c of candles) {
    if (cur.length === 0) { cur.push(c); continue; }
    const prevD = new Date(cur[cur.length - 1].timestamp * 1000);
    const curD  = new Date(c.timestamp * 1000);
    const isNew = expiryType === "WEEK"
      ? (curD.getDay() === 1 && prevD.getDay() !== 1)
      : (curD.getMonth() !== prevD.getMonth());
    if (isNew) { cycles.push([...cur]); cur = [c]; }
    else cur.push(c);
  }
  if (cur.length > 0) cycles.push(cur);
  return cycles;
}

function simulateExpiry(
  candles:       Candle[],
  underlyingMap: Map<string, number>,
  cfg:           BacktestConfig,
): Omit<BacktestTrade, "idx" | "cumulPnl">[] {
  const cycles = splitExpiryCycles(candles, cfg.expiryType).filter(c => c.length >= 2);
  const trades: Omit<BacktestTrade, "idx" | "cumulPnl">[] = [];

  for (const cycle of cycles) {
    const entryDate  = tsDate(cycle[0].timestamp);
    const underlying = underlyingMap.get(entryDate) ?? 0;

    const t0 = runTrade(cycle, 0, cfg, underlying, 0);
    if (!t0) continue;
    trades.push(t0);

    if (cfg.reEntry === "NONE") continue;
    if (t0.exitReason !== "STOPLOSS" && t0.exitReason !== "TRAILING_SL") continue;

    const exitD  = t0.exitDate;
    const r1Idx  = cycle.findIndex((c, i) => i > 0 && tsDate(c.timestamp) > exitD);
    if (r1Idx < 0) continue;
    const t1 = runTrade(cycle, r1Idx, cfg, underlying, 1);
    if (!t1) continue;
    trades.push(t1);

    if (cfg.reEntry !== "TWICE") continue;
    if (t1.exitReason !== "STOPLOSS" && t1.exitReason !== "TRAILING_SL") continue;

    const r2Idx = cycle.findIndex((c, i) => i > r1Idx && tsDate(c.timestamp) > t1.exitDate);
    if (r2Idx < 0) continue;
    const t2 = runTrade(cycle, r2Idx, cfg, underlying, 2);
    if (t2) trades.push(t2);
  }
  return trades;
}

// ── Metrics calculation ────────────────────────────────────────────────────────

function calcMetrics(raw: Omit<BacktestTrade, "idx" | "cumulPnl">[]): BacktestResult {
  let cumul = 0;
  const trades: BacktestTrade[] = raw.map((t, i) => {
    cumul += t.pnl;
    return { ...t, idx: i + 1, cumulPnl: +cumul.toFixed(2) };
  });

  const wins    = trades.filter(t => t.pnl > 0).length;
  const losses  = trades.filter(t => t.pnl < 0).length;
  const neutral = trades.length - wins - losses;
  const netPnl  = trades.reduce((s, t) => s + t.pnl, 0);
  const avgPnl  = trades.length ? netPnl / trades.length : 0;
  const best    = trades.length ? Math.max(...trades.map(t => t.pnl)) : 0;
  const worst   = trades.length ? Math.min(...trades.map(t => t.pnl)) : 0;

  // Max drawdown (on cumulative curve)
  let peak = 0, maxDD = 0, running = 0;
  for (const t of trades) {
    running += t.pnl;
    if (running > peak) peak = running;
    const dd = peak - running;
    if (dd > maxDD) maxDD = dd;
  }
  const maxDDPct = peak > 0 ? (maxDD / peak) * 100 : 0;

  // Profit factor
  const gProfit = trades.filter(t => t.pnl > 0).reduce((s, t) => s + t.pnl, 0);
  const gLoss   = Math.abs(trades.filter(t => t.pnl < 0).reduce((s, t) => s + t.pnl, 0));
  const pf      = gLoss > 0 ? gProfit / gLoss : gProfit > 0 ? 999 : 0;

  // Sharpe (annualised, risk-free = 0)
  const rets    = trades.map(t => t.pnlPct);
  const avgR    = rets.length ? rets.reduce((s, r) => s + r, 0) / rets.length : 0;
  const variance = rets.length > 1
    ? rets.reduce((s, r) => s + (r - avgR) ** 2, 0) / (rets.length - 1)
    : 0;
  const stdDev  = Math.sqrt(variance);
  const sharpe  = stdDev > 0 ? (avgR / stdDev) * Math.sqrt(252) : 0;

  // Avg win / avg loss / ratio
  const wTrades = trades.filter(t => t.pnl > 0);
  const lTrades = trades.filter(t => t.pnl < 0);
  const avgWin  = wTrades.length ? wTrades.reduce((s, t) => s + t.pnl, 0) / wTrades.length : 0;
  const avgLoss = lTrades.length ? Math.abs(lTrades.reduce((s, t) => s + t.pnl, 0) / lTrades.length) : 0;
  const wlRatio = avgLoss > 0 ? avgWin / avgLoss : avgWin > 0 ? 999 : 0;

  // Max consecutive wins/losses
  let mCW = 0, mCL = 0, cW = 0, cL = 0;
  for (const t of trades) {
    if (t.pnl > 0)      { cW++; cL = 0; mCW = Math.max(mCW, cW); }
    else if (t.pnl < 0) { cL++; cW = 0; mCL = Math.max(mCL, cL); }
    else                { cW = 0; cL = 0; }
  }

  const avgHoldMins = trades.length
    ? trades.reduce((s, t) => s + t.holdingMins, 0) / trades.length
    : 0;

  const recovery = maxDD > 0 ? netPnl / maxDD : netPnl > 0 ? 999 : 0;

  // Monthly returns
  const mMap = new Map<string, MonthlyReturn>();
  for (const t of trades) {
    const key = t.entryDate.slice(0, 7);
    if (!mMap.has(key)) mMap.set(key, { month: key, pnl: 0, trades: 0, wins: 0 });
    const m = mMap.get(key)!;
    m.pnl += t.pnl;
    m.trades++;
    if (t.pnl > 0) m.wins++;
  }
  const monthlyReturns = Array.from(mMap.values()).sort((a, b) => a.month.localeCompare(b.month));

  return {
    trades, totalTrades: trades.length,
    wins, losses, neutral,
    winRate:          trades.length ? +(wins / trades.length * 100).toFixed(1) : 0,
    netPnl:           +netPnl.toFixed(2),
    avgPnl:           +avgPnl.toFixed(2),
    bestTrade:        +best.toFixed(2),
    worstTrade:       +worst.toFixed(2),
    maxDrawdown:      +maxDD.toFixed(2),
    maxDrawdownPct:   +maxDDPct.toFixed(1),
    profitFactor:     +pf.toFixed(2),
    sharpeRatio:      +sharpe.toFixed(2),
    avgWin:           +avgWin.toFixed(2),
    avgLoss:          +avgLoss.toFixed(2),
    winLossRatio:     +wlRatio.toFixed(2),
    maxConsecWins:    mCW,
    maxConsecLosses:  mCL,
    avgHoldingMins:   +avgHoldMins.toFixed(0),
    recoveryFactor:   +recovery.toFixed(2),
    monthlyReturns,
  };
}

// ── Public entry point ─────────────────────────────────────────────────────────

export function simulate(
  candles:       Candle[],
  underlyingMap: Map<string, number>,
  cfg:           BacktestConfig,
): BacktestResult {
  const raw = cfg.simMode === "INTRADAY"
    ? simulateIntraday(candles, underlyingMap, cfg)
    : simulateExpiry(candles, underlyingMap, cfg);
  return calcMetrics(raw);
}

// ── Build underlying map from Dhan historical response ────────────────────────

export function buildUnderlyingMap(data: {
  open: number[]; timestamp: number[];
}): Map<string, number> {
  const map = new Map<string, number>();
  for (let i = 0; i < (data.timestamp?.length ?? 0); i++) {
    const date = tsDate(data.timestamp[i]);
    if (!map.has(date)) map.set(date, data.open[i]);
  }
  return map;
}

// ── Format helpers ─────────────────────────────────────────────────────────────

export function fmtInr(n: number): string {
  const abs = Math.abs(n);
  const s = abs >= 100000 ? `₹${(abs / 100000).toFixed(2)}L`
          : abs >= 1000   ? `₹${(abs / 1000).toFixed(1)}k`
          : `₹${abs.toFixed(0)}`;
  return n < 0 ? `-${s}` : `+${s}`;
}

export function fmtMins(m: number): string {
  if (m < 60)   return `${m}m`;
  if (m < 1440) return `${Math.floor(m / 60)}h ${m % 60}m`;
  return `${Math.floor(m / 1440)}d`;
}
