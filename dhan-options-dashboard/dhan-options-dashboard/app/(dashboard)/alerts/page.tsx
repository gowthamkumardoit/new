"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { getAlertPreferences, saveAlertPreferences } from "@/lib/firestore";
import type { AlertPreferences } from "@/lib/types";
import { DEFAULT_ALERT_PREFS } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  Bell, Send, MessageCircle, CheckCircle2, AlertCircle,
  Smartphone, Bot, Shield, TrendingUp, TrendingDown,
  Clock, Target, Zap, BarChart3, Flame, Calendar,
  RefreshCw, ExternalLink, Copy, ChevronRight,
} from "lucide-react";

// ── Toggle component ─────────────────────────────────────────────────────────

function Toggle({ enabled, onChange, disabled }: { enabled: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => !disabled && onChange(!enabled)}
      className={cn(
        "relative inline-flex h-6 w-11 items-center rounded-full transition-colors",
        enabled ? "bg-primary" : "bg-border",
        disabled && "opacity-40 cursor-not-allowed",
      )}
    >
      <span className={cn(
        "inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-sm",
        enabled ? "translate-x-6" : "translate-x-1",
      )} />
    </button>
  );
}

// ── Alert row component ──────────────────────────────────────────────────────

function AlertRow({ icon: Icon, label, description, enabled, onChange }: {
  icon: typeof Bell; label: string; description: string; enabled: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between py-3.5 border-b border-border/20 last:border-0">
      <div className="flex items-center gap-3">
        <div className={cn("h-8 w-8 rounded-xl flex items-center justify-center", enabled ? "bg-primary/15" : "bg-accent")}>
          <Icon className={cn("h-4 w-4", enabled ? "text-primary" : "text-muted-foreground")} />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">{label}</p>
          <p className="text-[11px] text-muted-foreground">{description}</p>
        </div>
      </div>
      <Toggle enabled={enabled} onChange={onChange} />
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────

export default function AlertsPage() {
  const { user } = useAuth();
  const [prefs, setPrefs]     = useState<AlertPreferences>(DEFAULT_ALERT_PREFS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [toast, setToast]     = useState<{ msg: string; ok: boolean } | null>(null);
  const [testingTg, setTestingTg]   = useState(false);
  const [testingWa, setTestingWa]   = useState(false);

  function showToast(msg: string, ok: boolean) {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 4000);
  }

  // Load preferences
  useEffect(() => {
    if (!user?.uid) return;
    setLoading(true);
    getAlertPreferences(user.uid)
      .then(p => setPrefs(p))
      .catch(err => {
        console.warn("[Alerts] Could not load preferences:", err?.message);
        // Use defaults on permission/network errors
        setPrefs(DEFAULT_ALERT_PREFS);
      })
      .finally(() => setLoading(false));
  }, [user?.uid]);

  // Update a field
  function update<K extends keyof AlertPreferences>(key: K, value: AlertPreferences[K]) {
    setPrefs(p => ({ ...p, [key]: value }));
  }

  // Save
  const handleSave = useCallback(async () => {
    if (!user) return;
    setSaving(true);
    try {
      await saveAlertPreferences(user.uid, prefs);
      showToast("Alert preferences saved", true);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to save", false);
    } finally {
      setSaving(false);
    }
  }, [user, prefs]);

  // Test Telegram
  async function testTelegram() {
    if (!prefs.telegramChatId) { showToast("Enter your Telegram Chat ID first", false); return; }
    setTestingTg(true);
    try {
      const res = await fetch("/api/alerts/telegram-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          botToken: prefs.telegramBotToken || "",
          chatId: prefs.telegramChatId,
        }),
      });
      const data = await res.json();
      if (data.success) showToast("Test message sent to Telegram!", true);
      else showToast(data.error ?? "Failed to send", false);
    } catch { showToast("Network error", false); }
    finally { setTestingTg(false); }
  }

  // Test WhatsApp
  async function testWhatsApp() {
    if (!prefs.whatsappNumber) { showToast("Enter your WhatsApp number first", false); return; }
    setTestingWa(true);
    try {
      const res = await fetch("/api/alerts/whatsapp-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: prefs.whatsappNumber }),
      });
      const data = await res.json();
      if (data.success) showToast("Test message sent to WhatsApp!", true);
      else showToast(data.error ?? "Failed to send", false);
    } catch { showToast("Network error", false); }
    finally { setTestingWa(false); }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 min-h-full grid-pattern max-w-4xl">

      {/* Toast */}
      {toast && (
        <div className={cn(
          "fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-2xl border px-5 py-3.5 shadow-2xl text-sm font-medium animate-slide-up",
          toast.ok ? "border-primary/25 bg-card text-primary" : "border-rose-500/25 bg-card text-rose-400",
        )}>
          {toast.ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary" />
            Alert Settings
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Configure Telegram & WhatsApp alerts for trades, P&L, and market events
          </p>
        </div>
        <button onClick={handleSave} disabled={saving}
          className="flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white transition-all hover:shadow-lg hover:shadow-primary/20 hover:-translate-y-0.5 disabled:opacity-50"
          style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
          {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
          Save Preferences
        </button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">

        {/* ── Telegram Configuration ─────────────────────────────────────── */}
        <div className="rounded-2xl border border-border/50 bg-card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-sky-500/15 flex items-center justify-center">
                <Send className="h-5 w-5 text-sky-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">Telegram</h3>
                <p className="text-[11px] text-muted-foreground">Instant alerts via Telegram bot</p>
              </div>
            </div>
            <Toggle enabled={prefs.telegramEnabled} onChange={v => update("telegramEnabled", v)} />
          </div>

          {prefs.telegramEnabled && (
            <div className="space-y-4 pt-2">
              {/* Setup instructions */}
              <div className="rounded-xl border border-sky-500/15 bg-sky-500/[0.04] p-4">
                <p className="text-[11px] font-bold text-sky-400 uppercase tracking-widest mb-2">Setup Guide</p>
                <ol className="text-xs text-muted-foreground space-y-1.5 list-decimal list-inside">
                  <li>Create a bot via <a href="https://t.me/BotFather" target="_blank" rel="noopener" className="text-sky-400 hover:underline">@BotFather</a> on Telegram</li>
                  <li>Copy the <strong className="text-foreground">Bot Token</strong> and paste below</li>
                  <li>Start a chat with your bot and send <code className="bg-accent px-1.5 py-0.5 rounded text-[10px]">/start</code></li>
                  <li>Get your <strong className="text-foreground">Chat ID</strong> from <a href="https://t.me/userinfobot" target="_blank" rel="noopener" className="text-sky-400 hover:underline">@userinfobot</a></li>
                  <li>Click <strong className="text-foreground">Test</strong> to verify</li>
                </ol>
              </div>

              {/* Bot Token */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Bot Token</label>
                <input
                  type="password"
                  value={prefs.telegramBotToken}
                  onChange={e => update("telegramBotToken", e.target.value)}
                  placeholder="1234567890:ABCdefGhIJKlmNoPQRsTUVwxyz"
                  className="w-full rounded-xl border border-border/50 bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/25 transition-all font-mono"
                />
                <p className="text-[10px] text-muted-foreground/60">Leave blank to use server default (TELEGRAM_BOT_TOKEN env var)</p>
              </div>

              {/* Chat ID */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Chat ID</label>
                <input
                  type="text"
                  value={prefs.telegramChatId}
                  onChange={e => update("telegramChatId", e.target.value)}
                  placeholder="123456789"
                  className="w-full rounded-xl border border-border/50 bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/25 transition-all font-mono"
                />
              </div>

              {/* Test button */}
              <button onClick={testTelegram} disabled={testingTg}
                className="flex items-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs font-semibold text-sky-400 hover:bg-sky-500/20 transition-all disabled:opacity-50">
                {testingTg ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Send Test Message
              </button>
            </div>
          )}
        </div>

        {/* ── WhatsApp Configuration ──────────────────────────────────────── */}
        <div className="rounded-2xl border border-border/50 bg-card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-emerald-500/15 flex items-center justify-center">
                <MessageCircle className="h-5 w-5 text-emerald-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">WhatsApp</h3>
                <p className="text-[11px] text-muted-foreground">Alerts via WhatsApp (Twilio)</p>
              </div>
            </div>
            <Toggle enabled={prefs.whatsappEnabled} onChange={v => update("whatsappEnabled", v)} />
          </div>

          {prefs.whatsappEnabled && (
            <div className="space-y-4 pt-2">
              {/* Setup info */}
              <div className="rounded-xl border border-emerald-500/15 bg-emerald-500/[0.04] p-4">
                <p className="text-[11px] font-bold text-emerald-400 uppercase tracking-widest mb-2">Setup Guide</p>
                <ol className="text-xs text-muted-foreground space-y-1.5 list-decimal list-inside">
                  <li>Create a <a href="https://www.twilio.com/try-twilio" target="_blank" rel="noopener" className="text-emerald-400 hover:underline">Twilio account</a> (free trial available)</li>
                  <li>Enable WhatsApp sandbox in Twilio Console</li>
                  <li>Add <strong className="text-foreground">TWILIO_ACCOUNT_SID</strong>, <strong className="text-foreground">TWILIO_AUTH_TOKEN</strong>, <strong className="text-foreground">TWILIO_WHATSAPP_FROM</strong> to server env</li>
                  <li>Enter your WhatsApp number below with country code</li>
                  <li>Click <strong className="text-foreground">Test</strong> to verify</li>
                </ol>
              </div>

              {/* Phone number */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">WhatsApp Number</label>
                <input
                  type="tel"
                  value={prefs.whatsappNumber}
                  onChange={e => update("whatsappNumber", e.target.value)}
                  placeholder="+919876543210"
                  className="w-full rounded-xl border border-border/50 bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/25 transition-all font-mono"
                />
                <p className="text-[10px] text-muted-foreground/60">Include country code (e.g. +91 for India)</p>
              </div>

              {/* Test */}
              <button onClick={testWhatsApp} disabled={testingWa}
                className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/20 transition-all disabled:opacity-50">
                {testingWa ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <MessageCircle className="h-3.5 w-3.5" />}
                Send Test Message
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Alert Types ──────────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-border/50 bg-card p-6">
        <div className="flex items-center gap-2 mb-5">
          <Zap className="h-4 w-4 text-primary" />
          <h3 className="text-base font-bold text-foreground">Alert Types</h3>
          <span className="text-xs text-muted-foreground ml-2">Choose what triggers an alert</span>
        </div>

        <div className="grid md:grid-cols-2 gap-x-8">
          {/* Trading alerts */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Trading</p>
            <AlertRow icon={TrendingUp} label="Trade Entry" description="When a strategy enters a position"
              enabled={prefs.alertTradeEntry} onChange={v => update("alertTradeEntry", v)} />
            <AlertRow icon={TrendingDown} label="Trade Exit" description="When a position is closed"
              enabled={prefs.alertTradeExit} onChange={v => update("alertTradeExit", v)} />
            <AlertRow icon={Target} label="P&L Target Hit" description={`When profit reaches ₹${prefs.pnlTargetAmount.toLocaleString("en-IN")}`}
              enabled={prefs.alertPnlTarget} onChange={v => update("alertPnlTarget", v)} />
            <AlertRow icon={Shield} label="Stop Loss Hit" description={`When loss exceeds ₹${Math.abs(prefs.pnlStopLossAmount).toLocaleString("en-IN")}`}
              enabled={prefs.alertPnlStopLoss} onChange={v => update("alertPnlStopLoss", v)} />
            <AlertRow icon={AlertCircle} label="Kill Switch Triggered" description="Emergency stop activated"
              enabled={prefs.alertKillSwitch} onChange={v => update("alertKillSwitch", v)} />
          </div>

          {/* Market alerts */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Market & Insights</p>
            <AlertRow icon={BarChart3} label="OI Spike Alert" description="Unusual open interest activity"
              enabled={prefs.alertOISpike} onChange={v => update("alertOISpike", v)} />
            <AlertRow icon={Flame} label="IV Surge Alert" description="Implied volatility spike detected"
              enabled={prefs.alertIVSurge} onChange={v => update("alertIVSurge", v)} />
            <AlertRow icon={Zap} label="Price Breakout" description="When price breaks support/resistance"
              enabled={prefs.alertPriceBreakout} onChange={v => update("alertPriceBreakout", v)} />
            <AlertRow icon={Calendar} label="Expiry Reminder" description="Alert before weekly/monthly expiry"
              enabled={prefs.alertExpiryReminder} onChange={v => update("alertExpiryReminder", v)} />
            <AlertRow icon={Clock} label="Daily Report" description="End-of-day P&L summary at 3:30 PM"
              enabled={prefs.alertDailyReport} onChange={v => update("alertDailyReport", v)} />
          </div>
        </div>
      </div>

      {/* ── Threshold Settings ───────────────────────────────────────────── */}
      <div className="rounded-2xl border border-border/50 bg-card p-6">
        <div className="flex items-center gap-2 mb-5">
          <Target className="h-4 w-4 text-primary" />
          <h3 className="text-base font-bold text-foreground">Thresholds</h3>
        </div>

        <div className="grid sm:grid-cols-2 gap-5">
          {/* P&L Target */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Profit Target (per day)</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
              <input
                type="number"
                value={prefs.pnlTargetAmount}
                onChange={e => update("pnlTargetAmount", Number(e.target.value))}
                className="w-full rounded-xl border border-border/50 bg-background pl-8 pr-4 py-2.5 text-sm text-foreground font-mono focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/25 transition-all"
              />
            </div>
            <p className="text-[10px] text-muted-foreground/60">Alert when daily P&L crosses this amount</p>
          </div>

          {/* Stop Loss */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Stop Loss (per day)</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">-₹</span>
              <input
                type="number"
                value={Math.abs(prefs.pnlStopLossAmount)}
                onChange={e => update("pnlStopLossAmount", -Math.abs(Number(e.target.value)))}
                className="w-full rounded-xl border border-border/50 bg-background pl-10 pr-4 py-2.5 text-sm text-foreground font-mono focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/25 transition-all"
              />
            </div>
            <p className="text-[10px] text-muted-foreground/60">Alert when daily loss exceeds this amount</p>
          </div>

          {/* Price Alert */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Price Alert Strike</label>
            <input
              type="text"
              value={prefs.priceAlertStrike}
              onChange={e => update("priceAlertStrike", e.target.value)}
              placeholder="e.g. NIFTY 22500"
              className="w-full rounded-xl border border-border/50 bg-background px-4 py-2.5 text-sm text-foreground font-mono placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/25 transition-all"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Alert When Price Goes</label>
            <div className="flex gap-2">
              <select
                value={prefs.priceAlertDirection}
                onChange={e => update("priceAlertDirection", e.target.value as "above" | "below")}
                className="rounded-xl border border-border/50 bg-background px-3 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary/50 cursor-pointer"
              >
                <option value="above">Above</option>
                <option value="below">Below</option>
              </select>
              <div className="relative flex-1">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
                <input
                  type="number"
                  value={prefs.priceAlertValue}
                  onChange={e => update("priceAlertValue", Number(e.target.value))}
                  placeholder="22500"
                  className="w-full rounded-xl border border-border/50 bg-background pl-8 pr-4 py-2.5 text-sm text-foreground font-mono focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/25 transition-all"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Message Preview ──────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-border/50 bg-card p-6">
        <div className="flex items-center gap-2 mb-4">
          <Bot className="h-4 w-4 text-primary" />
          <h3 className="text-base font-bold text-foreground">Message Preview</h3>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {/* Telegram preview */}
          <div className="rounded-xl bg-[#1a2634] p-4 space-y-3">
            <p className="text-[10px] font-bold text-sky-400 uppercase tracking-widest">Telegram</p>
            <div className="rounded-xl bg-[#253849] p-3 space-y-1.5">
              <p className="text-sm text-white"><span className="font-bold">📈 Trade Entry — NIFTY 22500 CE</span></p>
              <p className="text-xs text-white/70">BUY 1 lot @ ₹185.50<br/>Strategy: ATM Straddle<br/>Account: DH-00421</p>
              <p className="text-[10px] text-white/30 italic">ThiranAlgo</p>
            </div>
            <div className="rounded-xl bg-[#253849] p-3 space-y-1.5">
              <p className="text-sm text-white"><span className="font-bold">💰 Daily P&L Report</span></p>
              <p className="text-xs text-white/70">Total P&L: +₹4,250<br/>Trades: 12 (8W / 4L)<br/>Win Rate: 66.7%</p>
              <p className="text-[10px] text-white/30 italic">ThiranAlgo</p>
            </div>
          </div>

          {/* WhatsApp preview */}
          <div className="rounded-xl bg-[#0b141a] p-4 space-y-3">
            <p className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">WhatsApp</p>
            <div className="rounded-xl bg-[#1f2c33] p-3 space-y-1.5 border-l-4 border-emerald-500/30">
              <p className="text-sm text-white"><span className="font-bold">⚠️ Risk Alert — Kill Switch</span></p>
              <p className="text-xs text-white/70">Kill switch activated for DH-00421<br/>Daily loss limit hit: -₹3,000<br/>All positions squared off</p>
              <p className="text-[10px] text-white/30 italic">ThiranAlgo</p>
            </div>
            <div className="rounded-xl bg-[#1f2c33] p-3 space-y-1.5 border-l-4 border-emerald-500/30">
              <p className="text-sm text-white"><span className="font-bold">⚡ Signal — OI Spike</span></p>
              <p className="text-xs text-white/70">NIFTY 22500 PE OI surged 45%<br/>Volume/OI ratio: 82%<br/>Possible institutional activity</p>
              <p className="text-[10px] text-white/30 italic">ThiranAlgo</p>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky save bar */}
      <div className="sticky bottom-0 bg-background/80 backdrop-blur-xl border-t border-border/40 -mx-6 px-6 py-4 flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {prefs.telegramEnabled && prefs.whatsappEnabled ? "Telegram + WhatsApp enabled" :
           prefs.telegramEnabled ? "Telegram enabled" :
           prefs.whatsappEnabled ? "WhatsApp enabled" : "No channels enabled"}
          {" · "}
          {[prefs.alertTradeEntry, prefs.alertTradeExit, prefs.alertPnlTarget, prefs.alertPnlStopLoss,
            prefs.alertKillSwitch, prefs.alertDailyReport, prefs.alertPriceBreakout,
            prefs.alertOISpike, prefs.alertIVSurge, prefs.alertExpiryReminder]
            .filter(Boolean).length} alert types active
        </p>
        <button onClick={handleSave} disabled={saving}
          className="flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold text-white transition-all hover:shadow-lg hover:shadow-primary/20 disabled:opacity-50"
          style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </div>
  );
}
