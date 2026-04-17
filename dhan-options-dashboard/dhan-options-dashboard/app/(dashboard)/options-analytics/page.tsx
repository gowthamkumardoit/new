"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAccounts } from "@/lib/hooks";
import { getEncryptedToken } from "@/lib/firestore";
import { cn } from "@/lib/utils";
import { isMarketOpen } from "@/lib/market-hours";
import { useAIAnalysis, type AIAnalysisRequest } from "@/lib/ai-analysis";
import {
  RefreshCw, AlertCircle, TrendingUp, TrendingDown,
  BarChart3, Activity, Crosshair, Gauge, Target,
  ChevronDown, Flame, Zap, Wind, Waves, Brain, Sparkles,
  ShieldCheck, ArrowUpRight, ArrowDownRight, Minus,
} from "lucide-react";

// ── Constants ────────────────────────────────────────────────────────────────

type IndexKey = "NIFTY" | "BANKNIFTY" | "SENSEX";

const INDEX_META: Record<IndexKey, { label: string; segment: string; lotSize: number }> = {
  NIFTY:     { label: "NIFTY 50",   segment: "NSE_FNO", lotSize: 65  },
  BANKNIFTY: { label: "BANK NIFTY", segment: "NSE_FNO", lotSize: 30  },
  SENSEX:    { label: "SENSEX",     segment: "BSE_FNO", lotSize: 20  },
};

// ── Types ────────────────────────────────────────────────────────────────────

interface OcEntry {
  last_price:         number;
  oi:                 number;
  volume:             number;
  implied_volatility: number;
  top_bid_price:      number;
  top_ask_price:      number;
  greeks?: { delta: number; gamma: number; theta: number; vega: number };
  [key: string]:      unknown;
}

interface ChainData {
  last_price: number;
  oc: Record<string, { ce?: OcEntry; pe?: OcEntry }>;
}

interface StrikeAnalysis {
  strike:   number;
  ce:       OcEntry | null;
  pe:       OcEntry | null;
  isATM:    boolean;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtNum(n: number | undefined, d = 1) {
  if (n === undefined || n === null) return "—";
  if (Math.abs(n) >= 10_000_000) return `${(n / 10_000_000).toFixed(d)}Cr`;
  if (Math.abs(n) >= 100_000)    return `${(n / 100_000).toFixed(d)}L`;
  if (Math.abs(n) >= 1_000)      return `${(n / 1_000).toFixed(d)}K`;
  return n.toLocaleString("en-IN");
}

function fmtOI(n: number) {
  if (!n) return "—";
  if (n >= 10_000_000) return `${(n / 10_000_000).toFixed(1)}Cr`;
  if (n >= 100_000)    return `${(n / 100_000).toFixed(1)}L`;
  if (n >= 1_000)      return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

// ── SVG Chart Components ─────────────────────────────────────────────────────

function IVSmileChart({ data, spot }: { data: StrikeAnalysis[]; spot: number }) {
  const W = 700, H = 320, PAD = { t: 30, r: 30, b: 55, l: 55 };
  const cw = W - PAD.l - PAD.r, ch = H - PAD.t - PAD.b;

  const cePoints = data.filter(d => d.ce && d.ce.implied_volatility > 0);
  const pePoints = data.filter(d => d.pe && d.pe.implied_volatility > 0);
  const allIVs   = [...cePoints.map(d => d.ce!.implied_volatility), ...pePoints.map(d => d.pe!.implied_volatility)];

  if (allIVs.length === 0) return <div className="text-sm text-muted-foreground text-center py-10">No IV data available</div>;

  const minIV = Math.max(0, Math.min(...allIVs) - 2);
  const maxIV = Math.max(...allIVs) + 2;
  const minS  = data[0]?.strike ?? 0;
  const maxS  = data[data.length - 1]?.strike ?? 1;

  const sx = (s: number) => PAD.l + ((s - minS) / (maxS - minS)) * cw;
  const sy = (iv: number) => PAD.t + ch - ((iv - minIV) / (maxIV - minIV)) * ch;

  const ceLine = cePoints.map(d => `${sx(d.strike)},${sy(d.ce!.implied_volatility)}`).join(" ");
  const peLine = pePoints.map(d => `${sx(d.strike)},${sy(d.pe!.implied_volatility)}`).join(" ");

  const gridLines = 5;
  const spotX = sx(spot);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
      {/* Grid */}
      {Array.from({ length: gridLines + 1 }).map((_, i) => {
        const y = PAD.t + (ch / gridLines) * i;
        const val = maxIV - ((maxIV - minIV) / gridLines) * i;
        return (
          <g key={i}>
            <line x1={PAD.l} y1={y} x2={W - PAD.r} y2={y} stroke="currentColor" className="text-border/30" strokeWidth={0.5} />
            <text x={PAD.l - 8} y={y + 3} textAnchor="end" className="text-muted-foreground fill-current" fontSize={9}>{val.toFixed(1)}%</text>
          </g>
        );
      })}

      {/* Strike labels */}
      {data.filter((_, i) => i % Math.ceil(data.length / 8) === 0).map(d => (
        <text key={d.strike} x={sx(d.strike)} y={PAD.t + ch + 18} textAnchor="middle" className="text-muted-foreground fill-current" fontSize={9}>
          {d.strike}
        </text>
      ))}

      {/* Spot line */}
      {spotX >= PAD.l && spotX <= W - PAD.r && (
        <>
          <line x1={spotX} y1={PAD.t} x2={spotX} y2={PAD.t + ch} stroke="currentColor" className="text-amber-500/50" strokeWidth={1} strokeDasharray="4,3" />
          <text x={spotX} y={PAD.t - 8} textAnchor="middle" className="text-amber-400 fill-current" fontSize={9} fontWeight={700}>SPOT</text>
        </>
      )}

      {/* CE line */}
      <polyline points={ceLine} fill="none" stroke="#10b981" strokeWidth={2} strokeLinejoin="round" />
      {cePoints.map(d => (
        <circle key={`ce-${d.strike}`} cx={sx(d.strike)} cy={sy(d.ce!.implied_volatility)} r={2.5} fill="#10b981" />
      ))}

      {/* PE line */}
      <polyline points={peLine} fill="none" stroke="#ef4444" strokeWidth={2} strokeLinejoin="round" />
      {pePoints.map(d => (
        <circle key={`pe-${d.strike}`} cx={sx(d.strike)} cy={sy(d.pe!.implied_volatility)} r={2.5} fill="#ef4444" />
      ))}

      {/* Legend */}
      <g transform={`translate(${PAD.l}, ${H - 14})`}>
        <circle cx={4} cy={-2} r={4} fill="#10b981" />
        <text x={12} y={2} className="fill-current text-white/60" fontSize={10}>Call IV</text>
        <circle cx={70} cy={-2} r={4} fill="#ef4444" />
        <text x={78} y={2} className="fill-current text-white/60" fontSize={10}>Put IV</text>
        <line x1={130} y1={-2} x2={142} y2={-2} stroke="#f59e0b" strokeWidth={1} strokeDasharray="3,2" />
        <text x={146} y={2} fill="#f59e0b" fontSize={10}>Spot</text>
      </g>
    </svg>
  );
}

function OIBarsChart({ data, spot, maxPain }: { data: StrikeAnalysis[]; spot: number; maxPain: number }) {
  const W = 700, H = 340, PAD = { t: 30, r: 20, b: 70, l: 55 };
  const cw = W - PAD.l - PAD.r, ch = H - PAD.t - PAD.b;

  const maxOI = Math.max(...data.map(d => Math.max(d.ce?.oi ?? 0, d.pe?.oi ?? 0)), 1);
  const barW  = Math.max(2, (cw / data.length) * 0.35);
  const gap   = 1;

  const sx = (i: number) => PAD.l + (i / (data.length - 1)) * cw;

  // Find indices for max CE OI, max PE OI, and max pain strike
  const maxCeIdx = data.reduce((best, d, i) => (d.ce?.oi ?? 0) > (data[best].ce?.oi ?? 0) ? i : best, 0);
  const maxPeIdx = data.reduce((best, d, i) => (d.pe?.oi ?? 0) > (data[best].pe?.oi ?? 0) ? i : best, 0);
  const mpIdx = data.findIndex(d => d.strike === maxPain);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
      {/* Grid */}
      {[0.25, 0.5, 0.75, 1].map(frac => {
        const y = PAD.t + ch - ch * frac;
        return (
          <g key={frac}>
            <line x1={PAD.l} y1={y} x2={W - PAD.r} y2={y} stroke="currentColor" className="text-border/20" strokeWidth={0.5} />
            <text x={PAD.l - 8} y={y + 3} textAnchor="end" className="text-muted-foreground fill-current" fontSize={9}>{fmtOI(maxOI * frac)}</text>
          </g>
        );
      })}

      {/* Bars */}
      {data.map((d, i) => {
        const x = sx(i);
        const ceH = ((d.ce?.oi ?? 0) / maxOI) * ch;
        const peH = ((d.pe?.oi ?? 0) / maxOI) * ch;
        const isATM = d.isATM;
        const isMaxCe = i === maxCeIdx;
        const isMaxPe = i === maxPeIdx;
        return (
          <g key={d.strike}>
            {/* CE bar (green) */}
            <rect x={x - barW - gap / 2} y={PAD.t + ch - ceH} width={barW} height={ceH}
              fill={isMaxCe ? "#34d399" : isATM ? "#10b981" : "#10b98180"} rx={1}
              stroke={isMaxCe ? "#6ee7b7" : "none"} strokeWidth={isMaxCe ? 1 : 0} />
            {/* PE bar (red) */}
            <rect x={x + gap / 2} y={PAD.t + ch - peH} width={barW} height={peH}
              fill={isMaxPe ? "#f87171" : isATM ? "#ef4444" : "#ef444480"} rx={1}
              stroke={isMaxPe ? "#fca5a5" : "none"} strokeWidth={isMaxPe ? 1 : 0} />
            {/* Max OI marker labels */}
            {isMaxCe && ceH > 0 && (
              <text x={x - barW} y={PAD.t + ch - ceH - 6} textAnchor="middle" fill="#6ee7b7" fontSize={9} fontWeight={700}>R</text>
            )}
            {isMaxPe && peH > 0 && (
              <text x={x + barW} y={PAD.t + ch - peH - 6} textAnchor="middle" fill="#fca5a5" fontSize={9} fontWeight={700}>S</text>
            )}
            {/* Strike label (every Nth) */}
            {(i % Math.ceil(data.length / 10) === 0 || isATM) && (
              <text x={x} y={PAD.t + ch + 18} textAnchor="middle" className={cn("fill-current", isATM ? "text-amber-400 font-bold" : "text-muted-foreground")} fontSize={isATM ? 10 : 9}>
                {d.strike}
              </text>
            )}
          </g>
        );
      })}

      {/* Spot line */}
      {(() => {
        const spotIdx = data.findIndex(d => d.isATM);
        if (spotIdx < 0) return null;
        const spotXPos = sx(spotIdx);
        return (
          <g>
            <line x1={spotXPos} y1={PAD.t} x2={spotXPos} y2={PAD.t + ch} stroke="#f59e0b" strokeWidth={1.2} strokeDasharray="4,3" opacity={0.6} />
            <text x={spotXPos} y={PAD.t - 8} textAnchor="middle" fill="#f59e0b" fontSize={9} fontWeight={700}>SPOT</text>
          </g>
        );
      })()}

      {/* Max Pain line */}
      {mpIdx >= 0 && (
        <g>
          <line x1={sx(mpIdx)} y1={PAD.t} x2={sx(mpIdx)} y2={PAD.t + ch} stroke="#a78bfa" strokeWidth={1} strokeDasharray="2,4" opacity={0.6} />
          <text x={sx(mpIdx)} y={PAD.t + ch + 30} textAnchor="middle" fill="#a78bfa" fontSize={9} fontWeight={700}>MP</text>
        </g>
      )}

      {/* Legend row 1 */}
      <g transform={`translate(${PAD.l}, ${H - 26})`}>
        <rect x={0} y={-6} width={8} height={8} fill="#10b981" rx={1} />
        <text x={11} y={2} className="fill-current text-white/60" fontSize={9}>Call OI</text>
        <rect x={65} y={-6} width={8} height={8} fill="#ef4444" rx={1} />
        <text x={76} y={2} className="fill-current text-white/60" fontSize={9}>Put OI</text>
        <line x1={130} y1={-2} x2={142} y2={-2} stroke="#f59e0b" strokeWidth={1.2} strokeDasharray="3,2" />
        <text x={146} y={2} fill="#f59e0b" fontSize={9}>Spot</text>
      </g>
      {/* Legend row 2 */}
      <g transform={`translate(${PAD.l}, ${H - 10})`}>
        <line x1={0} y1={-2} x2={12} y2={-2} stroke="#a78bfa" strokeWidth={1} strokeDasharray="2,3" />
        <text x={16} y={2} fill="#a78bfa" fontSize={9}>Max Pain</text>
        <text x={80} y={2} fill="#6ee7b7" fontSize={9} fontWeight={700}>R</text>
        <text x={90} y={2} className="fill-current text-white/60" fontSize={9}>= Resistance (Max CE OI)</text>
        <text x={260} y={2} fill="#fca5a5" fontSize={9} fontWeight={700}>S</text>
        <text x={270} y={2} className="fill-current text-white/60" fontSize={9}>= Support (Max PE OI)</text>
      </g>
    </svg>
  );
}

