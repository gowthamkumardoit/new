"use client";

import { useState, useCallback, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Loader2, RefreshCw, ShieldAlert, ShieldCheck, ShieldOff,
  Wallet, ScrollText, TrendingUp, TrendingDown, AlertCircle,
  CheckCircle2, ChevronDown, ChevronLeft, ChevronRight,
  Download, Zap, Power, PowerOff, BarChart3, Gauge,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAccounts } from "@/lib/hooks";
import { getEncryptedToken } from "@/lib/firestore";

// ── Types ──────────────────────────────────────────────────────────────────────

interface FundLimit {
  dhanClientId:       string;
  availabelBalance:   number;   // note: Dhan API typo — "availabel"
  sodLimit:           number;
  collateralAmount:   number;
  receiveableAmount:  number;
  utilizedAmount:     number;
  blockedPayoutAmount:number;
  withdrawableBalance:number;
}

interface KillSwitchStatus {
  dhanClientId:     string;
  killSwitchStatus: "ACTIVATE" | "DEACTIVATE";
}

interface PnlExitConfig {
  pnlExitStatus:   "ACTIVE" | "INACTIVE" | "DISABLED";
  profit?:         number;
  loss?:           number;
  productType?:    string[];
  enableKillSwitch?:boolean;
}

interface LedgerEntry {
  narration:     string;
  voucherdate:   string;
  exchange:      string;
  voucherdesc:   string;
  vouchernumber: string;
  debit:         string;
  credit:        string;
  runbal:        string;
}

