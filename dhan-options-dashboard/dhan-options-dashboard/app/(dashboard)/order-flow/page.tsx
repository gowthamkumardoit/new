"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useAccounts } from "@/lib/hooks";
import { useMarketFeed } from "@/lib/market-feed-context";
import { getEncryptedToken } from "@/lib/firestore";
import { cn } from "@/lib/utils";
import { isMarketOpen, isTradingDay, getNonTradingReason } from "@/lib/market-hours";
import type { FeedTick } from "@/lib/dhan-feed";
import {
  RefreshCw, AlertCircle, TrendingUp, TrendingDown,
  Activity, ChevronDown, ArrowUp, ArrowDown, Minus,
  X, Plus, Zap, BarChart3, Clock, CalendarOff,
  Radio, Wifi, WifiOff,
} from "lucide-react";

// ── Types ───────────────────────────────────────────────────────────────────

type IndexKey = "NIFTY" | "BANKNIFTY" | "SENSEX";

const INDEX_META: Record<IndexKey, { label: string; segment: string; step: number }> = {
  NIFTY:     { label: "NIFTY 50",   segment: "NSE_FNO", step: 50  },
  BANKNIFTY: { label: "BANK NIFTY", segment: "NSE_FNO", step: 100 },
  SENSEX:    { label: "SENSEX",     segment: "BSE_FNO", step: 100 },
};

/** A snapshot of buy/sell state at a point in time */
interface FlowSnapshot {
  time:          number;    // timestamp ms
  totalBuyQty:   number;    // aggregated across strikes
  totalSellQty:  number;
  volume:        number;
  buyDelta:      number;    // change from previous snapshot
  sellDelta:     number;
  netDelta:      number;    // buyDelta - sellDelta (positive = buyers aggressive)
  cumDelta:      number;    // running cumulative net delta
  spot:          number;
}

