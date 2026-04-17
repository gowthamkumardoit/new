"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/lib/auth-context";
import { getChannels, addChannel, updateChannel, deleteChannel, getTradeCalls, addTradeCall, updateTradeCall, getMembers, addMember, updateMember, deleteMember } from "@/lib/firestore";
import type { TelegramChannel, TradeCall, CallSegment, CallType, CallStatus, ChannelMember, MemberSubPlan, MemberSubStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  Send, Plus, Trash2, X, CheckCircle2, AlertCircle,
  RefreshCw, Users, Hash, TrendingUp, TrendingDown, Target,
  Shield, Clock, ChevronDown, Eye, Edit2, Zap, BarChart3,
  ExternalLink, Copy, Search, Radio, MessageSquare, UserPlus,
  CalendarDays, IndianRupee, Bell, Ban,
} from "lucide-react";

// ── Helpers ──────────────────────────────────────────────────────────────────

const PLAN_LABELS: Record<MemberSubPlan, { label: string; months: number }> = {
  monthly:    { label: "Monthly",   months: 1 },
  "3months":  { label: "3 Months",  months: 3 },
  "6months":  { label: "6 Months",  months: 6 },
  yearly:     { label: "Yearly",    months: 12 },
  lifetime:   { label: "Lifetime",  months: 999 },
  free_trial: { label: "Free Trial",months: 0 },
};

const SUB_STATUS_CFG: Record<MemberSubStatus, { label: string; cls: string }> = {
  active:       { label: "Active",  cls: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20" },
  expired:      { label: "Expired", cls: "bg-red-500/15 text-red-400 border-red-500/20" },
  grace_period: { label: "Grace",   cls: "bg-amber-500/15 text-amber-400 border-amber-500/20" },
};

function calcEndDate(startDate: string, plan: MemberSubPlan): string {
  const d = new Date(startDate);
  const m = PLAN_LABELS[plan].months;
  if (m >= 999) return "2099-12-31";
  d.setMonth(d.getMonth() + m);
  return d.toISOString().slice(0, 10);
}

function daysUntil(dateStr: string): number {
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000);
}

