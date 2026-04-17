"use client";

import { useState } from "react";
import type { OHLCBar, IndicatorSeries, IndicatorConfig } from "./indicators";
import type { SignalBacktestResult } from "./strategy-engine";

// ── Palette ────────────────────────────────────────────────────────────────────

const EMA_COLORS = {
  ema9:   "#f59e0b",
  ema20:  "#60a5fa",
  ema50:  "#a78bfa",
  ema200: "#f472b6",
};
const VWAP_COLOR = "#fbbf24";
const ST_BULL    = "#22c55e";
const ST_BEAR    = "#ef4444";
const PIVOT_COLORS: Record<string, string> = {
  r3: "rgba(239,68,68,0.55)", r2: "rgba(239,68,68,0.38)", r1: "rgba(239,68,68,0.22)",
  pp: "rgba(255,255,255,0.35)",
  s1: "rgba(34,197,94,0.22)",  s2: "rgba(34,197,94,0.38)",  s3: "rgba(34,197,94,0.55)",
};

// ── Types ──────────────────────────────────────────────────────────────────────

interface ChartProps {
  bars:       OHLCBar[];
  ind:        IndicatorSeries;
  cfg:        IndicatorConfig;
  signals?:   SignalBacktestResult["signalDates"];
  window?:    number;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function barDateStr(ts: number) { return new Date(ts * 1000).toISOString().split("T")[0]; }
function barTimeStr(ts: number) {
  const d = new Date(ts * 1000);
  return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
}

// ── Chart ──────────────────────────────────────────────────────────────────────

export function CandleChart({ bars, ind, cfg, signals, window: win = 100 }: ChartProps) {
  const [tooltip, setTooltip] = useState<{ x: number; y: number; label: string } | null>(null);
  const [offset,  setOffset]  = useState(0);

  if (!bars.length) return (
    <div className="flex items-center justify-center h-64 text-xs text-muted-foreground">
      Load data to view chart
    </div>
  );

  const total = bars.length;
  const end   = Math.max(win, total - offset);
  const start = Math.max(0, end - win);
  const sl    = bars.slice(start, Math.min(end, total));
  const il    = {
    ema9:    ind.ema9.slice(start, end),
    ema20:   ind.ema20.slice(start, end),
    ema50:   ind.ema50.slice(start, end),
    ema200:  ind.ema200.slice(start, end),
    vwap:    ind.vwap.slice(start, end),
    stValue: ind.stValue.slice(start, end),
    stDir:   ind.stDir.slice(start, end),
    pivot:   ind.pivot.slice(start, end),
    fib:     ind.fib.slice(start, end),
  };
  const n = sl.length;
  if (n === 0) return null;

  // ── Geometry ──
  const W = 960, H = 360;
  const P = { t: 20, r: 76, b: 32, l: 68 };
  const VOL_H = 40;
  const pw = W - P.l - P.r;
  const ph = H - P.t - P.b - VOL_H - 8;
  const volY0 = P.t + ph + 8;

  const toX = (i: number) => P.l + (i / Math.max(n - 1, 1)) * pw;
  const candleW = Math.max(1.5, Math.floor(pw / n) - 1);

  // ── Price range (extend to include all active indicator values) ──
  const allPx: number[] = [];
  for (const b of sl) { allPx.push(b.high, b.low); }
  (["ema9","ema20","ema50","ema200","vwap","stValue"] as const).forEach(k => {
    (il[k] as (number | null)[]).forEach(v => v !== null && allPx.push(v));
  });
  const pvtArr = [...il.pivot, ...il.fib].filter(p => p !== null);
  pvtArr.forEach(p => p && Object.values(p).forEach(v => allPx.push(v)));

  const minP  = Math.min(...allPx);
  const maxP  = Math.max(...allPx);
  const rng   = maxP - minP || 1;
  const pad   = rng * 0.04;

  const toY = (v: number) => P.t + ((maxP + pad - v) / (rng + 2 * pad)) * ph;

  // Volume
  const maxVol  = Math.max(...sl.map(b => b.volume), 1);
  const toVolH  = (v: number) => (v / maxVol) * VOL_H;

  // ── Y-axis ticks ──
  const yTicks = Array.from({ length: 6 }, (_, i) => {
    const v = minP + (i / 5) * rng;
    return { y: toY(v), label: v >= 1000 ? v.toFixed(0) : v.toFixed(1) };
  });

  // ── X-axis ticks ──
  const xStep  = Math.max(1, Math.floor(n / 7));
  const xTicks = sl
    .filter((_, i) => i % xStep === 0 || i === n - 1)
    .map(b => {
      const i = sl.indexOf(b);
      const ts = b.timestamp;
      const label = cfg.isIntraday
        ? `${barDateStr(ts).slice(5)} ${barTimeStr(ts)}`   // "MM-DD HH:MM"
        : `${new Date(ts * 1000).getDate()}/${new Date(ts * 1000).getMonth() + 1}`;
      return { x: toX(i), label };
    });

  // ── Session separator lines (intraday only) ──
  const sessionSeps: number[] = [];
  if (cfg.isIntraday) {
    let prevDate = "";
    for (let i = 0; i < sl.length; i++) {
      const d = barDateStr(sl[i].timestamp);
      if (i > 0 && d !== prevDate) sessionSeps.push(toX(i));
      prevDate = d;
    }
  }

  // ── Build polyline segments for indicator ──
  function buildLine(vals: (number | null)[]) {
    const segs: string[] = [];
    let seg: { x: number; y: number }[] = [];
    for (let i = 0; i < vals.length; i++) {
      if (vals[i] !== null) {
        seg.push({ x: toX(i), y: toY(vals[i]!) });
      } else if (seg.length) {
        segs.push(seg.map((p, j) => `${j===0?"M":"L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "));
        seg = [];
      }
    }
    if (seg.length) segs.push(seg.map((p, j) => `${j===0?"M":"L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "));
    return segs;
  }

  // ── SuperTrend colored segments ──
  const stSegs: { d: string; bull: boolean }[] = [];
  {
    let ss = -1, sb = false;
    for (let i = 0; i < il.stValue.length; i++) {
      const v = il.stValue[i]; const dir = il.stDir[i];
      if (v === null || dir === null) {
        if (ss >= 0) { stSegs.push({ d: buildLine(il.stValue.slice(ss, i))[0] ?? "", bull: sb }); ss = -1; }
        continue;
      }
      if (ss < 0) { ss = i; sb = dir === 1; continue; }
      if (dir !== (sb ? 1 : -1)) {
        const pts = il.stValue.slice(ss, i+1).map((sv,si) =>
          `${si===0?"M":"L"}${toX(ss+si).toFixed(1)},${toY(sv??0).toFixed(1)}`
        );
        stSegs.push({ d: pts.join(" "), bull: sb });
        ss = i; sb = dir === 1;
      }
    }
    if (ss >= 0) {
      const pts = il.stValue.slice(ss).map((sv,si) =>
        `${si===0?"M":"L"}${toX(ss+si).toFixed(1)},${toY(sv??0).toFixed(1)}`
      );
      stSegs.push({ d: pts.join(" "), bull: sb });
    }
  }

  // ── Most recent pivot levels ──
  const pvtSrc = [...il.pivot, ...il.fib];
  const lastPivot = [...pvtSrc].reverse().find(p => p !== null) ?? null;
  const pivotKeys = lastPivot ? (["r3","r2","r1","pp","s1","s2","s3"] as const) : ([] as const);

  // ── Signal marker positions ──
  const dateToX = new Map<string, number>();
  for (let i = 0; i < sl.length; i++) {
    const key = cfg.isIntraday
      ? `${barDateStr(sl[i].timestamp)} ${barTimeStr(sl[i].timestamp)}`
      : barDateStr(sl[i].timestamp);
    dateToX.set(key, toX(i));
  }

  const getMarkerX = (date: string): number | undefined => {
    if (cfg.isIntraday) return dateToX.get(date);
    return dateToX.get(date);
  };

  const entryMs = (signals ?? []).filter(s => s.type === "ENTRY")
    .map(s => ({ x: getMarkerX(s.date), price: s.price }))
    .filter(m => m.x !== undefined);
  const exitMs  = (signals ?? []).filter(s => s.type === "EXIT")
    .map(s => ({ x: getMarkerX(s.date), price: s.price }))
    .filter(m => m.x !== undefined);

  return (
    <div className="relative select-none">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto cursor-crosshair"
        onMouseMove={e => {
          const rect = e.currentTarget.getBoundingClientRect();
          const mx = (e.clientX - rect.left) * (W / rect.width);
          const my = (e.clientY - rect.top)  * (H / rect.height);
          if (mx < P.l || mx > W - P.r || my < P.t || my > P.t + ph) { setTooltip(null); return; }
          const ci = Math.round((mx - P.l) / pw * (n - 1));
          if (ci < 0 || ci >= n) { setTooltip(null); return; }
          const b  = sl[ci];
          const ts = b.timestamp;
          const dd = cfg.isIntraday
            ? `${barDateStr(ts)} ${barTimeStr(ts)}`
            : barDateStr(ts);
          setTooltip({ x: mx + 4, y: my - 24,
            label: `${dd}  O:${b.open.toFixed(0)}  H:${b.high.toFixed(0)}  L:${b.low.toFixed(0)}  C:${b.close.toFixed(0)}` });
        }}
        onMouseLeave={() => setTooltip(null)}
      >
        {/* Background */}
        <rect x={P.l} y={P.t} width={pw} height={ph} fill="rgba(255,255,255,0.015)" rx={2} />

        {/* Grid */}
        {yTicks.map(tk => (
          <line key={tk.label} x1={P.l} x2={W - P.r} y1={tk.y} y2={tk.y}
            stroke="rgba(255,255,255,0.05)" strokeWidth={1} />
        ))}

        {/* Session separators (intraday) */}
        {sessionSeps.map((x, i) => (
          <line key={`sep-${i}`} x1={x} x2={x} y1={P.t} y2={P.t + ph + VOL_H + 8}
            stroke="rgba(255,255,255,0.12)" strokeWidth={1} strokeDasharray="3,3" />
        ))}

        {/* Pivot / Fib horizontal levels */}
        {cfg.pivotType !== "NONE" && lastPivot && pivotKeys.map(k => {
          const v   = (lastPivot as unknown as Record<string, number>)[k];
          if (v < minP - pad || v > maxP + pad) return null;
          const y   = toY(v);
          const col = PIVOT_COLORS[k] ?? "rgba(255,255,255,0.2)";
          return (
            <g key={k}>
              <line x1={P.l} x2={W - P.r} y1={y} y2={y}
                stroke={col} strokeWidth={1} strokeDasharray="5,3" />
              <text x={W - P.r + 3} y={y + 4} fontSize={8} fill={col}>
                {k.toUpperCase()} {v >= 1000 ? v.toFixed(0) : v.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Volume */}
        {sl.map((b, i) => {
          const bh = toVolH(b.volume);
          return (
            <rect key={i}
              x={toX(i) - candleW / 2} y={volY0 + VOL_H - bh}
              width={candleW} height={bh}
              fill={b.close >= b.open ? "rgba(34,197,94,0.3)" : "rgba(239,68,68,0.3)"} />
          );
        })}

        {/* EMA lines */}
        {cfg.ema9   && buildLine(il.ema9).map((d,i)   => <path key={`e9-${i}`}   d={d} fill="none" stroke={EMA_COLORS.ema9}   strokeWidth={1.5} />)}
        {cfg.ema20  && buildLine(il.ema20).map((d,i)  => <path key={`e20-${i}`}  d={d} fill="none" stroke={EMA_COLORS.ema20}  strokeWidth={1.5} />)}
        {cfg.ema50  && buildLine(il.ema50).map((d,i)  => <path key={`e50-${i}`}  d={d} fill="none" stroke={EMA_COLORS.ema50}  strokeWidth={1.5} />)}
        {cfg.ema200 && buildLine(il.ema200).map((d,i) => <path key={`e200-${i}`} d={d} fill="none" stroke={EMA_COLORS.ema200} strokeWidth={1.5} />)}

        {/* VWAP */}
        {cfg.vwap && buildLine(il.vwap).map((d,i) => (
          <path key={`vw-${i}`} d={d} fill="none" stroke={VWAP_COLOR} strokeWidth={1.5} strokeDasharray="4,2" />
        ))}

        {/* SuperTrend */}
        {cfg.superTrend && stSegs.map((seg, i) => (
          <path key={`st-${i}`} d={seg.d} fill="none"
            stroke={seg.bull ? ST_BULL : ST_BEAR} strokeWidth={2} />
        ))}

        {/* Candles */}
        {sl.map((b, i) => {
          const isUp  = b.close >= b.open;
          const cx    = toX(i);
          const top   = toY(Math.max(b.open, b.close));
          const bot   = toY(Math.min(b.open, b.close));
          const bodyH = Math.max(1, bot - top);
          const col   = isUp ? "#22c55e" : "#ef4444";
          return (
            <g key={i}>
              <line x1={cx} x2={cx} y1={toY(b.high)} y2={toY(b.low)}
                stroke={col} strokeWidth={1} opacity={0.7} />
              <rect x={cx - candleW / 2} y={top} width={candleW} height={bodyH}
                fill={col} opacity={0.85} />
            </g>
          );
        })}

        {/* Signal markers */}
        {entryMs.map((m, i) => {
          const y = toY(m.price!);
          return (
            <g key={`en-${i}`}>
              <polygon points={`${m.x},${y-14} ${m.x!-5},${y-6} ${m.x!+5},${y-6}`}
                fill="#22c55e" opacity={0.95} />
              <text x={m.x} y={y-18} textAnchor="middle" fontSize={7.5} fill="#22c55e" fontWeight="600">ENTRY</text>
            </g>
          );
        })}
        {exitMs.map((m, i) => {
          const y = toY(m.price!);
          return (
            <g key={`ex-${i}`}>
              <polygon points={`${m.x},${y+14} ${m.x!-5},${y+6} ${m.x!+5},${y+6}`}
                fill="#ef4444" opacity={0.95} />
              <text x={m.x} y={y+24} textAnchor="middle" fontSize={7.5} fill="#ef4444" fontWeight="600">EXIT</text>
            </g>
          );
        })}

        {/* Y labels */}
        {yTicks.map(tk => (
          <text key={tk.label} x={P.l - 5} y={tk.y + 3.5}
            textAnchor="end" fontSize={9} fill="rgba(255,255,255,0.4)">{tk.label}</text>
        ))}

        {/* X labels */}
        {xTicks.map((tk, i) => (
          <text key={i} x={tk.x} y={H - 5}
            textAnchor="middle" fontSize={cfg.isIntraday ? 7.5 : 8} fill="rgba(255,255,255,0.3)">{tk.label}</text>
        ))}

        {/* Tooltip */}
        {tooltip && (
          <g>
            <rect x={Math.min(tooltip.x, W - 290)} y={tooltip.y}
              width={tooltip.label.length * 5.6} height={16} rx={3} fill="rgba(0,0,0,0.78)" />
            <text x={Math.min(tooltip.x + 4, W - 286)} y={tooltip.y + 11}
              fontSize={9} fill="#e2e8f0">{tooltip.label}</text>
          </g>
        )}
      </svg>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 px-2 pt-1 text-[10px] text-muted-foreground">
        {cfg.ema9   && <span className="flex items-center gap-1"><span className="h-0.5 w-4 rounded" style={{background:EMA_COLORS.ema9,display:"inline-block"}} />EMA 9</span>}
        {cfg.ema20  && <span className="flex items-center gap-1"><span className="h-0.5 w-4 rounded" style={{background:EMA_COLORS.ema20,display:"inline-block"}} />EMA 20</span>}
        {cfg.ema50  && <span className="flex items-center gap-1"><span className="h-0.5 w-4 rounded" style={{background:EMA_COLORS.ema50,display:"inline-block"}} />EMA 50</span>}
        {cfg.ema200 && <span className="flex items-center gap-1"><span className="h-0.5 w-4 rounded" style={{background:EMA_COLORS.ema200,display:"inline-block"}} />EMA 200</span>}
        {cfg.vwap   && <span className="flex items-center gap-1"><span className="h-0.5 w-4 rounded" style={{background:VWAP_COLOR,display:"inline-block"}} />VWAP</span>}
        {cfg.superTrend && <>
          <span className="flex items-center gap-1"><span className="h-0.5 w-4 rounded" style={{background:ST_BULL,display:"inline-block"}} />ST Bull</span>
          <span className="flex items-center gap-1"><span className="h-0.5 w-4 rounded" style={{background:ST_BEAR,display:"inline-block"}} />ST Bear</span>
        </>}
        {cfg.pivotType !== "NONE" && <span>{cfg.pivotType} Pivots (prev session)</span>}
        {cfg.isIntraday && <span className="text-border">│</span>}
        {cfg.isIntraday && <span className="opacity-50">dashed lines = session boundaries</span>}
      </div>

      {/* Pan controls */}
      {bars.length > win && (
        <div className="flex items-center gap-2 px-2 pt-1 text-[10px] text-muted-foreground">
          <button onClick={() => setOffset(o => Math.min(o + Math.floor(win / 2), total - win))}
            className="px-2 py-0.5 rounded bg-secondary hover:bg-accent">← Older</button>
          <span>{start + 1}–{start + n} of {total}</span>
          <button onClick={() => setOffset(o => Math.max(0, o - Math.floor(win / 2)))}
            className="px-2 py-0.5 rounded bg-secondary hover:bg-accent">Newer →</button>
          <button onClick={() => setOffset(0)}
            className="px-2 py-0.5 rounded bg-secondary hover:bg-accent">Latest</button>
        </div>
      )}
    </div>
  );
}
