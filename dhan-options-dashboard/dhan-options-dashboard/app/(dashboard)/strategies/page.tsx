"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Plus, Play, Pause, Square, Pencil, Trash2, Rocket,
  X, Loader2, Search, TrendingUp, TrendingDown,
  ShieldCheck, RefreshCw, CheckSquare,
} from "lucide-react";
import { useStrategies, useAccounts } from "@/lib/hooks";
import {
  addStrategy, updateStrategy, updateStrategyStatus,
  deleteStrategy, createDeployment, addTradeLog,
} from "@/lib/firestore";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";
import type { FirestoreStrategy, StrategyStatus, TradeDirection, StrategyCategory } from "@/lib/types";

// ── Types & constants ─────────────────────────────────────────────────────────

const INDICES   = ["NIFTY", "BANKNIFTY", "SENSEX"] as const;
const OPT_TYPES = ["CE", "PE", "BOTH"] as const;
const EXPIRIES  = ["Weekly", "Monthly", "Next Monthly"] as const;
const STRIKES   = ["ATM-3","ATM-2","ATM-1","ATM","ATM+1","ATM+2","ATM+3"] as const;

interface StrategyTemplate {
  label:      string;
  direction:  TradeDirection;
  category:   StrategyCategory;
  optionType: "CE" | "PE" | "BOTH";
  strike:     string;
  description: string;
}

const TEMPLATES: StrategyTemplate[] = [
  { label: "Bull Call Buy",    direction: "BUY",  category: "DIRECTIONAL", optionType: "CE",   strike: "ATM",    description: "Long ATM Call — profit when market rises" },
  { label: "Bear Put Buy",     direction: "BUY",  category: "DIRECTIONAL", optionType: "PE",   strike: "ATM",    description: "Long ATM Put — profit when market falls" },
  { label: "OTM Call Buy",     direction: "BUY",  category: "DIRECTIONAL", optionType: "CE",   strike: "ATM+1",  description: "Long OTM Call — leveraged bull bet" },
  { label: "OTM Put Buy",      direction: "BUY",  category: "DIRECTIONAL", optionType: "PE",   strike: "ATM-1",  description: "Long OTM Put — leveraged bear bet" },
  { label: "ATM CE Sell",      direction: "SELL", category: "DIRECTIONAL", optionType: "CE",   strike: "ATM",    description: "Short ATM Call — bearish/neutral premium seller" },
  { label: "ATM PE Sell",      direction: "SELL", category: "DIRECTIONAL", optionType: "PE",   strike: "ATM",    description: "Short ATM Put — bullish/neutral premium seller" },
  { label: "OTM CE Sell",      direction: "SELL", category: "SPREAD",      optionType: "CE",   strike: "ATM+1",  description: "Short OTM Call — neutral to bearish premium income" },
  { label: "OTM PE Sell",      direction: "SELL", category: "SPREAD",      optionType: "PE",   strike: "ATM-1",  description: "Short OTM Put — neutral to bullish premium income" },
  { label: "ATM Straddle Sell",direction: "SELL", category: "STRADDLE",    optionType: "BOTH", strike: "ATM",    description: "Short Straddle — profit from low volatility" },
  { label: "OTM Strangle Sell",direction: "SELL", category: "STRANGLE",    optionType: "BOTH", strike: "ATM",    description: "Short Strangle — wide premium collection" },
];

// ── Predefined Strategy Library ──────────────────────────────────────────────

interface PredefinedStrategy {
  name:           string;
  category:       StrategyCategory;
  legs:           string;
  outlook:        string;
  riskLevel:      "Low" | "Medium" | "High" | "Very High";
  maxProfit:      string;
  maxLoss:        string;
  breakeven:      string;
  bestWhen:       string;
  explanation:    string;
  example:        string;
  proTip:         string;
  template:       StrategyTemplate;
}

