"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine,
} from "recharts";
import { formatINR, cn } from "@/lib/utils";
import { useAccounts } from "@/lib/hooks";
import { getEncryptedToken } from "@/lib/firestore";
import { RefreshCw, TrendingUp, TrendingDown, Calendar } from "lucide-react";

interface DayPnl {
  date:      string;   // "01 Apr", "02 Apr", etc.
  rawDate:   string;   // "2026-04-01"
  pnl:       number;   // daily P&L
  cumPnl:    number;   // running cumulative
  trades:    number;
}

interface DhanTrade {
  transactionType: "BUY" | "SELL";
  securityId:      string;
  tradedQuantity:  number;
  tradedPrice:     number;
  exchangeTime:    string;
  createTime:      string;
}

function getTradeDate(t: DhanTrade): string {
  const ts = t.exchangeTime && t.exchangeTime !== "NA" ? t.exchangeTime
    : t.createTime && t.createTime !== "NA" ? t.createTime : "";
  return ts.slice(0, 10);
}

const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: { payload: DayPnl }[] }) => {
  if (active && payload && payload.length) {
    const d = payload[0].payload;
    return (
      <div className="rounded-xl border border-border/50 bg-card/95 backdrop-blur-xl px-4 py-3 shadow-xl text-xs space-y-1.5">
        <p className="font-semibold text-foreground">{d.date}</p>
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Day P&L:</span>
          <span className={cn("font-mono font-bold", d.pnl >= 0 ? "text-emerald-400" : "text-red-400")}>
            {d.pnl >= 0 ? "+" : ""}{formatINR(Math.round(d.pnl))}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Cumulative:</span>
          <span className={cn("font-mono font-bold", d.cumPnl >= 0 ? "text-emerald-400" : "text-red-400")}>
            {d.cumPnl >= 0 ? "+" : ""}{formatINR(Math.round(d.cumPnl))}
          </span>
        </div>
        <p className="text-muted-foreground/60">{d.trades} trades</p>
      </div>
    );
  }
  return null;
};

