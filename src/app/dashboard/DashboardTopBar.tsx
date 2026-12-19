"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { ChevronRight, Clock3, LogOut, Maximize, Menu, Minimize } from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import SiteSwitcher from "./SiteSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import { parseSitePath, siteHref } from "@/lib/siteNavigation";
import { useSiteName } from "@/lib/useSiteName";

type TopBarUser = {
  name?: string | null;
  email?: string | null;
  image?: string | null;
  role?: string | null;
  googleSub?: string | null;
  authProvider?: string | null;
};

function getPageTitle(pathname: string) {
  if (pathname.startsWith("/dashboard/projects")) return "ไซต์งาน";
  if (pathname.startsWith("/dashboard/site-map")) return "แผนที่ไซต์งาน";
  if (pathname.startsWith("/dashboard/sales-crm")) return "Sales CRM";
  if (pathname.startsWith("/dashboard/contractors")) return "ฐานข้อมูลช่าง";
  if (pathname.startsWith("/dashboard/team")) return "จัดการพนักงาน";
  if (pathname.startsWith("/dashboard/schedule")) return "แผนงาน";
  return "Workspace";
}

export default function DashboardTopBar({
  user,
  onMenuClick,
}: {
  user?: TopBarUser;
  onMenuClick?: () => void;
}) {
  const pathname = usePathname();
  const [time, setTime] = useState<Date | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setTime(new Date()));
    const timer = window.setInterval(() => setTime(new Date()), 1000);
    const handleFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", handleFullscreen);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(timer);
      document.removeEventListener("fullscreenchange", handleFullscreen);
    };
  }, []);

  const pageTitle = useMemo(() => getPageTitle(pathname), [pathname]);
  const site = useMemo(() => parseSitePath(pathname), [pathname]);
  const siteName = useSiteName(site?.siteId || "");
  const userInitial = (user?.name || user?.email || "U").charAt(0).toUpperCase();

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => undefined);
    } else {
      await document.exitFullscreen().catch(() => undefined);
    }
  };

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-line bg-white/90 px-4 backdrop-blur-md sm:px-6">
      <div className="flex h-full items-center justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            type="button"
            onClick={onMenuClick}
            className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface text-ink-muted shadow-sm transition hover:bg-surface-muted hover:text-orange-600 md:hidden"
            title="เปิดเมนู"
            aria-label="เปิดเมนู"
          >
            <Menu size={20} />
          </button>
          {site ? (
            <>
              {/* Mobile: which site am I in, and which module */}
              <SiteSwitcher siteId={site.siteId} name={siteName} moduleTitle={site.title} />
              <nav aria-label="ตำแหน่งปัจจุบัน" className="hidden min-w-0 items-center gap-1.5 text-sm md:flex">
                <Link href="/dashboard/projects" className="shrink-0 text-ink-muted hover:text-orange-600">ไซต์งาน</Link>
                <ChevronRight size={14} className="shrink-0 text-ink-soft" />
                <Link href={siteHref(site.siteId)} className="max-w-[320px] truncate text-ink-muted hover:text-orange-600">{siteName || site.siteId}</Link>
                <ChevronRight size={14} className="shrink-0 text-ink-soft" />
                <span aria-current="page" className="truncate font-bold text-ink">{site.title}</span>
              </nav>
            </>
          ) : (
            <h1 className="truncate text-lg font-bold tracking-tight text-ink">{pageTitle}</h1>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <ThemeToggle />

          <button
            type="button"
            onClick={toggleFullscreen}
            className="hidden h-9 w-9 place-items-center rounded-xl text-ink-soft transition hover:bg-surface-muted hover:text-slate-700 sm:grid"
            title={isFullscreen ? "ออกจาก Fullscreen" : "Fullscreen"}
          >
            {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>

          <div className="hidden h-9 w-px bg-slate-200 xl:block" />

          <div className="hidden h-11 items-center gap-2.5 rounded-2xl border border-line bg-surface px-3 text-left shadow-sm xl:flex">
            <span className="relative grid h-8 w-8 place-items-center rounded-xl bg-orange-50 text-orange-600">
              <Clock3 size={16} />
              <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-orange-500 ring-2 ring-white" />
            </span>
            <div className="min-w-[78px]">
              <div className="font-mono text-[15px] font-extrabold leading-none text-ink">
                {time ? time.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "--:--:--"}
              </div>
              <div className="mt-1 text-xs font-bold leading-none text-orange-600">
                {time ? time.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" }) : "\u00a0"}
              </div>
            </div>
          </div>

          <div className="hidden items-center gap-2 pl-1 md:flex">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-slate-900 text-sm font-bold text-white">
              {userInitial}
            </div>
            <div className="max-w-[150px]">
              <p className="truncate text-xs font-bold leading-none text-ink">{user?.name || "User"}</p>
              <p className="mt-1 truncate text-xs font-medium leading-none text-ink-soft">{user?.role || user?.email || "-"}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLogoutDialogOpen(true)}
            className="grid h-9 w-9 place-items-center rounded-xl text-ink-soft transition hover:bg-red-50 hover:text-red-600"
            title="ออกจากระบบ"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={logoutDialogOpen}
        title="ออกจากระบบ?"
        message="คุณต้องการออกจากระบบ PMC CONNEXT ใช่ไหม"
        confirmLabel="ออกจากระบบ"
        cancelLabel="ยกเลิก"
        onConfirm={() => {
          void signOut({ callbackUrl: "/" });
        }}
        onCancel={() => setLogoutDialogOpen(false)}
      />
    </header>
  );
}
