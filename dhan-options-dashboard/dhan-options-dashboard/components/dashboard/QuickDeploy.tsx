"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Zap, ShieldCheck, Loader2 } from "lucide-react";
import { useAccounts, useStrategies } from "@/lib/hooks";
import { createDeployment, addTradeLog } from "@/lib/firestore";
import { useAuth } from "@/lib/auth-context";
import { formatINR } from "@/lib/utils";
import type { AccountGroup } from "@/lib/types";

type DeployMode = "all" | "active" | "A" | "B" | "C";

export function QuickDeploy() {
  const { accounts, loading: loadingAccounts } = useAccounts();
  const { strategies, loading: loadingStrategies } = useStrategies();
  const { user } = useAuth();

  const [strategyId, setStrategyId] = useState("");
  const [mode, setMode]             = useState<DeployMode>("all");
  const [lots, setLots]             = useState(1);
  const [maxCapital, setMaxCapital] = useState(50000);
  const [maxLoss, setMaxLoss]       = useState(5000);
  const [squareOff, setSquareOff]   = useState("15:15");
  const [deploying, setDeploying]   = useState(false);
  const [deployed, setDeployed]     = useState(false);

  const loading = loadingAccounts || loadingStrategies;

  // Resolve which accounts the current mode targets
  const targetAccounts = useMemo(() => {
    if (mode === "all")    return accounts;
    if (mode === "active") return accounts.filter(a => a.status === "ACTIVE");
    return accounts.filter(a => a.group === (mode as AccountGroup));
  }, [accounts, mode]);

  const accountCount = targetAccounts.length;
  const estCapital   = accountCount * maxCapital;
  const maxRisk      = accountCount * maxLoss;

  const selectedStrategy = strategies.find(s => s.id === strategyId) ?? strategies[0];

  const groupCounts: Record<AccountGroup, number> = { A: 0, B: 0, C: 0, NONE: 0 };
  accounts.forEach(a => { groupCounts[a.group] = (groupCounts[a.group] ?? 0) + 1; });

  const handleDeploy = async () => {
    const sid = strategyId || selectedStrategy?.id;
    if (!sid || targetAccounts.length === 0 || !user) return;

    const strategyName = selectedStrategy?.name ?? sid;
    setDeploying(true);
    try {
      await createDeployment({
        strategyId:  sid,
        accountIds:  targetAccounts.map(a => a.id),
        deployedBy:  user.uid,
        riskConfig: {
          lotMultiplier:        lots,
          maxCapitalPerAccount: maxCapital,
          maxLossPerAccount:    maxLoss,
          maxProfitPerAccount:  maxCapital * 0.5,
          squareOffTime:        squareOff,
          trailingSlPct:        0,
          reEntryAllowed:       "NONE",
        },
      });
      addTradeLog({
        accountId: "ALL", accountName: "ALL",
        strategyId: sid, strategy: strategyName,
        type: "SUCCESS",
        message: `Strategy '${strategyName}' deployed to ${targetAccounts.length} account${targetAccounts.length !== 1 ? "s" : ""} · max loss ₹${maxLoss}/acc · square-off ${squareOff}`,
      });
      setDeployed(true);
      setTimeout(() => setDeployed(false), 3000);
    } catch (e: any) {
      addTradeLog({
        accountId: "SYSTEM", accountName: "SYSTEM",
        strategyId: sid, strategy: strategyName,
        type: "ERROR",
        message: `Deployment failed for '${strategyName}': ${e.message ?? "Unknown error"}`,
      });
    } finally {
      setDeploying(false);
    }
  };

  return (
    <Card className="glass">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Zap className="h-4 w-4 text-primary" /> Quick Deploy
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">

        {/* Strategy */}
        <div>
          <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Strategy</label>
          {loading ? (
            <div className="h-8 rounded-lg bg-secondary animate-pulse" />
          ) : strategies.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">No strategies yet. Create one first.</p>
          ) : (
            <select
              value={strategyId || selectedStrategy?.id || ""}
              onChange={e => setStrategyId(e.target.value)}
              className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
            >
              {strategies.map(s => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          )}
        </div>

        {/* Deploy To */}
        <div>
          <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Deploy To</label>
          {loading ? (
            <div className="h-8 rounded-lg bg-secondary animate-pulse" />
          ) : (
            <select
              value={mode}
              onChange={e => setMode(e.target.value as DeployMode)}
              className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="all">All {accounts.length} Accounts</option>
              <option value="active">Active Only ({accounts.filter(a => a.status === "ACTIVE").length})</option>
              {groupCounts.A > 0 && <option value="A">Group A ({groupCounts.A})</option>}
              {groupCounts.B > 0 && <option value="B">Group B ({groupCounts.B})</option>}
              {groupCounts.C > 0 && <option value="C">Group C ({groupCounts.C})</option>}
            </select>
          )}
        </div>

        {/* Risk inputs */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Lot Multiplier</label>
            <input
              type="number" value={lots} min={1} max={5}
              onChange={e => setLots(+e.target.value)}
              className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div>
            <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Max Capital/Acc</label>
            <input
              type="number" value={maxCapital} step={5000}
              onChange={e => setMaxCapital(+e.target.value)}
              className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div>
            <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Max Loss/Acc</label>
            <input
              type="number" value={maxLoss} step={500}
              onChange={e => setMaxLoss(+e.target.value)}
              className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div>
            <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Square-off</label>
            <input
              type="time" value={squareOff}
              onChange={e => setSquareOff(e.target.value)}
              className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        {/* Summary */}
        <div className="rounded-lg bg-secondary/60 border border-border/50 p-3 space-y-1.5">
          <div className="flex justify-between text-[10px]">
            <span className="text-muted-foreground">Accounts</span>
            <span className="font-medium">{loading ? "—" : accountCount}</span>
          </div>
          <div className="flex justify-between text-[10px]">
            <span className="text-muted-foreground">Est. capital</span>
            <span className="font-medium text-blue-400">{loading ? "—" : formatINR(estCapital)}</span>
          </div>
          <div className="flex justify-between text-[10px]">
            <span className="text-muted-foreground">Max risk</span>
            <span className="font-medium text-red-400">{loading ? "—" : formatINR(maxRisk)}</span>
          </div>
          {selectedStrategy && (
            <div className="flex justify-between text-[10px]">
              <span className="text-muted-foreground">Strategy</span>
              <span className="font-medium text-primary truncate max-w-[120px]">{selectedStrategy.name}</span>
            </div>
          )}
        </div>

        <Button
          className="w-full gap-2"
          onClick={handleDeploy}
          disabled={loading || deploying || strategies.length === 0 || accountCount === 0}
          variant={deployed ? "profit" : "default"}
        >
          {deploying ? (
            <><Loader2 className="h-4 w-4 animate-spin" /> Deploying…</>
          ) : deployed ? (
            <><ShieldCheck className="h-4 w-4" /> Deployed Successfully!</>
          ) : (
            <><Zap className="h-4 w-4" /> Deploy to {accountCount} Accounts</>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
