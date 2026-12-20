"use client";

import { AlertTriangle, Building2, Calendar, ChevronRight, Filter, MapPin, Pencil, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useMemo, useState } from "react";
import useSWR from "swr";
import ConfirmDialog from "@/components/ConfirmDialog";
import PaginationControls from "@/components/PaginationControls";
import ProjectsSkeleton, { ProjectHealthSkeleton } from "@/components/ProjectsSkeleton";
import ProjectHealthLoader from "@/components/ProjectHealthLoader";
import { fetcher } from "@/lib/fetcher";
import { getProjectCoverSources } from "@/lib/projectCover";
import { parseProjectIds } from "@/lib/projectIds";
import { getAppRole } from "@/lib/roles";
import { isForemanRole } from "@/lib/siteAccess";
import { usePagination } from "@/lib/usePagination";
import DataState from "@/components/ui/DataState";
import StatusPill, { type StatusTone } from "@/components/ui/StatusPill";
import { notify } from "@/lib/uiDialogs";

type Project = {
  project_id: string;
  name: string;
  client?: string;
  address?: string;
  province?: string;
  se_name?: string;
  start_date?: string;
  end_date?: string;
  status?: string;
  percent_done?: string;
  cover_file_id?: string;
  cover_url?: string;
  site_sheet_id?: string;
  drive_folder_id?: string;
  deposit_status?: string;
  architect_name?: string;
  tasks_count?: string;
  completed_tasks?: string;
  overdue_tasks?: string;
  delay_days?: string;
  progress_source?: string;
  daily_reports_count?: string;
  last_daily_report_date?: string;
  daily_report_missing_days?: string;
  daily_report_alert?: string;
  lifecycle_alerts_count?: string;
  lifecycle_alerts_json?: string;
};

type ProjectLifecycleAlert = {
  key: string;
  title: string;
  due_date: string;
  days_remaining: number;
  kind: "overdue" | "due_soon";
  link: string;
};

export type ProjectsResponse = {
  success: boolean;
  data: Project[];
  error?: string;
};

type TeamMember = {
  member_id: string;
  name: string;
  role?: string;
  email?: string;
  project_ids?: string;
  active?: string;
};

type TeamResponse = {
  success: boolean;
  data: TeamMember[];
};

const validStatuses = new Set(["Planning", "In Progress", "On Hold", "Completed", "Cancelled"]);
const ALL_ENGINEERS = "__all__";
const UNASSIGNED_ENGINEER = "__unassigned__";
const FILTER_SITE_ENGINEER = "site_engineer";
const FILTER_ARCHITECT = "architect";
const FILTER_TEAM_ACCESS = "team_access";
type ResponsibilityFilter = typeof FILTER_SITE_ENGINEER | typeof FILTER_ARCHITECT | typeof FILTER_TEAM_ACCESS;
const statusStyles = {
  Planning: {
    badge: "border-sky-100 bg-sky-50 text-sky-700",
    progress: "bg-sky-500",
    visual: "from-sky-50 via-white to-orange-50",
    icon: "bg-white/90 text-sky-500 ring-sky-100",
    orb: "bg-sky-200/40",
    label: "bg-sky-500 text-white",
  },
  "In Progress": {
    badge: "border-orange-100 bg-orange-50 text-orange-700",
    progress: "bg-orange-500",
    visual: "from-orange-50 via-white to-amber-50",
    icon: "bg-white/90 text-orange-500 ring-orange-100",
    orb: "bg-orange-200/45",
    label: "bg-orange-500 text-white",
  },
  "On Hold": {
    badge: "border-amber-100 bg-amber-50 text-amber-700",
    progress: "bg-amber-500",
    visual: "from-amber-50 via-white to-slate-50",
    icon: "bg-white/90 text-amber-500 ring-amber-100",
    orb: "bg-amber-200/45",
    label: "bg-amber-500 text-white",
  },
  Completed: {
    badge: "border-emerald-100 bg-emerald-50 text-emerald-700",
    progress: "bg-emerald-500",
    visual: "from-emerald-50 via-white to-teal-50",
    icon: "bg-white/90 text-emerald-500 ring-emerald-100",
    orb: "bg-emerald-200/45",
    label: "bg-emerald-500 text-white",
  },
  Cancelled: {
    badge: "border-rose-100 bg-rose-50 text-rose-700",
    progress: "bg-rose-500",
    visual: "from-rose-50 via-white to-slate-50",
    icon: "bg-white/90 text-rose-500 ring-rose-100",
    orb: "bg-rose-200/40",
    label: "bg-rose-500 text-white",
  },
};