/** Per-strike live state */
interface StrikeFlow {
  strike:        number;
  optionType:    "CE" | "PE";
  securityId:    string;
  ltp:           number;
  ltq:           number;
  volume:        number;
  oi:            number;
  totalBuyQty:   number;
  totalSellQty:  number;
  buyDelta:      number;
  sellDelta:     number;
  netDelta:      number;
  spread:        number;    // ask - bid from chain
  bidPrice:      number;
  askPrice:      number;
  isATM:         boolean;
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function fmtQty(n: number) {
  const abs = Math.abs(n);
  const sign = n > 0 ? "+" : n < 0 ? "-" : "";
  if (abs >= 10_000_000) return `${sign}${(abs / 10_000_000).toFixed(1)}Cr`;
  if (abs >= 100_000)    return `${sign}${(abs / 100_000).toFixed(1)}L`;
  if (abs >= 1_000)      return `${sign}${(abs / 1_000).toFixed(1)}K`;
  return `${sign}${abs}`;
}

function fmtQtyAbs(n: number) {
  if (n >= 10_000_000) return `${(n / 10_000_000).toFixed(1)}Cr`;
  if (n >= 100_000)    return `${(n / 100_000).toFixed(1)}L`;
  if (n >= 1_000)      return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

// ── Pressure Gauge SVG ──────────────────────────────────────────────────────

function PressureGauge({ buyPct, label }: { buyPct: number; label: string }) {
  // buyPct: 0-100 where 50 = neutral, >50 = buyers dominating
  const W = 240, H = 155;
  const cx = W / 2, cy = 110, r = 80;
  const needleLen = r - 12;
  const angle = Math.PI - (buyPct / 100) * Math.PI;
  const nx = cx + needleLen * Math.cos(angle);
  const ny = cy - needleLen * Math.sin(angle);
  const color = buyPct > 55 ? "#10b981" : buyPct < 45 ? "#ef4444" : "#f59e0b";

  return (
    <div className="text-center">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto max-w-[240px] mx-auto">
        {/* Background arc */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none" stroke="currentColor" className="text-border/20" strokeWidth={12} strokeLinecap="round"
        />
        {/* Sell side (red, left half) */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx} ${cy - r}`}
          fill="none" stroke="#ef4444" strokeWidth={12} strokeLinecap="round" opacity={0.3}
        />
        {/* Buy side (green, right half) */}
        <path
          d={`M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none" stroke="#10b981" strokeWidth={12} strokeLinecap="round" opacity={0.3}
        />

        {/* Scale ticks 0%, 25%, 50%, 75%, 100% */}
        {[0, 25, 50, 75, 100].map(pct => {
          const a = Math.PI - (pct / 100) * Math.PI;
          const outerR = r + 8;
          const tx = cx + outerR * Math.cos(a);
          const ty = cy - outerR * Math.sin(a);
          return (
            <text key={pct} x={tx} y={ty + 4} textAnchor="middle"
              className="text-muted-foreground fill-current" fontSize={8} fontWeight={500}>
              {pct}
            </text>
          );
        })}

        {/* Needle */}
        <line x1={cx} y1={cy} x2={nx} y2={ny}
          stroke={color} strokeWidth={2.5} strokeLinecap="round" />
        <circle cx={cx} cy={cy} r={5} fill={color} />

        {/* Value — inside the gauge, well above center */}
        <text x={cx} y={cy - 30} textAnchor="middle"
          fill={color} fontSize={22} fontWeight={800} className="font-mono">
          {buyPct.toFixed(0)}%
        </text>

        {/* SELL / BUY labels below the arc baseline */}
        <text x={cx - r + 2} y={cy + 22} fill="#ef4444" fontSize={11} fontWeight={700}>SELL</text>
        <text x={cx + r - 30} y={cy + 22} fill="#10b981" fontSize={11} fontWeight={700}>BUY</text>

        {/* Label at bottom */}
        <text x={cx} y={H - 4} textAnchor="middle"
          className="text-muted-foreground fill-current" fontSize={10} fontWeight={700} letterSpacing={1}>
          {label.toUpperCase()}
        </text>
      </svg>
    </div>
  );
}

// ── Cumulative Delta Chart ──────────────────────────────────────────────────

function CumDeltaChart({ snapshots }: { snapshots: FlowSnapshot[] }) {
  if (snapshots.length < 2) return null;

  const W = 900, H = 240, PAD = { t: 25, r: 20, b: 50, l: 65 };
  const cw = W - PAD.l - PAD.r, ch = H - PAD.t - PAD.b;

  const deltas = snapshots.map(s => s.cumDelta);
  const maxAbs = Math.max(...deltas.map(Math.abs), 1);
  const mid = PAD.t + ch / 2;

  const sx = (i: number) => PAD.l + (i / Math.max(snapshots.length - 1, 1)) * cw;
  const sy = (v: number) => mid - (v / maxAbs) * (ch / 2);

  const line = snapshots.map((s, i) => `${sx(i)},${sy(s.cumDelta)}`).join(" ");

  // Fill area
  const fillAbove = snapshots.map((s, i) => {
    const y = sy(s.cumDelta);
    return `${sx(i)},${Math.min(y, mid)}`;
  }).join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
      {/* Grid */}
      <line x1={PAD.l} y1={mid} x2={W - PAD.r} y2={mid} stroke="currentColor" className="text-border/30" strokeWidth={0.5} />
      {[-1, -0.5, 0.5, 1].map(frac => {
        const y = mid - frac * (ch / 2);
        return (
          <g key={frac}>
            <line x1={PAD.l} y1={y} x2={W - PAD.r} y2={y} stroke="currentColor" className="text-border/10" strokeWidth={0.5} />
            <text x={PAD.l - 8} y={y + 3} textAnchor="end" className="text-muted-foreground fill-current" fontSize={8}>{fmtQty(maxAbs * frac)}</text>
          </g>
        );
      })}

      {/* Zero line label */}
      <text x={PAD.l - 8} y={mid + 3} textAnchor="end" className="text-muted-foreground fill-current" fontSize={8}>0</text>

      {/* Filled area under line */}
      {snapshots.length > 1 && (
        <>
          {/* Positive fill */}
          <clipPath id="posClip"><rect x={PAD.l} y={PAD.t} width={cw} height={ch / 2} /></clipPath>
          <polygon
            points={`${sx(0)},${mid} ${line} ${sx(snapshots.length - 1)},${mid}`}
            fill="#10b981" opacity={0.12} clipPath="url(#posClip)"
          />
          {/* Negative fill */}
          <clipPath id="negClip"><rect x={PAD.l} y={mid} width={cw} height={ch / 2} /></clipPath>
          <polygon
            points={`${sx(0)},${mid} ${line} ${sx(snapshots.length - 1)},${mid}`}
            fill="#ef4444" opacity={0.12} clipPath="url(#negClip)"
          />
        </>
      )}

      {/* Line */}
      <polyline points={line} fill="none"
        stroke={deltas[deltas.length - 1] >= 0 ? "#10b981" : "#ef4444"}
        strokeWidth={2} strokeLinejoin="round" />

      {/* Time labels */}
      {snapshots.map((s, i) => {
        if (snapshots.length <= 20 || i % Math.ceil(snapshots.length / 12) === 0 || i === snapshots.length - 1) {
          const d = new Date(s.time);
          return (
            <text key={i} x={sx(i)} y={PAD.t + ch + 16} textAnchor="middle" className="text-muted-foreground fill-current" fontSize={8}>
              {d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </text>
          );
        }
        return null;
      })}

      {/* Legend */}
      <g transform={`translate(${PAD.l}, ${H - 12})`}>
        <rect x={0} y={-6} width={8} height={8} fill="#10b981" rx={1} opacity={0.5} />
        <text x={11} y={2} className="fill-current text-white/60" fontSize={9}>Buyers dominating (positive delta)</text>
        <rect x={260} y={-6} width={8} height={8} fill="#ef4444" rx={1} opacity={0.5} />
        <text x={271} y={2} className="fill-current text-white/60" fontSize={9}>Sellers dominating (negative delta)</text>
      </g>

      {/* Y-axis labels */}
      <text x={PAD.l + 4} y={PAD.t + 10} fill="#10b981" fontSize={8} opacity={0.5} fontWeight={600}>Aggressive Buyers</text>
      <text x={PAD.l + 4} y={PAD.t + ch - 4} fill="#ef4444" fontSize={8} opacity={0.5} fontWeight={600}>Aggressive Sellers</text>
    </svg>
  );
}

// ── Volume Delta Bars ───────────────────────────────────────────────────────

function VolumeDeltaBars({ snapshots }: { snapshots: FlowSnapshot[] }) {
  if (snapshots.length < 2) return null;

  // Show last 60 snapshots
  const visible = snapshots.slice(-60);
  const W = 900, H = 160, PAD = { t: 15, r: 20, b: 45, l: 60 };
  const cw = W - PAD.l - PAD.r, ch = H - PAD.t - PAD.b;

  const maxAbs = Math.max(...visible.map(s => Math.abs(s.netDelta)), 1);
  const mid = PAD.t + ch / 2;
  const barW = Math.max(2, (cw / visible.length) * 0.7);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
      <line x1={PAD.l} y1={mid} x2={W - PAD.r} y2={mid} stroke="currentColor" className="text-border/30" strokeWidth={0.5} />

      {visible.map((s, i) => {
        const x = PAD.l + (i / Math.max(visible.length - 1, 1)) * cw;
        const v = s.netDelta;
        const barH = Math.abs(v / maxAbs) * (ch / 2);
        const y = v >= 0 ? mid - barH : mid;
        return (
          <g key={i}>
            <rect x={x - barW / 2} y={y} width={barW} height={Math.max(barH, 0.5)}
              fill={v >= 0 ? "#10b98180" : "#ef444480"} rx={1} />
            {(i === 0 || i === visible.length - 1 || i % Math.ceil(visible.length / 8) === 0) && (
              <text x={x} y={PAD.t + ch + 14} textAnchor="middle" className="text-muted-foreground fill-current" fontSize={7}>
                {new Date(s.time).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
              </text>
            )}
          </g>
        );
      })}

      {/* Legend */}
      <g transform={`translate(${PAD.l}, ${H - 8})`}>
        <rect x={0} y={-5} width={6} height={6} fill="#10b981" rx={1} />
        <text x={9} y={1} className="fill-current text-white/60" fontSize={8}>Buy delta</text>
        <rect x={70} y={-5} width={6} height={6} fill="#ef4444" rx={1} />
        <text x={79} y={1} className="fill-current text-white/60" fontSize={8}>Sell delta</text>
      </g>
    </svg>
  );
}

// ── Main Page ───────────────────────────────────────────────────────────────

export default function OrderFlowPage() {
  const { accounts }    = useAccounts();
  const { subscribe, connected } = useMarketFeed();

  const [index, setIndex]           = useState<IndexKey>("NIFTY");
  const [expiryList, setExpiryList] = useState<string[]>([]);
  const [expiry, setExpiry]         = useState("");
  const [error, setError]           = useState<string | null>(null);
  const [loading, setLoading]       = useState(false);
  const [spotPrice, setSpotPrice]   = useState(0);

  // Strike selection
  const [strikeRange, setStrikeRange] = useState(3);
  const [selectedStrikes, setSelectedStrikes] = useState<number[]>([]);
  const [allStrikes, setAllStrikes]   = useState<number[]>([]);
  const [secIdMap, setSecIdMap]       = useState<Record<string, string>>({}); // "25000_CE" → securityId

  // Live state
  const [strikeFlows, setStrikeFlows] = useState<Map<string, StrikeFlow>>(new Map());
  const [snapshots, setSnapshots]     = useState<FlowSnapshot[]>([]);
  const [snapshotInterval, setSnapshotInterval] = useState(5); // seconds
  const [isLive, setIsLive]           = useState(false);

  // Refs for tracking previous values (to compute deltas)
  const prevTotals = useRef<Record<string, { totalBuyQty: number; totalSellQty: number }>>({});
  const unsubscribers = useRef<(() => void)[]>([]);
  const cumDelta = useRef(0);
  const snapshotTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const dataAccount = useMemo(() => accounts[0] ?? null, [accounts]);
  const segment = INDEX_META[index].segment;

  // Trading day detection
  const today = new Date();
  const tradingDay = isTradingDay(today);
  const nonTradingReason = getNonTradingReason(today);

  // ── ATM strike ────────────────────────────────────────────────────────────

  const atmStrike = useMemo(() => {
    if (!allStrikes.length || !spotPrice) return 0;
    return allStrikes.reduce((prev, curr) =>
      Math.abs(curr - spotPrice) < Math.abs(prev - spotPrice) ? curr : prev, allStrikes[0]);
  }, [allStrikes, spotPrice]);

  function computeSelectedStrikes(strikes: number[], spot: number, range: number) {
    if (!strikes.length || !spot) return [];
    const atm = strikes.reduce((prev, curr) =>
      Math.abs(curr - spot) < Math.abs(prev - spot) ? curr : prev, strikes[0]);
    const atmIdx = strikes.indexOf(atm);
    return strikes.slice(Math.max(0, atmIdx - range), Math.min(strikes.length, atmIdx + range + 1));
  }

  // ── Fetch expiry list ─────────────────────────────────────────────────────

  const fetchExpiryList = useCallback(async () => {
    if (!dataAccount) return;
    setExpiry("");
    try {
      const enc = await getEncryptedToken(dataAccount.id);
      const res = await fetch("/api/dhan/expiry-list", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ encryptedToken: enc, clientId: dataAccount.dhanId, index }),
      });
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      const raw = json.data;
      const list: string[] = Array.isArray(raw) ? raw : raw && typeof raw === "object" ? Object.values(raw as Record<string, string>) : [];
      setExpiryList(list);
      if (list.length > 0) setExpiry(list[0]);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to fetch expiry list");
    }
  }, [dataAccount, index]);

