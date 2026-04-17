"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Play, Pause, Square, Plus } from "lucide-react";
import { useStrategies } from "@/lib/hooks";
import { updateStrategyStatus, addTradeLog } from "@/lib/firestore";
import type { FirestoreStrategy } from "@/lib/types";
import { cn } from "@/lib/utils";

function StatusBadge({ status }: { status: FirestoreStrategy["status"] }) {
  const map = {
    RUNNING: { variant: "profit"   as const, label: "Running" },
    PAUSED:  { variant: "warning"  as const, label: "Paused"  },
    STOPPED: { variant: "outline"  as const, label: "Stopped" },
    WAITING: { variant: "info"     as const, label: "Waiting" },
  };
  const { variant, label } = map[status];
  return <Badge variant={variant} className="text-[10px] px-1.5">{label}</Badge>;
}

function IndexBadge({ index }: { index: FirestoreStrategy["index"] }) {
  const map = { NIFTY: "nifty", BANKNIFTY: "banknifty", SENSEX: "sensex" } as const;
  return <Badge variant={map[index]} className="text-[10px] px-1.5">{index}</Badge>;
}

function SkeletonRow() {
  return (
    <tr className="border-b border-border/30">
      {Array.from({ length: 9 }).map((_, i) => (
        <td key={i} className="px-4 py-3.5">
          <div className="h-3.5 rounded bg-secondary animate-pulse" style={{ width: `${50 + Math.random() * 40}%` }} />
        </td>
      ))}
    </tr>
  );
}

export function StrategyTable() {
  const { strategies, loading } = useStrategies();

  const handleToggle = async (s: FirestoreStrategy) => {
    const next = s.status === "RUNNING" ? "PAUSED" : "RUNNING";
    await updateStrategyStatus(s.id, next);
    addTradeLog({
      accountId: "SYSTEM", accountName: "SYSTEM",
      strategyId: s.id, strategy: s.name,
      type: next === "RUNNING" ? "SUCCESS" : "INFO",
      message: `Strategy '${s.name}' ${next === "RUNNING" ? "resumed" : "paused"}`,
    });
  };

  const handleStop = async (s: FirestoreStrategy) => {
    await updateStrategyStatus(s.id, "STOPPED");
    addTradeLog({
      accountId: "SYSTEM", accountName: "SYSTEM",
      strategyId: s.id, strategy: s.name,
      type: "WARNING",
      message: `Strategy '${s.name}' stopped`,
    });
  };

  const cols = ["Strategy", "Index", "Type", "Strike", "Expiry", "Entry ₹", "Target", "SL", "Status", "Actions"];

  return (
    <Card className="glass">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium">Active Strategies</CardTitle>
          <Button variant="outline" size="sm" className="h-7 text-xs gap-1">
            <Plus className="h-3 w-3" /> New Strategy
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border/50">
                {cols.map(h => (
                  <th key={h} className="px-4 py-2.5 text-left font-medium text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => <SkeletonRow key={i} />)
              ) : strategies.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-xs text-muted-foreground">
                    No strategies yet. Create your first strategy to get started.
                  </td>
                </tr>
              ) : (
                strategies.map((s, i) => (
                  <tr
                    key={s.id}
                    className="border-b border-border/30 hover:bg-accent/50 transition-colors animate-fade-in"
                    style={{ animationDelay: `${i * 0.05}s`, opacity: 0, animationFillMode: "forwards" }}
                  >
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium">{s.name}</span>
                        {s.direction && (
                          <span className={cn(
                            "text-[9px] font-semibold rounded px-1 w-fit",
                            s.direction === "BUY" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"
                          )}>{s.direction}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3"><IndexBadge index={s.index} /></td>
                    <td className="px-4 py-3">
                      <span className={cn(
                        "rounded px-1.5 py-0.5 text-[10px] font-medium",
                        s.optionType === "CE" ? "bg-blue-500/15 text-blue-400" :
                        s.optionType === "PE" ? "bg-red-500/15 text-red-400" :
                        "bg-violet-500/15 text-violet-400"
                      )}>{s.optionType}</span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{s.strike}</td>
                    <td className="px-4 py-3 text-muted-foreground">{s.expiry}</td>
                    <td className="px-4 py-3 font-mono">₹{s.entryPremium}</td>
                    <td className="px-4 py-3 text-emerald-400">{s.targetPct}%</td>
                    <td className="px-4 py-3 text-red-400">{s.slPct}%</td>
                    <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost" size="icon" className="h-6 w-6"
                          onClick={() => handleToggle(s)}
                          disabled={s.status === "STOPPED"}
                        >
                          {s.status === "RUNNING"
                            ? <Pause className="h-3 w-3 text-amber-400" />
                            : <Play className="h-3 w-3 text-emerald-400" />}
                        </Button>
                        <Button
                          variant="ghost" size="icon" className="h-6 w-6"
                          onClick={() => handleStop(s)}
                          disabled={s.status === "STOPPED"}
                        >
                          <Square className="h-3 w-3 text-red-400" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
