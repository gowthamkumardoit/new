"use client";

import type { BacktestTrade, MonthlyReturn } from "./engine";
import { fmtInr } from "./engine";

// ── Cumulative P&L Curve with drawdown bands ──────────────────────────────────

export function PnlCurveChart({ trades }: { trades: BacktestTrade[] }) {
  if (trades.length < 2) return null;

  const cumPnl = trades.map(t => t.cumulPnl);
  const W = 800, H = 180;
  const P = { t: 20, r: 20, b: 30, l: 76 };
  const pw = W - P.l - P.r, ph = H - P.t - P.b;

  const minY = Math.min(0, ...cumPnl);
  const maxY = Math.max(0, ...cumPnl);
  const range = maxY - minY || 1;

  const toX = (i: number) => P.l + (i / (cumPnl.length - 1)) * pw;
  const toY = (v: number) => P.t + ((maxY - v) / range) * ph;
  const zeroY = toY(0);

  const pts = cumPnl.map((v, i) => ({ x: toX(i), y: toY(v) }));
  const pathD = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const areaD = `${pathD} L${pts.at(-1)!.x},${zeroY} L${pts[0].x},${zeroY} Z`;
  const isProfit = (cumPnl.at(-1) ?? 0) >= 0;

  // Build drawdown shading: find stretches where cumPnl < running peak
  const ddSegs: { x1: number; x2: number; y1: number; y2: number }[] = [];
  let peak = 0;
  let ddStart = -1;
  for (let i = 0; i < cumPnl.length; i++) {
    if (cumPnl[i] > peak) peak = cumPnl[i];
    const inDD = cumPnl[i] < peak;
    if (inDD && ddStart < 0) ddStart = i;
    if (!inDD && ddStart >= 0) {
      ddSegs.push({ x1: toX(ddStart), x2: toX(i), y1: toY(peak), y2: zeroY });
      ddStart = -1;
    }
  }
  if (ddStart >= 0) {
    ddSegs.push({ x1: toX(ddStart), x2: toX(cumPnl.length - 1), y1: toY(peak), y2: zeroY });
  }

  // Y axis labels (5 ticks)
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => {
    const v = minY + f * range;
    return { y: toY(v), label: fmtInr(v).replace("+", "") };
  });

  // X axis: sample up to 6 date labels
  const step = Math.max(1, Math.floor(trades.length / 6));
  const xLabels = trades
    .filter((_, i) => i % step === 0 || i === trades.length - 1)
    .map((t, _, arr) => ({
      x: toX(trades.indexOf(t)),
      label: t.entryDate.slice(5),  // "MM-DD"
    }));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
      <defs>
        <linearGradient id="pnlGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isProfit ? "#22c55e" : "#ef4444"} stopOpacity="0.28" />
          <stop offset="100%" stopColor={isProfit ? "#22c55e" : "#ef4444"} stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id="ddGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ef4444" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#ef4444" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* Drawdown zones */}
      {ddSegs.map((seg, i) => (
        <rect key={i}
          x={seg.x1} y={P.t}
          width={Math.max(1, seg.x2 - seg.x1)}
          height={ph}
          fill="url(#ddGrad)" />
      ))}

      {/* Grid lines */}
      {ticks.map(tk => (
        <line key={tk.label} x1={P.l} x2={W - P.r}
          y1={tk.y} y2={tk.y}
          stroke="rgba(255,255,255,0.05)" strokeWidth={1} />
      ))}

      {/* Zero line */}
      <line x1={P.l} x2={W - P.r} y1={zeroY} y2={zeroY}
        stroke="rgba(255,255,255,0.18)" strokeWidth={1} strokeDasharray="4,3" />

      {/* Area fill */}
      <path d={areaD} fill="url(#pnlGrad)" />

      {/* P&L line */}
      <path d={pathD} fill="none"
        stroke={isProfit ? "#22c55e" : "#ef4444"}
        strokeWidth={2} strokeLinejoin="round" />

      {/* Trade dots — only if ≤ 100 trades (performance) */}
      {trades.length <= 100 && pts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={2.5}
          fill={trades[i].pnl >= 0 ? "#22c55e" : "#ef4444"}
          opacity={0.75} />
      ))}

      {/* Y labels */}
      {ticks.map(tk => (
        <text key={tk.label} x={P.l - 5} y={tk.y + 3.5}
          textAnchor="end" fontSize={9} fill="rgba(255,255,255,0.38)">{tk.label}</text>
      ))}

      {/* X labels */}
      {xLabels.map(xl => (
        <text key={xl.x} x={xl.x} y={H - 6}
          textAnchor="middle" fontSize={8} fill="rgba(255,255,255,0.3)">{xl.label}</text>
      ))}
    </svg>
  );
}

// ── Per-trade P&L bars ─────────────────────────────────────────────────────────