function getStatusStyle(status: string) {
  return statusStyles[status as keyof typeof statusStyles] || statusStyles.Planning;
}

function getStatus(status?: string) {
  if (!status || !validStatuses.has(status)) return "Planning";
  return status;
}

function toIsoDate(date?: string | number) {
  const value = String(date ?? "").trim();
  if (!value) return "";

  const isoMatch = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }

  const numericValue = Number(value);
  if (Number.isFinite(numericValue) && numericValue > 0 && numericValue < 100000) {
    const sheetEpoch = Date.UTC(1899, 11, 30);
    const parsed = new Date(sheetEpoch + Math.floor(numericValue) * 86400000);
    return parsed.toISOString().slice(0, 10);
  }

  const slashMatch = value.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
  if (slashMatch) {
    const [, first, second, yearValue] = slashMatch;
    let year = Number(yearValue);
    if (year < 100) year += 2000;
    if (year > 2400) year -= 543;

    const firstNumber = Number(first);
    const secondNumber = Number(second);
    const isMonthFirst = firstNumber <= 12 && secondNumber > 12;
    const day = isMonthFirst ? secondNumber : firstNumber;
    const month = isMonthFirst ? firstNumber : secondNumber;

    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
}

function getProgress(percentDone?: string) {
  return `${getProgressValue(percentDone)}%`;
}

function getProgressValue(percentDone?: string) {
  const value = Number(percentDone || 0);
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

function getCount(value?: string) {
  const numeric = Number(value || 0);
  if (!Number.isFinite(numeric)) return 0;
  return Math.max(0, Math.floor(numeric));
}

function getDailyReportWarning(project: Project) {
  if (project.daily_report_alert !== "TRUE") return "";

  const missingDays = getCount(project.daily_report_missing_days);
  const latestDate = toIsoDate(project.last_daily_report_date);
  if (latestDate) {
    return `ไม่ได้รายงานประจำวันมา ${missingDays} วัน (ล่าสุด ${latestDate})`;
  }

  return `ยังไม่มีรายงานประจำวันมา ${missingDays} วัน`;
}

function normalizeEngineerName(value?: string) {
  return String(value || "").trim();
}

function getResponsibleName(project: Project, filter: ResponsibilityFilter) {
  if (filter === FILTER_TEAM_ACCESS) return "";
  return filter === FILTER_ARCHITECT ? normalizeEngineerName(project.architect_name) : normalizeEngineerName(project.se_name);
}

function parseLifecycleAlerts(project: Project) {
  try {
    const parsed = JSON.parse(project.lifecycle_alerts_json || "[]");
    return Array.isArray(parsed) ? parsed.filter(Boolean) as ProjectLifecycleAlert[] : [];
  } catch {
    return [];
  }
}

function getLifecycleAlertDetail(alert: ProjectLifecycleAlert) {
  const dueDate = toIsoDate(alert.due_date) || alert.due_date;
  if (alert.kind === "overdue") {
    return `${alert.title} หมดอายุแล้ว ${Math.abs(alert.days_remaining)} วัน (${dueDate})`;
  }
  if (alert.days_remaining === 0) {
    return `${alert.title} ครบกำหนดวันนี้ (${dueDate})`;
  }
  return `${alert.title} จะถึงกำหนดใน ${alert.days_remaining} วัน (${dueDate})`;
}

function getUnassignedLabel(filter: ResponsibilityFilter) {
  if (filter === FILTER_TEAM_ACCESS) return "ยังไม่มีสิทธิ์ไซต์";
  return filter === FILTER_ARCHITECT ? "ยังไม่ระบุ Architect" : "ยังไม่ระบุ Site Engineer";
}

function getAllLabel(filter: ResponsibilityFilter) {
  if (filter === FILTER_TEAM_ACCESS) return "ทุกสิทธิ์พนักงาน";
  return filter === FILTER_ARCHITECT ? "ทุก Architect" : "ทุก Site Engineer";
}

function getFilterTitle(filter: ResponsibilityFilter) {
  if (filter === FILTER_TEAM_ACCESS) return "กรองไซต์งานตามสิทธิ์พนักงาน";
  return filter === FILTER_ARCHITECT ? "กรองไซต์งานตาม Architect" : "กรองไซต์งานตาม Site Engineer";
}

const STATUS_TONES: Record<string, StatusTone> = {
  Planning: "gray",
  "In Progress": "info",
  "On Hold": "warn",
  Completed: "ok",
  Cancelled: "danger",
};

function formatShortThaiDate(isoDate: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return "";
  const date = new Date(`${isoDate}T00:00:00+07:00`);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("th-TH", { day: "2-digit", month: "short", year: "2-digit", timeZone: "Asia/Bangkok" }).format(date);
}

function bangkokTodayIso() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());
}

