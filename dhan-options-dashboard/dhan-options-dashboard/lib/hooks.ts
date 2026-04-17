"use client";

import { useEffect, useState } from "react";
import {
  subscribeAccounts, subscribeStrategies,
  subscribeTradeLogs, subscribeDeployments,
  subscribeNotifications,
} from "./firestore";
import type {
  FirestoreAccount, FirestoreStrategy,
  FirestoreTradeLog, FirestoreDeployment,
  FirestoreNotification,
} from "./types";

/** Real-time accounts list (no access token in payload) */
export function useAccounts() {
  const [accounts, setAccounts] = useState<Omit<FirestoreAccount, "accessToken">[]>([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeAccounts(
      data => { setAccounts(data); setLoading(false); },
      err  => { setError(err.message); setLoading(false); }
    );
    return unsub;
  }, []);

  return { accounts, loading, error };
}

/** Real-time strategies list */
export function useStrategies() {
  const [strategies, setStrategies] = useState<FirestoreStrategy[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeStrategies(
      data => { setStrategies(data); setLoading(false); },
      err  => { setError(err.message); setLoading(false); }
    );
    return unsub;
  }, []);

  return { strategies, loading, error };
}

/** Real-time trade logs (latest 50) — for the dashboard widget */
export function useTradeLogs() {
  const [logs, setLogs]       = useState<FirestoreTradeLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeTradeLogs(
      data => { setLogs(data); setLoading(false); },
      err  => { setError(err.message); setLoading(false); }
    );
    return unsub;
  }, []);

  return { logs, loading, error };
}

/** Real-time activity logs (latest 300) — for the full logs page */
export function useActivityLogs() {
  const [logs, setLogs]       = useState<FirestoreTradeLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeTradeLogs(
      data => { setLogs(data); setLoading(false); },
      err  => { setError(err.message); setLoading(false); },
      300
    );
    return unsub;
  }, []);

  return { logs, loading, error };
}

/** Real-time deployments (latest 20) */
export function useDeployments() {
  const [deployments, setDeployments] = useState<FirestoreDeployment[]>([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeDeployments(
      data => { setDeployments(data); setLoading(false); },
      err  => { setError(err.message); setLoading(false); }
    );
    return unsub;
  }, []);

  return { deployments, loading, error };
}

/** Real-time notifications (latest 100) */
export function useNotifications(limitCount = 100) {
  const [notifications, setNotifications] = useState<FirestoreNotification[]>([]);
  const [loading, setLoading]             = useState(true);
  const [error, setError]                 = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeNotifications(
      data => { setNotifications(data); setLoading(false); },
      err  => { setError(err.message);  setLoading(false); },
      limitCount,
    );
    return unsub;
  }, [limitCount]);

  const unreadCount = notifications.filter(n => !n.read).length;
  return { notifications, unreadCount, loading, error };
}
