"use client";

import { useMemo, useState, useRef, useCallback, useEffect } from "react";
import { cn } from "@/lib/utils";

interface Candle {
  timestamp: number;
  open:      number;
  high:      number;
  low:       number;
  close:     number;
  volume:    number;
}

interface CandlestickChartProps {
  candles:  Candle[];
  height?:  number;
  trades?:  { time: number; side: "BUY" | "SELL"; price: number }[];
}

function fmtTime(ts: number, daily: boolean): string {
  const d = new Date(ts * 1000);
  if (daily) {
    return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  }
  // Intraday: show date + time
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) + " " +
    d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

function fmtTimeShort(ts: number, daily: boolean, showDate: boolean): string {
  const d = new Date(ts * 1000);
  if (daily) return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  if (showDate) return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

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

export function CandlestickChart({ candles: allCandles, height = 550, trades = [] }: CandlestickChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  // ── Zoom & pan state ───────────────────────────────────────────────────────
  const [viewStart, setViewStart]   = useState(0);       // first visible candle index (X pan)
  const [viewCount, setViewCount]   = useState(0);       // 0 = show all (X zoom)
  const [yOffset, setYOffset]       = useState(0);       // vertical pan offset in price units
  const [yZoom, setYZoom]           = useState(1);       // vertical zoom multiplier (1=auto, <1=zoom in, >1=zoom out)
  const [hoverIdx, setHoverIdx]     = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; startIdx: number; startYOffset: number } | null>(null);

  const total = allCandles.length;
  const effectiveCount = viewCount > 0 ? Math.min(viewCount, total) : total;
  const effectiveStart = viewCount > 0 ? Math.min(viewStart, Math.max(0, total - effectiveCount)) : 0;
  const candles = allCandles.slice(effectiveStart, effectiveStart + effectiveCount);

  // Chart dimensions
  const W = 1000, H = height;
  const PAD = { t: 20, r: 62, b: 55, l: 10 };
  const chartW = W - PAD.l - PAD.r;
  const chartH = H - PAD.t - PAD.b;
  const volH = chartH * 0.18;
  const priceH = chartH - volH - 12;

  // ── Stats for visible range (with Y pan/zoom) ──────────────────────────────
  const stats = useMemo(() => {
    if (candles.length === 0) return null;
    const rawMin = Math.min(...candles.map(c => c.low));
    const rawMax = Math.max(...candles.map(c => c.high));
    const maxV   = Math.max(...candles.map(c => c.volume), 1);
    const rawRange = rawMax - rawMin || 1;
    const center = (rawMax + rawMin) / 2 + yOffset;
    const half   = (rawRange * 0.54) * yZoom; // 0.54 = 0.5 + 0.04 padding
    return { minP: center - half, maxP: center + half, range: half * 2, maxV };
  }, [candles, yOffset, yZoom]);

  const isDaily = useMemo(() => {
    if (candles.length < 2) return true;
    return (candles[1].timestamp - candles[0].timestamp) > 3600;
  }, [candles]);

  // ── Coordinate helpers ─────────────────────────────────────────────────────
  const gap = candles.length > 0 ? chartW / candles.length : 1;
  const candleW = Math.max(2, Math.min(14, gap * 0.65));
  const px = (i: number) => PAD.l + gap * i + gap / 2;
  const py = (price: number) => stats ? PAD.t + priceH - ((price - stats.minP) / stats.range) * priceH : 0;

  // ── Zoom ───────────────────────────────────────────────────────────────────
  function zoomIn() {
    const newCount = Math.max(10, Math.round(effectiveCount * 0.7));
    const center = effectiveStart + Math.round(effectiveCount / 2);
    setViewCount(newCount);
    setViewStart(Math.max(0, center - Math.round(newCount / 2)));
  }

  function zoomOut() {
    if (effectiveCount >= total) { setViewCount(0); setViewStart(0); return; }
    const newCount = Math.min(total, Math.round(effectiveCount * 1.4));
    const center = effectiveStart + Math.round(effectiveCount / 2);
    setViewCount(newCount >= total ? 0 : newCount);
    setViewStart(Math.max(0, center - Math.round(newCount / 2)));
  }

  function resetZoom() { setViewCount(0); setViewStart(0); setYOffset(0); setYZoom(1); }

  function yZoomIn() { setYZoom(z => Math.max(0.2, z * 0.8)); }
  function yZoomOut() { setYZoom(z => Math.min(5, z * 1.25)); }
  function yReset() { setYOffset(0); setYZoom(1); }

  // ── Mouse pan (X + Y) ─────────────────────────────────────────────────────
  function handleMouseDown(e: React.MouseEvent) {
    if (!svgRef.current) return;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, startIdx: effectiveStart, startYOffset: yOffset };
  }

  function handleMouseMove(e: React.MouseEvent) {
    if (!svgRef.current || !stats) return;
    const rect = svgRef.current.getBoundingClientRect();
    const mouseX = ((e.clientX - rect.left) / rect.width) * W;
    const idx = Math.round((mouseX - PAD.l - gap / 2) / gap);
    setHoverIdx(idx >= 0 && idx < candles.length ? idx : null);

    if (isDragging && dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;

      // Horizontal pan (move through candles)
      if (viewCount > 0) {
        const candlesPerPixel = effectiveCount / rect.width;
        const shift = Math.round(-dx * candlesPerPixel);
        const newStart = Math.max(0, Math.min(total - effectiveCount, dragStartRef.current.startIdx + shift));
        setViewStart(newStart);
      }

      // Vertical pan (shift price range)
      const pricePerPixel = stats.range / (priceH * (rect.height / H));
      setYOffset(dragStartRef.current.startYOffset + dy * pricePerPixel);
    }
  }

  function handleMouseUp() { setIsDragging(false); dragStartRef.current = null; }
  function handleMouseLeave() { setHoverIdx(null); setIsDragging(false); }

  // ── Wheel zoom — native listener with passive:false to prevent page scroll ──
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;

    function onWheel(e: WheelEvent) {
      e.preventDefault();
      e.stopPropagation();
      if (e.shiftKey) {
        if (e.deltaY < 0) setYZoom(z => Math.max(0.2, z * 0.8));
        else setYZoom(z => Math.min(5, z * 1.25));
      } else {
        if (e.deltaY < 0) {
          // Zoom in
          setViewCount(prev => {
            const cur = prev > 0 ? Math.min(prev, total) : total;
            const next = Math.max(10, Math.round(cur * 0.7));
            const center = viewStart + Math.round(cur / 2);
            setViewStart(Math.max(0, center - Math.round(next / 2)));
            return next;
          });
        } else {
          // Zoom out
          setViewCount(prev => {
            const cur = prev > 0 ? Math.min(prev, total) : total;
            if (cur >= total) { setViewStart(0); return 0; }
            const next = Math.min(total, Math.round(cur * 1.4));
            const center = viewStart + Math.round(cur / 2);
            setViewStart(Math.max(0, center - Math.round(next / 2)));
            return next >= total ? 0 : next;
          });
        }
      }
    }

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [total, viewStart]);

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
      {/* Zoom controls */}
      <div className="absolute top-2 left-3 z-10 flex items-center gap-1">
        {/* X zoom */}
        <div className="flex items-center gap-0.5 rounded-lg bg-card/80 backdrop-blur border border-border/40 shadow-sm overflow-hidden">
          <button onClick={zoomIn} className="px-2 py-1 text-[10px] font-bold text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-all" title="Zoom in (scroll up)">+</button>
          <div className="w-px h-4 bg-border/30" />
          <button onClick={zoomOut} className="px-2 py-1 text-[10px] font-bold text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-all" title="Zoom out (scroll down)">−</button>
        </div>
        {/* Y zoom */}
        <div className="flex items-center gap-0.5 rounded-lg bg-card/80 backdrop-blur border border-border/40 shadow-sm overflow-hidden">
          <button onClick={yZoomIn} className="px-1.5 py-1 text-[9px] font-bold text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-all" title="Y zoom in (Shift+scroll up)">↕+</button>
          <div className="w-px h-4 bg-border/30" />
          <button onClick={yZoomOut} className="px-1.5 py-1 text-[9px] font-bold text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-all" title="Y zoom out (Shift+scroll down)">↕−</button>
        </div>
        <button onClick={resetZoom}
          className="rounded-lg bg-card/80 backdrop-blur border border-border/40 px-2 py-1 text-[10px] font-medium text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-all shadow-sm" title="Reset all zoom/pan">
          Reset
        </button>
        {(viewCount > 0 || yZoom !== 1 || yOffset !== 0) && (
          <span className="text-[8px] text-muted-foreground/40 ml-1">
            {viewCount > 0 ? `${effectiveStart + 1}–${effectiveStart + effectiveCount}/${total}` : ""}
            {yZoom !== 1 ? ` · Y:${(1/yZoom).toFixed(1)}x` : ""}
          </span>
        )}
      </div>

      {/* Help hint */}
      <div className="absolute bottom-1 left-3 z-10 text-[8px] text-muted-foreground/25">
        Drag: pan · Scroll: X zoom · Shift+Scroll: Y zoom
      </div>

      {/* Hover tooltip (OHLCV) */}
      {hover && hoverIdx !== null && (
        <div className="absolute top-2 right-16 z-10 rounded-xl border border-border/50 bg-card/90 backdrop-blur-xl px-3 py-2 shadow-lg text-[10px] space-y-0.5">
          <p className="font-semibold text-foreground text-xs mb-1">{fmtFull(hover.timestamp)}</p>
          <div className="grid grid-cols-2 gap-x-4 font-mono">
            <span className="text-muted-foreground">O</span><span className={cn(hover.open >= hover.close ? "text-red-400" : "text-emerald-400")}>{fmtPrice(hover.open)}</span>
            <span className="text-muted-foreground">H</span><span className="text-emerald-400">{fmtPrice(hover.high)}</span>
            <span className="text-muted-foreground">L</span><span className="text-red-400">{fmtPrice(hover.low)}</span>
            <span className="text-muted-foreground">C</span><span className={cn(hover.close >= hover.open ? "text-emerald-400" : "text-red-400", "font-bold")}>{fmtPrice(hover.close)}</span>
            <span className="text-muted-foreground">Vol</span><span className="text-blue-400">{hover.volume.toLocaleString("en-IN")}</span>
          </div>
          <p className={cn("font-mono font-bold text-xs mt-0.5",
            hover.close >= hover.open ? "text-emerald-400" : "text-red-400")}>
            {hover.close >= hover.open ? "+" : ""}{((hover.close - hover.open) / hover.open * 100).toFixed(2)}%
          </p>
        </div>
      )}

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

        {/* Volume bars */}
        {/* Volume separator line */}
        <line x1={PAD.l} y1={PAD.t + priceH + 6} x2={W - PAD.r} y2={PAD.t + priceH + 6}
          stroke="currentColor" className="text-border/20" strokeWidth={0.5} />
        <text x={W - PAD.r + 5} y={PAD.t + priceH + 12} className="text-muted-foreground/30 fill-current" fontSize={7}>VOL</text>

        {/* Volume bars */}
        {candles.map((c, i) => {
          const x = px(i);
          const h = (c.volume / stats.maxV) * volH;
          return <rect key={`v${i}`} x={x - candleW / 2} y={PAD.t + priceH + 12 + volH - h} width={candleW} height={h}
            fill={c.close >= c.open ? "#10b98140" : "#ef444440"} rx={1} />;
        })}

        {/* Candles */}
        {candles.map((c, i) => {
          const x = px(i), g = c.close >= c.open;
          const bTop = py(Math.max(c.open, c.close));
          const bBot = py(Math.min(c.open, c.close));
          const bH = Math.max(1, bBot - bTop);
          return (
            <g key={`c${i}`}>
              <line x1={x} y1={py(c.high)} x2={x} y2={py(c.low)} stroke={g ? "#10b981" : "#ef4444"} strokeWidth={1} />
              <rect x={x - candleW / 2} y={bTop} width={candleW} height={bH}
                fill={g ? "#10b981" : "#ef4444"} rx={candleW > 6 ? 1.5 : 0.5} />
            </g>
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
              <text x={x} y={b ? y + 19 : y - 14} textAnchor="middle" fill={b ? "#10b981" : "#ef4444"} fontSize={7} fontWeight={700}>{b ? "B" : "S"}</text>
            </g>
          );
        })}

        {/* Crosshair */}
        {hoverIdx !== null && hover && (
          <>
            {/* Vertical line */}
            <line x1={px(hoverIdx)} y1={PAD.t} x2={px(hoverIdx)} y2={PAD.t + priceH}
              stroke="currentColor" className="text-muted-foreground/30" strokeWidth={0.5} strokeDasharray="2,2" />
            {/* Horizontal line at close */}
            <line x1={PAD.l} y1={py(hover.close)} x2={W - PAD.r} y2={py(hover.close)}
              stroke="currentColor" className="text-muted-foreground/30" strokeWidth={0.5} strokeDasharray="2,2" />
            {/* Price label on right */}
            <rect x={W - PAD.r + 1} y={py(hover.close) - 7} width={54} height={14} rx={3}
              className="fill-muted" opacity={0.9} />
            <text x={W - PAD.r + 28} y={py(hover.close) + 3} textAnchor="middle"
              className="fill-foreground" fontSize={8} fontFamily="monospace">{fmtPrice(hover.close)}</text>
            {/* Time label on bottom */}
            <rect x={px(hoverIdx) - 28} y={PAD.t + priceH + 1} width={56} height={14} rx={3}
              className="fill-muted" opacity={0.9} />
            <text x={px(hoverIdx)} y={PAD.t + priceH + 11} textAnchor="middle"
              className="fill-foreground" fontSize={7.5} fontFamily="monospace">{fmtTime(hover.timestamp, isDaily)}</text>
          </>
        )}

        {/* Time labels — two rows: date on day change, time always */}
        {candles.map((c, i) => {
          if (i % labelInterval !== 0 && i !== candles.length - 1) return null;

          const d = new Date(c.timestamp * 1000);
          const prevDate = i > 0 ? new Date(candles[i - 1].timestamp * 1000).getDate() : -1;
          const isNewDay = d.getDate() !== prevDate || i === 0;
          const dateStr = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
          const timeStr = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

          return (
            <g key={`t${i}`}>
              {/* Time */}
              <text x={px(i)} y={H - (isDaily ? 8 : 18)} textAnchor="middle"
                className="text-muted-foreground/50 fill-current" fontSize={7.5} fontFamily="monospace">
                {isDaily ? dateStr : timeStr}
              </text>
              {/* Date (shown on day boundary for intraday) */}
              {!isDaily && isNewDay && (
                <text x={px(i)} y={H - 5} textAnchor="middle"
                  className="text-foreground/40 fill-current" fontSize={8} fontWeight={600} fontFamily="monospace">
                  {dateStr}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
