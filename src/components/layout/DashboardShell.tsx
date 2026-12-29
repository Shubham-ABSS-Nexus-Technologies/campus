"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  BookOpen,
  UserPlus,
  CheckSquare,
  IndianRupee,
  GraduationCap,
  Megaphone,
  Sparkles,
  Calendar,
  FileText,
  Award,
  IdCard,
  CreditCard,
  FileSpreadsheet,
  Percent,
  QrCode,
  Bus,
  LogOut,
  Menu,
  X,
  School,
  Users,
  FileBadge,
  Briefcase,
  Wallet,
  Library,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  HeartPulse,
  LifeBuoy,
  Settings,
  Download,
  ChevronDown,
  ChevronRight,
  Search,
} from "lucide-react";
import type { SessionPayload } from "@/lib/auth";
import {
  filterNavItemsByPlan,
  getNavItemsForSession,
  ROLE_LABELS,
  SPECIALIZED_OPS_NAV,
  type NavItem,
} from "@/lib/rbac";
import { getStudentNavItems, getTeacherNavItems, type TenantModuleFlags } from "@/lib/institution";
import {
  getRequiredModuleForRoute,
  isModuleEnabledForTenant,
  SAAS_MODULE_CATALOG,
} from "@/lib/plan-config";
import { GlobalStudentSearch } from "@/components/student/GlobalStudentSearch";
import { cn } from "@/lib/utils";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Building2,
  BookOpen,
  UserPlus,
  CheckSquare,
  IndianRupee,
  GraduationCap,
  Megaphone,
  Sparkles,
  Calendar,
  FileText,
  Award,
  IdCard,
  CreditCard,
  FileSpreadsheet,
  Percent,
  QrCode,
  Bus,
  Users,
  FileBadge,
  Briefcase,
  Wallet,
  Library,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  HeartPulse,
  LifeBuoy,
  Settings,
  Download,
};

export interface SchoolBrandingProps {
  name: string;
  logoUrl: string | null;
  loginBgUrl: string | null;
  primaryColor: string;
}

export interface TenantPlanProps {
  subscriptionPlan: string;
  enabledModules: string[];
  institutionType: string;
}

