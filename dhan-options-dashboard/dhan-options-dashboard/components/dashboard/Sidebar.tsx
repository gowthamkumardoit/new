"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, TrendingUp, Users, Rocket,
  ScrollText, Settings, ChevronLeft, ChevronRight, ChevronDown,
  CandlestickChart, FlaskConical, LineChart, Bell, Gauge,
  CreditCard, UserCheck, BarChart3, Radar, Calendar,
  Newspaper, MessageCircle, BookOpen, Send, Gift, Activity, Brain,
  Pin, Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useNotifications } from "@/lib/hooks";
import { useSubscription } from "@/lib/subscription-context";

// ── Types ────────────────────────────────────────────────────────────────────

interface NavItem {
  icon:      typeof LayoutDashboard;
  label:     string;
  href:      string;
  adminOnly: boolean;
}

interface NavGroup {
  key:       string;
  title:     string;
  icon:      typeof LayoutDashboard;
  items:     NavItem[];
}

// ── Pinned items (always visible at top) ─────────────────────────────────────

const PINNED: NavItem[] = [
  { icon: LayoutDashboard, label: "Dashboard",  href: "/dashboard",  adminOnly: false },
  { icon: TrendingUp,      label: "Strategies",  href: "/strategies", adminOnly: false },
  { icon: Users,           label: "Accounts",    href: "/accounts",   adminOnly: false },
  { icon: CandlestickChart,label: "Options",     href: "/options",    adminOnly: false },
];

// ── Collapsible groups ───────────────────────────────────────────────────────

const NAV_GROUPS: NavGroup[] = [
  {
    key: "analysis", title: "Analysis", icon: BarChart3,
    items: [
      { icon: BarChart3,  label: "OC Analytics", href: "/options-analytics", adminOnly: false },
      { icon: Radar,      label: "Scanner",      href: "/scanner",           adminOnly: false },
      { icon: TrendingUp, label: "Equity Scan",  href: "/equity-scanner",    adminOnly: false },
      { icon: Brain,      label: "AI Scanner",   href: "/ai-scanner",        adminOnly: false },
      { icon: Activity,   label: "Trending OI",  href: "/trending-oi",       adminOnly: false },
      { icon: Gauge,       label: "Order Flow",   href: "/order-flow",        adminOnly: false },
      { icon: LineChart,   label: "Positional",   href: "/positional-levels", adminOnly: false },
    ],
  },
  {
    key: "tools", title: "Strategy Tools", icon: FlaskConical,
    items: [
      { icon: Clock,        label: "Time Trading",   href: "/time-trading",   adminOnly: false },
      { icon: Activity,     label: "Paper Trading",  href: "/paper-trading",  adminOnly: false },
      { icon: FlaskConical, label: "Backtest",       href: "/backtest",       adminOnly: false },
      { icon: LineChart,    label: "Signal Builder",  href: "/signal-builder", adminOnly: false },
      { icon: Rocket,       label: "Deploy",          href: "/deploy",         adminOnly: false },
      { icon: Gauge,        label: "Control Panel",   href: "/control",        adminOnly: false },
    ],
  },
  {
    key: "market", title: "Market Intel", icon: Newspaper,
    items: [
      { icon: Calendar,  label: "Calendar", href: "/calendar", adminOnly: false },
      { icon: Newspaper, label: "News",     href: "/news",     adminOnly: false },
    ],
  },
  {
    key: "tracking", title: "Tracking", icon: Bell,
    items: [
      { icon: ScrollText,    label: "Activity Log",   href: "/logs",          adminOnly: false },
      { icon: Bell,          label: "Notifications",  href: "/notifications", adminOnly: false },
      { icon: MessageCircle, label: "Alerts",          href: "/alerts",        adminOnly: false },
      { icon: BookOpen,      label: "Journal",         href: "/journal",       adminOnly: false },
      { icon: Gift,          label: "Referrals",       href: "/referrals",     adminOnly: false },
    ],
  },
  {
    key: "admin", title: "Admin", icon: Settings,
    items: [
      { icon: Send,       label: "Telegram",    href: "/telegram",    adminOnly: true },
      { icon: CreditCard, label: "Billing",     href: "/billing",     adminOnly: true },
      { icon: UserCheck,  label: "Subscribers", href: "/subscribers", adminOnly: true },
    ],
  },
];

// ── Component ────────────────────────────────────────────────────────────────