function GreeksHeatmap({ data, metric, label }: { data: StrikeAnalysis[]; metric: "delta" | "gamma" | "theta" | "vega"; label: string }) {
  const ceVals = data.map(d => d.ce?.greeks?.[metric] ?? 0);
  const peVals = data.map(d => d.pe?.greeks?.[metric] ?? 0);
  const allVals = [...ceVals, ...peVals].filter(v => v !== 0);

  if (allVals.length === 0) return <div className="text-xs text-muted-foreground text-center py-4">No {label} data</div>;

  const maxAbs = Math.max(...allVals.map(Math.abs), 0.001);

  function cellColor(val: number, type: "ce" | "pe") {
    if (val === 0) return "bg-white/[0.02]";
    const intensity = Math.min(Math.abs(val) / maxAbs, 1);
    if (type === "ce") {
      return val > 0
        ? `bg-emerald-500/${Math.round(intensity * 40 + 5)}`
        : `bg-red-500/${Math.round(intensity * 40 + 5)}`;
    }
    return val > 0
      ? `bg-emerald-500/${Math.round(intensity * 40 + 5)}`
      : `bg-red-500/${Math.round(intensity * 40 + 5)}`;
  }

  const visibleData = data.filter((_, i) => i % Math.max(1, Math.floor(data.length / 20)) === 0 || data[i].isATM);

  return (
    <div className="overflow-x-auto">
      <div className="inline-flex gap-px min-w-full">
        {/* Labels column */}
        <div className="flex flex-col gap-px shrink-0 w-10">
          <div className="h-6" />
          <div className="h-7 flex items-center text-[9px] font-bold text-emerald-400 uppercase">CE</div>
          <div className="h-7 flex items-center text-[9px] font-bold text-red-400 uppercase">PE</div>
        </div>
        {/* Data columns */}
        {visibleData.map(d => {
          const ceVal = d.ce?.greeks?.[metric] ?? 0;
          const peVal = d.pe?.greeks?.[metric] ?? 0;
          return (
            <div key={d.strike} className="flex flex-col gap-px flex-1 min-w-[36px]">
              <div className={cn("h-6 flex items-center justify-center text-[9px] font-mono", d.isATM ? "text-amber-400 font-bold" : "text-muted-foreground")}>
                {d.strike}
              </div>
              <div className={cn("h-7 flex items-center justify-center rounded-sm text-[9px] font-mono text-white/70", cellColor(ceVal, "ce"))}
                title={`CE ${label}: ${ceVal.toFixed(4)}`}>
                {ceVal !== 0 ? ceVal.toFixed(metric === "delta" ? 2 : 4) : "—"}
              </div>
              <div className={cn("h-7 flex items-center justify-center rounded-sm text-[9px] font-mono text-white/70", cellColor(peVal, "pe"))}
                title={`PE ${label}: ${peVal.toFixed(4)}`}>
                {peVal !== 0 ? peVal.toFixed(metric === "delta" ? 2 : 4) : "—"}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Multi-Strike OI Sentiment ────────────────────────────────────────────────

interface OIZone {
  label: string;
  strikes: StrikeAnalysis[];
  totalCeOI: number;
  totalPeOI: number;
  pcr: number;
  netOI: number;       // PE OI - CE OI (positive = more put writing = bullish)
  sentiment: "BULLISH" | "BEARISH" | "NEUTRAL";
}

function computeOIZones(data: StrikeAnalysis[], spotPrice: number): { zones: OIZone[]; overall: OIZone } {
  const atmIdx = data.findIndex(d => d.isATM);
  if (atmIdx < 0) return { zones: [], overall: { label: "All", strikes: data, totalCeOI: 0, totalPeOI: 0, pcr: 0, netOI: 0, sentiment: "NEUTRAL" } };

  // Define 5 zones: Deep ITM CE / Near ITM / ATM / Near OTM / Deep OTM CE
  const ranges = [
    { label: "Deep ITM (PE side)", from: 0, to: Math.max(0, atmIdx - 8) },
    { label: "Near ITM", from: Math.max(0, atmIdx - 8), to: Math.max(0, atmIdx - 2) },
    { label: "ATM Zone (±2)", from: Math.max(0, atmIdx - 2), to: Math.min(data.length, atmIdx + 3) },
    { label: "Near OTM", from: Math.min(data.length, atmIdx + 3), to: Math.min(data.length, atmIdx + 9) },
    { label: "Deep OTM (CE side)", from: Math.min(data.length, atmIdx + 9), to: data.length },
  ];

  function buildZone(label: string, strikes: StrikeAnalysis[]): OIZone {
    let totalCeOI = 0, totalPeOI = 0;
    strikes.forEach(s => { totalCeOI += s.ce?.oi ?? 0; totalPeOI += s.pe?.oi ?? 0; });
    const pcr = totalCeOI > 0 ? totalPeOI / totalCeOI : 0;
    const netOI = totalPeOI - totalCeOI;
    const sentiment: OIZone["sentiment"] = pcr > 1.2 ? "BULLISH" : pcr < 0.8 ? "BEARISH" : "NEUTRAL";
    return { label, strikes, totalCeOI, totalPeOI, pcr, netOI, sentiment };
  }

  const zones = ranges
    .map(r => buildZone(r.label, data.slice(r.from, r.to)))
    .filter(z => z.strikes.length > 0);

  const overall = buildZone("Overall", data);

  return { zones, overall };
}

function NetOIChart({ data }: { data: StrikeAnalysis[] }) {
  const W = 700, H = 300, PAD = { t: 25, r: 20, b: 65, l: 60 };
  const cw = W - PAD.l - PAD.r, ch = H - PAD.t - PAD.b;

  // Net OI = PE OI - CE OI per strike. Positive = more put writing (bullish support)
  const netOIs = data.map(d => (d.pe?.oi ?? 0) - (d.ce?.oi ?? 0));
  const maxAbs = Math.max(...netOIs.map(Math.abs), 1);

  const sx = (i: number) => PAD.l + (i / (data.length - 1)) * cw;
  const mid = PAD.t + ch / 2;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
      {/* Grid */}
      <line x1={PAD.l} y1={mid} x2={W - PAD.r} y2={mid} stroke="currentColor" className="text-border/40" strokeWidth={0.5} />
      {[-1, -0.5, 0.5, 1].map(frac => {
        const y = mid - frac * (ch / 2);
        return <line key={frac} x1={PAD.l} y1={y} x2={W - PAD.r} y2={y} stroke="currentColor" className="text-border/15" strokeWidth={0.5} />;
      })}
      <text x={PAD.l - 8} y={mid - ch / 2 + 3} textAnchor="end" className="text-muted-foreground fill-current" fontSize={8}>+{fmtOI(maxAbs)}</text>
      <text x={PAD.l - 8} y={mid + 3} textAnchor="end" className="text-muted-foreground fill-current" fontSize={8}>0</text>
      <text x={PAD.l - 8} y={mid + ch / 2 + 3} textAnchor="end" className="text-muted-foreground fill-current" fontSize={8}>-{fmtOI(maxAbs)}</text>

      {/* Rotated Y-axis region labels — placed inside chart area to avoid clipping */}
      <text x={PAD.l + 4} y={mid - ch / 4} fill="#10b981" fontSize={9} opacity={0.5} fontWeight={600}>Bullish</text>
      <text x={PAD.l + 4} y={mid + ch / 4 + 10} fill="#ef4444" fontSize={9} opacity={0.5} fontWeight={600}>Bearish</text>

      {/* Bars */}
      {data.map((d, i) => {
        const x = sx(i);
        const v = netOIs[i];
        const barH = Math.abs(v / maxAbs) * (ch / 2);
        const barW = Math.max(2, (cw / data.length) * 0.6);
        const y = v >= 0 ? mid - barH : mid;
        const fill = v >= 0 ? (d.isATM ? "#34d399" : "#10b98170") : (d.isATM ? "#f87171" : "#ef444470");
        return (
          <g key={d.strike}>
            <rect x={x - barW / 2} y={y} width={barW} height={barH} fill={fill} rx={1} />
            {(i % Math.ceil(data.length / 10) === 0 || d.isATM) && (
              <text x={x} y={PAD.t + ch + 18} textAnchor="middle" className={cn("fill-current", d.isATM ? "text-amber-400 font-bold" : "text-muted-foreground")} fontSize={d.isATM ? 10 : 9}>
                {d.strike}
              </text>
            )}
          </g>
        );
      })}

      {/* ATM line */}
      {(() => {
        const atmIdx = data.findIndex(d => d.isATM);
        if (atmIdx < 0) return null;
        return <line x1={sx(atmIdx)} y1={PAD.t} x2={sx(atmIdx)} y2={PAD.t + ch} stroke="#f59e0b" strokeWidth={1} strokeDasharray="3,3" opacity={0.4} />;
      })()}

      {/* Legend */}
      <g transform={`translate(${PAD.l}, ${H - 14})`}>
        <rect x={0} y={-6} width={8} height={8} fill="#10b981" rx={1} />
        <text x={11} y={2} className="fill-current text-white/60" fontSize={9}>Net Bullish (PE OI &gt; CE OI)</text>
        <rect x={210} y={-6} width={8} height={8} fill="#ef4444" rx={1} />
        <text x={221} y={2} className="fill-current text-white/60" fontSize={9}>Net Bearish (CE OI &gt; PE OI)</text>
        <line x1={420} y1={-2} x2={432} y2={-2} stroke="#f59e0b" strokeWidth={1} strokeDasharray="3,2" />
        <text x={436} y={2} fill="#f59e0b" fontSize={9}>ATM</text>
      </g>
    </svg>
  );
}

// Cumulative OI chart — shows running sum from lowest to highest strike
function CumulativeOIChart({ data }: { data: StrikeAnalysis[] }) {
  const W = 700, H = 300, PAD = { t: 25, r: 20, b: 65, l: 60 };
  const cw = W - PAD.l - PAD.r, ch = H - PAD.t - PAD.b;

  // Running cumulative sums
  let cumCe = 0, cumPe = 0;
  const cumData = data.map(d => {
    cumCe += d.ce?.oi ?? 0;
    cumPe += d.pe?.oi ?? 0;
    return { strike: d.strike, cumCe, cumPe, isATM: d.isATM };
  });

  const maxCum = Math.max(cumCe, cumPe, 1);
  const sx = (i: number) => PAD.l + (i / (data.length - 1)) * cw;
  const sy = (v: number) => PAD.t + ch - (v / maxCum) * ch;

  const ceLine = cumData.map((d, i) => `${sx(i)},${sy(d.cumCe)}`).join(" ");
  const peLine = cumData.map((d, i) => `${sx(i)},${sy(d.cumPe)}`).join(" ");

  // Crossover point (where cumPE crosses cumCE)
  let crossIdx = -1;
  for (let i = 1; i < cumData.length; i++) {
    const prevDiff = cumData[i - 1].cumPe - cumData[i - 1].cumCe;
    const currDiff = cumData[i].cumPe - cumData[i].cumCe;
    if ((prevDiff >= 0 && currDiff < 0) || (prevDiff < 0 && currDiff >= 0)) {
      crossIdx = i;
    }
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
      {/* Grid */}
      {[0.25, 0.5, 0.75, 1].map(frac => {
        const y = PAD.t + ch - ch * frac;
        return (
          <g key={frac}>
            <line x1={PAD.l} y1={y} x2={W - PAD.r} y2={y} stroke="currentColor" className="text-border/15" strokeWidth={0.5} />
            <text x={PAD.l - 8} y={y + 3} textAnchor="end" className="text-muted-foreground fill-current" fontSize={8}>{fmtOI(maxCum * frac)}</text>
          </g>
        );
      })}

      {/* Fill between lines */}
      {cumData.length > 1 && (
        <polygon
          points={[
            ...cumData.map((d, i) => `${sx(i)},${sy(d.cumCe)}`),
            ...cumData.map((d, i) => `${sx(cumData.length - 1 - i)},${sy(cumData[cumData.length - 1 - i].cumPe)}`),
          ].join(" ")}
          fill="url(#cumFill)" opacity={0.15}
        />
      )}
      <defs>
        <linearGradient id="cumFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#ef4444" />
        </linearGradient>
      </defs>

      {/* CE cumulative line */}
      <polyline points={ceLine} fill="none" stroke="#10b981" strokeWidth={2} strokeLinejoin="round" />
      {/* PE cumulative line */}
      <polyline points={peLine} fill="none" stroke="#ef4444" strokeWidth={2} strokeLinejoin="round" />

      {/* Crossover marker */}
      {crossIdx >= 0 && (
        <g>
          <circle cx={sx(crossIdx)} cy={sy(cumData[crossIdx].cumCe)} r={5} fill="none" stroke="#f59e0b" strokeWidth={1.5} />
          <text x={sx(crossIdx)} y={sy(cumData[crossIdx].cumCe) - 10} textAnchor="middle" fill="#f59e0b" fontSize={9} fontWeight={700}>
            X {cumData[crossIdx].strike}
          </text>
        </g>
      )}

      {/* ATM marker */}
      {(() => {
        const atmIdx = cumData.findIndex(d => d.isATM);
        if (atmIdx < 0) return null;
        return (
          <g>
            <line x1={sx(atmIdx)} y1={PAD.t} x2={sx(atmIdx)} y2={PAD.t + ch} stroke="#f59e0b" strokeWidth={1} strokeDasharray="3,3" opacity={0.4} />
            <text x={sx(atmIdx)} y={PAD.t - 6} textAnchor="middle" fill="#f59e0b" fontSize={8} fontWeight={700}>ATM</text>
          </g>
        );
      })()}

      {/* Strike labels */}
      {data.filter((_, i) => i % Math.ceil(data.length / 8) === 0).map(d => {
        const i = data.indexOf(d);
        return (
          <text key={d.strike} x={sx(i)} y={PAD.t + ch + 18} textAnchor="middle"
            className={cn("fill-current", d.isATM ? "text-amber-400 font-bold" : "text-muted-foreground")} fontSize={9}>
            {d.strike}
          </text>
        );
      })}

      {/* Legend */}
      <g transform={`translate(${PAD.l}, ${H - 14})`}>
        <line x1={0} y1={-2} x2={14} y2={-2} stroke="#10b981" strokeWidth={2} />
        <text x={17} y={2} className="fill-current text-white/60" fontSize={9}>Cum. Call OI</text>
        <line x1={110} y1={-2} x2={124} y2={-2} stroke="#ef4444" strokeWidth={2} />
        <text x={127} y={2} className="fill-current text-white/60" fontSize={9}>Cum. Put OI</text>
        <circle cx={225} cy={-2} r={4} fill="none" stroke="#f59e0b" strokeWidth={1.5} />
        <text x={233} y={2} fill="#f59e0b" fontSize={9}>Crossover</text>
        <line x1={300} y1={-2} x2={312} y2={-2} stroke="#f59e0b" strokeWidth={1} strokeDasharray="3,2" />
        <text x={316} y={2} fill="#f59e0b" fontSize={9}>ATM</text>
      </g>
    </svg>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────

export default function OptionsAnalyticsPage() {
  const { accounts, loading: accountsLoading } = useAccounts();

  const [index, setIndex]             = useState<IndexKey>("NIFTY");
  const [expiryList, setExpiryList]   = useState<string[]>([]);
  const [expiry, setExpiry]           = useState("");
  const [dataAccountId, setDataAccountId] = useState("");
  const [chainData, setChainData]     = useState<ChainData | null>(null);
  const [chainLoading, setChainLoading] = useState(false);
  const [expiryLoading, setExpiryLoading] = useState(false);
  const [error, setError]             = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);

  // AI Analysis
  const ai = useAIAnalysis();

  const dataAccount = useMemo(
    () => accounts.find(a => a.id === dataAccountId) ?? accounts[0] ?? null,
    [accounts, dataAccountId]
  );

  // ── Derived analytics ──────────────────────────────────────────────────────

  const analysis: StrikeAnalysis[] = useMemo(() => {
    if (!chainData) return [];
    const strikes = Object.keys(chainData.oc).map(Number).sort((a, b) => a - b);
    const atm = strikes.reduce((prev, curr) =>
      Math.abs(curr - chainData.last_price) < Math.abs(prev - chainData.last_price) ? curr : prev,
      strikes[0] ?? 0,
    );
    // Show ±15 strikes around ATM
    const atmIdx = strikes.indexOf(atm);
    const visible = strikes.slice(Math.max(0, atmIdx - 15), atmIdx + 16);
    return visible.map(s => ({
      strike: s,
      ce: chainData.oc[String(s)]?.ce ?? null,
      pe: chainData.oc[String(s)]?.pe ?? null,
      isATM: s === atm,
    }));
  }, [chainData]);

  const spotPrice = chainData?.last_price ?? 0;

  // PCR = total put OI / total call OI
  const pcr = useMemo(() => {
    let callOI = 0, putOI = 0;
    analysis.forEach(d => { callOI += d.ce?.oi ?? 0; putOI += d.pe?.oi ?? 0; });
    return callOI > 0 ? putOI / callOI : 0;
  }, [analysis]);

  // Max Pain = strike where total buyers' loss is minimized
  const maxPain = useMemo(() => {
    if (!analysis.length) return 0;
    let minLoss = Infinity, mp = 0;
    for (const target of analysis) {
      let totalLoss = 0;
      for (const s of analysis) {
        // Call writers profit if spot < strike at expiry
        if (s.ce) totalLoss += Math.max(0, target.strike - s.strike) * (s.ce.oi ?? 0);
        if (s.pe) totalLoss += Math.max(0, s.strike - target.strike) * (s.pe.oi ?? 0);
      }
      if (totalLoss < minLoss) { minLoss = totalLoss; mp = target.strike; }
    }
    return mp;
  }, [analysis]);

  // IV Stats
  const ivStats = useMemo(() => {
    const atmEntry = analysis.find(d => d.isATM);
    const ceIVs = analysis.map(d => d.ce?.implied_volatility ?? 0).filter(v => v > 0);
    const peIVs = analysis.map(d => d.pe?.implied_volatility ?? 0).filter(v => v > 0);
    const allIVs = [...ceIVs, ...peIVs];
    return {
      atmCeIV:  atmEntry?.ce?.implied_volatility ?? 0,
      atmPeIV:  atmEntry?.pe?.implied_volatility ?? 0,
      avgIV:    allIVs.length > 0 ? allIVs.reduce((s, v) => s + v, 0) / allIVs.length : 0,
      maxIV:    allIVs.length > 0 ? Math.max(...allIVs) : 0,
      minIV:    allIVs.length > 0 ? Math.min(...allIVs) : 0,
      ivSkew:   (atmEntry?.ce?.implied_volatility ?? 0) - (atmEntry?.pe?.implied_volatility ?? 0),
    };
  }, [analysis]);

  // OI concentration — find strikes with max CE OI and max PE OI
  const oiConc = useMemo(() => {
    let maxCeOI = 0, maxCeStrike = 0, maxPeOI = 0, maxPeStrike = 0;
    let totalCeOI = 0, totalPeOI = 0, totalCeVol = 0, totalPeVol = 0;
    analysis.forEach(d => {
      totalCeOI  += d.ce?.oi ?? 0;
      totalPeOI  += d.pe?.oi ?? 0;
      totalCeVol += d.ce?.volume ?? 0;
      totalPeVol += d.pe?.volume ?? 0;
      if ((d.ce?.oi ?? 0) > maxCeOI) { maxCeOI = d.ce!.oi; maxCeStrike = d.strike; }
      if ((d.pe?.oi ?? 0) > maxPeOI) { maxPeOI = d.pe!.oi; maxPeStrike = d.strike; }
    });
    return { maxCeOI, maxCeStrike, maxPeOI, maxPeStrike, totalCeOI, totalPeOI, totalCeVol, totalPeVol };
  }, [analysis]);

  // Multi-strike OI zone analysis
  const oiZones = useMemo(() => computeOIZones(analysis, spotPrice), [analysis, spotPrice]);

  // ── Claude AI Analysis ──────────────────────────────────────────────────────

  const runAIAnalysis = useCallback((customQuestion?: string) => {
    if (!analysis.length || !spotPrice) return;

    // Build top strikes for AI context (top 10 by OI)
    const topStrikes = [...analysis]
      .sort((a, b) => ((b.ce?.oi ?? 0) + (b.pe?.oi ?? 0)) - ((a.ce?.oi ?? 0) + (a.pe?.oi ?? 0)))
      .slice(0, 10)
      .map(s => ({
        strike: s.strike,
        ceOI: s.ce?.oi ?? 0,
        peOI: s.pe?.oi ?? 0,
        ceIV: s.ce?.implied_volatility,
        peIV: s.pe?.implied_volatility,
      }));

    const volRatio = oiConc.totalPeVol > 0 ? oiConc.totalCeVol / oiConc.totalPeVol : 1;

    const payload: AIAnalysisRequest = {
      index,
      spotPrice,
      pcr,
      maxPain,
      ivStats: {
        atmCeIV: ivStats.atmCeIV,
        atmPeIV: ivStats.atmPeIV,
        avgIV: ivStats.avgIV,
        ivSkew: ivStats.ivSkew,
      },
      oiData: {
        maxCeOI: oiConc.maxCeOI,
        maxCeStrike: oiConc.maxCeStrike,
        maxPeOI: oiConc.maxPeOI,
        maxPeStrike: oiConc.maxPeStrike,
        totalCeOI: oiConc.totalCeOI,
        totalPeOI: oiConc.totalPeOI,
      },
      volumeData: {
        totalCeVol: oiConc.totalCeVol,
        totalPeVol: oiConc.totalPeVol,
        volRatio,
      },
      topStrikes,
      expiry,
      additionalContext: customQuestion,
    };

    ai.analyze(payload);
  }, [analysis, spotPrice, index, pcr, maxPain, ivStats, oiConc, expiry, ai]);

  // ── AI Signal Engine ────────────────────────────────────────────────────────

  interface Signal {
    direction:   "BULLISH" | "BEARISH" | "NEUTRAL";
    strength:    number;       // 0–100
    action:      string;       // e.g. "Buy NIFTY 22500 CE"
    reasons:     { factor: string; sentiment: "bullish" | "bearish" | "neutral"; detail: string }[];
    support:     number;
    resistance:  number;
    riskReward:  string;
    strategy:    string;
  }

  const aiSignal: Signal | null = useMemo(() => {
    if (!analysis.length || !spotPrice) return null;

    const atmEntry = analysis.find(d => d.isATM);
    if (!atmEntry) return null;

    const reasons: Signal["reasons"] = [];
    let score = 0; // positive = bullish, negative = bearish

    // 1. PCR analysis
    if (pcr > 1.3) {
      score += 25;
      reasons.push({ factor: "PCR", sentiment: "bullish", detail: `PCR at ${pcr.toFixed(2)} — heavy put writing indicates strong support. Contrarian bullish signal.` });
    } else if (pcr > 1.0) {
      score += 10;
      reasons.push({ factor: "PCR", sentiment: "bullish", detail: `PCR at ${pcr.toFixed(2)} — moderately bullish. More puts being written than calls.` });
    } else if (pcr < 0.7) {
      score -= 25;
      reasons.push({ factor: "PCR", sentiment: "bearish", detail: `PCR at ${pcr.toFixed(2)} — heavy call writing signals resistance. Contrarian bearish signal.` });
    } else if (pcr < 1.0) {
      score -= 10;
      reasons.push({ factor: "PCR", sentiment: "bearish", detail: `PCR at ${pcr.toFixed(2)} — slightly bearish. More calls being written than puts.` });
    } else {
      reasons.push({ factor: "PCR", sentiment: "neutral", detail: `PCR at ${pcr.toFixed(2)} — balanced, no strong directional bias.` });
    }

    // 2. Max Pain vs Spot
    const mpDiff    = maxPain - spotPrice;
    const mpDiffPct = (mpDiff / spotPrice) * 100;
    if (mpDiffPct > 0.5) {
      score += 15;
      reasons.push({ factor: "Max Pain", sentiment: "bullish", detail: `Max pain at ${maxPain} is ${mpDiffPct.toFixed(1)}% above spot. Price likely to drift up toward it.` });
    } else if (mpDiffPct < -0.5) {
      score -= 15;
      reasons.push({ factor: "Max Pain", sentiment: "bearish", detail: `Max pain at ${maxPain} is ${Math.abs(mpDiffPct).toFixed(1)}% below spot. Price likely to drift down.` });
    } else {
      reasons.push({ factor: "Max Pain", sentiment: "neutral", detail: `Max pain at ${maxPain} is near spot. Price likely to stay range-bound.` });
    }

    // 3. OI-based support/resistance
    const support    = oiConc.maxPeStrike;
    const resistance = oiConc.maxCeStrike;
    const range      = resistance - support;
    const spotInRange = spotPrice >= support && spotPrice <= resistance;
    const spotNearSupport    = spotPrice - support < range * 0.25;
    const spotNearResistance = resistance - spotPrice < range * 0.25;

    if (spotNearSupport && spotInRange) {
      score += 20;
      reasons.push({ factor: "OI Support", sentiment: "bullish", detail: `Spot near strong PE OI support at ${support}. High probability of bounce.` });
    } else if (spotNearResistance && spotInRange) {
      score -= 20;
      reasons.push({ factor: "OI Resistance", sentiment: "bearish", detail: `Spot near strong CE OI resistance at ${resistance}. Likely to face selling pressure.` });
    } else if (spotInRange) {
      reasons.push({ factor: "OI Range", sentiment: "neutral", detail: `Spot within OI range ${support}–${resistance}. Range-bound movement expected.` });
    } else if (spotPrice > resistance) {
      score += 10;
      reasons.push({ factor: "OI Breakout", sentiment: "bullish", detail: `Spot above resistance at ${resistance}. Potential breakout — watch for CE OI unwinding.` });
    } else {
      score -= 10;
      reasons.push({ factor: "OI Breakdown", sentiment: "bearish", detail: `Spot below support at ${support}. Potential breakdown — watch for PE OI unwinding.` });
    }

    // 4. IV analysis
    const atmIV = (ivStats.atmCeIV + ivStats.atmPeIV) / 2;
    if (atmIV > 0 && atmIV < ivStats.avgIV * 0.85) {
      score += 10;
      reasons.push({ factor: "IV Level", sentiment: "bullish", detail: `ATM IV (${atmIV.toFixed(1)}%) is below average (${ivStats.avgIV.toFixed(1)}%). Options are cheap — good time to buy.` });
    } else if (atmIV > ivStats.avgIV * 1.15) {
      score -= 5;
      reasons.push({ factor: "IV Level", sentiment: "bearish", detail: `ATM IV (${atmIV.toFixed(1)}%) is above average (${ivStats.avgIV.toFixed(1)}%). Options are expensive — selling favored.` });
    } else {
      reasons.push({ factor: "IV Level", sentiment: "neutral", detail: `ATM IV (${atmIV.toFixed(1)}%) is near average. Fair pricing.` });
    }

    // 5. IV Skew
    if (ivStats.ivSkew > 2) {
      score += 5;
      reasons.push({ factor: "IV Skew", sentiment: "bullish", detail: `Positive skew (+${ivStats.ivSkew.toFixed(1)}%) — call premiums elevated, market expects upside.` });
    } else if (ivStats.ivSkew < -2) {
      score -= 5;
      reasons.push({ factor: "IV Skew", sentiment: "bearish", detail: `Negative skew (${ivStats.ivSkew.toFixed(1)}%) — put premiums elevated, market pricing in downside risk.` });
    }

    // 6. Volume confirmation
    const volRatio = oiConc.totalPeVol > 0 ? oiConc.totalCeVol / oiConc.totalPeVol : 1;
    if (volRatio > 1.5) {
      score += 8;
      reasons.push({ factor: "Volume", sentiment: "bullish", detail: `Call volume ${volRatio.toFixed(1)}x put volume — active call buying confirms bullish intent.` });
    } else if (volRatio < 0.67) {
      score -= 8;
      reasons.push({ factor: "Volume", sentiment: "bearish", detail: `Put volume ${(1/volRatio).toFixed(1)}x call volume — active put buying confirms bearish intent.` });
    }

    // Determine direction and strength
    const direction: Signal["direction"] = score > 15 ? "BULLISH" : score < -15 ? "BEARISH" : "NEUTRAL";
    const strength = Math.min(100, Math.abs(score));

    // Generate actionable recommendation
    const atmStrike = atmEntry.strike;
    let action = "";
    let strategy = "";
    let riskReward = "";

    if (direction === "BULLISH") {
      if (strength >= 50) {
        action = `Buy ${index} ${atmStrike} CE`;
        strategy = "ATM Call Buy — strong bullish conviction from multiple signals.";
        riskReward = `SL: ${(atmEntry.ce?.last_price ?? 0 * 0.7).toFixed(0)} | Target: ${(atmEntry.ce?.last_price ?? 0 * 1.5).toFixed(0)} (1:2 R:R)`;
      } else {
        action = `Buy ${index} ${support} PE (sell) + ${resistance} CE (buy)`;
        strategy = "Bull Call Spread — moderate bullish bias with limited risk.";
        riskReward = `Max loss: net premium paid | Max gain: strike difference minus premium`;
      }
    } else if (direction === "BEARISH") {
      if (strength >= 50) {
        action = `Buy ${index} ${atmStrike} PE`;
        strategy = "ATM Put Buy — strong bearish conviction from multiple signals.";
        riskReward = `SL: ${(atmEntry.pe?.last_price ?? 0 * 0.7).toFixed(0)} | Target: ${(atmEntry.pe?.last_price ?? 0 * 1.5).toFixed(0)} (1:2 R:R)`;
      } else {
        action = `Sell ${index} ${resistance} CE + Buy ${index} ${resistance + 100} CE`;
        strategy = "Bear Call Spread — moderate bearish bias with limited risk.";
        riskReward = `Max gain: net premium received | Max loss: strike difference minus premium`;
      }
    } else {
      action = `Sell ${index} ${atmStrike} Straddle (CE + PE)`;
      strategy = "ATM Short Straddle — collect premium in range-bound market.";
      riskReward = `Max gain: combined premium | Breakeven: ±${((atmEntry.ce?.last_price ?? 0) + (atmEntry.pe?.last_price ?? 0)).toFixed(0)} from ATM`;
    }

    return { direction, strength, action, reasons, support, resistance, riskReward, strategy };
  }, [analysis, pcr, maxPain, spotPrice, oiConc, ivStats, index]);

  // ── API calls ──────────────────────────────────────────────────────────────

  const fetchExpiryList = useCallback(async () => {
    if (!dataAccount) return;
    setExpiryLoading(true);
    setExpiry("");
    setChainData(null);
    try {
      const enc = await getEncryptedToken(dataAccount.id);
      const res = await fetch("/api/dhan/expiry-list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encryptedToken: enc, clientId: dataAccount.dhanId, index }),
      });
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      const raw = json.data;
      const list: string[] = Array.isArray(raw) ? raw : raw && typeof raw === "object" ? Object.values(raw as Record<string, string>) : [];
      setExpiryList(list);
      if (list.length > 0) setExpiry(list[0]);
    } catch (e: unknown) {
      setExpiryList([]);
      setError(e instanceof Error ? e.message : "Failed to fetch expiry list");
    } finally {
      setExpiryLoading(false);
    }
  }, [dataAccount, index]);

  const fetchChain = useCallback(async () => {
    if (!dataAccount || !expiry) return;
    setChainLoading(true);
    setError(null);
    try {
      const enc = await getEncryptedToken(dataAccount.id);
      const res = await fetch("/api/dhan/option-chain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encryptedToken: enc, clientId: dataAccount.dhanId, index, expiryDate: expiry }),
      });
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      const cd = json.data as ChainData;
      const rawOc = cd?.oc ?? {};
      const oc: ChainData["oc"] = {};
      for (const [k, v] of Object.entries(rawOc)) {
        oc[String(parseFloat(k))] = v;
      }
      setChainData({ last_price: cd?.last_price ?? 0, oc });
      setLastUpdated(new Date());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to fetch chain");
    } finally {
      setChainLoading(false);
    }
  }, [dataAccount, expiry, index]);

  useEffect(() => { if (dataAccount) fetchExpiryList(); }, [index, dataAccount?.id]);
  useEffect(() => { if (expiry) fetchChain(); }, [expiry]);

  // Auto-refresh every 30s (market hours only)
  useEffect(() => {
    if (!autoRefresh || !expiry) return;
    const id = setInterval(() => {
      if (isMarketOpen()) fetchChain();
    }, 30_000);
    return () => clearInterval(id);
  }, [autoRefresh, fetchChain, expiry]);

  // ── Render ─────────────────────────────────────────────────────────────────

  const hasData = analysis.length > 0;
  const hasGreeks = analysis.some(d => d.ce?.greeks || d.pe?.greeks);

  return (
    <div className="p-6 space-y-5 min-h-full grid-pattern">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" />
            Option Chain Analytics
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            IV smile, OI analysis, Greeks heatmap, PCR & max pain
          </p>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="text-[11px] text-muted-foreground">
              Updated {lastUpdated.toLocaleTimeString("en-IN")}
            </span>
          )}
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-medium border transition-all",
              autoRefresh
                ? "bg-primary/15 text-primary border-primary/30"
                : "bg-card text-muted-foreground border-border/50 hover:text-foreground"
            )}
          >
            {autoRefresh ? "Auto: ON" : "Auto: OFF"}
          </button>
          <button onClick={fetchChain} disabled={chainLoading || !expiry}
            className="flex items-center gap-2 rounded-xl border border-border/50 px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-all disabled:opacity-40">
            <RefreshCw className={cn("h-3.5 w-3.5", chainLoading && "animate-spin")} /> Refresh
          </button>
          <button onClick={() => runAIAnalysis()} disabled={ai.loading || !hasData}
            className="flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-white transition-all hover:shadow-lg hover:-translate-y-0.5 disabled:opacity-40"
            style={{ background: "linear-gradient(135deg, hsl(280,80%,50%), hsl(260,80%,45%))" }}>
            {ai.loading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {ai.loading ? "Analyzing..." : "AI Analyze"}
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Index */}
        <div className="flex rounded-xl border border-border/50 overflow-hidden">
          {(Object.keys(INDEX_META) as IndexKey[]).map(k => (
            <button key={k} onClick={() => setIndex(k)}
              className={cn(
                "px-4 py-2 text-sm font-medium transition-all",
                index === k ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-accent/50",
              )}>
              {INDEX_META[k].label}
            </button>
          ))}
        </div>

        {/* Expiry */}
        <div className="relative">
          <select value={expiry} onChange={e => setExpiry(e.target.value)} disabled={expiryLoading || expiryList.length === 0}
            className="appearance-none rounded-xl border border-border/50 bg-card pl-3 pr-8 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50 cursor-pointer disabled:opacity-40">
            {expiryList.length === 0 && <option>Select expiry…</option>}
            {expiryList.map(e => <option key={e} value={e}>{e}</option>)}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        </div>

        {/* Account */}
        {accounts.length > 1 && (
          <div className="relative">
            <select value={dataAccountId} onChange={e => setDataAccountId(e.target.value)}
              className="appearance-none rounded-xl border border-border/50 bg-card pl-3 pr-8 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50 cursor-pointer">
              {accounts.map(a => <option key={a.id} value={a.id}>{a.name} ({a.dhanId})</option>)}
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          </div>
        )}

        {/* Spot price */}
        {spotPrice > 0 && (
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Spot:</span>
            <span className="text-base font-bold text-foreground font-mono">{spotPrice.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] px-5 py-4">
          <AlertCircle className="h-5 w-5 text-rose-400 shrink-0" />
          <p className="text-sm text-rose-400">{error}</p>
        </div>
      )}

      {/* Loading */}
      {(chainLoading || accountsLoading) && !hasData && (
        <div className="flex justify-center py-20">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
            <p className="text-xs text-muted-foreground">Loading option chain…</p>
          </div>
        </div>
      )}

      {hasData && (
        <>
          {/* ── Summary Cards ──────────────────────────────────────────────── */}
          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
            {[
              { icon: Target,       label: "ATM CE IV",         value: `${ivStats.atmCeIV.toFixed(1)}%`,  color: "text-emerald-400" },
              { icon: Target,       label: "ATM PE IV",         value: `${ivStats.atmPeIV.toFixed(1)}%`,  color: "text-red-400" },
              { icon: Activity,     label: "IV Skew",           value: `${ivStats.ivSkew > 0 ? "+" : ""}${ivStats.ivSkew.toFixed(1)}%`, color: ivStats.ivSkew > 0 ? "text-emerald-400" : "text-red-400" },
              { icon: Gauge,        label: "Avg IV",            value: `${ivStats.avgIV.toFixed(1)}%`,    color: "text-blue-400" },
              { icon: BarChart3,    label: "PCR (OI)",          value: pcr.toFixed(2),                     color: pcr > 1 ? "text-emerald-400" : "text-red-400" },
              { icon: Crosshair,    label: "Max Pain",          value: maxPain.toLocaleString("en-IN"),    color: "text-amber-400" },
              { icon: TrendingUp,   label: "Max CE OI",         value: `${fmtOI(oiConc.maxCeOI)} @ ${oiConc.maxCeStrike}`, color: "text-emerald-400" },
              { icon: TrendingDown, label: "Max PE OI",         value: `${fmtOI(oiConc.maxPeOI)} @ ${oiConc.maxPeStrike}`, color: "text-red-400" },
            ].map(s => (
              <div key={s.label} className="rounded-2xl border border-border/50 bg-card p-3.5">
                <div className="flex items-center gap-1.5 mb-1">
                  <s.icon className="h-3.5 w-3.5 text-muted-foreground/50" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{s.label}</span>
                </div>
                <p className={cn("text-lg font-extrabold font-mono", s.color)}>{s.value}</p>
              </div>
            ))}
          </div>

          {/* ── AI Signal Card ─────────────────────────────────────────────── */}
          {aiSignal && (
            <div className={cn(
              "rounded-2xl border p-6",
              aiSignal.direction === "BULLISH"  ? "border-emerald-500/30 bg-emerald-500/[0.04]" :
              aiSignal.direction === "BEARISH"  ? "border-red-500/30 bg-red-500/[0.04]" :
                                                  "border-amber-500/30 bg-amber-500/[0.04]",
            )}>
              <div className="flex items-start gap-5">

                {/* Left: Signal summary */}
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-3">
                    <div className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-xl",
                      aiSignal.direction === "BULLISH"  ? "bg-emerald-500/20" :
                      aiSignal.direction === "BEARISH"  ? "bg-red-500/20" :
                                                          "bg-amber-500/20",
                    )}>
                      {aiSignal.direction === "BULLISH"  ? <TrendingUp className="h-5 w-5 text-emerald-400" /> :
                       aiSignal.direction === "BEARISH"  ? <TrendingDown className="h-5 w-5 text-red-400" /> :
                                                           <Activity className="h-5 w-5 text-amber-400" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={cn(
                          "text-lg font-extrabold",
                          aiSignal.direction === "BULLISH"  ? "text-emerald-400" :
                          aiSignal.direction === "BEARISH"  ? "text-red-400" :
                                                              "text-amber-400",
                        )}>
                          {aiSignal.direction}
                        </span>
                        <span className="text-xs text-muted-foreground">Signal</span>
                        <span className={cn(
                          "rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase",
                          aiSignal.strength >= 60 ? "bg-primary/20 text-primary" :
                          aiSignal.strength >= 30 ? "bg-amber-500/20 text-amber-400" :
                                                    "bg-white/10 text-muted-foreground",
                        )}>
                          {aiSignal.strength >= 60 ? "Strong" : aiSignal.strength >= 30 ? "Moderate" : "Weak"}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Confidence: {aiSignal.strength}% | Range: {aiSignal.support.toLocaleString("en-IN")} – {aiSignal.resistance.toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>

                  {/* Strength bar */}
                  <div className="h-1.5 rounded-full bg-white/[0.06] mb-4 max-w-xs">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-700",
                        aiSignal.direction === "BULLISH"  ? "bg-emerald-400" :
                        aiSignal.direction === "BEARISH"  ? "bg-red-400" :
                                                            "bg-amber-400",
                      )}
                      style={{ width: `${aiSignal.strength}%` }}
                    />
                  </div>

                  {/* Action box */}
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4 mb-4">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1.5">Recommended Action</p>
                    <p className={cn(
                      "text-base font-bold mb-1",
                      aiSignal.direction === "BULLISH"  ? "text-emerald-400" :
                      aiSignal.direction === "BEARISH"  ? "text-red-400" :
                                                          "text-amber-400",
                    )}>
                      {aiSignal.action}
                    </p>
                    <p className="text-xs text-muted-foreground leading-relaxed">{aiSignal.strategy}</p>
                    <p className="text-[11px] text-muted-foreground/70 mt-2 font-mono">{aiSignal.riskReward}</p>
                  </div>
                </div>

                {/* Right: Reasoning factors */}
                <div className="w-[340px] shrink-0 hidden xl:block">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-3">Analysis Breakdown</p>
                  <div className="space-y-2">
                    {aiSignal.reasons.map(r => (
                      <div key={r.factor} className="flex items-start gap-2.5">
                        <div className={cn(
                          "mt-0.5 h-5 w-5 rounded-md flex items-center justify-center shrink-0",
                          r.sentiment === "bullish"  ? "bg-emerald-500/15" :
                          r.sentiment === "bearish"  ? "bg-red-500/15" :
                                                       "bg-white/[0.06]",
                        )}>
                          {r.sentiment === "bullish"  ? <TrendingUp className="h-3 w-3 text-emerald-400" /> :
                           r.sentiment === "bearish"  ? <TrendingDown className="h-3 w-3 text-red-400" /> :
                                                        <Activity className="h-3 w-3 text-muted-foreground" />}
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold text-foreground">{r.factor}</p>
                          <p className="text-[10px] text-muted-foreground leading-snug">{r.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Mobile reasons (below on smaller screens) */}
              <div className="xl:hidden mt-4 pt-4 border-t border-white/[0.06]">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-3">Analysis Breakdown</p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {aiSignal.reasons.map(r => (
                    <div key={r.factor} className="flex items-start gap-2 rounded-lg border border-white/[0.05] bg-white/[0.02] p-2.5">
                      <div className={cn(
                        "mt-0.5 h-4 w-4 rounded flex items-center justify-center shrink-0",
                        r.sentiment === "bullish"  ? "bg-emerald-500/15" :
                        r.sentiment === "bearish"  ? "bg-red-500/15" :
                                                     "bg-white/[0.06]",
                      )}>
                        {r.sentiment === "bullish"  ? <TrendingUp className="h-2.5 w-2.5 text-emerald-400" /> :
                         r.sentiment === "bearish"  ? <TrendingDown className="h-2.5 w-2.5 text-red-400" /> :
                                                      <Activity className="h-2.5 w-2.5 text-muted-foreground" />}
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-foreground">{r.factor}</p>
                        <p className="text-[9px] text-muted-foreground leading-snug">{r.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Disclaimer */}
              <p className="text-[9px] text-muted-foreground/40 mt-4 italic">
                This signal is generated algorithmically based on real-time OI, IV, PCR, and max pain data. It is not financial advice. Always do your own analysis and manage risk appropriately.
              </p>
            </div>
          )}

          {/* ── Claude AI Analysis Panel ─────────────────────────────────── */}
          {ai.error && (
            <div className="rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] px-5 py-4 flex items-center gap-3">
              <AlertCircle className="h-5 w-5 text-rose-400 shrink-0" />
              <p className="text-sm text-rose-400">{ai.error}</p>
            </div>
          )}

          {ai.analysis && (
            <div className="rounded-2xl border border-violet-500/25 bg-violet-500/[0.03] p-6 space-y-5">
              {/* Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-violet-500/20 to-purple-500/10 border border-violet-500/20 flex items-center justify-center">
                    <Brain className="h-5 w-5 text-violet-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">Claude AI Market Analysis</h3>
                    <p className="text-[10px] text-muted-foreground">
                      Powered by Claude Sonnet
                      {ai.usage && (
                        <span className="ml-2 text-violet-400/60">
                          {ai.usage.cacheReadTokens > 0 ? `Cache hit` : `${ai.usage.inputTokens + ai.usage.outputTokens} tokens`}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <button onClick={ai.clear} className="text-muted-foreground hover:text-foreground transition-colors">
                  <span className="text-xs">Dismiss</span>
                </button>
              </div>

              {/* Summary */}
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
                <p className="text-sm text-foreground leading-relaxed">{ai.analysis.summary}</p>
              </div>

              {/* Regime + Sentiment row */}
              <div className="grid sm:grid-cols-2 gap-4">
                {/* Regime */}
                <div className={cn("rounded-xl border p-4",
                  ai.analysis.regime.classification.includes("BULL") ? "border-emerald-500/20 bg-emerald-500/[0.04]" :
                  ai.analysis.regime.classification.includes("BEAR") ? "border-red-500/20 bg-red-500/[0.04]" :
                  "border-amber-500/20 bg-amber-500/[0.04]",
                )}>
                  <div className="flex items-center gap-2 mb-2">
                    <Gauge className="h-4 w-4 text-violet-400" />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Market Regime</span>
                  </div>
                  <p className={cn("text-lg font-extrabold",
                    ai.analysis.regime.classification.includes("BULL") ? "text-emerald-400" :
                    ai.analysis.regime.classification.includes("BEAR") ? "text-red-400" : "text-amber-400",
                  )}>{ai.analysis.regime.classification.replace(/_/g, " ")}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="h-1.5 flex-1 rounded-full bg-white/[0.06]">
                      <div className="h-full rounded-full bg-violet-400 transition-all" style={{ width: `${ai.analysis.regime.confidence}%` }} />
                    </div>
                    <span className="text-[10px] font-mono text-muted-foreground">{ai.analysis.regime.confidence}%</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-2">{ai.analysis.regime.reasoning}</p>
                </div>

                {/* Sentiment */}
                <div className={cn("rounded-xl border p-4",
                  ai.analysis.sentiment.overall === "BULLISH" ? "border-emerald-500/20 bg-emerald-500/[0.04]" :
                  ai.analysis.sentiment.overall === "BEARISH" ? "border-red-500/20 bg-red-500/[0.04]" :
                  "border-amber-500/20 bg-amber-500/[0.04]",
                )}>
                  <div className="flex items-center gap-2 mb-2">
                    <Activity className="h-4 w-4 text-violet-400" />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Sentiment</span>
                  </div>
                  <p className={cn("text-lg font-extrabold",
                    ai.analysis.sentiment.overall === "BULLISH" ? "text-emerald-400" :
                    ai.analysis.sentiment.overall === "BEARISH" ? "text-red-400" : "text-amber-400",
                  )}>{ai.analysis.sentiment.overall} — {ai.analysis.sentiment.strength}%</p>
                  <div className="space-y-1.5 mt-2">
                    {ai.analysis.sentiment.factors.map((f, i) => (
                      <div key={i} className="flex items-start gap-2">
                        {f.signal === "BULLISH" ? <ArrowUpRight className="h-3 w-3 text-emerald-400 mt-0.5 shrink-0" /> :
                         f.signal === "BEARISH" ? <ArrowDownRight className="h-3 w-3 text-red-400 mt-0.5 shrink-0" /> :
                         <Minus className="h-3 w-3 text-muted-foreground mt-0.5 shrink-0" />}
                        <div>
                          <span className="text-[10px] font-semibold text-foreground">{f.name}: </span>
                          <span className="text-[10px] text-muted-foreground">{f.detail}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Trade Recommendations */}
              {ai.analysis.trades.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Target className="h-4 w-4 text-violet-400" />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Trade Recommendations</span>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {ai.analysis.trades.map((t, i) => (
                      <div key={i} className={cn("rounded-xl border p-4",
                        t.action === "BUY" ? "border-emerald-500/15 bg-emerald-500/[0.03]" : "border-red-500/15 bg-red-500/[0.03]",
                      )}>
                        <div className="flex items-center justify-between mb-2">
                          <span className={cn("text-xs font-bold",
                            t.action === "BUY" ? "text-emerald-400" : "text-red-400",
                          )}>{t.action} — {t.instrument}</span>
                          <span className="text-[9px] font-mono text-muted-foreground">{t.confidence}% conf</span>
                        </div>
                        <p className="text-[10px] text-muted-foreground mb-2">{t.strategy}</p>
                        <div className="grid grid-cols-3 gap-2 text-[9px]">
                          <div>
                            <span className="text-muted-foreground block">Entry</span>
                            <span className="font-mono text-foreground font-semibold">{t.entry}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground block">Target</span>
                            <span className="font-mono text-emerald-400 font-semibold">{t.target}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground block">SL</span>
                            <span className="font-mono text-red-400 font-semibold">{t.stoploss}</span>
                          </div>
                        </div>
                        <p className="text-[9px] text-muted-foreground mt-2 italic">{t.reasoning}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Risk Analysis */}
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
                <div className="flex items-center gap-2 mb-3">
                  <ShieldCheck className="h-4 w-4 text-violet-400" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Risk Analysis</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
                  <div>
                    <span className="text-[9px] text-muted-foreground block">Support</span>
                    <span className="text-sm font-bold font-mono text-emerald-400">{ai.analysis.risk.supportLevel?.toLocaleString("en-IN")}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-muted-foreground block">Resistance</span>
                    <span className="text-sm font-bold font-mono text-red-400">{ai.analysis.risk.resistanceLevel?.toLocaleString("en-IN")}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-muted-foreground block">Max Pain</span>
                    <span className="text-sm font-bold font-mono text-amber-400">{ai.analysis.risk.maxPainStrike?.toLocaleString("en-IN")}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-muted-foreground block">Position Sizing</span>
                    <span className="text-[10px] font-medium text-foreground">{ai.analysis.risk.positionSizing}</span>
                  </div>
                </div>
                {ai.analysis.risk.keyRisks?.length > 0 && (
                  <div>
                    <span className="text-[9px] text-muted-foreground block mb-1">Key Risks</span>
                    <ul className="space-y-1">
                      {ai.analysis.risk.keyRisks.map((r, i) => (
                        <li key={i} className="text-[10px] text-muted-foreground flex items-start gap-1.5">
                          <AlertCircle className="h-3 w-3 text-amber-400 mt-0.5 shrink-0" />
                          {r}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <p className="text-[9px] text-muted-foreground/40 italic">
                AI analysis powered by Claude (Anthropic). This is not financial advice. Always verify with your own analysis and manage risk appropriately. Cost: ~₹1-2 per analysis.
              </p>
            </div>
          )}

          {/* ── Charts Row ─────────────────────────────────────────────────── */}
          <div className="grid lg:grid-cols-2 gap-5">
            {/* IV Smile */}
            <div className="rounded-2xl border border-border/50 bg-card p-5">
              <div className="flex items-center gap-2 mb-4">
                <Flame className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">IV Smile / Skew</h3>
                <span className="ml-auto text-[10px] text-muted-foreground">Strike vs Implied Volatility</span>
              </div>
              <IVSmileChart data={analysis} spot={spotPrice} />
            </div>

            {/* OI Distribution */}
            <div className="rounded-2xl border border-border/50 bg-card p-5">
              <div className="flex items-center gap-2 mb-4">
                <BarChart3 className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">OI Distribution</h3>
                <span className="ml-auto text-[10px] text-muted-foreground">Call OI vs Put OI by Strike</span>
              </div>
              <OIBarsChart data={analysis} spot={spotPrice} maxPain={maxPain} />
            </div>
          </div>

          {/* ── OI & Volume Summary ────────────────────────────────────────── */}
          <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-border/50 bg-card p-5">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Total Call OI</p>
              <p className="text-xl font-extrabold text-emerald-400 font-mono">{fmtNum(oiConc.totalCeOI)}</p>
            </div>
            <div className="rounded-2xl border border-border/50 bg-card p-5">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Total Put OI</p>
              <p className="text-xl font-extrabold text-red-400 font-mono">{fmtNum(oiConc.totalPeOI)}</p>
            </div>
            <div className="rounded-2xl border border-border/50 bg-card p-5">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Total Call Volume</p>
              <p className="text-xl font-extrabold text-emerald-400 font-mono">{fmtNum(oiConc.totalCeVol)}</p>
            </div>
            <div className="rounded-2xl border border-border/50 bg-card p-5">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Total Put Volume</p>
              <p className="text-xl font-extrabold text-red-400 font-mono">{fmtNum(oiConc.totalPeVol)}</p>
            </div>
          </div>

          {/* ── Net OI & Cumulative OI Charts ─────────────────────────────── */}
          <div className="grid lg:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-border/50 bg-card p-5">
              <div className="flex items-center gap-2 mb-4">
                <Activity className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">Net OI (PE - CE)</h3>
                <span className="ml-auto text-[10px] text-muted-foreground">+ve = put writers dominating (bullish), -ve = call writers (bearish)</span>
              </div>
              <NetOIChart data={analysis} />
            </div>
            <div className="rounded-2xl border border-border/50 bg-card p-5">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">Cumulative OI</h3>
                <span className="ml-auto text-[10px] text-muted-foreground">Running sum from lowest strike — crossover = sentiment shift</span>
              </div>
              <CumulativeOIChart data={analysis} />
            </div>
          </div>

          {/* ── Multi-Strike OI Sentiment ─────────────────────────────────── */}
          <div className="rounded-2xl border border-border/50 bg-card p-5">
            <div className="flex items-center gap-2 mb-4">
              <Target className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-bold text-foreground">Multi-Strike OI Sentiment</h3>
              <span className="ml-auto text-[10px] text-muted-foreground">Zone-wise PCR & OI balance to determine market bias</span>
            </div>

            {/* Overall verdict */}
            <div className={cn(
              "rounded-xl border p-4 mb-4",
              oiZones.overall.sentiment === "BULLISH"  ? "border-emerald-500/25 bg-emerald-500/[0.04]" :
              oiZones.overall.sentiment === "BEARISH"  ? "border-red-500/25 bg-red-500/[0.04]" :
                                                          "border-amber-500/25 bg-amber-500/[0.04]",
            )}>
              <div className="flex items-center gap-3">
                <div className={cn(
                  "h-10 w-10 rounded-xl flex items-center justify-center",
                  oiZones.overall.sentiment === "BULLISH"  ? "bg-emerald-500/20" :
                  oiZones.overall.sentiment === "BEARISH"  ? "bg-red-500/20" :
                                                              "bg-amber-500/20",
                )}>
                  {oiZones.overall.sentiment === "BULLISH"  ? <TrendingUp className="h-5 w-5 text-emerald-400" /> :
                   oiZones.overall.sentiment === "BEARISH"  ? <TrendingDown className="h-5 w-5 text-red-400" /> :
                                                               <Activity className="h-5 w-5 text-amber-400" />}
                </div>
                <div>
                  <p className={cn(
                    "text-base font-extrabold",
                    oiZones.overall.sentiment === "BULLISH"  ? "text-emerald-400" :
                    oiZones.overall.sentiment === "BEARISH"  ? "text-red-400" :
                                                                "text-amber-400",
                  )}>
                    Overall OI Sentiment: {oiZones.overall.sentiment}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Aggregate PCR: {oiZones.overall.pcr.toFixed(2)} | Net OI: {oiZones.overall.netOI > 0 ? "+" : ""}{fmtNum(oiZones.overall.netOI)} |
                    {oiZones.overall.pcr > 1.2 ? " Heavy put writing = strong support below" :
                     oiZones.overall.pcr < 0.8 ? " Heavy call writing = resistance above" :
                     " Balanced OI = range-bound expectations"}
                  </p>
                </div>
                <div className="ml-auto text-right hidden sm:block">
                  <p className="text-[10px] text-muted-foreground">Bullish Zones</p>
                  <p className="text-lg font-bold text-emerald-400 font-mono">{oiZones.zones.filter(z => z.sentiment === "BULLISH").length}/{oiZones.zones.length}</p>
                </div>
              </div>
            </div>

            {/* Zone breakdown table */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/30">
                    <th className="text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground py-2 px-2">Zone</th>
                    <th className="text-right text-[10px] font-bold uppercase tracking-wider text-emerald-400 py-2 px-2">Call OI</th>
                    <th className="text-right text-[10px] font-bold uppercase tracking-wider text-red-400 py-2 px-2">Put OI</th>
                    <th className="text-right text-[10px] font-bold uppercase tracking-wider text-muted-foreground py-2 px-2">PCR</th>
                    <th className="text-right text-[10px] font-bold uppercase tracking-wider text-muted-foreground py-2 px-2">Net OI</th>
                    <th className="text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground py-2 px-2">Bias</th>
                    <th className="text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground py-2 px-2 w-48">OI Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {oiZones.zones.map(z => {
                    const totalOI = z.totalCeOI + z.totalPeOI;
                    const cePct = totalOI > 0 ? (z.totalCeOI / totalOI) * 100 : 50;
                    const pePct = 100 - cePct;
                    return (
                      <tr key={z.label} className="border-b border-border/10 hover:bg-accent/30 transition-colors">
                        <td className="py-2.5 px-2 text-xs font-medium text-foreground">{z.label}</td>
                        <td className="py-2.5 px-2 text-xs font-mono text-right text-emerald-400">{fmtNum(z.totalCeOI)}</td>
                        <td className="py-2.5 px-2 text-xs font-mono text-right text-red-400">{fmtNum(z.totalPeOI)}</td>
                        <td className={cn("py-2.5 px-2 text-xs font-mono text-right font-bold",
                          z.pcr > 1.2 ? "text-emerald-400" : z.pcr < 0.8 ? "text-red-400" : "text-amber-400"
                        )}>{z.pcr.toFixed(2)}</td>
                        <td className={cn("py-2.5 px-2 text-xs font-mono text-right",
                          z.netOI > 0 ? "text-emerald-400" : "text-red-400"
                        )}>{z.netOI > 0 ? "+" : ""}{fmtNum(z.netOI)}</td>
                        <td className="py-2.5 px-2 text-center">
                          <span className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold",
                            z.sentiment === "BULLISH"  ? "bg-emerald-500/15 text-emerald-400" :
                            z.sentiment === "BEARISH"  ? "bg-red-500/15 text-red-400" :
                                                          "bg-amber-500/15 text-amber-400",
                          )}>
                            {z.sentiment === "BULLISH" ? <TrendingUp className="h-2.5 w-2.5" /> :
                             z.sentiment === "BEARISH" ? <TrendingDown className="h-2.5 w-2.5" /> :
                                                          <Activity className="h-2.5 w-2.5" />}
                            {z.sentiment}
                          </span>
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-1">
                            <div className="flex-1 h-3 rounded-full bg-white/[0.04] overflow-hidden flex">
                              <div className="h-full bg-emerald-500/60 rounded-l-full" style={{ width: `${cePct}%` }} />
                              <div className="h-full bg-red-500/60 rounded-r-full" style={{ width: `${pePct}%` }} />
                            </div>
                            <span className="text-[9px] text-muted-foreground w-16 text-right font-mono">{cePct.toFixed(0)}:{pePct.toFixed(0)}</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* OI Interpretation guide */}
            <div className="mt-4 pt-3 border-t border-border/20 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-lg border border-emerald-500/15 bg-emerald-500/[0.03] p-2.5">
                <p className="text-[9px] font-bold uppercase tracking-wider text-emerald-400 mb-1">Bullish Signal</p>
                <p className="text-[10px] text-muted-foreground leading-snug">PCR &gt; 1.2 — More puts being written than calls. Put sellers expect market to hold or rise. Strong support building.</p>
              </div>
              <div className="rounded-lg border border-red-500/15 bg-red-500/[0.03] p-2.5">
                <p className="text-[9px] font-bold uppercase tracking-wider text-red-400 mb-1">Bearish Signal</p>
                <p className="text-[10px] text-muted-foreground leading-snug">PCR &lt; 0.8 — More calls being written than puts. Call sellers expect market to stall or fall. Resistance building.</p>
              </div>
              <div className="rounded-lg border border-amber-500/15 bg-amber-500/[0.03] p-2.5">
                <p className="text-[9px] font-bold uppercase tracking-wider text-amber-400 mb-1">Neutral / Range</p>
                <p className="text-[10px] text-muted-foreground leading-snug">PCR 0.8–1.2 — Balanced OI. Neither side dominant. Expect range-bound movement between support and resistance.</p>
              </div>
            </div>
          </div>

          {/* ── Greeks Heatmaps ────────────────────────────────────────────── */}
          {hasGreeks && (
            <div className="grid lg:grid-cols-2 gap-5">
              {([
                { metric: "delta" as const, label: "Delta", icon: Zap,   desc: "Rate of change of option price" },
                { metric: "gamma" as const, label: "Gamma", icon: Flame, desc: "Rate of change of delta" },
                { metric: "theta" as const, label: "Theta", icon: Wind,  desc: "Time decay per day" },
                { metric: "vega"  as const, label: "Vega",  icon: Waves, desc: "Sensitivity to volatility change" },
              ]).map(g => (
                <div key={g.metric} className="rounded-2xl border border-border/50 bg-card p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <g.icon className="h-4 w-4 text-primary" />
                    <h3 className="text-sm font-bold text-foreground">{g.label} Heatmap</h3>
                    <span className="ml-auto text-[10px] text-muted-foreground">{g.desc}</span>
                  </div>
                  <GreeksHeatmap data={analysis} metric={g.metric} label={g.label} />
                </div>
              ))}
            </div>
          )}

          {!hasGreeks && (
            <div className="rounded-2xl border border-border/50 bg-card p-8 text-center">
              <Zap className="mx-auto h-8 w-8 text-muted-foreground/30 mb-2" />
              <p className="text-sm text-muted-foreground">Greeks data not available from Dhan for this expiry.</p>
              <p className="text-xs text-muted-foreground/60 mt-1">Greeks (Delta, Gamma, Theta, Vega) heatmaps will appear when the API returns Greeks data.</p>
            </div>
          )}
        </>
      )}

      {/* Empty state */}
      {!hasData && !chainLoading && !accountsLoading && !error && (
        <div className="flex flex-col items-center justify-center py-20">
          <BarChart3 className="h-12 w-12 text-muted-foreground/20 mb-4" />
          <p className="text-base text-muted-foreground mb-1">Select an index and expiry to begin</p>
          <p className="text-xs text-muted-foreground/60">Analytics will load automatically once you have an account configured</p>
        </div>
      )}
    </div>
  );
}
