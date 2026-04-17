"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft, RefreshCw, ChevronLeft, ChevronRight, AlertCircle,
  TrendingUp, TrendingDown, Flame, Award, Target, Zap,
  BarChart3, Calendar, Trophy, Skull, Minus, Star,
} from "lucide-react";
import { getAccountById, getEncryptedToken } from "@/lib/firestore";
import { formatINR, cn } from "@/lib/utils";
import type { AccountGroup } from "@/lib/types";

// ── Types ────────────────────────────────────────────────────────────────────

interface DhanTrade {
  dhanClientId:     string;
  orderId:          string;
  exchangeOrderId:  string;
  exchangeTradeId:  string;
  transactionType:  "BUY" | "SELL";
  exchangeSegment:  string;
  productType:      string;
  orderType:        string | null;
  tradingSymbol?:   string;
  customSymbol?:    string;         // "NIFTY 13 APR 24050 CALL"
  securityId:       string;
  instrument?:      string;         // "OPTIDX", "EQUITY"
  tradedQuantity:   number;
  tradedPrice:      number;
  createTime:       string;         // May be "NA" for historical
  updateTime:       string;         // May be "NA" for historical
  exchangeTime:     string;         // Always present: "2026-04-10T09:50:20"
  drvExpiryDate:    string;
  drvOptionType:    "CALL" | "PUT" | null;
  drvStrikePrice:   number;
  // Charges
  stt?:             number;
  brokerageCharges?:number;
  sebiTax?:         number;
  exchangeTransactionCharges?: number;
  stampDuty?:       number;
  serviceTax?:      number;
}

/** Get the best available date string from a trade */
function getTradeDate(t: DhanTrade): string {
  // exchangeTime is always present for historical trades
  // createTime is present for today's trade book
  const ts = t.exchangeTime && t.exchangeTime !== "NA" ? t.exchangeTime
    : t.createTime && t.createTime !== "NA" ? t.createTime
    : t.updateTime && t.updateTime !== "NA" ? t.updateTime : "";
  return ts.slice(0, 10); // YYYY-MM-DD
}

/** Get display symbol */
function getTradeName(t: DhanTrade): string {
  return t.customSymbol || t.tradingSymbol || t.securityId;
}

/** Get trade time HH:MM:SS */
function getTradeTime(t: DhanTrade): string {
  const ts = t.exchangeTime && t.exchangeTime !== "NA" ? t.exchangeTime
    : t.createTime && t.createTime !== "NA" ? t.createTime : "";
  return ts.slice(11, 19) || "—";
}

interface DayStats {
  date:        string;   // YYYY-MM-DD
  trades:      number;
  buyTrades:   number;
  sellTrades:  number;
  totalBuyVal: number;
  totalSellVal:number;
  pnl:         number;   // Overall P&L (FIFO matched, before charges)
  charges:     number;   // STT + brokerage + SEBI + exchange + stamp + GST
  netPnl:      number;   // pnl - charges
  instruments: Set<string>;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function getMonthDays(year: number, month: number): (number | null)[] {
  const firstDay    = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const grid: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) grid.push(null);
  for (let d = 1; d <= daysInMonth; d++) grid.push(d);
  while (grid.length % 7 !== 0) grid.push(null);
  return grid;
}

