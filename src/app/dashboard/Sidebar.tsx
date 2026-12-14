"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  FolderKanban,
  MapPinned,
  Presentation,
  Users,
  Wrench,
} from "lucide-react";
import type { ComponentType } from "react";
import { getAppRole } from "@/lib/roles";
import { canAccessSiteSegment } from "@/lib/siteAccess";
import UatBadge from "@/components/UatBadge";
import { SITE_NAV_GROUPS, siteHref } from "@/lib/siteNavigation";
import { useSiteName } from "@/lib/useSiteName";

type SidebarUser = {
  name?: string | null;
  email?: string | null;
  image?: string | null;
  role?: string | null;
  googleSub?: string | null;
  authProvider?: string | null;
};

const workspaceNavItems = [
  { name: "ไซต์งาน", href: "/dashboard/projects", icon: FolderKanban },
  { name: "แผนที่ไซต์งาน", href: "/dashboard/site-map", icon: MapPinned },
  { name: "Sales CRM", href: "/dashboard/sales-crm", icon: Presentation },
];


export default function Sidebar({
  user,
  mobileOpen = false,
  onMobileClose,
}: {
  user?: SidebarUser;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("sidebar_collapsed");
    const frame = window.requestAnimationFrame(() => {
      if (saved) {
        setCollapsed(saved === "true");
      }
      setMounted(true);
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  const siteId = useMemo(() => {
    const segments = pathname.split("/").filter(Boolean);
    if (segments[0] === "dashboard" && segments[1] === "sites" && segments[2]) {
      return decodeURIComponent(segments[2]);
    }
    return "";
  }, [pathname]);

  const isSiteMode = Boolean(siteId);
  const isAdmin = getAppRole(user?.role) === "Admin";
  const visibleWorkspaceNavItems = workspaceNavItems.filter((item) => {
    if (item.href === "/dashboard/sales-crm") return isAdmin;
    return true;
  });
  const siteName = useSiteName(siteId);
  const visibleSiteNavGroups = SITE_NAV_GROUPS
    .map((group) => ({ ...group, items: group.items.filter((item) => canAccessSiteSegment(user?.role, item.segment)) }))
    .filter((group) => group.items.length > 0);

  const toggleCollapse = () => {
    const nextValue = !collapsed;
    setCollapsed(nextValue);
    localStorage.setItem("sidebar_collapsed", String(nextValue));
  };

  const sidebarContent = (isMobile: boolean) => (
    <>
      <div className={`h-[64px] flex items-center gap-2 border-b border-gray-100 ${collapsed && !isMobile ? "justify-center px-0" : "justify-between px-5"}`}>
        {(!collapsed || isMobile) && (
          <div className="flex min-w-0 items-center gap-2">
            <Image src="/logo.png" alt="PMC CONNEXT" width={160} height={32} className="h-auto min-w-0 object-contain" priority />
            <UatBadge />
          </div>
        )}

        {isMobile ? (
          <button
            type="button"
            onClick={onMobileClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-gray-500 transition hover:bg-gray-100 hover:text-gray-900"
            title="ปิดเมนู"
            aria-label="ปิดเมนู"
          >
            <X size={19} />
          </button>
        ) : (
          <button
            type="button"
            onClick={toggleCollapse}
            className="w-8 h-8 shrink-0 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
          >
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        )}
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto overflow-x-hidden custom-scrollbar">
        {(!collapsed || isMobile) && !isSiteMode && (
          <div className="px-3 pb-2 pt-1">
            <div className="text-[11px] font-bold uppercase tracking-wide text-gray-400">
              Master Workspace
            </div>
          </div>
        )}

        {isSiteMode ? (
          <>
            {collapsed && !isMobile ? (
              <Link href="/dashboard/projects" title="ไซต์งานทั้งหมด" className="mx-auto mb-2 grid h-10 w-10 place-items-center rounded-xl bg-orange-600 text-white shadow-sm">
                <Building2 size={18} />
              </Link>
            ) : (
              <div className="mb-2 space-y-1">
                <Link
                  href="/dashboard/projects"
                  onClick={isMobile ? onMobileClose : undefined}
                  className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-2.5 shadow-sm transition hover:border-orange-200"
                  title="เปลี่ยนไซต์งาน"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-orange-600 text-white">
                    <Building2 size={17} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-gray-900">{siteName || siteId}</span>
                    <span className="block truncate text-xs text-gray-500">{siteId}</span>
                  </span>
                  <ChevronsUpDown size={16} className="shrink-0 text-gray-400" />
                </Link>
                <Link href="/dashboard/projects" onClick={isMobile ? onMobileClose : undefined} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-gray-500 transition hover:bg-gray-50 hover:text-orange-600">
                  <ArrowLeft size={16} />
                  ไซต์งานทั้งหมด
                </Link>
              </div>
            )}
            {visibleSiteNavGroups.map((group) => (
              <div key={group.label} className="pb-1">
                {(!collapsed || isMobile) && (
                  <div className="px-3 pb-1 pt-3 text-xs font-bold text-gray-400">{group.label}</div>
                )}
                {group.items.map((item) => {
                  const href = siteHref(siteId, item.segment);
                  const isActive = item.segment ? pathname === href || pathname.startsWith(`${href}/`) : pathname === href;
                  return <SidebarLink key={item.segment || "overview"} href={href} name={item.name} Icon={item.icon} active={isActive} collapsed={collapsed && !isMobile} onNavigate={isMobile ? onMobileClose : undefined} />;
                })}
              </div>
            ))}
          </>
        ) : (
          <>
            {visibleWorkspaceNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return <SidebarLink key={item.href} href={item.href} name={item.name} Icon={Icon} active={isActive} collapsed={collapsed && !isMobile} onNavigate={isMobile ? onMobileClose : undefined} />;
            })}
            {isAdmin && <SidebarLink href="/dashboard/contractors" name="ฐานข้อมูลช่าง" Icon={Wrench} active={pathname.startsWith("/dashboard/contractors")} collapsed={collapsed && !isMobile} onNavigate={isMobile ? onMobileClose : undefined} />}
            {isAdmin && <SidebarLink href="/dashboard/team" name="จัดการพนักงาน" Icon={Users} active={pathname.startsWith("/dashboard/team")} collapsed={collapsed && !isMobile} onNavigate={isMobile ? onMobileClose : undefined} />}
          </>
        )}
      </nav>

    </>
  );

  if (!mounted) return null;

  return (
    <>
      <aside
        className={`relative hidden shrink-0 flex-col border-r border-gray-200 bg-white transition-all duration-300 ease-in-out md:flex ${
          collapsed ? "w-[76px]" : "w-[236px] lg:w-[256px] 2xl:w-[280px]"
        }`}
      >
        {sidebarContent(false)}
      </aside>

      <div className={`fixed inset-0 z-50 md:hidden ${mobileOpen ? "" : "pointer-events-none"}`}>
        <button
          type="button"
          aria-label="ปิดเมนู"
          onClick={onMobileClose}
          className={`absolute inset-0 bg-gray-950/35 backdrop-blur-[2px] transition-opacity ${mobileOpen ? "opacity-100" : "opacity-0"}`}
        />
        <aside
          className={`absolute left-0 top-0 flex h-full w-[min(82vw,320px)] flex-col border-r border-gray-200 bg-white shadow-2xl transition-transform duration-300 ease-out ${
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {sidebarContent(true)}
        </aside>
      </div>
    </>
  );
}

function SidebarLink({
  href,
  name,
  Icon,
  active,
  collapsed,
  onNavigate,
}: {
  href: string;
  name: string;
  Icon: ComponentType<{ size?: number; className?: string }>;
  active: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      title={collapsed ? name : undefined}
      onClick={onNavigate}
      className={`group relative flex items-center gap-3 px-3 py-2 rounded-xl text-[15px] font-medium transition-all duration-200 ${
        active ? "bg-orange-50 text-orange-600 shadow-sm" : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
      } ${collapsed ? "justify-center" : ""}`}
    >
      {active && <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-orange-600" />}
      <Icon size={20} className={active ? "text-orange-600" : "text-gray-400"} />
      {!collapsed && <span className="min-w-0 truncate">{name}</span>}
      {collapsed && (
        <span className="pointer-events-none absolute left-full ml-2 whitespace-nowrap rounded-lg bg-gray-900 px-2.5 py-1 text-xs font-semibold text-white opacity-0 shadow-lg transition group-hover:opacity-100">
          {name}
        </span>
      )}
    </Link>
  );
}