export function TradePnlBars({ trades }: { trades: BacktestTrade[] }) {
  if (!trades.length) return null;
  const maxAbs = Math.max(...trades.map(t => Math.abs(t.pnl)), 1);
  const W = 800, H = 90;
  const P = { t: 8, r: 20, b: 8, l: 76 };
  const pw = W - P.l - P.r, ph = H - P.t - P.b;
  const barW = Math.max(1.5, (pw / trades.length) - 1);
  const midY = P.t + ph / 2;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
      <line x1={P.l} x2={W - P.r} y1={midY} y2={midY}
        stroke="rgba(255,255,255,0.12)" strokeWidth={1} />
      {trades.map((t, i) => {
        const barH = (Math.abs(t.pnl) / maxAbs) * (ph / 2);
        const isUp = t.pnl >= 0;
        return (
          <rect key={i}
            x={P.l + (i / trades.length) * pw}
            y={isUp ? midY - barH : midY}
            width={barW} height={barH}
            fill={
              t.exitReason === "TARGET"      ? "#22c55e" :
              t.exitReason === "STOPLOSS"    ? "#ef4444" :
              t.exitReason === "TRAILING_SL" ? "#f97316" :
              t.exitReason === "TIME_EXIT"   ? "#60a5fa" :
              "#6b7280"
            }
            opacity={0.8} />
        );
      })}
    </svg>
  );
}

// ── Monthly returns heatmap ────────────────────────────────────────────────────

const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export function MonthlyHeatmap({ data }: { data: MonthlyReturn[] }) {
  if (!data.length) return null;

  // Build grid: years × months
  const years  = Array.from(new Set(data.map(d => d.month.slice(0, 4)))).sort();
  const byKey  = new Map(data.map(d => [d.month, d]));

  const maxAbs = Math.max(...data.map(d => Math.abs(d.pnl)), 1);

  const CW = 54, CH = 24, LW = 40, TH = 20;
  const W = LW + 12 * CW + 4;
  const H = TH + years.length * CH + 4;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
      {/* Month headers */}
      {MONTH_NAMES.map((m, mi) => (
        <text key={m}
          x={LW + mi * CW + CW / 2} y={TH - 5}
          textAnchor="middle" fontSize={9} fill="rgba(255,255,255,0.4)">{m}</text>
      ))}

      {years.map((year, yi) => {
        const y0 = TH + yi * CH;
        return (
          <g key={year}>
            {/* Year label */}
            <text x={LW - 4} y={y0 + CH / 2 + 4}
              textAnchor="end" fontSize={9} fill="rgba(255,255,255,0.5)">{year}</text>

            {MONTH_NAMES.map((_, mi) => {
              const key  = `${year}-${String(mi + 1).padStart(2, "0")}`;
              const cell = byKey.get(key);
              const pnl  = cell?.pnl ?? null;
              const intensity = pnl !== null ? Math.abs(pnl) / maxAbs : 0;
              const fill = pnl === null
                ? "rgba(255,255,255,0.03)"
                : pnl >= 0
                  ? `rgba(34,197,94,${0.12 + intensity * 0.7})`
                  : `rgba(239,68,68,${0.12 + intensity * 0.7})`;

              return (
                <g key={mi}>
                  <rect
                    x={LW + mi * CW + 1} y={y0 + 1}
                    width={CW - 2} height={CH - 2}
                    rx={3} fill={fill}
                  />
                  {pnl !== null && (
                    <text
                      x={LW + mi * CW + CW / 2} y={y0 + CH / 2 + 4}
                      textAnchor="middle" fontSize={8.5}
                      fill={pnl >= 0 ? "#86efac" : "#fca5a5"}
                    >
                      {pnl >= 0
                        ? `+${pnl >= 100000 ? `${(pnl/100000).toFixed(1)}L` : `${Math.round(pnl/1000)}k`}`
                        : `-${Math.abs(pnl) >= 100000 ? `${(Math.abs(pnl)/100000).toFixed(1)}L` : `${Math.round(Math.abs(pnl)/1000)}k`}`
                      }
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

// ── Drawdown chart ─────────────────────────────────────────────────────────────

export function DrawdownChart({ trades }: { trades: BacktestTrade[] }) {
  if (trades.length < 2) return null;

  const W = 800, H = 80;
  const P = { t: 8, r: 20, b: 20, l: 76 };
  const pw = W - P.l - P.r, ph = H - P.t - P.b;

  // Compute drawdown series
  let peak = 0;
  const dd = trades.map(t => {
    if (t.cumulPnl > peak) peak = t.cumulPnl;
    return peak > 0 ? -(peak - t.cumulPnl) / peak * 100 : 0;
  });

  const minDD = Math.min(...dd, -0.01);
  const toX = (i: number) => P.l + (i / (dd.length - 1)) * pw;
  const toY = (v: number) => P.t + (0 - v) / (0 - minDD) * ph;
  const zeroY = P.t;

  const pts  = dd.map((v, i) => ({ x: toX(i), y: toY(v) }));
  const pathD = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const areaD = `${pathD} L${pts.at(-1)!.x},${zeroY} L${pts[0].x},${zeroY} Z`;

  const worstDD = Math.min(...dd);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
      <defs>
        <linearGradient id="ddArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ef4444" stopOpacity="0.05" />
          <stop offset="100%" stopColor="#ef4444" stopOpacity="0.25" />
        </linearGradient>
      </defs>
      <line x1={P.l} x2={W - P.r} y1={zeroY} y2={zeroY}
        stroke="rgba(255,255,255,0.12)" strokeWidth={1} />
      <path d={areaD} fill="url(#ddArea)" />
      <path d={pathD} fill="none" stroke="#ef4444" strokeWidth={1.5} strokeLinejoin="round" opacity={0.85} />
      <text x={P.l - 5} y={P.t + ph + 4}
        textAnchor="end" fontSize={9} fill="rgba(255,255,255,0.38)">
        {worstDD.toFixed(1)}%
      </text>
      <text x={P.l - 5} y={P.t + 4}
        textAnchor="end" fontSize={9} fill="rgba(255,255,255,0.25)">0%</text>
    </svg>
  );
}
