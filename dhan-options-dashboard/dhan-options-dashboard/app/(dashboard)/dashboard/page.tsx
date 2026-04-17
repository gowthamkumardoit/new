import { StatCards }     from "@/components/dashboard/StatCards";
import { PnlChart }      from "@/components/dashboard/PnlChart";
import { StrategyTable } from "@/components/dashboard/StrategyTable";
import { AccountGrid }   from "@/components/dashboard/AccountGrid";
import { ActivityLog }   from "@/components/dashboard/ActivityLog";
import { QuickDeploy }   from "@/components/dashboard/QuickDeploy";

export default function DashboardPage() {
  return (
    <div className="space-y-5 p-6 min-h-full grid-pattern">
      <StatCards />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 items-stretch">
        <div className="lg:col-span-2 [&>*]:h-full"><PnlChart /></div>
        <QuickDeploy />
      </div>

      <StrategyTable />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2"><AccountGrid /></div>
        <ActivityLog />
      </div>
    </div>
  );
}
