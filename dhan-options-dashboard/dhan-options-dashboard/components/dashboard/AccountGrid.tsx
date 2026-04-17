"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckSquare, Square, Zap } from "lucide-react";
import { useAccounts } from "@/lib/hooks";
import type { FirestoreAccount } from "@/lib/types";
import { cn } from "@/lib/utils";

function initials(name: string) {
  return name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
}

function AccountCard({ account, selected, onToggle }: {
  account: Omit<FirestoreAccount, "accessToken">;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      onClick={onToggle}
      className={cn(
        "relative cursor-pointer rounded-xl border p-3.5 transition-all duration-200 hover:bg-accent/50",
        selected ? "border-primary/50 bg-primary/5 ring-1 ring-primary/20" : "border-border/50 bg-card glass"
      )}
    >
      <div className="flex items-start justify-between mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-7 w-7 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center font-sans text-[10px] font-bold text-primary shrink-0">
            {initials(account.name)}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium truncate">{account.name}</p>
            <p className="text-[10px] text-muted-foreground font-mono">{account.dhanId}</p>
          </div>
        </div>
        <div className={cn("h-4 w-4 shrink-0 transition-colors", selected ? "text-primary" : "text-muted-foreground/30")}>
          {selected ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className={cn(
          "text-[10px] px-1.5 py-0.5 rounded-full font-medium",
          account.status === "ACTIVE" ? "bg-emerald-500/15 text-emerald-400" :
          account.status === "IDLE"   ? "bg-secondary text-muted-foreground" :
          "bg-red-500/15 text-red-400"
        )}>
          {account.status}
        </span>
        {account.group !== "NONE" && (
          <span className="text-[10px] text-muted-foreground">Grp {account.group}</span>
        )}
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="rounded-xl border border-border/50 bg-card p-3.5 space-y-2.5 animate-pulse">
      <div className="flex items-center gap-2">
        <div className="h-7 w-7 rounded-full bg-secondary shrink-0" />
        <div className="space-y-1.5 flex-1">
          <div className="h-3 w-20 rounded bg-secondary" />
          <div className="h-2.5 w-14 rounded bg-secondary" />
        </div>
      </div>
      <div className="h-3 w-12 rounded-full bg-secondary" />
    </div>
  );
}

export function AccountGrid() {
  const { accounts, loading } = useAccounts();
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const toggle = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelected(new Set(accounts.map(a => a.id)));
  const clearAll  = () => setSelected(new Set());

  return (
    <Card className="glass">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CardTitle className="text-sm font-medium">Accounts</CardTitle>
            {!loading && (
              <Badge variant="info" className="text-[10px]">{selected.size} selected</Badge>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={selectAll} disabled={loading}>All</Button>
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={clearAll}  disabled={loading}>Clear</Button>
            <Button variant="default" size="sm" className="h-7 text-xs gap-1" disabled={selected.size === 0}>
              <Zap className="h-3 w-3" /> Deploy to {selected.size}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {Array.from({ length: 10 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : accounts.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-xs text-muted-foreground">No accounts connected yet.</p>
            <p className="text-[11px] text-muted-foreground mt-1">Add accounts from the Accounts page.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {accounts.map(account => (
              <AccountCard
                key={account.id}
                account={account}
                selected={selected.has(account.id)}
                onToggle={() => toggle(account.id)}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
