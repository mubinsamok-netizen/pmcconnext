"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bug,
  Camera,
  FileSignature,
  FileText,
  FolderKanban,
  LayoutDashboard,
  MapPinned,
  Presentation,
  Menu,
  NotebookPen,
  Plus,
  StickyNote,
  X,
} from "lucide-react";
import type { ComponentType } from "react";
import { getAppRole } from "@/lib/roles";
import { canAccessSiteSegment, isForemanRole } from "@/lib/siteAccess";
import { parseSitePath, siteHref } from "@/lib/siteNavigation";

type IconType = ComponentType<{ size?: number; className?: string }>;
type NavItem = { label: string; href: string; icon: IconType; active: boolean };
type CreateItem = { label: string; detail: string; href: string; icon: IconType; segment: string };

/**
 * Thumb-reach navigation for phones (hidden from md up).
 * Site pages get overview / reports / + / defects-or-notes / menu; the + opens common field actions.
 */
export default function MobileBottomNav({ role, onMenuClick }: { role?: string | null; onMenuClick: () => void }) {
  const pathname = usePathname();
  const [createOpen, setCreateOpen] = useState(false);
  const site = parseSitePath(pathname);

  useEffect(() => {
    if (!createOpen) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setCreateOpen(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [createOpen]);

  // Full-screen editors (Gantt) keep the whole viewport.
  if (pathname.includes("/schedule")) return null;

  const isForeman = isForemanRole(role);
  let items: NavItem[];
  let createItems: CreateItem[] = [];

  if (site) {
    const { siteId, segment } = site;
    const fourth = isForeman
      ? { label: "บันทึก", href: siteHref(siteId, "notes"), icon: StickyNote, active: segment === "notes" }
      : { label: "Defect", href: siteHref(siteId, "defects"), icon: Bug, active: segment === "defects" };
    items = [
      { label: "ภาพรวม", href: siteHref(siteId), icon: LayoutDashboard, active: segment === "" },
      { label: "รายงาน", href: siteHref(siteId, "reports"), icon: FileText, active: segment === "reports" },
      fourth,
    ];
    createItems = ([
      { label: "กรอกรายงานประจำวัน", detail: "บันทึกงานวันนี้ สร้าง PDF และส่ง LINE", href: `${siteHref(siteId, "reports")}?tab=form`, icon: FileText, segment: "reports" },
      { label: "บันทึกหน้างาน", detail: "จดปัญหา งานที่ต้องติดตาม", href: siteHref(siteId, "notes"), icon: NotebookPen, segment: "notes" },
      { label: "รูปภาพและไฟล์", detail: "อัปโหลดหรือดูรูปหน้างาน", href: siteHref(siteId, "files"), icon: Camera, segment: "files" },
      { label: "Defect", detail: "เปิดรอบตรวจหรือบันทึกจุดแก้ไข", href: siteHref(siteId, "defects"), icon: Bug, segment: "defects" },
      { label: "บันทึกข้อความ / Memo", detail: "แจ้งลูกค้าหรือขอขยายเวลา", href: siteHref(siteId, "memos"), icon: FileSignature, segment: "memos" },
    ] satisfies CreateItem[]).filter((item) => canAccessSiteSegment(role, item.segment));
  } else {
    items = [
      { label: "ไซต์งาน", href: "/dashboard/projects", icon: FolderKanban, active: pathname.startsWith("/dashboard/projects") },
      { label: "แผนที่", href: "/dashboard/site-map", icon: MapPinned, active: pathname.startsWith("/dashboard/site-map") },
      // Sales CRM sits right of the + so the create button stays centred (admin only, same rule as the sidebar).
      ...(getAppRole(role) === "Admin"
        ? [{ label: "Sales CRM", href: "/dashboard/sales-crm", icon: Presentation, active: pathname.startsWith("/dashboard/sales-crm") }]
        : []),
    ];
  }

  const linkClass = (active: boolean) =>
    `flex flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium ${active ? "text-orange-600" : "text-ink-muted"}`;

  return (
    <>
      {createOpen && (
        <div className="fixed inset-0 z-40 md:hidden print:hidden">
          <button type="button" aria-label="ปิด" onClick={() => setCreateOpen(false)} className="absolute inset-0 bg-slate-950/40" />
          <div role="dialog" aria-modal="true" aria-label="สร้างรายการใหม่" className="absolute inset-x-0 bottom-0 rounded-t-3xl bg-surface p-4 pb-[calc(env(safe-area-inset-bottom)+5.5rem)] shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-base font-bold text-ink">สร้างรายการใหม่</p>
              <button type="button" onClick={() => setCreateOpen(false)} aria-label="ปิด" className="grid h-9 w-9 place-items-center rounded-xl text-ink-muted hover:bg-surface-muted">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-1">
              {createItems.map((item) => (
                <Link key={item.label} href={item.href} onClick={() => setCreateOpen(false)} className="flex items-center gap-3 rounded-2xl p-3 hover:bg-surface-muted">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-600"><item.icon size={20} /></span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-ink">{item.label}</span>
                    <span className="block truncate text-xs text-ink-muted">{item.detail}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      <nav aria-label="เมนูหลัก" className="fixed inset-x-0 bottom-0 z-40 flex h-[calc(4rem+env(safe-area-inset-bottom))] items-stretch border-t border-line bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden print:hidden">
        {items.slice(0, 2).map((item) => (
          <Link key={item.label} href={item.href} aria-current={item.active ? "page" : undefined} className={linkClass(item.active)}>
            <item.icon size={22} />
            {item.label}
          </Link>
        ))}
        {site && createItems.length > 0 ? (
          <div className="flex flex-1 items-start justify-center">
            <button
              type="button"
              onClick={() => setCreateOpen((open) => !open)}
              aria-expanded={createOpen}
              aria-label="สร้างรายการใหม่"
              className="-mt-4 grid h-14 w-14 place-items-center rounded-2xl bg-orange-600 text-white shadow-lg shadow-orange-600/30 transition active:scale-95"
            >
              {createOpen ? <X size={24} /> : <Plus size={26} />}
            </button>
          </div>
        ) : !site && !isForeman ? (
          <div className="flex flex-1 items-start justify-center">
            <Link href="/dashboard/projects/new" aria-label="สร้างไซต์งาน" className="-mt-4 grid h-14 w-14 place-items-center rounded-2xl bg-orange-600 text-white shadow-lg shadow-orange-600/30 transition active:scale-95"><Plus size={26} /></Link>
          </div>
        ) : null}
        {items.slice(2).map((item) => (
          <Link key={item.label} href={item.href} aria-current={item.active ? "page" : undefined} className={linkClass(item.active)}>
            <item.icon size={22} />
            {item.label}
          </Link>
        ))}
        <button type="button" onClick={onMenuClick} className={linkClass(false)}>
          <Menu size={22} />
          เมนู
        </button>
      </nav>
    </>
  );
}
