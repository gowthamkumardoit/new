"use client";

import { cn } from "@/lib/utils";

/**
 * TradingLoader — A creative candlestick-chart-style loading animation.
 * Shows animated candles rising and falling like a live market chart,
 * with a scanning line sweeping across.
 */
export function TradingLoader({ message, size = "default" }: { message?: string; size?: "sm" | "default" | "lg" }) {
  const h = size === "sm" ? "h-10" : size === "lg" ? "h-20" : "h-14";
  const textSize = size === "sm" ? "text-[10px]" : size === "lg" ? "text-sm" : "text-xs";

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Candlestick chart animation */}
      <div className={cn("relative flex items-end gap-[3px]", h)}>
        {/* 7 animated candles */}
        {[
          { delay: "0s",    color: "bg-emerald-400", maxH: 60,  minH: 25, wick: true },
          { delay: "0.15s", color: "bg-red-400",     maxH: 45,  minH: 20, wick: true },
          { delay: "0.3s",  color: "bg-emerald-400", maxH: 70,  minH: 30, wick: true },
          { delay: "0.45s", color: "bg-emerald-400", maxH: 85,  minH: 35, wick: true },
          { delay: "0.6s",  color: "bg-red-400",     maxH: 55,  minH: 20, wick: true },
          { delay: "0.75s", color: "bg-emerald-400", maxH: 95,  minH: 40, wick: true },
          { delay: "0.9s",  color: "bg-primary",     maxH: 100, minH: 45, wick: true },
        ].map((candle, i) => (
          <div key={i} className="relative flex flex-col items-center" style={{ animationDelay: candle.delay }}>
            {/* Wick (thin line) */}
            {candle.wick && (
              <div
                className={cn("w-[1.5px] rounded-full opacity-40", candle.color)}
                style={{
                  height: `${candle.maxH * (size === "sm" ? 0.4 : size === "lg" ? 0.8 : 0.55)}%`,
                  animation: `candleWick 1.8s ease-in-out ${candle.delay} infinite`,
                }}
              />
            )}
            {/* Body */}
            <div
              className={cn(
                "rounded-sm",
                candle.color,
                size === "sm" ? "w-[4px]" : size === "lg" ? "w-[8px]" : "w-[6px]",
              )}
              style={{
                animation: `candleBody 1.8s ease-in-out ${candle.delay} infinite`,
              }}
            />
          </div>
        ))}

        {/* Scanning line */}
        <div
          className="absolute left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-primary to-transparent opacity-60"
          style={{ animation: "scanLine 2.4s ease-in-out infinite" }}
        />

        {/* Pulse dot at the end */}
        <div className="absolute -right-2 bottom-1/2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-50" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary shadow-lg shadow-primary/40" />
          </span>
        </div>
      </div>

      {/* Logo + text */}
      <div className="flex flex-col items-center gap-2">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-lg bg-primary/15 border border-primary/25 flex items-center justify-center">
            <span className="text-[10px] font-extrabold text-primary">T</span>
          </div>
          <span className="text-sm font-bold tracking-tight text-foreground/80">
            Thiran<span className="text-primary">Algo</span>
          </span>
        </div>
        {message && (
          <p className={cn("text-muted-foreground font-medium animate-pulse", textSize)}>
            {message}
          </p>
        )}
      </div>

      {/* CSS animations */}
      <style jsx>{`
        @keyframes candleBody {
          0%, 100% { height: 8px; }
          25%      { height: 22px; }
          50%      { height: 14px; }
          75%      { height: 28px; }
        }
        @keyframes candleWick {
          0%, 100% { height: 4px; }
          25%      { height: 10px; }
          50%      { height: 6px; }
          75%      { height: 14px; }
        }
        @keyframes scanLine {
          0%   { top: 80%; opacity: 0; }
          20%  { opacity: 0.6; }
          50%  { top: 20%; opacity: 0.6; }
          80%  { opacity: 0.6; }
          100% { top: 80%; opacity: 0; }
        }
      `}</style>
    </div>
  );
}

/**
 * Full-page loader wrapper
 */
export function PageLoader({ message }: { message?: string }) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <TradingLoader message={message} size="lg" />
    </div>
  );
}

/**
 * Inline section loader (for cards, panels)
 */
export function SectionLoader({ message, className }: { message?: string; className?: string }) {
  return (
    <div className={cn("flex justify-center py-16", className)}>
      <TradingLoader message={message} size="default" />
    </div>
  );
}
