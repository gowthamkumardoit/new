"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2, XCircle, AlertTriangle, Info,
  Search, Download, RefreshCw, Activity,
} from "lucide-react";
import { useActivityLogs } from "@/lib/hooks";
import type { FirestoreTradeLog } from "@/lib/types";
import { cn } from "@/lib/utils";

// ── Types ──────────────────────────────────────────────────────────────────────
type LogType   = FirestoreTradeLog["type"];
type TypeFilter = LogType | "ALL";

// ── Helpers ────────────────────────────────────────────────────────────────────
function formatTimestamp(log: FirestoreTradeLog): { date: string; time: string } {
  if (!log.timestamp) return { date: "—", time: "—" };
  try {
    const d = log.timestamp.toDate();
    return {
      date: d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
      time: d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }),
    };
  } catch {
    return { date: "—", time: "—" };
  }
}

function isToday(log: FirestoreTradeLog): boolean {
  if (!log.timestamp) return false;
  try {
    const d = log.timestamp.toDate();
    const now = new Date();
    return d.getDate() === now.getDate() && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  } catch { return false; }
}

// ── Sub-components ─────────────────────────────────────────────────────────────
const TYPE_CONFIG: Record<LogType, { icon: React.ReactNode; pill: string; dot: string; label: string }> = {
  SUCCESS: {
    icon:  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />,
    pill:  "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    dot:   "bg-emerald-400",
    label: "Success",
  },
  ERROR: {
    icon:  <XCircle className="h-3.5 w-3.5 text-red-400" />,
    pill:  "bg-red-500/10 text-red-400 border-red-500/20",
    dot:   "bg-red-400",
    label: "Error",
  },
  WARNING: {
    icon:  <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />,
    pill:  "bg-amber-500/10 text-amber-400 border-amber-500/20",
    dot:   "bg-amber-400",
    label: "Warning",
  },
  INFO: {
    icon:  <Info className="h-3.5 w-3.5 text-blue-400" />,
    pill:  "bg-blue-500/10 text-blue-400 border-blue-500/20",
    dot:   "bg-blue-400",
    label: "Info",
  },
};

function TypeBadge({ type }: { type: LogType }) {
  const { pill, label } = TYPE_CONFIG[type];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-sans text-[10px] font-semibold whitespace-nowrap", pill)}>
      {label}
    </span>
  );
}

function StatCard({ label, value, sub, color, icon }: {
  label: string; value: number | string; sub: string; color: string; icon: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border/50 bg-card px-4 py-3.5 flex items-start justify-between">
      <div>
        <p className="font-sans text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">{label}</p>
        <p className={cn("font-mono text-2xl font-bold", color)}>{value}</p>
        <p className="font-sans text-[11px] text-muted-foreground mt-0.5">{sub}</p>
      </div>
      <div className={cn("h-9 w-9 rounded-xl flex items-center justify-center", color.replace("text-", "bg-").replace("400", "500/10"))}>
        {icon}
      </div>
    </div>
  );
}

