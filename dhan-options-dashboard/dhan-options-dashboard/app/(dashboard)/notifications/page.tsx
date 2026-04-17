"use client";

import { useState, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Bell, BellOff, Zap, ShieldAlert, AlertCircle, Settings2,
  ArrowUpDown, CheckCheck, Trash2, Loader2, Plus, X,
  TrendingUp, TrendingDown, Filter,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useNotifications } from "@/lib/hooks";
import {
  markNotificationRead, markAllNotificationsRead,
  deleteNotification, clearReadNotifications, addNotification,
} from "@/lib/firestore";
import type { NotificationType, FirestoreNotification } from "@/lib/types";
import type { Timestamp } from "firebase/firestore";

// ── Type metadata ──────────────────────────────────────────────────────────────

const TYPE_META: Record<NotificationType, {
  label: string;
  icon:  React.ElementType;
  bg:    string;
  text:  string;
  border:string;
}> = {
  TRADE:  { label: "Trade",  icon: ArrowUpDown, bg: "bg-blue-500/10",   text: "text-blue-400",   border: "border-blue-500/20"   },
  SIGNAL: { label: "Signal", icon: Zap,         bg: "bg-amber-500/10",  text: "text-amber-400",  border: "border-amber-500/20"  },
  RISK:   { label: "Risk",   icon: ShieldAlert, bg: "bg-orange-500/10", text: "text-orange-400", border: "border-orange-500/20" },
  ERROR:  { label: "Error",  icon: AlertCircle, bg: "bg-red-500/10",    text: "text-red-400",    border: "border-red-500/20"    },
  SYSTEM: { label: "System", icon: Settings2,   bg: "bg-violet-500/10", text: "text-violet-400", border: "border-violet-500/20" },
};

const FILTERS = ["ALL", "UNREAD", "TRADE", "SIGNAL", "RISK", "ERROR", "SYSTEM"] as const;
type Filter = typeof FILTERS[number];

// ── Helpers ────────────────────────────────────────────────────────────────────

function timeAgo(ts: Timestamp | undefined): string {
  if (!ts) return "";
  const secs = Math.floor((Date.now() - ts.toMillis()) / 1000);
  if (secs < 60)  return `${secs}s ago`;
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`;
  if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`;
  return `${Math.floor(secs / 86400)}d ago`;
}

function fmtPnl(n: number) {
  return (n >= 0 ? "+" : "") + "₹" + Math.abs(n).toLocaleString("en-IN");
}

// ── Notification card ─────────────────────────────────────────────────────────