const STRATEGY_LIBRARY: PredefinedStrategy[] = [
  // ── DIRECTIONAL ────────────────────────────────────────────────────────
  {
    name: "Long Call (Bull Call)",
    category: "DIRECTIONAL",
    legs: "Buy 1 ATM Call",
    outlook: "Bullish",
    riskLevel: "Medium",
    maxProfit: "Unlimited",
    maxLoss: "Premium paid",
    breakeven: "Strike + Premium",
    bestWhen: "You expect a strong upward move. IV is low (cheap premium). Before events like results, RBI policy.",
    explanation: "The simplest bullish strategy. You buy a Call option, giving you the right to buy the underlying at the strike price. If the market rises above your breakeven (strike + premium), you profit. The higher it goes, the more you make. Your maximum loss is limited to the premium you paid — nothing more.",
    example: "NIFTY at 22,500. Buy 22,500 CE at ₹150. Breakeven = 22,650. If NIFTY hits 22,800 at expiry, profit = ₹150/lot (₹11,250 for 1 lot). If NIFTY stays below 22,650, you lose the premium.",
    proTip: "Pick delta 0.5-0.6 (ATM) for balanced risk/reward. Avoid far OTM calls — they're cheap but rarely profitable. Time decay (theta) works against you, so don't hold too close to expiry.",
    template: { label: "Long Call", direction: "BUY", category: "DIRECTIONAL", optionType: "CE", strike: "ATM", description: "Buy ATM Call — profit on rise" },
  },
  {
    name: "Long Put (Bear Put)",
    category: "DIRECTIONAL",
    legs: "Buy 1 ATM Put",
    outlook: "Bearish",
    riskLevel: "Medium",
    maxProfit: "Substantial (strike - premium to 0)",
    maxLoss: "Premium paid",
    breakeven: "Strike - Premium",
    bestWhen: "You expect a sharp fall. Global sell-off, negative news, breaking support levels. IV is low.",
    explanation: "The mirror of a Long Call — but for bearish bets. You buy a Put option, which profits when the market falls below the strike price minus the premium. Like insurance against a crash. Your risk is limited to the premium paid.",
    example: "NIFTY at 22,500. Buy 22,500 PE at ₹140. Breakeven = 22,360. If NIFTY drops to 22,200 at expiry, profit = ₹160/lot (₹12,000). If NIFTY stays above 22,360, you lose the premium.",
    proTip: "Put premiums spike during fear (high IV). Best to buy puts BEFORE the fear, not during. Check VIX — if VIX is above 18, puts are expensive.",
    template: { label: "Long Put", direction: "BUY", category: "DIRECTIONAL", optionType: "PE", strike: "ATM", description: "Buy ATM Put — profit on fall" },
  },

  // ── SELLING / INCOME ───────────────────────────────────────────────────
  {
    name: "Short Straddle",
    category: "STRADDLE",
    legs: "Sell 1 ATM Call + Sell 1 ATM Put",
    outlook: "Neutral (range-bound)",
    riskLevel: "Very High",
    maxProfit: "Total premium collected",
    maxLoss: "Unlimited (both sides)",
    breakeven: "Strike ± Total Premium",
    bestWhen: "Market is consolidating. IV is high (premiums are rich). No major events ahead. After a big move when market settles.",
    explanation: "The classic premium-selling strategy. You sell both ATM Call and ATM Put, collecting premium from both sides. You profit if the market stays near the strike price. The combined premium gives you a wide profit zone. However, a big move in either direction causes unlimited losses. This is the highest-income but highest-risk strategy.",
    example: "NIFTY at 22,500. Sell 22,500 CE at ₹150 + Sell 22,500 PE at ₹140. Total premium = ₹290. Breakeven = 22,210 to 22,790. If NIFTY stays in this 580-point range at expiry, you keep the full ₹290/lot (₹21,750).",
    proTip: "ALWAYS use a stop loss (2x premium). Best on Thursdays (expiry day) when theta decay is maximum. Avoid during RBI/FOMC/results weeks. Use kill-switch to auto-exit if loss exceeds limit.",
    template: { label: "Short Straddle", direction: "SELL", category: "STRADDLE", optionType: "BOTH", strike: "ATM", description: "Sell ATM Call + Put — neutral income" },
  },
  {
    name: "Short Strangle",
    category: "STRANGLE",
    legs: "Sell 1 OTM Call + Sell 1 OTM Put",
    outlook: "Neutral (wide range)",
    riskLevel: "High",
    maxProfit: "Total premium collected",
    maxLoss: "Unlimited (both sides)",
    breakeven: "Upper strike + Premium / Lower strike - Premium",
    bestWhen: "Market is range-bound with clear support/resistance. IV is elevated. You want wider safety margin than a straddle.",
    explanation: "Like a straddle but with OTM options — wider profit range but lower premium. You sell a Call above the market and a Put below, collecting premium from both. The market needs to move significantly past either strike before you lose. Popular among professional traders because of the wider margin of safety.",
    example: "NIFTY at 22,500. Sell 22,700 CE at ₹60 + Sell 22,300 PE at ₹55. Total premium = ₹115. Profit zone = 22,185 to 22,815 (630 points wide). If NIFTY stays in range, you keep ₹115/lot (₹8,625).",
    proTip: "Place strikes at max OI levels (resistance for CE, support for PE). The OI concentration acts as a natural barrier. Check the OC Analytics page for max CE/PE OI levels.",
    template: { label: "Short Strangle", direction: "SELL", category: "STRANGLE", optionType: "BOTH", strike: "ATM", description: "Sell OTM Call + Put — wide range income" },
  },

  // ── SPREADS ────────────────────────────────────────────────────────────
  {
    name: "Bull Call Spread",
    category: "SPREAD",
    legs: "Buy 1 ATM Call + Sell 1 OTM Call",
    outlook: "Moderately Bullish",
    riskLevel: "Low",
    maxProfit: "Strike difference - Net premium",
    maxLoss: "Net premium paid",
    breakeven: "Lower strike + Net premium",
    bestWhen: "You're bullish but want to reduce cost. IV is moderate. You expect a measured move up, not a breakout. Budget-friendly bullish bet.",
    explanation: "A safer version of buying a call. You buy an ATM call and simultaneously sell an OTM call to reduce cost. The sold call caps your profit but significantly reduces your premium outlay. Your risk is limited to the net premium paid. This is one of the most widely used strategies by professional traders.",
    example: "NIFTY at 22,500. Buy 22,500 CE at ₹150, Sell 22,700 CE at ₹60. Net cost = ₹90. Max profit = ₹200 - ₹90 = ₹110/lot (₹8,250) if NIFTY > 22,700. Max loss = ₹90/lot (₹6,750) if NIFTY < 22,500.",
    proTip: "Choose strikes 100-200 points apart for NIFTY. The wider the spread, the higher the potential profit but lower the probability. Best deployed 5-7 days before expiry.",
    template: { label: "Bull Call Spread", direction: "BUY", category: "SPREAD", optionType: "CE", strike: "ATM", description: "Buy ATM CE + Sell OTM CE — limited risk bull" },
  },
  {
    name: "Bear Put Spread",
    category: "SPREAD",
    legs: "Buy 1 ATM Put + Sell 1 OTM Put",
    outlook: "Moderately Bearish",
    riskLevel: "Low",
    maxProfit: "Strike difference - Net premium",
    maxLoss: "Net premium paid",
    breakeven: "Higher strike - Net premium",
    bestWhen: "You're bearish but want limited risk. After a rally that you think will reverse. Before negative events. IV is moderate.",
    explanation: "The bearish counterpart of a Bull Call Spread. You buy an ATM put and sell an OTM put to reduce cost. Profits when market falls, but profit is capped at the lower strike. Ideal when you expect a moderate decline, not a crash.",
    example: "NIFTY at 22,500. Buy 22,500 PE at ₹140, Sell 22,300 PE at ₹55. Net cost = ₹85. Max profit = ₹200 - ₹85 = ₹115/lot (₹8,625) if NIFTY < 22,300. Max loss = ₹85/lot (₹6,375) if NIFTY > 22,500.",
    proTip: "Works best when combined with OI analysis — if max PE OI is at your lower strike, the market may not fall below it, limiting your profit. Pick a lower strike below max PE OI.",
    template: { label: "Bear Put Spread", direction: "BUY", category: "SPREAD", optionType: "PE", strike: "ATM", description: "Buy ATM PE + Sell OTM PE — limited risk bear" },
  },
  {
    name: "Iron Condor",
    category: "STRANGLE",
    legs: "Sell OTM Call + Buy far OTM Call + Sell OTM Put + Buy far OTM Put",
    outlook: "Neutral (defined risk)",
    riskLevel: "Medium",
    maxProfit: "Net premium collected",
    maxLoss: "Width of wider spread - Net premium",
    breakeven: "Inner strikes ± Net premium",
    bestWhen: "Market in clear range. IV is high (rich premiums). You want strangle-like income but with defined risk. Weekly expiry strategies.",
    explanation: "The professional's range-bound strategy. It's a short strangle with protective wings — you sell an OTM call and put (like a strangle) but also buy further OTM options to cap your risk. This gives you a defined maximum loss unlike a naked strangle. The trade-off is slightly lower premium. This is the most popular strategy among consistent income traders.",
    example: "NIFTY at 22,500. Sell 22,700 CE + Buy 22,800 CE + Sell 22,300 PE + Buy 22,200 PE. Net premium = ₹65. Max profit = ₹65/lot (₹4,875). Max loss = ₹100 - ₹65 = ₹35/lot (₹2,625). Profit zone = 22,235 to 22,765.",
    proTip: "The sweet spot is 70-80% probability of profit. Place inner strikes at max OI levels. Adjust when the market moves by rolling the tested side. Close at 50% of max profit — don't be greedy.",
    template: { label: "Iron Condor", direction: "SELL", category: "STRANGLE", optionType: "BOTH", strike: "ATM", description: "Sell OTM Call+Put, Buy wings — defined risk range" },
  },

  // ── VOLATILITY ─────────────────────────────────────────────────────────
  {
    name: "Long Straddle",
    category: "STRADDLE",
    legs: "Buy 1 ATM Call + Buy 1 ATM Put",
    outlook: "Big move expected (direction unknown)",
    riskLevel: "High",
    maxProfit: "Unlimited",
    maxLoss: "Total premium paid",
    breakeven: "Strike ± Total premium",
    bestWhen: "Before major events: RBI policy, budget, election results, company results. IV is low (cheap entry). You expect a big move but don't know which direction.",
    explanation: "The opposite of a short straddle — you're BUYING both sides. You profit when the market makes a big move in either direction. The move needs to be large enough to overcome the combined premium paid. This is a volatility play — you're betting that the actual move will be larger than what the market has priced in.",
    example: "NIFTY at 22,500 before RBI policy. Buy 22,500 CE at ₹150 + Buy 22,500 PE at ₹140. Total cost = ₹290. Breakeven = 22,210 or 22,790. If NIFTY moves 400+ points in either direction, you profit.",
    proTip: "Entry timing is everything. Buy when IV is low (before the event, not after). Close as soon as you hit target — don't wait for expiry. Theta kills this strategy near expiry. Best for monthly expiry, not weekly.",
    template: { label: "Long Straddle", direction: "BUY", category: "STRADDLE", optionType: "BOTH", strike: "ATM", description: "Buy ATM Call + Put — profit on big move" },
  },

  // ── EXPIRY DAY ─────────────────────────────────────────────────────────
  {
    name: "Expiry Day Straddle Sell",
    category: "STRADDLE",
    legs: "Sell 1 ATM Call + Sell 1 ATM Put (on expiry day)",
    outlook: "Neutral — expiry day theta crush",
    riskLevel: "Very High",
    maxProfit: "Full premium (rapid theta decay)",
    maxLoss: "Unlimited",
    breakeven: "Strike ± Premium (very tight on expiry)",
    bestWhen: "On Tuesday (NIFTY expiry) or Thursday (SENSEX expiry). After 11 AM when initial volatility settles. When VIX is below 15.",
    explanation: "The most popular expiry-day strategy. On expiry day, time decay (theta) accelerates dramatically. ATM options that were worth ₹100+ in the morning can decay to ₹10-20 by 3 PM. By selling the straddle after initial hours, you capture this rapid decay. The danger is a sudden move — always use tight stop losses.",
    example: "NIFTY expiry Tuesday, 11 AM. NIFTY at 22,500. Sell 22,500 CE at ₹80 + Sell 22,500 PE at ₹75. Total premium = ₹155. By 3 PM, if NIFTY stays near 22,500, both options decay to ₹5-10. You keep ₹135-145/lot.",
    proTip: "Enter after 11 AM, not at open. Keep SL at 1.5x premium on combined position. Don't trade expiry straddle during RBI/FOMC weeks. Use the kill-switch as insurance. This is NOT a beginner strategy.",
    template: { label: "Expiry Straddle Sell", direction: "SELL", category: "STRADDLE", optionType: "BOTH", strike: "ATM", description: "Sell ATM on expiry — theta crush play" },
  },
  {
    name: "OTM Credit Spread (Weekly Income)",
    category: "SPREAD",
    legs: "Sell 1 OTM option + Buy 1 further OTM option",
    outlook: "Neutral to slightly directional",
    riskLevel: "Low",
    maxProfit: "Net premium collected",
    maxLoss: "Strike width - Premium",
    breakeven: "Short strike ± Premium",
    bestWhen: "Weekly consistent income. When you want to sell premium with defined risk. Market in a trend — sell against the trend direction (sell CE spreads in uptrend, PE spreads in downtrend).",
    explanation: "The bread-and-butter income strategy. Sell an OTM option and buy a further OTM option for protection. You collect the net premium as profit if the market doesn't reach your short strike. The bought option caps your risk. Repeat weekly for consistent income. Professional traders do 40-50 of these per month.",
    example: "NIFTY at 22,500. Sell 22,800 CE + Buy 22,900 CE. Net premium = ₹20. Max loss = ₹100 - ₹20 = ₹80. If NIFTY stays below 22,800 (which is 300 points away), you keep ₹20/lot (₹1,500) per week. That's ₹6,000/month per lot.",
    proTip: "Place short strike at max OI level. Win rate should be 70%+. Never risk more than 3x of what you collect. Size down — do many small spreads rather than one big position. Close at 80% profit, don't wait till expiry.",
    template: { label: "OTM Credit Spread", direction: "SELL", category: "SPREAD", optionType: "CE", strike: "ATM+2", description: "Sell OTM + Buy further OTM — weekly income" },
  },
];

