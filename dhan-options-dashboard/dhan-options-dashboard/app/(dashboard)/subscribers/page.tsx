"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useSubscription } from "@/lib/subscription-context";
import { PLAN_PRICE_INR } from "@/lib/types";
import {
  Users, Search, RefreshCw, CheckCircle2, Clock,
  AlertCircle, XCircle, Crown, Rocket, Shield,
  ArrowUpDown, ChevronDown, Mail, Copy, ExternalLink,
  MoreHorizontal, Eye, Ban, X,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ── Types ────────────────────────────────────────────────────────────────────

interface AuthProfile {
  email?:           string;
  displayName?:     string;
  photoURL?:        string;
  phoneNumber?:     string;
  disabled:         boolean;
  emailVerified:    boolean;
  creationTime?:    string;
  lastSignInTime?:  string;
  lastRefreshTime?: string;
}

interface SubscriberRow {
  userId:                  string;
  plan:                    string;
  status:                  string;
  role?:                   string;
  razorpaySubscriptionId?: string | null;
  razorpayCustomerId?:     string | null;
  currentPeriodStart?:     number | null;
  currentPeriodEnd?:       number | null;
  trialStart?:             number | null;
  trialEnd?:               number | null;
  cancelAtPeriodEnd?:      boolean;
  createdAt?:              number | null;
  updatedAt?:              number | null;
  auth:                    AuthProfile | null;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(ms: number | null | undefined) {
  if (!ms) return "—";
  return new Date(ms).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });
}

function fmtRelative(dateStr: string | undefined) {
  if (!dateStr) return "Never";
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return fmtDate(new Date(dateStr).getTime());
}

function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text);
}

function getInitials(name?: string, email?: string) {
  if (name) {
    return name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();
  }
  if (email) return email[0].toUpperCase();
  return "?";
}

// ── Badge components ─────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
    trialing:  { label: "Trial",    cls: "bg-amber-500/15 text-amber-400 border-amber-500/25",  icon: <Clock        className="h-3 w-3" /> },
    active:    { label: "Active",   cls: "bg-primary/15 text-primary border-primary/25",         icon: <CheckCircle2 className="h-3 w-3" /> },
    past_due:  { label: "Past Due", cls: "bg-rose-500/15 text-rose-400 border-rose-500/25",      icon: <AlertCircle  className="h-3 w-3" /> },
    canceled:  { label: "Canceled", cls: "bg-white/10 text-white/50 border-white/15",            icon: <XCircle      className="h-3 w-3" /> },
    expired:   { label: "Expired",  cls: "bg-white/10 text-white/50 border-white/15",            icon: <XCircle      className="h-3 w-3" /> },
  };
  const s = map[status] ?? map.active;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold", s.cls)}>
      {s.icon} {s.label}
    </span>
  );
}

function PlanBadge({ plan }: { plan: string }) {
  const map: Record<string, { icon: React.ReactNode; cls: string }> = {
    starter:      { icon: <Rocket className="h-3 w-3" />, cls: "bg-blue-500/15 text-blue-400 border-blue-500/25" },
    professional: { icon: <Crown  className="h-3 w-3" />, cls: "bg-primary/15 text-primary border-primary/25" },
    enterprise:   { icon: <Shield className="h-3 w-3" />, cls: "bg-violet-500/15 text-violet-400 border-violet-500/25" },
  };
  const p = map[plan] ?? map.starter;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize", p.cls)}>
      {p.icon} {plan}
    </span>
  );
}

function RoleBadge({ role }: { role: string }) {
  if (role === "admin") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 border border-amber-500/25 px-2 py-0.5 text-[10px] font-bold text-amber-400 uppercase tracking-wider">
        Admin
      </span>
    );
  }
  return <span className="text-[11px] text-muted-foreground">Member</span>;
}

// ── Detail drawer ────────────────────────────────────────────────────────────

