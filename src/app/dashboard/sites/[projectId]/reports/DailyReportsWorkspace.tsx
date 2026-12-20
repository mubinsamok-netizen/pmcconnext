"use client";

import DataSkeleton from "@/components/DataSkeleton";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { BarChart3, CalendarDays, CheckCircle2, CloudSun, ExternalLink, FileText, Image as ImageIcon, Loader2, Plus, Printer, Send, Sparkles, Trash2, Users, X } from "lucide-react";
import useSWR from "swr";
import type { MasterProject } from "@/lib/masterProjects";
import DataState from "@/components/ui/DataState";
import ReportListMobile from "./ReportListMobile";
import DailyReportsSkeleton from "./DailyReportsSkeleton";
import { useSlowFlag } from "@/lib/useSlowFlag";
import ModalFrame from "@/components/ui/ModalFrame";

const WeeklyReportsPanel = dynamic(() => import("./WeeklyReportsPanel").then((module) => module.WeeklyReportsPanel), { loading: () => <DailyReportsSkeleton panel /> });
const MonthlyReportsPanel = dynamic(() => import("./MonthlyReportsPanel").then((module) => module.MonthlyReportsPanel), { loading: () => <DailyReportsSkeleton panel /> });

async function fetchReports(url: string): Promise<{ success?: boolean; data: ReportRecord[] }> {
  const response = await fetch(url, { headers: { "X-PMC-No-Global-Loading": "1" } });
  const result = await response.json();
  if (!response.ok || result.error) throw new Error(result.error || "โหลดข้อมูลรายงานไม่สำเร็จ");
  const cutoff = Date.now() - 90_000;
  return {
    ...result,
    data: (result.data || []).map((report: ReportRecord) => ({
      ...report,
      pdf_pending: !report.pdf_url && Date.parse(String(report.prepared_at || "")) > cutoff ? "TRUE" : "",
    })),
  };
}

type ReportRecord = Record<string, string | number | undefined>;
function ReportPdfStatus({ report, refresh }: { report: ReportRecord; refresh: () => void }) {
  return report.pdf_pending === "TRUE"
    ? <span role="status" className="text-xs font-semibold text-slate-600">กำลังเตรียม PDF</span>
    : <button type="button" data-no-global-loading="true" onClick={refresh} className="text-xs font-semibold text-slate-600 underline">PDF ยังไม่พร้อม · ตรวจอีกครั้ง</button>;
}

type Row = Record<string, string>;
type RowConfig = { key: string; label: string; type?: string; placeholder?: string };
type NarrativeField = "work_done" | "issues" | "solutions";
type AiMode = "formal" | "concise" | "detailed" | "spelling";
type AiReview = {
  field: NarrativeField;
  original: string;
  suggestion: string;
  mode: AiMode;
};

const narrativeLabels: Record<NarrativeField, string> = {
  work_done: "รายการงานที่ปฏิบัติ",
  issues: "ปัญหา/อุปสรรค",
  solutions: "แนวทางการแก้ไข",
};

const aiModeOptions: Array<{ value: AiMode; label: string }> = [
  { value: "formal", label: "ปรับให้เป็นทางการ" },
  { value: "concise", label: "สรุปให้กระชับ" },
  { value: "detailed", label: "ขยายให้ละเอียดขึ้น" },
  { value: "spelling", label: "แก้คำผิด" },
];

const weatherOptions = ["แจ่มใส", "มีเมฆบางส่วน", "มีเมฆมาก", "ฝนตกปรอย ๆ", "ฝนตกหนัก", "หยุดงานเนื่องจากสภาพอากาศ"];

const personnelColumns: RowConfig[] = [
  { key: "role", label: "ประเภท/ตำแหน่ง", placeholder: "เช่น วิศวกร, ช่าง, คนงาน" },
  { key: "qty", label: "จำนวน", type: "number" },
  { key: "note", label: "หมายเหตุ" },
];

const machineryColumns: RowConfig[] = [
  { key: "name", label: "เครื่องมือ/เครื่องจักร", placeholder: "เช่น รถเครน, เครื่องตัด" },
  { key: "qty", label: "จำนวน", type: "number" },
  { key: "hours", label: "ชั่วโมงใช้งาน", type: "number" },
  { key: "note", label: "หมายเหตุ" },
];

const materialColumns: RowConfig[] = [
  { key: "name", label: "รายการวัสดุ", placeholder: "เช่น เหล็ก, ปูน, ทราย" },
  { key: "qty", label: "จำนวน", type: "number" },
  { key: "unit", label: "หน่วย" },
  { key: "note", label: "หมายเหตุ" },
];