/** Schedule problems readable from the site record alone (no health request needed). */
function getScheduleAlerts(project: Project, status: string) {
  const start = toIsoDate(project.start_date);
  const end = toIsoDate(project.end_date);
  const alerts: { key: string; label: string; tone: StatusTone }[] = [];
  if (start && end && end < start) {
    alerts.push({ key: "dates", label: "วันสิ้นสุดก่อนวันเริ่ม", tone: "warn" });
  } else if (end && status !== "Completed" && status !== "Cancelled") {
    const overdueDays = Math.round((Date.parse(bangkokTodayIso()) - Date.parse(end)) / 86400000);
    if (overdueDays > 0) alerts.push({ key: "overdue", label: `เลยกำหนด ${overdueDays} วัน`, tone: "danger" });
  }
  return alerts;
}

function matchesQuery(project: Project, query: string) {
  if (!query) return true;
  return [project.name, project.project_id, project.address, project.province, project.client, project.se_name]
    .some((value) => String(value || "").toLowerCase().includes(query));
}

function ProjectThumb({ sources, name, loading }: { sources: string[]; name: string; loading: "eager" | "lazy" }) {
  const [index, setIndex] = useState(0);
  const src = sources[index] || "";
  if (!src) {
    return (
      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-400 sm:h-16 sm:w-16">
        <Building2 size={26} />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Project covers may come from Drive proxy or legacy external URLs.
    <img
      src={src}
      alt={name}
      loading={loading}
      onError={() => setIndex((current) => (sources[current] === src ? current + 1 : current))}
      className="h-14 w-14 shrink-0 rounded-xl object-cover sm:h-16 sm:w-16"
    />
  );
}

function getCoverSrc(project: Project) {
  return getProjectCoverSources(project)[0] || "";
}

export default function ProjectsWorkspace({ initialData, snapshot }: { initialData?: ProjectsResponse; snapshot?: string } = {}) {
  const { data: session } = useSession();
  const { data, error, isLoading, mutate } = useSWR<ProjectsResponse>(snapshot ? `/api/projects?mode=basic&snapshot=${snapshot}` : "/api/projects?mode=basic", fetcher, {
    fallbackData: initialData,
    revalidateOnMount: !initialData,
    // Recheck the server cache when returning after editing a project.
    dedupingInterval: 0,
  });
  const isAdmin = getAppRole(session?.user?.role) === "Admin";
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDeleteProject, setPendingDeleteProject] = useState<Project | null>(null);
  const [responsibilityFilter, setResponsibilityFilter] = useState<ResponsibilityFilter>(FILTER_SITE_ENGINEER);
  const [engineerFilter, setEngineerFilter] = useState(ALL_ENGINEERS);
  const [query, setQuery] = useState("");
  const [followUpFirst, setFollowUpFirst] = useState(false);
  const normalizedQuery = query.trim().toLowerCase();
  const { data: teamData, isLoading: teamLoading } = useSWR<TeamResponse>(
    isAdmin && responsibilityFilter === FILTER_TEAM_ACCESS ? "/api/team" : null,
    fetcher
  );
  const projects = useMemo(() => data?.data || [], [data?.data]);
  const team = useMemo(() => teamData?.data || [], [teamData?.data]);
  const isForeman = isForemanRole(session?.user?.role);
  const engineerOptions = useMemo(() => {
    if (responsibilityFilter === FILTER_TEAM_ACCESS) {
      const visibleProjectIds = new Set(projects.map((project) => project.project_id).filter(Boolean));
      return team
        .filter((member) => member.active !== "FALSE")
        .map((member) => {
          const count = parseProjectIds(member.project_ids).filter((projectId) => visibleProjectIds.has(projectId)).length;
          return {
            value: member.member_id,
            count,
            label: `${member.name || member.email || member.member_id}${member.role ? ` (${member.role})` : ""}`,
          };
        })
        .sort((a, b) => {
          if (b.count !== a.count) return b.count - a.count;
          return a.label.localeCompare(b.label, "th");
        });
    }

    const counts = new Map<string, number>();
    projects.forEach((project) => {
      const engineer = getResponsibleName(project, responsibilityFilter) || UNASSIGNED_ENGINEER;
      counts.set(engineer, (counts.get(engineer) || 0) + 1);
    });

    return Array.from(counts.entries())
      .map(([value, count]) => ({
        value,
        count,
        label: value === UNASSIGNED_ENGINEER ? getUnassignedLabel(responsibilityFilter) : value,
      }))
      .sort((a, b) => {
        if (a.value === UNASSIGNED_ENGINEER) return 1;
        if (b.value === UNASSIGNED_ENGINEER) return -1;
        return a.label.localeCompare(b.label, "th");
      });
  }, [projects, responsibilityFilter, team]);
  const filteredProjects = useMemo(() => {
    const searched = projects.filter((project) => matchesQuery(project, normalizedQuery));
    if (followUpFirst) searched.sort((a, b) => {
      const urgency = (project: Project) => getScheduleAlerts(project, getStatus(project.status)).length;
      return urgency(b) - urgency(a);
    });
    if (engineerFilter === ALL_ENGINEERS) return searched;
    if (responsibilityFilter === FILTER_TEAM_ACCESS) {
      const selectedMember = team.find((member) => member.member_id === engineerFilter);
      const projectIds = new Set(parseProjectIds(selectedMember?.project_ids));
      return searched.filter((project) => projectIds.has(project.project_id));
    }

    return searched.filter((project) => {
      const engineer = getResponsibleName(project, responsibilityFilter) || UNASSIGNED_ENGINEER;
      return engineer === engineerFilter;
    });
  }, [engineerFilter, normalizedQuery, projects, responsibilityFilter, team, followUpFirst]);
  const pagination = usePagination(filteredProjects, 10, JSON.stringify([responsibilityFilter, engineerFilter, normalizedQuery, followUpFirst]));
  const loadError = error || data?.error;
  const activeEngineerLabel = engineerFilter === ALL_ENGINEERS
    ? getAllLabel(responsibilityFilter)
    : engineerOptions.find((option) => option.value === engineerFilter)?.label || getAllLabel(responsibilityFilter);

  const handleDelete = async (project: Project) => {
    setDeletingId(project.project_id);
    try {
      const response = await fetch("/api/projects", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project_id: project.project_id }),
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "ไม่สามารถลบไซต์งานได้");

      await mutate();
      setPendingDeleteProject(null);
    } catch (deleteError) {
      notify(deleteError instanceof Error ? deleteError.message : "ไม่สามารถลบไซต์งานได้");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold text-slate-900">ไซต์งาน</h2>
          <p className="hidden text-slate-500 sm:block">เลือกไซต์เพื่อดูภาพรวม แผนงาน รายงานประจำวัน และไฟล์ของโครงการ</p>
        </div>
        {!isForeman && (
          <Link
            href="/dashboard/projects/new"
            aria-label="สร้างไซต์งาน"
            // Phones use the + in the bottom navigation, so this header button only shows from md up.
            className="hidden h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-orange-600 px-4 font-medium text-white transition hover:bg-orange-700 md:flex"
          >
            <Plus size={20} />
            สร้างไซต์งาน
          </Link>
        )}
      </div>

      {loadError && (
        <DataState state="error" description="ไม่สามารถโหลดไซต์งานได้ ข้อมูลที่บันทึกไว้ยังอยู่" action={{ label: "ลองใหม่", onClick: () => { void mutate().catch(() => undefined); } }} />
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm focus-within:border-orange-300 focus-within:ring-2 focus-within:ring-orange-100">
            <Search size={17} className="shrink-0 text-slate-400" />
            <span className="sr-only">ค้นหาไซต์งาน</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ค้นหาชื่อไซต์ รหัส ที่อยู่ หรือ SE"
              className="h-full min-w-0 flex-1 bg-transparent text-slate-800 outline-none placeholder:text-slate-400"
            />
          </label>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <select
              value={responsibilityFilter}
              onChange={(event) => {
                setResponsibilityFilter(event.target.value as ResponsibilityFilter);
                setEngineerFilter(ALL_ENGINEERS);
              }}
              className="h-10 w-full min-w-0 rounded-xl sm:w-auto sm:min-w-[170px] border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
              aria-label="เลือกประเภทผู้รับผิดชอบ"
            >
              <option value={FILTER_SITE_ENGINEER}>Site Engineer</option>
              <option value={FILTER_ARCHITECT}>Architect</option>
              {isAdmin && <option value={FILTER_TEAM_ACCESS}>สิทธิ์พนักงาน</option>}
            </select>
            <select
              value={engineerFilter}
              disabled={responsibilityFilter === FILTER_TEAM_ACCESS && teamLoading}
              aria-busy={responsibilityFilter === FILTER_TEAM_ACCESS && teamLoading}
              onChange={(event) => setEngineerFilter(event.target.value)}
              className="h-10 w-full min-w-0 rounded-xl sm:w-auto sm:min-w-[220px] border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
              aria-label={getFilterTitle(responsibilityFilter)}
            >
              <option value={ALL_ENGINEERS}>{getAllLabel(responsibilityFilter)} ({projects.length})</option>
              {engineerOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label} ({option.count})
                </option>
              ))}
            </select>
            {engineerFilter !== ALL_ENGINEERS && (
              <button
                type="button"
                onClick={() => setEngineerFilter(ALL_ENGINEERS)}
                className="col-span-2 h-10 rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-600 sm:col-span-1 transition hover:bg-slate-50 hover:text-orange-600"
              >
                ล้างฟิลเตอร์
              </button>
            )}
          </div>
        </div>
        <div className="mt-2 flex items-center gap-2 px-1 text-xs text-slate-500">
          <Filter size={14} className="shrink-0" />
          <span className="truncate">{getFilterTitle(responsibilityFilter)} · แสดง {filteredProjects.length} จาก {projects.length} ไซต์ · {activeEngineerLabel}</span>
        </div>
      </div>

      <button type="button" aria-pressed={followUpFirst} onClick={() => setFollowUpFirst(value => !value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">{followUpFirst ? "✓ " : ""}ต้องติดตามก่อน (กำหนดการไซต์)</button>
      <PaginationControls
        page={pagination.page}
        pageSize={pagination.pageSize}
        total={pagination.total}
        onPageChange={pagination.setPage}
        label="แบ่งหน้าไซต์งาน"
      />

      <div className="grid grid-cols-1 gap-2.5">
        {pagination.items.map((basicProject, index) => (
          <ProjectHealthLoader key={basicProject.project_id} projectId={basicProject.project_id}>
          {({ data: projectHealth, failed: healthError, retry }) => {
          const project = projectHealth ? { ...basicProject, ...projectHealth } : basicProject;
          const status = getStatus(project.status);
          const statusStyle = getStatusStyle(status);
          const location = project.address || project.province || project.client || "ยังไม่ระบุที่ตั้ง";
          const coverSrc = getCoverSrc(project);
          const progress = getProgressValue(project.percent_done);
          const tasksCount = getCount(project.tasks_count);
          const completedTasks = getCount(project.completed_tasks);
          const overdueTasks = getCount(project.overdue_tasks);
          const delayDays = getCount(project.delay_days);
          const dailyReportWarning = getDailyReportWarning(project);
          const lifecycleAlerts = parseLifecycleAlerts(project);
          const lifecycleAlertCount = getCount(project.lifecycle_alerts_count);
          const scheduleAlerts = getScheduleAlerts(project, status);
          const startIso = toIsoDate(project.start_date);
          const endIso = toIsoDate(project.end_date);
          const dateRange = startIso || endIso
            ? `${formatShortThaiDate(startIso) || "ยังไม่กำหนด"} – ${formatShortThaiDate(endIso) || "ยังไม่กำหนด"}`
            : "ยังไม่กำหนดวันเริ่ม–สิ้นสุด";

          return (
            <div
              key={project.project_id}
              className="group relative rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:border-orange-200 hover:shadow-md"
            >
              <Link
                href={`/dashboard/sites/${project.project_id}`}
                className="flex flex-col gap-3 p-3 sm:p-4 lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_190px_minmax(0,1.1fr)_20px] lg:items-center lg:gap-5"
              >
                <div className={`flex min-w-0 items-center gap-3 ${isForeman ? "" : "pr-20 lg:pr-0"}`}>
                  <ProjectThumb
                    key={JSON.stringify(getProjectCoverSources(project))}
                    sources={[coverSrc, ...getProjectCoverSources(project).slice(1)].filter(Boolean)}
                    name={project.name || project.project_id}
                    loading={index < 4 ? "eager" : "lazy"}
                  />
                  <div className="min-w-0">
                    <h3 className="line-clamp-2 text-base font-bold leading-snug text-slate-950 group-hover:text-orange-700">{project.name || project.project_id}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-slate-500">{project.project_id}</span>
                      <StatusPill tone={STATUS_TONES[status] || "gray"}>{status}</StatusPill>
                    </div>
                  </div>
                </div>

                <div className="min-w-0 space-y-1 text-sm text-slate-600">
                  <p className="truncate">SE: <span className="font-medium text-slate-800">{project.se_name || "-"}</span></p>
                  <p className="flex items-center gap-1.5">
                    <Calendar size={14} className="shrink-0 text-slate-400" />
                    <span className="truncate">{dateRange}</span>
                  </p>
                  <p className="hidden items-center gap-1.5 text-xs text-slate-500 sm:flex">
                    <MapPin size={13} className="shrink-0" />
                    <span className="truncate">{location}</span>
                  </p>
                </div>

                <div className="min-w-0">
                  {!projectHealth ? (
                    healthError
                      ? <p className="text-sm text-slate-500">ยังไม่สามารถแสดงความคืบหน้าได้</p>
                      : <ProjectHealthSkeleton />
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="font-bold text-slate-950">{getProgress(project.percent_done)}</span>
                        <span className="text-xs text-slate-500">{tasksCount > 0 ? `${completedTasks}/${tasksCount} งาน` : "ยังไม่มีแผนงาน"}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div className={`h-full rounded-full transition-all duration-500 ${statusStyle.progress}`} style={{ width: `${progress}%` }} />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex min-w-0 flex-wrap gap-1.5">
                  {scheduleAlerts.map((alert) => (
                    <StatusPill key={alert.key} tone={alert.tone} icon={<AlertTriangle size={13} className="shrink-0" />}>{alert.label}</StatusPill>
                  ))}
                  {overdueTasks > 0 && (
                    <StatusPill tone="danger" icon={<AlertTriangle size={13} className="shrink-0" />}>งานล่าช้า {overdueTasks} งาน / {delayDays} วัน</StatusPill>
                  )}
                  {dailyReportWarning && (
                    <StatusPill tone="warn" icon={<AlertTriangle size={13} className="shrink-0" />}>{dailyReportWarning}</StatusPill>
                  )}
                  {lifecycleAlerts.length > 0 && (
                    <span title={lifecycleAlerts.map(getLifecycleAlertDetail).join("\n")} className="max-w-full">
                      <StatusPill tone={lifecycleAlerts.some((alert) => alert.kind === "overdue") ? "danger" : "warn"} icon={<AlertTriangle size={13} className="shrink-0" />}>
                        {getLifecycleAlertDetail(lifecycleAlerts[0])}{(lifecycleAlertCount || lifecycleAlerts.length) > 1 ? ` +${(lifecycleAlertCount || lifecycleAlerts.length) - 1}` : ""}
                      </StatusPill>
                    </span>
                  )}
                </div>

                <ChevronRight size={18} className="hidden text-slate-300 group-hover:text-orange-500 lg:block" />
              </Link>

              {healthError && (
                <div role="alert" className="flex flex-wrap items-center gap-3 rounded-b-2xl border-t border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  <span>ไม่สามารถโหลดความคืบหน้าของไซต์นี้ได้</span>
                  <button type="button" onClick={retry} className="font-bold underline">ลองโหลดความคืบหน้าอีกครั้ง</button>
                </div>
              )}

              {!isForeman && (
              <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5 lg:static lg:hidden">
                <Link
                  href={`/dashboard/projects/${project.project_id}/edit`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white text-slate-600 ring-1 ring-slate-200 transition hover:text-orange-600 hover:ring-orange-200"
                  aria-label={`แก้ไข ${project.name || project.project_id}`}
                  title="แก้ไขไซต์งาน"
                >
                  <Pencil size={16} />
                </Link>
                <button
                  type="button"
                  onClick={() => setPendingDeleteProject(project)}
                  disabled={deletingId === project.project_id}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white text-red-600 ring-1 ring-red-200 transition hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                  aria-label={`ลบ ${project.name || project.project_id}`}
                  title="ลบไซต์งาน"
                >
                  <Trash2 size={16} />
                </button>
              </div>
              )}
            </div>
          );
          }}
          </ProjectHealthLoader>
        ))}

        {isLoading && projects.length === 0 && <ProjectsSkeleton />}

        {projects.length === 0 && !isLoading && !loadError && (
          <DataState state="empty" title="ยังไม่มีไซต์งาน" description="เมื่อมีไซต์งานที่คุณเข้าถึงได้ รายการจะแสดงที่นี่" action={isForeman ? undefined : { label: "สร้างไซต์งาน", href: "/dashboard/projects/new" }} />
        )}

        {projects.length > 0 && filteredProjects.length === 0 && !isLoading && !loadError && (
          <DataState state="empty" title="ไม่พบไซต์งานตามตัวกรอง" action={{ label: "ล้างตัวกรอง", onClick: () => { setQuery(""); setEngineerFilter(ALL_ENGINEERS); } }} />
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDeleteProject)}
        title="ลบไซต์งาน?"
        message={`ต้องการลบ "${pendingDeleteProject?.name || pendingDeleteProject?.project_id || "-"}" ออกจากรายการใช่ไหม`}
        confirmLabel="ลบ"
        cancelLabel="ยกเลิก"
        loading={Boolean(pendingDeleteProject && deletingId === pendingDeleteProject.project_id)}
        onConfirm={() => {
          if (pendingDeleteProject) void handleDelete(pendingDeleteProject);
        }}
        onCancel={() => setPendingDeleteProject(null)}
      />
    </div>
  );
}
