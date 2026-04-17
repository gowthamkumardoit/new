"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { TrendingUp, TrendingDown, Wifi, WifiOff, Bell, Settings, LogOut, User, ChevronDown, Sun, Moon, Monitor } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { useAccounts, useNotifications } from "@/lib/hooks";
import { useAuth } from "@/lib/auth-context";
import { getEncryptedToken } from "@/lib/firestore";
import { isMarketOpen } from "@/lib/market-hours";
import { useMarketFeed } from "@/lib/market-feed-context";

// ── Index definitions ──────────────────────────────────────────────────────────

interface IndexDef {
  secId:    string;
  name:     string;
  short:    string;
  color:    string;
  glow:     string;
  decimals: number;
}

const INDICES: IndexDef[] = [
  { secId: "13", name: "NIFTY",     short: "NIFTY",  color: "text-indigo-400",  glow: "shadow-indigo-500/20",  decimals: 2 },
  { secId: "25", name: "BANKNIFTY", short: "BNKN",   color: "text-violet-400",  glow: "shadow-violet-500/20",  decimals: 2 },
  { secId: "51", name: "SENSEX",    short: "SENSEX", color: "text-pink-400",    glow: "shadow-pink-500/20",    decimals: 2 },
  { secId: "8",  name: "INDIA VIX", short: "VIX",    color: "text-amber-400",   glow: "shadow-amber-500/20",   decimals: 2 },
];

const FALLBACK: Record<string, { ltp: number; change: number; changePct: number }> = {
  "13": { ltp: 22450,  change:  124,   changePct:  0.56 },
  "25": { ltp: 48120,  change:  -87,   changePct: -0.18 },
  "51": { ltp: 73880,  change:  312,   changePct:  0.42 },
  "8":  { ltp:  13.45, change: -0.22,  changePct: -1.61 },
};

// ── Hook: market quotes ───────────────────────────────────────────────────────

