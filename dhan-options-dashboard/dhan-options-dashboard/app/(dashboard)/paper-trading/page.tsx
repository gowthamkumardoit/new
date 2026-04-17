"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/lib/auth-context";
import { useAccounts } from "@/lib/hooks";
import {
  getOrCreatePaperAccount, updatePaperAccount, resetPaperAccount,
  getPaperOrders, getPaperPositions, getClosedPaperPositions, getEncryptedToken,
  addPaperOrder, addPaperPosition, updatePaperPosition, updatePaperAccount as updatePaperAcct,
} from "@/lib/firestore";
import type { PaperAccount, PaperOrder, PaperPosition } from "@/lib/types";
import { PAPER_CHARGES, DEFAULT_PAPER_CAPITAL } from "@/lib/types";
import { cn, formatINR } from "@/lib/utils";
import { TradingChart } from "@/components/charts/TradingChart";
import {
  Wallet, TrendingUp, TrendingDown, BarChart3, RefreshCw,
  Plus, Target, Shield, Zap, Award, Activity,
  CheckCircle2, AlertCircle, X, RotateCcw, Eye,
  ArrowUpDown, Clock, ChevronDown, Flame, Trophy,
} from "lucide-react";

// ── Types ────────────────────────────────────────────────────────────────────

type Tab = "positions" | "orders" | "closed" | "analytics";

interface OcEntry { last_price: number; oi: number; volume: number; implied_volatility: number; security_id?: number; securityId?: number; }
interface ChainData { last_price: number; oc: Record<string, { ce?: OcEntry; pe?: OcEntry }>; }

// ── Main Page ────────────────────────────────────────────────────────────────

