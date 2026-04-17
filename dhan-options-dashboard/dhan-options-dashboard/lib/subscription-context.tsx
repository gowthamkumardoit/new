"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useAuth } from "./auth-context";
import { subscribeToSubscription } from "./firestore";
import type { Subscription, SubscriptionPlan, PlanLimit } from "./types";
import { PLAN_LIMITS } from "./types";

interface SubscriptionContextValue {
  subscription:    Subscription | null;
  loading:         boolean;
  plan:            SubscriptionPlan | null;
  limits:          PlanLimit | null;
  isActive:        boolean;   // active or trialing
  isTrialing:      boolean;
  isStarter:       boolean;
  isPro:           boolean;
  isEnterprise:    boolean;
  isAdmin:         boolean;
  hasSubscription: boolean;   // has any paid subscription
  daysLeftInTrial: number | null;
  refresh:         () => void;
}

const DEFAULT_CTX: SubscriptionContextValue = {
  subscription:    null,
  loading:         true,
  plan:            null,
  limits:          null,
  isActive:        false,
  isTrialing:      false,
  isStarter:       false,
  isPro:           false,
  isEnterprise:    false,
  isAdmin:         false,
  hasSubscription: false,
  daysLeftInTrial: null,
  refresh:         () => {},
};

const SubscriptionContext = createContext<SubscriptionContextValue>(DEFAULT_CTX);

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading]           = useState(true);
  const [rev, setRev]                   = useState(0);
  const refresh = useCallback(() => setRev(r => r + 1), []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { setSubscription(null); setLoading(false); return; }

    setLoading(true);

    // Real-time listener — no free plan auto-init; users must subscribe
    const unsub = subscribeToSubscription(user.uid, sub => {
      setSubscription(sub);
      setLoading(false);
    });

    return unsub;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, authLoading, rev]);

  const plan        = subscription?.plan   ?? null;
  const status      = subscription?.status ?? null;
  const limits      = plan ? PLAN_LIMITS[plan] : null;
  const isTrialing  = status === "trialing";
  const isActive    = status === "active" || isTrialing;
  const isStarter   = plan === "starter"      && isActive;
  const isPro       = plan === "professional" && isActive;
  const isEnterprise= plan === "enterprise"   && isActive;
  const isAdmin     = subscription?.role === "admin";
  const hasSubscription = !!subscription && isActive;

  let daysLeftInTrial: number | null = null;
  if (isTrialing && subscription?.trialEnd) {
    const ms = subscription.trialEnd.toMillis() - Date.now();
    daysLeftInTrial = Math.max(0, Math.ceil(ms / 86_400_000));
  }

  return (
    <SubscriptionContext.Provider value={{
      subscription, loading, plan, limits,
      isActive, isTrialing, isStarter, isPro, isEnterprise,
      isAdmin, hasSubscription,
      daysLeftInTrial, refresh,
    }}>
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription() {
  return useContext(SubscriptionContext);
}
