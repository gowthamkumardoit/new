"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, X, Loader2, AlertCircle } from "lucide-react";
import { useAccounts } from "@/lib/hooks";
import { getEncryptedToken, addTradeLog } from "@/lib/firestore";
import { cn } from "@/lib/utils";

// ── Constants ────────────────────────────────────────────────────────────────

type IndexKey = "NIFTY" | "BANKNIFTY" | "SENSEX";

const INDEX_META: Record<IndexKey, { label: string; segment: string; lotSize: number }> = {
  NIFTY:     { label: "NIFTY 50",   segment: "NSE_FNO", lotSize: 65  },
  BANKNIFTY: { label: "BANK NIFTY", segment: "NSE_FNO", lotSize: 30  },
  SENSEX:    { label: "SENSEX",     segment: "BSE_FNO", lotSize: 20  },
};

const ORDER_TYPES   = ["LIMIT", "MARKET", "STOP_LOSS", "STOP_LOSS_MARKET"] as const;
const PRODUCT_TYPES = ["INTRADAY", "MARGIN", "CNC"] as const;

type OrderType   = typeof ORDER_TYPES[number];
type ProductType = typeof PRODUCT_TYPES[number];

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtOI(n: number) {
  if (!n) return "—";
  if (n >= 10_000_000) return `${(n / 10_000_000).toFixed(1)}Cr`;
  if (n >= 100_000)    return `${(n / 100_000).toFixed(1)}L`;
  if (n >= 1_000)      return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

function fmtIV(iv: number | undefined) {
  if (!iv) return "—";
  return `${(iv).toFixed(1)}%`;
}

function fmtPrice(p: number | undefined) {
  if (!p) return "—";
  return p.toFixed(2);
}

// ── Types ────────────────────────────────────────────────────────────────────

interface OcEntry {
  last_price:         number;
  oi:                 number;
  volume:             number;
  implied_volatility: number;
  top_bid_price:      number;
  top_ask_price:      number;
  greeks?: { delta: number; gamma: number; theta: number; vega: number };
  // Dhan may return under different names or as integer
  security_id?:    string | number;
  securityId?:     string | number;
  instrumentToken?: string | number;
  [key: string]:   unknown;   // tolerate any additional fields
}

interface ChainData {
  last_price: number;
  oc: Record<string, { ce?: OcEntry; pe?: OcEntry }>;
}

interface OrderPanelState {
  strike:          number;
  optionType:      "CE" | "PE";
  transactionType: "BUY" | "SELL";
  securityId:      string;
  ltp:             number;
}

interface DhanOrder {
  orderId:           string;
  dhanClientId:      string;
  transactionType:   string;
  orderType:         string;
  orderStatus:       string;
  tradingSymbol:     string;
  securityId:        string;
  quantity:          number;
  price:             number;
  averagePrice:      number;
  filledQty:         number;
  remainingQuantity: number;
  createTime:        string;
}

// ── Sub-components ────────────────────────────────────────────────────────────

function StatusCell({ status }: { status: string }) {
  const map: Record<string, string> = {
    PENDING:            "bg-amber-500/15 text-amber-400",
    TRANSIT:            "bg-blue-500/15 text-blue-400",
    CONFIRMED:          "bg-emerald-500/15 text-emerald-400",
    PART_TRADED:        "bg-violet-500/15 text-violet-400",
    TRADED:             "bg-emerald-500/15 text-emerald-400",
    REJECTED:           "bg-red-500/15 text-red-400",
    CANCELLED:          "bg-secondary text-muted-foreground",
    EXPIRED:            "bg-secondary text-muted-foreground",
  };
  return (
    <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", map[status] ?? "bg-secondary text-muted-foreground")}>
      {status}
    </span>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function OptionsPage() {
  const { accounts, loading: accountsLoading } = useAccounts();

  // Controls
  const [index,         setIndex]         = useState<IndexKey>("NIFTY");
  const [expiryList,    setExpiryList]    = useState<string[]>([]);
  const [expiry,        setExpiry]        = useState("");
  const [dataAccountId, setDataAccountId] = useState("");

  // Chain data
  const [chainData,     setChainData]     = useState<ChainData | null>(null);
  const [chainLoading,  setChainLoading]  = useState(false);
  const [expiryLoading, setExpiryLoading] = useState(false);
  const [chainError,    setChainError]    = useState<string | null>(null);
  const [lastUpdated,   setLastUpdated]   = useState<Date | null>(null);

  // Security ID map: "strike_CE" / "strike_PE" → securityId (from instrument master)
  const [secIdMap, setSecIdMap] = useState<Record<string, string>>({});

  // Order placement
  const [orderPanel, setOrderPanel]   = useState<OrderPanelState | null>(null);
  const [orderAccIds, setOrderAccIds] = useState<Set<string>>(new Set());
  const [orderType,   setOrderType]   = useState<OrderType>("LIMIT");
  const [productType, setProductType] = useState<ProductType>("INTRADAY");
  const [qty,         setQty]         = useState(1);
  const [price,       setPrice]       = useState(0);
  const [triggerPx,   setTriggerPx]   = useState(0);
  const [placing,     setPlacing]     = useState(false);
  const [placeResult, setPlaceResult] = useState<null | "success" | "partial" | "error">(null);

  // Order book
  const [orders,       setOrders]       = useState<DhanOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [cancellingId,  setCancellingId]  = useState<string | null>(null);

  // ── Derived ──────────────────────────────────────────────────────────────

  const dataAccount = useMemo(
    () => accounts.find(a => a.id === dataAccountId) ?? accounts[0] ?? null,
    [accounts, dataAccountId]
  );

  const strikes = useMemo(() => {
    if (!chainData) return [];
    return Object.keys(chainData.oc).map(Number).sort((a, b) => a - b);
  }, [chainData]);

  const atmStrike = useMemo(() => {
    if (!chainData || !strikes.length) return null;
    return strikes.reduce((prev, curr) =>
      Math.abs(curr - chainData.last_price) < Math.abs(prev - chainData.last_price) ? curr : prev
    );
  }, [chainData, strikes]);

  // Only show 20 strikes around ATM
  const visibleStrikes = useMemo(() => {
    if (!strikes.length || atmStrike === null) return strikes;
    const atmIdx = strikes.indexOf(atmStrike);
    return strikes.slice(Math.max(0, atmIdx - 12), atmIdx + 13);
  }, [strikes, atmStrike]);

  // ── Effects ───────────────────────────────────────────────────────────────

  // When accounts load, default-select the first account for orders too
  useEffect(() => {
    if (accounts.length > 0 && orderAccIds.size === 0) {
      setOrderAccIds(new Set([accounts[0].id]));
    }
  }, [accounts]);

  // Fetch expiry list when index or data account changes
  useEffect(() => {
    if (!dataAccount) return;
    fetchExpiryList();
  }, [index, dataAccount?.id]);

  // ── API calls ─────────────────────────────────────────────────────────────

  const fetchExpiryList = useCallback(async () => {
    if (!dataAccount) return;
    setExpiryLoading(true);
    setExpiry("");
    setChainData(null);
    try {
      const enc = await getEncryptedToken(dataAccount.id);
      const res = await fetch("/api/dhan/expiry-list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encryptedToken: enc, clientId: dataAccount.dhanId, index }),
      });
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      const raw = json.data;
      const list: string[] = Array.isArray(raw)
        ? raw
        : raw && typeof raw === "object"
          ? Object.values(raw as Record<string, string>)
          : [];
      setExpiryList(list);
      if (list.length > 0) setExpiry(list[0]);
    } catch (e: any) {
      setExpiryList([]);
      setChainError(e.message);
    } finally {
      setExpiryLoading(false);
    }
  }, [dataAccount, index]);

  const fetchChain = useCallback(async () => {
    if (!dataAccount || !expiry) return;
    setChainLoading(true);
    setChainError(null);
    try {
      const enc = await getEncryptedToken(dataAccount.id);
      const res = await fetch("/api/dhan/option-chain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          encryptedToken: enc,
          clientId: dataAccount.dhanId,
          index,
          expiryDate: expiry,
        }),
      });
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      const cd = json.data as ChainData;
      // Dhan returns strike keys as "25650.000000" — normalize to "25650" so lookups work
      const rawOc = cd?.oc ?? {};
      const oc: ChainData["oc"] = {};
      for (const [k, v] of Object.entries(rawOc)) {
        oc[String(parseFloat(k))] = v;
      }
      setChainData({ last_price: cd?.last_price ?? 0, oc });
      setLastUpdated(new Date());

      // Build security ID map from instrument master (fire-and-forget — no blocking)
      fetchSecIdMap(expiry, INDEX_META[index].segment);
    } catch (e: any) {
      setChainError(e.message);
    } finally {
      setChainLoading(false);
    }
  }, [dataAccount, expiry, index]);

  const fetchSecIdMap = useCallback(async (expiryDate: string, segment: string) => {
    try {
      const res = await fetch(
        `/api/dhan/instruments?symbol=${index}&expiry=${encodeURIComponent(expiryDate)}&segment=${encodeURIComponent(segment)}`
      );
      const json = await res.json();
      const map: Record<string, string> = {};
      (json.data ?? []).forEach((row: { securityId: string; strike: number; optionType: string }) => {
        map[`${row.strike}_${row.optionType}`] = row.securityId;
      });
      setSecIdMap(map);
    } catch {
      // non-critical — user can still type the security ID manually
    }
  }, [index]);

  // Fetch chain when expiry is selected
  useEffect(() => {
    if (expiry) fetchChain();
  }, [expiry]);

  const fetchOrders = useCallback(async () => {
    if (!dataAccount) return;
    setOrdersLoading(true);
    try {
      const enc = await getEncryptedToken(dataAccount.id);
      const res = await fetch(
        `/api/dhan/orders?encryptedToken=${encodeURIComponent(enc)}&clientId=${encodeURIComponent(dataAccount.dhanId)}`
      );
      const json = await res.json();
      if (Array.isArray(json)) setOrders(json);
      else setOrders([]);
    } catch {
      setOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  }, [dataAccount]);

  // Fetch orders when data account changes
  useEffect(() => {
    if (dataAccount) fetchOrders();
  }, [dataAccount?.id]);

  // ── Order panel helpers ───────────────────────────────────────────────────

  function openOrderPanel(
    strike: number,
    optionType: "CE" | "PE",
    transactionType: "BUY" | "SELL",
    entry: OcEntry
  ) {
    // Prefer instrument-master map (most reliable); fall back to chain-embedded field
    const mapKey = `${strike}_${optionType}`;
    const fromMap = secIdMap[mapKey] ?? "";
    const rawId   = entry.security_id ?? entry.securityId ?? entry.instrumentToken ?? "";
    const securityId = fromMap || (rawId !== "" ? String(rawId) : "");
    setOrderPanel({ strike, optionType, transactionType, securityId, ltp: entry.last_price });
    setPrice(entry.last_price);
    setTriggerPx(0);
    setOrderType("LIMIT");
    setPlaceResult(null);
  }

  const handlePlaceOrder = async () => {
    if (!orderPanel || orderAccIds.size === 0) return;
    setPlacing(true);
    setPlaceResult(null);
    try {
      const selectedAccounts = accounts.filter(a => orderAccIds.has(a.id));
      const accountsWithTokens = await Promise.all(
        selectedAccounts.map(async a => ({
          encryptedToken: await getEncryptedToken(a.id),
          clientId:       a.dhanId,
          accountName:    a.name,
        }))
      );

      const order = {
        transactionType: orderPanel.transactionType,
        exchangeSegment: INDEX_META[index].segment,
        productType,
        orderType,
        validity:        "DAY",
        securityId:      orderPanel.securityId,
        tradingSymbol:   `${index}${orderPanel.strike}${orderPanel.optionType}`,
        quantity:        qty * INDEX_META[index].lotSize,
        price:           orderType === "MARKET" ? 0 : price,
        triggerPrice:    ["STOP_LOSS", "STOP_LOSS_MARKET"].includes(orderType) ? triggerPx : 0,
      };

      const res = await fetch("/api/dhan/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accounts: accountsWithTokens, order }),
      });
      const json = await res.json();

      const results = json.results ?? [];
      const failures = results.filter((r: any) => r.status !== "ok" || r.data?.errorCode);
      const successes = results.filter((r: any) => r.status === "ok" && !r.data?.errorCode);

      const resultLabel = `${index} ${orderPanel.strike} ${orderPanel.optionType} ${orderPanel.transactionType}`;

      if (successes.length > 0) {
        addTradeLog({
          accountId: "MULTI", accountName: "MULTI",
          type: failures.length === 0 ? "SUCCESS" : "WARNING",
          message: `Order placed: ${resultLabel} × ${qty} lot${qty > 1 ? "s" : ""} for ${successes.length}/${results.length} account${results.length > 1 ? "s" : ""}`,
        });
      }
      if (failures.length > 0) {
        failures.forEach((f: any) => addTradeLog({
          accountId: "SYSTEM", accountName: f.accountName,
          type: "ERROR",
          message: `Order failed [${resultLabel}]: ${f.data?.message ?? f.error ?? "Unknown error"}`,
        }));
      }

      setPlaceResult(failures.length === 0 ? "success" : successes.length === 0 ? "error" : "partial");
      if (failures.length === 0) {
        setTimeout(() => { setOrderPanel(null); setPlaceResult(null); }, 1500);
      }
      fetchOrders();
    } catch (e: any) {
      setPlaceResult("error");
      addTradeLog({
        accountId: "SYSTEM", accountName: "SYSTEM",
        type: "ERROR",
        message: `Order placement error: ${e.message}`,
      });
    } finally {
      setPlacing(false);
    }
  };

  const handleCancelOrder = async (order: DhanOrder) => {
    if (!dataAccount) return;
    setCancellingId(order.orderId);
    try {
      const enc = await getEncryptedToken(dataAccount.id);
      await fetch(
        `/api/dhan/orders/${order.orderId}?encryptedToken=${encodeURIComponent(enc)}&clientId=${encodeURIComponent(dataAccount.dhanId)}`,
        { method: "DELETE" }
      );
      addTradeLog({
        accountId: dataAccount.id, accountName: dataAccount.name,
        type: "INFO",
        message: `Order cancelled: ${order.tradingSymbol} (${order.orderId})`,
      });
      fetchOrders();
    } catch (e: any) {
      addTradeLog({
        accountId: dataAccount.id, accountName: dataAccount.name,
        type: "ERROR",
        message: `Cancel failed for ${order.orderId}: ${e.message}`,
      });
    } finally {
      setCancellingId(null);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  if (accountsLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (accounts.length === 0) {
    return (
      <div className="p-6">
        <Card className="glass">
          <CardContent className="py-16 text-center text-sm text-muted-foreground">
            No accounts configured. Add at least one account to use the Options Chain.
          </CardContent>
        </Card>
      </div>
    );
  }

  const priceChange = chainData
    ? ((chainData.last_price - (chainData.last_price / 1.005)) / (chainData.last_price / 1.005)) * 100
    : 0;

  return (
    <div className="p-4 md:p-6 space-y-4 h-full flex flex-col min-h-0">

      {/* ── Control Bar ── */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Index tabs */}
        <div className="flex rounded-lg border border-border overflow-hidden">
          {(["NIFTY", "BANKNIFTY", "SENSEX"] as IndexKey[]).map(idx => (
            <button
              key={idx}
              onClick={() => setIndex(idx)}
              className={cn(
                "px-3 py-1.5 text-xs font-medium transition-colors",
                index === idx
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent"
              )}
            >
              {idx}
            </button>
          ))}
        </div>

        {/* Expiry */}
        <select
          value={expiry}
          onChange={e => setExpiry(e.target.value)}
          disabled={expiryLoading || expiryList.length === 0}
          className="rounded-lg border border-border bg-secondary px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
        >
          {expiryLoading && <option>Loading…</option>}
          {!expiryLoading && expiryList.length === 0 && <option>No expiries</option>}
          {expiryList.map(e => <option key={e} value={e}>{e}</option>)}
        </select>

        {/* Data account */}
        <select
          value={dataAccount?.id ?? ""}
          onChange={e => setDataAccountId(e.target.value)}
          className="rounded-lg border border-border bg-secondary px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
        >
          {accounts.map(a => (
            <option key={a.id} value={a.id}>{a.name} ({a.dhanId})</option>
          ))}
        </select>

        {/* Refresh */}
        <Button
          variant="outline" size="sm" className="h-7 text-xs gap-1.5"
          onClick={fetchChain}
          disabled={chainLoading || !expiry}
        >
          {chainLoading
            ? <Loader2 className="h-3 w-3 animate-spin" />
            : <RefreshCw className="h-3 w-3" />}
          Refresh
        </Button>

        {lastUpdated && (
          <span className="text-[10px] text-muted-foreground ml-auto">
            Updated {lastUpdated.toLocaleTimeString()}
          </span>
        )}
      </div>

      {/* ── Underlying price ── */}
      {chainData && (
        <div className="flex items-center gap-3">
          <span className="text-lg font-semibold font-mono">
            {chainData.last_price.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </span>
          <span className="text-xs font-medium text-muted-foreground">{INDEX_META[index].label}</span>
          {expiry && (
            <Badge variant="outline" className="text-[10px]">{expiry}</Badge>
          )}
        </div>
      )}

      {/* ── Error banner ── */}
      {chainError && (
        <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {chainError}
        </div>
      )}

      {/* ── Main: Chain table + Order panel ── */}
      <div className="flex gap-4 flex-1 min-h-0 overflow-hidden">

        {/* Option chain table */}
        <Card className="glass flex-1 min-w-0 flex flex-col overflow-hidden">
          <CardHeader className="py-2 px-4 border-b border-border/50 shrink-0">
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Option Chain — {index} {expiry}
              </CardTitle>
              <span className="text-[10px] text-muted-foreground">
                Lot size: {INDEX_META[index].lotSize}
              </span>
            </div>
          </CardHeader>
          <CardContent className="p-0 flex-1 overflow-auto">
            {chainLoading ? (
              <div className="flex h-40 items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : !chainData ? (
              <div className="flex h-40 items-center justify-center text-xs text-muted-foreground">
                {expiry ? "Click Refresh to load chain data" : "Select an expiry to load the chain"}
              </div>
            ) : (
              <table className="w-full text-xs">
                <thead className="sticky top-0 z-10 bg-card border-b border-border/50">
                  <tr>
                    {/* CE columns */}
                    <th className="px-2 py-2 text-right font-medium text-blue-400/70 w-12">IV</th>
                    <th className="px-2 py-2 text-right font-medium text-blue-400/70 w-16">OI</th>
                    <th className="px-2 py-2 text-right font-medium text-blue-400/70 w-16">Vol</th>
                    <th className="px-2 py-2 text-right font-medium text-blue-400/70 w-16">LTP</th>
                    <th className="px-2 py-2 text-center font-medium text-blue-400/70 w-14">CE</th>
                    {/* Strike */}
                    <th className="px-3 py-2 text-center font-medium text-muted-foreground w-20">STRIKE</th>
                    {/* PE columns */}
                    <th className="px-2 py-2 text-center font-medium text-red-400/70 w-14">PE</th>
                    <th className="px-2 py-2 text-left font-medium text-red-400/70 w-16">LTP</th>
                    <th className="px-2 py-2 text-left font-medium text-red-400/70 w-16">Vol</th>
                    <th className="px-2 py-2 text-left font-medium text-red-400/70 w-16">OI</th>
                    <th className="px-2 py-2 text-left font-medium text-red-400/70 w-12">IV</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleStrikes.map(strike => {
                    const row = chainData.oc[String(strike)];
                    const ce = row?.ce;
                    const pe = row?.pe;
                    const isATM = strike === atmStrike;

                    return (
                      <tr
                        key={strike}
                        className={cn(
                          "border-b border-border/20 transition-colors hover:bg-accent/30",
                          isATM && "bg-primary/10 border-primary/20"
                        )}
                      >
                        {/* CE IV */}
                        <td className="px-2 py-2 text-right text-[11px] font-mono text-blue-400/80">
                          {fmtIV(ce?.implied_volatility)}
                        </td>
                        {/* CE OI */}
                        <td className="px-2 py-2 text-right text-[11px] font-mono text-muted-foreground">
                          {fmtOI(ce?.oi ?? 0)}
                        </td>
                        {/* CE Vol */}
                        <td className="px-2 py-2 text-right text-[11px] font-mono text-muted-foreground">
                          {fmtOI(ce?.volume ?? 0)}
                        </td>
                        {/* CE LTP */}
                        <td className="px-2 py-2 text-right text-[11px] font-mono font-medium">
                          {fmtPrice(ce?.last_price)}
                        </td>
                        {/* CE actions */}
                        <td className="px-1 py-1.5 text-center">
                          {ce && (
                            <div className="flex gap-0.5 justify-center">
                              <button
                                onClick={() => openOrderPanel(strike, "CE", "BUY", ce)}
                                className="rounded px-1.5 py-0.5 text-[10px] font-medium bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/30 transition-colors"
                              >B</button>
                              <button
                                onClick={() => openOrderPanel(strike, "CE", "SELL", ce)}
                                className="rounded px-1.5 py-0.5 text-[10px] font-medium bg-red-500/15 text-red-400 hover:bg-red-500/30 transition-colors"
                              >S</button>
                            </div>
                          )}
                        </td>

                        {/* Strike */}
                        <td className={cn(
                          "px-3 py-2 text-center text-[11px] font-semibold tabular-nums",
                          isATM ? "text-primary" : "text-foreground"
                        )}>
                          {isATM && <span className="text-[8px] text-primary mr-1">ATM</span>}
                          {strike.toLocaleString("en-IN")}
                        </td>

                        {/* PE actions */}
                        <td className="px-1 py-1.5 text-center">
                          {pe && (
                            <div className="flex gap-0.5 justify-center">
                              <button
                                onClick={() => openOrderPanel(strike, "PE", "BUY", pe)}
                                className="rounded px-1.5 py-0.5 text-[10px] font-medium bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/30 transition-colors"
                              >B</button>
                              <button
                                onClick={() => openOrderPanel(strike, "PE", "SELL", pe)}
                                className="rounded px-1.5 py-0.5 text-[10px] font-medium bg-red-500/15 text-red-400 hover:bg-red-500/30 transition-colors"
                              >S</button>
                            </div>
                          )}
                        </td>
                        {/* PE LTP */}
                        <td className="px-2 py-2 text-left text-[11px] font-mono font-medium">
                          {fmtPrice(pe?.last_price)}
                        </td>
                        {/* PE Vol */}
                        <td className="px-2 py-2 text-left text-[11px] font-mono text-muted-foreground">
                          {fmtOI(pe?.volume ?? 0)}
                        </td>
                        {/* PE OI */}
                        <td className="px-2 py-2 text-left text-[11px] font-mono text-muted-foreground">
                          {fmtOI(pe?.oi ?? 0)}
                        </td>
                        {/* PE IV */}
                        <td className="px-2 py-2 text-left text-[11px] font-mono text-red-400/80">
                          {fmtIV(pe?.implied_volatility)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        {/* ── Order Panel ── */}
        {orderPanel && (
          <Card className="glass w-72 shrink-0 flex flex-col overflow-hidden">
            <CardHeader className="py-3 px-4 border-b border-border/50 shrink-0">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-semibold">
                    {index} {orderPanel.strike}{" "}
                    <span className={orderPanel.optionType === "CE" ? "text-blue-400" : "text-red-400"}>
                      {orderPanel.optionType}
                    </span>
                  </CardTitle>
                  <p className="text-[10px] text-muted-foreground mt-0.5">LTP: ₹{orderPanel.ltp.toFixed(2)}</p>
                </div>
                <button onClick={() => setOrderPanel(null)} className="text-muted-foreground hover:text-foreground transition-colors">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </CardHeader>

            <CardContent className="p-4 space-y-3 flex-1 overflow-y-auto">

              {/* BUY / SELL toggle */}
              <div className="flex rounded-lg border border-border overflow-hidden">
                {(["BUY", "SELL"] as const).map(t => (
                  <button
                    key={t}
                    onClick={() => setOrderPanel(p => p ? { ...p, transactionType: t } : p)}
                    className={cn(
                      "flex-1 py-2 text-xs font-semibold transition-colors",
                      orderPanel.transactionType === t
                        ? t === "BUY"
                          ? "bg-emerald-500 text-white"
                          : "bg-red-500 text-white"
                        : "text-muted-foreground hover:bg-accent"
                    )}
                  >{t}</button>
                ))}
              </div>

              {/* Order type */}
              <div>
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Order Type</label>
                <div className="flex flex-wrap gap-1">
                  {ORDER_TYPES.map(t => (
                    <button
                      key={t}
                      onClick={() => setOrderType(t)}
                      className={cn(
                        "rounded px-2 py-1 text-[10px] font-medium transition-colors",
                        orderType === t
                          ? "bg-primary/20 text-primary border border-primary/30"
                          : "bg-secondary text-muted-foreground hover:text-foreground"
                      )}
                    >{t.replace("_", " ")}</button>
                  ))}
                </div>
              </div>

              {/* Product type */}
              <div>
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Product</label>
                <div className="flex gap-1">
                  {PRODUCT_TYPES.map(t => (
                    <button
                      key={t}
                      onClick={() => setProductType(t)}
                      className={cn(
                        "rounded px-2 py-1 text-[10px] font-medium transition-colors",
                        productType === t
                          ? "bg-primary/20 text-primary border border-primary/30"
                          : "bg-secondary text-muted-foreground hover:text-foreground"
                      )}
                    >{t}</button>
                  ))}
                </div>
              </div>

              {/* Qty */}
              <div>
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">
                  Lots × {INDEX_META[index].lotSize} = {qty * INDEX_META[index].lotSize} qty
                </label>
                <input
                  type="number" value={qty} min={1} max={50}
                  onChange={e => setQty(Math.max(1, +e.target.value))}
                  className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              {/* Price (not for MARKET) */}
              {orderType !== "MARKET" && orderType !== "STOP_LOSS_MARKET" && (
                <div>
                  <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Price</label>
                  <input
                    type="number" value={price} step={0.05} min={0}
                    onChange={e => setPrice(+e.target.value)}
                    className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              )}

              {/* Trigger price (for SL orders) */}
              {(orderType === "STOP_LOSS" || orderType === "STOP_LOSS_MARKET") && (
                <div>
                  <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Trigger Price</label>
                  <input
                    type="number" value={triggerPx} step={0.05} min={0}
                    onChange={e => setTriggerPx(+e.target.value)}
                    className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              )}

              {/* Security ID */}
              <div>
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">
                  Security ID
                  {!orderPanel.securityId && (
                    <span className="ml-1 normal-case text-red-400">— required, not found in chain</span>
                  )}
                </label>
                <input
                  type="text"
                  value={orderPanel.securityId}
                  onChange={e => setOrderPanel(p => p ? { ...p, securityId: e.target.value.trim() } : p)}
                  placeholder="e.g. 47345"
                  className={cn(
                    "w-full rounded-lg border bg-secondary px-3 py-2 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-primary",
                    orderPanel.securityId ? "border-border" : "border-red-500/60"
                  )}
                />
              </div>

              {/* Account selection */}
              <div>
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">
                  Place for ({orderAccIds.size} account{orderAccIds.size !== 1 ? "s" : ""})
                </label>
                <div className="space-y-1 max-h-28 overflow-y-auto rounded-lg border border-border p-2 bg-secondary/40">
                  {accounts.map(a => (
                    <label key={a.id} className="flex items-center gap-2 cursor-pointer group">
                      <input
                        type="checkbox"
                        checked={orderAccIds.has(a.id)}
                        onChange={e => {
                          const s = new Set(orderAccIds);
                          e.target.checked ? s.add(a.id) : s.delete(a.id);
                          setOrderAccIds(s);
                        }}
                        className="rounded"
                      />
                      <span className="text-[11px] group-hover:text-foreground transition-colors">
                        {a.name}
                      </span>
                      <span className="text-[10px] text-muted-foreground ml-auto">{a.dhanId}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Result banner */}
              {placeResult && (
                <div className={cn(
                  "rounded-lg px-3 py-2 text-xs font-medium text-center",
                  placeResult === "success" && "bg-emerald-500/15 text-emerald-400",
                  placeResult === "partial" && "bg-amber-500/15 text-amber-400",
                  placeResult === "error"   && "bg-red-500/15 text-red-400",
                )}>
                  {placeResult === "success" && "Orders placed successfully"}
                  {placeResult === "partial" && "Some orders failed — check logs"}
                  {placeResult === "error"   && "All orders failed — check logs"}
                </div>
              )}

              {/* Place order button */}
              <Button
                className={cn(
                  "w-full text-xs font-semibold",
                  orderPanel.transactionType === "BUY"
                    ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                    : "bg-red-600 hover:bg-red-500 text-white"
                )}
                onClick={handlePlaceOrder}
                disabled={placing || orderAccIds.size === 0 || !orderPanel.securityId}
              >
                {placing
                  ? <><Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />Placing…</>
                  : `${orderPanel.transactionType} ${index} ${orderPanel.strike} ${orderPanel.optionType}`
                }
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      {/* ── Order Book ── */}
      <Card className="glass shrink-0">
        <CardHeader className="py-3 px-4 border-b border-border/50">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Order Book — {dataAccount?.name ?? ""}
            </CardTitle>
            <Button
              variant="ghost" size="sm" className="h-6 text-[10px] gap-1"
              onClick={fetchOrders}
              disabled={ordersLoading}
            >
              {ordersLoading
                ? <Loader2 className="h-3 w-3 animate-spin" />
                : <RefreshCw className="h-3 w-3" />}
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border/30">
                  {["Symbol", "Type", "Product", "Qty", "Price", "Avg", "Status", "Time", "Action"].map(h => (
                    <th key={h} className="px-3 py-2 text-left font-medium text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ordersLoading ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <tr key={i} className="border-b border-border/20">
                      {Array.from({ length: 9 }).map((_, j) => (
                        <td key={j} className="px-3 py-2.5">
                          <div className="h-3 rounded bg-secondary animate-pulse" style={{ width: "60%" }} />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : orders.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">
                      No orders today
                    </td>
                  </tr>
                ) : (
                  orders.map(order => (
                    <tr key={order.orderId} className="border-b border-border/20 hover:bg-accent/30 transition-colors">
                      <td className="px-3 py-2.5 font-medium">{order.tradingSymbol}</td>
                      <td className="px-3 py-2.5">
                        <span className={cn(
                          "rounded px-1.5 py-0.5 text-[10px] font-semibold",
                          order.transactionType === "BUY"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-red-500/15 text-red-400"
                        )}>{order.transactionType}</span>
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">{order.orderType}</td>
                      <td className="px-3 py-2.5 font-mono">{order.quantity}</td>
                      <td className="px-3 py-2.5 font-mono">₹{order.price.toFixed(2)}</td>
                      <td className="px-3 py-2.5 font-mono text-muted-foreground">
                        {order.averagePrice ? `₹${order.averagePrice.toFixed(2)}` : "—"}
                      </td>
                      <td className="px-3 py-2.5"><StatusCell status={order.orderStatus} /></td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {order.createTime ? new Date(order.createTime).toLocaleTimeString() : "—"}
                      </td>
                      <td className="px-3 py-2.5">
                        {["PENDING", "TRANSIT"].includes(order.orderStatus) && (
                          <Button
                            variant="ghost" size="sm" className="h-6 text-[10px] text-red-400 hover:text-red-300 px-2"
                            onClick={() => handleCancelOrder(order)}
                            disabled={cancellingId === order.orderId}
                          >
                            {cancellingId === order.orderId
                              ? <Loader2 className="h-3 w-3 animate-spin" />
                              : "Cancel"
                            }
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
