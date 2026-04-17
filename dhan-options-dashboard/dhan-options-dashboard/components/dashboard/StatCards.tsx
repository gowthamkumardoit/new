"use client";

import { TrendingUp, TrendingDown, Users, Activity, BarChart3, Zap } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useAccounts, useStrategies } from "@/lib/hooks";

function StatCard({
  label, value, sub, icon, trend,
  accent = "bg-primary/10 text-primary", delay = "0s",
}: {
  label: string; value: string; sub: string;
  icon: React.ReactNode; trend?: "up" | "down" | "neutral";
  accent?: string; delay?: string;
}) {
  return (
    <Card
      className={cn("glass glass-hover relative overflow-hidden transition-all duration-300 animate-fade-in")}
      style={{ animationDelay: delay, opacity: 0, animationFillMode: "forwards" }}
    >
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">{label}</p>
            <p className={cn(
              "text-2xl font-bold tabular-nums",
              trend === "up" ? "text-emerald-400" : trend === "down" ? "text-red-400" : "text-foreground"
            )}>
              {value}
            </p>
            <p className="text-xs text-muted-foreground mt-1.5">{sub}</p>
          </div>
          <div className={cn("flex h-9 w-9 items-center justify-center rounded-xl", accent)}>
            {icon}
          </div>
        </div>
        {trend && (
          <div className={cn(
            "absolute bottom-0 left-0 h-0.5 w-full",
            trend === "up" ? "bg-gradient-to-r from-emerald-500/0 via-emerald-500/50 to-emerald-500/0" :
            trend === "down" ? "bg-gradient-to-r from-red-500/0 via-red-500/50 to-red-500/0" :
            "bg-gradient-to-r from-primary/0 via-primary/30 to-primary/0"
          )} />
        )}
      </CardContent>
    </Card>
  );
}

function SkeletonCard({ delay = "0s" }: { delay?: string }) {
  return (
    <Card className="glass animate-fade-in" style={{ animationDelay: delay, opacity: 0, animationFillMode: "forwards" }}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-2 flex-1">
            <div className="h-3 w-24 rounded bg-secondary animate-pulse" />
            <div className="h-7 w-16 rounded bg-secondary animate-pulse" />
            <div className="h-3 w-32 rounded bg-secondary animate-pulse" />
          </div>
          <div className="h-9 w-9 rounded-xl bg-secondary animate-pulse shrink-0" />
        </div>
      </CardContent>
    </Card>
  );
}

export function StatCards() {
  const { accounts, loading: loadingAccounts } = useAccounts();
  const { strategies, loading: loadingStrategies } = useStrategies();

  const loading = loadingAccounts || loadingStrategies;

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonCard key={i} delay={`${i * 0.05}s`} />
        ))}
      </div>
    );
  }

  const totalAccounts      = accounts.length;
  const activeAccounts     = accounts.filter(a => a.status === "ACTIVE").length;
  const idleAccounts       = accounts.filter(a => a.status === "IDLE").length;
  const errorAccounts      = accounts.filter(a => a.status === "ERROR").length;
  const totalStrategies    = strategies.length;
  const runningStrategies  = strategies.filter(s => s.status === "RUNNING").length;
  const pausedStrategies   = strategies.filter(s => s.status === "PAUSED" || s.status === "STOPPED").length;

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
      <StatCard
        label="Total Accounts"
        value={`${totalAccounts}`}
        sub={`${errorAccounts > 0 ? `${errorAccounts} with errors` : "All connected"}`}
        icon={<Users className="h-4 w-4" />}
        trend="neutral"
        accent="bg-blue-500/15 text-blue-400"
        delay="0.05s"
      />
      <StatCard
        label="Active"
        value={`${activeAccounts}`}
        sub={`of ${totalAccounts} accounts`}
        icon={<Activity className="h-4 w-4" />}
        trend={activeAccounts > 0 ? "up" : "neutral"}
        accent="bg-emerald-500/15 text-emerald-400"
        delay="0.1s"
      />
      <StatCard
        label="Idle"
        value={`${idleAccounts}`}
        sub="Not deployed today"
        icon={<Users className="h-4 w-4" />}
        trend="neutral"
        accent="bg-amber-500/15 text-amber-400"
        delay="0.15s"
      />
      <StatCard
        label="Errors"
        value={`${errorAccounts}`}
        sub="Need attention"
        icon={<TrendingDown className="h-4 w-4" />}
        trend={errorAccounts > 0 ? "down" : "neutral"}
        accent={errorAccounts > 0 ? "bg-red-500/15 text-red-400" : "bg-secondary text-muted-foreground"}
        delay="0.2s"
      />
      <StatCard
        label="Strategies"
        value={`${totalStrategies}`}
        sub={`${runningStrategies} running`}
        icon={<Zap className="h-4 w-4" />}
        trend={runningStrategies > 0 ? "up" : "neutral"}
        accent="bg-primary/15 text-primary"
        delay="0.25s"
      />
      <StatCard
        label="Paused / Stopped"
        value={`${pausedStrategies}`}
        sub={`of ${totalStrategies} strategies`}
        icon={<BarChart3 className="h-4 w-4" />}
        trend="neutral"
        accent="bg-violet-500/15 text-violet-400"
        delay="0.3s"
      />
    </div>
  );
}
