import { getMasterProject } from "@/lib/masterProjects";
import DailyReportPrintView from "./DailyReportPrintView";

export const dynamic = "force-dynamic";

// Printable daily report form (A4). Read-only view of an existing report; access follows the site's report permission.
export default async function DailyReportPrintPage({ params }: { params: Promise<{ projectId: string; reportId: string }> }) {
  const { projectId, reportId } = await params;
  const project = await getMasterProject(projectId, { siteSegment: "reports" });
  return (
    <DailyReportPrintView
      projectId={project.project_id}
      reportId={decodeURIComponent(reportId)}
      project={{
        name: String(project.name || project.project_id),
        client: String(project.client || ""),
        address: [project.address, project.district, project.province].filter(Boolean).map(String).join(" "),
        start_date: String(project.start_date || ""),
        end_date: String(project.end_date || ""),
      }}
    />
  );
}
