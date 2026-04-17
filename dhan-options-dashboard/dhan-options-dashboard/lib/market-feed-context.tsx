"use client";

import { createContext, useContext, useEffect, useState, useRef, useCallback } from "react";
import { useAccounts } from "./hooks";
import { getEncryptedToken } from "./firestore";
import { DhanFeed, type FeedTick } from "./dhan-feed";
import { decryptToken } from "./crypto";
import { isMarketOpen } from "./market-hours";

// ── Context types ────────────────────────────────────────────────────────────

interface MarketFeedContextValue {
  /** Whether WebSocket is connected */
  connected:    boolean;
  /** Subscribe to live ticks for a security ID */
  subscribe:    (secId: string, segment: string, callback: (tick: FeedTick) => void) => (() => void);
  /** Subscribe multiple instruments at once */
  subscribeBatch: (instruments: { SecurityId: string; ExchangeSegment: string }[]) => void;
  /** Get latest tick for a security (from cache) */
  getLatestTick: (secId: string) => FeedTick | null;
  /** All latest ticks as a map */
  ticks:         Map<string, FeedTick>;
}

const MarketFeedContext = createContext<MarketFeedContextValue>({
  connected:      false,
  subscribe:      () => () => {},
  subscribeBatch: () => {},
  getLatestTick:  () => null,
  ticks:          new Map(),
});

// ── Provider ─────────────────────────────────────────────────────────────────

export function MarketFeedProvider({ children }: { children: React.ReactNode }) {
  const { accounts }            = useAccounts();
  const feedRef                 = useRef<DhanFeed | null>(null);
  const [connected, setConnected] = useState(false);
  const [ticks, setTicks]       = useState<Map<string, FeedTick>>(new Map());
  const callbacksRef            = useRef<Map<string, Set<(tick: FeedTick) => void>>>(new Map());

  // Connect WebSocket when first account is available and market is open
  useEffect(() => {
    if (accounts.length === 0) return;

    const acct = accounts[0];

    async function connect() {
      try {
        const encToken = await getEncryptedToken(acct.id);
        const token    = decryptToken(encToken);
        if (!token) return;

        // Disconnect existing
        if (feedRef.current) feedRef.current.disconnect();

        const feed = new DhanFeed(token, acct.dhanId);
        feedRef.current = feed;

        // Register tick handler
        // We use a global handler and dispatch to per-security callbacks
        await feed.connect();
        setConnected(true);
      } catch (err) {
        console.error("[MarketFeed] Connection failed:", err);
        setConnected(false);
      }
    }

    // Only connect during market hours
    if (isMarketOpen()) {
      connect();
    }

    // Check every 60s if market opened/closed
    const checkInterval = setInterval(() => {
      if (isMarketOpen() && !feedRef.current?.isConnected) {
        connect();
      } else if (!isMarketOpen() && feedRef.current?.isConnected) {
        feedRef.current.disconnect();
        setConnected(false);
      }
    }, 60_000);

    return () => {
      clearInterval(checkInterval);
      feedRef.current?.disconnect();
    };
  }, [accounts]);

  // Subscribe to a single security
  const subscribe = useCallback((secId: string, segment: string, callback: (tick: FeedTick) => void) => {
    // Register callback
    if (!callbacksRef.current.has(secId)) {
      callbacksRef.current.set(secId, new Set());
    }
    callbacksRef.current.get(secId)!.add(callback);

    // Subscribe on WebSocket
    if (feedRef.current?.isConnected) {
      feedRef.current.subscribe([{ ExchangeSegment: segment, SecurityId: secId }]);
      // Register feed callback
      feedRef.current.onTick(secId, (sid, tick) => {
        setTicks(prev => {
          const next = new Map(prev);
          next.set(sid, tick);
          return next;
        });
        // Dispatch to registered callbacks
        callbacksRef.current.get(sid)?.forEach(cb => cb(tick));
      });
    }

    // Return unsubscribe function
    return () => {
      callbacksRef.current.get(secId)?.delete(callback);
      if (callbacksRef.current.get(secId)?.size === 0) {
        callbacksRef.current.delete(secId);
        feedRef.current?.unsubscribe([{ ExchangeSegment: segment, SecurityId: secId }]);
      }
    };
  }, []);

  // Subscribe multiple instruments at once
  const subscribeBatch = useCallback((instruments: { SecurityId: string; ExchangeSegment: string }[]) => {
    if (feedRef.current?.isConnected) {
      feedRef.current.subscribe(instruments);
      // Register tick handlers for all
      for (const inst of instruments) {
        feedRef.current.onTick(inst.SecurityId, (sid, tick) => {
          setTicks(prev => {
            const next = new Map(prev);
            next.set(sid, tick);
            return next;
          });
          callbacksRef.current.get(sid)?.forEach(cb => cb(tick));
        });
      }
    }
  }, []);

  const getLatestTick = useCallback((secId: string) => {
    return ticks.get(secId) ?? null;
  }, [ticks]);

  return (
    <MarketFeedContext.Provider value={{ connected, subscribe, subscribeBatch, getLatestTick, ticks }}>
      {children}
    </MarketFeedContext.Provider>
  );
}

export function useMarketFeed() {
  return useContext(MarketFeedContext);
}