  // ── Fetch chain + instruments to get security IDs ─────────────────────────

  const initializeStrikes = useCallback(async () => {
    if (!dataAccount || !expiry) return;
    setLoading(true);
    setError(null);
    try {
      // Fetch option chain for spot + OI data
      const enc = await getEncryptedToken(dataAccount.id);
      const [chainRes, instrRes] = await Promise.all([
        fetch("/api/dhan/option-chain", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ encryptedToken: enc, clientId: dataAccount.dhanId, index, expiryDate: expiry }),
        }),
        fetch(`/api/dhan/instruments?symbol=${index}&expiry=${expiry}&segment=${segment}`),
      ]);

      const chainJson = await chainRes.json();
      const instrJson = await instrRes.json();

      if (chainJson.error) throw new Error(chainJson.error);

      const cd = chainJson.data;
      const spot = cd?.last_price ?? 0;
      setSpotPrice(spot);

      // Parse strikes from chain
      const oc = cd?.oc ?? {};
      const strikes = Object.keys(oc).map(k => parseFloat(k)).filter(n => !isNaN(n)).sort((a, b) => a - b);
      setAllStrikes(strikes);

      // Build secId map from instruments API
      const map: Record<string, string> = {};
      if (instrJson.data && Array.isArray(instrJson.data)) {
        for (const inst of instrJson.data) {
          map[`${inst.strike}_${inst.optionType}`] = String(inst.securityId);
        }
      }
      // Also try to get from chain data as fallback
      for (const [k, v] of Object.entries(oc) as [string, { ce?: { security_id?: string | number; securityId?: string | number }; pe?: { security_id?: string | number; securityId?: string | number } }][]) {
        const strike = parseFloat(k);
        if (v.ce) {
          const id = v.ce.security_id ?? v.ce.securityId;
          if (id && !map[`${strike}_CE`]) map[`${strike}_CE`] = String(id);
        }
        if (v.pe) {
          const id = v.pe.security_id ?? v.pe.securityId;
          if (id && !map[`${strike}_PE`]) map[`${strike}_PE`] = String(id);
        }
      }
      setSecIdMap(map);