function todayValue() {
  // Site dates are Bangkok dates; toISOString() would give yesterday before 07:00.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());
}

/** Printable report form (A4 layout) for one saved report. */
function reportFormUrl(projectId: string, report: Record<string, unknown>) {
  return `/print/daily-report/${encodeURIComponent(projectId)}/${encodeURIComponent(String(report.report_id || report.document_no || ""))}`;
}

function formatDate(value?: string | number) {
  if (!value) return "-";
  const date = new Date(`${value}T00:00:00+07:00`);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("th-TH", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Bangkok",
  }).format(date);
}

function createEmptyRow(columns: RowConfig[]) {
  return Object.fromEntries(columns.map((column) => [column.key, ""]));
}

function projectLocation(project: MasterProject) {
  return [project.address, project.district, project.province].filter(Boolean).join(" ");
}

function sumRows(rows: Row[], key: string) {
  return rows.reduce((sum, row) => {
    const value = Number(row[key] || 0);
    return sum + (Number.isFinite(value) ? value : 0);
  }, 0);
}

function formatNumberInputValue(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "";
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

function getColumnWidthClass(column: RowConfig) {
  if (column.type === "number") return "w-32";
  if (column.key === "unit") return "w-32";
  if (column.key === "note") return "w-[28%]";
  return "w-[40%]";
}

function lineStatusText(status?: string | number) {
  if (status === "sent") return "ส่ง LINE แล้ว";
  if (status === "failed") return "ส่ง LINE ไม่สำเร็จ";
  if (status === "disabled") return "ปิดการส่ง LINE";
  if (status === "pending") return "รอส่ง LINE";
  return "ยังไม่มีสถานะ";
}

function driveFolderUrl(folderId?: string | number) {
  const id = String(folderId || "").trim();
  return id ? `https://drive.google.com/drive/folders/${encodeURIComponent(id)}` : "";
}

function reportPhotosUrl(report?: ReportRecord) {
  return driveFolderUrl(report?.photos_month_folder_id || report?.photos_folder_id);
}

type ReportsTab = "dashboard" | "form" | "weekly" | "monthly";


export function DailyReportsWorkspace({
  project,
  allowAdvancedReports = true,
  initialTab = "dashboard",
}: {
  project: MasterProject;
  allowAdvancedReports?: boolean;
  initialTab?: ReportsTab;
}) {
  const [activeTab, setActiveTab] = useState<ReportsTab>(initialTab === "weekly" || initialTab === "monthly" ? (allowAdvancedReports ? initialTab : "dashboard") : initialTab);
  const [personnel, setPersonnel] = useState<Row[]>([createEmptyRow(personnelColumns)]);
  const [machinery, setMachinery] = useState<Row[]>([createEmptyRow(machineryColumns)]);
  const [materials, setMaterials] = useState<Row[]>([createEmptyRow(materialColumns)]);
  const [reportDate, setReportDate] = useState(todayValue());
  const [aiMode, setAiMode] = useState<AiMode>("formal");
  const [aiLoadingField, setAiLoadingField] = useState<NarrativeField | null>(null);
  const [aiError, setAiError] = useState("");
  const [aiReview, setAiReview] = useState<AiReview | null>(null);
  const [loading, setLoading] = useState(false);
  const [driveLoading, setDriveLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [lineWarning, setLineWarning] = useState("");

  const reportKey = `/api/reports?project_id=${encodeURIComponent(project.project_id)}&view=dashboard`;
  const { data, error: loadError, isLoading, mutate } = useSWR(reportKey, fetchReports);
  const reports = useMemo(() => (data?.data || []) as ReportRecord[], [data?.data]);
  const pdfPending = reports.some(report => report.pdf_pending === "TRUE");
  useEffect(() => {
    if (!pdfPending) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function refreshPdfStatus() {
      await mutate().catch(() => undefined);
      if (!stopped) timer = setTimeout(refreshPdfStatus, 2500);
    }
    timer = setTimeout(refreshPdfStatus, 2500);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [mutate, pdfPending]);

  const latestReport = reports[0];
  const sentCount = reports.filter((report) => report.line_status === "sent").length;
  const failedCount = reports.filter((report) => report.line_status === "failed").length;
  const photoCount = reports.filter((report) => report.photos_month_folder_id || report.photos_folder_id).length;
  const totalWorkers = latestReport?.workers || sumRows(personnel, "qty");
  const latestPhotosUrl = reportPhotosUrl(latestReport);
  const todayReport = reports.find((report) => String(report.date || "") === todayValue());
  const slowLoading = useSlowFlag(activeTab === "dashboard" && isLoading);

  const startAiRewrite = async (field: NarrativeField) => {
    const textarea = document.querySelector<HTMLTextAreaElement>(`textarea[name="${field}"]`);
    const text = textarea?.value.trim() || "";
    setAiError("");
    if (!text) {
      setAiError(`กรุณากรอก${narrativeLabels[field]}ก่อนใช้ AI`);
      return;
    }

    setAiLoadingField(field);
    try {
      const response = await fetch("/api/ai/rewrite-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ field, mode: aiMode, text }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(typeof result?.error === "string" ? result.error : "AI ปรับข้อความไม่สำเร็จ");
      }

      const suggestion = String(result?.data?.suggestion || "").trim();
      if (!suggestion) throw new Error("AI ไม่ได้ส่งข้อความกลับมา");
      setAiReview({ field, original: text, suggestion, mode: aiMode });
    } catch (rewriteError) {
      setAiError(rewriteError instanceof Error ? rewriteError.message : "AI ปรับข้อความไม่สำเร็จ");
    } finally {
      setAiLoadingField(null);
    }
  };

  const applyAiSuggestion = () => {
    if (!aiReview) return;
    const textarea = document.querySelector<HTMLTextAreaElement>(`textarea[name="${aiReview.field}"]`);
    if (textarea) {
      textarea.value = aiReview.suggestion;
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    }
    setAiReview(null);
    setAiError("");
  };

  const openPhotoDriveFolder = async () => {
    setDriveLoading(true);
    setError("");
    const driveWindow = window.open("about:blank", "_blank");

    try {
      const response = await fetch("/api/reports/photos/folder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: project.project_id,
          date: reportDate,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(typeof result?.error === "string" ? result.error : "เปิดโฟลเดอร์รูปภาพไม่สำเร็จ");
      }

      const folderUrl = String(result?.data?.folder_url || "");
      if (!folderUrl) throw new Error("ไม่พบลิงก์ Google Drive สำหรับรูปภาพ");

      if (driveWindow) {
        driveWindow.opener = null;
        driveWindow.location.href = folderUrl;
      } else {
        window.location.href = folderUrl;
      }
    } catch (openError) {
      driveWindow?.close();
      setError(openError instanceof Error ? openError.message : "เปิดโฟลเดอร์รูปภาพไม่สำเร็จ");
    } finally {
      setDriveLoading(false);
    }
  };

  const submitReport = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");
    setLineWarning("");

    const form = event.currentTarget;
    const formData = new FormData(form);

    formData.set("personnel_json", JSON.stringify(personnel));
    formData.set("machinery_json", JSON.stringify(machinery));
    formData.set("materials_json", JSON.stringify(materials));
    formData.set("workers", String(sumRows(personnel, "qty") || formData.get("workers") || ""));
    formData.set("uploaded_photos_json", "[]");
    formData.set("defer_pdf", "true");

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "X-PMC-No-Global-Loading": "1" },
        body: formData,
      });
      const responseText = await response.text();
      const result = responseText ? JSON.parse(responseText) : {};
      if (!response.ok) {
        const serverError = typeof result?.error === "string" ? result.error : "";
        throw new Error(serverError || `บันทึกรายงานไม่สำเร็จ (${response.status} ${response.statusText})`);
      }

      const documentNo = String(result.data?.document_no || "");
      const lineStatus = result.data?.line_status;
      const lineError = typeof result.data?.line_error === "string" ? result.data.line_error : "";

      if (lineStatus === "failed") {
        setSuccess(`บันทึกรายงาน ${documentNo} สำเร็จแล้ว`);
        setLineWarning(`แต่ส่ง LINE ไม่สำเร็จ: ${lineError || "กรุณาตรวจสอบการตั้งค่า LINE หรือส่งใหม่ภายหลัง"}`);
      } else if (lineStatus === "sent") {
        setSuccess(`บันทึกรายงาน ${documentNo} และส่ง LINE สำเร็จแล้ว`);
      } else if (lineStatus === "disabled") {
        setSuccess(`บันทึกรายงาน ${documentNo} สำเร็จแล้ว (ไม่ได้ส่ง LINE เพราะปิดการแจ้งเตือน)`);
      } else {
        setSuccess(`บันทึกรายงาน ${documentNo} สำเร็จแล้ว`);
      }
      setPersonnel([createEmptyRow(personnelColumns)]);
      setMachinery([createEmptyRow(machineryColumns)]);
      setMaterials([createEmptyRow(materialColumns)]);
      setReportDate(todayValue());
      form.reset();
      setActiveTab("dashboard");
      const saved = { ...result.data, pdf_pending: result.data?.pdf_url ? "" : "TRUE" };
      void mutate((current) => ({
        ...current,
        data: [saved, ...(current?.data || []).filter((report: ReportRecord) => report.report_id !== saved.report_id)]
          .sort((a, b) => String(b.date || "").localeCompare(String(a.date || ""))),
      }), { revalidate: false }).catch(() => undefined);
    } catch (submitError) {
      if (submitError instanceof SyntaxError) {
        setError("บันทึกรายงานไม่สำเร็จ: server ตอบกลับไม่ใช่ JSON อาจเกิดจาก function timeout หรือ deploy ยังไม่อัปเดต");
      } else {
        setError(submitError instanceof Error ? submitError.message : "บันทึกรายงานไม่สำเร็จ");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="pmc-tab-scroll min-w-0">
          <TabButton active={activeTab === "dashboard"} icon={BarChart3} label="Dashboard" onClick={() => setActiveTab("dashboard")} />
          <TabButton active={activeTab === "form"} icon={FileText} label="กรอก Daily Report" onClick={() => setActiveTab("form")} />
          {allowAdvancedReports && (
            <>
              <TabButton active={activeTab === "weekly"} icon={FileText} label="Weekly Report" onClick={() => setActiveTab("weekly")} />
              <TabButton active={activeTab === "monthly"} icon={FileText} label="Monthly Report" onClick={() => setActiveTab("monthly")} />
            </>
          )}
        </div>
        <div className="hidden px-3 text-sm text-slate-500 sm:block">
          LINE: {project.line_group_name || (project.line_group_id ? "เชื่อมต่อกลุ่มไซต์แล้ว" : "ใช้ค่าเริ่มต้นของระบบ")}
        </div>
      </div>

      {success && <Alert tone="success">{success}</Alert>}
      {lineWarning && <Alert tone="warning">{lineWarning}</Alert>}
      {(error || loadError) && <Alert tone="error">{error || loadError?.message || "โหลดข้อมูลรายงานไม่สำเร็จ"}</Alert>}

      {allowAdvancedReports && activeTab === "weekly" ? (
        <WeeklyReportsPanel project={project} />
      ) : allowAdvancedReports && activeTab === "monthly" ? (
        <MonthlyReportsPanel project={project} />
      ) : activeTab === "dashboard" && loadError && !data ? (
        <DataState state="error" description="ข้อมูลที่บันทึกไว้ยังอยู่ กดปุ่มด้านล่างเพื่อโหลดอีกครั้ง">
          <button type="button" onClick={() => void mutate().catch(() => undefined)} className="mt-1 inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50">ลองโหลดรายงานอีกครั้ง</button>
        </DataState>
      ) : activeTab === "dashboard" && isLoading ? (
        <div className="space-y-3">
          {slowLoading && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <span>ระบบตอบช้ากว่าปกติ ข้อมูลที่บันทึกไว้ไม่หาย กำลังโหลดต่อ…</span>
              <button type="button" onClick={() => void mutate().catch(() => undefined)} className="font-bold underline">โหลดใหม่</button>
            </div>
          )}
          <DailyReportsSkeleton />
        </div>
      ) : activeTab === "dashboard" ? (
        <div className="space-y-6">
          <div className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${todayReport ? "border-emerald-200 bg-emerald-50" : "border-orange-200 bg-orange-50"}`}>
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white ${todayReport ? "text-emerald-600" : "text-orange-600"}`}>
              {todayReport ? <CheckCircle2 size={22} /> : <CalendarDays size={22} />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-slate-950">{todayReport ? "ส่งรายงานวันนี้แล้ว" : "ยังไม่ได้ส่งรายงานวันนี้"}</p>
              <p className="text-sm text-slate-600">
                {todayReport
                  ? `${todayReport.document_no || todayReport.report_id || ""} · ${todayReport.line_status === "sent" ? "ส่ง LINE สำเร็จ" : "ยังไม่ได้ส่ง LINE"}`
                  : latestReport ? `ฉบับล่าสุด ${formatDate(latestReport.date)}` : "ยังไม่มีรายงานในไซต์นี้"}
              </p>
            </div>
            {!todayReport && (
              <button type="button" onClick={() => setActiveTab("form")} className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-700">
                <Plus size={17} />
                กรอกรายงานวันนี้
              </button>
            )}
          </div>
          <div className="pmc-stat-scroll grid grid-cols-1 gap-4 md:grid-cols-4">
            <Metric icon={FileText} label="รายงานทั้งหมด" value={`${reports.length}`} />
            <Metric icon={Send} label="ส่ง LINE สำเร็จ" value={`${sentCount}`} />
            <Metric icon={ImageIcon} label="ลิงก์รูปพร้อมใช้" value={`${photoCount}`} />
            <Metric icon={Users} label="คนงานล่าสุด" value={`${totalWorkers || 0}`} />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.1fr_1.9fr]">
            <section className="order-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:order-none">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-bold text-slate-900">รายงานล่าสุด</h3>
                <CloudSun size={20} className="text-orange-500" />
              </div>
              {latestReport ? (
                <div className="space-y-4">
                  <div>
                    <div className="text-sm text-slate-500">เลขที่เอกสาร</div>
                    <div className="text-xl font-bold text-slate-950">{latestReport.document_no || latestReport.report_id}</div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <Info label="วันที่" value={formatDate(latestReport.date)} />
                    <Info label="สภาพอากาศ" value={String(latestReport.weather || "-")} />
                    <Info label="LINE" value={lineStatusText(latestReport.line_status)} />
                    <Info label="ผู้จัดทำ" value={String(latestReport.prepared_by_name || "-")} />
                  </div>
                  {latestReport.line_status === "failed" && latestReport.line_error && (
                    <div className="rounded-xl border border-red-100 bg-red-50 p-3 text-xs font-medium text-red-700">
                      LINE error: {String(latestReport.line_error)}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {latestReport.pdf_url && (
                      <a href={String(latestReport.pdf_url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700">
                        <Printer size={16} />
                        เปิด/พิมพ์ PDF
                      </a>
                    )}
                    {!latestReport.pdf_url && <ReportPdfStatus report={latestReport} refresh={() => void mutate()} />}
                    <a href={reportFormUrl(project.project_id, latestReport)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-orange-200 bg-white px-4 py-2 text-sm font-semibold text-orange-700 hover:bg-orange-50">
                      <FileText size={16} />
                      แบบฟอร์มรายงาน
                    </a>
                    {latestPhotosUrl && (
                      <a href={latestPhotosUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                        <ImageIcon size={16} />
                        เปิดโฟลเดอร์รูปภาพ
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">ยังไม่มีรายงานประจำวันของไซต์นี้</div>
              )}
            </section>

            <section className="order-1 lg:order-none rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-bold text-slate-900">รายการรายงานย้อนหลัง</h3>
                {failedCount > 0 && <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-600">{failedCount} รายการส่ง LINE ไม่สำเร็จ</span>}
              </div>
              <ReportListMobile reports={reports} formUrl={report => reportFormUrl(project.project_id, report)} formatDate={formatDate} photosUrl={reportPhotosUrl} lineStatus={lineStatusText} pdfStatus={report => <ReportPdfStatus report={report} refresh={() => void mutate()} />} />
              <div className="hidden overflow-x-auto rounded-xl border border-slate-200 md:block">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">วันที่</th>
                      <th className="px-4 py-3">เลขที่เอกสาร</th>
                      <th className="px-4 py-3">สภาพอากาศ</th>
                      <th className="px-4 py-3">LINE</th>
                      <th className="px-4 py-3 text-right">ไฟล์</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {reports.map((report) => {
                      const photosUrl = reportPhotosUrl(report);
                      return (
                        <tr key={String(report.report_id)} className="text-slate-700">
                          <td className="px-4 py-3">{formatDate(report.date)}</td>
                          <td className="px-4 py-3 font-semibold text-slate-950">{report.document_no || report.report_id}</td>
                          <td className="px-4 py-3">{report.weather || "-"}</td>
                          <td className="px-4 py-3">
                            <div>{lineStatusText(report.line_status)}</div>
                            {report.line_status === "failed" && report.line_error && (
                              <div className="mt-1 max-w-xs text-xs text-red-600">{String(report.line_error)}</div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex justify-end gap-3">
                              <a href={reportFormUrl(project.project_id, report)} target="_blank" rel="noreferrer" className="font-semibold text-orange-600 hover:underline">แบบฟอร์ม</a>
                              {report.pdf_url ? (
                                <a href={String(report.pdf_url)} target="_blank" rel="noreferrer" className="font-semibold text-orange-600 hover:underline">PDF</a>
                              ) : <ReportPdfStatus report={report} refresh={() => void mutate()} />}
                              {photosUrl ? (
                                <a href={photosUrl} target="_blank" rel="noreferrer" className="font-semibold text-slate-600 hover:underline">รูป</a>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {reports.length === 0 && !isLoading && (
                      <tr>
                        <td colSpan={5} className="px-4 py-10 text-center text-slate-500">ยังไม่มีรายงาน</td>
                      </tr>
                    )}
                    {isLoading && (
                      <tr>
                        <td colSpan={5}><DataSkeleton /></td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      ) : (
        <form onSubmit={submitReport} data-no-global-loading="true" className="space-y-5">
          <input type="hidden" name="project_id" value={project.project_id} />
          <input type="hidden" name="project_drive_folder_id" value={project.drive_folder_id || ""} />
          <input type="hidden" name="project_name" value={project.name || project.project_id} />
          <input type="hidden" name="project_location" value={projectLocation(project)} />
          <input type="hidden" name="project_start_date" value={project.start_date || ""} />
          <input type="hidden" name="project_end_date" value={project.end_date || ""} />
          <input type="hidden" name="project_owner" value={project.client || ""} />

          <FormSection title="ข้อมูลรายงาน" icon={CalendarDays}>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <Field label="วันที่รายงาน">
                <input name="date" type="date" required value={reportDate} onChange={(event) => setReportDate(event.target.value)} className="form-input" />
              </Field>
              <Field label="สภาพอากาศ">
                <select name="weather" className="form-input bg-white" defaultValue={weatherOptions[0]}>
                  {weatherOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </Field>
              <Field label="จำนวนคนงานรวม">
                <input name="workers" type="number" min="0" step="any" inputMode="decimal" value={formatNumberInputValue(sumRows(personnel, "qty"))} readOnly className="form-input bg-slate-50 text-slate-500" />
              </Field>
            </div>
            <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
              <Info label="โครงการ" value={`${project.project_id} - ${project.name}`} />
              <Info label="เจ้าของโครงการ" value={project.client || "-"} />
              <Info label="สถานที่ตั้ง" value={projectLocation(project) || "-"} />
              <Info label="ระยะเวลาโครงการ" value={`${formatDate(project.start_date)} - ${formatDate(project.end_date)}`} />
            </div>
          </FormSection>

          <EditableTable title="ตารางบุคลากร" columns={personnelColumns} rows={personnel} setRows={setPersonnel} />
          <EditableTable title="ตารางการใช้งานเครื่องมือ/เครื่องจักร" columns={machineryColumns} rows={machinery} setRows={setMachinery} />
          <EditableTable title="วัสดุที่นำไปใช้" columns={materialColumns} rows={materials} setRows={setMaterials} />

          <FormSection title="รายการงานและปัญหา" icon={CheckCircle2}>
            <div className="grid grid-cols-1 gap-5">
              <Field label="รายการงานที่ปฏิบัติ">
                <textarea name="work_done" required rows={5} className="form-input resize-none" placeholder="สรุปรายการงานที่ดำเนินการในวันนี้" />
              </Field>
              <Field label="ปัญหา/อุปสรรค">
                <textarea name="issues" rows={3} className="form-input resize-none" placeholder="ระบุปัญหาหรืออุปสรรค หากไม่มีให้เว้นว่าง" />
              </Field>
              <Field label="แนวทางการแก้ไข">
                <textarea name="solutions" rows={3} className="form-input resize-none" placeholder="แนวทางแก้ไขหรือการติดตามผล" />
              </Field>
            </div>
          </FormSection>

          <FormSection title="รูปภาพประกอบรายงาน" icon={ImageIcon}>
            <div className="flex flex-col gap-3 rounded-xl border border-dashed border-orange-200 bg-orange-50/50 p-4 text-sm text-slate-700 md:flex-row md:items-center md:justify-between">
              <div>
                บันทึกรายงานก่อน แล้วอัปโหลดรูปภาพโดยตรงใน Google Drive จากปุ่ม “ดูรูปภาพประกอบ” ใน LINE หรือปุ่มนี้
              </div>
              <button type="button" onClick={openPhotoDriveFolder} disabled={driveLoading} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2 font-semibold text-slate-800 ring-1 ring-orange-200 transition hover:bg-orange-50 disabled:cursor-wait disabled:opacity-70">
                {driveLoading ? <Loader2 size={16} className="animate-spin" /> : <ExternalLink size={16} />}
                เปิด Google Drive
              </button>
            </div>
          </FormSection>

          <div className="rounded-2xl border border-orange-100 bg-orange-50/70 p-4 shadow-sm">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-2 font-extrabold text-orange-900">
                  <Sparkles size={18} />
                  AI ช่วยปรับปรุงการเขียน
                </div>
                <p className="mt-1 text-sm font-medium text-orange-800/80">ปรับภาษาเฉพาะจากข้อความที่กรอกไว้ และต้องกดยืนยันก่อนแทนที่ข้อความเดิม</p>
              </div>
              <select
                value={aiMode}
                onChange={(event) => setAiMode(event.target.value as AiMode)}
                className="h-10 rounded-xl border border-orange-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
              >
                {aiModeOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
            {aiError && (
              <div className="mt-3 rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
                {aiError}
              </div>
            )}
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(["work_done", "issues", "solutions"] as NarrativeField[]).map((field) => (
                <AiRewriteButton
                  key={field}
                  label={narrativeLabels[field]}
                  loading={aiLoadingField === field}
                  disabled={Boolean(aiLoadingField)}
                  onClick={() => startAiRewrite(field)}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <button type="button" onClick={() => setActiveTab("dashboard")} className="rounded-xl border border-slate-200 bg-white px-5 py-2 font-semibold text-slate-700 hover:bg-slate-50">
              ยกเลิก
            </button>
            <button disabled={loading} type="submit" className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-6 py-2 font-semibold text-white transition hover:bg-orange-700 disabled:cursor-wait disabled:opacity-70">
              {loading ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
              {loading ? "กำลังบันทึกและส่ง LINE..." : "บันทึกและส่ง LINE"}
            </button>
          </div>
        </form>
      )}

      {aiReview && (
        <AiReviewDialog review={aiReview} onApply={applyAiSuggestion} onClose={() => setAiReview(null)} />
      )}
    </div>
  );
}

function TabButton({ active, icon: Icon, label, onClick }: { active: boolean; icon: React.ElementType; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${active ? "bg-orange-600 text-white" : "text-slate-600 hover:bg-slate-50"}`}>
      <Icon size={18} />
      {label}
    </button>
  );
}

function Metric({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
        <Icon size={20} />
      </div>
      <div className="text-2xl font-bold text-slate-950">{value}</div>
      <div className="text-sm text-slate-500">{label}</div>
    </div>
  );
}

function Alert({ tone, children }: { tone: "success" | "warning" | "error"; children: React.ReactNode }) {
  const toneClass = {
    success: "border-green-100 bg-green-50 text-green-700",
    warning: "border-amber-100 bg-amber-50 text-amber-800",
    error: "border-red-100 bg-red-50 text-red-700",
  }[tone];

  return (
    <div className={`rounded-xl border p-4 text-sm font-medium ${toneClass}`}>
      {children}
    </div>
  );
}

function AiRewriteButton({
  label,
  loading,
  disabled,
  onClick,
}: {
  label: string;
  loading: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="inline-flex items-center justify-center gap-2 rounded-xl border border-orange-200 bg-white px-3 py-2 text-sm font-extrabold text-orange-700 transition hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
      AI ปรับ {label}
    </button>
  );
}

function AiReviewDialog({
  review,
  onApply,
  onClose,
}: {
  review: AiReview;
  onApply: () => void;
  onClose: () => void;
}) {
  const modeLabel = aiModeOptions.find((option) => option.value === review.mode)?.label || "AI";

  return (
    <ModalFrame label="ตรวจข้อความที่ AI แนะนำ" width="max-w-4xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-5">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-orange-50 px-3 py-1 text-xs font-extrabold text-orange-700">
              <Sparkles size={14} />
              {modeLabel}
            </div>
            <h3 className="mt-3 text-xl font-extrabold text-slate-950">ตรวจข้อความที่ AI แนะนำ</h3>
            <p className="mt-1 text-sm font-medium text-slate-500">ช่อง: {narrativeLabels[review.field]} กรุณาตรวจสอบความถูกต้องก่อนใช้ข้อความนี้</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900" aria-label="ปิด">
            <X size={18} />
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 p-5 lg:grid-cols-2">
          <div>
            <div className="mb-2 text-sm font-extrabold text-slate-700">ข้อความเดิม</div>
            <div className="min-h-48 whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-7 text-slate-700">
              {review.original}
            </div>
          </div>
          <div>
            <div className="mb-2 text-sm font-extrabold text-orange-700">ข้อความที่ AI แนะนำ</div>
            <div className="min-h-48 whitespace-pre-wrap rounded-xl border border-orange-200 bg-orange-50/50 p-4 text-sm leading-7 text-slate-900">
              {review.suggestion}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 p-5">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 bg-white px-5 py-2 font-bold text-slate-700 transition hover:bg-slate-50">
            ยกเลิก
          </button>
          <button type="button" onClick={onApply} className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2 font-extrabold text-white transition hover:bg-orange-700">
            <CheckCircle2 size={18} />
            ใช้ข้อความนี้
          </button>
        </div>
      </ModalFrame>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
      <div className="text-xs font-semibold text-slate-500">{label}</div>
      <div className="mt-1 text-sm font-semibold text-slate-900">{value}</div>
    </div>
  );
}

function FormSection({ title, icon: Icon, children }: { title: string; icon: React.ElementType; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-2 text-base font-extrabold text-slate-950">
        <Icon size={20} className="text-orange-600" />
        {title}
      </div>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-bold text-slate-800">{label}</span>
      {children}
    </label>
  );
}

function EditableTable({
  title,
  columns,
  rows,
  setRows,
}: {
  title: string;
  columns: RowConfig[];
  rows: Row[];
  setRows: React.Dispatch<React.SetStateAction<Row[]>>;
}) {
  const updateRow = (index: number, key: string, value: string) => {
    setRows((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, [key]: value } : row));
  };

  return (
    <FormSection title={title} icon={Users}>
      {/* Phones: one card per row with labelled fields; the table below is used from md up. Same row state. */}
      <div className="space-y-3 md:hidden">
        {rows.map((row, index) => (
          <div key={index} className="rounded-2xl border border-slate-200 bg-white p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-700">รายการที่ {index + 1}</span>
              <button type="button" onClick={() => setRows((current) => current.filter((_, rowIndex) => rowIndex !== index))} className="grid h-10 w-10 place-items-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={`ลบรายการที่ ${index + 1}`}>
                <Trash2 size={18} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {columns.map((column) => (
                <label key={column.key} className={`block ${column.type === "number" && columns.filter((item) => item.type === "number").length > 1 ? "col-span-1" : "col-span-2"}`}>
                  <span className="mb-1 block text-xs font-semibold text-slate-500">{column.label}</span>
                  <input
                    value={row[column.key] || ""}
                    onChange={(event) => updateRow(index, column.key, event.target.value)}
                    type={column.type || "text"}
                    min={column.type === "number" ? "0" : undefined}
                    step={column.type === "number" ? "any" : undefined}
                    inputMode={column.type === "number" ? "decimal" : undefined}
                    enterKeyHint="next"
                    placeholder={column.placeholder || (column.type === "number" ? "0" : undefined)}
                    className={`form-input h-12 min-w-0 bg-white px-3 text-base ${column.type === "number" ? "text-right tabular-nums" : ""}`}
                  />
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="hidden overflow-x-auto rounded-xl border border-slate-200 md:block">
        <table className="w-full min-w-[760px] table-fixed text-left text-sm">
          <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
            <tr>
              <th className="w-14 px-3 py-3">ลำดับ</th>
              {columns.map((column) => <th key={column.key} className={`px-4 py-3 ${getColumnWidthClass(column)}`}>{column.label}</th>)}
              <th className="w-12 px-3 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row, index) => (
              <tr key={index} className="bg-white align-middle">
                <td className="px-4 py-3 text-sm font-semibold text-slate-500">{index + 1}</td>
                {columns.map((column) => (
                  <td key={column.key} className={`px-4 py-3 ${getColumnWidthClass(column)}`}>
                    <input
                      value={row[column.key] || ""}
                      onChange={(event) => updateRow(index, column.key, event.target.value)}
                      type={column.type || "text"}
                      min={column.type === "number" ? "0" : undefined}
                      step={column.type === "number" ? "any" : undefined}
                      inputMode={column.type === "number" ? "decimal" : undefined}
                      placeholder={column.placeholder || (column.type === "number" ? "0.00" : undefined)}
                      className={`form-input min-w-0 bg-white px-3 py-2.5 text-sm ${column.type === "number" ? "text-right tabular-nums" : ""}`}
                    />
                  </td>
                ))}
                <td className="px-3 py-3">
                  <button type="button" onClick={() => setRows((current) => current.filter((_, rowIndex) => rowIndex !== index))} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="ลบแถว" title="ลบแถว">
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" onClick={() => setRows((current) => [...current, createEmptyRow(columns)])} className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-orange-300 bg-orange-50/60 px-4 text-sm font-bold text-orange-700 hover:bg-orange-50 md:h-auto md:w-auto md:border-solid md:border-slate-200 md:bg-white md:py-2.5 md:text-slate-700 md:hover:bg-slate-50">
        <Plus size={16} />
        เพิ่มแถว
      </button>
    </FormSection>
  );
}
