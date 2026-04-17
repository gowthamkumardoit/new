"use client";

import { useMemo, useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";

// ── Types ────────────────────────────────────────────────────────────────────

export interface Candle {
  timestamp: number;
  open:      number;
  high:      number;
  low:       number;
  close:     number;
  volume:    number;
}

export interface OverlayLine {
  key:    string;
  label:  string;
  color:  string;
  values: (number | null)[];  // Aligned with candles by index
  width?: number;
  dash?:  string;             // e.g. "4,2" for dashed
}

export interface HorizontalLine {
  price: number;
  color: string;
  label: string;
  dash?: string;
}

export interface TradeMarker {
  time:  number;
  side:  "BUY" | "SELL";
  price: number;
  label?: string;
}

export interface TradingChartProps {
  candles:          Candle[];
  height?:          number;
  overlays?:        OverlayLine[];       // EMA, VWAP, SuperTrend, etc.
  horizontalLines?: HorizontalLine[];    // Pivot, support/resistance
  trades?:          TradeMarker[];       // BUY/SELL markers
  showVolume?:      boolean;
  title?:           string;
}

// ── Formatters ───────────────────────────────────────────────────────────────

function fmtPrice(p: number): string {
  if (p >= 10000) return p.toFixed(0);
  if (p >= 100) return p.toFixed(1);
  return p.toFixed(2);
}

function fmtFull(ts: number): string {
  const d = new Date(ts * 1000);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) + " " +
    d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

// ── Main Component ───────────────────────────────────────────────────────────

export function TradingChart({
  candles: allCandles,
  height = 550,
  overlays = [],
  horizontalLines = [],
  trades = [],
  showVolume = true,
  title,
}: TradingChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  // Zoom & pan state
  const [viewStart, setViewStart]   = useState(0);
  const [viewCount, setViewCount]   = useState(0);
  const [yOffset, setYOffset]       = useState(0);
  const [yZoom, setYZoom]           = useState(1);
  const [hoverIdx, setHoverIdx]     = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{ x: number; y: number; startIdx: number; startYOff: number } | null>(null);

  const total = allCandles.length;
  const effCount = viewCount > 0 ? Math.min(viewCount, total) : total;
  const effStart = viewCount > 0 ? Math.min(viewStart, Math.max(0, total - effCount)) : 0;
  const candles  = allCandles.slice(effStart, effStart + effCount);

  // Slice overlays to match visible range
  const slicedOverlays = useMemo(() =>
    overlays.map(o => ({ ...o, values: o.values.slice(effStart, effStart + effCount) })),
    [overlays, effStart, effCount]
  );

  // Dimensions
  const W = 1000, H = height;
  const PAD = { t: 20, r: 62, b: 40, l: 10 };
  const chartW = W - PAD.l - PAD.r;
  const chartH = H - PAD.t - PAD.b;
  const volH   = showVolume ? chartH * 0.16 : 0;
  const priceH = chartH - volH - (showVolume ? 12 : 0);

  // Stats
  const stats = useMemo(() => {
    if (candles.length === 0) return null;
    const allPrices: number[] = [];
    for (const c of candles) { allPrices.push(c.high, c.low); }
    // Include overlay values in price range
    for (const o of slicedOverlays) {
      for (const v of o.values) { if (v !== null && v !== undefined) allPrices.push(v); }
    }
    for (const hl of horizontalLines) allPrices.push(hl.price);

    const rawMin = Math.min(...allPrices);
    const rawMax = Math.max(...allPrices);
    const maxV   = Math.max(...candles.map(c => c.volume), 1);
    const rawRange = rawMax - rawMin || 1;
    const center = (rawMax + rawMin) / 2 + yOffset;
    const half   = (rawRange * 0.54) * yZoom;
    return { minP: center - half, maxP: center + half, range: half * 2, maxV };
  }, [candles, slicedOverlays, horizontalLines, yOffset, yZoom]);

  const isDaily = useMemo(() => {
    if (candles.length < 2) return true;
    return (candles[1].timestamp - candles[0].timestamp) > 3600;
  }, [candles]);

  // Coordinate helpers
  const gap     = candles.length > 0 ? chartW / candles.length : 1;
  const candleW = Math.max(2, Math.min(14, gap * 0.65));
  const px      = (i: number) => PAD.l + gap * i + gap / 2;
  const py      = (price: number) => stats ? PAD.t + priceH - ((price - stats.minP) / stats.range) * priceH : 0;

  // ── Zoom ───────────────────────────────────────────────────────────────────

  function zoomIn() {
    const nc = Math.max(10, Math.round(effCount * 0.7));
    const c  = effStart + Math.round(effCount / 2);
    setViewCount(nc);
    setViewStart(Math.max(0, c - Math.round(nc / 2)));
  }
  function zoomOut() {
    if (effCount >= total) { setViewCount(0); setViewStart(0); return; }
    const nc = Math.min(total, Math.round(effCount * 1.4));
    const c  = effStart + Math.round(effCount / 2);
    setViewCount(nc >= total ? 0 : nc);
    setViewStart(Math.max(0, c - Math.round(nc / 2)));
  }
  function resetZoom() { setViewCount(0); setViewStart(0); setYOffset(0); setYZoom(1); }

  // ── Mouse handlers ─────────────────────────────────────────────────────────

  function handleMouseDown(e: React.MouseEvent) {
    if (!svgRef.current) return;
    setIsDragging(true);
    dragRef.current = { x: e.clientX, y: e.clientY, startIdx: effStart, startYOff: yOffset };
  }

  function handleMouseMove(e: React.MouseEvent) {
    if (!svgRef.current || !stats) return;
    const rect = svgRef.current.getBoundingClientRect();
    const mouseX = ((e.clientX - rect.left) / rect.width) * W;
    const idx = Math.round((mouseX - PAD.l - gap / 2) / gap);
    setHoverIdx(idx >= 0 && idx < candles.length ? idx : null);

    if (isDragging && dragRef.current) {
      const dx = e.clientX - dragRef.current.x;
      const dy = e.clientY - dragRef.current.y;
      if (viewCount > 0) {
        const cpp = effCount / rect.width;
        setViewStart(Math.max(0, Math.min(total - effCount, dragRef.current.startIdx + Math.round(-dx * cpp))));
      }
      const ppp = stats.range / (priceH * (rect.height / H));
      setYOffset(dragRef.current.startYOff + dy * ppp);
    }
  }

  function handleMouseUp() { setIsDragging(false); dragRef.current = null; }
  function handleMouseLeave() { setHoverIdx(null); setIsDragging(false); }

  // Native wheel listener (passive: false to prevent page scroll)
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    function onWheel(e: WheelEvent) {
      e.preventDefault();
      e.stopPropagation();
      if (e.shiftKey) {
        setYZoom(z => e.deltaY < 0 ? Math.max(0.2, z * 0.8) : Math.min(5, z * 1.25));
      } else {
        if (e.deltaY < 0) {
          setViewCount(prev => {
            const cur = prev > 0 ? Math.min(prev, total) : total;
            const next = Math.max(10, Math.round(cur * 0.7));
            setViewStart(s => Math.max(0, s + Math.round(cur / 2) - Math.round(next / 2)));
            return next;
          });
        } else {
          setViewCount(prev => {
            const cur = prev > 0 ? Math.min(prev, total) : total;
            if (cur >= total) { setViewStart(0); return 0; }
            const next = Math.min(total, Math.round(cur * 1.4));
            setViewStart(s => Math.max(0, s + Math.round(cur / 2) - Math.round(next / 2)));
            return next >= total ? 0 : next;
          });
        }
      }
    }
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [total]);

  if (!stats || candles.length === 0) {
    return <div className="flex items-center justify-center text-xs text-muted-foreground" style={{ height }}>No chart data</div>;
  }

  const gridLines = 5;
  const priceStep = stats.range / gridLines;
  const labelInterval = Math.max(1, Math.floor(candles.length / 10));
  const last = candles[candles.length - 1];
  const lastY = py(last.close);
  const lastGreen = last.close >= last.open;
  const hover = hoverIdx !== null ? candles[hoverIdx] : null;

  return (
    <div className="relative select-none" style={{ height }}>
      {/* Controls */}
      <div className="absolute top-2 left-3 z-10 flex items-center gap-1">
        {title && <span className="text-[10px] font-bold text-foreground/60 mr-2">{title}</span>}
        <div className="flex items-center gap-0.5 rounded-lg bg-card/80 backdrop-blur border border-border/40 shadow-sm overflow-hidden">
          <button onClick={zoomIn} className="px-2 py-1 text-[10px] font-bold text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-all" title="Zoom in">+</button>
          <div className="w-px h-4 bg-border/30" />
          <button onClick={zoomOut} className="px-2 py-1 text-[10px] font-bold text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-all" title="Zoom out">−</button>
        </div>
        <div className="flex items-center gap-0.5 rounded-lg bg-card/80 backdrop-blur border border-border/40 shadow-sm overflow-hidden">
          <button onClick={() => setYZoom(z => Math.max(0.2, z * 0.8))} className="px-1.5 py-1 text-[9px] font-bold text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-all" title="Y zoom in">↕+</button>
          <div className="w-px h-4 bg-border/30" />
          <button onClick={() => setYZoom(z => Math.min(5, z * 1.25))} className="px-1.5 py-1 text-[9px] font-bold text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-all" title="Y zoom out">↕−</button>
        </div>
        <button onClick={resetZoom} className="rounded-lg bg-card/80 backdrop-blur border border-border/40 px-2 py-1 text-[10px] font-medium text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-all shadow-sm">Reset</button>
        {(viewCount > 0 || yZoom !== 1) && (
          <span className="text-[8px] text-muted-foreground/40 ml-1">
            {viewCount > 0 ? `${effStart + 1}–${effStart + effCount}/${total}` : ""}
            {yZoom !== 1 ? ` Y:${(1 / yZoom).toFixed(1)}x` : ""}
          </span>
        )}
      </div>

      {/* TradingView-style OHLCV bar — below controls */}
      <div className="absolute top-8 left-3 right-[70px] z-[9] flex items-center gap-3 px-1 h-5 overflow-hidden pointer-events-none">
        {/* OHLCV data (shows hover candle or last candle) */}
        {(() => {
          const c = hover ?? last;
          const g = c.close >= c.open;
          const chg = c.close - c.open;
          const chgPct = c.open > 0 ? (chg / c.open) * 100 : 0;
          return (
            <div className="flex items-center gap-2 text-[9px] font-mono shrink-0">
              <span className="text-muted-foreground/40">O</span>
              <span className={g ? "text-emerald-400" : "text-red-400"}>{fmtPrice(c.open)}</span>
              <span className="text-muted-foreground/40">H</span>
              <span className="text-emerald-400">{fmtPrice(c.high)}</span>
              <span className="text-muted-foreground/40">L</span>
              <span className="text-red-400">{fmtPrice(c.low)}</span>
              <span className="text-muted-foreground/40">C</span>
              <span className={cn("font-bold", g ? "text-emerald-400" : "text-red-400")}>{fmtPrice(c.close)}</span>
              <span className={cn("font-semibold", g ? "text-emerald-400" : "text-red-400")}>
                {chg >= 0 ? "+" : ""}{fmtPrice(chg)} ({chgPct >= 0 ? "+" : ""}{chgPct.toFixed(2)}%)
              </span>
              <span className="text-muted-foreground/40">Vol</span>
              <span className="text-blue-400/70">{c.volume.toLocaleString("en-IN")}</span>
            </div>
          );
        })()}

        {/* Overlay values */}
        {slicedOverlays.map(o => {
          const v = hover && hoverIdx !== null ? o.values[hoverIdx] : o.values[o.values.length - 1];
          return v !== null && v !== undefined ? (
            <span key={o.key} className="text-[9px] font-mono shrink-0" style={{ color: o.color }}>
              {o.label} {fmtPrice(v)}
            </span>
          ) : null;
        })}
      </div>

      {/* Hint */}
      <div className="absolute bottom-1 left-3 z-10 text-[8px] text-muted-foreground/20">
        Drag: pan · Scroll: X zoom · Shift+Scroll: Y zoom
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className={cn("w-full h-auto", isDragging ? "cursor-grabbing" : "cursor-crosshair")}
        style={{ minHeight: height }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
      >
        {/* Background */}
        <rect x={PAD.l} y={PAD.t} width={chartW} height={priceH} rx={4} className="fill-accent/8" />

        {/* Price grid */}
        {Array.from({ length: gridLines + 1 }).map((_, i) => {
          const price = stats.minP + priceStep * i;
          const y = py(price);
          return (
            <g key={`g${i}`}>
              <line x1={PAD.l} y1={y} x2={W - PAD.r} y2={y} stroke="currentColor" className="text-border/15" strokeWidth={0.5} />
              <text x={W - PAD.r + 5} y={y + 3} className="text-muted-foreground/50 fill-current" fontSize={8} fontFamily="monospace">{fmtPrice(price)}</text>
            </g>
          );
        })}

        {/* Horizontal lines (support/resistance/pivots) */}
        {horizontalLines.map((hl, i) => {
          const y = py(hl.price);
          if (y < PAD.t || y > PAD.t + priceH) return null;
          return (
            <g key={`hl${i}`}>
              <line x1={PAD.l} y1={y} x2={W - PAD.r} y2={y}
                stroke={hl.color} strokeWidth={0.8} strokeDasharray={hl.dash ?? "4,3"} opacity={0.6} />
              <text x={PAD.l + 4} y={y - 3} fill={hl.color} fontSize={7} fontWeight={600}>{hl.label}</text>
            </g>
          );
        })}

        {/* Volume bars */}
        {showVolume && (
          <>
            <line x1={PAD.l} y1={PAD.t + priceH + 6} x2={W - PAD.r} y2={PAD.t + priceH + 6}
              stroke="currentColor" className="text-border/20" strokeWidth={0.5} />
            <text x={W - PAD.r + 5} y={PAD.t + priceH + 12} className="text-muted-foreground/30 fill-current" fontSize={7}>VOL</text>
            {candles.map((c, i) => {
              const x = px(i);
              const h = (c.volume / stats.maxV) * volH;
              return <rect key={`v${i}`} x={x - candleW / 2} y={PAD.t + priceH + 12 + volH - h} width={candleW} height={h}
                fill={c.close >= c.open ? "#10b98140" : "#ef444440"} rx={1} />;
            })}
          </>
        )}

        {/* Candles */}
        {candles.map((c, i) => {
          const x = px(i), g = c.close >= c.open;
          const bTop = py(Math.max(c.open, c.close));
          const bBot = py(Math.min(c.open, c.close));
          const bH = Math.max(1, bBot - bTop);
          return (
            <g key={`c${i}`}>
              <line x1={x} y1={py(c.high)} x2={x} y2={py(c.low)} stroke={g ? "#10b981" : "#ef4444"} strokeWidth={1} />
              <rect x={x - candleW / 2} y={bTop} width={candleW} height={bH} fill={g ? "#10b981" : "#ef4444"} rx={candleW > 6 ? 1.5 : 0.5} />
            </g>
          );
        })}

        {/* Overlay lines */}
        {slicedOverlays.map(o => {
          const points: string[] = [];
          for (let i = 0; i < candles.length; i++) {
            const v = o.values[i];
            if (v !== null && v !== undefined) points.push(`${px(i)},${py(v)}`);
          }
          if (points.length < 2) return null;
          return (
            <polyline key={o.key} points={points.join(" ")} fill="none"
              stroke={o.color} strokeWidth={o.width ?? 1.5} strokeLinejoin="round"
              strokeDasharray={o.dash} opacity={0.8} />
          );
        })}

        {/* Current price line */}
        <line x1={PAD.l} y1={lastY} x2={W - PAD.r} y2={lastY}
          stroke={lastGreen ? "#10b981" : "#ef4444"} strokeWidth={0.8} strokeDasharray="3,3" opacity={0.5} />
        <rect x={W - PAD.r + 1} y={lastY - 8} width={54} height={16} rx={4}
          fill={lastGreen ? "#10b981" : "#ef4444"} opacity={0.85} />
        <text x={W - PAD.r + 28} y={lastY + 3} textAnchor="middle" fill="white" fontSize={8.5} fontWeight={700} fontFamily="monospace">
          {fmtPrice(last.close)}
        </text>

        {/* Trade markers */}
        {trades.map((t, i) => {
          const idx = candles.findIndex(c => Math.abs(c.timestamp - t.time) < 300);
          if (idx < 0) return null;
          const x = px(idx), y = py(t.price), b = t.side === "BUY";
          return (
            <g key={`tr${i}`}>
              <polygon points={b ? `${x},${y + 4} ${x - 5},${y + 11} ${x + 5},${y + 11}` : `${x},${y - 4} ${x - 5},${y - 11} ${x + 5},${y - 11}`}
                fill={b ? "#10b981" : "#ef4444"} stroke="white" strokeWidth={0.5} />
              <text x={x} y={b ? y + 19 : y - 14} textAnchor="middle" fill={b ? "#10b981" : "#ef4444"} fontSize={7} fontWeight={700}>
                {t.label ?? (b ? "B" : "S")}
              </text>
            </g>
          );
        })}

        {/* Crosshair */}
        {hoverIdx !== null && hover && (
          <>
            {/* Vertical line */}
            <line x1={px(hoverIdx)} y1={PAD.t} x2={px(hoverIdx)} y2={PAD.t + priceH + (showVolume ? 12 + volH : 0)}
              stroke="currentColor" className="text-muted-foreground/30" strokeWidth={0.5} strokeDasharray="2,2" />
            {/* Horizontal line */}
            <line x1={PAD.l} y1={py(hover.close)} x2={W - PAD.r} y2={py(hover.close)}
              stroke="currentColor" className="text-muted-foreground/30" strokeWidth={0.5} strokeDasharray="2,2" />
            {/* Price label (right axis) */}
            <rect x={W - PAD.r + 1} y={py(hover.close) - 7} width={54} height={14} rx={3} className="fill-muted" opacity={0.9} />
            <text x={W - PAD.r + 28} y={py(hover.close) + 3} textAnchor="middle" className="fill-foreground" fontSize={8} fontFamily="monospace">{fmtPrice(hover.close)}</text>
            {/* Date+time label (bottom axis — over the static labels) */}
            {(() => {
              const axisY2 = PAD.t + priceH + (showVolume ? 12 + volH : 0);
              return (
                <>
                  <rect x={px(hoverIdx) - 55} y={axisY2 + 2} width={110} height={18} rx={4}
                    className="fill-primary" opacity={0.85} />
                  <text x={px(hoverIdx)} y={axisY2 + 14} textAnchor="middle" fill="white" fontSize={8} fontWeight={600} fontFamily="monospace">
                    {fmtFull(hover.timestamp)}
                  </text>
                </>
              );
            })()}
          </>
        )}

        {/* X-axis area */}
        {(() => {
          const axisY = PAD.t + priceH + (showVolume ? 12 + volH : 0); // bottom of chart content
          return (
            <>
              {/* Separator line */}
              <line x1={PAD.l} y1={axisY} x2={W - PAD.r} y2={axisY}
                stroke="currentColor" className="text-border/30" strokeWidth={0.5} />

              {/* Time labels */}
              {candles.map((c, i) => {
                if (i % labelInterval !== 0 && i !== candles.length - 1) return null;
                const d = new Date(c.timestamp * 1000);
                const prevDate = i > 0 ? new Date(candles[i - 1].timestamp * 1000).getDate() : -1;
                const isNewDay = d.getDate() !== prevDate || i === 0;
                const dateStr = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
                const timeStr = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

                return (
                  <g key={`t${i}`}>
                    {/* Tick */}
                    <line x1={px(i)} y1={axisY} x2={px(i)} y2={axisY + 4}
                      stroke="currentColor" className="text-border/30" strokeWidth={0.5} />
                    {/* Time / Date */}
                    <text x={px(i)} y={axisY + 16} textAnchor="middle"
                      className="text-muted-foreground fill-current" fontSize={8.5} fontFamily="monospace">
                      {isDaily ? dateStr : timeStr}
                    </text>
                    {/* Date on day boundary (intraday only) */}
                    {!isDaily && isNewDay && (
                      <text x={px(i)} y={axisY + 28} textAnchor="middle"
                        className="text-foreground/50 fill-current" fontSize={9} fontWeight={700} fontFamily="monospace">
                        {dateStr}
                      </text>
                    )}
                  </g>
                );
              })}
            </>
          );
        })()}
      </svg>
    </div>
  );
}