      // Auto-select strikes
      const sel = computeSelectedStrikes(strikes, spot, strikeRange);
      setSelectedStrikes(sel);

      // Initialize strike flows from chain data
      const flows = new Map<string, StrikeFlow>();
      const atm = strikes.reduce((prev, curr) =>
        Math.abs(curr - spot) < Math.abs(prev - spot) ? curr : prev, strikes[0] ?? 0);
      for (const s of sel) {
        const entry = oc[String(s)] ?? oc[String(s.toFixed(1))];
        for (const ot of ["CE", "PE"] as const) {
          const opt = ot === "CE" ? entry?.ce : entry?.pe;
          const secId = map[`${s}_${ot}`];
          if (secId) {
            flows.set(`${s}_${ot}`, {
              strike: s, optionType: ot, securityId: secId,
              ltp: (opt as Record<string, unknown>)?.last_price as number ?? 0,
              ltq: 0, volume: (opt as Record<string, unknown>)?.volume as number ?? 0,
              oi: (opt as Record<string, unknown>)?.oi as number ?? 0,
              totalBuyQty: 0, totalSellQty: 0,
              buyDelta: 0, sellDelta: 0, netDelta: 0,
              spread: ((opt as Record<string, unknown>)?.top_ask_price as number ?? 0) - ((opt as Record<string, unknown>)?.top_bid_price as number ?? 0),
              bidPrice: (opt as Record<string, unknown>)?.top_bid_price as number ?? 0,
              askPrice: (opt as Record<string, unknown>)?.top_ask_price as number ?? 0,
              isATM: s === atm,
            });
          }
        }
      }
      setStrikeFlows(flows);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to initialize");
    } finally {
      setLoading(false);
    }
  }, [dataAccount, expiry, index, segment, strikeRange]);

  // ── Go Live: Subscribe to WebSocket ───────────────────────────────────────

  const goLive = useCallback(() => {
    if (!connected) { setError("WebSocket not connected. Market may be closed."); return; }

    // Unsubscribe previous
    unsubscribers.current.forEach(fn => fn());
    unsubscribers.current = [];
    prevTotals.current = {};
    cumDelta.current = 0;
    setSnapshots([]);

    const unsubs: (() => void)[] = [];

    strikeFlows.forEach((flow, key) => {
      const unsub = subscribe(flow.securityId, segment, (tick: FeedTick) => {
        setStrikeFlows(prev => {
          const next = new Map(prev);
          const existing = next.get(key);
          if (!existing) return prev;

          const prevBuy  = prevTotals.current[key]?.totalBuyQty ?? (tick.totalBuyQty ?? 0);
          const prevSell = prevTotals.current[key]?.totalSellQty ?? (tick.totalSellQty ?? 0);
          const buyDelta  = (tick.totalBuyQty ?? 0) - prevBuy;
          const sellDelta = (tick.totalSellQty ?? 0) - prevSell;

          prevTotals.current[key] = {
            totalBuyQty: tick.totalBuyQty ?? 0,
            totalSellQty: tick.totalSellQty ?? 0,
          };

          next.set(key, {
            ...existing,
            ltp: tick.ltp,
            ltq: tick.ltq ?? existing.ltq,
            volume: tick.volume ?? existing.volume,
            oi: tick.oi ?? existing.oi,
            totalBuyQty: tick.totalBuyQty ?? existing.totalBuyQty,
            totalSellQty: tick.totalSellQty ?? existing.totalSellQty,
            buyDelta, sellDelta,
            netDelta: buyDelta - sellDelta,
          });
          return next;
        });
      });
      unsubs.push(unsub);
    });

    unsubscribers.current = unsubs;
    setIsLive(true);

    // Start snapshot timer
    if (snapshotTimer.current) clearInterval(snapshotTimer.current);
    snapshotTimer.current = setInterval(() => {
      setStrikeFlows(current => {
        let totalBuy = 0, totalSell = 0, totalVol = 0;
        let buyD = 0, sellD = 0;
        current.forEach(f => {
          totalBuy += f.totalBuyQty;
          totalSell += f.totalSellQty;
          totalVol += f.volume;
          buyD += f.buyDelta;
          sellD += f.sellDelta;
        });

        const netD = buyD - sellD;
        cumDelta.current += netD;

        setSnapshots(prev => [...prev, {
          time: Date.now(),
          totalBuyQty: totalBuy,
          totalSellQty: totalSell,
          volume: totalVol,
          buyDelta: buyD,
          sellDelta: sellD,
          netDelta: netD,
          cumDelta: cumDelta.current,
          spot: spotPrice,
        }]);

        return current;
      });
    }, snapshotInterval * 1000);
  }, [connected, strikeFlows, subscribe, segment, snapshotInterval, spotPrice]);

  const stopLive = useCallback(() => {
    unsubscribers.current.forEach(fn => fn());
    unsubscribers.current = [];
    if (snapshotTimer.current) { clearInterval(snapshotTimer.current); snapshotTimer.current = null; }
    setIsLive(false);
  }, []);

  // Cleanup on unmount
  useEffect(() => () => { stopLive(); }, [stopLive]);

  // ── Effects ───────────────────────────────────────────────────────────────

  useEffect(() => { stopLive(); setSelectedStrikes([]); setAllStrikes([]); }, [index, expiry]);
  useEffect(() => { if (dataAccount) fetchExpiryList(); }, [index, dataAccount?.id]);
  useEffect(() => { if (expiry) initializeStrikes(); }, [expiry]);

  // ── Derived stats ─────────────────────────────────────────────────────────

  const liveStats = useMemo(() => {
    let totalBuy = 0, totalSell = 0, totalVol = 0;
    let ceBuyD = 0, ceSellD = 0, peBuyD = 0, peSellD = 0;
    strikeFlows.forEach(f => {
      totalBuy += f.totalBuyQty;
      totalSell += f.totalSellQty;
      totalVol += f.volume;
      if (f.optionType === "CE") { ceBuyD += f.buyDelta; ceSellD += f.sellDelta; }
      else { peBuyD += f.buyDelta; peSellD += f.sellDelta; }
    });

    const total = totalBuy + totalSell;
    const buyPct = total > 0 ? (totalBuy / total) * 100 : 50;
    const ceNetD = ceBuyD - ceSellD;
    const peNetD = peBuyD - peSellD;

    return { totalBuy, totalSell, totalVol, buyPct, ceNetD, peNetD };
  }, [strikeFlows]);

  const latestSnap = snapshots.length > 0 ? snapshots[snapshots.length - 1] : null;

  // ── Strike flow table data ────────────────────────────────────────────────

  const tableData = useMemo(() => {
    const arr = Array.from(strikeFlows.values());
    // Group by strike
    const byStrike = new Map<number, { ce?: StrikeFlow; pe?: StrikeFlow }>();
    for (const f of arr) {
      if (!byStrike.has(f.strike)) byStrike.set(f.strike, {});
      byStrike.get(f.strike)![f.optionType === "CE" ? "ce" : "pe"] = f;
    }
    return Array.from(byStrike.entries()).sort(([a], [b]) => a - b);
  }, [strikeFlows]);

  const hasData = strikeFlows.size > 0;

  return (
    <div className="p-6 space-y-4 min-h-full grid-pattern">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            Order Flow
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Real-time buy/sell pressure from WebSocket tick data — aggressive order imbalance
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isLive && (
            <span className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-medium">
              <Radio className="h-3 w-3 animate-pulse" /> LIVE
            </span>
          )}
          {connected ? (
            <span className="flex items-center gap-1 text-[11px] text-emerald-400"><Wifi className="h-3.5 w-3.5" /> Connected</span>
          ) : (
            <span className="flex items-center gap-1 text-[11px] text-red-400"><WifiOff className="h-3.5 w-3.5" /> Disconnected</span>
          )}
        </div>
      </div>

      {/* Non-trading day */}
      {!tradingDay && (
        <div className="rounded-2xl border border-violet-500/25 bg-violet-500/[0.04] px-5 py-4 flex items-start gap-3">
          <CalendarOff className="h-5 w-5 text-violet-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-violet-400">Market Closed — {nonTradingReason}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Live order flow requires an active market session. WebSocket feed is unavailable outside trading hours.</p>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="flex items-start gap-4 flex-wrap">
        <div className="flex items-end gap-3 flex-wrap">
          {/* Index */}
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">Symbol</label>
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

          {/* Strike range */}
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
              Strikes (ATM ±{strikeRange})
            </label>
            <div className="flex items-center gap-1">
              <button onClick={() => setStrikeRange(r => Math.max(1, r - 1))}
                className="rounded-lg border border-border/50 px-2 py-1.5 text-muted-foreground hover:text-foreground">
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="px-3 py-1.5 text-sm font-bold font-mono text-foreground rounded-lg border border-border/50 bg-card min-w-[40px] text-center">±{strikeRange}</span>
              <button onClick={() => setStrikeRange(r => Math.min(10, r + 1))}
                className="rounded-lg border border-border/50 px-2 py-1.5 text-muted-foreground hover:text-foreground">
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Expiry */}
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">Expiry</label>
            <div className="relative">
              <select value={expiry} onChange={e => setExpiry(e.target.value)} disabled={!expiryList.length}
                className="appearance-none rounded-xl border border-border/50 bg-card pl-3 pr-8 py-2 text-sm text-foreground focus:outline-none cursor-pointer disabled:opacity-40">
                {!expiryList.length && <option>Loading...</option>}
                {expiryList.map(e => <option key={e} value={e}>{e}</option>)}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            </div>
          </div>

          {/* Snapshot interval */}
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">Snapshot</label>
            <div className="flex rounded-xl border border-border/50 overflow-hidden">
              {[1, 3, 5, 10].map(s => (
                <button key={s} onClick={() => setSnapshotInterval(s)}
                  className={cn("px-2.5 py-2 text-xs font-medium transition-all",
                    snapshotInterval === s ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground")}>
                  {s}s
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right side: Spot + Actions */}
        <div className="ml-auto flex items-end gap-3">
          {spotPrice > 0 && (
            <div>
              <label className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">Spot</label>
              <div className="text-lg font-extrabold font-mono text-foreground">{spotPrice.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</div>
            </div>
          )}
          {!isLive ? (
            <button onClick={goLive} disabled={!hasData || !connected || loading}
              className="flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white transition-all hover:shadow-lg hover:-translate-y-0.5 disabled:opacity-40"
              style={{ background: "linear-gradient(135deg, #10b981, #059669)" }}>
              <Radio className="h-4 w-4" /> Go Live
            </button>
          ) : (
            <button onClick={stopLive}
              className="flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white bg-red-500 hover:bg-red-600 transition-all">
              <X className="h-4 w-4" /> Stop
            </button>
          )}
        </div>
      </div>

      {/* Selected strikes chips */}
      {selectedStrikes.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Strikes:</span>
          {selectedStrikes.map(s => (
            <span key={s} className={cn(
              "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold font-mono",
              s === atmStrike ? "bg-amber-500/20 text-amber-400 border border-amber-500/30" : "bg-primary/10 text-primary border border-primary/20",
            )}>
              {s} {s === atmStrike && <span className="text-[8px]">ATM</span>}
            </span>
          ))}
          <span className="text-[10px] text-muted-foreground ml-1">CE + PE subscribed = {strikeFlows.size} feeds</span>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] px-5 py-4">
          <AlertCircle className="h-5 w-5 text-rose-400 shrink-0" />
          <p className="text-sm text-rose-400">{error}</p>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex justify-center py-12">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
            <p className="text-xs text-muted-foreground">Loading instruments & chain data...</p>
          </div>
        </div>
      )}

      {hasData && (
        <>
          {/* ── Pressure Gauges + Stats ──────────────────────────────────── */}
          <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-4">
            {/* Main gauge */}
            <div className="col-span-2 rounded-2xl border border-border/50 bg-card p-4 flex items-center justify-center">
              <PressureGauge buyPct={liveStats.buyPct} label="Buy / Sell Pressure" />
            </div>

            {/* Stats cards */}
            <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.04] p-3.5">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Total Buy Qty</p>
              <p className="text-lg font-extrabold text-emerald-400 font-mono">{fmtQtyAbs(liveStats.totalBuy)}</p>
            </div>
            <div className="rounded-2xl border border-red-500/20 bg-red-500/[0.04] p-3.5">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Total Sell Qty</p>
              <p className="text-lg font-extrabold text-red-400 font-mono">{fmtQtyAbs(liveStats.totalSell)}</p>
            </div>
            <div className="rounded-2xl border border-border/50 bg-card p-3.5">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">CE Net Delta</p>
              <p className={cn("text-lg font-extrabold font-mono", liveStats.ceNetD >= 0 ? "text-emerald-400" : "text-red-400")}>{fmtQty(liveStats.ceNetD)}</p>
            </div>
            <div className="rounded-2xl border border-border/50 bg-card p-3.5">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">PE Net Delta</p>
              <p className={cn("text-lg font-extrabold font-mono", liveStats.peNetD >= 0 ? "text-emerald-400" : "text-red-400")}>{fmtQty(liveStats.peNetD)}</p>
            </div>
          </div>

          {/* ── Charts ───────────────────────────────────────────────────── */}
          {snapshots.length >= 2 && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-border/50 bg-card p-5">
                <div className="flex items-center gap-2 mb-3">
                  <BarChart3 className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-bold text-foreground">Cumulative Delta</h3>
                  <span className="ml-auto text-[10px] text-muted-foreground">
                    Running sum of (buy - sell) aggression. Rising = buyers winning, falling = sellers winning.
                  </span>
                </div>
                <CumDeltaChart snapshots={snapshots} />
              </div>

              <div className="rounded-2xl border border-border/50 bg-card p-5">
                <div className="flex items-center gap-2 mb-3">
                  <Activity className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-bold text-foreground">Volume Delta (per snapshot)</h3>
                  <span className="ml-auto text-[10px] text-muted-foreground">
                    Net buy/sell imbalance per {snapshotInterval}s interval. Green = buy dominant, red = sell dominant.
                  </span>
                </div>
                <VolumeDeltaBars snapshots={snapshots} />
              </div>
            </div>
          )}

          {/* ── Strike-wise Flow Table ────────────────────────────────────── */}
          <div className="rounded-2xl border border-border/50 bg-card overflow-hidden">
            <div className="px-5 pt-4 pb-2 flex items-center gap-2">
              <Zap className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-bold text-foreground">Strike-wise Order Flow</h3>
              {isLive && <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-medium"><Radio className="h-2.5 w-2.5 animate-pulse" /> Live</span>}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/40">
                    <th className="py-2 px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground text-center" rowSpan={2}>Strike</th>
                    <th className="py-1 px-1 text-[10px] font-bold uppercase tracking-wider text-emerald-400/70 text-center border-b border-border/20" colSpan={5}>CALL (CE)</th>
                    <th className="py-1 px-1 text-[10px] font-bold uppercase tracking-wider text-red-400/70 text-center border-b border-border/20" colSpan={5}>PUT (PE)</th>
                  </tr>
                  <tr className="border-b border-border/30">
                    {/* CE columns */}
                    <th className="py-2 px-2 text-[9px] font-bold uppercase text-emerald-400/50 text-right">LTP</th>
                    <th className="py-2 px-2 text-[9px] font-bold uppercase text-emerald-400/50 text-right">Buy Qty</th>
                    <th className="py-2 px-2 text-[9px] font-bold uppercase text-emerald-400/50 text-right">Sell Qty</th>
                    <th className="py-2 px-2 text-[9px] font-bold uppercase text-emerald-400/50 text-right">Net Delta</th>
                    <th className="py-2 px-2 text-[9px] font-bold uppercase text-emerald-400/50 text-right">OI</th>
                    {/* PE columns */}
                    <th className="py-2 px-2 text-[9px] font-bold uppercase text-red-400/50 text-right">LTP</th>
                    <th className="py-2 px-2 text-[9px] font-bold uppercase text-red-400/50 text-right">Buy Qty</th>
                    <th className="py-2 px-2 text-[9px] font-bold uppercase text-red-400/50 text-right">Sell Qty</th>
                    <th className="py-2 px-2 text-[9px] font-bold uppercase text-red-400/50 text-right">Net Delta</th>
                    <th className="py-2 px-2 text-[9px] font-bold uppercase text-red-400/50 text-right">OI</th>
                  </tr>
                </thead>
                <tbody>
                  {tableData.map(([strike, { ce, pe }]) => (
                    <tr key={strike} className={cn("border-b border-border/10 hover:bg-accent/30 transition-colors",
                      strike === atmStrike && "bg-amber-500/[0.04]")}>
                      <td className={cn("py-2.5 px-3 text-xs font-mono font-bold text-center",
                        strike === atmStrike ? "text-amber-400" : "text-foreground")}>
                        {strike} {strike === atmStrike && <span className="text-[7px] text-amber-400/60 block">ATM</span>}
                      </td>
                      {/* CE */}
                      <td className="py-2.5 px-2 text-xs font-mono text-right text-foreground">{ce?.ltp.toFixed(2) ?? "—"}</td>
                      <td className="py-2.5 px-2 text-xs font-mono text-right text-emerald-400">{ce ? fmtQtyAbs(ce.totalBuyQty) : "—"}</td>
                      <td className="py-2.5 px-2 text-xs font-mono text-right text-red-400">{ce ? fmtQtyAbs(ce.totalSellQty) : "—"}</td>
                      <td className={cn("py-2.5 px-2 text-xs font-mono text-right font-bold",
                        (ce?.netDelta ?? 0) > 0 ? "text-emerald-400" : (ce?.netDelta ?? 0) < 0 ? "text-red-400" : "text-muted-foreground")}>
                        {ce ? fmtQty(ce.netDelta) : "—"}
                      </td>
                      <td className="py-2.5 px-2 text-xs font-mono text-right text-muted-foreground">{ce ? fmtQtyAbs(ce.oi) : "—"}</td>
                      {/* PE */}
                      <td className="py-2.5 px-2 text-xs font-mono text-right text-foreground">{pe?.ltp.toFixed(2) ?? "—"}</td>
                      <td className="py-2.5 px-2 text-xs font-mono text-right text-emerald-400">{pe ? fmtQtyAbs(pe.totalBuyQty) : "—"}</td>
                      <td className="py-2.5 px-2 text-xs font-mono text-right text-red-400">{pe ? fmtQtyAbs(pe.totalSellQty) : "—"}</td>
                      <td className={cn("py-2.5 px-2 text-xs font-mono text-right font-bold",
                        (pe?.netDelta ?? 0) > 0 ? "text-emerald-400" : (pe?.netDelta ?? 0) < 0 ? "text-red-400" : "text-muted-foreground")}>
                        {pe ? fmtQty(pe.netDelta) : "—"}
                      </td>
                      <td className="py-2.5 px-2 text-xs font-mono text-right text-muted-foreground">{pe ? fmtQtyAbs(pe.oi) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Empty state */}
      {!hasData && !loading && (
        <div className="flex flex-col items-center justify-center py-20">
          <Zap className="h-12 w-12 text-muted-foreground/20 mb-4" />
          <p className="text-base text-muted-foreground mb-1">Select index and expiry to load strikes</p>
          <p className="text-xs text-muted-foreground/60">
            Then click &quot;Go Live&quot; to start real-time WebSocket order flow tracking
          </p>
        </div>
      )}
    </div>
  );
}
