"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/lib/auth-context";
import { getOrCreateReferralCode, getReferrals, getReferralRewards } from "@/lib/firestore";
import type { ReferralCode, Referral, ReferralReward } from "@/lib/types";
import { REFERRAL_CONFIG } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  Gift, Copy, CheckCircle2, Users, TrendingUp, IndianRupee,
  Share2, Link2, Send, Star, Clock, Award, Zap,
  Calendar, ExternalLink, RefreshCw, AlertCircle,
} from "lucide-react";

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(ts: { toMillis: () => number } | null | undefined) {
  if (!ts) return "—";
  return new Date(ts.toMillis()).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function copyText(text: string) {
  navigator.clipboard.writeText(text);
}

// ── Main Page ────────────────────────────────────────────────────────────────

export default function ReferralsPage() {
  const { user }                         = useAuth();
  const [code, setCode]                  = useState<ReferralCode | null>(null);
  const [referrals, setReferrals]        = useState<Referral[]>([]);
  const [rewards, setRewards]            = useState<ReferralReward[]>([]);
  const [loading, setLoading]            = useState(true);
  const [copied, setCopied]              = useState<string | null>(null);
  const [toast, setToast]                = useState<{ msg: string; ok: boolean } | null>(null);

  function showToast(msg: string, ok: boolean) { setToast({ msg, ok }); setTimeout(() => setToast(null), 3000); }

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [c, r, rw] = await Promise.allSettled([
        getOrCreateReferralCode(user.uid, user.displayName ?? user.email ?? "User"),
        getReferrals(user.uid),
        getReferralRewards(user.uid),
      ]);
      if (c.status === "fulfilled") setCode(c.value);
      if (r.status === "fulfilled") setReferrals(r.value);
      if (rw.status === "fulfilled") setRewards(rw.value);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => { loadData(); }, [loadData]);

  function handleCopy(text: string, label: string) {
    copyText(text);
    setCopied(label);
    showToast(`${label} copied!`, true);
    setTimeout(() => setCopied(null), 2000);
  }

  const referralLink = code ? `${typeof window !== "undefined" ? window.location.origin : ""}/signup?ref=${code.code}` : "";

  // Stats
  const stats = useMemo(() => {
    const converted = referrals.filter(r => r.status === "converted").length;
    const pending   = referrals.filter(r => r.status === "signed_up").length;
    const totalEarned = rewards.filter(r => r.status === "credited").reduce((s, r) => s + r.amount, 0);
    const pendingRewards = rewards.filter(r => r.status === "pending").reduce((s, r) => s + r.amount, 0);
    return { total: referrals.length, converted, pending, totalEarned, pendingRewards };
  }, [referrals, rewards]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-5xl">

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
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-amber-500/20 flex items-center justify-center">
              <Gift className="h-5 w-5 text-amber-400" />
            </div>
            Referral Program
          </h1>
          <p className="text-sm text-muted-foreground mt-1 ml-[52px]">
            Invite traders, earn rewards for every paid signup
          </p>
        </div>
        <button onClick={loadData}
          className="flex items-center gap-2 rounded-xl border border-border/50 bg-card px-4 py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-all">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {/* ── Share Card (Hero) ─────────────────────────────────────────────── */}
      <div className="relative rounded-3xl border-2 border-amber-500/25 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-amber-500/[0.08] via-orange-500/[0.04] to-transparent" />
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-amber-400 opacity-[0.03]" />

        <div className="relative px-7 py-6 space-y-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-amber-400/70 mb-2">Your Referral Code</p>
              <div className="flex items-center gap-3">
                <span className="font-mono text-2xl font-extrabold text-foreground tracking-wider">
                  {code?.code ?? "—"}
                </span>
                <button onClick={() => code && handleCopy(code.code, "Code")}
                  className={cn("rounded-xl px-3 py-1.5 text-xs font-semibold border transition-all",
                    copied === "Code" ? "bg-primary/15 text-primary border-primary/30" : "border-border/50 text-muted-foreground hover:text-foreground hover:bg-accent")}>
                  {copied === "Code" ? <CheckCircle2 className="h-3.5 w-3.5 inline mr-1" /> : <Copy className="h-3.5 w-3.5 inline mr-1" />}
                  {copied === "Code" ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-emerald-500/15 border border-emerald-500/20 px-3 py-1 text-[10px] font-bold text-emerald-400 uppercase">Active</span>
            </div>
          </div>

          {/* Referral link */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1.5">Your Referral Link</p>
            <div className="flex items-center gap-2">
              <div className="flex-1 rounded-xl border border-border/50 bg-background/50 px-4 py-2.5 font-mono text-xs text-muted-foreground truncate">
                {referralLink || "Loading..."}
              </div>
              <button onClick={() => handleCopy(referralLink, "Link")}
                className={cn("rounded-xl px-4 py-2.5 text-xs font-bold transition-all shrink-0",
                  copied === "Link" ? "bg-primary/15 text-primary border border-primary/30" : "bg-primary text-white shadow-md shadow-primary/25 hover:shadow-lg hover:-translate-y-0.5")}>
                {copied === "Link" ? "Copied!" : "Copy Link"}
              </button>
            </div>
          </div>

          {/* Share buttons */}
          <div className="flex items-center gap-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Share via:</p>
            {[
              { label: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(`Join ThiranAlgo — Professional Algo Trading Platform!\n\nSign up using my referral link and get started:\n${referralLink}`)}`, color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/25" },
              { label: "Telegram", href: `https://t.me/share/url?url=${encodeURIComponent(referralLink)}&text=${encodeURIComponent("Join ThiranAlgo — Professional Algo Trading!")}`, color: "bg-sky-500/15 text-sky-400 border-sky-500/20 hover:bg-sky-500/25" },
              { label: "Twitter", href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(`I'm using ThiranAlgo for algo trading. Join with my referral:\n${referralLink}`)}`, color: "bg-blue-500/15 text-blue-400 border-blue-500/20 hover:bg-blue-500/25" },
            ].map(s => (
              <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer"
                className={cn("rounded-xl border px-4 py-2 text-xs font-semibold transition-all flex items-center gap-1.5", s.color)}>
                <Share2 className="h-3 w-3" /> {s.label}
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* ── Reward Info ───────────────────────────────────────────────────── */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.06] to-transparent p-5 text-center">
          <div className="mx-auto h-11 w-11 rounded-2xl bg-primary/15 flex items-center justify-center mb-3">
            <IndianRupee className="h-5 w-5 text-primary" />
          </div>
          <p className="text-2xl font-extrabold text-primary font-mono">₹{REFERRAL_CONFIG.signupReward}</p>
          <p className="text-xs text-muted-foreground mt-1">Credit per paid signup</p>
        </div>
        <div className="rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/[0.06] to-transparent p-5 text-center">
          <div className="mx-auto h-11 w-11 rounded-2xl bg-amber-500/15 flex items-center justify-center mb-3">
            <Zap className="h-5 w-5 text-amber-400" />
          </div>
          <p className="text-2xl font-extrabold text-amber-400 font-mono">{REFERRAL_CONFIG.commissionPct}%</p>
          <p className="text-xs text-muted-foreground mt-1">Commission on first payment</p>
        </div>
        <div className="rounded-2xl border border-violet-500/20 bg-gradient-to-br from-violet-500/[0.06] to-transparent p-5 text-center">
          <div className="mx-auto h-11 w-11 rounded-2xl bg-violet-500/15 flex items-center justify-center mb-3">
            <Calendar className="h-5 w-5 text-violet-400" />
          </div>
          <p className="text-2xl font-extrabold text-violet-400 font-mono">{REFERRAL_CONFIG.freeDaysPerRef} days</p>
          <p className="text-xs text-muted-foreground mt-1">Free extension per referral</p>
        </div>
      </div>

      {/* ── Stats ─────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: "Total Referred",   value: String(stats.total),      color: "text-foreground",  icon: Users },
          { label: "Converted (Paid)", value: String(stats.converted),  color: "text-emerald-400", icon: CheckCircle2 },
          { label: "Pending Signup",   value: String(stats.pending),    color: "text-amber-400",   icon: Clock },
          { label: "Total Earned",     value: `₹${stats.totalEarned.toLocaleString("en-IN")}`, color: "text-primary", icon: IndianRupee },
          { label: "Pending Payout",   value: `₹${stats.pendingRewards.toLocaleString("en-IN")}`, color: "text-amber-400", icon: Award },
        ].map(s => (
          <div key={s.label} className="rounded-2xl border border-border/50 bg-card p-3.5 group hover:border-border/80 hover:-translate-y-0.5 transition-all">
            <div className="flex items-center gap-1.5 mb-1.5">
              <s.icon className="h-3.5 w-3.5 text-muted-foreground/40" />
              <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">{s.label}</span>
            </div>
            <p className={cn("text-xl font-extrabold font-mono", s.color)}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* ── Referral History ──────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-border/50 bg-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border/30 flex items-center justify-between">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" /> Referred Users
          </h3>
          <span className="text-xs text-muted-foreground">{referrals.length} total</span>
        </div>

        {referrals.length === 0 ? (
          <div className="py-14 text-center">
            <Gift className="mx-auto h-10 w-10 text-muted-foreground/20 mb-3" />
            <p className="text-sm text-muted-foreground">No referrals yet</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Share your link to start earning rewards</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/30">
                  {["User", "Status", "Plan", "Signed Up", "Converted"].map(h => (
                    <th key={h} className="px-5 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20">
                {referrals.map(r => (
                  <tr key={r.id} className="hover:bg-accent/30 transition-colors">
                    <td className="px-5 py-3.5">
                      <span className="text-sm text-foreground">{r.referredEmail}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={cn("rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase",
                        r.status === "converted" ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/20" :
                        r.status === "signed_up" ? "bg-amber-500/15 text-amber-400 border-amber-500/20" :
                        "bg-red-500/15 text-red-400 border-red-500/20")}>
                        {r.status === "converted" ? "Paid" : r.status === "signed_up" ? "Signed Up" : "Churned"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-muted-foreground capitalize">{r.plan ?? "—"}</td>
                    <td className="px-5 py-3.5 text-xs text-muted-foreground">{fmtDate(r.signedUpAt)}</td>
                    <td className="px-5 py-3.5 text-xs text-muted-foreground">{fmtDate(r.convertedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Reward History ─────────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-border/50 bg-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border/30 flex items-center justify-between">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Star className="h-4 w-4 text-amber-400" /> Rewards Earned
          </h3>
          <span className="text-xs text-muted-foreground">{rewards.length} rewards</span>
        </div>

        {rewards.length === 0 ? (
          <div className="py-14 text-center">
            <Star className="mx-auto h-10 w-10 text-muted-foreground/20 mb-3" />
            <p className="text-sm text-muted-foreground">No rewards yet</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Rewards appear here when your referrals subscribe</p>
          </div>
        ) : (
          <div className="divide-y divide-border/20">
            {rewards.map(r => (
              <div key={r.id} className="flex items-center justify-between px-5 py-3.5 hover:bg-accent/30 transition-colors">
                <div className="flex items-center gap-3">
                  <div className={cn("h-9 w-9 rounded-xl flex items-center justify-center",
                    r.type === "commission" ? "bg-primary/15" : r.type === "credit" ? "bg-amber-500/15" : "bg-violet-500/15")}>
                    {r.type === "commission" ? <IndianRupee className="h-4 w-4 text-primary" /> :
                     r.type === "credit" ? <Gift className="h-4 w-4 text-amber-400" /> :
                     <Calendar className="h-4 w-4 text-violet-400" />}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">{r.description}</p>
                    <p className="text-[10px] text-muted-foreground">{fmtDate(r.createdAt)}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={cn("font-mono font-bold",
                    r.type === "free_days" ? "text-violet-400" : "text-emerald-400")}>
                    {r.type === "free_days" ? `+${r.amount} days` : `+₹${r.amount.toLocaleString("en-IN")}`}
                  </p>
                  <span className={cn("text-[9px] font-bold uppercase",
                    r.status === "credited" ? "text-emerald-400" : r.status === "pending" ? "text-amber-400" : "text-muted-foreground")}>
                    {r.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── How It Works ──────────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-border/50 bg-card p-6">
        <h3 className="text-sm font-bold text-foreground mb-5 flex items-center gap-2">
          <Zap className="h-4 w-4 text-primary" /> How It Works
        </h3>
        <div className="grid sm:grid-cols-4 gap-4">
          {[
            { step: "1", title: "Share Your Link", desc: "Copy your unique referral link or code and share it with fellow traders", icon: Share2, color: "text-sky-400 bg-sky-500/15" },
            { step: "2", title: "They Sign Up", desc: "When someone signs up using your link, they're tracked as your referral", icon: Users, color: "text-amber-400 bg-amber-500/15" },
            { step: "3", title: "They Subscribe", desc: "Once they choose a paid plan, your referral converts to 'Paid'", icon: CheckCircle2, color: "text-emerald-400 bg-emerald-500/15" },
            { step: "4", title: "You Earn", desc: `Get ₹${REFERRAL_CONFIG.signupReward} credit + ${REFERRAL_CONFIG.commissionPct}% commission on their first payment`, icon: Gift, color: "text-primary bg-primary/15" },
          ].map(s => (
            <div key={s.step} className="relative">
              <div className={cn("h-10 w-10 rounded-2xl flex items-center justify-center mb-3", s.color.split(" ")[1])}>
                <s.icon className={cn("h-5 w-5", s.color.split(" ")[0])} />
              </div>
              <span className="absolute top-0 left-8 text-[9px] font-extrabold text-muted-foreground/30">STEP {s.step}</span>
              <p className="text-sm font-bold text-foreground mb-1">{s.title}</p>
              <p className="text-xs text-muted-foreground leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
