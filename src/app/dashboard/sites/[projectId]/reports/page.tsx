import { FileText } from "lucide-react";
import { getCurrentSession } from "@/lib/currentSession";
import { getMasterProject } from "@/lib/masterProjects";
import { isForemanRole } from "@/lib/siteAccess";
import { SiteShell } from "../SiteShell";
import { DailyReportsWorkspace } from "./DailyReportsWorkspace";

export const dynamic = "force-dynamic";

const TABS = new Set(["dashboard", "form", "weekly", "monthly"] as const);
type ReportsTab = "dashboard" | "form" | "weekly" | "monthly";

export default async function SiteReportsPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams?: Promise<{ tab?: string | string[] }>;
}) {
  const { projectId } = await params;
  const requestedTab = String((await searchParams)?.tab || "");
  const initialTab: ReportsTab = TABS.has(requestedTab as ReportsTab) ? (requestedTab as ReportsTab) : "dashboard";
  const [project, session] = await Promise.all([getMasterProject(projectId), getCurrentSession()]);
  const allowAdvancedReports = !isForemanRole(session?.user?.role);

  return (
    <SiteShell
      project={project}
      eyebrow="หน้างาน"
      title="รายงานประจำวัน"
      description="Dashboard และแบบฟอร์มรายงานประจำวัน พร้อม PDF, รูปภาพ และ LINE อัตโนมัติ"
      icon={FileText}
      wide
    >
      <DailyReportsWorkspace key={`${projectId}:${initialTab}`} project={project} allowAdvancedReports={allowAdvancedReports} initialTab={initialTab} />
    </SiteShell>
  );
}