function fmtDateStr(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function pnlColor(pnl: number) {
  if (pnl > 0) return "text-emerald-400";
  if (pnl < 0) return "text-red-400";
  return "text-muted-foreground";
}

function heatColor(pnl: number, maxAbs: number) {
  if (pnl === 0 || maxAbs === 0) return "bg-accent/30";
  const intensity = Math.min(Math.abs(pnl) / maxAbs, 1);
  if (pnl > 0) {
    if (intensity > 0.7) return "bg-emerald-500/40";
    if (intensity > 0.4) return "bg-emerald-500/25";
    return "bg-emerald-500/12";
  }
  if (intensity > 0.7) return "bg-red-500/40";
  if (intensity > 0.4) return "bg-red-500/25";
  return "bg-red-500/12";
}

// ── Main Page ────────────────────────────────────────────────────────────────

export default function TraderDiaryPage() {
  const { accountId } = useParams<{ accountId: string }>();
  const router = useRouter();

  const [accountName, setAccountName] = useState("");
  const [dhanId, setDhanId]           = useState("");
  const [viewMonth, setViewMonth]     = useState(new Date().getMonth());
  const [viewYear, setViewYear]       = useState(new Date().getFullYear());
  const [trades, setTrades]           = useState<DhanTrade[]>([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [todayPositionPnl, setTodayPositionPnl] = useState<{ realized: number; unrealized: number }>({ realized: 0, unrealized: 0 });

  // Fetch trades for the viewed month + surrounding months for streaks
  const fetchTrades = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [acct, encToken] = await Promise.all([
        getAccountById(accountId),
        getEncryptedToken(accountId),
      ]);
      if (!acct) throw new Error("Account not found");
      setAccountName(acct.name);
      setDhanId(acct.dhanId);

      const allTrades: DhanTrade[] = [];

      // 1. Fetch today's trade book (GET /v2/trades — today's executed trades)
      try {
        const todayRes = await fetch("/api/dhan/trades", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ encryptedToken: encToken, clientId: acct.dhanId }),
        });
        const todayData = await todayRes.json();
        if (Array.isArray(todayData)) {
          allTrades.push(...todayData);
        }
      } catch { /* non-critical — market might be closed */ }

      // 1b. Fetch today's positions for cost-basis P&L
      // Use the SAME formula as the accounts page:
      //   Net P&L = costBasisPnl + unrealized on open positions
      // Where costBasisPnl uses costPrice (actual entry), not buyAvg (intraday)
      try {
        const posRes = await fetch("/api/dhan/portfolio", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ encryptedToken: encToken }),
        });
        const posData = await posRes.json();
        if (posData.positions && Array.isArray(posData.positions)) {
          const positions = posData.positions as {
            positionType: string; costPrice: number; buyAvg: number; sellAvg: number;
            buyQty: number; sellQty: number; netQty: number;
            realizedProfit: number; unrealizedProfit: number;
          }[];

          // Cost basis P&L (same as accounts page)
          let costBasisPnl = 0;
          for (const p of positions) {
            const entryCost = p.costPrice > 0 ? p.costPrice : p.buyAvg;
            if (p.positionType === "CLOSED") {
              costBasisPnl += (p.sellAvg - entryCost) * Math.max(p.buyQty, p.sellQty);
            } else if (p.positionType === "LONG" && p.sellQty > 0) {
              costBasisPnl += (p.sellAvg - entryCost) * p.sellQty;
            } else if (p.positionType === "SHORT" && p.buyQty > 0) {
              const exitCost = p.costPrice > 0 ? p.costPrice : p.sellAvg;
              costBasisPnl += (exitCost - p.buyAvg) * p.buyQty;
            }
          }

          // Unrealized on open positions
          const unrealized = positions
            .filter(p => p.positionType !== "CLOSED")
            .reduce((s, p) => s + (p.unrealizedProfit ?? 0), 0);

          // Net P&L = costBasis + unrealized (same as accounts page)
          setTodayPositionPnl({ realized: costBasisPnl, unrealized });
        }
      } catch { /* non-critical */ }

      // 2. Fetch historical trades month by month (Dhan limits date range)
      // Go back 3 months from the viewed month
      for (let mOffset = -1; mOffset <= 1; mOffset++) {
        const m = new Date(viewYear, viewMonth + mOffset, 1);
        const mEnd = new Date(viewYear, viewMonth + mOffset + 1, 0);
        const fromStr = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}-01`;
        const toStr   = `${mEnd.getFullYear()}-${String(mEnd.getMonth() + 1).padStart(2, "0")}-${String(mEnd.getDate()).padStart(2, "0")}`;

        for (let page = 0; page < 20; page++) {
          try {
            const res = await fetch("/api/dhan/trade-history", {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ encryptedToken: encToken, clientId: acct.dhanId, fromDate: fromStr, toDate: toStr, page }),
            });
            const data = await res.json();
            if (data.error) break; // API error — skip this month
            if (!Array.isArray(data) || data.length === 0) break;
            allTrades.push(...data);
          } catch { break; }
        }
      }

      // Deduplicate by orderId + exchangeTime + price + qty
      const seen = new Set<string>();
      const unique = allTrades.filter(t => {
        const date = getTradeDate(t);
        const key = `${t.orderId}-${date}-${t.tradedPrice}-${t.tradedQuantity}-${t.transactionType}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      setTrades(unique);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to fetch trades");
    } finally { setLoading(false); }
  }, [accountId, viewMonth, viewYear]);

  useEffect(() => { fetchTrades(); }, [fetchTrades]);

  // ── Process trades into daily stats (FIFO matching) ─────────────────────────
  //
  // Logic: For each instrument (securityId), maintain a FIFO queue of open buys.
  // When a sell comes in, match it against oldest buys and compute realized P&L.
  // P&L is assigned to the EXIT date (the day you close the trade).
  //
  // For short selling: maintain a queue of open sells, match when buy covers.
  //
  // This correctly handles:
  // - Intraday: buy + sell same day → P&L on that day
  // - Carry-forward: buy Monday, sell Tuesday → P&L on Tuesday
  // - Partial exits: buy 75, sell 25 → partial P&L on sell day, 50 still open

  const dailyStats = useMemo(() => {
    const map: Record<string, DayStats> = {};

    // Sort all trades chronologically
    const sorted = [...trades].sort((a, b) => {
      const ta = (a.exchangeTime && a.exchangeTime !== "NA" ? a.exchangeTime : a.createTime) || "";
      const tb = (b.exchangeTime && b.exchangeTime !== "NA" ? b.exchangeTime : b.createTime) || "";
      return ta.localeCompare(tb);
    });

    // FIFO position tracker per instrument
    // Each entry: { qty, price, date }
    const openPositions: Record<string, { qty: number; price: number; date: string }[]> = {};

    for (const t of sorted) {
      const date = getTradeDate(t);
      if (!date || date.length < 10) continue;

      // Initialize day stats
      if (!map[date]) {
        map[date] = { date, trades: 0, buyTrades: 0, sellTrades: 0, totalBuyVal: 0, totalSellVal: 0, pnl: 0, charges: 0, netPnl: 0, instruments: new Set() };
      }
      const d = map[date];
      d.trades++;
      d.instruments.add(getTradeName(t));

      // Accumulate charges (STT + brokerage + SEBI + exchange + stamp + GST)
      d.charges += (t.stt ?? 0) + (t.brokerageCharges ?? 0) + (t.sebiTax ?? 0)
        + (t.exchangeTransactionCharges ?? 0) + (t.stampDuty ?? 0) + (t.serviceTax ?? 0);

      const value = t.tradedPrice * t.tradedQuantity;
      const secId = t.securityId;

      if (!openPositions[secId]) openPositions[secId] = [];

      if (t.transactionType === "BUY") {
        d.buyTrades++;
        d.totalBuyVal += value;

        // Check if this is covering a short (negative qty in queue)
        let remaining = t.tradedQuantity;
        while (remaining > 0 && openPositions[secId].length > 0 && openPositions[secId][0].qty < 0) {
          const open = openPositions[secId][0];
          const matchQty = Math.min(remaining, Math.abs(open.qty));

          // Short was sold at open.price, now buying at t.tradedPrice
          // P&L = (sell price - buy price) × qty → assigned to today (exit day)
          const pnl = (open.price - t.tradedPrice) * matchQty;
          d.pnl += pnl;

          remaining -= matchQty;
          open.qty += matchQty; // moves toward 0
          if (open.qty === 0) openPositions[secId].shift();
        }

        // Remaining qty goes into the FIFO as a long position
        if (remaining > 0) {
          openPositions[secId].push({ qty: remaining, price: t.tradedPrice, date });
        }

      } else {
        // SELL
        d.sellTrades++;
        d.totalSellVal += value;

        // Check if this is closing a long (positive qty in queue)
        let remaining = t.tradedQuantity;
        while (remaining > 0 && openPositions[secId].length > 0 && openPositions[secId][0].qty > 0) {
          const open = openPositions[secId][0];
          const matchQty = Math.min(remaining, open.qty);

          // Long was bought at open.price, now selling at t.tradedPrice
          // P&L = (sell price - buy price) × qty → assigned to today (exit day)
          const pnl = (t.tradedPrice - open.price) * matchQty;
          d.pnl += pnl;

          remaining -= matchQty;
          open.qty -= matchQty;
          if (open.qty === 0) openPositions[secId].shift();
        }

        // Remaining qty goes into the FIFO as a short position
        if (remaining > 0) {
          openPositions[secId].push({ qty: -remaining, price: t.tradedPrice, date });
        }
      }
    }

    // ── Today's P&L: use Dhan positions API (costPrice-based) ──────────────
    // FIFO only captures CLOSED trade pairs. For today, many positions may still
    // be OPEN — their P&L comes from Dhan's positions API which uses the actual
    // costPrice (entry price) vs current LTP for unrealized, and actual matched
    // prices for realized.
    const todayStr = new Date().toISOString().slice(0, 10);
    const posOverall = todayPositionPnl.realized + todayPositionPnl.unrealized;

    if (posOverall !== 0 || todayPositionPnl.realized !== 0) {
      if (!map[todayStr]) {
        map[todayStr] = {
          date: todayStr, trades: 0, buyTrades: 0, sellTrades: 0,
          totalBuyVal: 0, totalSellVal: 0, pnl: 0, charges: 0, netPnl: 0,
          instruments: new Set(),
        };
      }
      // Override today's P&L with position-based P&L (uses actual costPrice)
      // This is the "Overall P&L" — same as what Dhan shows
      map[todayStr].pnl = posOverall;
    }

    // ── Compute net P&L = overall - charges ──────────────────────────────
    // Net is ALWAYS <= Overall (charges are always positive)
    for (const d of Object.values(map)) {
      d.netPnl = d.pnl - d.charges;
    }

    return map;
  }, [trades, todayPositionPnl]);

  // ── Monthly stats for viewed month ─────────────────────────────────────────

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}`;

  const monthlyDays = useMemo(() => {
    return Object.values(dailyStats)
      .filter(d => d.date.startsWith(monthPrefix))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [dailyStats, monthPrefix]);

  const monthStats = useMemo(() => {
    const tradingDays = monthlyDays.filter(d => d.trades > 0);
    const winDays    = tradingDays.filter(d => d.pnl > 0);
    const lossDays   = tradingDays.filter(d => d.pnl < 0);
    const evenDays   = tradingDays.filter(d => d.pnl === 0);
    const totalPnl   = tradingDays.reduce((s, d) => s + d.pnl, 0);
    const totalNet   = tradingDays.reduce((s, d) => s + d.netPnl, 0);
    const totalCharges = tradingDays.reduce((s, d) => s + d.charges, 0);
    const totalTrades= tradingDays.reduce((s, d) => s + d.trades, 0);
    const bestDay    = tradingDays.reduce((best, d) => d.pnl > (best?.pnl ?? -Infinity) ? d : best, tradingDays[0] ?? null);
    const worstDay   = tradingDays.reduce((worst, d) => d.pnl < (worst?.pnl ?? Infinity) ? d : worst, tradingDays[0] ?? null);
    const avgPnl     = tradingDays.length > 0 ? totalPnl / tradingDays.length : 0;
    const winRate    = tradingDays.length > 0 ? (winDays.length / tradingDays.length) * 100 : 0;
    const maxAbsPnl  = Math.max(...tradingDays.map(d => Math.abs(d.pnl)), 1);

    return {
      tradingDays: tradingDays.length, winDays: winDays.length, lossDays: lossDays.length,
      evenDays: evenDays.length, totalPnl, totalNet, totalCharges, totalTrades, bestDay, worstDay, avgPnl, winRate, maxAbsPnl,
    };
  }, [monthlyDays]);

  // ── Streaks (across all loaded data) ───────────────────────────────────────

  const streaks = useMemo(() => {
    const sorted = Object.values(dailyStats)
      .filter(d => d.trades > 0)
      .sort((a, b) => a.date.localeCompare(b.date));

    let currentWin = 0, maxWin = 0, currentLoss = 0, maxLoss = 0;
    let currentStreak: { type: "win" | "loss" | "even"; count: number } = { type: "even", count: 0 };
    const streakHistory: { type: "win" | "loss"; count: number; endDate: string }[] = [];

    for (const d of sorted) {
      if (d.pnl > 0) {
        currentWin++;
        if (currentLoss > 0) {
          streakHistory.push({ type: "loss", count: currentLoss, endDate: d.date });
          currentLoss = 0;
        }
        maxWin = Math.max(maxWin, currentWin);
        currentStreak = { type: "win", count: currentWin };
      } else if (d.pnl < 0) {
        currentLoss++;
        if (currentWin > 0) {
          streakHistory.push({ type: "win", count: currentWin, endDate: d.date });
          currentWin = 0;
        }
        maxLoss = Math.max(maxLoss, currentLoss);
        currentStreak = { type: "loss", count: currentLoss };
      } else {
        // Even day — doesn't break streaks
      }
    }

    // Push final active streak
    if (currentWin > 0) streakHistory.push({ type: "win", count: currentWin, endDate: sorted[sorted.length - 1]?.date ?? "" });
    if (currentLoss > 0) streakHistory.push({ type: "loss", count: currentLoss, endDate: sorted[sorted.length - 1]?.date ?? "" });

    // Consecutive profitable weeks
    const weekMap: Record<string, number> = {};
    for (const d of sorted) {
      const dt = new Date(d.date + "T00:00:00");
      if (isNaN(dt.getTime())) continue;
      const weekStart = new Date(dt);
      weekStart.setDate(dt.getDate() - dt.getDay());
      const weekKey = `${weekStart.getFullYear()}-${String(weekStart.getMonth() + 1).padStart(2, "0")}-${String(weekStart.getDate()).padStart(2, "0")}`;
      weekMap[weekKey] = (weekMap[weekKey] ?? 0) + d.pnl;
    }
    const weeks = Object.entries(weekMap).sort((a, b) => a[0].localeCompare(b[0]));
    let profitableWeeks = 0, maxProfitableWeeks = 0;
    for (const [, pnl] of weeks) {
      if (pnl > 0) { profitableWeeks++; maxProfitableWeeks = Math.max(maxProfitableWeeks, profitableWeeks); }
      else profitableWeeks = 0;
    }

    return { maxWin, maxLoss, currentStreak, streakHistory: streakHistory.slice(-10).reverse(), maxProfitableWeeks };
  }, [dailyStats]);

  // ── Calendar grid ──────────────────────────────────────────────────────────

  const calendarGrid = getMonthDays(viewYear, viewMonth);
  const monthName    = new Date(viewYear, viewMonth).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  const todayStr     = new Date().toISOString().slice(0, 10);

  // Day detail
  const selectedDayStats = selectedDate ? dailyStats[selectedDate] : null;
  const selectedDayTrades = selectedDate ? trades.filter(t => getTradeDate(t) === selectedDate) : [];

  return (
    <div className="p-6 space-y-6 max-w-7xl">

      {/* Back nav */}
      <button onClick={() => router.push(`/accounts/${accountId}`)}
        className="inline-flex items-center gap-1.5 font-sans text-xs text-muted-foreground hover:text-primary transition-colors group">
        <ArrowLeft className="h-3.5 w-3.5 group-hover:-translate-x-0.5 transition-transform" /> Back to {accountName || "Account"}
      </button>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 flex items-center justify-center">
              <Calendar className="h-5 w-5 text-primary" />
            </div>
            Trader Diary
          </h1>
          <p className="text-sm text-muted-foreground mt-1 ml-[52px]">
            {accountName} <span className="font-mono text-xs">({dhanId})</span> — Daily P&L, streaks & performance
          </p>
        </div>
        <button onClick={fetchTrades} disabled={loading}
          className="flex items-center gap-2 rounded-xl border border-border/50 bg-card px-4 py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent hover:shadow-md transition-all disabled:opacity-40">
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} /> Refresh
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] px-5 py-4">
          <AlertCircle className="h-5 w-5 text-rose-400 shrink-0" />
          <p className="text-sm text-rose-400">{error}</p>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
            <p className="text-xs text-muted-foreground">Loading trade history...</p>
          </div>
        </div>
      ) : (
        <>
          {/* ── Hero: Monthly Summary ─────────────────────────────────────── */}
          <div className={cn(
            "relative rounded-3xl border-2 overflow-hidden",
            monthStats.totalPnl >= 0 ? "border-emerald-500/25" : "border-red-500/25",
          )}>
            {/* Background gradient */}
            <div className={cn("absolute inset-0",
              monthStats.totalPnl >= 0
                ? "bg-gradient-to-br from-emerald-500/[0.08] via-emerald-500/[0.03] to-transparent"
                : "bg-gradient-to-br from-red-500/[0.08] via-red-500/[0.03] to-transparent")} />
            {/* Decorative circle */}
            <div className={cn("absolute -right-12 -top-12 h-48 w-48 rounded-full opacity-[0.04]",
              monthStats.totalPnl >= 0 ? "bg-emerald-400" : "bg-red-400")} />

            <div className="relative px-7 py-6">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className={cn("h-11 w-11 rounded-2xl flex items-center justify-center shadow-lg",
                    monthStats.totalPnl >= 0 ? "bg-emerald-500/20 shadow-emerald-500/10" : "bg-red-500/20 shadow-red-500/10")}>
                    {monthStats.totalPnl >= 0 ? <TrendingUp className="h-6 w-6 text-emerald-400" /> : <TrendingDown className="h-6 w-6 text-red-400" />}
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Monthly Summary</p>
                    <p className="text-sm text-foreground font-semibold">{monthName}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase text-muted-foreground mb-0.5">{monthStats.totalTrades} trades</p>
                  <p className="text-[10px] text-muted-foreground">{monthStats.tradingDays} trading days</p>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Overall P&L</p>
                  <p className={cn("font-mono text-3xl font-extrabold tracking-tight", pnlColor(monthStats.totalPnl))}>
                    {monthStats.totalPnl >= 0 ? "+" : ""}{formatINR(Math.round(monthStats.totalPnl))}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Net P&L</p>
                  <p className={cn("font-mono text-3xl font-extrabold tracking-tight", pnlColor(monthStats.totalNet))}>
                    {monthStats.totalNet >= 0 ? "+" : ""}{formatINR(Math.round(monthStats.totalNet))}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Total Charges</p>
                  <p className="font-mono text-3xl font-extrabold tracking-tight text-amber-400">
                    ₹{Math.round(monthStats.totalCharges).toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Win Rate</p>
                  <p className={cn("font-mono text-3xl font-extrabold tracking-tight",
                    monthStats.winRate >= 60 ? "text-emerald-400" : monthStats.winRate >= 40 ? "text-amber-400" : "text-red-400")}>
                    {monthStats.winRate.toFixed(0)}%
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* ── Secondary Stats ────────────────────────────────────────────── */}
          <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
            {[
              { label: "Win Days",  value: String(monthStats.winDays),  color: "text-emerald-400", accent: "from-emerald-500/10 to-transparent", icon: TrendingUp },
              { label: "Loss Days", value: String(monthStats.lossDays), color: "text-red-400",     accent: "from-red-500/10 to-transparent",     icon: TrendingDown },
              { label: "Avg P&L",   value: `${monthStats.avgPnl >= 0 ? "+" : ""}${formatINR(Math.round(monthStats.avgPnl))}`, color: pnlColor(monthStats.avgPnl), accent: "from-blue-500/10 to-transparent", icon: Zap },
              { label: "Best Day",  value: monthStats.bestDay ? `+${formatINR(Math.round(monthStats.bestDay.pnl))}` : "—", color: "text-emerald-400", accent: "from-emerald-500/10 to-transparent", icon: Award },
              { label: "Worst Day", value: monthStats.worstDay ? `${formatINR(Math.round(monthStats.worstDay.pnl))}` : "—", color: "text-red-400", accent: "from-red-500/10 to-transparent", icon: Skull },
              { label: "Charges",   value: `₹${Math.round(monthStats.totalCharges).toLocaleString("en-IN")}`, color: "text-amber-400", accent: "from-amber-500/10 to-transparent", icon: Flame },
            ].map(s => (
              <div key={s.label} className="relative rounded-2xl border border-border/50 bg-card overflow-hidden group hover:border-border/80 hover:-translate-y-0.5 transition-all">
                <div className={cn("absolute inset-0 bg-gradient-to-br opacity-0 group-hover:opacity-100 transition-opacity", s.accent)} />
                <div className="relative p-3.5">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <s.icon className="h-3.5 w-3.5 text-muted-foreground/40" />
                    <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">{s.label}</span>
                  </div>
                  <p className={cn("text-lg font-extrabold font-mono", s.color)}>{s.value}</p>
                </div>
              </div>
            ))}
          </div>

          {/* ── Streaks + Daily Bars ──────────────────────────────────────── */}
          <div className="grid md:grid-cols-5 gap-5">
            {/* Current streak — hero */}
            <div className={cn("md:col-span-2 rounded-3xl border-2 p-6 flex flex-col items-center justify-center text-center relative overflow-hidden",
              streaks.currentStreak.type === "win" ? "border-emerald-500/25 bg-gradient-to-br from-emerald-500/[0.08] to-transparent" :
              streaks.currentStreak.type === "loss" ? "border-red-500/25 bg-gradient-to-br from-red-500/[0.08] to-transparent" : "border-border/40 bg-card")}>
              <div className={cn("absolute -right-8 -bottom-8 h-32 w-32 rounded-full opacity-[0.06]",
                streaks.currentStreak.type === "win" ? "bg-emerald-400" : streaks.currentStreak.type === "loss" ? "bg-red-400" : "bg-muted")} />
              <div className={cn("h-14 w-14 rounded-2xl flex items-center justify-center mb-3 shadow-lg relative",
                streaks.currentStreak.type === "win" ? "bg-emerald-500/20 shadow-emerald-500/15" :
                streaks.currentStreak.type === "loss" ? "bg-red-500/20 shadow-red-500/15" : "bg-accent")}>
                {streaks.currentStreak.type === "win" ? <Trophy className="h-7 w-7 text-emerald-400" /> :
                 streaks.currentStreak.type === "loss" ? <Skull className="h-7 w-7 text-red-400" /> :
                 <Minus className="h-7 w-7 text-muted-foreground" />}
              </div>
              <p className={cn("font-mono text-5xl font-extrabold mb-1",
                streaks.currentStreak.type === "win" ? "text-emerald-400" : streaks.currentStreak.type === "loss" ? "text-red-400" : "text-foreground")}>
                {streaks.currentStreak.count}
              </p>
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                Current {streaks.currentStreak.type === "win" ? "Winning" : streaks.currentStreak.type === "loss" ? "Losing" : "—"} Streak
              </p>

              {/* Mini streak records below */}
              <div className="flex items-center gap-5 mt-5 pt-4 border-t border-border/20 w-full justify-center">
                <div className="text-center">
                  <p className="font-mono text-lg font-extrabold text-emerald-400">{streaks.maxWin}</p>
                  <p className="text-[8px] font-bold uppercase text-muted-foreground">Best Win</p>
                </div>
                <div className="h-6 w-px bg-border/30" />
                <div className="text-center">
                  <p className="font-mono text-lg font-extrabold text-red-400">{streaks.maxLoss}</p>
                  <p className="text-[8px] font-bold uppercase text-muted-foreground">Worst Loss</p>
                </div>
                <div className="h-6 w-px bg-border/30" />
                <div className="text-center">
                  <p className="font-mono text-lg font-extrabold text-amber-400">{streaks.maxProfitableWeeks}</p>
                  <p className="text-[8px] font-bold uppercase text-muted-foreground">Best Weeks</p>
                </div>
              </div>

              {/* Streak tape */}
              {streaks.streakHistory.length > 0 && (
                <div className="flex flex-wrap justify-center gap-1 mt-4">
                  {streaks.streakHistory.map((s, i) => (
                    <span key={i} className={cn("rounded-lg px-2 py-0.5 text-[9px] font-extrabold font-mono",
                      s.type === "win" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400")}>
                      {s.type === "win" ? "W" : "L"}{s.count}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Daily P&L bars */}
            <div className="md:col-span-3 rounded-3xl border border-border/50 bg-card p-5 space-y-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary" /> Daily P&L
              </h3>
              <div className="space-y-0.5">
                {monthlyDays.filter(d => d.trades > 0).map(d => {
                  const pct = monthStats.maxAbsPnl > 0 ? (Math.abs(d.pnl) / monthStats.maxAbsPnl) * 100 : 0;
                  const isWin = d.pnl > 0;
                  const dayNum = d.date.slice(8);
                  const dayName = new Date(d.date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short" });
                  return (
                    <button key={d.date} onClick={() => setSelectedDate(d.date)}
                      className={cn("w-full flex items-center gap-2.5 py-1.5 rounded-xl hover:bg-accent/40 transition-all px-2 group",
                        selectedDate === d.date && "bg-accent/60 shadow-sm")}>
                      <div className="w-14 flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-mono font-bold text-foreground">{dayNum}</span>
                        <span className="text-[9px] text-muted-foreground/50">{dayName}</span>
                      </div>
                      <div className="flex-1 h-5 rounded-md bg-border/15 overflow-hidden relative">
                        <div className={cn("h-full rounded-md transition-all duration-700 ease-out",
                          isWin ? "bg-gradient-to-r from-emerald-500/70 to-emerald-400/40" :
                          d.pnl < 0 ? "bg-gradient-to-r from-red-500/70 to-red-400/40" : "bg-border/30")}
                          style={{ width: `${Math.max(3, pct)}%` }} />
                      </div>
                      <span className={cn("text-[11px] font-mono font-extrabold w-20 text-right", pnlColor(d.pnl))}>
                        {d.pnl >= 0 ? "+" : ""}{formatINR(Math.round(d.pnl))}
                      </span>
                      <span className="text-[9px] text-muted-foreground/40 w-6 text-right">{d.trades}t</span>
                    </button>
                  );
                })}
                {monthlyDays.filter(d => d.trades > 0).length === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-8">No trades this month</p>
                )}
              </div>
            </div>
          </div>

          {/* ── Calendar Heatmap ───────────────────────────────────────────── */}
          <div className="rounded-3xl border border-border/50 bg-card overflow-hidden">
            {/* Month navigation */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-border/30 bg-gradient-to-r from-accent/30 to-transparent">
              <button onClick={() => { if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); } else setViewMonth(m => m - 1); }}
                className="rounded-xl p-2 hover:bg-accent transition-all hover:shadow-sm">
                <ChevronLeft className="h-5 w-5 text-muted-foreground" />
              </button>
              <div className="text-center">
                <h3 className="text-lg font-extrabold text-foreground">{monthName}</h3>
                <p className="text-[10px] text-muted-foreground">Click any day for details</p>
              </div>
              <button onClick={() => { if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); } else setViewMonth(m => m + 1); }}
                className="rounded-xl p-2 hover:bg-accent transition-all hover:shadow-sm">
                <ChevronRight className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>

            <div className="p-5">
              {/* Weekday headers */}
              <div className="grid grid-cols-7 gap-2 mb-2">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => (
                  <div key={d} className="text-center text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 py-1">{d}</div>
                ))}
              </div>

              {/* Calendar cells */}
              <div className="grid grid-cols-7 gap-2">
                {calendarGrid.map((day, i) => {
                  if (day === null) return <div key={`e-${i}`} />;

                  const dateStr  = fmtDateStr(viewYear, viewMonth, day);
                  const stats    = dailyStats[dateStr];
                  const isToday  = dateStr === todayStr;
                  const isSelected = dateStr === selectedDate;
                  const pnl      = stats?.pnl ?? 0;
                  const hasTrades = (stats && stats.trades > 0) || (stats && pnl !== 0);

                  return (
                    <button key={dateStr} onClick={() => setSelectedDate(isSelected ? null : dateStr)}
                      className={cn(
                        "relative rounded-2xl p-2.5 min-h-[80px] text-left transition-all border-2",
                        isSelected ? "border-primary/50 ring-2 ring-primary/15 shadow-md" :
                        isToday    ? "border-primary/25" : "border-transparent",
                        hasTrades ? heatColor(pnl, monthStats.maxAbsPnl) : "bg-accent/5 hover:bg-accent/15",
                        hasTrades && "hover:shadow-md hover:-translate-y-0.5",
                        "group",
                      )}>
                      {/* Day number */}
                      <div className="flex items-center justify-between">
                        <span className={cn("text-sm font-bold",
                          isToday ? "text-primary" : hasTrades ? "text-foreground" : "text-muted-foreground/30")}>
                          {day}
                        </span>
                        {isToday && (
                          <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                        )}
                      </div>

                      {/* P&L */}
                      {hasTrades && (
                        <div className="mt-1.5">
                          <p className={cn("font-mono text-[11px] font-extrabold leading-none", pnlColor(pnl))}>
                            {pnl >= 0 ? "+" : ""}{formatINR(Math.round(pnl))}
                          </p>
                          {stats && stats.trades > 0 && (
                            <p className="text-[8px] text-muted-foreground/50 mt-1 font-medium">
                              {stats.trades} trades
                            </p>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Legend */}
              <div className="flex items-center justify-center gap-3 mt-5 pt-4 border-t border-border/20">
                {[
                  { color: "bg-red-500/40",     label: "Big Loss" },
                  { color: "bg-red-500/15",     label: "Small Loss" },
                  { color: "bg-accent/10",       label: "No Trades" },
                  { color: "bg-emerald-500/15", label: "Small Win" },
                  { color: "bg-emerald-500/40", label: "Big Win" },
                ].map(l => (
                  <div key={l.label} className="flex items-center gap-1.5">
                    <div className={cn("h-3 w-6 rounded-md", l.color)} />
                    <span className="text-[9px] text-muted-foreground font-medium">{l.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ── Day Detail (when clicked) ─────────────────────────────────── */}
          {selectedDate && (
            <div className="rounded-2xl border border-border/50 bg-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-foreground">
                  {new Date(selectedDate + "T00:00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                </h3>
                <button onClick={() => setSelectedDate(null)} className="text-xs text-muted-foreground hover:text-foreground">Close</button>
              </div>

              {selectedDayStats ? (
                <>
                  {/* Day summary */}
                  <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
                    <div className={cn("rounded-xl border p-3 text-center",
                      selectedDayStats.pnl >= 0 ? "border-emerald-500/20 bg-emerald-500/[0.04]" : "border-red-500/20 bg-red-500/[0.04]")}>
                      <p className={cn("text-lg font-extrabold font-mono", pnlColor(selectedDayStats.pnl))}>
                        {selectedDayStats.pnl >= 0 ? "+" : ""}{formatINR(Math.round(selectedDayStats.pnl))}
                      </p>
                      <p className="text-[9px] font-bold uppercase text-muted-foreground">Overall P&L</p>
                    </div>
                    <div className={cn("rounded-xl border p-3 text-center",
                      selectedDayStats.netPnl >= 0 ? "border-emerald-500/15 bg-emerald-500/[0.02]" : "border-red-500/15 bg-red-500/[0.02]")}>
                      <p className={cn("text-lg font-extrabold font-mono", pnlColor(selectedDayStats.netPnl))}>
                        {selectedDayStats.netPnl >= 0 ? "+" : ""}{formatINR(Math.round(selectedDayStats.netPnl))}
                      </p>
                      <p className="text-[9px] font-bold uppercase text-muted-foreground">Net P&L</p>
                    </div>
                    <div className="rounded-xl border border-amber-500/15 bg-amber-500/[0.02] p-3 text-center">
                      <p className="text-lg font-extrabold font-mono text-amber-400">₹{Math.round(selectedDayStats.charges).toLocaleString("en-IN")}</p>
                      <p className="text-[9px] font-bold uppercase text-muted-foreground">Charges</p>
                    </div>
                    <div className="rounded-xl border border-border/30 bg-background/50 p-3 text-center">
                      <p className="text-lg font-extrabold font-mono text-foreground">{selectedDayStats.trades}</p>
                      <p className="text-[9px] font-bold uppercase text-muted-foreground">Trades</p>
                    </div>
                    <div className="rounded-xl border border-border/30 bg-background/50 p-3 text-center">
                      <p className="text-lg font-extrabold font-mono text-emerald-400">{selectedDayStats.buyTrades}</p>
                      <p className="text-[9px] font-bold uppercase text-muted-foreground">Buys</p>
                    </div>
                    <div className="rounded-xl border border-border/30 bg-background/50 p-3 text-center">
                      <p className="text-lg font-extrabold font-mono text-red-400">{selectedDayStats.sellTrades}</p>
                      <p className="text-[9px] font-bold uppercase text-muted-foreground">Sells</p>
                    </div>
                    <div className="rounded-xl border border-border/30 bg-background/50 p-3 text-center">
                      <p className="text-lg font-extrabold font-mono text-blue-400">{selectedDayStats.instruments.size}</p>
                      <p className="text-[9px] font-bold uppercase text-muted-foreground">Instruments</p>
                    </div>
                  </div>

                  {/* Trade log for the day */}
                  {selectedDayTrades.length > 0 && (
                    <div className="rounded-xl border border-border/40 overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-border/40 bg-background/40">
                              {["Time", "Instrument", "Side", "Qty", "Price", "Value", "Brokerage", "STT", "Segment"].map(h => (
                                <th key={h} className="px-3 py-2.5 text-left text-[9px] font-bold uppercase tracking-widest text-muted-foreground/60">{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/20">
                            {selectedDayTrades.sort((a, b) => getTradeTime(a).localeCompare(getTradeTime(b))).map((t, i) => (
                              <tr key={i} className="hover:bg-accent/30 transition-colors">
                                <td className="px-3 py-2 font-mono text-[10px] text-muted-foreground">
                                  {getTradeTime(t)}
                                </td>
                                <td className="px-3 py-2 font-semibold text-foreground">{getTradeName(t)}</td>
                                <td className="px-3 py-2">
                                  <span className={cn("rounded px-1.5 py-0.5 text-[9px] font-bold",
                                    t.transactionType === "BUY" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400")}>
                                    {t.transactionType}
                                  </span>
                                </td>
                                <td className="px-3 py-2 font-mono">{t.tradedQuantity}</td>
                                <td className="px-3 py-2 font-mono">₹{t.tradedPrice.toFixed(2)}</td>
                                <td className="px-3 py-2 font-mono text-muted-foreground">₹{(t.tradedPrice * t.tradedQuantity).toLocaleString("en-IN", { maximumFractionDigits: 0 })}</td>
                                <td className="px-3 py-2 font-mono text-[10px] text-muted-foreground">{t.brokerageCharges ? `₹${t.brokerageCharges}` : "—"}</td>
                                <td className="px-3 py-2 font-mono text-[10px] text-muted-foreground">{t.stt ? `₹${t.stt.toFixed(0)}` : "—"}</td>
                                <td className="px-3 py-2 text-[9px] text-muted-foreground">{t.exchangeSegment}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-6">No trades on this date</p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