export function Sidebar() {
  const [collapsed, setCollapsed]     = useState(false);
  const [openGroups, setOpenGroups]   = useState<Set<string>>(new Set());
  const pathname                      = usePathname();
  const { unreadCount }               = useNotifications();
  const { isAdmin }                   = useSubscription();

  // Filter by admin
  const visibleGroups = useMemo(() => {
    return NAV_GROUPS
      .map(g => ({ ...g, items: g.items.filter(i => !i.adminOnly || isAdmin) }))
      .filter(g => g.items.length > 0);
  }, [isAdmin]);

  // Auto-open the group that contains the active route
  useEffect(() => {
    for (const g of visibleGroups) {
      if (g.items.some(i => pathname === i.href || pathname.startsWith(i.href + "/"))) {
        setOpenGroups(prev => new Set(prev).add(g.key));
        break;
      }
    }
  }, [pathname, visibleGroups]);

  function toggleGroup(key: string) {
    setOpenGroups(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  // ── Nav item renderer ──────────────────────────────────────────────────────

  function NavLink({ icon: Icon, label, href }: NavItem) {
    const active  = pathname === href || (href !== "/dashboard" && pathname.startsWith(href + "/"));
    const isNotif = href === "/notifications";

    return (
      <Link
        href={href}
        title={collapsed ? label : undefined}
        className={cn(
          "flex items-center gap-3 rounded-xl px-3 py-[7px] text-[13px] transition-all duration-200",
          active
            ? "bg-primary/12 text-primary font-semibold shadow-sm shadow-primary/8"
            : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
        )}
      >
        <span className="relative shrink-0">
          <Icon className={cn("h-[17px] w-[17px]", active && "drop-shadow-[0_0_3px_rgba(16,185,129,0.3)]")} />
          {isNotif && unreadCount > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-primary text-[7px] font-bold text-primary-foreground leading-none shadow-sm">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </span>
        {!collapsed && (
          <span className="flex flex-1 items-center justify-between truncate">
            {label}
            {isNotif && unreadCount > 0 && (
              <span className="rounded-full bg-primary/20 px-1.5 py-0.5 text-[9px] font-semibold text-primary">
                {unreadCount}
              </span>
            )}
          </span>
        )}
      </Link>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <aside className={cn(
      "flex h-full flex-col border-r border-border/40 bg-card/60 backdrop-blur-xl transition-all duration-300",
      collapsed ? "w-14" : "w-52"
    )}>
      <nav className="flex-1 overflow-y-auto overflow-x-hidden py-3 px-2 space-y-1">

        {/* ── Pinned favorites (always visible) ─────────────────────────── */}
        <div className="space-y-0.5">
          {!collapsed && (
            <div className="flex items-center gap-1.5 px-3 mb-1">
              <Pin className="h-2.5 w-2.5 text-muted-foreground/30" />
              <p className="text-[8px] font-bold uppercase tracking-[0.2em] text-muted-foreground/35 select-none">
                Pinned
              </p>
            </div>
          )}
          {PINNED.map(item => <NavLink key={item.href} {...item} />)}
        </div>

        {/* Divider */}
        <div className="mx-2 my-2 h-px bg-border/25" />

        {/* ── Collapsible groups ─────────────────────────────────────────── */}
        <div className="space-y-0.5">
          {visibleGroups.map(group => {
            const isOpen = openGroups.has(group.key);
            const hasActive = group.items.some(i => pathname === i.href || pathname.startsWith(i.href + "/"));
            const GroupIcon = group.icon;

            return (
              <div key={group.key}>
                {/* Group header (clickable) */}
                {collapsed ? (
                  // Collapsed: just show group icon as a separator
                  <div className="mx-auto my-1 flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground/30"
                    title={group.title}>
                    <GroupIcon className="h-3.5 w-3.5" />
                  </div>
                ) : (
                  <button
                    onClick={() => toggleGroup(group.key)}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-xl px-3 py-[7px] text-[12px] font-semibold transition-all duration-200",
                      hasActive
                        ? "text-foreground"
                        : "text-muted-foreground/60 hover:text-muted-foreground hover:bg-accent/30",
                    )}
                  >
                    <GroupIcon className={cn("h-[15px] w-[15px] shrink-0",
                      hasActive ? "text-primary/60" : "text-muted-foreground/40")} />
                    <span className="flex-1 text-left truncate">{group.title}</span>
                    <ChevronDown className={cn(
                      "h-3 w-3 text-muted-foreground/30 transition-transform duration-200",
                      isOpen && "rotate-180",
                    )} />
                    {/* Active dot indicator when collapsed group has active item */}
                    {!isOpen && hasActive && (
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                    )}
                  </button>
                )}

                {/* Group items (collapsible) */}
                {(collapsed || isOpen) && (
                  <div className={cn(
                    "overflow-hidden transition-all duration-200",
                    !collapsed && "ml-2 pl-2 border-l border-border/20",
                    collapsed ? "space-y-0.5" : "space-y-0.5 mt-0.5 mb-1",
                  )}>
                    {group.items.map(item => (
                      collapsed ? (
                        <Link
                          key={item.href}
                          href={item.href}
                          title={item.label}
                          className={cn(
                            "flex items-center justify-center rounded-lg py-1.5 transition-all",
                            pathname === item.href
                              ? "text-primary"
                              : "text-muted-foreground/50 hover:text-foreground",
                          )}
                        >
                          <item.icon className="h-[15px] w-[15px]" />
                        </Link>
                      ) : (
                        <NavLink key={item.href} {...item} />
                      )
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </nav>

      {/* Footer */}
      <div className="p-2 border-t border-border/30 space-y-0.5">
        <Link
          href="/settings"
          title={collapsed ? "Settings" : undefined}
          className={cn(
            "flex items-center gap-3 rounded-xl px-3 py-[7px] text-[13px] transition-all duration-200",
            pathname === "/settings"
              ? "bg-primary/12 text-primary font-semibold"
              : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
          )}
        >
          <Settings className="h-[17px] w-[17px] shrink-0" />
          {!collapsed && <span className="truncate">Settings</span>}
        </Link>
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-[7px] text-xs text-muted-foreground/50 hover:bg-accent/40 hover:text-muted-foreground transition-all"
        >
          {collapsed
            ? <ChevronRight className="h-4 w-4" />
            : <><ChevronLeft className="h-4 w-4" /><span>Collapse</span></>
          }
        </button>
      </div>
    </aside>
  );
}