export function PnlChart() {
  const { accounts }              = useAccounts();
  const [chartData, setChartData] = useState<DayPnl[]>([]);
  const [loading, setLoading]     = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetchMonthlyPnl = useCallback(async () => {
    if (accounts.length === 0) { setLoading(false); return; }
    setLoading(true);

    try {
      // Use first account for trade history
      const acct = accounts[0];
      const encToken = await getEncryptedToken(acct.id);

      // Fetch current month's trades
      const now   = new Date();
      const year  = now.getFullYear();
      const month = now.getMonth();
      const from  = `${year}-${String(month + 1).padStart(2, "0")}-01`;
      const last  = new Date(year, month + 1, 0);
      const to    = `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, "0")}-${String(last.getDate()).padStart(2, "0")}`;

      // Fetch all pages of trade history
      const allTrades: DhanTrade[] = [];
      for (let page = 0; page < 20; page++) {
        try {
          const res = await fetch("/api/dhan/trade-history", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ encryptedToken: encToken, clientId: acct.dhanId, fromDate: from, toDate: to, page }),
          });
          const data = await res.json();
          if (data.error || !Array.isArray(data) || data.length === 0) break;
          allTrades.push(...data);
        } catch { break; }
      }

      // Also fetch today's trade book (history API doesn't include today)
      try {
        const todayRes = await fetch("/api/dhan/trades", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ encryptedToken: encToken, clientId: acct.dhanId }),
        });
        const todayData = await todayRes.json();
        if (Array.isArray(todayData)) allTrades.push(...todayData);
      } catch { /* market might be closed */ }

      // Dedup
      const seen = new Set<string>();
      const unique = allTrades.filter(t => {
        const d = getTradeDate(t);
        const k = `${t.securityId}-${d}-${t.tradedPrice}-${t.tradedQuantity}-${t.transactionType}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });

      // Sort chronologically
      unique.sort((a, b) => {
        const ta = (a.exchangeTime !== "NA" ? a.exchangeTime : a.createTime) || "";
        const tb = (b.exchangeTime !== "NA" ? b.exchangeTime : b.createTime) || "";
        return ta.localeCompare(tb);
      });

      // FIFO matching → daily P&L (same logic as diary)
      const openPositions: Record<string, { qty: number; price: number }[]> = {};
      const dailyPnl: Record<string, { pnl: number; trades: number }> = {};

      for (const t of unique) {
        const date = getTradeDate(t);
        if (!date || date.length < 10) continue;
        if (!dailyPnl[date]) dailyPnl[date] = { pnl: 0, trades: 0 };
        dailyPnl[date].trades++;

        const secId = t.securityId;
        if (!openPositions[secId]) openPositions[secId] = [];

        if (t.transactionType === "BUY") {
          let rem = t.tradedQuantity;
          while (rem > 0 && openPositions[secId].length > 0 && openPositions[secId][0].qty < 0) {
            const open = openPositions[secId][0];
            const match = Math.min(rem, Math.abs(open.qty));
            dailyPnl[date].pnl += (open.price - t.tradedPrice) * match;
            rem -= match; open.qty += match;
            if (open.qty === 0) openPositions[secId].shift();
          }
          if (rem > 0) openPositions[secId].push({ qty: rem, price: t.tradedPrice });
        } else {
          let rem = t.tradedQuantity;
          while (rem > 0 && openPositions[secId].length > 0 && openPositions[secId][0].qty > 0) {
            const open = openPositions[secId][0];
            const match = Math.min(rem, open.qty);
            dailyPnl[date].pnl += (t.tradedPrice - open.price) * match;
            rem -= match; open.qty -= match;
            if (open.qty === 0) openPositions[secId].shift();
          }
          if (rem > 0) openPositions[secId].push({ qty: -rem, price: t.tradedPrice });
        }
      }

      // Also get today's position-based P&L for unrealized
      const todayStr = now.toISOString().slice(0, 10);
      try {
        const posRes = await fetch("/api/dhan/portfolio", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ encryptedToken: encToken }),
        });
        const posData = await posRes.json();
        if (posData.positions && Array.isArray(posData.positions)) {
          let costBasis = 0, unrealized = 0;
          for (const p of posData.positions) {
            const entry = p.costPrice > 0 ? p.costPrice : p.buyAvg;
            if (p.positionType === "CLOSED") costBasis += (p.sellAvg - entry) * Math.max(p.buyQty, p.sellQty);
            else if (p.positionType === "LONG" && p.sellQty > 0) costBasis += (p.sellAvg - entry) * p.sellQty;
            else if (p.positionType === "SHORT" && p.buyQty > 0) costBasis += ((p.costPrice > 0 ? p.costPrice : p.sellAvg) - p.buyAvg) * p.buyQty;
            if (p.positionType !== "CLOSED") unrealized += p.unrealizedProfit ?? 0;
          }
          const posPnl = costBasis + unrealized;
          if (!dailyPnl[todayStr]) dailyPnl[todayStr] = { pnl: 0, trades: 0 };
          if (Math.abs(posPnl) > Math.abs(dailyPnl[todayStr].pnl)) {
            dailyPnl[todayStr].pnl = posPnl;
          }
        }
      } catch { /* non-critical */ }

      // Build chart data with cumulative P&L
      const sorted = Object.entries(dailyPnl)
        .filter(([d]) => d >= from)
        .sort(([a], [b]) => a.localeCompare(b));

      let cumPnl = 0;
      const points: DayPnl[] = sorted.map(([date, d]) => {
        cumPnl += d.pnl;
        const dt = new Date(date + "T00:00:00");
        return {
          date:    dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
          rawDate: date,
          pnl:     Math.round(d.pnl),
          cumPnl:  Math.round(cumPnl),
          trades:  d.trades,
        };
      });

      setChartData(points);
      setLastUpdated(new Date());
    } catch (err) {
      console.error("[PnlChart] Failed:", err);
    } finally { setLoading(false); }
  }, [accounts]);

  useEffect(() => { fetchMonthlyPnl(); }, [fetchMonthlyPnl]);

  // Stats
  const stats = useMemo(() => {
    if (chartData.length === 0) return { total: 0, winDays: 0, lossDays: 0, totalTrades: 0 };
    const total      = chartData[chartData.length - 1]?.cumPnl ?? 0;
    const winDays    = chartData.filter(d => d.pnl > 0).length;
    const lossDays   = chartData.filter(d => d.pnl < 0).length;
    const totalTrades = chartData.reduce((s, d) => s + d.trades, 0);
    return { total, winDays, lossDays, totalTrades };
  }, [chartData]);

  const isProfit    = stats.total >= 0;
  const lineColor   = isProfit ? "#10b981" : "#ef4444";
  const gradientId  = isProfit ? "pnlGradGreen" : "pnlGradRed";
  const monthName   = new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  const hasData     = chartData.length > 0;

  return (
    <Card className="glass overflow-hidden flex flex-col">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Calendar className="h-3.5 w-3.5 text-muted-foreground/50" />
              <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Monthly P&L — {monthName}</CardTitle>
            </div>
            <div className="flex items-center gap-3">
              <p className={cn("text-3xl font-extrabold tabular-nums font-mono",
                isProfit ? "text-emerald-400" : "text-red-400")}>
                {isProfit ? "+" : ""}{formatINR(stats.total)}
              </p>
              <div className={cn("h-7 w-7 rounded-lg flex items-center justify-center",
                isProfit ? "bg-emerald-500/15" : "bg-red-500/15")}>
                {isProfit ? <TrendingUp className="h-3.5 w-3.5 text-emerald-400" /> : <TrendingDown className="h-3.5 w-3.5 text-red-400" />}
              </div>
            </div>
          </div>
          <div className="text-right space-y-1.5">
            <div className="flex items-center gap-2 justify-end">
              {hasData && (
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9px] font-bold text-emerald-400">{stats.winDays}W</span>
                  <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[9px] font-bold text-red-400">{stats.lossDays}L</span>
                  <span className="rounded-full border border-border/40 px-2 py-0.5 text-[9px] font-medium text-muted-foreground">{stats.totalTrades}t</span>
                </div>
              )}
              <button onClick={fetchMonthlyPnl} disabled={loading}
                className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-foreground hover:bg-accent transition-all">
                <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
              </button>
            </div>
            {lastUpdated && (
              <p className="text-[10px] text-muted-foreground/40">
                {lastUpdated.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
              </p>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="pb-4 flex-1 min-h-0">
        {loading && !hasData ? (
          <div className="flex items-center justify-center h-full min-h-[280px]">
            <div className="h-6 w-6 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
          </div>
        ) : !hasData ? (
          <div className="flex items-center justify-center h-full min-h-[280px] text-xs text-muted-foreground/50">
            No trades this month yet
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%" minHeight={280}>
            <AreaChart data={chartData} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={lineColor} stopOpacity={0.3} />
                  <stop offset="100%" stopColor={lineColor} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 9, opacity: 0.5 }}
                axisLine={false}
                tickLine={false}
                interval={Math.max(0, Math.floor(chartData.length / 8))}
              />
              <YAxis
                tickFormatter={(v) => {
                  if (Math.abs(v) >= 100000) return `₹${(v / 100000).toFixed(1)}L`;
                  if (Math.abs(v) >= 1000) return `₹${(v / 1000).toFixed(0)}k`;
                  return `₹${v}`;
                }}
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 9, opacity: 0.5 }}
                axisLine={false}
                tickLine={false}
                width={52}
              />
              <ReferenceLine y={0} stroke="hsl(var(--muted-foreground))" strokeOpacity={0.15} strokeDasharray="4 4" />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="cumPnl"
                stroke={lineColor}
                strokeWidth={2.5}
                fill={`url(#${gradientId})`}
                dot={false}
                activeDot={{ r: 5, fill: lineColor, strokeWidth: 2, stroke: "hsl(var(--card))" }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
