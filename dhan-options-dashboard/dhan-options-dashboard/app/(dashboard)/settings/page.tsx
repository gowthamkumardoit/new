"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Settings, Save, Loader2, CheckCircle2, AlertCircle, RefreshCw,
  Shield, Bell, Database, Trash2, Download, Wifi, WifiOff,
  TrendingUp, Users, SlidersHorizontal, Info,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAccounts } from "@/lib/hooks";
import { getUserSettings, saveUserSettings, clearAllTradeLogs, getEncryptedToken } from "@/lib/firestore";
import type { UserSettings } from "@/lib/types";
import { DEFAULT_USER_SETTINGS } from "@/lib/types";

// ── Helpers ────────────────────────────────────────────────────────────────────

const inp = "w-full rounded-lg border border-border bg-secondary px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary";
const sel = "w-full rounded-lg border border-border bg-secondary px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary";

function Label({ children }: { children: React.ReactNode }) {
  return <label className="block text-xs font-medium text-muted-foreground mb-1.5">{children}</label>;
}

function SectionHeader({ icon: Icon, title, description }: {
  icon: React.ElementType; title: string; description: string;
}) {
  return (
    <CardHeader className="pb-4">
      <CardTitle className="flex items-center gap-2 text-base">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="h-4 w-4 text-primary" />
        </span>
        {title}
      </CardTitle>
      <CardDescription className="text-xs">{description}</CardDescription>
    </CardHeader>
  );
}

function Toggle({ checked, onChange, label }: {
  checked: boolean; onChange: (v: boolean) => void; label: string;
}) {
  return (
    <label className="flex items-center justify-between cursor-pointer group py-2">
      <span className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">{label}</span>
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-background",
          checked ? "bg-primary" : "bg-secondary border-border"
        )}
      >
        <span className={cn(
          "pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out",
          checked ? "translate-x-4" : "translate-x-0"
        )} />
      </button>
    </label>
  );
}

function SaveBar({ dirty, saving, saved, onSave }: {
  dirty: boolean; saving: boolean; saved: boolean; onSave: () => void;
}) {
  if (!dirty && !saved) return null;
  return (
    <div className="flex items-center justify-end gap-3 pt-4 mt-4 border-t border-border/50">
      {saved && (
        <span className="flex items-center gap-1.5 text-xs text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5" />Saved
        </span>
      )}
      {dirty && (
        <Button size="sm" className="gap-2 h-8" onClick={onSave} disabled={saving}>
          {saving
            ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Saving…</>
            : <><Save className="h-3.5 w-3.5" />Save Changes</>
          }
        </Button>
      )}
    </div>
  );
}

type TestStatus = "idle" | "testing" | "ok" | "fail";

