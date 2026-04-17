"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/lib/auth-context";
import { getJournalEntries, addJournalEntry, updateJournalEntry, deleteJournalEntry } from "@/lib/firestore";
import type { JournalEntry, JournalOutcome, JournalSentiment } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  BookOpen, Plus, Search, RefreshCw, CheckCircle2, AlertCircle,
  TrendingUp, TrendingDown, Minus, Edit2, Trash2, X, Star,
  Calendar, Tag, Target, BarChart3, Award, ChevronDown,
  Filter, ArrowUpDown, Eye, MessageSquare,
} from "lucide-react";

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtINR(n: number | null) {
  if (n === null || n === undefined) return "—";
  const prefix = n >= 0 ? "+" : "";
  return `${prefix}₹${Math.abs(n).toLocaleString("en-IN")}`;
}

function outcomeConfig(o: JournalOutcome) {
  switch (o) {
    case "win":       return { label: "Win",       cls: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20", icon: TrendingUp };
    case "loss":      return { label: "Loss",      cls: "bg-red-500/15 text-red-400 border-red-500/20",             icon: TrendingDown };
    case "breakeven": return { label: "Breakeven", cls: "bg-amber-500/15 text-amber-400 border-amber-500/20",       icon: Minus };
    case "open":      return { label: "Open",      cls: "bg-blue-500/15 text-blue-400 border-blue-500/20",          icon: Eye };
  }
}

function sentimentConfig(s: JournalSentiment) {
  switch (s) {
    case "bullish": return { label: "Bullish", cls: "text-emerald-400" };
    case "bearish": return { label: "Bearish", cls: "text-red-400" };
    case "neutral": return { label: "Neutral", cls: "text-amber-400" };
  }
}

function renderStars(rating: number) {
  return Array.from({ length: 5 }, (_, i) => (
    <Star key={i} className={cn("h-3 w-3", i < rating ? "text-amber-400 fill-amber-400" : "text-border")} />
  ));
}

// ── Add/Edit Form ────────────────────────────────────────────────────────────

interface FormData {
  date: string; index: string; instrument: string; direction: "BUY" | "SELL";
  lots: number; entryPrice: number; exitPrice: number | null; pnl: number | null;
  outcome: JournalOutcome; strategy: string; sentiment: JournalSentiment;
  setupReason: string; exitReason: string; mistakes: string; lessons: string;
  rating: number; tags: string[]; notes: string;
}

const EMPTY_FORM: FormData = {
  date: new Date().toISOString().slice(0, 10), index: "NIFTY", instrument: "",
  direction: "BUY", lots: 1, entryPrice: 0, exitPrice: null, pnl: null,
  outcome: "open", strategy: "", sentiment: "neutral",
  setupReason: "", exitReason: "", mistakes: "", lessons: "",
  rating: 3, tags: [], notes: "",
};

function JournalForm({ initial, onSave, onCancel, saving }: {
  initial: FormData; onSave: (data: FormData) => void; onCancel: () => void; saving: boolean;
}) {
  const [form, setForm] = useState<FormData>(initial);
  const [tagInput, setTagInput] = useState("");

  function set<K extends keyof FormData>(key: K, val: FormData[K]) {
    setForm(f => ({ ...f, [key]: val }));
  }

  function addTag() {
    const t = tagInput.trim();
    if (t && !form.tags.includes(t)) {
      set("tags", [...form.tags, t]);
      setTagInput("");
    }
  }

  function removeTag(t: string) {
    set("tags", form.tags.filter(x => x !== t));
  }

  // Auto-calc P&L
  useEffect(() => {
    if (form.entryPrice > 0 && form.exitPrice && form.exitPrice > 0) {
      const lotSize = form.index === "BANKNIFTY" ? 30 : form.index === "SENSEX" ? 20 : 65;
      const diff = form.direction === "BUY"
        ? (form.exitPrice - form.entryPrice)
        : (form.entryPrice - form.exitPrice);
      const calculatedPnl = Math.round(diff * form.lots * lotSize);
      set("pnl", calculatedPnl);
      set("outcome", calculatedPnl > 50 ? "win" : calculatedPnl < -50 ? "loss" : "breakeven");
    }
  }, [form.entryPrice, form.exitPrice, form.lots, form.direction, form.index]);

  const inputCls = "w-full rounded-xl border border-border/50 bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/25 transition-all";
  const labelCls = "text-[11px] font-bold uppercase tracking-wider text-muted-foreground";
  const textareaCls = cn(inputCls, "min-h-[80px] resize-y");

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-10 pb-10 overflow-y-auto">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative w-full max-w-3xl bg-card border border-border/50 rounded-2xl shadow-2xl animate-slide-up mx-4">

        {/* Header */}
        <div className="sticky top-0 z-10 bg-card/95 backdrop-blur-sm border-b border-border/40 rounded-t-2xl px-6 py-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-foreground flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-primary" />
            {initial === EMPTY_FORM ? "New Journal Entry" : "Edit Entry"}
          </h3>
          <button onClick={onCancel} className="rounded-lg p-1.5 hover:bg-accent transition-colors">
            <X className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Row 1: Date, Index, Instrument */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Date</label>
              <input type="date" value={form.date} onChange={e => set("date", e.target.value)} className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Index</label>
              <select value={form.index} onChange={e => set("index", e.target.value)} className={inputCls}>
                <option value="NIFTY">NIFTY</option>
                <option value="BANKNIFTY">BANKNIFTY</option>
                <option value="SENSEX">SENSEX</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Instrument</label>
              <input value={form.instrument} onChange={e => set("instrument", e.target.value)} placeholder="NIFTY 22500 CE" className={inputCls} />
            </div>
          </div>

          {/* Row 2: Direction, Lots, Entry, Exit, P&L */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Direction</label>
              <div className="flex rounded-xl border border-border/50 overflow-hidden">
                {(["BUY", "SELL"] as const).map(d => (
                  <button key={d} onClick={() => set("direction", d)}
                    className={cn("flex-1 py-2.5 text-xs font-bold transition-all",
                      form.direction === d
                        ? d === "BUY" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"
                        : "text-muted-foreground hover:bg-accent/50")}>{d}</button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Lots</label>
              <input type="number" min={1} value={form.lots} onChange={e => set("lots", Number(e.target.value))} className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Entry Price</label>
              <input type="number" step="0.05" value={form.entryPrice || ""} onChange={e => set("entryPrice", Number(e.target.value))} placeholder="185.50" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Exit Price</label>
              <input type="number" step="0.05" value={form.exitPrice ?? ""} onChange={e => set("exitPrice", e.target.value ? Number(e.target.value) : null)} placeholder="Open" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>P&L (₹)</label>
              <div className={cn("rounded-xl border border-border/50 bg-background px-4 py-2.5 text-sm font-mono font-bold",
                (form.pnl ?? 0) > 0 ? "text-emerald-400" : (form.pnl ?? 0) < 0 ? "text-red-400" : "text-muted-foreground")}>
                {form.pnl !== null ? fmtINR(form.pnl) : "—"}
              </div>
            </div>
          </div>

          {/* Row 3: Strategy, Sentiment, Outcome, Rating */}
          <div className="grid sm:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Strategy</label>
              <input value={form.strategy} onChange={e => set("strategy", e.target.value)} placeholder="ATM Straddle" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Sentiment</label>
              <select value={form.sentiment} onChange={e => set("sentiment", e.target.value as JournalSentiment)} className={inputCls}>
                <option value="bullish">Bullish</option>
                <option value="bearish">Bearish</option>
                <option value="neutral">Neutral</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Outcome</label>
              <select value={form.outcome} onChange={e => set("outcome", e.target.value as JournalOutcome)} className={inputCls}>
                <option value="win">Win</option>
                <option value="loss">Loss</option>
                <option value="breakeven">Breakeven</option>
                <option value="open">Open</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Rating (1-5)</label>
              <div className="flex items-center gap-1 py-2">
                {Array.from({ length: 5 }, (_, i) => (
                  <button key={i} onClick={() => set("rating", i + 1)}>
                    <Star className={cn("h-5 w-5 transition-colors", i < form.rating ? "text-amber-400 fill-amber-400" : "text-border hover:text-amber-400/50")} />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Row 4: Setup Reason, Exit Reason */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Setup Reason (Why Enter?)</label>
              <textarea value={form.setupReason} onChange={e => set("setupReason", e.target.value)} placeholder="PCR was 1.4, support at 22000 PE OI, IV was low..." className={textareaCls} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Exit Reason (Why Exit?)</label>
              <textarea value={form.exitReason} onChange={e => set("exitReason", e.target.value)} placeholder="Hit target 1:2 R:R, trailing SL triggered..." className={textareaCls} />
            </div>
          </div>

          {/* Row 5: Mistakes, Lessons */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Mistakes</label>
              <textarea value={form.mistakes} onChange={e => set("mistakes", e.target.value)} placeholder="Entered too early, didn't wait for confirmation..." className={textareaCls} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Lessons Learned</label>
              <textarea value={form.lessons} onChange={e => set("lessons", e.target.value)} placeholder="Wait for OI confirmation before entering..." className={textareaCls} />
            </div>
          </div>

          {/* Tags */}
          <div className="space-y-1.5">
            <label className={labelCls}>Tags</label>
            <div className="flex gap-2">
              <input value={tagInput} onChange={e => setTagInput(e.target.value)} onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addTag())}
                placeholder="Add tag and press Enter" className={cn(inputCls, "flex-1")} />
              <button onClick={addTag} className="rounded-xl border border-border/50 px-4 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-all">Add</button>
            </div>
            {form.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {form.tags.map(t => (
                  <span key={t} className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[10px] font-medium text-primary">
                    {t}
                    <button onClick={() => removeTag(t)}><X className="h-2.5 w-2.5" /></button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <label className={labelCls}>Additional Notes</label>
            <textarea value={form.notes} onChange={e => set("notes", e.target.value)} placeholder="Any other observations..." className={textareaCls} />
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-card/95 backdrop-blur-sm border-t border-border/40 rounded-b-2xl px-6 py-4 flex items-center justify-end gap-3">
          <button onClick={onCancel} className="rounded-xl border border-border/50 px-5 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-all">Cancel</button>
          <button onClick={() => onSave(form)} disabled={saving || !form.instrument}
            className="flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold text-white transition-all hover:shadow-lg hover:shadow-primary/20 disabled:opacity-50"
            style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
            {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            {initial === EMPTY_FORM ? "Add Entry" : "Update Entry"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────

type SortKey = "date" | "pnl" | "rating";

export default function JournalPage() {
  const { user }                         = useAuth();
  const [entries, setEntries]            = useState<JournalEntry[]>([]);
  const [loading, setLoading]            = useState(true);
  const [search, setSearch]              = useState("");
  const [filterOutcome, setFilterOutcome]= useState<JournalOutcome | "all">("all");
  const [filterIndex, setFilterIndex]    = useState<string>("all");
  const [sortKey, setSortKey]            = useState<SortKey>("date");
  const [sortAsc, setSortAsc]           = useState(false);
  const [showForm, setShowForm]          = useState(false);
  const [editEntry, setEditEntry]        = useState<JournalEntry | null>(null);
  const [saving, setSaving]              = useState(false);
  const [toast, setToast]                = useState<{ msg: string; ok: boolean } | null>(null);
  const [expandedId, setExpandedId]      = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete]= useState<string | null>(null);

  function showToast(msg: string, ok: boolean) { setToast({ msg, ok }); setTimeout(() => setToast(null), 4000); }

  const loadEntries = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await getJournalEntries(user.uid);
      setEntries(data);
    } catch (err) { console.error("Failed to load journal:", err); }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => { loadEntries(); }, [loadEntries]);

  // ── Save handler ───────────────────────────────────────────────────────────

  async function handleSave(data: FormData) {
    if (!user) return;
    setSaving(true);
    try {
      if (editEntry) {
        await updateJournalEntry(editEntry.id, { ...data, userId: user.uid, screenshots: [] });
        showToast("Entry updated", true);
      } else {
        await addJournalEntry({ ...data, userId: user.uid, screenshots: [] });
        showToast("Entry added", true);
      }
      setShowForm(false);
      setEditEntry(null);
      await loadEntries();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to save", false);
    } finally { setSaving(false); }
  }

  async function handleDelete(id: string) {
    try {
      await deleteJournalEntry(id);
      setConfirmDelete(null);
      showToast("Entry deleted", true);
      await loadEntries();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to delete", false);
    }
  }

  // ── Filter & sort ──────────────────────────────────────────────────────────

  const filtered = useMemo(() => {
    let rows = entries;
    if (filterOutcome !== "all") rows = rows.filter(e => e.outcome === filterOutcome);
    if (filterIndex !== "all") rows = rows.filter(e => e.index === filterIndex);
    if (search) {
      const q = search.toLowerCase();
      rows = rows.filter(e =>
        e.instrument.toLowerCase().includes(q) || e.strategy.toLowerCase().includes(q) ||
        e.setupReason.toLowerCase().includes(q) || e.notes.toLowerCase().includes(q) ||
        e.tags.some(t => t.toLowerCase().includes(q))
      );
    }
    return [...rows].sort((a, b) => {
      const dir = sortAsc ? 1 : -1;
      if (sortKey === "pnl") return ((a.pnl ?? 0) - (b.pnl ?? 0)) * dir;
      if (sortKey === "rating") return (a.rating - b.rating) * dir;
      return a.date.localeCompare(b.date) * dir;
    });
  }, [entries, filterOutcome, filterIndex, search, sortKey, sortAsc]);

  // ── Analytics ──────────────────────────────────────────────────────────────

  const stats = useMemo(() => {
    const closed = entries.filter(e => e.outcome !== "open");
    const wins   = closed.filter(e => e.outcome === "win");
    const losses = closed.filter(e => e.outcome === "loss");
    const totalPnl  = closed.reduce((s, e) => s + (e.pnl ?? 0), 0);
    const avgPnl    = closed.length > 0 ? totalPnl / closed.length : 0;
    const winRate   = closed.length > 0 ? (wins.length / closed.length) * 100 : 0;
    const avgWin    = wins.length > 0 ? wins.reduce((s, e) => s + (e.pnl ?? 0), 0) / wins.length : 0;
    const avgLoss   = losses.length > 0 ? losses.reduce((s, e) => s + (e.pnl ?? 0), 0) / losses.length : 0;
    const profitFactor = Math.abs(avgLoss) > 0 ? avgWin / Math.abs(avgLoss) : 0;
    const avgRating = entries.length > 0 ? entries.reduce((s, e) => s + e.rating, 0) / entries.length : 0;
    const bestTrade  = closed.reduce((best, e) => (e.pnl ?? 0) > (best?.pnl ?? -Infinity) ? e : best, closed[0]);
    const worstTrade = closed.reduce((worst, e) => (e.pnl ?? 0) < (worst?.pnl ?? Infinity) ? e : worst, closed[0]);
    return { total: entries.length, closed: closed.length, wins: wins.length, losses: losses.length,
      totalPnl, avgPnl, winRate, avgWin, avgLoss, profitFactor, avgRating, bestTrade, worstTrade };
  }, [entries]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortAsc(!sortAsc);
    else { setSortKey(key); setSortAsc(false); }
  }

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

      {/* Form modal */}
      {(showForm || editEntry) && (
        <JournalForm
          initial={editEntry ? {
            date: editEntry.date, index: editEntry.index, instrument: editEntry.instrument,
            direction: editEntry.direction, lots: editEntry.lots, entryPrice: editEntry.entryPrice,
            exitPrice: editEntry.exitPrice, pnl: editEntry.pnl, outcome: editEntry.outcome,
            strategy: editEntry.strategy, sentiment: editEntry.sentiment, setupReason: editEntry.setupReason,
            exitReason: editEntry.exitReason, mistakes: editEntry.mistakes, lessons: editEntry.lessons,
            rating: editEntry.rating, tags: editEntry.tags, notes: editEntry.notes,
          } : EMPTY_FORM}
          onSave={handleSave}
          onCancel={() => { setShowForm(false); setEditEntry(null); }}
          saving={saving}
        />
      )}

      {/* Delete confirm */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-border/60 bg-card p-6 shadow-2xl animate-slide-up">
            <Trash2 className="h-8 w-8 text-rose-400 mb-4" />
            <h3 className="text-base font-bold text-foreground mb-2">Delete entry?</h3>
            <p className="text-sm text-muted-foreground mb-5">This action cannot be undone.</p>
            <div className="flex gap-3">
              <button onClick={() => setConfirmDelete(null)} className="flex-1 rounded-xl border border-border/50 py-2.5 text-sm font-medium text-muted-foreground">Cancel</button>
              <button onClick={() => handleDelete(confirmDelete)} className="flex-1 rounded-xl bg-rose-500 py-2.5 text-sm font-bold text-white hover:bg-rose-600 transition-all">Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            Trade Journal
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Log, review, and learn from every trade</p>
        </div>
        <button onClick={() => setShowForm(true)}
          className="flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white transition-all hover:shadow-lg hover:shadow-primary/20 hover:-translate-y-0.5"
          style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
          <Plus className="h-4 w-4" /> New Entry
        </button>
      </div>

      {/* ── Stats Cards ──────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
        {[
          { label: "Total Trades",  value: String(stats.total),                    color: "text-foreground" },
          { label: "Win Rate",      value: `${stats.winRate.toFixed(1)}%`,         color: stats.winRate >= 50 ? "text-emerald-400" : "text-red-400" },
          { label: "Total P&L",     value: fmtINR(stats.totalPnl),                color: stats.totalPnl >= 0 ? "text-emerald-400" : "text-red-400" },
          { label: "Avg P&L",       value: fmtINR(Math.round(stats.avgPnl)),      color: stats.avgPnl >= 0 ? "text-emerald-400" : "text-red-400" },
          { label: "Profit Factor", value: stats.profitFactor.toFixed(2),          color: stats.profitFactor > 1 ? "text-emerald-400" : "text-red-400" },
          { label: "Wins / Losses", value: `${stats.wins} / ${stats.losses}`,     color: "text-foreground" },
          { label: "Best Trade",    value: stats.bestTrade ? fmtINR(stats.bestTrade.pnl) : "—", color: "text-emerald-400" },
          { label: "Avg Rating",    value: `${stats.avgRating.toFixed(1)}/5`,      color: "text-amber-400" },
        ].map(s => (
          <div key={s.label} className="rounded-2xl border border-border/50 bg-card p-3">
            <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">{s.label}</p>
            <p className={cn("text-lg font-extrabold font-mono", s.color)}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* ── Filters ──────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input type="text" value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search instrument, strategy, tags, notes..."
            className="w-full rounded-xl border border-border/50 bg-card pl-10 pr-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/25 transition-all" />
        </div>

        <div className="flex rounded-xl border border-border/50 overflow-hidden">
          {(["all", "win", "loss", "breakeven", "open"] as const).map(o => (
            <button key={o} onClick={() => setFilterOutcome(o)}
              className={cn("px-3 py-2 text-xs font-medium transition-all capitalize",
                filterOutcome === o ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-accent/50")}>
              {o === "all" ? "All" : o}
            </button>
          ))}
        </div>

        <div className="relative">
          <select value={filterIndex} onChange={e => setFilterIndex(e.target.value)}
            className="appearance-none rounded-xl border border-border/50 bg-card pl-3 pr-8 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50 cursor-pointer">
            <option value="all">All Indices</option>
            <option value="NIFTY">NIFTY</option>
            <option value="BANKNIFTY">BANKNIFTY</option>
            <option value="SENSEX">SENSEX</option>
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        </div>

        <span className="text-xs text-muted-foreground ml-auto">{filtered.length} entries</span>
      </div>

      {/* ── Entries List ──────────────────────────────────────────────────── */}
      {loading ? (
        <div className="flex justify-center py-20">
          <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20">
          <BookOpen className="h-12 w-12 text-muted-foreground/20 mb-4" />
          <p className="text-base text-muted-foreground mb-1">
            {entries.length === 0 ? "Start your trade journal" : "No entries match your filters"}
          </p>
          <p className="text-xs text-muted-foreground/60 mb-4">
            {entries.length === 0 ? "Log every trade to improve your strategy over time" : "Try different filters"}
          </p>
          {entries.length === 0 && (
            <button onClick={() => setShowForm(true)}
              className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2.5 text-xs font-semibold text-primary hover:bg-primary/20 transition-all">
              <Plus className="h-3.5 w-3.5" /> Add Your First Trade
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(entry => {
            const oc = outcomeConfig(entry.outcome);
            const sc = sentimentConfig(entry.sentiment);
            const OcIcon = oc.icon;
            const isExpanded = expandedId === entry.id;

            return (
              <div key={entry.id} className={cn(
                "rounded-2xl border bg-card transition-all",
                entry.outcome === "win"  ? "border-emerald-500/15" :
                entry.outcome === "loss" ? "border-red-500/15" : "border-border/50",
              )}>
                {/* Summary row */}
                <button onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                  className="w-full text-left px-5 py-4 flex items-center gap-4">
                  {/* Date */}
                  <div className="text-center shrink-0 w-12">
                    <p className="text-lg font-extrabold text-foreground leading-none">
                      {new Date(entry.date + "T00:00:00").getDate()}
                    </p>
                    <p className="text-[9px] font-bold uppercase text-muted-foreground">
                      {new Date(entry.date + "T00:00:00").toLocaleDateString("en-IN", { month: "short" })}
                    </p>
                  </div>

                  <div className="h-8 w-px bg-border/30" />

                  {/* Trade info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className={cn("rounded-md px-2 py-0.5 text-[10px] font-bold",
                        entry.direction === "BUY" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400")}>{entry.direction}</span>
                      <span className="text-sm font-semibold text-foreground truncate">{entry.instrument}</span>
                      <span className="text-[10px] text-muted-foreground">x{entry.lots}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {entry.strategy && <span className="text-[10px] text-muted-foreground">{entry.strategy}</span>}
                      <span className={cn("text-[10px] font-medium", sc.cls)}>{sc.label}</span>
                      <div className="flex">{renderStars(entry.rating)}</div>
                    </div>
                  </div>

                  {/* Outcome badge */}
                  <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold shrink-0", oc.cls)}>
                    <OcIcon className="h-3 w-3" /> {oc.label}
                  </span>

                  {/* P&L */}
                  <div className="text-right shrink-0 w-24">
                    <p className={cn("text-base font-extrabold font-mono",
                      (entry.pnl ?? 0) > 0 ? "text-emerald-400" : (entry.pnl ?? 0) < 0 ? "text-red-400" : "text-muted-foreground")}>
                      {entry.pnl !== null ? fmtINR(entry.pnl) : "Open"}
                    </p>
                    <p className="text-[10px] text-muted-foreground font-mono">
                      {entry.entryPrice.toFixed(2)} → {entry.exitPrice?.toFixed(2) ?? "—"}
                    </p>
                  </div>

                  {/* Tags */}
                  <div className="hidden xl:flex gap-1 shrink-0 max-w-[120px] flex-wrap">
                    {entry.tags.slice(0, 2).map(t => (
                      <span key={t} className="rounded-full border border-border/30 bg-accent/30 px-2 py-0.5 text-[8px] font-medium text-muted-foreground">{t}</span>
                    ))}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={e => { e.stopPropagation(); setEditEntry(entry); }}
                      className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-foreground hover:bg-accent transition-all">
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={e => { e.stopPropagation(); setConfirmDelete(entry.id); }}
                      className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-rose-400 hover:bg-rose-500/10 transition-all">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </button>

                {/* Expanded detail */}
                {isExpanded && (
                  <div className="px-5 pb-5 pt-0 border-t border-border/20 grid sm:grid-cols-2 gap-4">
                    {entry.setupReason && (
                      <div className="rounded-xl border border-border/30 bg-background/50 p-3">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1.5">Setup Reason</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{entry.setupReason}</p>
                      </div>
                    )}
                    {entry.exitReason && (
                      <div className="rounded-xl border border-border/30 bg-background/50 p-3">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400 mb-1.5">Exit Reason</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{entry.exitReason}</p>
                      </div>
                    )}
                    {entry.mistakes && (
                      <div className="rounded-xl border border-red-500/15 bg-red-500/[0.03] p-3">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-red-400 mb-1.5">Mistakes</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{entry.mistakes}</p>
                      </div>
                    )}
                    {entry.lessons && (
                      <div className="rounded-xl border border-emerald-500/15 bg-emerald-500/[0.03] p-3">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400 mb-1.5">Lessons Learned</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{entry.lessons}</p>
                      </div>
                    )}
                    {entry.notes && (
                      <div className="sm:col-span-2 rounded-xl border border-border/30 bg-background/50 p-3">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1.5">Notes</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{entry.notes}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
