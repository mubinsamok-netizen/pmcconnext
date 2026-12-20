"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import useSWR from "swr";
import { ArrowLeft, ImageOff, Printer } from "lucide-react";
import { fetcher } from "@/lib/fetcher";

type Report = Record<string, string | number | undefined>;
type Row = Record<string, string>;
type DriveFile = { id: string; name: string; mimeType: string; createdTime?: string | null; folderPath: string; isFolder: boolean };
type PrintProject = { name: string; client: string; address: string; start_date: string; end_date: string };

const COMPANY = "บริษัท พิชยมงคล คอนสตรัคชั่น จำกัด";
const PHOTOS_PER_PAGE = 6;

function parseRows(value: unknown): Row[] {
  try {
    const rows = JSON.parse(String(value || "[]"));
    return Array.isArray(rows) ? rows.filter((row) => row && Object.values(row).some((cell) => String(cell ?? "").trim())) : [];
  } catch {
    return [];
  }
}

function thaiLongDate(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}/.test(value)) return value || "-";
  return new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Bangkok" }).format(new Date(`${value.slice(0, 10)}T00:00:00+07:00`));
}

function bangkokDate(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(date);
}

function dayDiff(from?: string, to?: string) {
  if (!from || !to || !/^\d{4}-\d{2}-\d{2}/.test(from) || !/^\d{4}-\d{2}-\d{2}/.test(to)) return null;
  return Math.round((Date.parse(`${to.slice(0, 10)}T00:00:00Z`) - Date.parse(`${from.slice(0, 10)}T00:00:00Z`)) / 86400000);
}

function splitTasks(text?: string) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:\d+[.)]|[-•*])\s*/, "").trim())
    .filter(Boolean);
}

/** Text the user may adjust before printing. Not saved anywhere. */
function Editable({ children, className = "", multiline = false }: { children?: ReactNode; className?: string; multiline?: boolean }) {
  return (
    <span
      contentEditable
      suppressContentEditableWarning
      className={`rounded outline-none ring-orange-300 focus:bg-orange-50 focus:ring-1 print:ring-0 ${multiline ? "block min-h-full whitespace-pre-wrap" : ""} ${className}`}
    >
      {children}
    </span>
  );
}