const STATUS_COLORS: Record<StrategyStatus, string> = {
  RUNNING: "bg-emerald-500/15 text-emerald-400",
  PAUSED:  "bg-amber-500/15 text-amber-400",
  STOPPED: "bg-secondary text-muted-foreground",
  WAITING: "bg-blue-500/15 text-blue-400",
};

const CATEGORY_COLORS: Record<StrategyCategory, string> = {
  DIRECTIONAL: "bg-violet-500/15 text-violet-400",
  SPREAD:      "bg-sky-500/15 text-sky-400",
  STRADDLE:    "bg-orange-500/15 text-orange-400",
  STRANGLE:    "bg-pink-500/15 text-pink-400",
  CUSTOM:      "bg-secondary text-muted-foreground",
};

// ── Helpers ───────────────────────────────────────────────────────────────────

const emptyForm = (): Omit<FirestoreStrategy,
  "id" | "status" | "createdAt" | "updatedAt"> => ({
  name:           "",
  direction:      "BUY",
  category:       "DIRECTIONAL",
  index:          "NIFTY",
  optionType:     "CE",
  strike:         "ATM",
  expiry:         "Weekly",
  entryPremium:   0,
  targetPct:      30,
  slPct:          50,
  lotsPerAccount: 1,
  trailingSlPct:  0,
  reEntryAllowed: "NONE",
});

