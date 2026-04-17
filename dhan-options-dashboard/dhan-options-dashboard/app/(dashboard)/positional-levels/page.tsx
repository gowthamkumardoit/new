"use client";

import { useState, useCallback, useMemo } from "react";
import { useAccounts } from "@/lib/hooks";
import { getEncryptedToken } from "@/lib/firestore";
import { cn } from "@/lib/utils";
import {
  RefreshCw, AlertCircle, TrendingUp, TrendingDown,
  Activity, ChevronDown, Target, Shield, BarChart3,
  ArrowUp, ArrowDown, Minus, Crosshair, Gauge, Zap,
  Calendar,
} from "lucide-react";

// ── Types & Constants ───────────────────────────────────────────────────────

type IndexKey = "NIFTY" | "BANKNIFTY" | "SENSEX";

const INDEX_META: Record<IndexKey, { label: string; secId: string; segment: string; step: number }> = {
  NIFTY:     { label: "NIFTY 50",   secId: "13", segment: "NSE_FNO", step: 50  },
  BANKNIFTY: { label: "BANK NIFTY", secId: "25", segment: "NSE_FNO", step: 100 },
  SENSEX:    { label: "SENSEX",     secId: "51", segment: "BSE_FNO", step: 100 },
};

interface PivotLevels {
  r3: number; r2: number; r1: number;
  pivot: number;
  s1: number; s2: number; s3: number;
}

interface VIXRange {
  daily:   { max: number; min: number; move: number };
  weekly:  { max: number; min: number; move: number };
  monthly: { max: number; min: number; move: number };
}

interface StrikeOI {
  strike: number;
  ceOI: number; peOI: number;
  ceClose: number; peClose: number;
  ceVolume: number; peVolume: number;
}

interface DateSnapshot {
  date: string;
  spot: number;
  strikes: Record<number, StrikeOI>;
  maxCeOIStrike: number; maxCeOI: number;
  maxPeOIStrike: number; maxPeOI: number;
  totalCeOI: number; totalPeOI: number;
}

interface PositionalZone {
  label: string;
  start: number;
  end: number;
  ph: number;    // position hurdle
  type: "BULL" | "BEAR" | "SCR" | "LU";
  color: string;
}

// ── Calculations ────────────────────────────────────────────────────────────

function calcPivots(h: number, l: number, c: number): PivotLevels {
  const pivot = (h + l + c) / 3;
  return {
    r3: Math.round((h + 2 * (pivot - l)) * 100) / 100,
    r2: Math.round((pivot + (h - l)) * 100) / 100,
    r1: Math.round((2 * pivot - l) * 100) / 100,
    pivot: Math.round(pivot * 100) / 100,
    s1: Math.round((2 * pivot - h) * 100) / 100,
    s2: Math.round((pivot - (h - l)) * 100) / 100,
    s3: Math.round((l - 2 * (h - pivot)) * 100) / 100,
  };
}

function calcVIXRange(spot: number, vix: number): VIXRange {
  const calc = (days: number) => {
    const move = Math.round(spot * (vix / 100) * Math.sqrt(days / 365));
    return { max: spot + move, min: spot - move, move };
  };
  return { daily: calc(1), weekly: calc(7), monthly: calc(33) };
}

/** Round to nearest number ending in digit 2 or 8 */
function roundTo2or8(n: number): number {
  const base = Math.floor(n / 10) * 10;
  const candidates = [base - 2, base + 2, base + 8, base + 12];
  let best = candidates[0];
  let bestDist = Math.abs(n - best);
  for (const c of candidates) {
    const dist = Math.abs(n - c);
    if (dist < bestDist) { best = c; bestDist = dist; }
  }
  return best;
}

/** 2 & 8 Rule: all 10 levels from OI range, each ending in 2 or 8 */
interface OILevels {
  raw: number[];       // 11 raw levels (0-10)
  adjusted: number[];  // 11 levels after 2 & 8 rounding
  step: number;
  range: number;
}

function calcOILevels(maxPeStrike: number, maxCeStrike: number): OILevels {
  const range = maxCeStrike - maxPeStrike;
  const step = range / 10;
  const raw: number[] = [];
  const adjusted: number[] = [];
  for (let i = 0; i <= 10; i++) {
    const val = maxPeStrike + step * i;
    raw.push(Math.round(val));
    adjusted.push(roundTo2or8(val));
  }
  return { raw, adjusted, step, range };
}