function SkeletonRow() {
  return (
    <tr className="border-b border-border/30 animate-pulse">
      <td className="px-4 py-3.5"><div className="h-3 w-20 rounded bg-secondary" /></td>
      <td className="px-4 py-3.5"><div className="h-5 w-16 rounded-full bg-secondary" /></td>
      <td className="px-4 py-3.5"><div className="h-3 w-24 rounded bg-secondary" /></td>
      <td className="px-4 py-3.5"><div className="h-3 w-64 rounded bg-secondary" /></td>
      <td className="px-4 py-3.5"><div className="h-3 w-28 rounded bg-secondary" /></td>
    </tr>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function LogsPage() {
  const { logs, loading, error } = useActivityLogs();

  const [typeFilter,    setTypeFilter]    = useState<TypeFilter>("ALL");
  const [accountFilter, setAccountFilter] = useState("ALL");
  const [search,        setSearch]        = useState("");

  // ── derived stats ─────────────────────────────────────────────────────────
  const todayLogs    = useMemo(() => logs.filter(isToday), [logs]);
  const errorCount   = useMemo(() => todayLogs.filter(l => l.type === "ERROR").length,   [todayLogs]);
  const warningCount = useMemo(() => todayLogs.filter(l => l.type === "WARNING").length, [todayLogs]);
  const successCount = useMemo(() => todayLogs.filter(l => l.type === "SUCCESS").length, [todayLogs]);

  // ── unique accounts for filter dropdown ──────────────────────────────────
  const accounts = useMemo(() => {
    const seen = new Map<string, string>();
    logs.forEach(l => {
      if (l.accountId && l.accountName && l.accountId !== "SYSTEM" && l.accountId !== "ALL") {
        seen.set(l.accountId, l.accountName);
      }
    });
    return Array.from(seen.entries()).map(([id, name]) => ({ id, name }));
  }, [logs]);

  // ── filtered logs ─────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return logs.filter(l => {
      if (typeFilter !== "ALL" && l.type !== typeFilter) return false;
      if (accountFilter !== "ALL" && l.accountId !== accountFilter) return false;
      if (q && !l.message?.toLowerCase().includes(q) && !l.accountName?.toLowerCase().includes(q) && !l.strategy?.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [logs, typeFilter, accountFilter, search]);

  // ── export CSV ───────────────────────────────────────────────────────────
  const handleExport = () => {
    const rows = [
      ["Timestamp", "Type", "Account", "Message", "Strategy"].join(","),
      ...filtered.map(l => {
        const { date, time } = formatTimestamp(l);
        return [
          `"${date} ${time}"`,
          l.type,
          `"${l.accountName ?? ""}"`,
          `"${l.message?.replace(/"/g, '""') ?? ""}"`,
          `"${l.strategy ?? ""}"`,
        ].join(",");
      }),
    ].join("\n");
    const blob = new Blob([rows], { type: "text/csv" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = "activity-log.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  const typePills: { key: TypeFilter; label: string }[] = [
    { key: "ALL",     label: `All (${logs.length})`          },
    { key: "SUCCESS", label: `Success (${todayLogs.filter(l => l.type === "SUCCESS").length})` },
    { key: "ERROR",   label: `Errors (${errorCount})`        },
    { key: "WARNING", label: `Warnings (${warningCount})`    },
    { key: "INFO",    label: `Info (${todayLogs.filter(l => l.type === "INFO").length})` },
  ];

  return (
    <div className="p-6 space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-sans text-xl font-bold">Activity Log</h1>
          <p className="font-sans text-xs text-muted-foreground mt-0.5">
            Real-time system events across all accounts and strategies
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-sans">
            <div className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Live
          </div>
          <button
            onClick={handleExport}
            disabled={filtered.length === 0}
            className="flex items-center gap-1.5 rounded-lg border border-border/50 px-3 py-2 font-sans text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Stats */}
      {!loading && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="Today's Events"  value={todayLogs.length}  sub="Total activity today"   color="text-blue-400"    icon={<Activity       className="h-4 w-4 text-blue-400"    />} />
          <StatCard label="Success"         value={successCount}      sub="Completed actions"      color="text-emerald-400" icon={<CheckCircle2   className="h-4 w-4 text-emerald-400" />} />
          <StatCard label="Warnings"        value={warningCount}      sub="Requires attention"     color="text-amber-400"   icon={<AlertTriangle  className="h-4 w-4 text-amber-400"   />} />
          <StatCard label="Errors"          value={errorCount}        sub="Failed actions today"   color={errorCount > 0 ? "text-red-400" : "text-muted-foreground"} icon={<XCircle className="h-4 w-4 text-red-400" />} />
        </div>
      )}

      {/* Error banner */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3">
          <XCircle className="h-4 w-4 text-red-400 shrink-0" />
          <p className="font-sans text-xs text-red-400">{error}</p>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Search */}
        <div className="relative flex-1 min-w-52">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search messages, accounts, strategies…"
            className="w-full rounded-lg border border-border/50 bg-card pl-9 pr-3 py-2.5 font-sans text-sm placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {/* Account filter */}
        {accounts.length > 0 && (
          <select
            value={accountFilter}
            onChange={e => setAccountFilter(e.target.value)}
            className="rounded-lg border border-border/50 bg-card px-3 py-2.5 font-sans text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="ALL">All Accounts</option>
            <option value="SYSTEM">System</option>
            {accounts.map(a => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        )}

        {/* Type pills */}
        <div className="flex items-center gap-1 rounded-lg border border-border/50 bg-card p-1 flex-wrap">
          {typePills.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setTypeFilter(key)}
              className={cn(
                "px-3 py-1.5 rounded-md font-sans text-xs font-semibold transition-colors",
                typeFilter === key
                  ? "bg-primary text-white"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border/50 bg-background/40">
                {["Time", "Type", "Account", "Message", "Strategy"].map(h => (
                  <th key={h} className="px-4 py-3 text-left font-sans font-semibold text-[10px] uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/30">
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => <SkeletonRow key={i} />)
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-14 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <Activity className="h-8 w-8 text-muted-foreground/20" />
                      <p className="font-sans text-sm font-semibold text-muted-foreground">
                        {logs.length === 0 ? "No activity yet" : "No logs match your filters"}
                      </p>
                      <p className="font-sans text-xs text-muted-foreground/60">
                        {logs.length === 0
                          ? "Events will appear here once accounts and strategies are active."
                          : "Try adjusting your search or filter criteria."}
                      </p>
                      {logs.length > 0 && (
                        <button
                          onClick={() => { setTypeFilter("ALL"); setAccountFilter("ALL"); setSearch(""); }}
                          className="mt-1 rounded-lg border border-border/50 px-4 py-1.5 font-sans text-xs font-medium text-muted-foreground hover:bg-accent transition-colors"
                        >
                          Clear filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((log, i) => {
                  const { date, time } = formatTimestamp(log);
                  const cfg            = TYPE_CONFIG[log.type];
                  const isSystem       = log.accountId === "SYSTEM" || log.accountId === "ALL";

                  return (
                    <tr key={log.id ?? i} className="hover:bg-accent/30 transition-colors">
                      {/* Time */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="font-mono text-[10px] text-foreground">{time}</p>
                        <p className="font-mono text-[10px] text-muted-foreground">{date}</p>
                      </td>

                      {/* Type */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          {cfg.icon}
                          <TypeBadge type={log.type} />
                        </div>
                      </td>

                      {/* Account */}
                      <td className="px-4 py-3.5">
                        {isSystem ? (
                          <span className="inline-flex items-center rounded-full border border-border/50 bg-secondary px-2 py-0.5 font-sans text-[10px] font-semibold text-muted-foreground">
                            {log.accountName === "ALL" ? "ALL ACCOUNTS" : "SYSTEM"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-blue-500/20 bg-blue-500/10 px-2 py-0.5 font-sans text-[10px] font-semibold text-blue-400">
                            {log.accountName}
                          </span>
                        )}
                      </td>

                      {/* Message */}
                      <td className="px-4 py-3.5 max-w-sm">
                        <p className="font-sans text-xs text-foreground leading-relaxed">{log.message}</p>
                      </td>

                      {/* Strategy */}
                      <td className="px-4 py-3.5">
                        {log.strategy ? (
                          <span className="font-sans text-[10px] text-muted-foreground">
                            ↳ {log.strategy}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/30">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        {!loading && filtered.length > 0 && (
          <div className="border-t border-border/50 px-4 py-3 flex items-center justify-between">
            <p className="font-sans text-[11px] text-muted-foreground">
              Showing <span className="font-semibold text-foreground">{filtered.length}</span> of{" "}
              <span className="font-semibold text-foreground">{logs.length}</span> events
              {(typeFilter !== "ALL" || accountFilter !== "ALL" || search) && " (filtered)"}
            </p>
            <div className="flex items-center gap-1.5 font-sans text-[11px] text-muted-foreground">
              <RefreshCw className="h-3 w-3" />
              Updates in real-time
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
