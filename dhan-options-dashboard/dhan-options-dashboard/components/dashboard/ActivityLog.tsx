"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle, AlertTriangle, Info } from "lucide-react";
import { useTradeLogs } from "@/lib/hooks";
import type { FirestoreTradeLog } from "@/lib/types";
import { cn } from "@/lib/utils";

function LogIcon({ type }: { type: FirestoreTradeLog["type"] }) {
  const map = {
    SUCCESS: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />,
    ERROR:   <XCircle      className="h-3.5 w-3.5 text-red-400    shrink-0" />,
    WARNING: <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />,
    INFO:    <Info          className="h-3.5 w-3.5 text-blue-400  shrink-0" />,
  };
  return map[type];
}

function formatTime(log: FirestoreTradeLog): string {
  if (!log.timestamp) return "—";
  try {
    const date = log.timestamp.toDate();
    return date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  } catch {
    return "—";
  }
}

function SkeletonRow() {
  return (
    <div className="flex items-start gap-3 px-5 py-3 border-b border-border/30 animate-pulse">
      <div className="h-3.5 w-3.5 rounded-full bg-secondary shrink-0 mt-0.5" />
      <div className="flex-1 space-y-2">
        <div className="flex gap-2">
          <div className="h-2.5 w-12 rounded bg-secondary" />
          <div className="h-2.5 w-16 rounded bg-secondary" />
        </div>
        <div className="h-3 w-3/4 rounded bg-secondary" />
      </div>
    </div>
  );
}

export function ActivityLog() {
  const { logs, loading } = useTradeLogs();

  return (
    <Card className="glass">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium">Activity Log</CardTitle>
          <div className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="divide-y divide-border/30">
            {Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} />)}
          </div>
        ) : logs.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-xs text-muted-foreground">No activity yet.</p>
            <p className="text-[11px] text-muted-foreground mt-1">Trade logs will appear here once strategies run.</p>
          </div>
        ) : (
          <div className="divide-y divide-border/30">
            {logs.map((log, i) => (
              <div
                key={log.id}
                className={cn("flex items-start gap-3 px-5 py-3 hover:bg-accent/30 transition-colors animate-fade-in")}
                style={{ animationDelay: `${i * 0.04}s`, opacity: 0, animationFillMode: "forwards" }}
              >
                <LogIcon type={log.type} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="font-mono text-[10px] text-muted-foreground">{formatTime(log)}</span>
                    {log.accountName !== "SYSTEM" && log.accountName !== "ALL" && (
                      <Badge variant="info" className="text-[10px] px-1.5 py-0">{log.accountName}</Badge>
                    )}
                    {log.accountName === "ALL" && (
                      <Badge variant="profit" className="text-[10px] px-1.5 py-0">ALL ACCOUNTS</Badge>
                    )}
                    {log.accountName === "SYSTEM" && (
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">SYSTEM</Badge>
                    )}
                  </div>
                  <p className="text-xs text-foreground/80 leading-relaxed">{log.message}</p>
                  {log.strategy && (
                    <p className="text-[10px] text-muted-foreground mt-0.5">↳ {log.strategy}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