function Th({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <th className={`border border-slate-300 bg-slate-100 px-2 py-1 text-left font-semibold ${className}`}>{children}</th>;
}
function Td({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return <td className={`border border-slate-300 px-2 py-1 align-top ${className}`}>{children}</td>;
}
function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="mb-1 mt-3 text-[13px] font-bold text-slate-900">{children}</h3>;
}

export default function DailyReportPrintView({ projectId, reportId, project }: { projectId: string; reportId: string; project: PrintProject }) {
  const { data, error, isLoading } = useSWR<{ data?: Report[]; error?: string }>(`/api/reports?project_id=${encodeURIComponent(projectId)}`, fetcher);
  const { data: driveData, isLoading: photosLoading } = useSWR<{ data?: DriveFile[] }>(`/api/sites/${encodeURIComponent(projectId)}/drive-files`, fetcher);
  const [hiddenPhotos, setHiddenPhotos] = useState<Set<string>>(new Set());
  const [includePhotos, setIncludePhotos] = useState(true);

  const report = data?.data?.find((item) => String(item.report_id) === reportId || String(item.document_no) === reportId);
  const date = String(report?.date || "");

  // Photos uploaded to this month's Daily Reports/…/Photos folder on the report date.
  const dayPhotos = useMemo(() => {
    if (!date) return [];
    const month = date.slice(0, 7);
    return (driveData?.data || []).filter((file) =>
      !file.isFolder && file.mimeType.startsWith("image/") &&
      file.folderPath.includes("Daily Reports") && file.folderPath.includes(month) && file.folderPath.includes("Photos") &&
      bangkokDate(file.createdTime) === date);
  }, [date, driveData?.data]);
  const printPhotos = dayPhotos.filter((photo) => !hiddenPhotos.has(photo.id));
  const photoPages: DriveFile[][] = [];
  for (let index = 0; index < printPhotos.length; index += PHOTOS_PER_PAGE) photoPages.push(printPhotos.slice(index, index + PHOTOS_PER_PAGE));

  if (isLoading) return <p className="p-8 text-center text-slate-500">กำลังโหลดรายงาน…</p>;
  if (error || data?.error) return <p className="p-8 text-center text-red-600">โหลดรายงานไม่สำเร็จ กรุณาลองใหม่</p>;
  if (!report) return <p className="p-8 text-center text-slate-500">ไม่พบรายงานนี้</p>;

  const tasks = splitTasks(String(report.work_done || ""));
  const machinery = parseRows(report.machinery_json);
  const personnel = parseRows(report.personnel_json);
  const materials = parseRows(report.materials_json);
  const projectStart = String(report.project_start_date || project.start_date || "");
  const projectEnd = String(report.project_end_date || project.end_date || "");
  const sinceStart = dayDiff(projectStart, date);
  const remaining = dayDiff(date, projectEnd);
  const documentNo = String(report.document_no || report.report_id);
  const projectName = String(report.project_name || project.name);

  const header = (title: string, subtitle: string) => (
    <>
      <div className="text-center">
        <h1 className="text-xl font-bold text-slate-950">{title}</h1>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>
      <div className="mt-3 flex items-end justify-between gap-4 border-b border-slate-800 pb-2 text-xs">
        <p className="font-bold text-slate-900">{COMPANY}</p>
        <div className="text-right">
          <p>Report No. <b>{documentNo}</b></p>
          <p>วันที่ {thaiLongDate(date)}</p>
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-slate-200 py-4 print:bg-white print:py-0">
      <style>{`@page { size: A4; margin: 12mm; } @media print { .print-page { box-shadow: none !important; margin: 0 !important; width: auto !important; min-height: auto !important; padding: 0 !important; } .print-page + .print-page { break-before: page; } }`}</style>

      <div className="mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center gap-2 px-3 print:hidden">
        <Link href={`/dashboard/sites/${encodeURIComponent(projectId)}/reports`} className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700">
          <ArrowLeft size={16} /> กลับ
        </Link>
        <label className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-700">
          <input type="checkbox" checked={includePhotos} onChange={(event) => setIncludePhotos(event.target.checked)} /> แนบภาพถ่าย ({printPhotos.length})
        </label>
        <button type="button" onClick={() => window.print()} className="ml-auto inline-flex h-10 items-center gap-2 rounded-xl bg-orange-600 px-4 text-sm font-bold text-white hover:bg-orange-700">
          <Printer size={16} /> พิมพ์ / บันทึก PDF
        </button>
        <p className="w-full text-xs text-slate-600">แตะข้อความที่มีกรอบสีส้มเมื่อชี้ เพื่อแก้ก่อนพิมพ์ได้ การแก้ในหน้านี้ใช้สำหรับพิมพ์เท่านั้น ไม่บันทึกกลับเข้าระบบ</p>
      </div>

      {/* Page 1: daily report */}
      <section className="print-page mx-auto w-[210mm] max-w-full bg-white p-[12mm] text-[12px] leading-snug text-slate-800 shadow-lg print:text-[11px]">
        {header("Daily Report : รายงานประจำวัน", "รายละเอียดการทำงานประจำวัน")}

        <div className="mt-3 grid grid-cols-[110px_1fr_100px_1fr] gap-x-3 gap-y-1">
          <b>ชื่อโครงการ</b><span>{projectName}</span>
          <b>ผู้รายงาน</b><span>{String(report.prepared_by_name || "-")}</span>
          <b>สถานที่</b><span>{String(report.project_location || project.address || "-")}</span>
          <b>เวลาเริ่มงาน</b><Editable>-</Editable>
          <b>เจ้าของโครงการ</b><span>{String(report.project_owner || project.client || "-")}</span>
          <b>เวลาจบงาน</b><Editable>-</Editable>
        </div>

        <SectionTitle>สภาพอากาศ / Schedule Impact</SectionTitle>
        <table className="w-full border-collapse"><tbody><tr>
          <Th className="w-24">สภาพอากาศ</Th><Td>{String(report.weather || "-")}</Td>
          <Th className="w-32">ผลกระทบแผนงาน</Th><Td><Editable>-</Editable></Td>
        </tr></tbody></table>

        <SectionTitle>สรุปงานประจำวัน (Work Summary)</SectionTitle>
        <table className="w-full border-collapse">
          <thead><tr><Th className="w-10 text-center">No.</Th><Th>รายละเอียดการทำงาน (Task)</Th><Th className="w-36 text-center">สถานะ</Th><Th className="w-44">หมายเหตุ / ปัญหา</Th></tr></thead>
          <tbody>
            {(tasks.length ? tasks : ["-"]).map((task, index) => (
              <tr key={index}><Td className="text-center">{index + 1}</Td><Td>{task}</Td><Td className="text-center"><Editable>-</Editable></Td><Td><Editable>-</Editable></Td></tr>
            ))}
          </tbody>
        </table>
        {(report.issues || report.solutions) ? (
          <table className="mt-1.5 w-full border-collapse"><tbody>
            {report.issues ? <tr><Th className="w-40">ปัญหา / อุปสรรค</Th><Td className="whitespace-pre-wrap">{String(report.issues)}</Td></tr> : null}
            {report.solutions ? <tr><Th className="w-40">แนวทางแก้ไข</Th><Td className="whitespace-pre-wrap">{String(report.solutions)}</Td></tr> : null}
          </tbody></table>
        ) : null}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <SectionTitle>เครื่องมือ–เครื่องจักร (Equipment)</SectionTitle>
            <table className="w-full border-collapse">
              <thead><tr><Th>ประเภท</Th><Th className="w-14 text-center">จำนวน</Th><Th className="w-14 text-center">ชม.</Th><Th>หมายเหตุ</Th></tr></thead>
              <tbody>{(machinery.length ? machinery : [{}]).map((row, index) => (
                <tr key={index}><Td>{row.name || "–"}</Td><Td className="text-center">{row.qty || ""}</Td><Td className="text-center">{row.hours || ""}</Td><Td>{row.note || ""}</Td></tr>
              ))}</tbody>
            </table>
          </div>
          <div>
            <SectionTitle>จำนวนคนงาน (Labour)</SectionTitle>
            <table className="w-full border-collapse">
              <thead><tr><Th>ตำแหน่ง / ทีม</Th><Th className="w-14 text-center">คน</Th><Th>หมายเหตุ</Th></tr></thead>
              <tbody>{(personnel.length ? personnel : [{}]).map((row, index) => (
                <tr key={index}><Td>{row.role || "–"}</Td><Td className="text-center">{row.qty || ""}</Td><Td>{row.note || ""}</Td></tr>
              ))}
              <tr><Th>รวม</Th><Td className="text-center font-bold">{String(report.workers || "-")}</Td><Td /></tr></tbody>
            </table>
          </div>
        </div>

        {materials.length ? (
          <>
            <SectionTitle>วัสดุที่นำไปใช้ (Materials)</SectionTitle>
            <table className="w-full border-collapse">
              <thead><tr><Th>รายการวัสดุ</Th><Th className="w-20 text-center">จำนวน</Th><Th className="w-20 text-center">หน่วย</Th><Th>หมายเหตุ</Th></tr></thead>
              <tbody>{materials.map((row, index) => (
                <tr key={index}><Td>{row.name || "–"}</Td><Td className="text-center">{row.qty || ""}</Td><Td className="text-center">{row.unit || ""}</Td><Td>{row.note || ""}</Td></tr>
              ))}</tbody>
            </table>
          </>
        ) : null}

        <table className="mt-3 w-full border-collapse"><tbody>
          <tr><Th className="w-44">รายงานความปลอดภัย</Th><Td><Editable>-</Editable></Td></tr>
          <tr><Th>ผู้เข้าเยี่ยมโครงการ</Th><Td><Editable>-</Editable></Td></tr>
        </tbody></table>

        <SectionTitle>ระยะเวลาการดำเนินโครงการ (Project Duration)</SectionTitle>
        <table className="w-full border-collapse"><tbody><tr>
          <Th>ชั่วโมงทำงานรวมวันนี้</Th><Td className="w-20 text-center"><Editable>-</Editable></Td>
          <Th>วันตั้งแต่เริ่มโครงการ</Th><Td className="w-20 text-center">{sinceStart === null ? "-" : `${sinceStart + 1} วัน`}</Td>
          <Th>วันคงเหลือตามสัญญา</Th><Td className="w-24 text-center">{remaining === null ? "-" : remaining >= 0 ? `${remaining} วัน` : `เลย ${Math.abs(remaining)} วัน`}</Td>
        </tr></tbody></table>

        <SectionTitle>ภาพรวมการทำงานของวันนี้ (Today&apos;s Overall Progress)</SectionTitle>
        <div className="min-h-[64px] border border-slate-300 p-2"><Editable multiline> </Editable></div>

        <div className="mt-12 grid grid-cols-2 gap-10 text-center text-xs">
          <div><div className="border-t border-slate-500 pt-1">( {String(report.prepared_by_name || "................................................")} )</div><b>ผู้จัดทำ</b></div>
          <div><div className="border-t border-slate-500 pt-1">( ................................................ )</div><b>ผู้ควบคุมงาน</b></div>
        </div>
      </section>

      {/* Photo pages */}
      {includePhotos && photoPages.map((pagePhotos, pageIndex) => (
        <section key={pageIndex} className="print-page mx-auto mt-4 w-[210mm] max-w-full bg-white p-[12mm] text-[12px] text-slate-800 shadow-lg">
          {header("Photo Report : รายงานภาพถ่ายหน้างาน", `ภาพถ่ายหน้างาน (หน้า ${pageIndex + 1}/${photoPages.length})`)}
          <p className="mt-1 text-xs text-slate-600">{projectName}</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {pagePhotos.map((photo) => (
              <figure key={photo.id} className="relative overflow-hidden rounded-md border border-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element -- Drive images come through the app's file proxy. */}
                <img src={`/api/drive/files/${encodeURIComponent(photo.id)}?thumbnail=card`} alt={photo.name} className="aspect-[4/3] w-full object-cover" />
                <button type="button" onClick={() => setHiddenPhotos((current) => new Set(current).add(photo.id))} className="absolute right-1.5 top-1.5 rounded-lg bg-white/90 px-2 py-1 text-xs font-semibold text-red-600 shadow print:hidden">
                  ไม่พิมพ์รูปนี้
                </button>
              </figure>
            ))}
          </div>
        </section>
      ))}

      {includePhotos && !photosLoading && dayPhotos.length === 0 ? (
        <p className="mx-auto mt-4 flex max-w-[210mm] items-center gap-2 px-3 text-sm text-slate-600 print:hidden">
          <ImageOff size={16} /> ไม่พบรูปที่อัปโหลดในวันที่ {thaiLongDate(date)} ในโฟลเดอร์รูปของรายงานประจำวัน
        </p>
      ) : null}
      {hiddenPhotos.size > 0 ? (
        <p className="mx-auto mt-2 max-w-[210mm] px-3 text-sm print:hidden">
          <button type="button" onClick={() => setHiddenPhotos(new Set())} className="font-semibold text-orange-700 underline">แสดงรูปที่ซ่อนกลับมา ({hiddenPhotos.size})</button>
        </p>
      ) : null}
    </div>
  );
}