interface TradeRecord {
  orderId:                  string;
  exchangeOrderId:          string;
  transactionType:          string;
  exchangeSegment:          string;
  productType:              string;
  orderType:                string;
  tradingSymbol:            string;
  tradedQuantity:           number;
  tradedPrice:              number;
  sebiTax:                  string;
  stt:                      string;
  brokerageCharges:         string;
  serviceTax:               string;
  exchangeTransactionCharges:string;
  stampDuty:                string;
  exchangeTime:             string;
  drvOptionType:            string;
  drvStrikePrice:           number;
  drvExpiryDate:            string;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

const inp = "w-full rounded-lg border border-border bg-secondary px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary";
const sel = "w-full rounded-lg border border-border bg-secondary px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary";

function fmt(n: number | undefined | null) {
  if (n === undefined || n === null) return "—";
  return "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function fmtDate(d: Date) { return d.toISOString().split("T")[0]; }

function monthRange() {
  const now  = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  return { from: fmtDate(from), to: fmtDate(now) };
}

function ErrBox({ msg }: { msg: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-400">
      <AlertCircle className="h-4 w-4 shrink-0" />{msg}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <label className="block text-xs font-medium text-muted-foreground mb-1.5">{children}</label>;
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function FundCard({ label, value, sub, color = "" }: {
  label: string; value: string; sub?: string; color?: string;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/50 p-4">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("text-xl font-bold font-mono mt-1 tabular-nums", color)}>{value}</p>
      {sub && <p className="text-[10px] text-muted-foreground mt-0.5">{sub}</p>}
    </div>
  );
}

// ── OVERVIEW TAB ──────────────────────────────────────────────────────────────

function OverviewTab() {
  const { accounts } = useAccounts();
  type AcctData = { funds: FundLimit | null; ks: KillSwitchStatus | null; loading: boolean; err: string | null };
  const [data,       setData]       = useState<Record<string, AcctData>>({});
  const [fetching,   setFetching]   = useState(false);
  const [bulkAction, setBulkAction] = useState<"ACTIVATE"|"DEACTIVATE"|null>(null);

  const fetchAll = useCallback(async () => {
    if (!accounts.length) return;
    setFetching(true);
    const next: Record<string, AcctData> = {};
    await Promise.all(accounts.map(async a => {
      next[a.id] = { funds: null, ks: null, loading: true, err: null };
      try {
        const enc = await getEncryptedToken(a.id);
        const [fRes, ksRes] = await Promise.all([
          fetch("/api/dhan/fund-limit", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ encryptedToken: enc, clientId: a.dhanId }),
          }).then(r => r.json()),
          fetch(`/api/dhan/killswitch?encryptedToken=${encodeURIComponent(enc)}&clientId=${a.dhanId}`)
            .then(r => r.json()),
        ]);
        next[a.id] = {
          funds:   fRes?.error  ? null : fRes  as FundLimit,
          ks:      ksRes?.error ? null : ksRes as KillSwitchStatus,
          loading: false, err: fRes?.error || ksRes?.error || null,
        };
      } catch (e: any) {
        next[a.id] = { funds: null, ks: null, loading: false, err: e.message };
      }
    }));
    setData(next);
    setFetching(false);
  }, [accounts]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const toggleKs = useCallback(async (accountId: string, dhanId: string, action: "ACTIVATE"|"DEACTIVATE") => {
    setData(prev => ({ ...prev, [accountId]: { ...prev[accountId], loading: true } }));
    try {
      const enc = await getEncryptedToken(accountId);
      const res = await fetch("/api/dhan/killswitch", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encryptedToken: enc, clientId: dhanId, action }),
      }).then(r => r.json());
      setData(prev => ({
        ...prev,
        [accountId]: {
          ...prev[accountId],
          loading: false,
          ks: res?.error ? prev[accountId].ks : res,
          err: res?.error || null,
        },
      }));
    } catch (e: any) {
      setData(prev => ({ ...prev, [accountId]: { ...prev[accountId], loading: false, err: e.message } }));
    }
  }, []);

  const handleBulk = useCallback(async (action: "ACTIVATE"|"DEACTIVATE") => {
    setBulkAction(action);
    await Promise.all(accounts.map(a => toggleKs(a.id, a.dhanId, action)));
    setBulkAction(null);
  }, [accounts, toggleKs]);

  const totalFunds  = Object.values(data).reduce((s, d) => s + (d.funds?.availabelBalance ?? 0), 0);
  const activeKs    = Object.values(data).filter(d => d.ks?.killSwitchStatus === "ACTIVATE").length;

  return (
    <div className="space-y-5">
      {/* Admin summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <FundCard label="Total Accounts"   value={String(accounts.length)} />
        <FundCard label="Total Available"  value={fmt(totalFunds)} color="text-emerald-400" />
        <FundCard label="Kill Switch ON"   value={String(activeKs)}
          color={activeKs > 0 ? "text-red-400" : "text-muted-foreground"}
          sub={activeKs > 0 ? "Trading halted" : "All clear"} />
        <FundCard label="Kill Switch OFF"  value={String(accounts.length - activeKs)} color="text-emerald-400" />
      </div>

      {/* Bulk controls */}
      <div className="flex items-center gap-3">
        <span className="text-xs text-muted-foreground uppercase tracking-wider">Bulk Kill Switch:</span>
        <Button variant="outline" size="sm" className="gap-2 border-red-500/40 text-red-400 hover:bg-red-500/10"
          onClick={() => handleBulk("ACTIVATE")} disabled={!!bulkAction || fetching}>
          {bulkAction === "ACTIVATE" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PowerOff className="h-3.5 w-3.5" />}
          Activate All
        </Button>
        <Button variant="outline" size="sm" className="gap-2 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"
          onClick={() => handleBulk("DEACTIVATE")} disabled={!!bulkAction || fetching}>
          {bulkAction === "DEACTIVATE" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Power className="h-3.5 w-3.5" />}
          Deactivate All
        </Button>
        <Button variant="ghost" size="sm" className="gap-2 ml-auto" onClick={fetchAll} disabled={fetching}>
          <RefreshCw className={cn("h-3.5 w-3.5", fetching && "animate-spin")} />Refresh
        </Button>
      </div>

      {/* Account rows */}
      <div className="rounded-xl border border-border/50 overflow-hidden">
        <div className="grid grid-cols-[1fr_120px_120px_120px_120px_160px] gap-0 px-4 py-2 bg-card/60 border-b border-border/50 text-[10px] uppercase tracking-wider text-muted-foreground">
          <span>Account</span>
          <span>Available</span>
          <span>Utilized</span>
          <span>Withdrawable</span>
          <span>SOD Limit</span>
          <span>Kill Switch</span>
        </div>
        {accounts.map(a => {
          const d   = data[a.id];
          const ks  = d?.ks?.killSwitchStatus;
          const isActive = ks === "ACTIVATE";
          return (
            <div key={a.id}
              className="grid grid-cols-[1fr_120px_120px_120px_120px_160px] gap-0 px-4 py-3.5 border-b border-border/30 last:border-0 hover:bg-accent/20 transition-colors items-center">
              <div>
                <p className="text-sm font-medium">{a.name}</p>
                <p className="text-[11px] font-mono text-muted-foreground">{a.dhanId}</p>
              </div>
              <span className="font-mono text-sm text-emerald-400">
                {d?.loading ? "…" : fmt(d?.funds?.availabelBalance)}
              </span>
              <span className="font-mono text-sm text-amber-400">
                {d?.loading ? "…" : fmt(d?.funds?.utilizedAmount)}
              </span>
              <span className="font-mono text-sm">
                {d?.loading ? "…" : fmt(d?.funds?.withdrawableBalance)}
              </span>
              <span className="font-mono text-sm">
                {d?.loading ? "…" : fmt(d?.funds?.sodLimit)}
              </span>
              <div className="flex items-center gap-2">
                {d?.loading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                ) : (
                  <>
                    <span className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                      isActive ? "bg-red-500/15 text-red-400" : "bg-emerald-500/15 text-emerald-400",
                    )}>
                      {isActive ? <PowerOff className="h-3 w-3" /> : <Power className="h-3 w-3" />}
                      {isActive ? "ACTIVE" : "INACTIVE"}
                    </span>
                    <button
                      onClick={() => toggleKs(a.id, a.dhanId, isActive ? "DEACTIVATE" : "ACTIVATE")}
                      className={cn(
                        "rounded px-2 py-1 text-[10px] font-semibold border transition-colors",
                        isActive
                          ? "border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
                          : "border-red-500/30 text-red-400 hover:bg-red-500/10",
                      )}>
                      {isActive ? "Deactivate" : "Activate"}
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2.5 text-xs text-amber-400">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
        <span>Kill Switch activation requires all positions to be closed and no pending orders. Activating will halt all new trades for that account.</span>
      </div>
    </div>
  );
}

// ── FUNDS TAB ─────────────────────────────────────────────────────────────────

function FundsTab({ accountId, dhanId }: { accountId: string; dhanId: string }) {
  const [funds,    setFunds]    = useState<FundLimit | null>(null);
  const [loading,  setLoading]  = useState(false);
  const [err,      setErr]      = useState<string | null>(null);

  const fetchFunds = useCallback(async () => {
    if (!accountId) return;
    setLoading(true); setErr(null);
    try {
      const enc = await getEncryptedToken(accountId);
      const res = await fetch("/api/dhan/fund-limit", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encryptedToken: enc, clientId: dhanId }),
      }).then(r => r.json());
      if (res?.error) throw new Error(res.error);
      setFunds(res as FundLimit);
    } catch (e: any) { setErr(e.message); }
    finally { setLoading(false); }
  }, [accountId, dhanId]);

  useEffect(() => { fetchFunds(); }, [fetchFunds]);

  const utilPct = funds
    ? Math.min(100, (funds.utilizedAmount / Math.max(funds.sodLimit, 1)) * 100)
    : 0;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Fund Limits</h3>
        <Button variant="outline" size="sm" className="gap-2 h-8" onClick={fetchFunds} disabled={loading}>
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />Refresh
        </Button>
      </div>

      {err && <ErrBox msg={err} />}

      {loading && !funds ? (
        <div className="flex items-center justify-center h-40 text-muted-foreground gap-2 text-sm">
          <Loader2 className="h-5 w-5 animate-spin" />Loading funds…
        </div>
      ) : funds ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <FundCard label="Available Balance"   value={fmt(funds.availabelBalance)}    color="text-emerald-400" sub="Ready to trade" />
            <FundCard label="Withdrawable"         value={fmt(funds.withdrawableBalance)} color="text-blue-400"    sub="Can be withdrawn" />
            <FundCard label="Utilized Today"       value={fmt(funds.utilizedAmount)}      color="text-amber-400"   sub="Margin used" />
            <FundCard label="SOD Limit"            value={fmt(funds.sodLimit)}            sub="Start of day balance" />
            <FundCard label="Collateral"           value={fmt(funds.collateralAmount)}    sub="Against pledged securities" />
            <FundCard label="Receivable"           value={fmt(funds.receiveableAmount)}   sub="From delivery sales" />
            <FundCard label="Blocked Payout"       value={fmt(funds.blockedPayoutAmount)} sub="Against payout request" />
          </div>

          {/* Utilisation bar */}
          <div className="rounded-xl border border-border/50 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Margin Utilisation</span>
              <span className="font-semibold font-mono">{utilPct.toFixed(1)}%</span>
            </div>
            <div className="h-3 rounded-full bg-secondary overflow-hidden">
              <div
                className={cn("h-full rounded-full transition-all",
                  utilPct > 80 ? "bg-red-500" : utilPct > 60 ? "bg-amber-500" : "bg-emerald-500"
                )}
                style={{ width: `${utilPct}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>{fmt(funds.utilizedAmount)} used</span>
              <span>{fmt(funds.sodLimit)} total</span>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

// ── STATEMENTS TAB ────────────────────────────────────────────────────────────

function StatementsTab({ accountId, dhanId }: { accountId: string; dhanId: string }) {
  const [subTab,    setSubTab]    = useState<"ledger"|"trades">("ledger");
  const { from, to } = monthRange();
  const [fromDate,  setFromDate]  = useState(from);
  const [toDate,    setToDate]    = useState(to);
  const [ledger,    setLedger]    = useState<LedgerEntry[]>([]);
  const [trades,    setTrades]    = useState<TradeRecord[]>([]);
  const [page,      setPage]      = useState(0);
  const [loading,   setLoading]   = useState(false);
  const [err,       setErr]       = useState<string | null>(null);
  const [hasMore,   setHasMore]   = useState(false);

  const fetchLedger = useCallback(async () => {
    setLoading(true); setErr(null);
    try {
      const enc = await getEncryptedToken(accountId);
      const res = await fetch("/api/dhan/ledger", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encryptedToken: enc, clientId: dhanId, fromDate, toDate }),
      }).then(r => r.json());
      if (res?.error) throw new Error(res.error);
      setLedger(Array.isArray(res) ? res : []);
    } catch (e: any) { setErr(e.message); }
    finally { setLoading(false); }
  }, [accountId, dhanId, fromDate, toDate]);

  const fetchTrades = useCallback(async (pg = 0) => {
    setLoading(true); setErr(null);
    try {
      const enc = await getEncryptedToken(accountId);
      const res = await fetch("/api/dhan/trade-history", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encryptedToken: enc, clientId: dhanId, fromDate, toDate, page: pg }),
      }).then(r => r.json());
      if (res?.error) throw new Error(res.error);
      const rows = Array.isArray(res) ? res as TradeRecord[] : [];
      setTrades(pg === 0 ? rows : prev => [...prev, ...rows]);
      setHasMore(rows.length >= 50);
    } catch (e: any) { setErr(e.message); }
    finally { setLoading(false); }
  }, [accountId, dhanId, fromDate, toDate]);

  const handleFetch = useCallback(() => {
    setPage(0);
    if (subTab === "ledger") fetchLedger();
    else { setTrades([]); fetchTrades(0); }
  }, [subTab, fetchLedger, fetchTrades]);

  const exportCsv = useCallback(() => {
    if (subTab === "ledger") {
      const rows = [
        ["Date","Narration","Voucher","Exchange","Description","Debit","Credit","Balance"],
        ...ledger.map(l => [l.voucherdate, l.narration, l.vouchernumber, l.exchange, l.voucherdesc, l.debit, l.credit, l.runbal]),
      ];
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([rows.map(r => r.join(",")).join("\n")], { type: "text/csv" }));
      a.download = `ledger_${fromDate}_${toDate}.csv`; a.click();
    } else {
      const rows = [
        ["OrderId","Symbol","Type","Segment","Product","Qty","Price","Expiry","Strike","STT","Brokerage","Time"],
        ...trades.map(t => [t.orderId, t.tradingSymbol, t.transactionType, t.exchangeSegment, t.productType,
          t.tradedQuantity, t.tradedPrice, t.drvExpiryDate, t.drvStrikePrice, t.stt, t.brokerageCharges, t.exchangeTime]),
      ];
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([rows.map(r => r.join(",")).join("\n")], { type: "text/csv" }));
      a.download = `trades_${fromDate}_${toDate}.csv`; a.click();
    }
  }, [subTab, ledger, trades, fromDate, toDate]);

  const totalDebit  = ledger.reduce((s, l) => s + (parseFloat(l.debit)  || 0), 0);
  const totalCredit = ledger.reduce((s, l) => s + (parseFloat(l.credit) || 0), 0);

  return (
    <div className="space-y-4">
      {/* Date range + sub-tabs */}
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <Label>From</Label>
          <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)}
            className={cn(inp, "w-36")} />
        </div>
        <div>
          <Label>To</Label>
          <input type="date" value={toDate} onChange={e => setToDate(e.target.value)}
            className={cn(inp, "w-36")} />
        </div>
        <div className="flex rounded-lg border border-border overflow-hidden h-9">
          {(["ledger","trades"] as const).map(t => (
            <button key={t} onClick={() => setSubTab(t)}
              className={cn("px-4 text-xs font-medium transition-colors",
                subTab === t ? "bg-primary/20 text-primary" : "text-muted-foreground hover:bg-accent"
              )}>
              {t === "ledger" ? "Ledger" : "Trade History"}
            </button>
          ))}
        </div>
        <Button size="sm" className="h-9 gap-2" onClick={handleFetch} disabled={loading}>
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Fetch
        </Button>
        {(ledger.length > 0 || trades.length > 0) && (
          <Button variant="outline" size="sm" className="h-9 gap-2 ml-auto" onClick={exportCsv}>
            <Download className="h-3.5 w-3.5" />Export CSV
          </Button>
        )}
      </div>

      {err && <ErrBox msg={err} />}

      {/* LEDGER TABLE */}
      {subTab === "ledger" && ledger.length > 0 && (
        <>
          <div className="grid grid-cols-3 gap-3">
            <FundCard label="Total Credit" value={"₹" + totalCredit.toLocaleString("en-IN")} color="text-emerald-400" />
            <FundCard label="Total Debit"  value={"₹" + totalDebit.toLocaleString("en-IN")}  color="text-red-400" />
            <FundCard label="Net"          value={"₹" + (totalCredit - totalDebit).toLocaleString("en-IN")}
              color={(totalCredit - totalDebit) >= 0 ? "text-emerald-400" : "text-red-400"} />
          </div>
          <div className="rounded-xl border border-border/50 overflow-hidden">
            <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-card/90 backdrop-blur-sm">
                  <tr className="border-b border-border/50">
                    {["Date","Narration","Voucher #","Exchange","Credit ₹","Debit ₹","Balance ₹"].map(h => (
                      <th key={h} className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ledger.map((l, i) => (
                    <tr key={i} className="border-b border-border/20 hover:bg-accent/20 transition-colors">
                      <td className="px-3 py-2 font-mono whitespace-nowrap">{l.voucherdate}</td>
                      <td className="px-3 py-2 max-w-[200px] truncate" title={l.narration}>{l.narration}</td>
                      <td className="px-3 py-2 font-mono text-muted-foreground">{l.vouchernumber}</td>
                      <td className="px-3 py-2 text-muted-foreground">{l.exchange}</td>
                      <td className="px-3 py-2 font-mono text-emerald-400">{parseFloat(l.credit) > 0 ? l.credit : "—"}</td>
                      <td className="px-3 py-2 font-mono text-red-400">{parseFloat(l.debit) > 0 ? l.debit : "—"}</td>
                      <td className="px-3 py-2 font-mono font-semibold">
                        <span className={parseFloat(l.runbal) >= 0 ? "text-emerald-400" : "text-red-400"}>{l.runbal}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TRADES TABLE */}
      {subTab === "trades" && trades.length > 0 && (
        <div className="space-y-3">
          <div className="rounded-xl border border-border/50 overflow-hidden">
            <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-card/90 backdrop-blur-sm">
                  <tr className="border-b border-border/50">
                    {["Symbol","Type","Segment","Product","Qty","Price","Expiry","Strike","STT","Brokerage","Time"].map(h => (
                      <th key={h} className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {trades.map((t, i) => (
                    <tr key={i} className="border-b border-border/20 hover:bg-accent/20 transition-colors">
                      <td className="px-3 py-2 font-mono font-semibold">{t.tradingSymbol}</td>
                      <td className="px-3 py-2">
                        <span className={cn("rounded px-1.5 py-0.5 font-semibold text-[10px]",
                          t.transactionType === "BUY"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-red-500/15 text-red-400"
                        )}>{t.transactionType}</span>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground text-[11px]">{t.exchangeSegment}</td>
                      <td className="px-3 py-2 text-muted-foreground text-[11px]">{t.productType}</td>
                      <td className="px-3 py-2 font-mono">{t.tradedQuantity}</td>
                      <td className="px-3 py-2 font-mono">₹{t.tradedPrice}</td>
                      <td className="px-3 py-2 text-muted-foreground text-[11px]">{t.drvExpiryDate || "—"}</td>
                      <td className="px-3 py-2 font-mono">{t.drvStrikePrice > 0 ? t.drvStrikePrice : "—"}</td>
                      <td className="px-3 py-2 font-mono text-muted-foreground">{t.stt || "—"}</td>
                      <td className="px-3 py-2 font-mono text-muted-foreground">{t.brokerageCharges || "—"}</td>
                      <td className="px-3 py-2 text-[11px] text-muted-foreground whitespace-nowrap">{t.exchangeTime?.slice(0,16) ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {hasMore && (
            <Button variant="outline" size="sm" className="w-full gap-2" disabled={loading}
              onClick={() => { const np = page + 1; setPage(np); fetchTrades(np); }}>
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ChevronDown className="h-3.5 w-3.5" />}
              Load More
            </Button>
          )}
        </div>
      )}

      {!loading && subTab === "ledger"  && ledger.length === 0 && <EmptyState label="ledger entries" />}
      {!loading && subTab === "trades"  && trades.length === 0 && <EmptyState label="trade records" />}
    </div>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-40 gap-2 text-muted-foreground text-sm">
      <ScrollText className="h-8 w-8 opacity-20" />
      <p>No {label} yet — select a date range and click Fetch</p>
    </div>
  );
}

// ── TRADERS CONTROL TAB ───────────────────────────────────────────────────────

function TradersControlTab({ accountId, dhanId }: { accountId: string; dhanId: string }) {
  const [ks,          setKs]          = useState<KillSwitchStatus | null>(null);
  const [pnlCfg,      setPnlCfg]      = useState<PnlExitConfig | null>(null);
  const [ksLoading,   setKsLoading]   = useState(false);
  const [pnlLoading,  setPnlLoading]  = useState(false);
  const [ksErr,       setKsErr]       = useState<string | null>(null);
  const [pnlErr,      setPnlErr]      = useState<string | null>(null);

  // P&L form state
  const [profit,     setProfit]     = useState(5000);
  const [loss,       setLoss]       = useState(3000);
  const [products,   setProducts]   = useState<("INTRADAY"|"DELIVERY")[]>(["INTRADAY"]);
  const [enableKs,   setEnableKs]   = useState(false);

  const fetchStatus = useCallback(async () => {
    if (!accountId) return;
    setKsLoading(true); setPnlLoading(true); setKsErr(null); setPnlErr(null);
    try {
      const enc = await getEncryptedToken(accountId);
      const [ksRes, pnlRes] = await Promise.all([
        fetch(`/api/dhan/killswitch?encryptedToken=${encodeURIComponent(enc)}&clientId=${dhanId}`)
          .then(r => r.json()),
        fetch(`/api/dhan/pnl-exit?encryptedToken=${encodeURIComponent(enc)}&clientId=${dhanId}`)
          .then(r => r.json()),
      ]);
      if (ksRes?.error)  setKsErr(ksRes.error);  else { setKs(ksRes);  setKsLoading(false); }
      if (pnlRes?.error) setPnlErr(pnlRes.error); else {
        setPnlCfg(pnlRes);
        if (pnlRes.profit)      setProfit(pnlRes.profit);
        if (pnlRes.loss)        setLoss(pnlRes.loss);
        if (pnlRes.productType) setProducts(pnlRes.productType);
        if (pnlRes.enableKillSwitch !== undefined) setEnableKs(pnlRes.enableKillSwitch);
        setPnlLoading(false);
      }
    } catch (e: any) { setKsErr(e.message); setPnlErr(e.message); }
    finally { setKsLoading(false); setPnlLoading(false); }
  }, [accountId, dhanId]);

  useEffect(() => { fetchStatus(); }, [fetchStatus]);

  const handleKsToggle = useCallback(async (action: "ACTIVATE"|"DEACTIVATE") => {
    setKsLoading(true); setKsErr(null);
    try {
      const enc = await getEncryptedToken(accountId);
      const res = await fetch("/api/dhan/killswitch", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encryptedToken: enc, clientId: dhanId, action }),
      }).then(r => r.json());
      if (res?.error) throw new Error(res.error);
      setKs(res);
    } catch (e: any) { setKsErr(e.message); }
    finally { setKsLoading(false); }
  }, [accountId, dhanId]);

  const handleSetPnl = useCallback(async () => {
    setPnlLoading(true); setPnlErr(null);
    try {
      const enc = await getEncryptedToken(accountId);
      const res = await fetch("/api/dhan/pnl-exit", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encryptedToken: enc, clientId: dhanId, profitValue: profit, lossValue: loss, productType: products, enableKillSwitch: enableKs }),
      }).then(r => r.json());
      if (res?.error) throw new Error(res.error);
      setPnlCfg(res);
    } catch (e: any) { setPnlErr(e.message); }
    finally { setPnlLoading(false); }
  }, [accountId, dhanId, profit, loss, products, enableKs]);

  const handleStopPnl = useCallback(async () => {
    setPnlLoading(true); setPnlErr(null);
    try {
      const enc = await getEncryptedToken(accountId);
      const res = await fetch("/api/dhan/pnl-exit", {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encryptedToken: enc, clientId: dhanId }),
      }).then(r => r.json());
      if (res?.error) throw new Error(res.error);
      setPnlCfg(res);
    } catch (e: any) { setPnlErr(e.message); }
    finally { setPnlLoading(false); }
  }, [accountId, dhanId]);

  const isKsActive  = ks?.killSwitchStatus === "ACTIVATE";
  const isPnlActive = pnlCfg?.pnlExitStatus === "ACTIVE";

  const toggleProduct = (p: "INTRADAY"|"DELIVERY") =>
    setProducts(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]);

  return (
    <div className="grid sm:grid-cols-2 gap-5">

      {/* ── Kill Switch ── */}
      <Card className="glass">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm">
            <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg",
              isKsActive ? "bg-red-500/15" : "bg-emerald-500/15"
            )}>
              {isKsActive
                ? <ShieldAlert className="h-4 w-4 text-red-400" />
                : <ShieldCheck  className="h-4 w-4 text-emerald-400" />
              }
            </span>
            Kill Switch
          </CardTitle>
          <CardDescription className="text-xs">
            Immediately halt all trading for this account
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {ksErr && <ErrBox msg={ksErr} />}

          <div className="flex items-center gap-3 rounded-xl border border-border/50 p-4">
            <div className="flex-1">
              <p className="text-xs text-muted-foreground">Current Status</p>
              {ksLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground mt-1" />
              ) : (
                <span className={cn(
                  "inline-flex items-center gap-1.5 mt-1 rounded-full px-3 py-1 text-sm font-semibold",
                  isKsActive ? "bg-red-500/15 text-red-400" : "bg-emerald-500/15 text-emerald-400"
                )}>
                  {isKsActive ? <PowerOff className="h-3.5 w-3.5" /> : <Power className="h-3.5 w-3.5" />}
                  {isKsActive ? "ACTIVATED — Trading Halted" : "INACTIVE — Trading Active"}
                </span>
              )}
            </div>
            <Button variant="ghost" size="sm" onClick={fetchStatus} disabled={ksLoading} className="h-8 w-8 p-0">
              <RefreshCw className={cn("h-3.5 w-3.5", ksLoading && "animate-spin")} />
            </Button>
          </div>

          <div className="flex gap-3">
            <Button
              className="flex-1 gap-2 bg-red-600 hover:bg-red-700 text-white"
              onClick={() => handleKsToggle("ACTIVATE")}
              disabled={ksLoading || isKsActive}>
              {ksLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <PowerOff className="h-4 w-4" />}
              Activate
            </Button>
            <Button
              className="flex-1 gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => handleKsToggle("DEACTIVATE")}
              disabled={ksLoading || !isKsActive}>
              {ksLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Power className="h-4 w-4" />}
              Deactivate
            </Button>
          </div>

          <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-[11px] text-amber-400">
            Activation requires all positions closed and no pending orders.
          </div>
        </CardContent>
      </Card>

      {/* ── P&L Based Exit ── */}
      <Card className="glass">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm">
            <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg",
              isPnlActive ? "bg-blue-500/15" : "bg-secondary"
            )}>
              <Gauge className={cn("h-4 w-4", isPnlActive ? "text-blue-400" : "text-muted-foreground")} />
            </span>
            P&L Based Exit
            {isPnlActive && (
              <Badge className="bg-blue-500/15 text-blue-400 border-blue-500/20 text-[10px]">ACTIVE</Badge>
            )}
          </CardTitle>
          <CardDescription className="text-xs">
            Auto-exit all positions when profit or loss target is hit
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {pnlErr && <ErrBox msg={pnlErr} />}

          {isPnlActive && pnlCfg && (
            <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 px-3 py-2.5 space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-blue-400">Active Config</p>
              <div className="flex gap-4 text-xs">
                <span>Profit: <span className="text-emerald-400 font-mono">₹{pnlCfg.profit?.toLocaleString("en-IN")}</span></span>
                <span>Loss: <span className="text-red-400 font-mono">₹{pnlCfg.loss?.toLocaleString("en-IN")}</span></span>
                <span>KS: <span className="font-mono">{pnlCfg.enableKillSwitch ? "ON" : "OFF"}</span></span>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Profit Target (₹)</Label>
                <input type="number" min={0} step={500} value={profit}
                  onChange={e => setProfit(+e.target.value)} className={inp} />
              </div>
              <div>
                <Label>Loss Threshold (₹)</Label>
                <input type="number" min={0} step={500} value={loss}
                  onChange={e => setLoss(+e.target.value)} className={inp} />
              </div>
            </div>

            <div>
              <Label>Product Types</Label>
              <div className="flex gap-2">
                {(["INTRADAY","DELIVERY"] as const).map(p => (
                  <button key={p} onClick={() => toggleProduct(p)}
                    className={cn(
                      "flex-1 py-2 rounded-lg border text-xs font-medium transition-colors",
                      products.includes(p)
                        ? "bg-primary/15 text-primary border-primary/30"
                        : "border-border text-muted-foreground hover:border-primary/30"
                    )}>
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input type="checkbox" checked={enableKs} onChange={e => setEnableKs(e.target.checked)}
                className="accent-primary rounded" />
              <span className="text-xs text-muted-foreground">Enable Kill Switch on P&L trigger</span>
            </label>
          </div>

          <div className="flex gap-3">
            <Button className="flex-1 gap-2" onClick={handleSetPnl} disabled={pnlLoading || !products.length}>
              {pnlLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
              {isPnlActive ? "Update" : "Activate"}
            </Button>
            {isPnlActive && (
              <Button variant="outline" className="gap-2 border-red-500/30 text-red-400 hover:bg-red-500/10"
                onClick={handleStopPnl} disabled={pnlLoading}>
                <ShieldOff className="h-3.5 w-3.5" />Stop
              </Button>
            )}
          </div>

          <p className="text-[10px] text-muted-foreground">
            Config resets at end of each trading session.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

// ── MAIN PAGE ─────────────────────────────────────────────────────────────────

type Tab = "overview" | "funds" | "statements" | "control";

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "overview",    label: "Admin Overview",    icon: BarChart3     },
  { id: "funds",       label: "Funds",             icon: Wallet        },
  { id: "statements",  label: "Statements",        icon: ScrollText    },
  { id: "control",     label: "Traders Control",   icon: ShieldAlert   },
];

export default function ControlPage() {
  const { accounts } = useAccounts();
  const [tab,       setTab]       = useState<Tab>("overview");
  const [accountId, setAccountId] = useState("");

  useEffect(() => {
    if (!accountId && accounts.length) setAccountId(accounts[0].id);
  }, [accounts, accountId]);

  const account = accounts.find(a => a.id === accountId) ?? accounts[0] ?? null;

  return (
    <div className="p-4 md:p-6 flex flex-col gap-5 h-full overflow-y-auto">

      {/* Header */}
      <div className="flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <Gauge className="h-5 w-5 text-primary" />
          <div>
            <h1 className="text-lg font-semibold leading-none">Control Panel</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Kill switch · P&L exit · Fund limits · Ledger · Trade history
            </p>
          </div>
        </div>

        {/* Per-account selector (hidden on overview) */}
        {tab !== "overview" && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Account:</span>
            <select value={accountId} onChange={e => setAccountId(e.target.value)}
              className={cn(sel, "w-52")}>
              {accounts.map(a => (
                <option key={a.id} value={a.id}>{a.name} — {a.dhanId}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Tab bar */}
      <div className="flex items-center gap-1 border-b border-border/50 pb-0 flex-shrink-0">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setTab(id)}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors",
              tab === id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
            )}>
            <Icon className="h-4 w-4" />{label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 min-h-0">
        {tab === "overview"   && <OverviewTab />}
        {tab === "funds"      && account && <FundsTab       accountId={account.id} dhanId={account.dhanId} />}
        {tab === "statements" && account && <StatementsTab  accountId={account.id} dhanId={account.dhanId} />}
        {tab === "control"    && account && <TradersControlTab accountId={account.id} dhanId={account.dhanId} />}
        {!account && tab !== "overview" && (
          <div className="flex items-center justify-center h-48 text-muted-foreground text-sm gap-2">
            <AlertCircle className="h-5 w-5" />No accounts configured
          </div>
        )}
      </div>

    </div>
  );
}
