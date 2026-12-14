import {
  Banknote,
  Bug,
  CalendarClock,
  FileDiff,
  FileSignature,
  FileText,
  Images,
  Info,
  LayoutDashboard,
  ListChecks,
  ShieldCheck,
  StickyNote,
} from "lucide-react";
import type { ComponentType } from "react";

export type SiteNavItem = {
  name: string;
  segment: string;
  icon: ComponentType<{ size?: number; className?: string }>;
};

export type SiteNavGroup = { label: string; items: SiteNavItem[] };

// Grouped by how site teams work: overview, field work, documents, finance.
export const SITE_NAV_GROUPS: SiteNavGroup[] = [
  {
    label: "ภาพรวม",
    items: [
      { name: "ภาพรวมโครงการ", segment: "", icon: LayoutDashboard },
      { name: "รายละเอียดโครงการ", segment: "details", icon: Info },
    ],
  },
  {
    label: "หน้างาน",
    items: [
      { name: "รายงานประจำวัน", segment: "reports", icon: FileText },
      { name: "บันทึกหน้างาน", segment: "notes", icon: StickyNote },
      { name: "แผนงาน", segment: "schedule", icon: ListChecks },
      { name: "QC Checklist", segment: "qc-checklists", icon: ShieldCheck },
      { name: "Defect", segment: "defects", icon: Bug },
    ],
  },
  {
    label: "เอกสาร",
    items: [
      { name: "บันทึกข้อความ / Memo", segment: "memos", icon: FileSignature },
      { name: "รายละเอียดงาน/ประกัน", segment: "lifecycle", icon: CalendarClock },
      { name: "รูปภาพและไฟล์", segment: "files", icon: Images },
    ],
  },
  {
    label: "การเงิน",
    items: [
      { name: "งานเพิ่ม-ลด", segment: "variation-orders", icon: FileDiff },
      { name: "ระบบเบิกเงิน", segment: "payment-requests", icon: Banknote },
    ],
  },
];

const SEGMENT_TITLES = new Map(SITE_NAV_GROUPS.flatMap((group) => group.items.map((item) => [item.segment, item.name] as const)));

export function parseSitePath(pathname: string) {
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] !== "dashboard" || parts[1] !== "sites" || !parts[2]) return null;
  const segment = parts[3] || "";
  return {
    siteId: decodeURIComponent(parts[2]),
    segment,
    title: SEGMENT_TITLES.get(segment) || (segment ? segment.toUpperCase() : "ภาพรวมโครงการ"),
  };
}

export function siteHref(siteId: string, segment = "") {
  const base = `/dashboard/sites/${encodeURIComponent(siteId)}`;
  return segment ? `${base}/${segment}` : base;
}