function DetailDrawer({ sub, onClose }: { sub: SubscriberRow; onClose: () => void }) {
  const a = sub.auth;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md bg-card border-l border-border/50 overflow-y-auto animate-slide-up">
        {/* Header */}
        <div className="sticky top-0 bg-card/95 backdrop-blur-sm border-b border-border/40 px-6 py-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-foreground">Subscriber Details</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-accent transition-colors">
            <X className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-6">
          {/* User identity */}
          <div className="flex items-center gap-4">
            {a?.photoURL ? (
              <img src={a.photoURL} alt="" className="h-14 w-14 rounded-2xl object-cover" />
            ) : (
              <div className="h-14 w-14 rounded-2xl bg-primary/15 flex items-center justify-center text-lg font-bold text-primary">
                {getInitials(a?.displayName, a?.email)}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-base font-bold text-foreground truncate">
                {a?.displayName || "Unnamed User"}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <p className="text-sm text-muted-foreground truncate">{a?.email || "No email"}</p>
                {a?.email && (
                  <button onClick={() => copyToClipboard(a.email!)} className="shrink-0 p-0.5 hover:text-foreground text-muted-foreground/50 transition-colors">
                    <Copy className="h-3 w-3" />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 mt-1.5">
                <RoleBadge role={sub.role ?? "member"} />
                {a?.emailVerified && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-primary/70">
                    <CheckCircle2 className="h-3 w-3" /> Verified
                  </span>
                )}
                {a?.disabled && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-rose-400">
                    <Ban className="h-3 w-3" /> Disabled
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Subscription info */}
          <div className="rounded-xl border border-border/40 bg-background/50 divide-y divide-border/30">
            <DetailRow label="Plan" value={<PlanBadge plan={sub.plan} />} />
            <DetailRow label="Status" value={<StatusBadge status={sub.status} />} />
            <DetailRow label="Cancel at Period End" value={sub.cancelAtPeriodEnd ? "Yes" : "No"} />
            <DetailRow label="Period Start" value={fmtDate(sub.currentPeriodStart)} />
            <DetailRow label="Period End" value={fmtDate(sub.currentPeriodEnd)} />
            <DetailRow label="Trial Start" value={fmtDate(sub.trialStart)} />
            <DetailRow label="Trial End" value={fmtDate(sub.trialEnd)} />
          </div>

          {/* Auth info */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-3">Account Details</p>
            <div className="rounded-xl border border-border/40 bg-background/50 divide-y divide-border/30">
              <DetailRow label="User ID" value={
                <span className="flex items-center gap-1.5">
                  <span className="font-mono text-xs">{sub.userId}</span>
                  <button onClick={() => copyToClipboard(sub.userId)} className="shrink-0 p-0.5 hover:text-foreground text-muted-foreground/50 transition-colors">
                    <Copy className="h-3 w-3" />
                  </button>
                </span>
              } />
              <DetailRow label="Phone" value={a?.phoneNumber || "—"} />
              <DetailRow label="Account Created" value={a?.creationTime ? new Date(a.creationTime).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"} />
              <DetailRow label="Last Sign In" value={fmtRelative(a?.lastSignInTime)} />
              <DetailRow label="Last Active" value={fmtRelative(a?.lastRefreshTime)} />
              <DetailRow label="Subscribed On" value={fmtDate(sub.createdAt)} />
              <DetailRow label="Last Updated" value={fmtDate(sub.updatedAt)} />
            </div>
          </div>

          {/* Razorpay info */}
          {(sub.razorpaySubscriptionId || sub.razorpayCustomerId) && (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-3">Razorpay</p>
              <div className="rounded-xl border border-border/40 bg-background/50 divide-y divide-border/30">
                {sub.razorpaySubscriptionId && (
                  <DetailRow label="Subscription ID" value={
                    <span className="flex items-center gap-1.5">
                      <span className="font-mono text-xs">{sub.razorpaySubscriptionId}</span>
                      <button onClick={() => copyToClipboard(sub.razorpaySubscriptionId!)} className="shrink-0 p-0.5 hover:text-foreground text-muted-foreground/50 transition-colors">
                        <Copy className="h-3 w-3" />
                      </button>
                    </span>
                  } />
                )}
                {sub.razorpayCustomerId && (
                  <DetailRow label="Customer ID" value={
                    <span className="font-mono text-xs">{sub.razorpayCustomerId}</span>
                  } />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-4 py-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-xs text-foreground font-medium">{value}</span>
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────

type SortKey = "createdAt" | "plan" | "status" | "email" | "lastSignIn";

export default function SubscribersPage() {
  const { isAdmin }                      = useSubscription();
  const router                           = useRouter();
  const [subs, setSubs]                  = useState<SubscriberRow[]>([]);
  const [loading, setLoading]            = useState(true);
  const [search, setSearch]              = useState("");
  const [filterPlan, setFilterPlan]      = useState<string>("all");
  const [filterStatus, setFilterStatus]  = useState<string>("all");
  const [sortKey, setSortKey]            = useState<SortKey>("createdAt");
  const [sortAsc, setSortAsc]            = useState(false);
  const [selected, setSelected]          = useState<SubscriberRow | null>(null);

  useEffect(() => {
    if (!isAdmin) router.replace("/dashboard");
  }, [isAdmin, router]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/subscribers");
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setSubs(data.subscribers ?? []);
    } catch (err) {
      console.error("Failed to load subscribers:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Filter & sort ──────────────────────────────────────────────────────────
  const filtered = subs
    .filter(s => {
      if (filterPlan !== "all" && s.plan !== filterPlan) return false;
      if (filterStatus !== "all" && s.status !== filterStatus) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          s.userId.toLowerCase().includes(q) ||
          (s.auth?.email?.toLowerCase().includes(q) ?? false) ||
          (s.auth?.displayName?.toLowerCase().includes(q) ?? false) ||
          (s.auth?.phoneNumber?.includes(q) ?? false)
        );
      }
      return true;
    })
    .sort((a, b) => {
      const dir = sortAsc ? 1 : -1;
      if (sortKey === "plan") return a.plan.localeCompare(b.plan) * dir;
      if (sortKey === "status") return a.status.localeCompare(b.status) * dir;
      if (sortKey === "email") return ((a.auth?.email ?? "").localeCompare(b.auth?.email ?? "")) * dir;
      if (sortKey === "lastSignIn") {
        const aT = a.auth?.lastSignInTime ? new Date(a.auth.lastSignInTime).getTime() : 0;
        const bT = b.auth?.lastSignInTime ? new Date(b.auth.lastSignInTime).getTime() : 0;
        return (aT - bT) * dir;
      }
      const aMs = a.createdAt ?? 0;
      const bMs = b.createdAt ?? 0;
      return (aMs - bMs) * dir;
    });

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortAsc(!sortAsc);
    else { setSortKey(key); setSortAsc(false); }
  }

  // ── Stats ──────────────────────────────────────────────────────────────────
  const totalUsers    = subs.length;
  const activeUsers   = subs.filter(s => s.status === "active" || s.status === "trialing").length;
  const trialUsers    = subs.filter(s => s.status === "trialing").length;
  const starterUsers  = subs.filter(s => s.plan === "starter" && (s.status === "active" || s.status === "trialing")).length;
  const proUsers      = subs.filter(s => s.plan === "professional" && (s.status === "active" || s.status === "trialing")).length;
  const monthlyRevenue = starterUsers * PLAN_PRICE_INR.starter + proUsers * PLAN_PRICE_INR.professional;

  if (!isAdmin) return null;

  const thCls = "px-5 py-3.5 text-left text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60";
  const thSort = cn(thCls, "cursor-pointer hover:text-foreground transition-colors select-none");

  return (
    <div className="p-6 space-y-6 min-h-full grid-pattern">

      {/* Detail drawer */}
      {selected && <DetailDrawer sub={selected} onClose={() => setSelected(null)} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Subscribers</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            All users who have joined a subscription plan
          </p>
        </div>
        <button
          onClick={loadData}
          className="flex items-center gap-2 rounded-xl border border-border/50 px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} /> Refresh
        </button>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {[
          { label: "Total Users",   value: totalUsers,                                           color: "text-foreground" },
          { label: "Active",        value: activeUsers,                                          color: "text-primary" },
          { label: "On Trial",      value: trialUsers,                                           color: "text-amber-400" },
          { label: "Starter Plans", value: starterUsers,                                         color: "text-blue-400" },
          { label: "Pro Plans",     value: proUsers,                                             color: "text-primary" },
          { label: "Est. MRR",      value: `₹${monthlyRevenue.toLocaleString("en-IN")}`,        color: "text-emerald-400" },
        ].map(s => (
          <div key={s.label} className="rounded-2xl border border-border/50 bg-card p-4">
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-1">{s.label}</p>
            <p className={cn("text-2xl font-extrabold", s.color)}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by name, email, UID, phone…"
            className="w-full rounded-xl border border-border/50 bg-card pl-10 pr-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/25 transition-all"
          />
        </div>

        <div className="relative">
          <select
            value={filterPlan}
            onChange={e => setFilterPlan(e.target.value)}
            className="appearance-none rounded-xl border border-border/50 bg-card pl-3 pr-8 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary/50 cursor-pointer"
          >
            <option value="all">All Plans</option>
            <option value="starter">Starter</option>
            <option value="professional">Professional</option>
            <option value="enterprise">Enterprise</option>
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        </div>

        <div className="relative">
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className="appearance-none rounded-xl border border-border/50 bg-card pl-3 pr-8 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary/50 cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="trialing">Trialing</option>
            <option value="past_due">Past Due</option>
            <option value="canceled">Canceled</option>
            <option value="expired">Expired</option>
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        </div>

        <span className="text-xs text-muted-foreground ml-auto">
          {filtered.length} of {subs.length} subscribers
        </span>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-border/50 bg-card overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="h-7 w-7 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <Users className="mx-auto h-10 w-10 text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground">No subscribers found.</p>
            <p className="text-xs text-muted-foreground/60 mt-1">
              {search || filterPlan !== "all" || filterStatus !== "all"
                ? "Try adjusting your filters."
                : "Users will appear here once they subscribe."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/40">
                  <th className={thSort} onClick={() => toggleSort("email")}>
                    <span className="inline-flex items-center gap-1">User <ArrowUpDown className="h-3 w-3" /></span>
                  </th>
                  <th className={thCls}>Role</th>
                  <th className={thSort} onClick={() => toggleSort("plan")}>
                    <span className="inline-flex items-center gap-1">Plan <ArrowUpDown className="h-3 w-3" /></span>
                  </th>
                  <th className={thSort} onClick={() => toggleSort("status")}>
                    <span className="inline-flex items-center gap-1">Status <ArrowUpDown className="h-3 w-3" /></span>
                  </th>
                  <th className={thCls}>Period</th>
                  <th className={thSort} onClick={() => toggleSort("lastSignIn")}>
                    <span className="inline-flex items-center gap-1">Last Active <ArrowUpDown className="h-3 w-3" /></span>
                  </th>
                  <th className={thSort} onClick={() => toggleSort("createdAt")}>
                    <span className="inline-flex items-center gap-1">Joined <ArrowUpDown className="h-3 w-3" /></span>
                  </th>
                  <th className={thCls}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20">
                {filtered.map(sub => {
                  const a = sub.auth;
                  return (
                    <tr key={sub.userId} className="hover:bg-accent/30 transition-colors group">
                      {/* User (avatar + name + email) */}
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          {a?.photoURL ? (
                            <img src={a.photoURL} alt="" className="h-9 w-9 rounded-xl object-cover shrink-0" />
                          ) : (
                            <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center text-xs font-bold text-primary shrink-0">
                              {getInitials(a?.displayName, a?.email)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-foreground truncate">
                              {a?.displayName || "Unnamed"}
                            </p>
                            <div className="flex items-center gap-1">
                              <p className="text-xs text-muted-foreground truncate">
                                {a?.email || sub.userId.slice(0, 16) + "…"}
                              </p>
                              {a?.emailVerified && (
                                <CheckCircle2 className="h-3 w-3 text-primary/50 shrink-0" />
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Role */}
                      <td className="px-5 py-3.5">
                        <RoleBadge role={sub.role ?? "member"} />
                      </td>

                      {/* Plan */}
                      <td className="px-5 py-3.5">
                        <PlanBadge plan={sub.plan} />
                      </td>

                      {/* Status */}
                      <td className="px-5 py-3.5">
                        <StatusBadge status={sub.status} />
                      </td>

                      {/* Period */}
                      <td className="px-5 py-3.5 text-xs text-muted-foreground whitespace-nowrap">
                        {fmtDate(sub.currentPeriodStart)} — {fmtDate(sub.currentPeriodEnd)}
                      </td>

                      {/* Last Active */}
                      <td className="px-5 py-3.5 text-xs text-muted-foreground whitespace-nowrap">
                        {fmtRelative(a?.lastSignInTime)}
                      </td>

                      {/* Joined */}
                      <td className="px-5 py-3.5 text-xs text-muted-foreground whitespace-nowrap">
                        {fmtDate(sub.createdAt)}
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setSelected(sub)}
                            className="rounded-lg p-1.5 text-muted-foreground/50 hover:text-foreground hover:bg-accent transition-all"
                            title="View details"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {a?.email && (
                            <a
                              href={`mailto:${a.email}`}
                              className="rounded-lg p-1.5 text-muted-foreground/50 hover:text-foreground hover:bg-accent transition-all"
                              title="Send email"
                            >
                              <Mail className="h-4 w-4" />
                            </a>
                          )}
                          <button
                            onClick={() => copyToClipboard(sub.userId)}
                            className="rounded-lg p-1.5 text-muted-foreground/50 hover:text-foreground hover:bg-accent transition-all"
                            title="Copy UID"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