function useMarketQuotes() {
  const { accounts } = useAccounts();
  const [quotes,    setQuotes]    = useState(FALLBACK);
  const [connected, setConnected] = useState<"idle" | "ok" | "error">("idle");
  const timerRef                  = useRef<ReturnType<typeof setInterval> | null>(null);
  const account                   = accounts[0] ?? null;

  const fetchQuotes = useCallback(async () => {
    if (!account) return;
    try {
      const enc  = await getEncryptedToken(account.id);
      const res  = await fetch("/api/dhan/market-quote", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encryptedToken: enc, clientId: account.dhanId }),
      });
      const json = await res.json();
      if (json.error || json.status === "failure") throw new Error(json.error);

      const raw     = json.data?.IDX_I ?? {};
      const updated = { ...quotes };
      for (const idx of INDICES) {
        const entry = raw[idx.secId];
        if (!entry) continue;
        const ltp       = entry.last_price as number;
        const prevClose = (entry.ohlc?.close ?? ltp) as number;
        const change    = +(ltp - prevClose).toFixed(idx.decimals);
        updated[idx.secId] = {
          ltp, change,
          changePct: prevClose ? +((change / prevClose) * 100).toFixed(2) : 0,
        };
      }
      setQuotes(updated);
      setConnected("ok");
    } catch {
      setConnected("error");
    }
  }, [account?.id]);

  useEffect(() => {
    if (!account) return;
    fetchQuotes();
    timerRef.current = setInterval(() => {
      if (isMarketOpen()) fetchQuotes();
    }, 5000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [account?.id, fetchQuotes]);

  return { quotes, connected };
}

// ── User dropdown ─────────────────────────────────────────────────────────────

function UserMenu() {
  const { user, signOut } = useAuth();
  const router            = useRouter();
  const [open, setOpen]   = useState(false);
  const ref               = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSignOut = async () => {
    setOpen(false);
    await signOut();
    router.replace("/");
  };

  const email   = user?.email ?? "user@dhan.co";
  const initial = email[0].toUpperCase();

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className={cn(
          "flex items-center gap-2 rounded-xl px-2.5 py-1.5 transition-all",
          "border border-border/50 hover:border-primary/40 hover:bg-primary/5",
          open && "border-primary/40 bg-primary/5",
        )}
      >
        {/* Avatar */}
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/20 text-xs font-bold text-primary">
          {initial}
        </span>
        <span className="hidden sm:block max-w-[120px] truncate text-xs text-muted-foreground">
          {email}
        </span>
        <ChevronDown className={cn("h-3 w-3 text-muted-foreground transition-transform duration-200", open && "rotate-180")} />
      </button>

      {/* Dropdown */}
      {open && (
        <div className={cn(
          "absolute right-0 top-full mt-2 w-56 z-50",
          "rounded-xl border border-border/60 bg-card shadow-xl shadow-black/20",
          "animate-in fade-in-0 slide-in-from-top-2 duration-150",
        )}>
          {/* User info */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-border/40">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/20 text-base font-bold text-primary">
              {initial}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">{email}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">Administrator</p>
            </div>
          </div>

          {/* Links */}
          <div className="p-1.5 space-y-0.5">
            <Link href="/settings" onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-colors">
              <Settings className="h-3.5 w-3.5" />
              Settings
            </Link>
            <button
              onClick={handleSignOut}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 transition-colors">
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Topbar ────────────────────────────────────────────────────────────────────

function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="h-8 w-8" />;

  const next = theme === "dark" ? "light" : theme === "light" ? "system" : "dark";
  const Icon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  const label = theme === "dark" ? "Dark" : theme === "light" ? "Light" : "System";

  return (
    <button
      onClick={() => setTheme(next)}
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-xl border transition-all",
        "border-border/30 hover:border-border/60 hover:bg-accent",
      )}
      title={`Theme: ${label} — click to switch`}
    >
      <Icon className="h-4 w-4 text-muted-foreground" />
    </button>
  );
}

export function Topbar() {
  const { quotes, connected } = useMarketQuotes();
  const { unreadCount }       = useNotifications();
  const { connected: wsConnected } = useMarketFeed();
  const [time, setTime]       = useState({ hms: "", date: "" });
  const [marketOpen, setMarketOpen] = useState(false);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setMarketOpen(isMarketOpen());
      setTime({
        hms:  now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        date: now.toLocaleDateString("en-IN",  { day: "numeric", month: "short" }),
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b border-border/40 bg-background/80 backdrop-blur-2xl shadow-[0_1px_3px_rgba(0,0,0,0.08)]">
      <div className="flex h-14 items-center gap-3 px-4">

        {/* ── Logo ── */}
        <Link href="/dashboard" className="flex items-center gap-2.5 shrink-0 group">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 border border-primary/25 group-hover:border-primary/50 transition-colors">
            <span className="text-sm font-extrabold text-primary">T</span>
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-primary opacity-60 blur-[2px]" />
          </div>
          <div className="hidden md:block">
            <span className="text-sm font-bold tracking-tight">
              Thiran<span className="bg-gradient-to-r from-primary to-emerald-300 bg-clip-text text-transparent">Algo</span>
            </span>
            <span className="ml-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">Pro</span>
          </div>
        </Link>

        <div className="h-6 w-px bg-border/50 mx-1 shrink-0" />

        {/* ── Market ticker ── */}
        <div className="flex flex-1 items-center gap-1 overflow-hidden">
          {INDICES.map(idx => {
            const q    = quotes[idx.secId];
            if (!q) return null;
            const isUp = q.changePct >= 0;
            return (
              <div key={idx.secId}
                className="flex items-center gap-2 rounded-xl px-3 py-1.5 border border-border/30 bg-card/40 hover:bg-card/70 hover:border-border/60 transition-all shrink-0">
                {/* Name */}
                <span className={cn("text-[10px] font-bold uppercase tracking-wider hidden sm:block", idx.color)}>
                  {idx.short}
                </span>
                {/* Price */}
                <span className="font-mono text-sm font-semibold tabular-nums">
                  {q.ltp.toLocaleString("en-IN", {
                    minimumFractionDigits: idx.decimals,
                    maximumFractionDigits: idx.decimals,
                  })}
                </span>
                {/* Change */}
                <span className={cn(
                  "hidden lg:flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold font-mono",
                  isUp
                    ? "bg-emerald-500/10 text-emerald-400"
                    : "bg-red-500/10 text-red-400",
                )}>
                  {isUp ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
                  {isUp ? "+" : ""}{q.changePct.toFixed(2)}%
                </span>
              </div>
            );
          })}
        </div>

        {/* ── Right controls ── */}
        <div className="flex items-center gap-2 shrink-0">

          {/* Market status + time */}
          <div className="hidden md:flex items-center gap-2 rounded-xl border border-border/30 bg-card/40 px-3 py-1.5">
            <span className={cn(
              "h-1.5 w-1.5 rounded-full",
              marketOpen ? "bg-emerald-400 animate-pulse" : "bg-red-400/60",
            )} />
            <span className={cn(
              "text-[10px] font-semibold",
              marketOpen ? "text-emerald-400" : "text-muted-foreground",
            )}>
              {marketOpen ? "Market Open" : "Closed"}
            </span>
            <div className="h-3 w-px bg-border/50" />
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{time.hms}</span>
            <span className="hidden xl:block text-[10px] text-muted-foreground/60">{time.date}</span>
          </div>

          {/* Connection status */}
          <div className={cn(
            "hidden sm:flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 transition-all",
            connected === "ok"    ? "border-emerald-500/25 bg-emerald-500/5"  : "",
            connected === "error" ? "border-red-500/25 bg-red-500/5"          : "",
            connected === "idle"  ? "border-border/30 bg-card/30"             : "",
          )}>
            {connected === "error"
              ? <WifiOff className="h-3.5 w-3.5 text-red-400" />
              : <Wifi    className="h-3.5 w-3.5 text-emerald-400" />
            }
            <span className={cn(
              "text-[10px] font-medium",
              connected === "ok"    ? "text-emerald-400" : "",
              connected === "error" ? "text-red-400"     : "",
              connected === "idle"  ? "text-muted-foreground" : "",
            )}>
              {wsConnected ? "WS Live" : connected === "ok" ? "Live" : connected === "error" ? "Offline" : "Connecting…"}
            </span>
          </div>

          <div className="h-5 w-px bg-border/40" />

          {/* Theme toggle */}
          <ThemeToggle />

          {/* Notifications bell */}
          <Link href="/notifications">
            <button className={cn(
              "relative flex h-8 w-8 items-center justify-center rounded-xl border transition-all",
              unreadCount > 0
                ? "border-primary/30 bg-primary/5 hover:bg-primary/10"
                : "border-border/30 hover:border-border/60 hover:bg-accent",
            )}>
              <Bell className={cn("h-4 w-4", unreadCount > 0 ? "text-primary" : "text-muted-foreground")} />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground leading-none shadow-lg shadow-primary/30">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>
          </Link>

          {/* User menu */}
          <UserMenu />
        </div>

      </div>
    </header>
  );
}