// ── Main page ──────────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const { accounts } = useAccounts();

  const [settings, setSettings] = useState<Omit<UserSettings, "updatedAt">>(DEFAULT_USER_SETTINGS);
  const [loading,  setLoading]  = useState(true);
  const [loadErr,  setLoadErr]  = useState<string | null>(null);

  const [saving,  setSaving]  = useState<Record<string, boolean>>({});
  const [saved,   setSaved]   = useState<Record<string, boolean>>({});
  const [dirty,   setDirty]   = useState<Record<string, boolean>>({});

  const [testAccountId, setTestAccountId] = useState("");
  const [testStatus,    setTestStatus]    = useState<TestStatus>("idle");
  const [testMsg,       setTestMsg]       = useState("");

  const [clearing,     setClearing]     = useState(false);
  const [clearDone,    setClearDone]    = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  // Load settings
  useEffect(() => {
    getUserSettings()
      .then(s => { setSettings(s); setLoading(false); })
      .catch(e => { setLoadErr(e.message); setLoading(false); });
  }, []);

  // Default test account
  useEffect(() => {
    if (!testAccountId && accounts.length) setTestAccountId(accounts[0].id);
  }, [accounts, testAccountId]);

  const update = useCallback(<K extends keyof Omit<UserSettings, "updatedAt">>(
    section: string, key: K, value: Omit<UserSettings, "updatedAt">[K]
  ) => {
    setSettings(prev => ({ ...prev, [key]: value }));
    setDirty(prev  => ({ ...prev, [section]: true  }));
    setSaved(prev  => ({ ...prev, [section]: false }));
  }, []);

  const handleSave = useCallback(async (section: string) => {
    setSaving(prev => ({ ...prev, [section]: true }));
    try {
      await saveUserSettings(settings);
      setDirty(prev => ({ ...prev, [section]: false }));
      setSaved(prev => ({ ...prev, [section]: true  }));
      setTimeout(() => setSaved(prev => ({ ...prev, [section]: false })), 3000);
    } finally {
      setSaving(prev => ({ ...prev, [section]: false }));
    }
  }, [settings]);

  const handleTest = useCallback(async () => {
    if (!testAccountId) return;
    setTestStatus("testing"); setTestMsg("");
    try {
      const enc = await getEncryptedToken(testAccountId);
      const acc = accounts.find(a => a.id === testAccountId);
      if (!acc) throw new Error("Account not found");
      const to   = new Date(); to.setDate(to.getDate() - 1);
      const from = new Date(to); from.setDate(from.getDate() - 3);
      const fmt  = (d: Date) => d.toISOString().split("T")[0];
      const res  = await fetch("/api/dhan/historical", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          encryptedToken: enc, clientId: acc.dhanId,
          securityId: "13", exchangeSegment: "IDX_I",
          instrument: "INDEX",
          fromDate: fmt(from), toDate: fmt(to),
        }),
      }).then(r => r.json());
      if (res?.error) throw new Error(res.error);
      const bars = (res?.timestamp ?? []).length;
      setTestStatus("ok");
      setTestMsg(`Connected — ${bars} bar${bars !== 1 ? "s" : ""} returned`);
    } catch (e: any) {
      setTestStatus("fail");
      setTestMsg(e.message ?? "Connection failed");
    }
  }, [testAccountId, accounts]);

  const handleClearLogs = useCallback(async () => {
    setClearing(true); setClearDone(null); setConfirmClear(false);
    try {
      const n = await clearAllTradeLogs();
      setClearDone(`${n} log${n !== 1 ? "s" : ""} deleted`);
    } finally {
      setClearing(false);
    }
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-muted-foreground gap-2 text-sm">
      <Loader2 className="h-5 w-5 animate-spin" />Loading settings…
    </div>
  );
  if (loadErr) return (
    <div className="flex items-center justify-center h-64 gap-2 text-red-400 text-sm">
      <AlertCircle className="h-5 w-5" />{loadErr}
    </div>
  );

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto flex flex-col gap-5">

      {/* Header */}
      <div className="flex items-center gap-3 flex-shrink-0">
        <Settings className="h-5 w-5 text-primary" />
        <div>
          <h1 className="text-lg font-semibold leading-none">Settings</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Trading defaults · Risk controls · Account groups · Notifications
          </p>
        </div>
      </div>

      {/* ── Trading Defaults ── */}
      <Card className="glass">
        <SectionHeader
          icon={TrendingUp}
          title="Trading Defaults"
          description="Pre-fill values used across Backtest, Signal Builder, and Deploy pages"
        />
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <Label>Default Index</Label>
              <select value={settings.defaultIndex}
                onChange={e => update("trading", "defaultIndex", e.target.value as typeof settings.defaultIndex)}
                className={sel}>
                <option value="NIFTY">NIFTY</option>
                <option value="BANKNIFTY">BANKNIFTY</option>
                <option value="SENSEX">SENSEX</option>
              </select>
            </div>
            <div>
              <Label>Option Type</Label>
              <select value={settings.defaultOptionType}
                onChange={e => update("trading", "defaultOptionType", e.target.value as "CE" | "PE")}
                className={sel}>
                <option value="CE">CE (Call)</option>
                <option value="PE">PE (Put)</option>
              </select>
            </div>
            <div>
              <Label>Expiry Cycle</Label>
              <select value={settings.defaultExpiry}
                onChange={e => update("trading", "defaultExpiry", e.target.value as "WEEK" | "MONTH")}
                className={sel}>
                <option value="WEEK">Weekly</option>
                <option value="MONTH">Monthly</option>
              </select>
            </div>
            <div>
              <Label>Default Strike</Label>
              <select value={settings.defaultStrike}
                onChange={e => update("trading", "defaultStrike", e.target.value)}
                className={sel}>
                {["ATM-3","ATM-2","ATM-1","ATM","ATM+1","ATM+2","ATM+3"].map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <Label>Default Lots</Label>
              <input type="number" min={1} max={500} value={settings.defaultLots}
                onChange={e => update("trading", "defaultLots", +e.target.value)}
                className={inp} />
            </div>
            <div>
              <Label>Intraday Square-off Time</Label>
              <input type="time" value={settings.intradaySquareOffTime}
                onChange={e => update("trading", "intradaySquareOffTime", e.target.value)}
                className={inp} />
            </div>
          </div>
          <SaveBar
            dirty={!!dirty.trading} saving={!!saving.trading} saved={!!saved.trading}
            onSave={() => handleSave("trading")}
          />
        </CardContent>
      </Card>

      {/* ── Risk Controls ── */}
      <Card className="glass">
        <SectionHeader
          icon={Shield}
          title="Risk Controls"
          description="Global daily limits applied when strategies are deployed"
        />
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <Label>Max Daily Loss (₹)</Label>
              <input type="number" min={0} step={500} value={settings.maxDailyLoss}
                onChange={e => update("risk", "maxDailyLoss", +e.target.value)}
                className={inp} />
              <p className="text-[10px] text-muted-foreground mt-1">Stop all trades when hit</p>
            </div>
            <div>
              <Label>Daily Profit Target (₹)</Label>
              <input type="number" min={0} step={500} value={settings.maxDailyProfit}
                onChange={e => update("risk", "maxDailyProfit", +e.target.value)}
                className={inp} />
              <p className="text-[10px] text-muted-foreground mt-1">Square off when reached</p>
            </div>
            <div>
              <Label>Max Open Positions</Label>
              <input type="number" min={1} max={50} value={settings.maxOpenPositions}
                onChange={e => update("risk", "maxOpenPositions", +e.target.value)}
                className={inp} />
            </div>
          </div>
          <div className="rounded-lg border border-border/40 px-3 divide-y divide-border/30">
            <Toggle
              checked={settings.autoSquareOff}
              onChange={v => update("risk", "autoSquareOff", v)}
              label="Auto square-off all positions at intraday square-off time"
            />
          </div>
          <SaveBar
            dirty={!!dirty.risk} saving={!!saving.risk} saved={!!saved.risk}
            onSave={() => handleSave("risk")}
          />
        </CardContent>
      </Card>

      {/* ── Account Groups ── */}
      <Card className="glass">
        <SectionHeader
          icon={Users}
          title="Account Groups"
          description="Rename groups A, B, and C with meaningful labels"
        />
        <CardContent className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            {(["A","B","C"] as const).map(g => {
              const key  = `group${g}Label` as "groupALabel" | "groupBLabel" | "groupCLabel";
              const color = g === "A" ? "text-indigo-400" : g === "B" ? "text-violet-400" : "text-pink-400";
              return (
                <div key={g}>
                  <Label>
                    <span className={cn("font-semibold", color)}>Group {g}</span>
                  </Label>
                  <input type="text" value={settings[key]} maxLength={20}
                    onChange={e => update("groups", key, e.target.value)}
                    className={inp} placeholder={`Group ${g}`} />
                </div>
              );
            })}
          </div>
          <div className="rounded-lg bg-card/60 border border-border/40 px-3 py-2.5">
            <p className="text-[10px] text-muted-foreground mb-2 uppercase tracking-wider">Preview</p>
            <div className="flex gap-2">
              <Badge className="bg-indigo-500/15 text-indigo-400 border-indigo-500/20">{settings.groupALabel || "Group A"}</Badge>
              <Badge className="bg-violet-500/15 text-violet-400 border-violet-500/20">{settings.groupBLabel || "Group B"}</Badge>
              <Badge className="bg-pink-500/15 text-pink-400 border-pink-500/20">{settings.groupCLabel || "Group C"}</Badge>
            </div>
          </div>
          <SaveBar
            dirty={!!dirty.groups} saving={!!saving.groups} saved={!!saved.groups}
            onSave={() => handleSave("groups")}
          />
        </CardContent>
      </Card>

      {/* ── API Connectivity ── */}
      <Card className="glass">
        <SectionHeader
          icon={SlidersHorizontal}
          title="API Connectivity"
          description="Test your Dhan API token using a configured account"
        />
        <CardContent className="space-y-4">
          {accounts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No accounts configured.{" "}
              <a href="/accounts" className="text-primary underline underline-offset-2">Add an account</a> first.
            </p>
          ) : (
            <>
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <Label>Test with account</Label>
                  <select value={testAccountId}
                    onChange={e => { setTestAccountId(e.target.value); setTestStatus("idle"); setTestMsg(""); }}
                    className={sel}>
                    {accounts.map(a => (
                      <option key={a.id} value={a.id}>{a.name} — {a.dhanId}</option>
                    ))}
                  </select>
                </div>
                <Button variant="outline" size="sm" className="h-9 gap-2 shrink-0"
                  onClick={handleTest} disabled={testStatus === "testing"}>
                  {testStatus === "testing"
                    ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Testing…</>
                    : <><RefreshCw className="h-3.5 w-3.5" />Test</>
                  }
                </Button>
              </div>

              {testStatus !== "idle" && (
                <div className={cn(
                  "flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm",
                  testStatus === "ok"
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                    : testStatus === "fail"
                    ? "border-red-500/30 bg-red-500/10 text-red-400"
                    : "border-border/50 bg-secondary/50 text-muted-foreground"
                )}>
                  {testStatus === "ok"      && <Wifi    className="h-4 w-4 shrink-0" />}
                  {testStatus === "fail"    && <WifiOff className="h-4 w-4 shrink-0" />}
                  {testStatus === "testing" && <Loader2 className="h-4 w-4 shrink-0 animate-spin" />}
                  <span>{testMsg || "Connecting to Dhan API…"}</span>
                </div>
              )}

              {/* Account list */}
              <div className="rounded-lg border border-border/40 overflow-hidden">
                <div className="px-3 py-2 bg-card/60 border-b border-border/40">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Configured Accounts</p>
                </div>
                <div className="divide-y divide-border/30">
                  {accounts.map(a => (
                    <div key={a.id} className="flex items-center justify-between px-3 py-2.5">
                      <div>
                        <p className="text-sm font-medium">{a.name}</p>
                        <p className="text-[11px] text-muted-foreground font-mono">{a.dhanId}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {a.group !== "NONE" && (
                          <Badge className={cn(
                            "text-[10px] py-0",
                            a.group === "A" ? "bg-indigo-500/15 text-indigo-400 border-indigo-500/20"
                            : a.group === "B" ? "bg-violet-500/15 text-violet-400 border-violet-500/20"
                            : "bg-pink-500/15 text-pink-400 border-pink-500/20"
                          )}>
                            {a.group === "A" ? (settings.groupALabel || "Group A")
                              : a.group === "B" ? (settings.groupBLabel || "Group B")
                              : (settings.groupCLabel || "Group C")}
                          </Badge>
                        )}
                        <span className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium",
                          a.status === "ACTIVE" ? "bg-emerald-500/15 text-emerald-400"
                          : a.status === "ERROR" ? "bg-red-500/15 text-red-400"
                          : "bg-amber-500/15 text-amber-400"
                        )}>
                          <span className={cn("h-1.5 w-1.5 rounded-full",
                            a.status === "ACTIVE" ? "bg-emerald-400"
                            : a.status === "ERROR" ? "bg-red-400"
                            : "bg-amber-400"
                          )} />
                          {a.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* ── Notifications ── */}
      <Card className="glass">
        <SectionHeader
          icon={Bell}
          title="Notifications"
          description="Choose which events trigger in-app alerts"
        />
        <CardContent>
          <div className="rounded-lg border border-border/40 px-3 divide-y divide-border/30">
            <Toggle checked={settings.notifyTradeEntry}
              onChange={v => update("notif", "notifyTradeEntry", v)}
              label="Trade entry signal triggered" />
            <Toggle checked={settings.notifyTradeExit}
              onChange={v => update("notif", "notifyTradeExit", v)}
              label="Trade exit or square-off executed" />
            <Toggle checked={settings.notifyErrors}
              onChange={v => update("notif", "notifyErrors", v)}
              label="API errors and order failures" />
            <Toggle checked={settings.notifyDailyReport}
              onChange={v => update("notif", "notifyDailyReport", v)}
              label="Daily P&L summary at end of session" />
          </div>
          <SaveBar
            dirty={!!dirty.notif} saving={!!saving.notif} saved={!!saved.notif}
            onSave={() => handleSave("notif")}
          />
        </CardContent>
      </Card>

      {/* ── Data Management ── */}
      <Card className="glass">
        <SectionHeader
          icon={Database}
          title="Data Management"
          description="Export settings or clear stored log data"
        />
        <CardContent>
          <div className="grid sm:grid-cols-2 gap-4">

            <div className="rounded-lg border border-border/50 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Download className="h-4 w-4 text-muted-foreground" />
                <p className="text-sm font-medium">Export Settings</p>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Download your current settings as a JSON backup file.
              </p>
              <Button variant="outline" size="sm" className="w-full gap-2"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(settings, null, 2)], { type: "application/json" });
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(blob);
                  a.download = "dhan-settings.json";
                  a.click();
                }}>
                <Download className="h-3.5 w-3.5" />Download JSON
              </Button>
            </div>

            <div className="rounded-lg border border-border/50 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Trash2 className="h-4 w-4 text-muted-foreground" />
                <p className="text-sm font-medium">Clear Trade Logs</p>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Permanently delete all activity log entries from Firestore.
              </p>
              {clearDone ? (
                <p className="flex items-center gap-1.5 text-xs text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />{clearDone}
                </p>
              ) : confirmClear ? (
                <div className="flex gap-2">
                  <Button variant="destructive" size="sm" className="flex-1 gap-1.5"
                    onClick={handleClearLogs} disabled={clearing}>
                    {clearing
                      ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Clearing…</>
                      : <><Trash2 className="h-3.5 w-3.5" />Yes, clear all</>
                    }
                  </Button>
                  <Button variant="outline" size="sm" className="flex-1"
                    onClick={() => setConfirmClear(false)}>Cancel</Button>
                </div>
              ) : (
                <Button variant="outline" size="sm" className="w-full gap-2 text-red-400 hover:text-red-300 border-red-500/30 hover:border-red-500/50"
                  onClick={() => setConfirmClear(true)}>
                  <Trash2 className="h-3.5 w-3.5" />Clear All Logs
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── About ── */}
      <Card className="glass">
        <SectionHeader
          icon={Info}
          title="About"
          description="Application and environment details"
        />
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { label: "Application",  value: "Dhan Options Dashboard" },
              { label: "Stack",        value: "Next.js 14 · Firebase"  },
              { label: "Broker API",   value: "Dhan API v2"            },
              { label: "Indices",      value: "NIFTY · BANKNIFTY · SENSEX" },
              { label: "Encryption",   value: "AES-256 (client-side)"  },
              { label: "Accounts",     value: `${accounts.length} configured` },
            ].map(({ label, value }) => (
              <div key={label} className="rounded-lg bg-card/60 border border-border/40 px-3 py-2.5">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
                <p className="text-xs font-medium font-mono mt-0.5">{value}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

    </div>
  );
}
