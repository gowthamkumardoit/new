"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Plus,
  Zap,
  CheckSquare,
  Square,
  TrendingUp,
  TrendingDown,
  MoreHorizontal,
  Power,
  Trash2,
  RefreshCw,
  Download,
  ChevronUp,
  ChevronDown,
  AlertCircle,
  Wallet,
  BarChart3,
  Activity,
  Loader2,
  Eye,
  EyeOff,
  Check,
  X,
  BarChart2,
} from "lucide-react";
import { useAccounts } from "@/lib/hooks";
import {
  addAccount,
  deleteAccount,
  updateAccountStatus,
  updateAccountToken,
  addTradeLog,
} from "@/lib/firestore";
import type {
  FirestoreAccount,
  AccountStatus,
  AccountGroup,
} from "@/lib/types";
import { formatINR, cn } from "@/lib/utils";

// ── helpers ───────────────────────────────────────────────────────────────────
type AccountRow = Omit<FirestoreAccount, "accessToken">;

function initials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

// ── Summary card ──────────────────────────────────────────────────────────────
function SummaryCard({
  label,
  value,
  sub,
  icon,
  color,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  color: string;
}) {
  const bg: Record<string, string> = {
    "text-emerald-400": "bg-emerald-500/10",
    "text-red-400": "bg-red-500/10",
    "text-blue-400": "bg-blue-500/10",
    "text-violet-400": "bg-violet-500/10",
  };
  return (
    <div className="rounded-xl border border-border/50 bg-card p-4 flex items-start justify-between">
      <div>
        <p className="font-sans text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
          {label}
        </p>
        <p className={cn("font-mono text-2xl font-bold", color)}>{value}</p>
        <p className="font-sans text-[11px] text-muted-foreground mt-1">
          {sub}
        </p>
      </div>
      <div
        className={cn(
          "h-9 w-9 rounded-xl flex items-center justify-center",
          bg[color] ?? "bg-secondary",
        )}
      >
        {icon}
      </div>
    </div>
  );
}

// ── Status badge ──────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: AccountStatus }) {
  const map: Record<
    AccountStatus,
    { cls: string; dot: string; label: string }
  > = {
    ACTIVE: {
      cls: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
      dot: "bg-emerald-400",
      label: "Active",
    },
    IDLE: {
      cls: "bg-amber-500/10  text-amber-400  border-amber-500/20",
      dot: "bg-amber-400",
      label: "Idle",
    },
    ERROR: {
      cls: "bg-red-500/10    text-red-400    border-red-500/20",
      dot: "bg-red-400",
      label: "Error",
    },
  };
  const { cls, dot, label } = map[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-sans text-[11px] font-semibold",
        cls,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", dot)} />
      {label}
    </span>
  );
}

// ── Group badge ───────────────────────────────────────────────────────────────
function GroupBadge({ group }: { group: AccountGroup }) {
  if (group === "NONE")
    return (
      <span className="font-sans text-[11px] text-muted-foreground">—</span>
    );
  const color = {
    A: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
    B: "bg-violet-500/10 text-violet-400 border-violet-500/20",
    C: "bg-pink-500/10 text-pink-400 border-pink-500/20",
  }[group];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 font-sans text-[11px] font-semibold",
        color,
      )}
    >
      Group {group}
    </span>
  );
}

