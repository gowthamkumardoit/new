"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Topbar }     from "@/components/dashboard/Topbar";
import { Sidebar }    from "@/components/dashboard/Sidebar";
import { AuthGuard }  from "@/components/AuthGuard";
import { useSubscription } from "@/lib/subscription-context";
import { PageLoader } from "@/components/TradingLoader";

// Routes that are public (no auth shell)
const PUBLIC_PATHS = ["/"];

// Routes that need auth but NOT an active subscription
const AUTH_ONLY_PATHS = ["/choose-plan"];

function SubscriptionGuard({ children }: { children: React.ReactNode }) {
  const { hasSubscription, loading } = useSubscription();
  const router   = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !hasSubscription && !AUTH_ONLY_PATHS.includes(pathname)) {
      router.replace("/choose-plan");
    }
  }, [hasSubscription, loading, pathname, router]);

  if (loading) {
    return <PageLoader message="Loading your workspace..." />;
  }

  if (!hasSubscription && !AUTH_ONLY_PATHS.includes(pathname)) return null;

  return <>{children}</>;
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (PUBLIC_PATHS.includes(pathname)) {
    // Landing page — no auth guard, no shell
    return <>{children}</>;
  }

  if (AUTH_ONLY_PATHS.includes(pathname)) {
    // Choose-plan page — auth required but no subscription/shell
    return (
      <AuthGuard>
        <SubscriptionGuard>{children}</SubscriptionGuard>
      </AuthGuard>
    );
  }

  return (
    <AuthGuard>
      <SubscriptionGuard>
        <div className="flex h-screen flex-col overflow-hidden bg-background">
          <Topbar />
          <div className="flex flex-1 overflow-hidden">
            <Sidebar />
            <main className="flex-1 overflow-y-auto bg-gradient-to-br from-background via-background to-accent/20">{children}</main>
          </div>
        </div>
      </SubscriptionGuard>
    </AuthGuard>
  );
}