function calcPositionalZones(
  pivots: PivotLevels,
  vixRange: VIXRange,
  maxCeOIStrike: number,
  maxPeOIStrike: number,
): PositionalZone[] {
  if (!maxCeOIStrike || !maxPeOIStrike || maxCeOIStrike <= maxPeOIStrike) {
    return [
      { label: "2nd Bear Market", start: roundTo2or8(pivots.s3), end: roundTo2or8((pivots.s3 + vixRange.monthly.min) / 2), ph: roundTo2or8((pivots.s3 + pivots.s2) / 2), type: "BEAR", color: "text-red-500" },
      { label: "1st Bear Market", start: roundTo2or8(pivots.s1), end: roundTo2or8(pivots.s3), ph: roundTo2or8(pivots.s2), type: "BEAR", color: "text-red-400" },
      { label: "1st Short Covering Rally", start: roundTo2or8(pivots.pivot), end: roundTo2or8(pivots.r1), ph: roundTo2or8((pivots.pivot + pivots.r1) / 2), type: "SCR", color: "text-cyan-400" },
      { label: "1st Bull Market", start: roundTo2or8(pivots.r1), end: roundTo2or8(pivots.r2), ph: roundTo2or8((pivots.r1 + pivots.r2) / 2), type: "BULL", color: "text-emerald-400" },
    ];
  }

  const oiLv = calcOILevels(maxPeOIStrike, maxCeOIStrike);
  const a = oiLv.adjusted; // a[0]=PE strike adjusted ... a[10]=CE strike adjusted

  return [
    {
      label: "2nd Bear Market",
      start: roundTo2or8(maxPeOIStrike - oiLv.step * 0.3),
      end: roundTo2or8(maxPeOIStrike - oiLv.step * 2.7),
      ph: roundTo2or8(maxPeOIStrike - oiLv.step * 2.7),
      type: "BEAR", color: "text-red-500",
    },
    {
      label: "1st Bear Market",
      start: roundTo2or8((pivots.s1 + a[4]) / 2),
      end: a[0],
      ph: a[2],
      type: "BEAR", color: "text-red-400",
    },
    {
      label: "1st Short Covering Rally",
      start: roundTo2or8((a[5] + pivots.pivot) / 2),
      end: a[10],
      ph: roundTo2or8((a[7] + a[8]) / 2),
      type: "SCR", color: "text-cyan-400",
    },
    {
      label: "1st Bull Market",
      start: roundTo2or8(maxCeOIStrike + oiLv.step * 0.2),
      end: roundTo2or8(vixRange.monthly.max),
      ph: roundTo2or8((maxCeOIStrike + vixRange.monthly.max) / 2),
      type: "BULL", color: "text-emerald-400",
    },
  ];
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function fmtNum(n: number) {
  return n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function fmtOI(n: number) {
  if (!n) return "0";
  if (n >= 10_000_000) return `${(n / 10_000_000).toFixed(2)}Cr`;
  if (n >= 100_000) return `${(n / 100_000).toFixed(2)}L`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

// ── Visual Level Map ────────────────────────────────────────────────────────

function LevelMap({ pivots, vixRange, spot, zones, maxCeStrike, maxPeStrike }: {
  pivots: PivotLevels; vixRange: VIXRange; spot: number;
  zones: PositionalZone[]; maxCeStrike: number; maxPeStrike: number;
}) {
  // Collect all levels and sort descending
  const levels: { value: number; label: string; color: string; type: "pivot" | "vix" | "oi" | "spot" | "zone" }[] = [
    { value: pivots.r3, label: "R3", color: "text-red-400", type: "pivot" },
    { value: pivots.r2, label: "R2", color: "text-red-400", type: "pivot" },
    { value: pivots.r1, label: "R1", color: "text-amber-400", type: "pivot" },
    { value: pivots.pivot, label: "PIVOT", color: "text-blue-400", type: "pivot" },
    { value: pivots.s1, label: "S1", color: "text-amber-400", type: "pivot" },
    { value: pivots.s2, label: "S2", color: "text-emerald-400", type: "pivot" },
    { value: pivots.s3, label: "S3", color: "text-emerald-400", type: "pivot" },
    { value: vixRange.monthly.max, label: "VIX Max", color: "text-violet-400", type: "vix" },
    { value: vixRange.monthly.min, label: "VIX Min", color: "text-violet-400", type: "vix" },
    { value: vixRange.weekly.max, label: "VIX Wk+", color: "text-violet-300", type: "vix" },
    { value: vixRange.weekly.min, label: "VIX Wk-", color: "text-violet-300", type: "vix" },
    { value: spot, label: "SPOT", color: "text-amber-400", type: "spot" },
  ];

  if (maxCeStrike > 0) levels.push({ value: maxCeStrike, label: "Max CE OI", color: "text-red-400", type: "oi" });
  if (maxPeStrike > 0) levels.push({ value: maxPeStrike, label: "Max PE OI", color: "text-emerald-400", type: "oi" });

  for (const z of zones) {
    levels.push({ value: z.ph, label: `PH: ${z.label}`, color: z.color, type: "zone" });
  }

  levels.sort((a, b) => b.value - a.value);

  return (
    <div className="space-y-0.5">
      {levels.map((lv, i) => (
        <div key={`${lv.label}-${i}`} className={cn(
          "flex items-center gap-3 py-1.5 px-3 rounded-lg transition-colors",
          lv.type === "spot" ? "bg-amber-500/10 border border-amber-500/20" :
          lv.type === "oi" ? "bg-white/[0.03]" : "hover:bg-accent/30",
        )}>
          <span className={cn("w-24 text-right text-sm font-extrabold font-mono", lv.color)}>
            {fmtNum(lv.value)}
          </span>
          <div className="flex-1 h-px bg-border/30 relative">
            {lv.type === "spot" && <div className="absolute inset-0 bg-amber-400/40 h-0.5" />}
            {lv.type === "pivot" && <div className="absolute inset-0 bg-blue-400/20 h-px" style={{ borderTop: "1px dashed" }} />}
          </div>
          <span className={cn("text-xs font-semibold min-w-[140px]", lv.color)}>{lv.label}</span>
          <span className="text-[10px] text-muted-foreground w-16 text-right">
            {lv.type === "pivot" ? "Pivot" : lv.type === "vix" ? "VIX" : lv.type === "oi" ? "OI" : lv.type === "zone" ? "Zone" : ""}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── Main Page ───────────────────────────────────────────────────────────────

export default function PositionalLevelsPage() {
  const { accounts } = useAccounts();

  // Controls
  const [index, setIndex]       = useState<IndexKey>("NIFTY");
  const [error, setError]       = useState<string | null>(null);
  const [loading, setLoading]   = useState(false);

  // Manual input (fallback if API data unavailable)
  const [manualHigh, setManualHigh]   = useState(24836);
  const [manualLow, setManualLow]     = useState(24546);
  const [manualClose, setManualClose] = useState(24577);
  const [manualVIX, setManualVIX]     = useState(11.75);

  // Expiry dates for OI fetch
  const [lastExpiryDate, setLastExpiryDate] = useState("2025-08-28");
  const [firstExpiryDate, setFirstExpiryDate] = useState("2025-08-29");

  // OI snapshot data
  const [oiSnapshots, setOiSnapshots] = useState<DateSnapshot[]>([]);
  const [oiLoading, setOiLoading]     = useState(false);

  // Manual OI strike overrides (in case API returns wrong values)
  const [manualMaxCeStrike, setManualMaxCeStrike] = useState(25000);
  const [manualMaxPeStrike, setManualMaxPeStrike] = useState(24000);

  const dataAccount = useMemo(() => accounts[0] ?? null, [accounts]);

  // ── Computed Levels ───────────────────────────────────────────────────────

  const pivots = useMemo(() => calcPivots(manualHigh, manualLow, manualClose), [manualHigh, manualLow, manualClose]);
  const vixRange = useMemo(() => calcVIXRange(manualClose, manualVIX), [manualClose, manualVIX]);

  // OI data from snapshots
  const firstDayOI = useMemo(() => {
    if (oiSnapshots.length === 0) return null;
    // Use the last snapshot (first day of new expiry)
    return oiSnapshots[oiSnapshots.length - 1];
  }, [oiSnapshots]);

  const lastDayOI = useMemo(() => {
    if (oiSnapshots.length < 2) return null;
    return oiSnapshots[0];
  }, [oiSnapshots]);

  // Use manual overrides if set, otherwise use fetched OI data
  const maxCeStrike = manualMaxCeStrike > 0 ? manualMaxCeStrike : (firstDayOI?.maxCeOIStrike ?? 0);
  const maxPeStrike = manualMaxPeStrike > 0 ? manualMaxPeStrike : (firstDayOI?.maxPeOIStrike ?? 0);

  const zones = useMemo(
    () => calcPositionalZones(pivots, vixRange, maxCeStrike, maxPeStrike),
    [pivots, vixRange, maxCeStrike, maxPeStrike],
  );

  const oiLevels = useMemo(
    () => maxCeStrike > maxPeStrike ? calcOILevels(maxPeStrike, maxCeStrike) : null,
    [maxCeStrike, maxPeStrike],
  );

  // Monthly bias
  const monthlyBias = useMemo(() => {
    const closeVsPivot = manualClose >= pivots.pivot ? "ABOVE" : "BELOW";
    const oiDirection = firstDayOI
      ? (firstDayOI.totalPeOI > firstDayOI.totalCeOI ? "+VE" : "-VE")
      : null;

    let bias: "STRONG_BULL" | "MILD_BULL" | "RANGE" | "MILD_BEAR" | "STRONG_BEAR" = "RANGE";
    if (closeVsPivot === "ABOVE" && oiDirection === "+VE") bias = "STRONG_BULL";
    else if (closeVsPivot === "ABOVE") bias = "MILD_BULL";
    else if (closeVsPivot === "BELOW" && oiDirection === "-VE") bias = "STRONG_BEAR";
    else if (closeVsPivot === "BELOW") bias = "MILD_BEAR";

    return { bias, closeVsPivot, oiDirection };
  }, [manualClose, pivots, firstDayOI]);

  // PCR from OI
  const pcr = firstDayOI && firstDayOI.totalCeOI > 0
    ? (firstDayOI.totalPeOI / firstDayOI.totalCeOI).toFixed(3)
    : "—";

  // ── Fetch OI Snapshot ─────────────────────────────────────────────────────

  const fetchOISnapshot = useCallback(async () => {
    if (!dataAccount) { setError("No account found"); return; }
    setOiLoading(true);
    setError(null);
    try {
      const enc = await getEncryptedToken(dataAccount.id);
      // toDate needs to be day after firstExpiryDate (non-inclusive)
      const toDate = new Date(firstExpiryDate + "T00:00:00");
      toDate.setDate(toDate.getDate() + 1);
      const toDateStr = toDate.toISOString().slice(0, 10);

      const res = await fetch("/api/dhan/oi-snapshot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          encryptedToken: enc,
          clientId: dataAccount.dhanId,
          securityId: INDEX_META[index].secId,
          exchangeSegment: INDEX_META[index].segment,
          instrument: "OPTIDX",
          expiryFlag: "MONTH",
          fromDate: lastExpiryDate,
          toDate: toDateStr,
          strikeRange: 10,
        }),
      });

      const json = await res.json();
      if (json.error) throw new Error(json.error);

      console.log("OI Snapshot response:", json);
      console.log("Meta:", json.meta);
      console.log("Snapshots:", json.snapshots?.length, "dates found");

      if (!json.snapshots?.length) {
        throw new Error(`No OI data found for ${lastExpiryDate} to ${firstExpiryDate}. API returned ${json.meta?.responsesReceived ?? 0} of ${json.meta?.strikesQueried ?? 0} strikes. Check if dates are trading days.`);
      }

      setOiSnapshots(json.snapshots);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to fetch OI data");
    } finally {
      setOiLoading(false);
    }
  }, [dataAccount, index, lastExpiryDate, firstExpiryDate]);

  return (
    <div className="p-6 space-y-5 min-h-full grid-pattern">

      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
          <Crosshair className="h-5 w-5 text-primary" />
          Positional Levels
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Monthly pivot points, VIX range, OI-derived support/resistance, and positional zones
        </p>
      </div>

      {/* Controls Row 1: Index + Dates */}
      <div className="flex items-end gap-4 flex-wrap">
        <div>
          <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">Index</label>
          <div className="flex rounded-xl border border-border/50 overflow-hidden">
            {(Object.keys(INDEX_META) as IndexKey[]).map(k => (
              <button key={k} onClick={() => setIndex(k)}
                className={cn("px-3 py-2 text-sm font-medium transition-all",
                  index === k ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground")}>
                {INDEX_META[k].label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">Last Day of Prev Expiry</label>
          <input type="date" value={lastExpiryDate} onChange={e => setLastExpiryDate(e.target.value)}
            className="rounded-xl border border-border/50 bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50" />
        </div>

        <div>
          <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">First Day of New Expiry</label>
          <input type="date" value={firstExpiryDate} onChange={e => setFirstExpiryDate(e.target.value)}
            className="rounded-xl border border-border/50 bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50" />
        </div>

        <button onClick={fetchOISnapshot} disabled={oiLoading || !dataAccount}
          className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white transition-all hover:shadow-lg hover:-translate-y-0.5 disabled:opacity-40"
          style={{ background: "linear-gradient(135deg, hsl(190,80%,45%), hsl(210,80%,40%))" }}>
          {oiLoading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <BarChart3 className="h-4 w-4" />}
          {oiLoading ? "Fetching 42 strikes..." : "Fetch OI Data"}
        </button>
        {oiLoading && (
          <p className="text-[10px] text-muted-foreground animate-pulse">
            Fetching OI for 21 strikes (CE + PE) in batches... this takes 15-30 seconds
          </p>
        )}
      </div>

      {/* Controls Row 2: Manual H/L/C + VIX */}
      <div className="rounded-2xl border border-border/50 bg-card p-5">
        <h3 className="text-xs font-bold text-foreground uppercase tracking-widest mb-3 flex items-center gap-2">
          <Calendar className="h-3.5 w-3.5 text-primary" /> Expiry Transition Data (2-Day Combined H/L/C + VIX)
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="space-y-1">
            <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">High</label>
            <input type="number" value={manualHigh} onChange={e => setManualHigh(Number(e.target.value))}
              className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:border-primary/50" />
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Low</label>
            <input type="number" value={manualLow} onChange={e => setManualLow(Number(e.target.value))}
              className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:border-primary/50" />
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Close</label>
            <input type="number" value={manualClose} onChange={e => setManualClose(Number(e.target.value))}
              className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:border-primary/50" />
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">India VIX</label>
            <input type="number" value={manualVIX} step={0.25} onChange={e => setManualVIX(Number(e.target.value))}
              className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:border-primary/50" />
          </div>
        </div>

        {/* OI Strike inputs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 pt-3 border-t border-border/20">
          <div className="space-y-1">
            <label className="text-[9px] font-bold uppercase tracking-wider text-red-400/70">Max CE OI Strike (Resistance)</label>
            <input type="number" value={manualMaxCeStrike} step={INDEX_META[index].step} onChange={e => setManualMaxCeStrike(Number(e.target.value))}
              className="w-full rounded-lg border border-red-500/20 bg-background px-3 py-2 text-sm font-mono text-red-400 focus:outline-none focus:border-red-500/50" />
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-bold uppercase tracking-wider text-emerald-400/70">Max PE OI Strike (Support)</label>
            <input type="number" value={manualMaxPeStrike} step={INDEX_META[index].step} onChange={e => setManualMaxPeStrike(Number(e.target.value))}
              className="w-full rounded-lg border border-emerald-500/20 bg-background px-3 py-2 text-sm font-mono text-emerald-400 focus:outline-none focus:border-emerald-500/50" />
          </div>
          <div className="space-y-1 col-span-2">
            <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">OI Range (2 & 8 Rule)</label>
            <div className="rounded-lg border border-border/30 bg-accent/20 px-3 py-2 text-sm font-mono">
              <span className="text-emerald-400">{manualMaxPeStrike}</span>
              <span className="text-muted-foreground"> → </span>
              <span className="text-red-400">{manualMaxCeStrike}</span>
              <span className="text-muted-foreground"> = </span>
              <span className="text-foreground font-bold">{maxCeStrike > maxPeStrike ? maxCeStrike - maxPeStrike : 0} pts</span>
              <span className="text-muted-foreground"> | Step: </span>
              <span className="text-violet-400 font-bold">{maxCeStrike > maxPeStrike ? Math.round((maxCeStrike - maxPeStrike) / 10) : 0} pts</span>
            </div>
          </div>
        </div>

        <p className="text-[9px] text-muted-foreground/50 mt-2">
          Enter combined H/L/C from expiry transition + VIX. Max CE/PE OI strikes from first day of new expiry (or fetch via button above).
        </p>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] px-5 py-4">
          <AlertCircle className="h-5 w-5 text-rose-400 shrink-0" />
          <p className="text-sm text-rose-400">{error}</p>
        </div>
      )}

      {/* ── Monthly Bias Verdict ─────────────────────────────────────── */}
      <div className={cn(
        "rounded-2xl border p-5",
        monthlyBias.bias.includes("BULL") ? "border-emerald-500/25 bg-emerald-500/[0.04]" :
        monthlyBias.bias.includes("BEAR") ? "border-red-500/25 bg-red-500/[0.04]" :
        "border-amber-500/25 bg-amber-500/[0.04]",
      )}>
        <div className="flex items-center gap-4 flex-wrap">
          <div className={cn(
            "h-12 w-12 rounded-xl flex items-center justify-center shrink-0",
            monthlyBias.bias.includes("BULL") ? "bg-emerald-500/20" :
            monthlyBias.bias.includes("BEAR") ? "bg-red-500/20" : "bg-amber-500/20",
          )}>
            {monthlyBias.bias.includes("BULL") ? <TrendingUp className="h-6 w-6 text-emerald-400" /> :
             monthlyBias.bias.includes("BEAR") ? <TrendingDown className="h-6 w-6 text-red-400" /> :
             <Activity className="h-6 w-6 text-amber-400" />}
          </div>
          <div>
            <p className={cn("text-lg font-extrabold",
              monthlyBias.bias.includes("BULL") ? "text-emerald-400" :
              monthlyBias.bias.includes("BEAR") ? "text-red-400" : "text-amber-400",
            )}>{monthlyBias.bias.replace(/_/g, " ")}</p>
            <p className="text-xs text-muted-foreground">
              Close ({fmtNum(manualClose)}) is {monthlyBias.closeVsPivot} Pivot ({fmtNum(pivots.pivot)})
              {monthlyBias.oiDirection && ` | OI Opening: ${monthlyBias.oiDirection}`}
              {firstDayOI && ` | PCR: ${pcr}`}
            </p>
          </div>

          {/* Quick stats */}
          <div className="ml-auto flex items-center gap-5">
            <div className="text-center">
              <p className="text-[9px] font-bold uppercase text-muted-foreground">VIX</p>
              <p className="text-lg font-bold font-mono text-violet-400">{manualVIX}</p>
            </div>
            <div className="text-center">
              <p className="text-[9px] font-bold uppercase text-muted-foreground">Range/Day</p>
              <p className="text-lg font-bold font-mono text-foreground">±{vixRange.daily.move}</p>
            </div>
            <div className="text-center">
              <p className="text-[9px] font-bold uppercase text-muted-foreground">Range/Month</p>
              <p className="text-lg font-bold font-mono text-foreground">±{vixRange.monthly.move}</p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Summary Cards ────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
        {[
          { label: "R3", value: fmtNum(pivots.r3), color: "text-red-400" },
          { label: "R2", value: fmtNum(pivots.r2), color: "text-red-400" },
          { label: "R1", value: fmtNum(pivots.r1), color: "text-amber-400" },
          { label: "Pivot", value: fmtNum(pivots.pivot), color: "text-blue-400" },
          { label: "S1", value: fmtNum(pivots.s1), color: "text-amber-400" },
          { label: "S2", value: fmtNum(pivots.s2), color: "text-emerald-400" },
          { label: "S3", value: fmtNum(pivots.s3), color: "text-emerald-400" },
          { label: "Close", value: fmtNum(manualClose), color: manualClose >= pivots.pivot ? "text-emerald-400" : "text-red-400" },
        ].map(c => (
          <div key={c.label} className="rounded-2xl border border-border/50 bg-card p-3">
            <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">{c.label}</p>
            <p className={cn("text-lg font-extrabold font-mono", c.color)}>{c.value}</p>
          </div>
        ))}
      </div>

      {/* ── VIX Range Table ──────────────────────────────────────────── */}
      <div className="grid md:grid-cols-3 gap-4">
        {([
          { label: "Daily Range", data: vixRange.daily, icon: Zap },
          { label: "Weekly Range", data: vixRange.weekly, icon: Activity },
          { label: "Monthly Range (33d)", data: vixRange.monthly, icon: Target },
        ] as const).map(r => (
          <div key={r.label} className="rounded-2xl border border-violet-500/20 bg-violet-500/[0.03] p-4">
            <div className="flex items-center gap-2 mb-2">
              <r.icon className="h-4 w-4 text-violet-400" />
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{r.label}</p>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[9px] text-muted-foreground">Min</p>
                <p className="text-base font-bold font-mono text-red-400">{fmtNum(r.data.min)}</p>
              </div>
              <div className="text-center">
                <p className="text-[9px] text-muted-foreground">Move</p>
                <p className="text-base font-bold font-mono text-violet-400">±{r.data.move}</p>
              </div>
              <div className="text-right">
                <p className="text-[9px] text-muted-foreground">Max</p>
                <p className="text-base font-bold font-mono text-emerald-400">{fmtNum(r.data.max)}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ── OI Snapshot Results ───────────────────────────────────────── */}
      {oiSnapshots.length > 0 && (
        <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/[0.03] p-5">
          <h3 className="text-xs font-bold text-cyan-400 uppercase tracking-widest mb-4 flex items-center gap-2">
            <BarChart3 className="h-3.5 w-3.5" /> OI Snapshot — Expiry Transition
          </h3>

          <div className="grid md:grid-cols-2 gap-4 mb-4">
            {oiSnapshots.map((snap, si) => (
              <div key={snap.date} className="rounded-xl border border-border/30 bg-card p-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-bold text-foreground">{snap.date}</p>
                  <p className="text-xs text-muted-foreground">Spot: {fmtNum(snap.spot)}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <div className="rounded-lg border border-red-500/15 bg-red-500/[0.03] p-2">
                    <p className="text-[9px] text-muted-foreground">Max CE OI (Resistance)</p>
                    <p className="text-base font-bold font-mono text-red-400">{snap.maxCeOIStrike}</p>
                    <p className="text-[10px] text-muted-foreground">{fmtOI(snap.maxCeOI)} contracts</p>
                  </div>
                  <div className="rounded-lg border border-emerald-500/15 bg-emerald-500/[0.03] p-2">
                    <p className="text-[9px] text-muted-foreground">Max PE OI (Support)</p>
                    <p className="text-base font-bold font-mono text-emerald-400">{snap.maxPeOIStrike}</p>
                    <p className="text-[10px] text-muted-foreground">{fmtOI(snap.maxPeOI)} contracts</p>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-muted-foreground">Total CE OI: <span className="text-red-400 font-mono">{fmtOI(snap.totalCeOI)}</span></span>
                  <span className="text-muted-foreground">Total PE OI: <span className="text-emerald-400 font-mono">{fmtOI(snap.totalPeOI)}</span></span>
                  <span className="text-muted-foreground">PCR: <span className={cn("font-mono font-bold", snap.totalCeOI > 0 && snap.totalPeOI / snap.totalCeOI > 1 ? "text-emerald-400" : "text-red-400")}>
                    {snap.totalCeOI > 0 ? (snap.totalPeOI / snap.totalCeOI).toFixed(3) : "—"}
                  </span></span>
                </div>

                {/* Top strikes table */}
                <details className="mt-3">
                  <summary className="text-[10px] text-muted-foreground cursor-pointer hover:text-foreground">Show all strikes</summary>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full text-[10px]">
                      <thead>
                        <tr className="border-b border-border/20">
                          <th className="py-1 px-1 text-left text-muted-foreground">Strike</th>
                          <th className="py-1 px-1 text-right text-red-400/60">CE OI</th>
                          <th className="py-1 px-1 text-right text-emerald-400/60">PE OI</th>
                          <th className="py-1 px-1 text-right text-muted-foreground">CE Price</th>
                          <th className="py-1 px-1 text-right text-muted-foreground">PE Price</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.values(snap.strikes)
                          .sort((a, b) => a.strike - b.strike)
                          .map(s => (
                            <tr key={s.strike} className={cn("border-b border-border/10",
                              s.strike === snap.maxCeOIStrike && "bg-red-500/[0.04]",
                              s.strike === snap.maxPeOIStrike && "bg-emerald-500/[0.04]",
                            )}>
                              <td className="py-1 px-1 font-mono font-semibold">{s.strike}</td>
                              <td className="py-1 px-1 text-right font-mono text-red-400">{fmtOI(s.ceOI)}</td>
                              <td className="py-1 px-1 text-right font-mono text-emerald-400">{fmtOI(s.peOI)}</td>
                              <td className="py-1 px-1 text-right font-mono text-muted-foreground">{s.ceClose.toFixed(2)}</td>
                              <td className="py-1 px-1 text-right font-mono text-muted-foreground">{s.peClose.toFixed(2)}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </div>
            ))}
          </div>

          {/* OI Change Analysis */}
          {lastDayOI && firstDayOI && (
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">OI Opening Analysis</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <p className="text-[9px] text-muted-foreground">CE OI Change</p>
                  <p className={cn("text-sm font-bold font-mono",
                    firstDayOI.totalCeOI > lastDayOI.totalCeOI ? "text-red-400" : "text-emerald-400")}>
                    {firstDayOI.totalCeOI > lastDayOI.totalCeOI ? "+" : ""}{fmtOI(firstDayOI.totalCeOI - lastDayOI.totalCeOI)}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] text-muted-foreground">PE OI Change</p>
                  <p className={cn("text-sm font-bold font-mono",
                    firstDayOI.totalPeOI > lastDayOI.totalPeOI ? "text-emerald-400" : "text-red-400")}>
                    {firstDayOI.totalPeOI > lastDayOI.totalPeOI ? "+" : ""}{fmtOI(firstDayOI.totalPeOI - lastDayOI.totalPeOI)}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] text-muted-foreground">OI Opening</p>
                  <p className={cn("text-sm font-bold",
                    firstDayOI.totalPeOI > firstDayOI.totalCeOI ? "text-emerald-400" : "text-red-400")}>
                    {firstDayOI.totalPeOI > firstDayOI.totalCeOI ? "+VE (Bullish)" : "-VE (Bearish)"}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] text-muted-foreground">OI Range</p>
                  <p className="text-sm font-bold font-mono text-foreground">
                    {firstDayOI.maxPeOIStrike} — {firstDayOI.maxCeOIStrike}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── 2 & 8 Rule: OI Level Grid ────────────────────────────────── */}
      {oiLevels && (
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.03] p-5">
          <h3 className="text-xs font-bold text-amber-400 uppercase tracking-widest mb-1 flex items-center gap-2">
            <Target className="h-3.5 w-3.5" /> 2 & 8 Rule — OI Level Grid
          </h3>
          <p className="text-[10px] text-muted-foreground mb-4">
            OI Range ({maxPeStrike} → {maxCeStrike}) divided into 10 steps of {Math.round(oiLevels.step)} pts each. Last digit adjusted to always end in <span className="text-amber-400 font-bold">2</span> or <span className="text-amber-400 font-bold">8</span>.
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/30">
                  <th className="py-2 px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground text-center">Level</th>
                  <th className="py-2 px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground text-right">Raw Value</th>
                  <th className="py-2 px-3 text-[10px] font-bold uppercase tracking-wider text-amber-400 text-right">2/8 Adjusted</th>
                  <th className="py-2 px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground text-right">Adjustment</th>
                  <th className="py-2 px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground text-left">Note</th>
                </tr>
              </thead>
              <tbody>
                {oiLevels.raw.map((raw, i) => {
                  const adj = oiLevels.adjusted[i];
                  const diff = adj - raw;
                  const note =
                    i === 0 ? "Max PE OI (Support)" :
                    i === 10 ? "Max CE OI (Resistance)" :
                    i === 5 ? "Midpoint" : "";
                  return (
                    <tr key={i} className={cn(
                      "border-b border-border/10 hover:bg-accent/30 transition-colors",
                      (i === 0 || i === 10) && "bg-white/[0.03]",
                      i === 5 && "bg-amber-500/[0.03]",
                    )}>
                      <td className="py-2 px-3 text-center font-mono font-bold text-foreground">{i}</td>
                      <td className="py-2 px-3 text-right font-mono text-muted-foreground">{fmtNum(raw)}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-amber-400">{fmtNum(adj)}</td>
                      <td className={cn("py-2 px-3 text-right font-mono text-xs",
                        diff > 0 ? "text-emerald-400" : diff < 0 ? "text-red-400" : "text-muted-foreground")}>
                        {diff > 0 ? `+${diff}` : diff === 0 ? "0" : String(diff)}
                      </td>
                      <td className="py-2 px-3 text-xs text-muted-foreground">{note}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="text-[9px] text-muted-foreground/50 mt-3">
            Compare these levels with the video. If the adjustments differ, the video may use a different rounding rule (e.g., always +28 from PE, always -18 from CE, or specific ±12/±32 patterns per level).
          </p>
        </div>
      )}

      {/* ── Positional Zones ─────────────────────────────────────────── */}
      <div className="rounded-2xl border border-border/50 bg-card p-5">
        <h3 className="text-xs font-bold text-foreground uppercase tracking-widest mb-4 flex items-center gap-2">
          <Shield className="h-3.5 w-3.5 text-primary" /> Positional Zones
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {zones.map((z, i) => (
            <div key={i} className={cn(
              "rounded-xl border p-4",
              z.type === "BULL" ? "border-emerald-500/20 bg-emerald-500/[0.03]" :
              z.type === "BEAR" ? "border-red-500/20 bg-red-500/[0.03]" :
              z.type === "SCR" ? "border-cyan-500/20 bg-cyan-500/[0.03]" :
              "border-amber-500/20 bg-amber-500/[0.03]",
            )}>
              <div className="flex items-center gap-2 mb-2">
                {z.type === "BULL" ? <TrendingUp className="h-3.5 w-3.5 text-emerald-400" /> :
                 z.type === "BEAR" ? <TrendingDown className="h-3.5 w-3.5 text-red-400" /> :
                 z.type === "SCR" ? <ArrowUp className="h-3.5 w-3.5 text-cyan-400" /> :
                 <ArrowDown className="h-3.5 w-3.5 text-amber-400" />}
                <p className={cn("text-[10px] font-bold uppercase", z.color)}>{z.label}</p>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-[8px] text-muted-foreground">Start</p>
                  <p className="text-sm font-bold font-mono text-foreground">{fmtNum(z.start)}</p>
                </div>
                <div>
                  <p className="text-[8px] text-muted-foreground">PH</p>
                  <p className={cn("text-sm font-bold font-mono", z.color)}>{fmtNum(z.ph)}</p>
                </div>
                <div>
                  <p className="text-[8px] text-muted-foreground">End</p>
                  <p className="text-sm font-bold font-mono text-foreground">{fmtNum(z.end)}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Combined Level Map ───────────────────────────────────────── */}
      <div className="rounded-2xl border border-border/50 bg-card p-5">
        <h3 className="text-xs font-bold text-foreground uppercase tracking-widest mb-4 flex items-center gap-2">
          <Gauge className="h-3.5 w-3.5 text-primary" /> Combined Level Map
        </h3>
        <p className="text-[10px] text-muted-foreground mb-3">All pivot, VIX, OI, and zone levels sorted by price (highest to lowest)</p>
        <LevelMap
          pivots={pivots} vixRange={vixRange} spot={manualClose}
          zones={zones} maxCeStrike={maxCeStrike} maxPeStrike={maxPeStrike}
        />
      </div>

      {/* ── Interpretation Guide ──────────────────────────────────────── */}
      <div className="rounded-2xl border border-border/50 bg-card p-5">
        <h3 className="text-xs font-bold text-foreground uppercase tracking-widest mb-3">How to Use These Levels</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-[10px] text-muted-foreground">
          <div className="rounded-lg border border-emerald-500/15 bg-emerald-500/[0.03] p-3">
            <p className="font-bold text-emerald-400 mb-1">Bull Strategy</p>
            Close above Pivot + PCR &gt; 1.0 → Buy CE near S1 dips. Target R1 then R2. Stoploss below S1.
          </div>
          <div className="rounded-lg border border-red-500/15 bg-red-500/[0.03] p-3">
            <p className="font-bold text-red-400 mb-1">Bear Strategy</p>
            Close below Pivot + PCR &lt; 0.8 → Buy PE near R1 rallies. Target S1 then S2. Stoploss above R1.
          </div>
          <div className="rounded-lg border border-amber-500/15 bg-amber-500/[0.03] p-3">
            <p className="font-bold text-amber-400 mb-1">Range Strategy</p>
            Close near Pivot + PCR 0.8–1.2 → Sell Straddle at Pivot. VIX range defines max expected move. Exit if S2 or R2 breached.
          </div>
          <div className="rounded-lg border border-violet-500/15 bg-violet-500/[0.03] p-3">
            <p className="font-bold text-violet-400 mb-1">VIX Levels</p>
            Market is statistically unlikely to move beyond VIX monthly range. Sell options outside this range for high-probability income.
          </div>
          <div className="rounded-lg border border-cyan-500/15 bg-cyan-500/[0.03] p-3">
            <p className="font-bold text-cyan-400 mb-1">OI Levels</p>
            Max PE OI = strong support (put writers defend). Max CE OI = strong resistance (call writers defend). Breach = breakout.
          </div>
          <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
            <p className="font-bold text-foreground mb-1">Position Hurdle</p>
            PH is the average cost of positions in each zone. Price sustaining above PH = longs in profit (bullish). Below PH = shorts winning (bearish).
          </div>
        </div>
      </div>
    </div>
  );
}