export function DashboardShell({
  session,
  branches = [],
  tenantModules = null,
  tenantPlan = null,
  schoolBranding = null,
  isPlatformControl = false,
  children,
}: {
  session: SessionPayload;
  branches?: Array<{ id: string; name: string }>;
  tenantModules?: TenantModuleFlags | null;
  tenantPlan?: TenantPlanProps | null;
  schoolBranding?: SchoolBrandingProps | null;
  isPlatformControl?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [navSearch, setNavSearch] = useState("");
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>(() => ({
    "Campus Ops Suite": !pathname.startsWith("/ops"),
  }));
  const [currentSearch, setCurrentSearch] = useState("");

  React.useEffect(() => {
    setCurrentSearch(typeof window !== "undefined" ? window.location.search : "");
  }, [pathname]);

  const isSpecializedOps = Boolean(session.activeRoleCode && SPECIALIZED_OPS_NAV[session.activeRoleCode]);
  const rawNavItems =
    session.role === "STUDENT" && tenantModules
      ? getStudentNavItems(tenantModules)
      : session.role === "TEACHER" && tenantModules && !isSpecializedOps
      ? getTeacherNavItems(tenantModules)
      : getNavItemsForSession(session.role, session.activePermissions ?? [], session.activeRoleCode);

  const navItems =
    session.role === "SUPER_ADMIN" ? rawNavItems : filterNavItemsByPlan(rawNavItems, tenantPlan);

  const lockedModuleKey =
    session.role !== "SUPER_ADMIN" && tenantPlan ? getRequiredModuleForRoute(pathname) : null;
  const isRouteLocked =
    Boolean(lockedModuleKey && tenantPlan && !isModuleEnabledForTenant(tenantPlan, lockedModuleKey));
  const lockedModuleMeta = lockedModuleKey
    ? SAAS_MODULE_CATALOG.find((m) => m.key === lockedModuleKey)
    : null;

  async function switchContext(payload: { roleCode?: string; branchId?: string }) {
    const res = await fetch("/api/auth/switch-role", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = await res.json();
      router.push(data.redirectTo);
      router.refresh();
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function toggleGroup(group: string) {
    setCollapsedGroups((prev) => ({ ...prev, [group]: !prev[group] }));
  }

  const filteredNavItems = navSearch.trim()
    ? navItems.filter((item) =>
        `${item.label} ${item.group ?? ""}`.toLowerCase().includes(navSearch.trim().toLowerCase())
      )
    : navItems;

  // Group items if `group` property exists
  const hasGroups = filteredNavItems.some((i) => Boolean(i.group));
  const grouped = filteredNavItems.reduce<Record<string, NavItem[]>>((acc, item) => {
    const key = item.group ?? "Menu";
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  function renderNavLink(item: NavItem) {
    const Icon = ICON_MAP[item.icon] ?? LayoutDashboard;
    const [itemPath, itemQuery] = item.href.split("?");
    const currentFull = `${pathname}${currentSearch}`;
    const active = itemQuery
      ? currentFull === item.href
      : (pathname === itemPath && !currentSearch.includes("tab=")) ||
        (itemPath.split("/").length > 2 && pathname.startsWith(`${itemPath}/`));

    return (
      <Link
        key={item.href}
        href={item.href}
        prefetch={false}
        onClick={() => setMobileOpen(false)}
        style={active && schoolBranding?.primaryColor ? { backgroundColor: schoolBranding.primaryColor } : undefined}
        className={cn(
          "flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors",
          active
            ? "bg-red-600 text-white"
            : "text-slate-300 hover:bg-slate-900 hover:text-white"
        )}
      >
        <span className="flex items-center gap-2.5 truncate">
          <Icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{item.label}</span>
        </span>
        {item.badge && (
          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
            {item.badge}
          </span>
        )}
      </Link>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-950 text-slate-100">
      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1 shadow-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={schoolBranding?.logoUrl || "/images/campuscore-logo.svg"}
                alt={schoolBranding?.name ?? "CampusCore"}
                width={40}
                height={40}
                decoding="async"
                className="h-full w-full rounded-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-white">
                {schoolBranding?.name ?? session.schoolName ?? "CampusCore"}
              </p>
              <p className="truncate text-[11px] text-slate-400">
                {isPlatformControl ? "Platform Owner Control" : schoolBranding ? "Powered by CampusCore" : "Platform Owner"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden cursor-pointer"
            aria-label="Close Menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {branches.length > 1 && (
          <div className="border-b border-slate-800 px-4 py-2.5 md:hidden">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Campus Branch
            </label>
            <select
              aria-label="Switch Branch Mobile"
              value={session.schoolId ?? ""}
              onChange={(e) => {
                setMobileOpen(false);
                void switchContext({ branchId: e.target.value });
              }}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-100"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
        )}

        {navItems.length > 12 && (
          <div className="px-3 pt-3 pb-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={navSearch}
                onChange={(e) => setNavSearch(e.target.value)}
                placeholder="Quick find module..."
                aria-label="Filter navigation menu"
                className="w-full rounded-lg border border-slate-800 bg-slate-900 py-1.5 pl-8 pr-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-red-500 focus:outline-none"
              />
            </div>
          </div>
        )}

        <nav className="space-y-3 p-3">
          {hasGroups
            ? Object.entries(grouped).map(([groupName, items]) => {
                const isCollapsed = navSearch.trim() ? false : (collapsedGroups[groupName] ?? false);
                return (
                  <div key={groupName} className="space-y-1">
                    <button
                      type="button"
                      onClick={() => toggleGroup(groupName)}
                      className="flex w-full items-center justify-between px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200 cursor-pointer"
                    >
                      <span>{groupName}</span>
                      {isCollapsed ? (
                        <ChevronRight className="h-3 w-3" />
                      ) : (
                        <ChevronDown className="h-3 w-3" />
                      )}
                    </button>
                    {!isCollapsed && <div className="space-y-0.5">{items.map(renderNavLink)}</div>}
                  </div>
                );
              })
            : filteredNavItems.length > 0
            ? filteredNavItems.map(renderNavLink)
            : (
                <p className="px-2 py-3 text-xs text-slate-500">No matching modules found.</p>
              )}
        </nav>
      </div>

      <div className="border-t border-slate-800 p-4">
        <div className="mb-3 rounded-lg bg-slate-900 p-3">
          <p className="truncate text-sm font-medium text-white">{session.name}</p>
          <p className="truncate text-xs text-slate-400">{ROLE_LABELS[session.role]}</p>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-900 hover:text-red-400 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="flex h-dvh overflow-hidden bg-slate-50 print:h-auto print:overflow-visible"
      style={
        schoolBranding?.primaryColor
          ? ({ "--tenant-primary": schoolBranding.primaryColor } as React.CSSProperties)
          : undefined
      }
    >
      <aside className="hidden h-full w-64 shrink-0 overflow-hidden lg:block print:hidden">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden print:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 h-full w-64 overflow-hidden">{sidebarContent}</aside>
        </div>
      )}

      <div className="flex flex-1 flex-col min-w-0 h-full overflow-y-auto overscroll-contain print:h-auto print:overflow-visible">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 sm:px-4 lg:px-8 print:hidden">
          <div className="flex flex-1 min-w-0 items-center gap-2 sm:gap-3">
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden shrink-0"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={schoolBranding?.logoUrl || "/images/campuscore-logo.svg"}
              alt={schoolBranding?.name ?? "CampusCore"}
              width={32}
              height={32}
              decoding="async"
              className="h-8 w-8 rounded-full border border-slate-200 bg-white object-contain p-0.5 shrink-0"
            />
            <span className="text-sm font-semibold text-slate-800 truncate">
              {schoolBranding?.name ?? session.schoolName ?? "CampusCore SaaS Control Plane"}
            </span>
            {(session.role === "SCHOOL_ADMIN" || session.role === "TEACHER" || session.role === "ACCOUNTANT") && (
              <GlobalStudentSearch role={session.role} />
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 text-xs">
            {branches.length > 1 && (
              <select
                aria-label="Switch Branch"
                value={session.schoolId ?? ""}
                onChange={(e) => switchContext({ branchId: e.target.value })}
                className="hidden md:block rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            )}
            {(session.assignments?.length ?? 0) > 1 ? (
              <select
                aria-label="Switch Role"
                value={session.activeRoleCode ?? ""}
                onChange={(e) => switchContext({ roleCode: e.target.value })}
                className="rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700"
              >
                {session.assignments?.map((a) => (
                  <option key={a.roleCode} value={a.roleCode}>{a.displayName}</option>
                ))}
              </select>
            ) : (
              <span className="rounded-full bg-slate-100 px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium text-slate-700 max-w-[96px] sm:max-w-none truncate">
                {session.activeRoleLabel ?? ROLE_LABELS[session.role]}
              </span>
            )}
            {(session.role === "STUDENT" || session.role === "TEACHER" || session.role === "PARENT") && (
              <Link
                href={
                  session.role === "STUDENT"
                    ? "/student/settings"
                    : session.role === "TEACHER"
                    ? "/teacher/settings"
                    : "/parent/settings"
                }
                prefetch={false}
                title="Account Settings"
                className="rounded-full border border-slate-200 bg-slate-50 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-red-600 transition-colors"
              >
                <Settings className="h-4 w-4" />
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-4 pb-24 md:pb-8 lg:p-8">
          {isRouteLocked ? (
            <div className="mx-auto max-w-xl mt-10 rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                {lockedModuleMeta?.label ?? "Module"} Is Not Active on Your Plan
              </h2>
              <p className="text-sm text-slate-600">
                Aapka campus abhi <strong>{tenantPlan?.subscriptionPlan ?? "STARTER"}</strong> plan par hai.{" "}
                {lockedModuleMeta?.desc ? `(${lockedModuleMeta.desc})` : ""}
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-3">
                {session.role === "SCHOOL_ADMIN" ? (
                  <Link
                    href="/admin/billing"
                    className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
                  >
                    <CreditCard className="h-4 w-4" /> Upgrade Plan to Unlock
                  </Link>
                ) : (
                  <span className="text-xs font-medium text-slate-500">
                    Is module ko unlock karne ke liye apne School Admin / Principal se plan upgrade karne ko kahein.
                  </span>
                )}
              </div>
            </div>
          ) : (
            children
          )}
        </main>

        {/* Sticky Mobile Bottom Navigation Bar */}
        <nav className="fixed bottom-0 inset-x-0 z-40 flex items-center justify-around border-t border-slate-200 bg-white/95 backdrop-blur px-1 py-1.5 md:hidden print:hidden">
          {navItems.slice(0, 5).map((item) => {
            const Icon = ICON_MAP[item.icon] ?? LayoutDashboard;
            const [itemPath] = item.href.split("?");
            const active =
              pathname === itemPath ||
              (itemPath.split("/").length > 2 && pathname.startsWith(`${itemPath}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                className={cn(
                  "flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium",
                  active ? "text-red-600 font-semibold" : "text-slate-500"
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="max-w-[60px] truncate">{item.label.split(" ")[0]}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