const SEG_LABELS:  Record<CallSegment, string> = { options: "Options", futures: "Futures", equity: "Equity" };
const TYPE_LABELS: Record<CallType, string>    = { intraday: "Intraday", btst: "BTST", swing: "Swing", positional: "Positional", investment: "Investment" };
const STATUS_CFG:  Record<CallStatus, { label: string; cls: string }> = {
  active:     { label: "Active",     cls: "bg-blue-500/15 text-blue-400 border-blue-500/20" },
  target_hit: { label: "Target Hit", cls: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20" },
  sl_hit:     { label: "SL Hit",     cls: "bg-red-500/15 text-red-400 border-red-500/20" },
  partial:    { label: "Partial",    cls: "bg-amber-500/15 text-amber-400 border-amber-500/20" },
  closed:     { label: "Closed",     cls: "bg-white/10 text-white/50 border-white/15" },
  cancelled:  { label: "Cancelled",  cls: "bg-white/10 text-white/40 border-white/10" },
};

function fmtTs(ts: { toMillis: () => number } | null | undefined) {
  if (!ts) return "—";
  return new Date(ts.toMillis()).toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

// ── Tab type ─────────────────────────────────────────────────────────────────
type Tab = "calls" | "channels" | "members";

// ── Main Page ────────────────────────────────────────────────────────────────

export default function TelegramPage() {
  const { user }                       = useAuth();
  const [tab, setTab]                  = useState<Tab>("calls");
  const [channels, setChannels]        = useState<TelegramChannel[]>([]);
  const [calls, setCalls]              = useState<TradeCall[]>([]);
  const [loading, setLoading]          = useState(true);
  const [toast, setToast]              = useState<{ msg: string; ok: boolean } | null>(null);

  // Forms
  const [showCallForm, setShowCallForm]       = useState(false);
  const [showChannelForm, setShowChannelForm] = useState(false);
  const [editChannel, setEditChannel]         = useState<TelegramChannel | null>(null);
  const [showUpdateForm, setShowUpdateForm]   = useState<TradeCall | null>(null);

  // Members
  const [members, setMembers]                 = useState<ChannelMember[]>([]);
  const [memberChannelId, setMemberChannelId] = useState<string>("");
  const [memberLoading, setMemberLoading]     = useState(false);
  const [showMemberForm, setShowMemberForm]   = useState(false);
  const [editMember, setEditMember]           = useState<ChannelMember | null>(null);
  const [showBroadcast, setShowBroadcast]     = useState(false);
  const [broadcastMsg, setBroadcastMsg]       = useState("");
  const [broadcasting, setBroadcasting]       = useState(false);
  const [showDM, setShowDM]                   = useState<ChannelMember | null>(null);
  const [dmMsg, setDmMsg]                     = useState("");
  const [sendingDM, setSendingDM]             = useState(false);

  // Filters
  const [filterStatus, setFilterStatus]   = useState<CallStatus | "all">("all");
  const [filterSegment, setFilterSegment] = useState<CallSegment | "all">("all");
  const [search, setSearch]               = useState("");

  function showToast(msg: string, ok: boolean) { setToast({ msg, ok }); setTimeout(() => setToast(null), 4000); }

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const ch = await getChannels(user.uid);
      setChannels(ch);
    } catch (err) { console.error("[Telegram] Failed to load channels:", err); }
    try {
      const cl = await getTradeCalls(user.uid);
      setCalls(cl);
    } catch (err) {
      console.error("[Telegram] Failed to load calls:", err);
      // Likely missing Firestore index — calls will show once index is created
      setCalls([]);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Filtered calls ─────────────────────────────────────────────────────────

  const filteredCalls = useMemo(() => {
    let rows = calls;
    if (filterStatus !== "all") rows = rows.filter(c => c.status === filterStatus);
    if (filterSegment !== "all") rows = rows.filter(c => c.segment === filterSegment);
    if (search) {
      const q = search.toLowerCase();
      rows = rows.filter(c => c.instrument.toLowerCase().includes(q) || c.channelName.toLowerCase().includes(q));
    }
    return rows;
  }, [calls, filterStatus, filterSegment, search]);

  // ── Stats ──────────────────────────────────────────────────────────────────

  const stats = useMemo(() => {
    const active   = calls.filter(c => c.status === "active").length;
    const wins     = calls.filter(c => c.status === "target_hit").length;
    const losses   = calls.filter(c => c.status === "sl_hit").length;
    const closed   = calls.filter(c => c.status !== "active" && c.status !== "cancelled").length;
    const winRate  = closed > 0 ? (wins / closed * 100) : 0;
    const totalPnl = calls.reduce((s, c) => s + (c.pnlPercent ?? 0), 0);
    return { total: calls.length, active, wins, losses, winRate, totalPnl, channels: channels.length };
  }, [calls, channels]);

  // ── Post a new call ────────────────────────────────────────────────────────

  async function handlePostCall(form: CallFormData) {
    if (!user) return;
    const channel = channels.find(c => c.id === form.channelId);
    if (!channel) { showToast("Select a channel first", false); return; }

    try {
      // 1. Post to Telegram
      const res = await fetch("/api/telegram/post-call", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          botToken: channel.botToken,
          chatId: channel.chatId,
          call: form,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error ?? "Failed to post");

      // 2. Save to Firestore
      await addTradeCall({
        userId: user.uid,
        channelId: channel.id,
        channelName: channel.name,
        telegramMsgId: data.messageId ?? null,
        segment: form.segment,
        callType: form.callType,
        instrument: form.instrument,
        direction: form.direction,
        entryPrice: form.entryPrice,
        entryRangeHigh: form.entryRangeHigh || null,
        targets: form.targets.filter(t => t > 0),
        stopLoss: form.stopLoss,
        trailingSL: form.trailingSL,
        status: "active",
        currentPrice: null,
        targetsHit: [],
        exitPrice: null,
        exitReason: "",
        pnlPercent: null,
        rationale: form.rationale,
        riskReward: form.riskReward,
        validity: form.validity,
        notes: form.notes,
        closedAt: null,
      });

      showToast("Call posted to Telegram!", true);
      setShowCallForm(false);
      await loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to post", false);
    }
  }

  // ── Update a call status ───────────────────────────────────────────────────

  async function handleUpdateCall(callId: string, update: { status: CallStatus; exitPrice: number | null; targetsHit: number[]; exitReason: string; pnlPercent: number | null }) {
    const call = calls.find(c => c.id === callId);
    if (!call) return;
    const channel = channels.find(c => c.id === call.channelId);

    try {
      // Post update to Telegram
      if (channel) {
        await fetch("/api/telegram/update-call", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            botToken: channel.botToken,
            chatId: channel.chatId,
            update: { instrument: call.instrument, direction: call.direction, ...update },
          }),
        });
      }

      // Update in Firestore
      await updateTradeCall(callId, { ...update, closedAt: update.status !== "active" ? new Date() as unknown as null : null });
      showToast("Call updated", true);
      setShowUpdateForm(null);
      await loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to update", false);
    }
  }

  // ── Save channel ───────────────────────────────────────────────────────────

  async function handleSaveChannel(form: ChannelFormData) {
    if (!user) return;
    try {
      if (editChannel) {
        await updateChannel(editChannel.id, { ...form });
        showToast("Channel updated", true);
      } else {
        await addChannel({ ...form, userId: user.uid, memberCount: 0 });
        showToast("Channel added", true);
      }
      setShowChannelForm(false);
      setEditChannel(null);
      await loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to save", false);
    }
  }

  // ── Member management ───────────────────────────────────────────────────────

  async function loadMembers(channelId: string) {
    setMemberLoading(true);
    setMemberChannelId(channelId);
    try {
      // 1. Load Firestore members (manually added with subscription data)
      const firestoreMembers = await getMembers(channelId);

      // Auto-update expired status
      const now = new Date().toISOString().slice(0, 10);
      for (const mem of firestoreMembers) {
        if (mem.subStatus === "active" && mem.endDate < now && mem.plan !== "lifetime") {
          await updateMember(mem.id, { subStatus: "expired" });
          mem.subStatus = "expired";
        }
      }

      // 2. Fetch Telegram channel members (admins + member count)
      const channel = channels.find(c => c.id === channelId);
      if (channel) {
        try {
          const res = await fetch("/api/telegram/channel-info", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ botToken: channel.botToken, chatId: channel.chatId }),
          });
          const data = await res.json();
          if (data.ok !== false && data.administrators) {
            // Update channel member count
            await updateChannel(channelId, { memberCount: data.memberCount ?? 0 });

            // Merge Telegram members not already in Firestore
            const existingTgIds = new Set(firestoreMembers.map(m => m.telegramId));
            for (const admin of data.administrators as { id: number; firstName: string; lastName?: string; username?: string; status: string }[]) {
              if (!existingTgIds.has(String(admin.id))) {
                firestoreMembers.push({
                  id:             `tg-${admin.id}`,
                  channelId,
                  userId:         user?.uid ?? "",
                  telegramId:     String(admin.id),
                  displayName:    `${admin.firstName} ${admin.lastName ?? ""}`.trim(),
                  username:       admin.username ?? "",
                  phone:          "",
                  plan:           "free_trial" as MemberSubPlan,
                  amount:         0,
                  startDate:      "",
                  endDate:        "",
                  subStatus:      "active" as MemberSubStatus,
                  autoRemind:     false,
                  notes:          `Telegram ${admin.status}`,
                  addedAt:        null as unknown as import("firebase/firestore").Timestamp,
                  lastRemindedAt: null,
                } as ChannelMember);
              }
            }
          }
        } catch (err) {
          console.warn("[Telegram] Could not fetch channel info:", err);
        }
      }

      setMembers(firestoreMembers);
    } catch (err) { console.error(err); }
    finally { setMemberLoading(false); }
  }

  async function handleSaveMember(form: MemberFormData) {
    if (!user) return;
    try {
      const endDate = calcEndDate(form.startDate, form.plan);
      const subStatus: MemberSubStatus = new Date(endDate) < new Date() ? "expired" : "active";
      if (editMember) {
        await updateMember(editMember.id, { ...form, endDate, subStatus });
        showToast("Member updated", true);
      } else {
        await addMember({ ...form, channelId: memberChannelId, userId: user.uid, endDate, subStatus, lastRemindedAt: null });
        showToast("Member added", true);
      }
      setShowMemberForm(false);
      setEditMember(null);
      await loadMembers(memberChannelId);
    } catch (err: unknown) { showToast(err instanceof Error ? err.message : "Failed to save", false); }
  }

  async function handleDeleteMember(id: string) {
    await deleteMember(id);
    showToast("Member removed", true);
    if (memberChannelId) await loadMembers(memberChannelId);
  }

  async function sendExpiryReminder(member: ChannelMember) {
    const channel = channels.find(c => c.id === member.channelId);
    if (!channel) return;
    try {
      const res = await fetch("/api/telegram/send-expiry-reminder", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          botToken: channel.botToken,
          telegramId: member.telegramId,
          memberName: member.displayName,
          plan: member.plan,
          endDate: member.endDate,
          channelName: channel.name,
        }),
      });
      const data = await res.json();
      if (data.success) {
        await updateMember(member.id, { lastRemindedAt: new Date() as unknown as null });
        showToast(`Reminder sent to ${member.displayName}`, true);
      } else { showToast(data.error ?? "Failed", false); }
    } catch { showToast("Failed to send reminder", false); }
  }

  async function sendBroadcast() {
    const channel = channels.find(c => c.id === memberChannelId);
    if (!channel || !broadcastMsg.trim()) return;
    setBroadcasting(true);
    try {
      // Send to channel
      const res = await fetch("/api/telegram/send-message", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ botToken: channel.botToken, chatId: channel.chatId, message: broadcastMsg }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("Broadcast sent to channel!", true);
        setBroadcastMsg("");
        setShowBroadcast(false);
      } else { showToast(data.error ?? "Failed", false); }
    } catch { showToast("Failed to broadcast", false); }
    finally { setBroadcasting(false); }
  }

  async function sendDirectMessage() {
    if (!showDM || !dmMsg.trim()) return;
    const channel = channels.find(c => c.id === showDM.channelId);
    if (!channel) return;
    setSendingDM(true);
    try {
      const res = await fetch("/api/telegram/send-message", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ botToken: channel.botToken, chatId: showDM.telegramId, message: dmMsg }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Message sent to ${showDM.displayName}`, true);
        setDmMsg("");
        setShowDM(null);
      } else { showToast(data.error ?? "Failed — member must have started the bot first", false); }
    } catch { showToast("Failed to send", false); }
    finally { setSendingDM(false); }
  }

  // Member stats
  const memberStats = useMemo(() => {
    const active  = members.filter(m => m.subStatus === "active").length;
    const expired = members.filter(m => m.subStatus === "expired").length;
    const expiringSoon = members.filter(m => m.subStatus === "active" && daysUntil(m.endDate) <= 7).length;
    const totalRevenue = members.reduce((s, m) => s + m.amount, 0);
    return { total: members.length, active, expired, expiringSoon, totalRevenue };
  }, [members]);

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="p-6 space-y-5 min-h-full grid-pattern">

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
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Send className="h-5 w-5 text-sky-400" />
            Telegram Trade Calls
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Post buy/sell calls with targets & SL to your Telegram channels</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowCallForm(true)} disabled={channels.length === 0}
            className="flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white transition-all hover:shadow-lg hover:shadow-primary/20 hover:-translate-y-0.5 disabled:opacity-40"
            style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
            <Plus className="h-4 w-4" /> New Call
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
        {[
          { label: "Channels",   value: String(stats.channels), color: "text-sky-400" },
          { label: "Total Calls", value: String(stats.total),   color: "text-foreground" },
          { label: "Active",     value: String(stats.active),   color: "text-blue-400" },
          { label: "Wins",       value: String(stats.wins),     color: "text-emerald-400" },
          { label: "Losses",     value: String(stats.losses),   color: "text-red-400" },
          { label: "Win Rate",   value: `${stats.winRate.toFixed(0)}%`, color: stats.winRate >= 50 ? "text-emerald-400" : "text-red-400" },
          { label: "Total P&L",  value: `${stats.totalPnl > 0 ? "+" : ""}${stats.totalPnl.toFixed(1)}%`, color: stats.totalPnl >= 0 ? "text-emerald-400" : "text-red-400" },
        ].map(s => (
          <div key={s.label} className="rounded-2xl border border-border/50 bg-card p-3">
            <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">{s.label}</p>
            <p className={cn("text-lg font-extrabold font-mono", s.color)}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-border/40 pb-px">
        {([
          { key: "calls" as Tab, label: "Trade Calls", icon: TrendingUp, count: calls.length },
          { key: "channels" as Tab, label: "Channels", icon: Hash, count: channels.length },
          { key: "members" as Tab, label: "Members", icon: Users, count: null },
        ]).map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={cn("flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-all -mb-px",
              tab === t.key ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>
            <t.icon className="h-4 w-4" />
            {t.label}
            {t.count !== null && <span className={cn("rounded-full px-1.5 py-0.5 text-[9px] font-bold",
              tab === t.key ? "bg-primary/20 text-primary" : "bg-white/10 text-muted-foreground")}>{t.count}</span>}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
        </div>
      ) : (
        <>
          {/* ════════════════════════════════════════════════════════════════ */}
          {/* TAB: TRADE CALLS                                               */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {tab === "calls" && (
            <div className="space-y-4">
              {/* Filters */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search instrument..."
                    className="w-full rounded-xl border border-border/50 bg-card pl-10 pr-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/50 transition-all" />
                </div>
                <div className="flex rounded-xl border border-border/50 overflow-hidden">
                  {(["all", "active", "target_hit", "sl_hit", "closed"] as const).map(s => (
                    <button key={s} onClick={() => setFilterStatus(s)}
                      className={cn("px-3 py-2 text-[11px] font-medium transition-all capitalize",
                        filterStatus === s ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-accent/50")}>
                      {s === "all" ? "All" : STATUS_CFG[s as CallStatus]?.label ?? s}
                    </button>
                  ))}
                </div>
                <span className="text-xs text-muted-foreground ml-auto">{filteredCalls.length} calls</span>
              </div>

              {filteredCalls.length === 0 ? (
                <div className="flex flex-col items-center py-16">
                  <Send className="h-10 w-10 text-muted-foreground/20 mb-3" />
                  <p className="text-sm text-muted-foreground">{calls.length === 0 ? "No trade calls yet" : "No calls match filters"}</p>
                  {channels.length === 0 && <p className="text-xs text-muted-foreground/60 mt-1">Add a Telegram channel first in the Channels tab</p>}
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredCalls.map(call => {
                    const sc = STATUS_CFG[call.status];
                    return (
                      <div key={call.id} className={cn("rounded-2xl border bg-card transition-all",
                        call.status === "active" ? "border-blue-500/20" : call.status === "target_hit" ? "border-emerald-500/15" : call.status === "sl_hit" ? "border-red-500/15" : "border-border/50")}>
                        <div className="px-5 py-4 flex items-center gap-4">
                          {/* Direction */}
                          <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center shrink-0",
                            call.direction === "BUY" ? "bg-emerald-500/15" : "bg-red-500/15")}>
                            {call.direction === "BUY" ? <TrendingUp className="h-5 w-5 text-emerald-400" /> : <TrendingDown className="h-5 w-5 text-red-400" />}
                          </div>

                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-0.5">
                              <span className={cn("rounded-md px-2 py-0.5 text-[10px] font-bold",
                                call.direction === "BUY" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400")}>{call.direction}</span>
                              <span className="text-sm font-bold text-foreground">{call.instrument}</span>
                              <span className="rounded-full border border-border/30 px-2 py-0.5 text-[9px] font-medium text-muted-foreground uppercase">{SEG_LABELS[call.segment]}</span>
                              <span className="rounded-full border border-border/30 px-2 py-0.5 text-[9px] font-medium text-muted-foreground uppercase">{TYPE_LABELS[call.callType]}</span>
                            </div>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground">
                              <span>Entry: ₹{call.entryPrice}{call.entryRangeHigh ? `-${call.entryRangeHigh}` : ""}</span>
                              <span>SL: ₹{call.stopLoss}</span>
                              <span>Targets: {call.targets.map(t => `₹${t}`).join(" / ")}</span>
                              <span className="text-muted-foreground/40">|</span>
                              <span>{call.channelName}</span>
                            </div>
                          </div>

                          {/* Status */}
                          <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold shrink-0", sc.cls)}>
                            {sc.label}
                          </span>

                          {/* P&L */}
                          {call.pnlPercent !== null && (
                            <span className={cn("text-sm font-bold font-mono shrink-0",
                              call.pnlPercent >= 0 ? "text-emerald-400" : "text-red-400")}>
                              {call.pnlPercent > 0 ? "+" : ""}{call.pnlPercent.toFixed(1)}%
                            </span>
                          )}

                          {/* Time */}
                          <span className="text-[10px] text-muted-foreground shrink-0 w-20 text-right">{fmtTs(call.postedAt)}</span>

                          {/* Actions */}
                          {call.status === "active" && (
                            <button onClick={() => setShowUpdateForm(call)}
                              className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-primary hover:bg-accent transition-all" title="Update call">
                              <Edit2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* TAB: CHANNELS                                                  */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {tab === "channels" && (
            <div className="space-y-4">
              <button onClick={() => { setEditChannel(null); setShowChannelForm(true); }}
                className="flex items-center gap-2 rounded-xl border border-dashed border-primary/30 bg-primary/[0.04] px-4 py-3 text-sm font-medium text-primary hover:bg-primary/[0.08] transition-all w-full justify-center">
                <Plus className="h-4 w-4" /> Add Telegram Channel
              </button>

              {channels.length === 0 ? (
                <div className="flex flex-col items-center py-12">
                  <Hash className="h-10 w-10 text-muted-foreground/20 mb-3" />
                  <p className="text-sm text-muted-foreground">No channels configured yet</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">Add your Telegram channel/group to start posting trade calls</p>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {channels.map(ch => (
                    <div key={ch.id} className={cn("rounded-2xl border bg-card p-5",
                      ch.enabled ? "border-sky-500/20" : "border-border/50 opacity-60")}>
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl bg-sky-500/15 flex items-center justify-center">
                            <Send className="h-5 w-5 text-sky-400" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-foreground">{ch.name}</p>
                            <p className="text-[10px] text-muted-foreground font-mono">ID: {ch.chatId}</p>
                          </div>
                        </div>
                        <div className="flex gap-1">
                          <button onClick={() => { setEditChannel(ch); setShowChannelForm(true); }}
                            className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-foreground hover:bg-accent transition-all">
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={() => deleteChannel(ch.id).then(loadData)}
                            className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-rose-400 hover:bg-rose-500/10 transition-all">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {ch.description && <p className="text-xs text-muted-foreground mb-3">{ch.description}</p>}

                      <div className="flex flex-wrap gap-1.5 mb-3">
                        {ch.segments.map(s => (
                          <span key={s} className="rounded-full border border-sky-500/20 bg-sky-500/10 px-2 py-0.5 text-[9px] font-bold text-sky-400 uppercase">{SEG_LABELS[s]}</span>
                        ))}
                        {ch.callTypes.map(t => (
                          <span key={t} className="rounded-full border border-border/30 bg-accent/30 px-2 py-0.5 text-[9px] font-medium text-muted-foreground uppercase">{TYPE_LABELS[t]}</span>
                        ))}
                        {ch.isDefault && (
                          <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-[9px] font-bold text-amber-400 uppercase">Default</span>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><Users className="h-3 w-3" /> {ch.memberCount} members</span>
                        <div className="flex items-center gap-2">
                          <button onClick={async () => {
                            const url = `${window.location.origin}/api/telegram/webhook`;
                            const res = await fetch("/api/telegram/setup-webhook", {
                              method: "POST", headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ botToken: ch.botToken, webhookUrl: url }),
                            });
                            const data = await res.json();
                            if (data.success) showToast("Webhook enabled! New members will be auto-tracked.", true);
                            else showToast(data.error ?? "Failed to set webhook", false);
                          }}
                            className="flex items-center gap-1 text-emerald-400 hover:underline text-[10px]">
                            <Zap className="h-2.5 w-2.5" /> Enable auto-track
                          </button>
                          <button onClick={() => { setTab("members"); setMemberChannelId(ch.id); loadMembers(ch.id); }}
                            className="flex items-center gap-1 text-sky-400 hover:underline">View members <ExternalLink className="h-2.5 w-2.5" /></button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* TAB: MEMBERS                                                   */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {tab === "members" && (
            <div className="space-y-4">
              {/* Channel selector + actions */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <select value={memberChannelId} onChange={e => { setMemberChannelId(e.target.value); if (e.target.value) loadMembers(e.target.value); }}
                    className="appearance-none rounded-xl border border-border/50 bg-card pl-3 pr-8 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50 cursor-pointer">
                    <option value="">Select channel...</option>
                    {channels.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                </div>

                {memberChannelId && (
                  <>
                    <button onClick={() => loadMembers(memberChannelId)} disabled={memberLoading}
                      className="flex items-center gap-2 rounded-xl border border-border/50 px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-all disabled:opacity-40">
                      <RefreshCw className={cn("h-3.5 w-3.5", memberLoading && "animate-spin")} /> Refresh
                    </button>
                    <button onClick={() => { setEditMember(null); setShowMemberForm(true); }}
                      className="flex items-center gap-2 rounded-xl bg-primary/15 border border-primary/30 px-3 py-2 text-xs font-medium text-primary hover:bg-primary/25 transition-all">
                      <UserPlus className="h-3.5 w-3.5" /> Add Member
                    </button>
                    <button onClick={() => setShowBroadcast(true)}
                      className="flex items-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs font-medium text-sky-400 hover:bg-sky-500/20 transition-all">
                      <Radio className="h-3.5 w-3.5" /> Broadcast
                    </button>
                    <button onClick={async () => {
                      const expiredMembers = members.filter(m => m.subStatus === "expired" || (m.subStatus === "active" && daysUntil(m.endDate) <= 3));
                      for (const m of expiredMembers) await sendExpiryReminder(m);
                      if (expiredMembers.length === 0) showToast("No expiring/expired members", false);
                    }}
                      className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-400 hover:bg-amber-500/20 transition-all">
                      <Bell className="h-3.5 w-3.5" /> Remind Expired
                    </button>
                  </>
                )}
              </div>

              {/* Member stats */}
              {memberChannelId && members.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  {[
                    { label: "Total", value: String(memberStats.total), color: "text-foreground" },
                    { label: "Active", value: String(memberStats.active), color: "text-emerald-400" },
                    { label: "Expired", value: String(memberStats.expired), color: "text-red-400" },
                    { label: "Expiring Soon", value: String(memberStats.expiringSoon), color: "text-amber-400" },
                    { label: "Revenue", value: `₹${memberStats.totalRevenue.toLocaleString("en-IN")}`, color: "text-primary" },
                  ].map(s => (
                    <div key={s.label} className="rounded-2xl border border-border/50 bg-card p-3">
                      <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">{s.label}</p>
                      <p className={cn("text-lg font-extrabold font-mono", s.color)}>{s.value}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Members table */}
              {memberLoading ? (
                <div className="flex justify-center py-12">
                  <div className="h-6 w-6 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
                </div>
              ) : memberChannelId && members.length === 0 ? (
                <div className="flex flex-col items-center py-12">
                  <Users className="h-10 w-10 text-muted-foreground/20 mb-3" />
                  <p className="text-sm text-muted-foreground">No members added yet</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">Click &quot;Add Member&quot; to register subscribers</p>
                </div>
              ) : members.length > 0 ? (
                <div className="rounded-2xl border border-border/50 bg-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border/40">
                          {["Member", "Username", "Phone", "Plan", "Start", "End", "Days Left", "Status", "Amount", "Actions"].map(h => (
                            <th key={h} className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 whitespace-nowrap">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/20">
                        {members.map(m => {
                          const days = m.endDate ? daysUntil(m.endDate) : Infinity;
                          const sc = SUB_STATUS_CFG[m.subStatus];
                          const isTgOnly = m.id.startsWith("tg-"); // from Telegram API, not in Firestore
                          return (
                            <tr key={m.id} className={cn("hover:bg-accent/30 transition-colors",
                              m.subStatus === "expired" && "bg-red-500/[0.02]",
                              days <= 3 && days > 0 && "bg-amber-500/[0.02]",
                              isTgOnly && "bg-sky-500/[0.02]")}>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2">
                                  <div className={cn("h-8 w-8 rounded-lg flex items-center justify-center text-xs font-bold",
                                    isTgOnly ? "bg-sky-500/15 text-sky-400" : "bg-primary/15 text-primary")}>
                                    {m.displayName[0]?.toUpperCase() ?? "?"}
                                  </div>
                                  <div>
                                    <span className="text-sm font-medium text-foreground">{m.displayName}</span>
                                    {isTgOnly && (
                                      <span className="ml-2 rounded-full bg-sky-500/15 border border-sky-500/20 px-1.5 py-0.5 text-[8px] font-bold text-sky-400 uppercase">Telegram</span>
                                    )}
                                    {m.notes && m.notes.startsWith("Telegram ") && (
                                      <span className="ml-1 text-[9px] text-muted-foreground/50 capitalize">{m.notes}</span>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-xs text-muted-foreground font-mono">{m.username ? `@${m.username}` : "—"}</td>
                              <td className="px-4 py-3 text-xs text-muted-foreground font-mono">{m.phone || "—"}</td>
                              <td className="px-4 py-3">
                                <span className="rounded-full border border-border/30 bg-accent/30 px-2 py-0.5 text-[9px] font-bold text-muted-foreground uppercase">
                                  {PLAN_LABELS[m.plan]?.label ?? m.plan}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-xs text-muted-foreground font-mono">{m.startDate || "—"}</td>
                              <td className="px-4 py-3 text-xs text-muted-foreground font-mono">{m.endDate || "—"}</td>
                              <td className="px-4 py-3">
                                {!m.endDate || isTgOnly ? (
                                  <span className="text-xs text-muted-foreground/40">—</span>
                                ) : (
                                  <span className={cn("text-xs font-bold font-mono",
                                    days < 0 ? "text-red-400" : days <= 3 ? "text-amber-400" : days <= 7 ? "text-yellow-400" : "text-emerald-400")}>
                                    {m.plan === "lifetime" ? "∞" : days < 0 ? `${Math.abs(days)}d overdue` : `${days}d`}
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold", sc.cls)}>
                                  {sc.label}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-xs font-mono text-foreground">₹{m.amount.toLocaleString("en-IN")}</td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-0.5">
                                  <button onClick={() => { setEditMember(m); setShowMemberForm(true); }}
                                    className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-foreground hover:bg-accent transition-all" title="Edit">
                                    <Edit2 className="h-3.5 w-3.5" />
                                  </button>
                                  <button onClick={() => { setShowDM(m); setDmMsg(""); }}
                                    className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-sky-400 hover:bg-sky-500/10 transition-all" title="Send DM">
                                    <MessageSquare className="h-3.5 w-3.5" />
                                  </button>
                                  <button onClick={() => sendExpiryReminder(m)}
                                    className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-amber-400 hover:bg-amber-500/10 transition-all" title="Send reminder">
                                    <Bell className="h-3.5 w-3.5" />
                                  </button>
                                  <button onClick={() => handleDeleteMember(m.id)}
                                    className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-rose-400 hover:bg-rose-500/10 transition-all" title="Remove">
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : !memberChannelId ? (
                <div className="flex flex-col items-center py-16">
                  <Users className="h-10 w-10 text-muted-foreground/20 mb-3" />
                  <p className="text-sm text-muted-foreground">Select a channel to manage members</p>
                </div>
              ) : null}
            </div>
          )}

          {/* ── Member Form Modal ─────────────────────────────────────────── */}
          {showMemberForm && <MemberFormModal initial={editMember} onSave={handleSaveMember} onCancel={() => { setShowMemberForm(false); setEditMember(null); }} />}

          {/* ── Broadcast Modal ────────────────────────────────────────────── */}
          {showBroadcast && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowBroadcast(false)} />
              <div className="relative w-full max-w-lg bg-card border border-border/50 rounded-2xl shadow-2xl animate-slide-up">
                <div className="border-b border-border/40 px-6 py-4 flex items-center justify-between">
                  <h3 className="text-base font-bold flex items-center gap-2"><Radio className="h-4 w-4 text-sky-400" /> Broadcast to Channel</h3>
                  <button onClick={() => setShowBroadcast(false)} className="rounded-lg p-1.5 hover:bg-accent"><X className="h-4 w-4 text-muted-foreground" /></button>
                </div>
                <div className="p-6 space-y-4">
                  <p className="text-xs text-muted-foreground">This message will be posted to the channel for all members to see.</p>
                  <textarea value={broadcastMsg} onChange={e => setBroadcastMsg(e.target.value)} rows={6}
                    placeholder="Type your message here... HTML formatting supported (<b>bold</b>, <i>italic</i>)"
                    className="w-full rounded-xl border border-border/50 bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/25 resize-y" />
                </div>
                <div className="border-t border-border/40 px-6 py-4 flex justify-end gap-3">
                  <button onClick={() => setShowBroadcast(false)} className="rounded-xl border border-border/50 px-5 py-2.5 text-sm text-muted-foreground">Cancel</button>
                  <button onClick={sendBroadcast} disabled={broadcasting || !broadcastMsg.trim()}
                    className="flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                    style={{ background: "linear-gradient(135deg, hsl(200,80%,50%), hsl(200,80%,40%))" }}>
                    {broadcasting ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send Broadcast
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── DM Modal ───────────────────────────────────────────────────── */}
          {showDM && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowDM(null)} />
              <div className="relative w-full max-w-lg bg-card border border-border/50 rounded-2xl shadow-2xl animate-slide-up">
                <div className="border-b border-border/40 px-6 py-4 flex items-center justify-between">
                  <h3 className="text-base font-bold flex items-center gap-2"><MessageSquare className="h-4 w-4 text-sky-400" /> Message to {showDM.displayName}</h3>
                  <button onClick={() => setShowDM(null)} className="rounded-lg p-1.5 hover:bg-accent"><X className="h-4 w-4 text-muted-foreground" /></button>
                </div>
                <div className="p-6 space-y-4">
                  <p className="text-xs text-muted-foreground">Direct message to <b>@{showDM.username || showDM.telegramId}</b>. The member must have started a conversation with the bot first.</p>
                  <textarea value={dmMsg} onChange={e => setDmMsg(e.target.value)} rows={5}
                    placeholder="Type your message..."
                    className="w-full rounded-xl border border-border/50 bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/25 resize-y" />
                </div>
                <div className="border-t border-border/40 px-6 py-4 flex justify-end gap-3">
                  <button onClick={() => setShowDM(null)} className="rounded-xl border border-border/50 px-5 py-2.5 text-sm text-muted-foreground">Cancel</button>
                  <button onClick={sendDirectMessage} disabled={sendingDM || !dmMsg.trim()}
                    className="flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                    style={{ background: "linear-gradient(135deg, hsl(200,80%,50%), hsl(200,80%,40%))" }}>
                    {sendingDM ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* MODAL: NEW CALL FORM                                               */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {showCallForm && <CallFormModal channels={channels} onSave={handlePostCall} onCancel={() => setShowCallForm(false)} />}

      {/* MODAL: CHANNEL FORM */}
      {showChannelForm && <ChannelFormModal initial={editChannel} onSave={handleSaveChannel} onCancel={() => { setShowChannelForm(false); setEditChannel(null); }} />}

      {/* MODAL: UPDATE CALL */}
      {showUpdateForm && <UpdateCallModal call={showUpdateForm} onSave={(u) => handleUpdateCall(showUpdateForm.id, u)} onCancel={() => setShowUpdateForm(null)} />}
    </div>
  );
}

// ── Call Form Types & Modal ──────────────────────────────────────────────────

interface CallFormData {
  channelId: string; segment: CallSegment; callType: CallType;
  instrument: string; direction: "BUY" | "SELL";
  entryPrice: number; entryRangeHigh: number | null;
  targets: number[]; stopLoss: number; trailingSL: boolean;
  rationale: string; riskReward: string; validity: string; notes: string;
}

function CallFormModal({ channels, onSave, onCancel }: {
  channels: TelegramChannel[]; onSave: (d: CallFormData) => void; onCancel: () => void;
}) {
  const [form, setForm] = useState<CallFormData>({
    channelId: channels[0]?.id ?? "", segment: "options", callType: "intraday",
    instrument: "", direction: "BUY", entryPrice: 0, entryRangeHigh: null,
    targets: [0, 0, 0], stopLoss: 0, trailingSL: false,
    rationale: "", riskReward: "", validity: "Today", notes: "",
  });
  const [posting, setPosting] = useState(false);

  function set<K extends keyof CallFormData>(k: K, v: CallFormData[K]) { setForm(f => ({ ...f, [k]: v })); }
  function setTarget(i: number, v: number) { setForm(f => ({ ...f, targets: f.targets.map((t, j) => j === i ? v : t) })); }

  async function submit() { setPosting(true); await onSave(form); setPosting(false); }

  const inputCls = "w-full rounded-xl border border-border/50 bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/25 transition-all";
  const labelCls = "text-[11px] font-bold uppercase tracking-wider text-muted-foreground";

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-8 pb-8 overflow-y-auto">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative w-full max-w-2xl bg-card border border-border/50 rounded-2xl shadow-2xl mx-4 animate-slide-up">
        <div className="sticky top-0 z-10 bg-card/95 backdrop-blur-sm border-b border-border/40 rounded-t-2xl px-6 py-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-foreground flex items-center gap-2"><Send className="h-4 w-4 text-sky-400" /> New Trade Call</h3>
          <button onClick={onCancel} className="rounded-lg p-1.5 hover:bg-accent transition-colors"><X className="h-4 w-4 text-muted-foreground" /></button>
        </div>

        <div className="p-6 space-y-5">
          {/* Channel + Segment + Type */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Channel</label>
              <select value={form.channelId} onChange={e => set("channelId", e.target.value)} className={inputCls}>
                {channels.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Segment</label>
              <select value={form.segment} onChange={e => set("segment", e.target.value as CallSegment)} className={inputCls}>
                <option value="options">Options</option>
                <option value="futures">Futures</option>
                <option value="equity">Equity</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Call Type</label>
              <select value={form.callType} onChange={e => set("callType", e.target.value as CallType)} className={inputCls}>
                <option value="intraday">Intraday</option>
                <option value="btst">BTST</option>
                <option value="swing">Swing Trade</option>
                <option value="positional">Positional</option>
                <option value="investment">Investment</option>
              </select>
            </div>
          </div>

          {/* Instrument + Direction */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Instrument</label>
              <input value={form.instrument} onChange={e => set("instrument", e.target.value)} placeholder="NIFTY 22500 CE / RELIANCE / NIFTY FUT" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Direction</label>
              <div className="flex rounded-xl border border-border/50 overflow-hidden">
                {(["BUY", "SELL"] as const).map(d => (
                  <button key={d} type="button" onClick={() => set("direction", d)}
                    className={cn("flex-1 py-2.5 text-sm font-bold transition-all",
                      form.direction === d
                        ? d === "BUY" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"
                        : "text-muted-foreground hover:bg-accent/50")}>{d}</button>
                ))}
              </div>
            </div>
          </div>

          {/* Entry + Entry Range + SL */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Entry Price</label>
              <input type="number" step="0.05" value={form.entryPrice || ""} onChange={e => set("entryPrice", Number(e.target.value))} placeholder="185.50" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Entry Range High (optional)</label>
              <input type="number" step="0.05" value={form.entryRangeHigh ?? ""} onChange={e => set("entryRangeHigh", e.target.value ? Number(e.target.value) : null)} placeholder="190.00" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Stop Loss</label>
              <input type="number" step="0.05" value={form.stopLoss || ""} onChange={e => set("stopLoss", Number(e.target.value))} placeholder="170.00" className={inputCls} />
            </div>
          </div>

          {/* Targets */}
          <div className="space-y-1.5">
            <label className={labelCls}>Targets</label>
            <div className="grid grid-cols-3 gap-3">
              {form.targets.map((t, i) => (
                <div key={i} className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-bold">T{i + 1}</span>
                  <input type="number" step="0.05" value={t || ""} onChange={e => setTarget(i, Number(e.target.value))}
                    placeholder={`Target ${i + 1}`} className={cn(inputCls, "pl-10")} />
                </div>
              ))}
            </div>
            <button type="button" onClick={() => setForm(f => ({ ...f, targets: [...f.targets, 0] }))} className="text-[11px] text-primary hover:underline mt-1">+ Add target</button>
          </div>

          {/* Validity + R:R + Trailing SL */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Validity</label>
              <select value={form.validity} onChange={e => set("validity", e.target.value)} className={inputCls}>
                <option value="Today">Today (Intraday)</option>
                <option value="1-2 days">1-2 Days (BTST)</option>
                <option value="1-2 weeks">1-2 Weeks (Swing)</option>
                <option value="1-3 months">1-3 Months (Positional)</option>
                <option value="Long term">Long Term (Investment)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Risk : Reward</label>
              <input value={form.riskReward} onChange={e => set("riskReward", e.target.value)} placeholder="1:2" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Trailing SL</label>
              <button type="button" onClick={() => set("trailingSL", !form.trailingSL)}
                className={cn("w-full rounded-xl border py-2.5 text-sm font-medium transition-all",
                  form.trailingSL ? "border-primary/30 bg-primary/10 text-primary" : "border-border/50 text-muted-foreground hover:bg-accent")}>
                {form.trailingSL ? "Yes — Trailing SL" : "No — Fixed SL"}
              </button>
            </div>
          </div>

          {/* Rationale + Notes */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Rationale</label>
              <textarea value={form.rationale} onChange={e => set("rationale", e.target.value)} placeholder="Why this trade?" className={cn(inputCls, "min-h-[80px] resize-y")} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Notes</label>
              <textarea value={form.notes} onChange={e => set("notes", e.target.value)} placeholder="Additional info..." className={cn(inputCls, "min-h-[80px] resize-y")} />
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 bg-card/95 backdrop-blur-sm border-t border-border/40 rounded-b-2xl px-6 py-4 flex items-center justify-end gap-3">
          <button onClick={onCancel} className="rounded-xl border border-border/50 px-5 py-2.5 text-sm font-medium text-muted-foreground">Cancel</button>
          <button onClick={submit} disabled={posting || !form.instrument || !form.entryPrice}
            className="flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            style={{ background: "linear-gradient(135deg, hsl(200,80%,50%), hsl(200,80%,40%))" }}>
            {posting ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Post to Telegram
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Channel Form Modal ───────────────────────────────────────────────────────

interface ChannelFormData {
  name: string; chatId: string; botToken: string;
  segments: CallSegment[]; callTypes: CallType[];
  isDefault: boolean; enabled: boolean; description: string;
}

// ── Member Form Modal ─────────────────────────────────────────────────────────

interface MemberFormData {
  displayName: string; username: string; phone: string; telegramId: string;
  plan: MemberSubPlan; amount: number; startDate: string; autoRemind: boolean; notes: string;
}

function MemberFormModal({ initial, onSave, onCancel }: {
  initial: ChannelMember | null; onSave: (d: MemberFormData) => void; onCancel: () => void;
}) {
  const [form, setForm] = useState<MemberFormData>({
    displayName: initial?.displayName ?? "", username: initial?.username ?? "", phone: initial?.phone ?? "",
    telegramId: initial?.telegramId ?? "", plan: initial?.plan ?? "monthly",
    amount: initial?.amount ?? 0, startDate: initial?.startDate ?? new Date().toISOString().slice(0, 10),
    autoRemind: initial?.autoRemind ?? true, notes: initial?.notes ?? "",
  });

  function set<K extends keyof MemberFormData>(k: K, v: MemberFormData[K]) { setForm(f => ({ ...f, [k]: v })); }

  const endDate = calcEndDate(form.startDate, form.plan);
  const inputCls = "w-full rounded-xl border border-border/50 bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/25 transition-all";
  const labelCls = "text-[11px] font-bold uppercase tracking-wider text-muted-foreground";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative w-full max-w-lg bg-card border border-border/50 rounded-2xl shadow-2xl animate-slide-up">
        <div className="border-b border-border/40 px-6 py-4 flex items-center justify-between">
          <h3 className="text-base font-bold flex items-center gap-2"><UserPlus className="h-4 w-4 text-primary" /> {initial ? "Edit Member" : "Add Member"}</h3>
          <button onClick={onCancel} className="rounded-lg p-1.5 hover:bg-accent"><X className="h-4 w-4 text-muted-foreground" /></button>
        </div>
        <div className="p-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5"><label className={labelCls}>Name</label><input value={form.displayName} onChange={e => set("displayName", e.target.value)} placeholder="John Doe" className={inputCls} /></div>
            <div className="space-y-1.5"><label className={labelCls}>Telegram Username</label><input value={form.username} onChange={e => set("username", e.target.value)} placeholder="@username" className={inputCls} /></div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5"><label className={labelCls}>Telegram ID</label><input value={form.telegramId} onChange={e => set("telegramId", e.target.value)} placeholder="123456789" className={cn(inputCls, "font-mono")} /></div>
            <div className="space-y-1.5"><label className={labelCls}>Phone</label><input value={form.phone} onChange={e => set("phone", e.target.value)} placeholder="+919876543210" className={inputCls} /></div>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Plan</label>
              <select value={form.plan} onChange={e => set("plan", e.target.value as MemberSubPlan)} className={inputCls}>
                <option value="monthly">Monthly</option>
                <option value="3months">3 Months</option>
                <option value="6months">6 Months</option>
                <option value="yearly">Yearly</option>
                <option value="lifetime">Lifetime</option>
                <option value="free_trial">Free Trial</option>
              </select>
            </div>
            <div className="space-y-1.5"><label className={labelCls}>Amount (₹)</label><input type="number" value={form.amount || ""} onChange={e => set("amount", Number(e.target.value))} placeholder="2999" className={inputCls} /></div>
            <div className="space-y-1.5"><label className={labelCls}>Start Date</label><input type="date" value={form.startDate} onChange={e => set("startDate", e.target.value)} className={inputCls} /></div>
          </div>
          <div className="rounded-xl border border-border/30 bg-accent/30 px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-foreground">Subscription End Date</p>
              <p className="text-sm font-bold text-primary font-mono">{endDate === "2099-12-31" ? "Lifetime (No Expiry)" : endDate}</p>
            </div>
            <CalendarDays className="h-5 w-5 text-muted-foreground/40" />
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.autoRemind} onChange={e => set("autoRemind", e.target.checked)} className="rounded" />
              <span className="text-xs text-muted-foreground">Auto-send expiry reminders via Telegram</span>
            </label>
          </div>
          <div className="space-y-1.5"><label className={labelCls}>Notes</label><textarea value={form.notes} onChange={e => set("notes", e.target.value)} placeholder="Payment reference, remarks..." className={cn(inputCls, "min-h-[60px] resize-y")} /></div>
        </div>
        <div className="border-t border-border/40 px-6 py-4 flex justify-end gap-3">
          <button onClick={onCancel} className="rounded-xl border border-border/50 px-5 py-2.5 text-sm text-muted-foreground">Cancel</button>
          <button onClick={() => onSave(form)} disabled={!form.displayName}
            className="rounded-xl px-6 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>{initial ? "Update" : "Add Member"}</button>
        </div>
      </div>
    </div>
  );
}

// ── Channel Form Modal ───────────────────────────────────────────────────────

function ChannelFormModal({ initial, onSave, onCancel }: {
  initial: TelegramChannel | null; onSave: (d: ChannelFormData) => void; onCancel: () => void;
}) {
  const [form, setForm] = useState<ChannelFormData>(initial ? {
    name: initial.name, chatId: initial.chatId, botToken: initial.botToken,
    segments: initial.segments, callTypes: initial.callTypes,
    isDefault: initial.isDefault, enabled: initial.enabled, description: initial.description,
  } : {
    name: "", chatId: "", botToken: "", segments: ["options", "futures", "equity"],
    callTypes: ["intraday", "btst", "swing", "positional", "investment"],
    isDefault: false, enabled: true, description: "",
  });

  function set<K extends keyof ChannelFormData>(k: K, v: ChannelFormData[K]) { setForm(f => ({ ...f, [k]: v })); }
  function toggleArr<T extends string>(arr: T[], val: T) {
    return arr.includes(val) ? arr.filter(v => v !== val) : [...arr, val];
  }

  const inputCls = "w-full rounded-xl border border-border/50 bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/25 transition-all";
  const labelCls = "text-[11px] font-bold uppercase tracking-wider text-muted-foreground";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative w-full max-w-lg bg-card border border-border/50 rounded-2xl shadow-2xl animate-slide-up">
        <div className="border-b border-border/40 px-6 py-4 flex items-center justify-between">
          <h3 className="text-base font-bold">{initial ? "Edit Channel" : "Add Channel"}</h3>
          <button onClick={onCancel} className="rounded-lg p-1.5 hover:bg-accent"><X className="h-4 w-4 text-muted-foreground" /></button>
        </div>
        <div className="p-6 space-y-4">
          <div className="space-y-1.5"><label className={labelCls}>Channel Name</label><input value={form.name} onChange={e => set("name", e.target.value)} placeholder="Intraday Options" className={inputCls} /></div>
          <div className="space-y-1.5"><label className={labelCls}>Telegram Chat ID</label><input value={form.chatId} onChange={e => set("chatId", e.target.value)} placeholder="-1001234567890" className={cn(inputCls, "font-mono")} /></div>
          <div className="space-y-1.5"><label className={labelCls}>Bot Token</label><input type="password" value={form.botToken} onChange={e => set("botToken", e.target.value)} placeholder="1234567890:ABC..." className={cn(inputCls, "font-mono")} /></div>
          <div className="space-y-1.5"><label className={labelCls}>Description</label><input value={form.description} onChange={e => set("description", e.target.value)} placeholder="Optional description" className={inputCls} /></div>

          <div className="space-y-1.5">
            <label className={labelCls}>Segments</label>
            <div className="flex gap-2">
              {(Object.entries(SEG_LABELS) as [CallSegment, string][]).map(([k, l]) => (
                <button key={k} type="button" onClick={() => set("segments", toggleArr(form.segments, k))}
                  className={cn("rounded-lg px-3 py-1.5 text-xs font-medium border transition-all",
                    form.segments.includes(k) ? "bg-sky-500/15 text-sky-400 border-sky-500/30" : "border-border/40 text-muted-foreground")}>{l}</button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className={labelCls}>Call Types</label>
            <div className="flex flex-wrap gap-2">
              {(Object.entries(TYPE_LABELS) as [CallType, string][]).map(([k, l]) => (
                <button key={k} type="button" onClick={() => set("callTypes", toggleArr(form.callTypes, k))}
                  className={cn("rounded-lg px-3 py-1.5 text-xs font-medium border transition-all",
                    form.callTypes.includes(k) ? "bg-primary/15 text-primary border-primary/30" : "border-border/40 text-muted-foreground")}>{l}</button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.isDefault} onChange={e => set("isDefault", e.target.checked)} className="rounded" />
              <span className="text-xs text-muted-foreground">Default channel</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.enabled} onChange={e => set("enabled", e.target.checked)} className="rounded" />
              <span className="text-xs text-muted-foreground">Enabled</span>
            </label>
          </div>
        </div>
        <div className="border-t border-border/40 px-6 py-4 flex justify-end gap-3">
          <button onClick={onCancel} className="rounded-xl border border-border/50 px-5 py-2.5 text-sm text-muted-foreground">Cancel</button>
          <button onClick={() => onSave(form)} disabled={!form.name || !form.chatId || !form.botToken}
            className="rounded-xl px-6 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>Save</button>
        </div>
      </div>
    </div>
  );
}

// ── Update Call Modal ────────────────────────────────────────────────────────

function UpdateCallModal({ call, onSave, onCancel }: {
  call: TradeCall;
  onSave: (u: { status: CallStatus; exitPrice: number | null; targetsHit: number[]; exitReason: string; pnlPercent: number | null }) => void;
  onCancel: () => void;
}) {
  const [status, setStatus]         = useState<CallStatus>("target_hit");
  const [exitPrice, setExitPrice]   = useState<number>(0);
  const [targetsHit, setTargetsHit] = useState<number[]>([]);
  const [exitReason, setExitReason] = useState("");

  const pnlPercent = exitPrice > 0 && call.entryPrice > 0
    ? call.direction === "BUY"
      ? ((exitPrice - call.entryPrice) / call.entryPrice) * 100
      : ((call.entryPrice - exitPrice) / call.entryPrice) * 100
    : null;

  const inputCls = "w-full rounded-xl border border-border/50 bg-background px-4 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary/50 transition-all";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative w-full max-w-md bg-card border border-border/50 rounded-2xl shadow-2xl animate-slide-up">
        <div className="border-b border-border/40 px-6 py-4 flex items-center justify-between">
          <h3 className="text-base font-bold">Update: {call.instrument}</h3>
          <button onClick={onCancel} className="rounded-lg p-1.5 hover:bg-accent"><X className="h-4 w-4 text-muted-foreground" /></button>
        </div>
        <div className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Status</label>
            <div className="grid grid-cols-3 gap-2">
              {(["target_hit", "sl_hit", "partial", "closed", "cancelled"] as CallStatus[]).map(s => (
                <button key={s} onClick={() => setStatus(s)}
                  className={cn("rounded-lg py-2 text-xs font-medium border transition-all",
                    status === s ? STATUS_CFG[s].cls : "border-border/40 text-muted-foreground")}>{STATUS_CFG[s].label}</button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Exit Price</label>
            <input type="number" step="0.05" value={exitPrice || ""} onChange={e => setExitPrice(Number(e.target.value))} placeholder="Exit price" className={inputCls} />
            {pnlPercent !== null && (
              <p className={cn("text-sm font-bold font-mono", pnlPercent >= 0 ? "text-emerald-400" : "text-red-400")}>
                P&L: {pnlPercent > 0 ? "+" : ""}{pnlPercent.toFixed(1)}%
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Targets Hit</label>
            <div className="flex gap-2">
              {call.targets.map((_, i) => (
                <button key={i} onClick={() => setTargetsHit(prev => prev.includes(i + 1) ? prev.filter(t => t !== i + 1) : [...prev, i + 1])}
                  className={cn("rounded-lg px-3 py-1.5 text-xs font-bold border transition-all",
                    targetsHit.includes(i + 1) ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" : "border-border/40 text-muted-foreground")}>T{i + 1}</button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Exit Reason</label>
            <textarea value={exitReason} onChange={e => setExitReason(e.target.value)} placeholder="Why closing?" className={cn(inputCls, "min-h-[60px] resize-y")} />
          </div>
        </div>
        <div className="border-t border-border/40 px-6 py-4 flex justify-end gap-3">
          <button onClick={onCancel} className="rounded-xl border border-border/50 px-5 py-2.5 text-sm text-muted-foreground">Cancel</button>
          <button onClick={() => onSave({ status, exitPrice: exitPrice || null, targetsHit, exitReason, pnlPercent })}
            className="rounded-xl px-6 py-2.5 text-sm font-bold text-white"
            style={{ background: "linear-gradient(135deg, hsl(200,80%,50%), hsl(200,80%,40%))" }}>
            <Send className="h-4 w-4 inline mr-1.5" />Update & Post
          </button>
        </div>
      </div>
    </div>
  );
}