// ── Strategy Drawer ───────────────────────────────────────────────────────────

interface DrawerProps {
  open:         boolean;
  editing:      FirestoreStrategy | null;
  onClose:      () => void;
  onSaved:      () => void;
}

function StrategyDrawer({ open, editing, onClose, onSaved }: DrawerProps) {
  const [form,      setForm]      = useState(emptyForm);
  const [saving,    setSaving]    = useState(false);
  const [showTmpl,  setShowTmpl] = useState(!editing);

  // Reset form when drawer opens
  const initDrawer = (e: FirestoreStrategy | null) => {
    if (e) {
      setForm({
        name: e.name, direction: e.direction, category: e.category,
        index: e.index, optionType: e.optionType, strike: e.strike,
        expiry: e.expiry, entryPremium: e.entryPremium, targetPct: e.targetPct,
        slPct: e.slPct, lotsPerAccount: e.lotsPerAccount,
        trailingSlPct: e.trailingSlPct ?? 0,
        reEntryAllowed: e.reEntryAllowed ?? "NONE",
      });
      setShowTmpl(false);
    } else {
      setForm(emptyForm());
      setShowTmpl(true);
    }
  };

  // Apply whenever drawer visibility toggles
  useMemo(() => { if (open) initDrawer(editing); }, [open]);

  function applyTemplate(t: StrategyTemplate) {
    setForm(f => ({
      ...f,
      name:       t.label,
      direction:  t.direction,
      category:   t.category,
      optionType: t.optionType,
      strike:     t.strike,
      targetPct:  t.direction === "BUY" ? 50 : 30,
      slPct:      t.direction === "BUY" ? 50 : 100,
    }));
    setShowTmpl(false);
  }

  const set = <K extends keyof typeof form>(k: K, v: typeof form[K]) =>
    setForm(f => ({ ...f, [k]: v }));

  async function handleSave() {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      if (editing) {
        await updateStrategy(editing.id, form);
        addTradeLog({ accountId: "SYSTEM", accountName: "SYSTEM", type: "INFO",
          message: `Strategy '${form.name}' updated` });
      } else {
        await addStrategy(form);
        addTradeLog({ accountId: "SYSTEM", accountName: "SYSTEM", type: "SUCCESS",
          message: `New strategy '${form.name}' created (${form.direction} ${form.index} ${form.optionType})` });
      }
      onSaved();
      onClose();
    } catch (e: any) {
      addTradeLog({ accountId: "SYSTEM", accountName: "SYSTEM", type: "ERROR",
        message: `Failed to save strategy: ${e.message}` });
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      {/* Drawer */}
      <div className="fixed right-0 top-0 z-50 h-full w-full max-w-md bg-card border-l border-border flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold">{editing ? "Edit Strategy" : "New Strategy"}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">

          {/* Templates */}
          {showTmpl && !editing && (
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2">Quick Templates</p>
              <div className="grid grid-cols-2 gap-1.5">
                {TEMPLATES.map(t => (
                  <button
                    key={t.label}
                    onClick={() => applyTemplate(t)}
                    className={cn(
                      "rounded-lg border p-2.5 text-left transition-all hover:border-primary/40 hover:bg-primary/5",
                      t.direction === "BUY" ? "border-emerald-500/20" : "border-red-500/20"
                    )}
                  >
                    <div className="flex items-center gap-1.5 mb-0.5">
                      {t.direction === "BUY"
                        ? <TrendingUp className="h-3 w-3 text-emerald-400 shrink-0" />
                        : <TrendingDown className="h-3 w-3 text-red-400 shrink-0" />
                      }
                      <span className="text-[11px] font-semibold">{t.label}</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground leading-tight">{t.description}</p>
                  </button>
                ))}
                <button
                  onClick={() => setShowTmpl(false)}
                  className="rounded-lg border border-dashed border-border p-2.5 text-left text-[11px] text-muted-foreground hover:text-foreground hover:border-border/80 transition-colors"
                >
                  + Custom Strategy
                </button>
              </div>
            </div>
          )}

          {!showTmpl && (
            <>
              {/* Name */}
              <div>
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Strategy Name</label>
                <input
                  type="text" value={form.name} placeholder="e.g. Weekly NIFTY Bull Call"
                  onChange={e => set("name", e.target.value)}
                  className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              {/* Direction */}
              <div>
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Direction</label>
                <div className="flex rounded-lg border border-border overflow-hidden">
                  {(["BUY", "SELL"] as TradeDirection[]).map(d => (
                    <button
                      key={d}
                      onClick={() => set("direction", d)}
                      className={cn(
                        "flex-1 py-2 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5",
                        form.direction === d
                          ? d === "BUY"
                            ? "bg-emerald-600 text-white"
                            : "bg-red-600 text-white"
                          : "text-muted-foreground hover:bg-accent"
                      )}
                    >
                      {d === "BUY"
                        ? <TrendingUp className="h-3.5 w-3.5" />
                        : <TrendingDown className="h-3.5 w-3.5" />
                      }
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              {/* Category */}
              <div>
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Category</label>
                <div className="flex flex-wrap gap-1">
                  {(["DIRECTIONAL","SPREAD","STRADDLE","STRANGLE","CUSTOM"] as StrategyCategory[]).map(c => (
                    <button
                      key={c}
                      onClick={() => set("category", c)}
                      className={cn(
                        "rounded px-2.5 py-1 text-[10px] font-medium transition-colors",
                        form.category === c
                          ? "bg-primary/20 text-primary border border-primary/30"
                          : "bg-secondary text-muted-foreground hover:text-foreground"
                      )}
                    >{c}</button>
                  ))}
                </div>
              </div>

              {/* Index */}
              <div>
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Index</label>
                <div className="flex rounded-lg border border-border overflow-hidden">
                  {INDICES.map(idx => (
                    <button key={idx} onClick={() => set("index", idx)}
                      className={cn(
                        "flex-1 py-2 text-xs font-medium transition-colors",
                        form.index === idx ? "bg-primary/20 text-primary" : "text-muted-foreground hover:bg-accent"
                      )}
                    >{idx}</button>
                  ))}
                </div>
              </div>

              {/* Option Type */}
              <div>
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Option Type</label>
                <div className="flex rounded-lg border border-border overflow-hidden">
                  {OPT_TYPES.map(t => (
                    <button key={t} onClick={() => set("optionType", t)}
                      className={cn(
                        "flex-1 py-2 text-xs font-semibold transition-colors",
                        form.optionType === t
                          ? t === "CE" ? "bg-blue-600 text-white" : t === "PE" ? "bg-red-600 text-white" : "bg-violet-600 text-white"
                          : "text-muted-foreground hover:bg-accent"
                      )}
                    >{t}</button>
                  ))}
                </div>
              </div>

              {/* Strike & Expiry */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Strike</label>
                  <select value={form.strike} onChange={e => set("strike", e.target.value)}
                    className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    {STRIKES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Expiry</label>
                  <select value={form.expiry} onChange={e => set("expiry", e.target.value)}
                    className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    {EXPIRIES.map(e => <option key={e} value={e}>{e}</option>)}
                  </select>
                </div>
              </div>

              {/* Entry Premium */}
              <div>
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Entry Premium (₹)</label>
                <input
                  type="number" value={form.entryPremium} min={0} step={0.5}
                  onChange={e => set("entryPremium", +e.target.value)}
                  className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              {/* Target % and SL % */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">
                    Target % <span className="text-emerald-400">↑</span>
                  </label>
                  <input
                    type="number" value={form.targetPct} min={1} max={500} step={5}
                    onChange={e => set("targetPct", +e.target.value)}
                    className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">
                    Stop Loss % <span className="text-red-400">↓</span>
                  </label>
                  <input
                    type="number" value={form.slPct} min={1} max={100} step={5}
                    onChange={e => set("slPct", +e.target.value)}
                    className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>

              {/* Lots & Trailing SL */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Lots / Account</label>
                  <input
                    type="number" value={form.lotsPerAccount} min={1} max={100}
                    onChange={e => set("lotsPerAccount", +e.target.value)}
                    className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Trailing SL %</label>
                  <input
                    type="number" value={form.trailingSlPct} min={0} max={100} step={5}
                    placeholder="0 = off"
                    onChange={e => set("trailingSlPct", +e.target.value)}
                    className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>

              {/* Re-entry */}
              <div>
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Re-entry after SL hit</label>
                <div className="flex gap-1">
                  {(["NONE","ONCE","TWICE"] as const).map(r => (
                    <button
                      key={r}
                      onClick={() => set("reEntryAllowed", r)}
                      className={cn(
                        "rounded px-3 py-1.5 text-[10px] font-medium transition-colors",
                        form.reEntryAllowed === r
                          ? "bg-primary/20 text-primary border border-primary/30"
                          : "bg-secondary text-muted-foreground hover:text-foreground"
                      )}
                    >{r}</button>
                  ))}
                </div>
              </div>

              {/* Summary card */}
              <div className="rounded-lg bg-secondary/60 border border-border/50 p-3 space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">P&L at target</span>
                  <span className="text-emerald-400 font-medium font-mono">
                    ₹{form.entryPremium
                      ? ((form.entryPremium * form.targetPct) / 100).toFixed(2)
                      : "—"} / lot
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">P&L at SL</span>
                  <span className="text-red-400 font-medium font-mono">
                    −₹{form.entryPremium
                      ? ((form.entryPremium * form.slPct) / 100).toFixed(2)
                      : "—"} / lot
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Risk:Reward</span>
                  <span className="font-medium">
                    {form.slPct ? `1 : ${(form.targetPct / form.slPct).toFixed(2)}` : "—"}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        {!showTmpl && (
          <div className="p-4 border-t border-border flex gap-2">
            <Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
            <Button
              className="flex-1 gap-2"
              onClick={handleSave}
              disabled={saving || !form.name.trim()}
            >
              {saving
                ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Saving…</>
                : <><ShieldCheck className="h-3.5 w-3.5" />{editing ? "Update" : "Create"}</>
              }
            </Button>
          </div>
        )}
      </div>
    </>
  );
}

// ── Deploy Modal ──────────────────────────────────────────────────────────────

interface DeployModalProps {
  strategy: FirestoreStrategy | null;
  onClose:  () => void;
}

function DeployModal({ strategy, onClose }: DeployModalProps) {
  const { accounts } = useAccounts();
  const { user }     = useAuth();

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(accounts.map(a => a.id)));
  const [lots,        setLots]        = useState(1);
  const [maxCapital,  setMaxCapital]  = useState(50000);
  const [maxLoss,     setMaxLoss]     = useState(5000);
  const [squareOff,   setSquareOff]   = useState("15:15");
  const [deploying,   setDeploying]   = useState(false);
  const [done,        setDone]        = useState(false);

  // Re-init when strategy changes
  useMemo(() => {
    setSelectedIds(new Set(accounts.map(a => a.id)));
    setDone(false);
  }, [strategy?.id, accounts.length]);

  if (!strategy) return null;

  const targetAccounts = accounts.filter(a => selectedIds.has(a.id));

  async function handleDeploy() {
    if (!user || targetAccounts.length === 0) return;
    setDeploying(true);
    try {
      await createDeployment({
        strategyId:  strategy.id,
        accountIds:  targetAccounts.map(a => a.id),
        deployedBy:  user.uid,
        riskConfig: {
          lotMultiplier:        lots,
          maxCapitalPerAccount: maxCapital,
          maxLossPerAccount:    maxLoss,
          maxProfitPerAccount:  maxCapital * 0.5,
          squareOffTime:        squareOff,
          trailingSlPct:        strategy.trailingSlPct ?? 0,
          reEntryAllowed:       strategy.reEntryAllowed ?? "NONE",
        },
      });
      await updateStrategyStatus(strategy.id, "RUNNING");
      addTradeLog({
        accountId: "ALL", accountName: "ALL",
        strategyId: strategy.id, strategy: strategy.name,
        type: "SUCCESS",
        message: `Strategy '${strategy.name}' deployed to ${targetAccounts.length} account${targetAccounts.length !== 1 ? "s" : ""} · lots×${lots} · SL ₹${maxLoss}/acc`,
      });
      setDone(true);
      setTimeout(onClose, 1500);
    } catch (e: any) {
      addTradeLog({
        accountId: "SYSTEM", accountName: "SYSTEM",
        strategyId: strategy.id, strategy: strategy.name,
        type: "ERROR", message: `Deploy failed: ${e.message}`,
      });
    } finally {
      setDeploying(false);
    }
  }

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-card border border-border rounded-xl w-full max-w-md shadow-2xl">

          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <div>
              <h2 className="text-sm font-semibold">Deploy Strategy</h2>
              <p className="text-[11px] text-muted-foreground mt-0.5">{strategy.name}</p>
            </div>
            <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-5 space-y-4">
            {/* Account selection */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider">
                  Deploy to accounts ({selectedIds.size}/{accounts.length})
                </label>
                <button
                  className="text-[10px] text-primary hover:underline"
                  onClick={() => setSelectedIds(
                    selectedIds.size === accounts.length
                      ? new Set()
                      : new Set(accounts.map(a => a.id))
                  )}
                >
                  {selectedIds.size === accounts.length ? "Deselect all" : "Select all"}
                </button>
              </div>
              <div className="space-y-1 max-h-40 overflow-y-auto rounded-lg border border-border p-2 bg-secondary/40">
                {accounts.map(a => (
                  <label key={a.id} className="flex items-center gap-2.5 cursor-pointer group py-0.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(a.id)}
                      onChange={e => {
                        const s = new Set(selectedIds);
                        e.target.checked ? s.add(a.id) : s.delete(a.id);
                        setSelectedIds(s);
                      }}
                    />
                    <span className="text-[11px] font-medium group-hover:text-foreground transition-colors flex-1">
                      {a.name}
                    </span>
                    <span className={cn(
                      "text-[9px] rounded px-1.5 py-0.5",
                      a.status === "ACTIVE"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-secondary text-muted-foreground"
                    )}>{a.status}</span>
                    <span className="text-[10px] text-muted-foreground">{a.dhanId}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Risk settings */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Lot Multiplier</label>
                <input type="number" value={lots} min={1} max={10}
                  onChange={e => setLots(+e.target.value)}
                  className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Max Capital/Acc</label>
                <input type="number" value={maxCapital} step={5000}
                  onChange={e => setMaxCapital(+e.target.value)}
                  className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Max Loss/Acc (₹)</label>
                <input type="number" value={maxLoss} step={500}
                  onChange={e => setMaxLoss(+e.target.value)}
                  className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Square-off Time</label>
                <input type="time" value={squareOff}
                  onChange={e => setSquareOff(e.target.value)}
                  className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>

            {/* Summary */}
            <div className="rounded-lg bg-secondary/60 border border-border/50 p-3 space-y-1.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total accounts</span>
                <span className="font-medium">{targetAccounts.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Est. capital deployed</span>
                <span className="text-blue-400 font-medium font-mono">
                  ₹{(targetAccounts.length * maxCapital).toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Max total risk</span>
                <span className="text-red-400 font-medium font-mono">
                  ₹{(targetAccounts.length * maxLoss).toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>

          <div className="px-5 pb-5 flex gap-2">
            <Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
            <Button
              className="flex-1 gap-2"
              onClick={handleDeploy}
              disabled={deploying || targetAccounts.length === 0}
              variant={done ? "profit" : "default"}
            >
              {deploying ? (
                <><Loader2 className="h-3.5 w-3.5 animate-spin" />Deploying…</>
              ) : done ? (
                <><ShieldCheck className="h-3.5 w-3.5" />Deployed!</>
              ) : (
                <><Rocket className="h-3.5 w-3.5" />Deploy to {targetAccounts.length} Accounts</>
              )}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function StrategiesPage() {
  const { strategies, loading } = useStrategies();
  const [drawerOpen,  setDrawerOpen]  = useState(false);
  const [editing,     setEditing]     = useState<FirestoreStrategy | null>(null);
  const [deploying,   setDeploying]   = useState<FirestoreStrategy | null>(null);
  const [search,      setSearch]      = useState("");
  const [statusFilter, setStatusFilter] = useState<StrategyStatus | "ALL">("ALL");
  const [dirFilter,   setDirFilter]   = useState<TradeDirection | "ALL">("ALL");
  const [deletingId,  setDeletingId]  = useState<string | null>(null);
  const [togglingId,  setTogglingId]  = useState<string | null>(null);

  // ── Stats ──────────────────────────────────────────────────────────────────

  const counts = useMemo(() => {
    const c = { RUNNING: 0, PAUSED: 0, STOPPED: 0, WAITING: 0 };
    strategies.forEach(s => c[s.status]++);
    return c;
  }, [strategies]);

  // ── Filtered list ──────────────────────────────────────────────────────────

  const filtered = useMemo(() => {
    return strategies.filter(s => {
      if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
      if (dirFilter    !== "ALL" && s.direction !== dirFilter)  return false;
      if (search) {
        const q = search.toLowerCase();
        return s.name.toLowerCase().includes(q) ||
               s.index.toLowerCase().includes(q) ||
               s.category.toLowerCase().includes(q);
      }
      return true;
    });
  }, [strategies, statusFilter, dirFilter, search]);

  // ── Actions ────────────────────────────────────────────────────────────────

  async function handleToggle(s: FirestoreStrategy) {
    setTogglingId(s.id);
    const next: StrategyStatus = s.status === "RUNNING" ? "PAUSED" : "RUNNING";
    try {
      await updateStrategyStatus(s.id, next);
      addTradeLog({
        accountId: "SYSTEM", accountName: "SYSTEM",
        strategyId: s.id, strategy: s.name,
        type: next === "RUNNING" ? "SUCCESS" : "INFO",
        message: `Strategy '${s.name}' ${next === "RUNNING" ? "resumed" : "paused"}`,
      });
    } finally {
      setTogglingId(null);
    }
  }

  async function handleStop(s: FirestoreStrategy) {
    setTogglingId(s.id);
    try {
      await updateStrategyStatus(s.id, "STOPPED");
      addTradeLog({
        accountId: "SYSTEM", accountName: "SYSTEM",
        strategyId: s.id, strategy: s.name,
        type: "WARNING", message: `Strategy '${s.name}' stopped`,
      });
    } finally {
      setTogglingId(null);
    }
  }

  async function handleDelete(s: FirestoreStrategy) {
    setDeletingId(s.id);
    try {
      await deleteStrategy(s.id);
      addTradeLog({
        accountId: "SYSTEM", accountName: "SYSTEM",
        type: "WARNING", message: `Strategy '${s.name}' deleted`,
      });
    } finally {
      setDeletingId(null);
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="p-4 md:p-6 space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Strategy Builder</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Create, manage and deploy option buying & selling strategies
          </p>
        </div>
        <Button
          className="gap-2 text-xs h-8"
          onClick={() => { setEditing(null); setDrawerOpen(true); }}
        >
          <Plus className="h-3.5 w-3.5" /> New Strategy
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: "Total",   value: strategies.length, color: "text-foreground" },
          { label: "Running", value: counts.RUNNING,    color: "text-emerald-400" },
          { label: "Waiting", value: counts.WAITING,    color: "text-blue-400"    },
          { label: "Paused",  value: counts.PAUSED,     color: "text-amber-400"   },
          { label: "Stopped", value: counts.STOPPED,    color: "text-muted-foreground" },
        ].map(({ label, value, color }) => (
          <Card key={label} className="glass">
            <CardContent className="p-3">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</p>
              <p className={cn("text-2xl font-bold font-mono mt-0.5", color)}>{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Status filter */}
        <div className="flex items-center gap-1 rounded-lg border border-border p-0.5">
          {(["ALL","RUNNING","WAITING","PAUSED","STOPPED"] as const).map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={cn(
                "rounded px-2.5 py-1 text-[10px] font-medium transition-colors",
                statusFilter === s
                  ? "bg-primary/20 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >{s}</button>
          ))}
        </div>

        {/* Direction filter */}
        <div className="flex items-center gap-1 rounded-lg border border-border p-0.5">
          {(["ALL","BUY","SELL"] as const).map(d => (
            <button
              key={d}
              onClick={() => setDirFilter(d)}
              className={cn(
                "rounded px-2.5 py-1 text-[10px] font-medium transition-colors",
                dirFilter === d
                  ? d === "BUY"  ? "bg-emerald-500/20 text-emerald-400"
                  : d === "SELL" ? "bg-red-500/20 text-red-400"
                  : "bg-primary/20 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >{d}</button>
          ))}
        </div>

        {/* Search */}
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
          <input
            type="text" value={search} placeholder="Search strategies…"
            onChange={e => setSearch(e.target.value)}
            className="w-full rounded-lg border border-border bg-secondary pl-7 pr-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {search || statusFilter !== "ALL" || dirFilter !== "ALL" ? (
          <span className="text-[10px] text-muted-foreground">
            {filtered.length} / {strategies.length} shown
          </span>
        ) : null}
      </div>

      {/* Table */}
      <Card className="glass">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border/50">
                  {["Strategy","Index","Dir","Type","Strike","Expiry","Entry ₹","Target","SL","Lots","Status","Actions"].map(h => (
                    <th key={h} className="px-3 py-2.5 text-left font-medium text-muted-foreground whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b border-border/20">
                      {Array.from({ length: 12 }).map((_, j) => (
                        <td key={j} className="px-3 py-3">
                          <div className="h-3 rounded bg-secondary animate-pulse" style={{ width: `${50 + Math.random() * 40}%` }} />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="px-4 py-14 text-center text-xs text-muted-foreground">
                      {strategies.length === 0
                        ? "No strategies yet. Click \"New Strategy\" to create your first one."
                        : "No strategies match the current filters."
                      }
                    </td>
                  </tr>
                ) : (
                  filtered.map((s, i) => (
                    <tr
                      key={s.id}
                      className="border-b border-border/20 hover:bg-accent/30 transition-colors"
                      style={{ animationDelay: `${i * 0.03}s` }}
                    >
                      {/* Name */}
                      <td className="px-3 py-2.5">
                        <div className="flex flex-col">
                          <span className="font-medium">{s.name}</span>
                          <span className={cn("text-[10px] mt-0.5 rounded px-1 inline-block w-fit", CATEGORY_COLORS[s.category ?? "CUSTOM"])}>
                            {s.category ?? "CUSTOM"}
                          </span>
                        </div>
                      </td>
                      {/* Index */}
                      <td className="px-3 py-2.5">
                        <Badge
                          variant={s.index === "NIFTY" ? "nifty" : s.index === "BANKNIFTY" ? "banknifty" : "sensex"}
                          className="text-[10px] px-1.5"
                        >{s.index}</Badge>
                      </td>
                      {/* Direction */}
                      <td className="px-3 py-2.5">
                        <span className={cn(
                          "rounded px-1.5 py-0.5 text-[10px] font-semibold",
                          (s.direction ?? "BUY") === "BUY"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-red-500/15 text-red-400"
                        )}>{s.direction ?? "BUY"}</span>
                      </td>
                      {/* Option Type */}
                      <td className="px-3 py-2.5">
                        <span className={cn(
                          "rounded px-1.5 py-0.5 text-[10px] font-medium",
                          s.optionType === "CE" ? "bg-blue-500/15 text-blue-400" :
                          s.optionType === "PE" ? "bg-red-500/15 text-red-400" :
                          "bg-violet-500/15 text-violet-400"
                        )}>{s.optionType}</span>
                      </td>
                      {/* Strike & Expiry */}
                      <td className="px-3 py-2.5 text-muted-foreground">{s.strike}</td>
                      <td className="px-3 py-2.5 text-muted-foreground">{s.expiry}</td>
                      {/* Metrics */}
                      <td className="px-3 py-2.5 font-mono">₹{s.entryPremium}</td>
                      <td className="px-3 py-2.5 text-emerald-400 font-mono">+{s.targetPct}%</td>
                      <td className="px-3 py-2.5 text-red-400 font-mono">−{s.slPct}%</td>
                      <td className="px-3 py-2.5 text-muted-foreground">{s.lotsPerAccount}</td>
                      {/* Status */}
                      <td className="px-3 py-2.5">
                        <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", STATUS_COLORS[s.status])}>
                          {s.status}
                        </span>
                      </td>
                      {/* Actions */}
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-0.5">
                          {/* Play/Pause */}
                          <button
                            onClick={() => handleToggle(s)}
                            disabled={s.status === "STOPPED" || togglingId === s.id}
                            title={s.status === "RUNNING" ? "Pause" : "Resume"}
                            className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30 transition-colors"
                          >
                            {togglingId === s.id
                              ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              : s.status === "RUNNING"
                                ? <Pause className="h-3.5 w-3.5 text-amber-400" />
                                : <Play className="h-3.5 w-3.5 text-emerald-400" />
                            }
                          </button>
                          {/* Stop */}
                          <button
                            onClick={() => handleStop(s)}
                            disabled={s.status === "STOPPED" || togglingId === s.id}
                            title="Stop"
                            className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-red-400 disabled:opacity-30 transition-colors"
                          >
                            <Square className="h-3.5 w-3.5 text-red-400" />
                          </button>
                          {/* Deploy */}
                          <button
                            onClick={() => setDeploying(s)}
                            title="Deploy"
                            className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-primary transition-colors"
                          >
                            <Rocket className="h-3.5 w-3.5" />
                          </button>
                          {/* Edit */}
                          <button
                            onClick={() => { setEditing(s); setDrawerOpen(true); }}
                            title="Edit"
                            className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {/* Delete */}
                          <button
                            onClick={() => handleDelete(s)}
                            disabled={deletingId === s.id}
                            title="Delete"
                            className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-red-400 disabled:opacity-30 transition-colors"
                          >
                            {deletingId === s.id
                              ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              : <Trash2 className="h-3.5 w-3.5" />
                            }
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* ── Strategy Library ──────────────────────────────────────────────── */}
      <div className="space-y-4 pt-4 border-t border-border/40">
        <div>
          <h2 className="text-base font-bold text-foreground flex items-center gap-2">
            <ShieldCheck className="h-4.5 w-4.5 text-primary" />
            Strategy Library
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Predefined battle-tested strategies with detailed explanations — click &quot;Use This&quot; to create
          </p>
        </div>

        <div className="space-y-4">
          {STRATEGY_LIBRARY.map(strat => {
            const riskColor = strat.riskLevel === "Low" ? "text-emerald-400 bg-emerald-500/15 border-emerald-500/20"
              : strat.riskLevel === "Medium" ? "text-amber-400 bg-amber-500/15 border-amber-500/20"
              : strat.riskLevel === "High" ? "text-orange-400 bg-orange-500/15 border-orange-500/20"
              : "text-red-400 bg-red-500/15 border-red-500/20";

            const outlookColor = strat.outlook.includes("Bullish") ? "text-emerald-400"
              : strat.outlook.includes("Bearish") ? "text-red-400"
              : strat.outlook.includes("Neutral") ? "text-amber-400"
              : "text-blue-400";

            return (
              <Card key={strat.name} className="glass overflow-hidden">
                <CardContent className="p-0">
                  {/* Header bar */}
                  <div className="flex items-center justify-between px-5 py-3.5 border-b border-border/30">
                    <div className="flex items-center gap-3">
                      <Badge className={cn("text-[10px]", CATEGORY_COLORS[strat.category])}>{strat.category}</Badge>
                      <h3 className="text-sm font-bold text-foreground">{strat.name}</h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={cn("rounded-full border px-2.5 py-0.5 text-[10px] font-bold", riskColor)}>
                        {strat.riskLevel} Risk
                      </span>
                      <span className={cn("text-xs font-semibold", outlookColor)}>
                        {strat.outlook}
                      </span>
                    </div>
                  </div>

                  <div className="px-5 py-4 space-y-4">
                    {/* Legs + key metrics */}
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="rounded-xl border border-border/30 bg-background/50 px-3 py-2.5">
                        <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Legs</p>
                        <p className="text-xs font-semibold text-foreground">{strat.legs}</p>
                      </div>
                      <div className="rounded-xl border border-emerald-500/15 bg-emerald-500/[0.03] px-3 py-2.5">
                        <p className="text-[9px] font-bold uppercase tracking-widest text-emerald-400/70 mb-0.5">Max Profit</p>
                        <p className="text-xs font-semibold text-emerald-400">{strat.maxProfit}</p>
                      </div>
                      <div className="rounded-xl border border-red-500/15 bg-red-500/[0.03] px-3 py-2.5">
                        <p className="text-[9px] font-bold uppercase tracking-widest text-red-400/70 mb-0.5">Max Loss</p>
                        <p className="text-xs font-semibold text-red-400">{strat.maxLoss}</p>
                      </div>
                      <div className="rounded-xl border border-border/30 bg-background/50 px-3 py-2.5">
                        <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Breakeven</p>
                        <p className="text-xs font-semibold text-foreground">{strat.breakeven}</p>
                      </div>
                    </div>

                    {/* Explanation */}
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1.5">How It Works</p>
                      <p className="text-xs text-muted-foreground leading-relaxed">{strat.explanation}</p>
                    </div>

                    {/* Example */}
                    <div className="rounded-xl border border-blue-500/15 bg-blue-500/[0.03] px-4 py-3">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-blue-400 mb-1.5">Example</p>
                      <p className="text-xs text-foreground/80 leading-relaxed font-mono">{strat.example}</p>
                    </div>

                    {/* When to use + Pro tip side by side */}
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="rounded-xl border border-border/30 bg-background/50 px-4 py-3">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400 mb-1.5">Best When</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{strat.bestWhen}</p>
                      </div>
                      <div className="rounded-xl border border-primary/15 bg-primary/[0.03] px-4 py-3">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1.5">Pro Tip</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{strat.proTip}</p>
                      </div>
                    </div>

                    {/* Use button */}
                    <div className="flex justify-end pt-1">
                      <Button
                        className="gap-2 text-xs h-8"
                        onClick={() => {
                          setEditing(null);
                          setDrawerOpen(true);
                          // Small delay to let drawer open then apply template
                          setTimeout(() => {
                            const el = document.querySelector(`[data-template="${strat.name}"]`);
                            if (el) (el as HTMLButtonElement).click();
                          }, 100);
                        }}
                        variant="outline"
                      >
                        <Rocket className="h-3.5 w-3.5" />
                        Use This Strategy
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Drawers & modals */}
      <StrategyDrawer
        open={drawerOpen}
        editing={editing}
        onClose={() => { setDrawerOpen(false); setEditing(null); }}
        onSaved={() => {}}
      />
      <DeployModal
        strategy={deploying}
        onClose={() => setDeploying(null)}
      />
    </div>
  );
}