function NotifCard({
  n, onRead, onDelete,
}: {
  n: FirestoreNotification;
  onRead:   (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const meta = TYPE_META[n.type];
  const Icon = meta.icon;
  const pnl  = n.data?.pnl !== undefined ? Number(n.data.pnl) : null;

  return (
    <div className={cn(
      "group relative flex gap-3 rounded-xl border p-4 transition-all duration-200",
      n.read
        ? "border-border/40 bg-card/30"
        : "border-border/70 bg-card/70 shadow-sm",
    )}>
      {/* Unread dot */}
      {!n.read && (
        <span className="absolute right-4 top-4 h-2 w-2 rounded-full bg-primary" />
      )}

      {/* Type icon */}
      <div className={cn(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
        meta.bg, meta.border,
      )}>
        <Icon className={cn("h-4 w-4", meta.text)} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p className={cn("text-sm font-medium leading-snug", n.read && "text-muted-foreground")}>
            {n.title}
          </p>
          <span className="shrink-0 text-[10px] text-muted-foreground whitespace-nowrap">
            {timeAgo(n.timestamp)}
          </span>
        </div>

        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{n.message}</p>

        {/* Tags row */}
        <div className="flex items-center flex-wrap gap-1.5 mt-2">
          <Badge className={cn("text-[9px] py-0 px-1.5 border", meta.bg, meta.text, meta.border)}>
            {meta.label}
          </Badge>
          {n.accountName && (
            <Badge variant="outline" className="text-[9px] py-0 px-1.5">{n.accountName}</Badge>
          )}
          {n.strategy && (
            <Badge variant="outline" className="text-[9px] py-0 px-1.5">{n.strategy}</Badge>
          )}
          {pnl !== null && (
            <span className={cn(
              "inline-flex items-center gap-0.5 text-[10px] font-semibold font-mono",
              pnl >= 0 ? "text-emerald-400" : "text-red-400",
            )}>
              {pnl >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
              {fmtPnl(pnl)}
            </span>
          )}
          {n.data?.strike && (
            <Badge variant="outline" className="text-[9px] py-0 px-1.5 font-mono">
              {n.data.strike}
            </Badge>
          )}
        </div>
      </div>

      {/* Actions — visible on hover */}
      <div className="flex shrink-0 flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        {!n.read && (
          <button onClick={() => onRead(n.id)}
            title="Mark as read"
            className="rounded p-1 text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors">
            <CheckCheck className="h-3.5 w-3.5" />
          </button>
        )}
        <button onClick={() => onDelete(n.id)}
          title="Delete"
          className="rounded p-1 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

// ── Demo notification creator ─────────────────────────────────────────────────

const DEMO_NOTIFS: {
  type: NotificationType; title: string; message: string;
  data?: Record<string, number | string>;
}[] = [
  {
    type: "TRADE", title: "Trade Entry — NIFTY 22500 CE",
    message: "Buy order placed at ₹148. ATM strike, Weekly expiry.",
    data: { pnl: 0, strike: "22500 CE" },
  },
  {
    type: "SIGNAL", title: "Signal Triggered — EMA Cross",
    message: "Close crossed above EMA 20 on 15-min chart. Entry condition met.",
    data: { strike: "ATM CE" },
  },
  {
    type: "TRADE", title: "Trade Exit — Target Hit",
    message: "NIFTY 22500 CE exited at ₹198. Target of 30% achieved.",
    data: { pnl: 3750, strike: "22500 CE" },
  },
  {
    type: "RISK", title: "Daily Loss Limit — 80% Reached",
    message: "Cumulative P&L is ₹-8,200. Limit is ₹-10,000. Reduce exposure.",
    data: { pnl: -8200 },
  },
  {
    type: "ERROR", title: "Order Placement Failed",
    message: "Dhan API returned error: Insufficient margin for BANKNIFTY options.",
  },
  {
    type: "SYSTEM", title: "Strategy Started — VWAP Bounce",
    message: "Strategy deployed to 3 accounts in Group A. Monitoring active.",
  },
];

// ── Main page ──────────────────────────────────────────────────────────────────

export default function NotificationsPage() {
  const { notifications, unreadCount, loading } = useNotifications(200);
  const [filter,    setFilter]    = useState<Filter>("ALL");
  const [adding,    setAdding]    = useState(false);
  const [clearing,  setClearing]  = useState(false);
  const [markingAll,setMarkingAll]= useState(false);

  // ── Filter ──
  const filtered = useMemo(() => {
    if (filter === "ALL")    return notifications;
    if (filter === "UNREAD") return notifications.filter(n => !n.read);
    return notifications.filter(n => n.type === filter);
  }, [notifications, filter]);

  // ── Counts per tab ──
  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: notifications.length, UNREAD: unreadCount };
    for (const t of ["TRADE","SIGNAL","RISK","ERROR","SYSTEM"] as NotificationType[]) {
      c[t] = notifications.filter(n => n.type === t).length;
    }
    return c;
  }, [notifications, unreadCount]);

  async function handleMarkRead(id: string) {
    await markNotificationRead(id);
  }

  async function handleDelete(id: string) {
    await deleteNotification(id);
  }

  async function handleMarkAll() {
    setMarkingAll(true);
    try { await markAllNotificationsRead(); } finally { setMarkingAll(false); }
  }

  async function handleClearRead() {
    setClearing(true);
    try { await clearReadNotifications(); } finally { setClearing(false); }
  }

  async function handleAddDemo(d: typeof DEMO_NOTIFS[number]) {
    setAdding(true);
    try { await addNotification(d); } finally { setAdding(false); }
  }

  return (
    <div className="p-4 md:p-6 flex flex-col gap-4 max-w-3xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Bell className="h-5 w-5 text-primary" />
          <div>
            <h1 className="text-lg font-semibold leading-none">Notifications</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Real-time alerts for trades, signals, and risk events
            </p>
          </div>
          {unreadCount > 0 && (
            <Badge className="bg-primary/20 text-primary border-primary/30 text-xs font-semibold">
              {unreadCount} new
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs"
              onClick={handleMarkAll} disabled={markingAll}>
              {markingAll
                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                : <CheckCheck className="h-3.5 w-3.5" />}
              Mark all read
            </Button>
          )}
          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs text-muted-foreground"
            onClick={handleClearRead} disabled={clearing}>
            {clearing
              ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
              : <Trash2 className="h-3.5 w-3.5" />}
            Clear read
          </Button>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1 flex-wrap">
        <Filter className="h-3.5 w-3.5 text-muted-foreground mr-1" />
        {FILTERS.map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={cn(
              "flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium border transition-colors",
              filter === f
                ? "bg-primary/15 text-primary border-primary/30"
                : "border-border text-muted-foreground hover:text-foreground hover:border-primary/30",
            )}>
            {f === "ALL" ? "All" : f === "UNREAD" ? "Unread" : TYPE_META[f as NotificationType].label}
            {counts[f] > 0 && (
              <span className={cn(
                "rounded-full px-1.5 py-0 text-[9px] font-semibold",
                filter === f ? "bg-primary/30" : "bg-secondary",
              )}>{counts[f]}</span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center h-48 text-muted-foreground gap-2 text-sm">
          <Loader2 className="h-5 w-5 animate-spin" />Loading notifications…
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 gap-3 text-muted-foreground">
          <BellOff className="h-10 w-10 opacity-20" />
          <p className="text-sm">
            {filter === "UNREAD" ? "All caught up — no unread notifications" : "No notifications yet"}
          </p>
          {filter !== "ALL" && (
            <button onClick={() => setFilter("ALL")} className="text-xs text-primary hover:underline">
              Show all
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map(n => (
            <NotifCard key={n.id} n={n} onRead={handleMarkRead} onDelete={handleDelete} />
          ))}
        </div>
      )}

      {/* ── Demo / test notifications ── */}
      <Card className="glass mt-2">
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <Plus className="h-4 w-4 text-muted-foreground" />
            <p className="text-sm font-medium">Add Test Notification</p>
            <span className="text-[10px] text-muted-foreground ml-auto">
              Simulates events from trading engine
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {DEMO_NOTIFS.map((d, i) => {
              const meta = TYPE_META[d.type];
              const Icon = meta.icon;
              return (
                <button key={i}
                  onClick={() => handleAddDemo(d)}
                  disabled={adding}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors",
                    meta.bg, meta.border, meta.text,
                    "hover:opacity-80 disabled:opacity-50",
                  )}>
                  <Icon className="h-3 w-3" />
                  {d.type}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

    </div>
  );
}