export default function PaperTradingPage() {
  const { user }                           = useAuth();
  const { accounts }                       = useAccounts();
  const [account, setAccount]              = useState<PaperAccount | null>(null);
  const [positions, setPositions]          = useState<PaperPosition[]>([]);
  const [closedPositions, setClosedPositions] = useState<PaperPosition[]>([]);
  const [orders, setOrders]                = useState<PaperOrder[]>([]);
  const [loading, setLoading]              = useState(true);
  const [tab, setTab]                      = useState<Tab>("positions");
  const [toast, setToast]                  = useState<{ msg: string; ok: boolean } | null>(null);

  // Order form
  const [showOrder, setShowOrder]          = useState(false);
  const [orderInstrument, setOrderInstrument] = useState("");
  const [orderSecId, setOrderSecId]        = useState("");
  const [orderSegment, setOrderSegment]    = useState("NSE_FNO");
  const [orderSide, setOrderSide]          = useState<"BUY" | "SELL">("BUY");
  const [orderQty, setOrderQty]            = useState(1);
  const [orderLotSize, setOrderLotSize]    = useState(65);
  const [orderLtp, setOrderLtp]            = useState(0);
  const [orderIndex, setOrderIndex]        = useState("NIFTY");
  const [orderStrike, setOrderStrike]      = useState(0);
  const [orderOptType, setOrderOptType]    = useState<"CE" | "PE">("CE");
  const [orderExpiry, setOrderExpiry]      = useState("");
  const [orderNotes, setOrderNotes]        = useState("");
  const [executing, setExecuting]          = useState(false);

  // Chain for quick order
  const [chainData, setChainData]          = useState<ChainData | null>(null);
  const [selectedIndex, setSelectedIndex]  = useState<"NIFTY" | "BANKNIFTY" | "SENSEX">("NIFTY");
  const [expiryList, setExpiryList]        = useState<string[]>([]);
  const [selectedExpiry, setSelectedExpiry] = useState("");
  const [chainLoading, setChainLoading]    = useState(false);

  // Reset modal
  const [showReset, setShowReset]          = useState(false);
  const [resetAmount, setResetAmount]      = useState(DEFAULT_PAPER_CAPITAL);

  // Chart
  const [chartInstrument, setChartInstrument] = useState("");
  const [chartSecId, setChartSecId]        = useState("");
  const [chartSegment, setChartSegment]    = useState("NSE_FNO");
  const [chartInterval, setChartInterval]  = useState("5");
  const [chartCandles, setChartCandles]    = useState<{ timestamp: number; open: number; high: number; low: number; close: number; volume: number }[]>([]);
  const [chartLoading, setChartLoading]    = useState(false);

  function showToast(msg: string, ok: boolean) { setToast({ msg, ok }); setTimeout(() => setToast(null), 4000); }

  const lotSizes: Record<string, number> = { NIFTY: 65, BANKNIFTY: 30, SENSEX: 20 };

  // ── Load data ──────────────────────────────────────────────────────────────

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const acct = await getOrCreatePaperAccount(user.uid);
      setAccount(acct);
      const [pos, ord, closed] = await Promise.allSettled([
        getPaperPositions(acct.id),
        getPaperOrders(acct.id),
        getClosedPaperPositions(acct.id),
      ]);
      if (pos.status === "fulfilled") setPositions(pos.value.filter(p => p.positionType !== "CLOSED"));
      if (ord.status === "fulfilled") setOrders(ord.value);
      if (closed.status === "fulfilled") setClosedPositions(closed.value);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Fetch option chain for quick order ─────────────────────────────────────

  const fetchExpiries = useCallback(async () => {
    if (!accounts.length) return;
    try {
      const enc = await getEncryptedToken(accounts[0].id);
      const res = await fetch("/api/dhan/expiry-list", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encryptedToken: enc, clientId: accounts[0].dhanId, index: selectedIndex }),
      });
      const json = await res.json();
      const list: string[] = Array.isArray(json.data) ? json.data : [];
      setExpiryList(list);
      if (list.length > 0) setSelectedExpiry(list[0]);
    } catch { setExpiryList([]); }
  }, [accounts, selectedIndex]);

  const fetchChain = useCallback(async () => {
    if (!accounts.length || !selectedExpiry) return;
    setChainLoading(true);
    try {
      const enc = await getEncryptedToken(accounts[0].id);
      const res = await fetch("/api/dhan/option-chain", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encryptedToken: enc, clientId: accounts[0].dhanId, index: selectedIndex, expiryDate: selectedExpiry }),
      });
      const json = await res.json();
      const cd = json.data as ChainData;
      const oc: ChainData["oc"] = {};
      for (const [k, v] of Object.entries(cd?.oc ?? {})) oc[String(parseFloat(k))] = v;
      setChainData({ last_price: cd?.last_price ?? 0, oc });
    } catch { setChainData(null); }
    finally { setChainLoading(false); }
  }, [accounts, selectedIndex, selectedExpiry]);

  useEffect(() => { fetchExpiries(); }, [fetchExpiries]);
  useEffect(() => { if (selectedExpiry) fetchChain(); }, [selectedExpiry, fetchChain]);

  // Auto-refresh chain every 10 seconds during market hours only
  useEffect(() => {
    if (!selectedExpiry) return;
    const id = setInterval(() => {
      const now = new Date();
      const d = now.getDay(), h = now.getHours(), m = now.getMinutes();
      if (d > 0 && d < 6 && (h * 60 + m) >= 555 && (h * 60 + m) <= 930) fetchChain();
    }, 10_000);
    return () => clearInterval(id);
  }, [selectedExpiry, fetchChain]);

  // Visible strikes around ATM
  const visibleStrikes = useMemo(() => {
    if (!chainData) return [];
    const strikes = Object.keys(chainData.oc).map(Number).sort((a, b) => a - b);
    const atm = strikes.reduce((prev, curr) => Math.abs(curr - chainData.last_price) < Math.abs(prev - chainData.last_price) ? curr : prev, strikes[0] ?? 0);
    const idx = strikes.indexOf(atm);
    return strikes.slice(Math.max(0, idx - 8), idx + 9);
  }, [chainData]);

  // ── Execute order ──────────────────────────────────────────────────────────

  async function executeOrder() {
    if (!user || !account || !orderInstrument || !orderLtp) {
      showToast("Missing order details", false);
      return;
    }
    setExecuting(true);
    try {
      // Refresh account balance before trade
      const freshAccount = await getOrCreatePaperAccount(user.uid);
      console.log("[PaperTrade] Fresh account:", freshAccount.id, "balance:", freshAccount.currentBalance);
      setAccount(freshAccount);

      // Safety: if balance is 0 on a supposedly funded account, use the state value
      const workingBalance = freshAccount.currentBalance > 0 ? freshAccount.currentBalance : (account?.currentBalance ?? 0);

      const totalQty = orderQty * orderLotSize;
      const fillPrice = orderLtp;
      const tradeValue = fillPrice * totalQty;
      const secId = orderSecId || `${orderIndex}_${orderStrike}_${orderOptType}`;

      // Calculate charges
      const brokerage = 20;
      const stt = orderSide === "SELL" ? tradeValue * 0.000625 : 0;
      const exchangeCharges = tradeValue * 0.000495;
      const gst = (brokerage + exchangeCharges) * 0.18;
      const stampDuty = orderSide === "BUY" ? tradeValue * 0.00003 : 0;
      const totalCharges = Math.round((brokerage + stt + exchangeCharges + gst + stampDuty) * 100) / 100;

      // Check balance (only for BUY — selling receives premium)
      if (orderSide === "BUY") {
        const required = tradeValue + totalCharges;
        console.log("[PaperTrade] Balance check:", { required, workingBalance, tradeValue, totalCharges, fillPrice, totalQty });
        if (workingBalance < required) {
          throw new Error(`Insufficient balance. Need ₹${Math.round(required).toLocaleString("en-IN")} but have ₹${Math.round(workingBalance).toLocaleString("en-IN")}`);
        }
      }

      // 1. Create paper order in Firestore
      await addPaperOrder({
        userId: user.uid, accountId: account.id,
        instrument: orderInstrument, securityId: secId,
        exchangeSegment: orderSegment, transactionType: orderSide,
        orderType: "MARKET", productType: "POSITIONAL",
        quantity: totalQty, lotSize: orderLotSize,
        price: fillPrice, triggerPrice: 0,
        filledPrice: fillPrice, filledQty: totalQty,
        status: "EXECUTED",
        brokerage, stt, exchangeCharges, gst, stampDuty, totalCharges,
        notes: orderNotes,
        executedAt: null,
      });

      // 2. Find existing open position for this instrument (fetch fresh from Firestore)
      const freshPositions = await getPaperPositions(freshAccount.id);
      const existingPos = freshPositions.find(p => p.securityId === secId && p.positionType !== "CLOSED");

      let realizedPnl = 0;
      let positionAction = "opened";

      if (!existingPos) {
        // New position
        await addPaperPosition({
          userId: user.uid, accountId: account.id,
          instrument: orderInstrument, securityId: secId,
          exchangeSegment: orderSegment,
          positionType: orderSide === "BUY" ? "LONG" : "SHORT",
          productType: "POSITIONAL",
          quantity: orderSide === "BUY" ? totalQty : -totalQty,
          lotSize: orderLotSize, avgEntryPrice: fillPrice,
          currentPrice: fillPrice, unrealizedPnl: 0, realizedPnl: 0,
          totalCharges,
          index: orderIndex, strike: orderStrike,
          optionType: orderOptType, expiryDate: orderExpiry,
          closedAt: null,
        });
      } else {
        const currentQty = existingPos.quantity;
        const newQty = orderSide === "BUY" ? currentQty + totalQty : currentQty - totalQty;

        // Calculate realized P&L for closing portion
        if ((currentQty > 0 && orderSide === "SELL") || (currentQty < 0 && orderSide === "BUY")) {
          const closingQty = Math.min(Math.abs(currentQty), totalQty);
          realizedPnl = currentQty > 0
            ? (fillPrice - existingPos.avgEntryPrice) * closingQty
            : (existingPos.avgEntryPrice - fillPrice) * closingQty;
        }

        if (newQty === 0) {
          // Fully closed
          await updatePaperPosition(existingPos.id, {
            positionType: "CLOSED", quantity: 0, currentPrice: fillPrice,
            unrealizedPnl: 0, realizedPnl: (existingPos.realizedPnl ?? 0) + realizedPnl,
            totalCharges: (existingPos.totalCharges ?? 0) + totalCharges,
          });
          positionAction = "closed";
        } else if ((currentQty > 0 && newQty > 0) || (currentQty < 0 && newQty < 0)) {
          // Adding to position
          const totalCost = Math.abs(currentQty) * existingPos.avgEntryPrice + totalQty * fillPrice;
          const newAvg = totalCost / (Math.abs(currentQty) + totalQty);
          await updatePaperPosition(existingPos.id, {
            quantity: newQty, avgEntryPrice: newAvg,
            totalCharges: (existingPos.totalCharges ?? 0) + totalCharges,
          });
          positionAction = "added";
        } else {
          // Flipped — close old, open new
          await updatePaperPosition(existingPos.id, {
            positionType: "CLOSED", quantity: 0, unrealizedPnl: 0,
            realizedPnl: (existingPos.realizedPnl ?? 0) + realizedPnl,
            totalCharges: (existingPos.totalCharges ?? 0) + totalCharges,
          });
          await addPaperPosition({
            userId: user.uid, accountId: account.id,
            instrument: orderInstrument, securityId: secId,
            exchangeSegment: orderSegment,
            positionType: newQty > 0 ? "LONG" : "SHORT",
            productType: "POSITIONAL", quantity: newQty,
            lotSize: orderLotSize, avgEntryPrice: fillPrice,
            currentPrice: fillPrice, unrealizedPnl: 0, realizedPnl: 0,
            totalCharges: 0,
            index: orderIndex, strike: orderStrike,
            optionType: orderOptType, expiryDate: orderExpiry,
            closedAt: null,
          });
          positionAction = "flipped";
        }
      }

      // 3. Update paper account balance
      const balanceChange = orderSide === "BUY" ? -(tradeValue + totalCharges) : (tradeValue - totalCharges);
      await updatePaperAccount(freshAccount.id, {
        currentBalance: workingBalance + balanceChange,
        totalPnl: (freshAccount.totalPnl ?? 0) + realizedPnl,
        todayPnl: (freshAccount.todayPnl ?? 0) + realizedPnl,
        totalTrades: (freshAccount.totalTrades ?? 0) + 1,
        ...(realizedPnl > 0 ? { winTrades: (freshAccount.winTrades ?? 0) + 1 } : {}),
        ...(realizedPnl < 0 ? { lossTrades: (freshAccount.lossTrades ?? 0) + 1 } : {}),
      });

      showToast(`${orderSide} ${orderInstrument} × ${orderQty} lot${orderQty > 1 ? "s" : ""} @ ₹${fillPrice.toFixed(2)} — ${positionAction}`, true);
      setShowOrder(false);
      await loadData();
    } catch (err: unknown) {
      console.error("[PaperTrade] Execute error:", err);
      showToast(err instanceof Error ? err.message : "Failed to execute order", false);
    } finally { setExecuting(false); }
  }

  // Quick order from chain
  // ── Chart fetch ─────────────────────────────────────────────────────────────

  const fetchChart = useCallback(async (secId: string, segment: string, intvl: string) => {
    if (!accounts.length || !secId) return;
    setChartLoading(true);
    try {
      const enc = await getEncryptedToken(accounts[0].id);
      const now = new Date();
      const fmtD = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const instrument = segment.includes("FNO") ? "OPTIDX" : "EQUITY";

      let candles: { timestamp: number; open: number; high: number; low: number; close: number; volume: number }[] = [];

      if (intvl === "1D") {
        // Daily chart — use /charts/historical (no interval param)
        const fromD = new Date(now); fromD.setDate(fromD.getDate() - 60);
        const res = await fetch("/api/dhan/historical", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            encryptedToken: enc, clientId: accounts[0].dhanId,
            securityId: secId, exchangeSegment: segment, instrument,
            fromDate: fmtD(fromD), toDate: fmtD(now),
          }),
        });
        const json = await res.json();
        const data = json.data ?? json;
        if (data?.open && Array.isArray(data.open)) {
          candles = data.open.map((_: number, i: number) => ({
            timestamp: data.timestamp?.[i] ?? 0, open: data.open[i],
            high: data.high[i], low: data.low[i], close: data.close[i],
            volume: data.volume?.[i] ?? 0,
          }));
        }
      } else {
        // Intraday chart — use /charts/intraday for last 5 trading days
        // Dhan intraday endpoint: POST /v2/charts/intraday
        // Fetch each day separately and merge
        const days: string[] = [];
        const d = new Date(now);
        for (let i = 0; i < 10 && days.length < 5; i++) {
          d.setDate(d.getDate() - (i === 0 ? 0 : 1));
          const dow = d.getDay();
          if (dow > 0 && dow < 6) days.push(fmtD(d));
        }
        days.reverse();

        for (const day of days) {
          try {
            const res = await fetch("/api/dhan/historical", {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                encryptedToken: enc, clientId: accounts[0].dhanId,
                securityId: secId, exchangeSegment: segment, instrument,
                fromDate: day, toDate: day, interval: intvl,
              }),
            });
            const json = await res.json();
            const data = json.data ?? json;
            if (data?.open && Array.isArray(data.open) && data.open.length > 1) {
              const dayCandles = data.open.map((_: number, i: number) => ({
                timestamp: data.timestamp?.[i] ?? 0, open: data.open[i],
                high: data.high[i], low: data.low[i], close: data.close[i],
                volume: data.volume?.[i] ?? 0,
              }));
              candles.push(...dayCandles);
            }
          } catch { /* skip this day */ }
        }
      }

      setChartCandles(candles);
    } catch (err) {
      console.error("[Chart]", err);
      setChartCandles([]);
    } finally { setChartLoading(false); }
  }, [accounts]);

  // Load chart when instrument selected from chain
  function loadChart(secId: string, segment: string, instrument: string) {
    setChartSecId(secId);
    setChartSegment(segment);
    setChartInstrument(instrument);
    fetchChart(secId, segment, chartInterval);
  }

  // Reload when interval changes
  useEffect(() => {
    if (chartSecId) fetchChart(chartSecId, chartSegment, chartInterval);
  }, [chartInterval]);

  function quickOrder(strike: number, type: "CE" | "PE", side: "BUY" | "SELL") {
    const entry = type === "CE" ? chainData?.oc[String(strike)]?.ce : chainData?.oc[String(strike)]?.pe;
    if (!entry) return;
    setOrderInstrument(`${selectedIndex} ${strike} ${type}`);
    setOrderSecId(`${selectedIndex}_${strike}_${type}`);
    setOrderSegment(selectedIndex === "SENSEX" ? "BSE_FNO" : "NSE_FNO");
    setOrderSide(side);
    setOrderLtp(entry.last_price);
    setOrderLotSize(lotSizes[selectedIndex] ?? 65);
    setOrderIndex(selectedIndex);
    setOrderStrike(strike);
    setOrderOptType(type);
    setOrderExpiry(selectedExpiry);
    setOrderQty(1);
    setOrderNotes("");
    setShowOrder(true);
  }

  // ── Stats ──────────────────────────────────────────────────────────────────

  const openPnl = positions.reduce((s, p) => s + (p.unrealizedPnl ?? 0), 0);
  const totalValue = (account?.currentBalance ?? 0) + (account?.usedMargin ?? 0) + openPnl;
  const returnPct = account ? ((totalValue - account.initialCapital) / account.initialCapital * 100) : 0;
  const winRate = account && account.totalTrades > 0 ? (account.winTrades / account.totalTrades * 100) : 0;

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-5 grid-pattern">

      {/* Toast */}
      {toast && (
        <div className={cn("fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-2xl border px-5 py-3.5 shadow-2xl text-sm font-medium animate-slide-up",
          toast.ok ? "border-primary/25 bg-card text-primary" : "border-rose-500/25 bg-card text-rose-400")}>
          {toast.ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-violet-500/20 to-purple-500/10 border border-violet-500/20 flex items-center justify-center">
              <Activity className="h-5 w-5 text-violet-400" />
            </div>
            Paper Trading
          </h1>
          <p className="text-sm text-muted-foreground mt-1 ml-[52px]">
            Practice with ₹{((account?.initialCapital ?? 0) / 100000).toFixed(0)}L virtual capital — zero risk, real market prices
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowReset(true)}
            className="flex items-center gap-2 rounded-xl border border-border/50 px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-all">
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
          <button onClick={loadData}
            className="flex items-center gap-2 rounded-xl border border-border/50 px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-all">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* ── Wallet Hero ───────────────────────────────────────────────────── */}
      <div className={cn("relative rounded-3xl border-2 overflow-hidden",
        returnPct >= 0 ? "border-violet-500/25" : "border-red-500/25")}>
        <div className="absolute inset-0 bg-gradient-to-br from-violet-500/[0.06] via-purple-500/[0.03] to-transparent" />
        <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-violet-400 opacity-[0.03]" />
        <div className="relative px-7 py-6">
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-5">
            <div className="lg:col-span-2">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Portfolio Value</p>
              <p className="font-mono text-3xl font-extrabold text-foreground">₹{Math.round(totalValue).toLocaleString("en-IN")}</p>
              <p className={cn("text-xs font-mono font-bold mt-1", returnPct >= 0 ? "text-emerald-400" : "text-red-400")}>
                {returnPct >= 0 ? "+" : ""}{returnPct.toFixed(2)}% from ₹{(account?.initialCapital ?? 0).toLocaleString("en-IN")}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Available</p>
              <p className="font-mono text-xl font-extrabold text-foreground">₹{Math.round(account?.currentBalance ?? 0).toLocaleString("en-IN")}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Open P&L</p>
              <p className={cn("font-mono text-xl font-extrabold", openPnl >= 0 ? "text-emerald-400" : "text-red-400")}>
                {openPnl >= 0 ? "+" : ""}{formatINR(Math.round(openPnl))}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Realized P&L</p>
              <p className={cn("font-mono text-xl font-extrabold", (account?.totalPnl ?? 0) >= 0 ? "text-emerald-400" : "text-red-400")}>
                {(account?.totalPnl ?? 0) >= 0 ? "+" : ""}{formatINR(Math.round(account?.totalPnl ?? 0))}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Win Rate</p>
              <p className={cn("font-mono text-xl font-extrabold", winRate >= 50 ? "text-emerald-400" : "text-red-400")}>
                {winRate.toFixed(0)}%
              </p>
              <p className="text-[9px] text-muted-foreground">{account?.totalTrades ?? 0} trades</p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Quick Option Chain + Order ─────────────────────────────────────── */}
      <div className="rounded-2xl border border-border/50 bg-card overflow-hidden">
        {/* Controls */}
        <div className="flex flex-wrap items-center gap-3 px-5 py-3 border-b border-border/30 bg-accent/20">
          <div className="flex rounded-xl border border-border/50 overflow-hidden">
            {(["NIFTY", "BANKNIFTY", "SENSEX"] as const).map(idx => (
              <button key={idx} onClick={() => setSelectedIndex(idx)}
                className={cn("px-3 py-1.5 text-xs font-medium transition-all",
                  selectedIndex === idx ? "bg-violet-500/15 text-violet-400" : "text-muted-foreground hover:text-foreground")}>
                {idx}
              </button>
            ))}
          </div>
          <div className="relative">
            <select value={selectedExpiry} onChange={e => setSelectedExpiry(e.target.value)}
              className="appearance-none rounded-xl border border-border/50 bg-card pl-3 pr-8 py-1.5 text-xs text-foreground focus:outline-none cursor-pointer">
              {expiryList.map(e => <option key={e} value={e}>{e}</option>)}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground pointer-events-none" />
          </div>
          {chainLoading && <RefreshCw className="h-3 w-3 animate-spin text-muted-foreground ml-2" />}
          {chainData && (
            <div className="ml-auto flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                <span className="text-[10px] text-emerald-400 font-medium">LIVE</span>
              </div>
              <span className="font-mono text-sm font-bold text-foreground">
                Spot: {chainData.last_price.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </span>
            </div>
          )}
        </div>

        {/* Mini option chain with BUY/SELL buttons */}
        {chainLoading ? (
          <div className="flex justify-center py-10">
            <div className="h-6 w-6 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
          </div>
        ) : chainData && visibleStrikes.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border/30 bg-background/40">
                  <th className="px-2 py-2 text-[9px] text-emerald-400 font-bold uppercase">Buy CE</th>
                  <th className="px-2 py-2 text-[9px] text-red-400 font-bold uppercase">Sell CE</th>
                  <th className="px-2 py-2 text-[9px] text-muted-foreground font-bold uppercase">CE LTP</th>
                  <th className="px-2 py-2 text-[9px] text-muted-foreground font-bold uppercase">CE IV</th>
                  <th className="px-3 py-2 text-center text-[9px] font-bold uppercase text-foreground">Strike</th>
                  <th className="px-2 py-2 text-[9px] text-muted-foreground font-bold uppercase">PE IV</th>
                  <th className="px-2 py-2 text-[9px] text-muted-foreground font-bold uppercase">PE LTP</th>
                  <th className="px-2 py-2 text-[9px] text-emerald-400 font-bold uppercase">Buy PE</th>
                  <th className="px-2 py-2 text-[9px] text-red-400 font-bold uppercase">Sell PE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/15">
                {visibleStrikes.map(strike => {
                  const ce = chainData.oc[String(strike)]?.ce;
                  const pe = chainData.oc[String(strike)]?.pe;
                  const isATM = Math.abs(strike - chainData.last_price) === Math.min(...visibleStrikes.map(s => Math.abs(s - chainData.last_price)));
                  return (
                    <tr key={strike} className={cn("hover:bg-accent/30 transition-colors", isATM && "bg-violet-500/[0.05]")}>
                      <td className="px-2 py-1.5">
                        <button onClick={() => quickOrder(strike, "CE", "BUY")} disabled={!ce?.last_price}
                          className="rounded-lg bg-emerald-500/10 px-2 py-1 text-[10px] font-bold text-emerald-400 hover:bg-emerald-500/25 transition-all disabled:opacity-30 w-full">B</button>
                      </td>
                      <td className="px-2 py-1.5">
                        <button onClick={() => quickOrder(strike, "CE", "SELL")} disabled={!ce?.last_price}
                          className="rounded-lg bg-red-500/10 px-2 py-1 text-[10px] font-bold text-red-400 hover:bg-red-500/25 transition-all disabled:opacity-30 w-full">S</button>
                      </td>
                      <td className="px-2 py-1.5 font-mono text-emerald-400/80 cursor-pointer hover:underline hover:text-emerald-300 transition-colors"
                        onClick={() => ce?.last_price && loadChart(
                          String(ce.security_id ?? ce.securityId ?? ""),
                          selectedIndex === "SENSEX" ? "BSE_FNO" : "NSE_FNO",
                          `${selectedIndex} ${strike} CE`
                        )}>{ce?.last_price?.toFixed(2) ?? "—"}</td>
                      <td className="px-2 py-1.5 font-mono text-muted-foreground/50">{ce?.implied_volatility?.toFixed(1) ?? "—"}%</td>
                      <td className={cn("px-3 py-1.5 text-center font-mono font-bold", isATM ? "text-violet-400" : "text-foreground/60")}>
                        {strike} {isATM && <span className="text-[7px] text-violet-400 ml-0.5">ATM</span>}
                      </td>
                      <td className="px-2 py-1.5 font-mono text-muted-foreground/50">{pe?.implied_volatility?.toFixed(1) ?? "—"}%</td>
                      <td className="px-2 py-1.5 font-mono text-red-400/80 cursor-pointer hover:underline hover:text-red-300 transition-colors"
                        onClick={() => pe?.last_price && loadChart(
                          String(pe.security_id ?? pe.securityId ?? ""),
                          selectedIndex === "SENSEX" ? "BSE_FNO" : "NSE_FNO",
                          `${selectedIndex} ${strike} PE`
                        )}>{pe?.last_price?.toFixed(2) ?? "—"}</td>
                      <td className="px-2 py-1.5">
                        <button onClick={() => quickOrder(strike, "PE", "BUY")} disabled={!pe?.last_price}
                          className="rounded-lg bg-emerald-500/10 px-2 py-1 text-[10px] font-bold text-emerald-400 hover:bg-emerald-500/25 transition-all disabled:opacity-30 w-full">B</button>
                      </td>
                      <td className="px-2 py-1.5">
                        <button onClick={() => quickOrder(strike, "PE", "SELL")} disabled={!pe?.last_price}
                          className="rounded-lg bg-red-500/10 px-2 py-1 text-[10px] font-bold text-red-400 hover:bg-red-500/25 transition-all disabled:opacity-30 w-full">S</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-10 text-center text-xs text-muted-foreground">
            {accounts.length === 0 ? "Add a Dhan account to fetch live prices" : "Loading option chain..."}
          </div>
        )}
      </div>

      {/* ── Chart Section ────────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-border/50 bg-card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-border/30 bg-accent/20">
          <div className="flex items-center gap-3">
            <BarChart3 className="h-4 w-4 text-violet-400" />
            <span className="text-sm font-bold text-foreground">
              {chartInstrument || "Select an option from the chain to view chart"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {/* Interval selector */}
            {(["1", "3", "5", "15", "60", "1D"] as const).map(iv => (
              <button key={iv} onClick={() => { setChartInterval(iv); if (chartSecId) fetchChart(chartSecId, chartSegment, iv); }}
                className={cn("rounded-lg px-2.5 py-1 text-[10px] font-bold transition-all",
                  chartInterval === iv ? "bg-violet-500/20 text-violet-400" : "text-muted-foreground hover:text-foreground hover:bg-accent/50")}>
                {iv === "1" ? "1m" : iv === "3" ? "3m" : iv === "5" ? "5m" : iv === "15" ? "15m" : iv === "60" ? "1h" : "1D"}
              </button>
            ))}
            {chartSecId && (
              <button onClick={() => fetchChart(chartSecId, chartSegment, chartInterval)} disabled={chartLoading}
                className="rounded-lg p-1 text-muted-foreground hover:text-foreground transition-all">
                <RefreshCw className={cn("h-3.5 w-3.5", chartLoading && "animate-spin")} />
              </button>
            )}
          </div>
        </div>
        <div className="p-3">
          {chartLoading ? (
            <div className="flex items-center justify-center" style={{ height: 550 }}>
              <div className="h-6 w-6 rounded-full border-2 border-violet-400/30 border-t-violet-400 animate-spin" />
            </div>
          ) : chartCandles.length > 0 ? (
            <TradingChart
              candles={chartCandles}
              height={550}
              trades={orders
                .filter(o => o.securityId === chartSecId && o.status === "EXECUTED" && o.executedAt)
                .map(o => ({
                  time: typeof o.executedAt === "object" && o.executedAt && "toMillis" in o.executedAt
                    ? Math.floor(o.executedAt.toMillis() / 1000) : 0,
                  side: o.transactionType,
                  price: o.filledPrice,
                }))}
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-muted-foreground" style={{ height: 550 }}>
              <BarChart3 className="h-10 w-10 text-muted-foreground/15 mb-3" />
              <p className="text-xs">Click any CE/PE LTP in the option chain to load its chart</p>
            </div>
          )}
        </div>
      </div>

      {/* ── Tabs ──────────────────────────────────────────────────────────── */}
      <div className="flex gap-1 border-b border-border/30 pb-px">
        {([
          { key: "positions" as Tab, label: "Open Positions", count: positions.length },
          { key: "orders" as Tab,    label: "Order Book",     count: orders.length },
          { key: "closed" as Tab,    label: "Closed Trades",  count: closedPositions.length },
          { key: "analytics" as Tab, label: "Analytics",      count: null },
        ]).map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={cn("px-4 py-2.5 text-sm font-medium border-b-2 transition-all -mb-px",
              tab === t.key ? "border-violet-400 text-violet-400" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {t.label}
            {t.count !== null && <span className={cn("ml-1.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold",
              tab === t.key ? "bg-violet-500/20 text-violet-400" : "bg-white/10 text-muted-foreground")}>{t.count}</span>}
          </button>
        ))}
      </div>

      {/* ── Tab: Open Positions ────────────────────────────────────────────── */}
      {tab === "positions" && (
        <div className="rounded-2xl border border-border/50 bg-card overflow-hidden">
          {positions.length === 0 ? (
            <div className="py-14 text-center">
              <Activity className="mx-auto h-10 w-10 text-muted-foreground/20 mb-3" />
              <p className="text-sm text-muted-foreground">No open paper positions</p>
              <p className="text-xs text-muted-foreground/60 mt-1">Click B/S on the option chain above to place your first paper trade</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border/30 bg-background/40">
                    {["Instrument", "Type", "Qty", "Avg Entry", "LTP", "P&L", "Charges"].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">{h}</th>
                    ))}
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">Exit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/20">
                  {positions.map(p => (
                    <tr key={p.id} className="hover:bg-accent/30 transition-colors">
                      <td className="px-4 py-3 font-semibold text-foreground">{p.instrument}</td>
                      <td className="px-4 py-3">
                        <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold",
                          p.positionType === "LONG" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400")}>{p.positionType}</span>
                      </td>
                      <td className="px-4 py-3 font-mono">{Math.abs(p.quantity)}</td>
                      <td className="px-4 py-3 font-mono">₹{p.avgEntryPrice.toFixed(2)}</td>
                      <td className="px-4 py-3 font-mono">₹{p.currentPrice.toFixed(2)}</td>
                      <td className="px-4 py-3">
                        <span className={cn("font-mono font-bold", p.unrealizedPnl >= 0 ? "text-emerald-400" : "text-red-400")}>
                          {p.unrealizedPnl >= 0 ? "+" : ""}{formatINR(Math.round(p.unrealizedPnl))}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">₹{p.totalCharges.toFixed(0)}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => {
                          setOrderInstrument(p.instrument);
                          setOrderSecId(p.securityId);
                          setOrderSegment(p.exchangeSegment);
                          setOrderSide(p.quantity > 0 ? "SELL" : "BUY");
                          setOrderLtp(p.currentPrice);
                          setOrderLotSize(p.lotSize);
                          setOrderQty(Math.abs(p.quantity) / p.lotSize);
                          setOrderIndex(p.index);
                          setOrderStrike(p.strike);
                          setOrderOptType(p.optionType as "CE" | "PE");
                          setOrderExpiry(p.expiryDate);
                          setShowOrder(true);
                        }}
                          className="rounded-lg bg-violet-500/15 px-3 py-1 text-[10px] font-bold text-violet-400 hover:bg-violet-500/25 transition-all">
                          Exit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Tab: Order Book ────────────────────────────────────────────────── */}
      {tab === "orders" && (
        <div className="rounded-2xl border border-border/50 bg-card overflow-hidden">
          {orders.length === 0 ? (
            <div className="py-14 text-center">
              <Clock className="mx-auto h-10 w-10 text-muted-foreground/20 mb-3" />
              <p className="text-sm text-muted-foreground">No paper orders yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border/30 bg-background/40">
                    {["Time", "Instrument", "Side", "Qty", "Fill Price", "Value", "Charges", "Status"].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/20">
                  {orders.slice(0, 50).map(o => (
                    <tr key={o.id} className="hover:bg-accent/30 transition-colors">
                      <td className="px-4 py-3 text-[10px] text-muted-foreground">
                        {o.executedAt && typeof o.executedAt === "object" && "toMillis" in o.executedAt
                          ? new Date(o.executedAt.toMillis()).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
                          : "—"}
                      </td>
                      <td className="px-4 py-3 font-semibold text-foreground">{o.instrument}</td>
                      <td className="px-4 py-3">
                        <span className={cn("rounded-md px-2 py-0.5 text-[10px] font-bold",
                          o.transactionType === "BUY" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400")}>{o.transactionType}</span>
                      </td>
                      <td className="px-4 py-3 font-mono">{o.filledQty}</td>
                      <td className="px-4 py-3 font-mono">₹{o.filledPrice.toFixed(2)}</td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">₹{Math.round(o.filledPrice * o.filledQty).toLocaleString("en-IN")}</td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">₹{o.totalCharges.toFixed(0)}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9px] font-bold text-emerald-400">EXECUTED</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Tab: Closed Trades ─────────────────────────────────────────────── */}
      {tab === "closed" && (
        <div className="rounded-2xl border border-border/50 bg-card overflow-hidden">
          {closedPositions.length === 0 ? (
            <div className="py-14 text-center">
              <Trophy className="mx-auto h-10 w-10 text-muted-foreground/20 mb-3" />
              <p className="text-sm text-muted-foreground">No closed paper trades yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border/30 bg-background/40">
                    {["Instrument", "Type", "Qty", "Entry", "Exit", "P&L", "Charges", "Net P&L"].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/20">
                  {closedPositions.map(p => {
                    const netPnl = p.realizedPnl - p.totalCharges;
                    return (
                      <tr key={p.id} className="hover:bg-accent/30 transition-colors">
                        <td className="px-4 py-3 font-semibold text-foreground">{p.instrument}</td>
                        <td className="px-4 py-3 text-[10px] text-muted-foreground">{p.quantity > 0 ? "Long" : "Short"}</td>
                        <td className="px-4 py-3 font-mono">{Math.abs(p.quantity)}</td>
                        <td className="px-4 py-3 font-mono">₹{p.avgEntryPrice.toFixed(2)}</td>
                        <td className="px-4 py-3 font-mono">₹{p.currentPrice.toFixed(2)}</td>
                        <td className="px-4 py-3">
                          <span className={cn("font-mono font-bold", p.realizedPnl >= 0 ? "text-emerald-400" : "text-red-400")}>
                            {p.realizedPnl >= 0 ? "+" : ""}{formatINR(Math.round(p.realizedPnl))}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-muted-foreground">₹{p.totalCharges.toFixed(0)}</td>
                        <td className="px-4 py-3">
                          <span className={cn("font-mono font-extrabold", netPnl >= 0 ? "text-emerald-400" : "text-red-400")}>
                            {netPnl >= 0 ? "+" : ""}{formatINR(Math.round(netPnl))}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Tab: Analytics ─────────────────────────────────────────────────── */}
      {tab === "analytics" && account && (
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Total Trades",   value: String(account.totalTrades), color: "text-foreground", icon: Activity },
            { label: "Win Trades",     value: String(account.winTrades),   color: "text-emerald-400", icon: TrendingUp },
            { label: "Loss Trades",    value: String(account.lossTrades),  color: "text-red-400", icon: TrendingDown },
            { label: "Win Rate",       value: `${winRate.toFixed(1)}%`,    color: winRate >= 50 ? "text-emerald-400" : "text-red-400", icon: Target },
            { label: "Total P&L",      value: `${(account.totalPnl ?? 0) >= 0 ? "+" : ""}${formatINR(Math.round(account.totalPnl))}`, color: account.totalPnl >= 0 ? "text-emerald-400" : "text-red-400", icon: BarChart3 },
            { label: "Open P&L",       value: `${openPnl >= 0 ? "+" : ""}${formatINR(Math.round(openPnl))}`, color: openPnl >= 0 ? "text-emerald-400" : "text-red-400", icon: Zap },
            { label: "Return %",       value: `${returnPct >= 0 ? "+" : ""}${returnPct.toFixed(2)}%`, color: returnPct >= 0 ? "text-emerald-400" : "text-red-400", icon: Award },
            { label: "Capital Used",   value: `₹${Math.round(account.initialCapital - account.currentBalance).toLocaleString("en-IN")}`, color: "text-amber-400", icon: Wallet },
          ].map(s => (
            <div key={s.label} className="rounded-2xl border border-border/50 bg-card p-4 group hover:-translate-y-0.5 transition-all">
              <div className="flex items-center gap-1.5 mb-2">
                <s.icon className="h-4 w-4 text-muted-foreground/40" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{s.label}</span>
              </div>
              <p className={cn("text-2xl font-extrabold font-mono", s.color)}>{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* ── Order Execution Modal ──────────────────────────────────────────── */}
      {showOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowOrder(false)} />
          <div className="relative w-full max-w-md bg-card border border-border/50 rounded-2xl shadow-2xl animate-slide-up">
            <div className="border-b border-border/40 px-6 py-4 flex items-center justify-between">
              <h3 className="text-base font-bold flex items-center gap-2">
                <Activity className="h-4 w-4 text-violet-400" />
                Paper {orderSide} — {orderInstrument}
              </h3>
              <button onClick={() => setShowOrder(false)} className="rounded-lg p-1.5 hover:bg-accent"><X className="h-4 w-4 text-muted-foreground" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between rounded-xl bg-accent/30 px-4 py-3">
                <span className="text-xs text-muted-foreground">Market Price</span>
                <span className="font-mono text-lg font-bold text-foreground">₹{orderLtp.toFixed(2)}</span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Side</label>
                  <div className="flex rounded-xl border border-border/50 overflow-hidden">
                    {(["BUY", "SELL"] as const).map(s => (
                      <button key={s} onClick={() => setOrderSide(s)}
                        className={cn("flex-1 py-2.5 text-xs font-bold transition-all",
                          orderSide === s ? s === "BUY" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400" : "text-muted-foreground")}>{s}</button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Lots (×{orderLotSize})</label>
                  <input type="number" min={1} value={orderQty} onChange={e => setOrderQty(Number(e.target.value))}
                    className="w-full rounded-xl border border-border/50 bg-background px-4 py-2.5 text-sm font-mono focus:outline-none focus:border-primary/50" />
                </div>
              </div>
              <div className="rounded-xl border border-border/30 bg-background/50 p-3 space-y-1.5 text-xs">
                <div className="flex justify-between"><span className="text-muted-foreground">Total Qty</span><span className="font-mono">{orderQty * orderLotSize}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Value</span><span className="font-mono">₹{Math.round(orderLtp * orderQty * orderLotSize).toLocaleString("en-IN")}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Est. Charges</span><span className="font-mono text-amber-400">~₹{Math.round(20 + orderLtp * orderQty * orderLotSize * 0.001)}</span></div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Notes (optional)</label>
                <input value={orderNotes} onChange={e => setOrderNotes(e.target.value)} placeholder="Why this trade?"
                  className="w-full rounded-xl border border-border/50 bg-background px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50" />
              </div>
            </div>
            <div className="border-t border-border/40 px-6 py-4 flex justify-end gap-3">
              <button onClick={() => setShowOrder(false)} className="rounded-xl border border-border/50 px-5 py-2.5 text-sm text-muted-foreground">Cancel</button>
              <button onClick={executeOrder} disabled={executing}
                className={cn("flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold text-white disabled:opacity-50",
                  orderSide === "BUY" ? "bg-emerald-500 hover:bg-emerald-600" : "bg-red-500 hover:bg-red-600")}>
                {executing ? <RefreshCw className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                {orderSide} {orderQty} lot{orderQty > 1 ? "s" : ""}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Reset Modal ────────────────────────────────────────────────────── */}
      {showReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowReset(false)} />
          <div className="relative w-full max-w-sm bg-card border border-border/50 rounded-2xl shadow-2xl animate-slide-up p-6">
            <RotateCcw className="h-8 w-8 text-amber-400 mb-4" />
            <h3 className="text-base font-bold mb-2">Reset Paper Account?</h3>
            <p className="text-sm text-muted-foreground mb-4">This will clear all paper trades, positions, and orders. Set your starting capital:</p>
            <div className="relative mb-5">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
              <input type="number" value={resetAmount} onChange={e => setResetAmount(Number(e.target.value))}
                className="w-full rounded-xl border border-border/50 bg-background pl-8 pr-4 py-2.5 text-sm font-mono focus:outline-none focus:border-primary/50" />
            </div>
            <div className="flex gap-3">
              <button onClick={() => setShowReset(false)} className="flex-1 rounded-xl border border-border/50 py-2.5 text-sm text-muted-foreground">Cancel</button>
              <button onClick={async () => {
                if (account) {
                  await resetPaperAccount(account.id, resetAmount);
                  setShowReset(false);
                  showToast("Paper account reset!", true);
                  await loadData();
                }
              }} className="flex-1 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-white hover:bg-amber-600 transition-all">Reset</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