// ── Add / Edit Account Modal ──────────────────────────────────────────────────
function AccountModal({
  mode,
  account,
  onClose,
}: {
  mode: "add" | "edit";
  account?: AccountRow;
  onClose: () => void;
}) {
  const [name, setName] = useState(account?.name ?? "");
  const [dhanId, setDhanId] = useState(account?.dhanId ?? "");
  const [token, setToken] = useState("");
  const [group, setGroup] = useState<AccountGroup>(account?.group ?? "NONE");
  const [showToken, setShowToken] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async () => {
    if (!name.trim() || !dhanId.trim()) {
      setError("Name and Dhan ID are required.");
      return;
    }
    if (mode === "add" && !token.trim()) {
      setError("Access token is required.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (mode === "add") {
        const id = await addAccount({
          name: name.trim(),
          dhanId: dhanId.trim(),
          accessToken: token.trim(),
          group,
        });
        addTradeLog({ accountId: id, accountName: name.trim(), type: "SUCCESS",
          message: `Account added: ${name.trim()} (${dhanId.trim()})${group !== "NONE" ? ` · Group ${group}` : ""}` });
      } else if (account) {
        if (token.trim()) {
          await updateAccountToken(account.id, token.trim());
          addTradeLog({ accountId: account.id, accountName: account.name, type: "INFO",
            message: `Access token updated for ${account.name}` });
        }
      }
      onClose();
    } catch (e: any) {
      addTradeLog({ accountId: "SYSTEM", accountName: "SYSTEM", type: "ERROR",
        message: `Failed to ${mode === "add" ? "add account" : "update token"}: ${e.message ?? "Unknown error"}` });
      setError(e.message ?? "Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-border/50 bg-card p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between mb-5">
          <div>
            <h2 className="font-sans text-base font-semibold">
              {mode === "add" ? "Add Dhan Account" : "Edit Account"}
            </h2>
            <p className="font-sans text-[11px] text-muted-foreground mt-0.5">
              {mode === "add"
                ? "Connect a new Dhan API account to the dashboard"
                : `Editing ${account?.name}`}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground text-xl leading-none transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2.5 mb-4">
            <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
            <p className="font-sans text-xs text-red-400">{error}</p>
          </div>
        )}

        <div className="space-y-3">
          {/* Name */}
          <div>
            <label className="font-sans text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block mb-1.5">
              Account Holder Name *
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rajesh Kumar"
              disabled={mode === "edit"}
              className="w-full rounded-lg border border-border/50 bg-background px-3 py-2.5 font-sans text-sm placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
            />
          </div>

          {/* Dhan ID */}
          <div>
            <label className="font-sans text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block mb-1.5">
              Dhan Client ID *
            </label>
            <input
              value={dhanId}
              onChange={(e) => setDhanId(e.target.value)}
              placeholder="e.g. DH-00421"
              disabled={mode === "edit"}
              className="w-full rounded-lg border border-border/50 bg-background px-3 py-2.5 font-mono text-sm placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
            />
          </div>

          {/* Access Token */}
          <div>
            <label className="font-sans text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block mb-1.5">
              Dhan Access Token{" "}
              {mode === "add" ? "*" : "(leave blank to keep existing)"}
            </label>
            <div className="relative">
              <input
                value={token}
                onChange={(e) => setToken(e.target.value)}
                type={showToken ? "text" : "password"}
                placeholder={
                  mode === "add"
                    ? "Paste your Dhan API token"
                    : "Enter new token to update"
                }
                className="w-full rounded-lg border border-border/50 bg-background px-3 py-2.5 pr-10 font-mono text-sm placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                type="button"
                onClick={() => setShowToken(!showToken)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showToken ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Group */}
          <div>
            <label className="font-sans text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block mb-1.5">
              Account Group
            </label>
            <div className="flex gap-2">
              {(["A", "B", "C", "NONE"] as AccountGroup[]).map((g) => (
                <button
                  key={g}
                  onClick={() => setGroup(g)}
                  className={cn(
                    "flex-1 rounded-lg border py-2 font-sans text-xs font-semibold transition-colors",
                    group === g
                      ? "bg-primary border-primary text-white"
                      : "border-border/50 text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  {g === "NONE" ? "None" : `Group ${g}`}
                </button>
              ))}
            </div>
          </div>

          {/* Security notice */}
          <div className="rounded-lg bg-blue-500/5 border border-blue-500/20 p-3 flex gap-2">
            <AlertCircle className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
            <p className="font-sans text-[11px] text-blue-400 leading-relaxed">
              Tokens are AES-256 encrypted before being stored in Firestore.
              They are never exposed in the browser.
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 mt-5">
          <button
            onClick={onClose}
            disabled={saving}
            className="flex-1 rounded-lg border border-border/50 py-2.5 font-sans text-sm font-medium text-muted-foreground hover:bg-accent transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 rounded-lg bg-primary py-2.5 font-sans text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "add" ? "Connect Account" : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Delete confirmation modal ─────────────────────────────────────────────────
function DeleteModal({
  account,
  onClose,
}: {
  account: AccountRow;
  onClose: () => void;
}) {
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteAccount(account.id);
      addTradeLog({ accountId: account.id, accountName: account.name, type: "WARNING",
        message: `Account removed: ${account.name} (${account.dhanId})` });
      onClose();
    } catch (e: any) {
      addTradeLog({ accountId: "SYSTEM", accountName: "SYSTEM", type: "ERROR",
        message: `Failed to remove account ${account.name}: ${e.message ?? "Unknown error"}` });
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border/50 bg-card p-6 shadow-2xl">
        <div className="flex items-center justify-center h-12 w-12 rounded-full bg-red-500/10 border border-red-500/20 mx-auto mb-4">
          <Trash2 className="h-5 w-5 text-red-400" />
        </div>
        <h2 className="font-sans text-base font-semibold text-center mb-1">
          Remove Account
        </h2>
        <p className="font-sans text-xs text-muted-foreground text-center mb-5">
          Are you sure you want to remove{" "}
          <span className="text-foreground font-semibold">{account.name}</span>{" "}
          ({account.dhanId})? This cannot be undone.
        </p>
        <div className="flex gap-2">
          <button
            onClick={onClose}
            disabled={deleting}
            className="flex-1 rounded-lg border border-border/50 py-2.5 font-sans text-sm font-medium text-muted-foreground hover:bg-accent transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="flex-1 rounded-lg bg-red-500/80 py-2.5 font-sans text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
          >
            {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Row actions dropdown ──────────────────────────────────────────────────────
function RowActions({
  account,
  onViewPortfolio,
  onEdit,
  onDelete,
  onToggleStatus,
}: {
  account: AccountRow;
  onViewPortfolio: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onToggleStatus: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos]   = useState({ top: 0, right: 0 });
  const btnRef          = useRef<HTMLButtonElement>(null);

  // Recalculate position on open and on scroll/resize
  useEffect(() => {
    if (!open) return;
    const calc = () => {
      if (!btnRef.current) return;
      const r = btnRef.current.getBoundingClientRect();
      setPos({ top: r.bottom + 4, right: window.innerWidth - r.right });
    };
    calc();
    window.addEventListener("scroll", calc, true);
    window.addEventListener("resize", calc);
    return () => {
      window.removeEventListener("scroll", calc, true);
      window.removeEventListener("resize", calc);
    };
  }, [open]);

  const actions = [
    { icon: BarChart2, label: "View Portfolio",       onClick: onViewPortfolio },
    { icon: RefreshCw, label: "Edit / Update Token",  onClick: onEdit          },
    {
      icon: Power,
      label: account.status === "ACTIVE" ? "Set Idle" : "Set Active",
      onClick: onToggleStatus,
    },
    { icon: Trash2, label: "Remove Account", onClick: onDelete, danger: true },
  ];

  return (
    <div>
      <button
        ref={btnRef}
        onClick={() => setOpen(v => !v)}
        className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            className="fixed z-50 w-48 rounded-xl border border-border/50 bg-card shadow-xl overflow-hidden"
            style={{ top: pos.top, right: pos.right }}
          >
            {actions.map(({ icon: Icon, label, onClick, danger }) => (
              <button
                key={label}
                onClick={() => { onClick(); setOpen(false); }}
                className={cn(
                  "flex w-full items-center gap-2.5 px-3 py-2.5 font-sans text-xs font-medium hover:bg-accent transition-colors",
                  danger ? "text-red-400 hover:bg-red-500/10" : "text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ── Skeleton loader ───────────────────────────────────────────────────────────
function SkeletonRow() {
  return (
    <tr className="border-b border-border/30">
      {Array.from({ length: 7 }).map((_, i) => (
        <td key={i} className="px-4 py-4">
          <div
            className="h-4 rounded-md bg-secondary animate-pulse"
            style={{ width: `${60 + Math.random() * 40}%` }}
          />
        </td>
      ))}
    </tr>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
type SortKey = "name" | "status" | "group";
type SortDir = "asc" | "desc";
type Modal =
  | { type: "add" }
  | { type: "edit"; account: AccountRow }
  | { type: "delete"; account: AccountRow }
  | null;

export default function AccountsPage() {
  const { accounts, loading, error } = useAccounts(); // ← real Firestore data
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<AccountStatus | "ALL">(
    "ALL",
  );
  const [groupFilter, setGroupFilter] = useState<AccountGroup | "ALL">("ALL");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [view, setView] = useState<"table" | "grid">("table");
  const [modal, setModal] = useState<Modal>(null);

  // ── derived / filtered list ─────────────────────────────────────────────────
  const filtered = useMemo(() => {
    let list = accounts.filter((a) => {
      const q = search.toLowerCase();
      const matchSearch =
        a.name.toLowerCase().includes(q) || a.dhanId.toLowerCase().includes(q);
      const matchStatus = statusFilter === "ALL" || a.status === statusFilter;
      const matchGroup = groupFilter === "ALL" || a.group === groupFilter;
      return matchSearch && matchStatus && matchGroup;
    });
    return [...list].sort((a, b) => {
      const av = a[sortKey] as string;
      const bv = b[sortKey] as string;
      return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
    });
  }, [accounts, search, statusFilter, groupFilter, sortKey, sortDir]);

  // ── summary stats ────────────────────────────────────────────────────────────
  const activeCount = accounts.filter((a) => a.status === "ACTIVE").length;
  const idleCount = accounts.filter((a) => a.status === "IDLE").length;
  const errorCount = accounts.filter((a) => a.status === "ERROR").length;
  const groupCounts = { A: 0, B: 0, C: 0, NONE: 0 } as Record<
    AccountGroup,
    number
  >;
  accounts.forEach((a) => {
    groupCounts[a.group] = (groupCounts[a.group] ?? 0) + 1;
  });

  // ── selection helpers ─────────────────────────────────────────────────────────
  const toggleSelect = (id: string) =>
    setSelected((prev) => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  const toggleAll = () =>
    selected.size === filtered.length
      ? setSelected(new Set())
      : setSelected(new Set(filtered.map((a) => a.id)));

  // ── sort helpers ──────────────────────────────────────────────────────────────
  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  };
  const SortIcon = ({ k }: { k: SortKey }) => (
    <span className="inline-flex flex-col ml-1 opacity-40">
      <ChevronUp
        className={cn(
          "h-2.5 w-2.5 -mb-0.5",
          sortKey === k && sortDir === "asc" && "opacity-100 text-primary",
        )}
      />
      <ChevronDown
        className={cn(
          "h-2.5 w-2.5",
          sortKey === k && sortDir === "desc" && "opacity-100 text-primary",
        )}
      />
    </span>
  );

  // ── toggle status ─────────────────────────────────────────────────────────────
  const handleToggleStatus = async (account: AccountRow) => {
    const next: AccountStatus = account.status === "ACTIVE" ? "IDLE" : "ACTIVE";
    await updateAccountStatus(account.id, next);
    addTradeLog({ accountId: account.id, accountName: account.name, type: "INFO",
      message: `Account status changed: ${account.status} → ${next}` });
  };

  const cols = [
    { label: "Account", key: "name" as SortKey },
    { label: "Dhan ID", key: null },
    { label: "Status", key: "status" as SortKey },
    { label: "Group", key: "group" as SortKey },
    { label: "Added", key: null },
    { label: "", key: null },
  ];

  return (
    <div className="p-6 space-y-5">
      {/* Modals */}
      {modal?.type === "add" && (
        <AccountModal mode="add" onClose={() => setModal(null)} />
      )}
      {modal?.type === "edit" && (
        <AccountModal
          mode="edit"
          account={modal.account}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "delete" && (
        <DeleteModal account={modal.account} onClose={() => setModal(null)} />
      )}

      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-sans text-xl font-bold">Account Management</h1>
          <p className="font-sans text-xs text-muted-foreground mt-0.5">
            {loading
              ? "Loading…"
              : `${accounts.length} accounts connected via Dhan API · synced from Firestore`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {selected.size > 0 && (
            <button className="flex items-center gap-2 rounded-lg bg-primary/10 border border-primary/20 px-3 py-2 font-sans text-xs font-semibold text-primary hover:bg-primary/20 transition-colors">
              <Zap className="h-3.5 w-3.5" />
              Deploy to {selected.size}
            </button>
          )}
          <button className="flex items-center gap-2 rounded-lg border border-border/50 px-3 py-2 font-sans text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors">
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
          <button
            onClick={() => setModal({ type: "add" })}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 font-sans text-xs font-semibold text-white hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Account
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <SummaryCard
          label="Total Accounts"
          value={`${accounts.length}`}
          sub={`${activeCount} active now`}
          icon={<Activity className="h-4 w-4 text-blue-400" />}
          color="text-blue-400"
        />
        <SummaryCard
          label="Active"
          value={`${activeCount}`}
          sub="Currently trading"
          icon={<Check className="h-4 w-4 text-emerald-400" />}
          color="text-emerald-400"
        />
        <SummaryCard
          label="Idle"
          value={`${idleCount}`}
          sub="Not deployed today"
          icon={<Wallet className="h-4 w-4 text-violet-400" />}
          color="text-violet-400"
        />
        <SummaryCard
          label="Errors"
          value={`${errorCount}`}
          sub="Need attention"
          icon={<X className="h-4 w-4 text-red-400" />}
          color="text-red-400"
        />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {/* Search */}
        <div className="relative flex-1 min-w-52">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or Dhan ID…"
            className="w-full rounded-lg border border-border/50 bg-card pl-9 pr-3 py-2.5 font-sans text-sm placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {/* Status filter */}
        <div className="flex items-center gap-1 rounded-lg border border-border/50 bg-card p-1">
          {(["ALL", "ACTIVE", "IDLE", "ERROR"] as const).map((s) => {
            const count =
              s === "ALL"
                ? accounts.length
                : accounts.filter((a) => a.status === s).length;
            return (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={cn(
                  "px-3 py-1.5 rounded-md font-sans text-xs font-semibold transition-colors",
                  statusFilter === s
                    ? "bg-primary text-white"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent",
                )}
              >
                {s === "ALL"
                  ? `All (${count})`
                  : `${s[0]}${s.slice(1).toLowerCase()} (${count})`}
              </button>
            );
          })}
        </div>

        {/* Group filter */}
        <div className="flex items-center gap-1 rounded-lg border border-border/50 bg-card p-1">
          {(["ALL", "A", "B", "C", "NONE"] as const).map((g) => (
            <button
              key={g}
              onClick={() => setGroupFilter(g as AccountGroup | "ALL")}
              className={cn(
                "px-3 py-1.5 rounded-md font-sans text-xs font-semibold transition-colors",
                groupFilter === g
                  ? "bg-primary text-white"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent",
              )}
            >
              {g === "ALL"
                ? "All Groups"
                : g === "NONE"
                  ? "No Group"
                  : `Grp ${g}`}
            </button>
          ))}
        </div>

        {/* View toggle */}
        <div className="flex items-center gap-1 rounded-lg border border-border/50 bg-card p-1">
          {(["table", "grid"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={cn(
                "px-3 py-1.5 rounded-md font-sans text-xs font-semibold capitalize transition-colors",
                view === v
                  ? "bg-primary text-white"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent",
              )}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-2.5">
          <span className="font-sans text-xs font-semibold text-primary">
            {selected.size} selected
          </span>
          <div className="h-3 w-px bg-border" />
          {[
            { label: "Deploy Strategy", icon: Zap },
            { label: "Set Active", icon: Power },
            { label: "Export", icon: Download },
          ].map(({ label, icon: Icon }) => (
            <button
              key={label}
              className="flex items-center gap-1.5 font-sans text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
          <button
            onClick={() => setSelected(new Set())}
            className="ml-auto font-sans text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            Clear
          </button>
        </div>
      )}

      {/* Firestore error banner */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3">
          <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
          <p className="font-sans text-xs text-red-400">
            Failed to load accounts: {error}. Check your Firestore security rules.
          </p>
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && accounts.length === 0 && (
        <div className="rounded-xl border border-border/50 bg-card p-12 flex flex-col items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center">
            <Plus className="h-6 w-6 text-primary" />
          </div>
          <p className="font-sans text-sm font-semibold">No accounts yet</p>
          <p className="font-sans text-xs text-muted-foreground text-center max-w-xs">
            Connect your first Dhan API account to start managing options
            strategies across multiple accounts.
          </p>
          <button
            onClick={() => setModal({ type: "add" })}
            className="mt-2 rounded-lg bg-primary px-5 py-2.5 font-sans text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
          >
            Add First Account
          </button>
        </div>
      )}

      {/* TABLE VIEW */}
      {view === "table" && (loading || accounts.length > 0) && (
        <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border/50 bg-background/40">
                  <th className="px-4 py-3 w-10">
                    <button
                      onClick={toggleAll}
                      className="text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {selected.size === filtered.length &&
                      filtered.length > 0 ? (
                        <CheckSquare className="h-4 w-4 text-primary" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>
                  </th>
                  {cols.map(({ label, key }) => (
                    <th
                      key={label}
                      onClick={() => key && handleSort(key)}
                      className={cn(
                        "px-4 py-3 text-left font-sans text-[11px] font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap",
                        key &&
                          "cursor-pointer hover:text-foreground select-none",
                      )}
                    >
                      <span className="inline-flex items-center">
                        {label}
                        {key && <SortIcon k={key} />}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                {loading ? (
                  Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} />)
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center">
                      <p className="font-sans text-sm font-semibold text-foreground mb-1">No accounts match your filters</p>
                      <p className="font-sans text-xs text-muted-foreground mb-3">Try adjusting your search or filter criteria.</p>
                      <button
                        onClick={() => { setSearch(""); setStatusFilter("ALL"); setGroupFilter("ALL"); }}
                        className="rounded-lg border border-border/50 px-4 py-1.5 font-sans text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                      >
                        Clear filters
                      </button>
                    </td>
                  </tr>
                ) : filtered.map((account) => {
                      const isSelected = selected.has(account.id);
                      const addedDate =
                        account.createdAt
                          ?.toDate?.()
                          ?.toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          }) ?? "—";
                      return (
                        <tr
                          key={account.id}
                          className={cn(
                            "transition-colors hover:bg-accent/30",
                            isSelected && "bg-primary/5",
                          )}
                        >
                          {/* Checkbox */}
                          <td className="px-4 py-3.5">
                            <button
                              onClick={() => toggleSelect(account.id)}
                              className="text-muted-foreground hover:text-primary transition-colors"
                            >
                              {isSelected ? (
                                <CheckSquare className="h-4 w-4 text-primary" />
                              ) : (
                                <Square className="h-4 w-4" />
                              )}
                            </button>
                          </td>
                          {/* Name + avatar */}
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2.5">
                              <div className="h-8 w-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center font-sans text-xs font-bold text-primary shrink-0">
                                {initials(account.name)}
                              </div>
                              <p className="font-sans text-sm font-semibold">
                                {account.name}
                              </p>
                            </div>
                          </td>
                          {/* Dhan ID */}
                          <td className="px-4 py-3.5">
                            <span className="font-mono text-sm text-muted-foreground">
                              {account.dhanId}
                            </span>
                          </td>
                          {/* Status */}
                          <td className="px-4 py-3.5">
                            <StatusBadge status={account.status} />
                          </td>
                          {/* Group */}
                          <td className="px-4 py-3.5">
                            <GroupBadge group={account.group} />
                          </td>
                          {/* Added date */}
                          <td className="px-4 py-3.5">
                            <span className="font-sans text-xs text-muted-foreground">
                              {addedDate}
                            </span>
                          </td>
                          {/* Actions */}
                          <td className="px-4 py-3.5 text-right">
                            <RowActions
                              account={account}
                              onViewPortfolio={() => router.push(`/accounts/${account.id}`)}
                              onEdit={() => setModal({ type: "edit", account })}
                              onDelete={() => setModal({ type: "delete", account })}
                              onToggleStatus={() => handleToggleStatus(account)}
                            />
                          </td>
                        </tr>
                      );
                    })}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          {!loading && (
            <div className="border-t border-border/50 px-4 py-3 flex items-center justify-between">
              <p className="font-sans text-[11px] text-muted-foreground">
                Showing{" "}
                <span className="font-semibold text-foreground">
                  {filtered.length}
                </span>{" "}
                of {accounts.length} accounts
                {(statusFilter !== "ALL" || groupFilter !== "ALL" || search) &&
                  " (filtered)"}
              </p>
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-sans">
                <div className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live from Firestore
              </div>
            </div>
          )}
        </div>
      )}

      {/* GRID VIEW */}
      {view === "grid" && !loading && accounts.length > 0 && filtered.length === 0 && (
        <div className="rounded-xl border border-border/50 bg-card p-12 flex flex-col items-center gap-3">
          <p className="font-sans text-sm font-semibold">No accounts match your filters</p>
          <p className="font-sans text-xs text-muted-foreground">Try adjusting your search or filter criteria.</p>
          <button
            onClick={() => { setSearch(""); setStatusFilter("ALL"); setGroupFilter("ALL"); }}
            className="mt-1 rounded-lg border border-border/50 px-4 py-1.5 font-sans text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            Clear filters
          </button>
        </div>
      )}

      {view === "grid" && !loading && accounts.length > 0 && filtered.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {filtered.map((account) => {
            const isSelected = selected.has(account.id);
            return (
              <div
                key={account.id}
                className={cn(
                  "relative rounded-xl border p-4 transition-all duration-200",
                  isSelected
                    ? "border-primary/50 bg-primary/5 ring-1 ring-primary/20"
                    : "border-border/50 bg-card hover:bg-accent/30",
                )}
              >
                {/* Checkbox */}
                <button
                  onClick={() => toggleSelect(account.id)}
                  className={cn(
                    "absolute top-3 right-3 transition-colors",
                    isSelected
                      ? "text-primary"
                      : "text-muted-foreground/30 hover:text-muted-foreground",
                  )}
                >
                  {isSelected ? (
                    <CheckSquare className="h-4 w-4" />
                  ) : (
                    <Square className="h-4 w-4" />
                  )}
                </button>

                {/* Avatar + name (click to view portfolio) */}
                <button
                  onClick={(e) => { e.stopPropagation(); router.push(`/accounts/${account.id}`); }}
                  className="flex items-center gap-2 mb-3 w-full text-left hover:opacity-80 transition-opacity"
                >
                  <div className="h-8 w-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center font-sans text-xs font-bold text-primary shrink-0">
                    {initials(account.name)}
                  </div>
                  <div className="min-w-0 pr-5">
                    <p className="font-sans text-xs font-semibold truncate hover:text-primary transition-colors">
                      {account.name}
                    </p>
                    <p className="font-mono text-[10px] text-muted-foreground">
                      {account.dhanId}
                    </p>
                  </div>
                </button>

                {/* Badges */}
                <div className="flex flex-col gap-1.5">
                  <StatusBadge status={account.status} />
                  <GroupBadge group={account.group} />
                </div>

                {/* Actions */}
                <div className="flex gap-1 mt-3 pt-3 border-t border-border/30">
                  <button
                    onClick={(e) => { e.stopPropagation(); router.push(`/accounts/${account.id}`); }}
                    className="flex-1 rounded-lg border border-primary/20 py-1.5 font-sans text-[10px] font-semibold text-primary hover:bg-primary/10 transition-colors"
                  >
                    Portfolio
                  </button>
                  <button
                    onClick={() => setModal({ type: "edit", account })}
                    className="rounded-lg border border-border/50 px-2 py-1.5 font-sans text-[10px] font-semibold text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleToggleStatus(account)}
                    className={cn(
                      "flex-1 rounded-lg border py-1.5 font-sans text-[10px] font-semibold transition-colors",
                      account.status === "ACTIVE"
                        ? "border-amber-500/20 text-amber-400 hover:bg-amber-500/10"
                        : "border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/10",
                    )}
                  >
                    {account.status === "ACTIVE" ? "Idle" : "Activate"}
                  </button>
                  <button
                    onClick={() => setModal({ type: "delete", account })}
                    className="rounded-lg border border-red-500/20 px-2 py-1.5 text-red-400 hover:bg-red-500/10 transition-colors"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}

          {/* Add account card */}
          <button
            onClick={() => setModal({ type: "add" })}
            className="rounded-xl border border-dashed border-border/50 p-4 flex flex-col items-center justify-center gap-2 hover:border-primary/40 hover:bg-primary/5 transition-all duration-200 min-h-[140px]"
          >
            <div className="h-8 w-8 rounded-full border border-dashed border-border flex items-center justify-center">
              <Plus className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="font-sans text-xs font-medium text-muted-foreground">
              Add Account
            </p>
          </button>
        </div>
      )}
    </div>
  );
}
