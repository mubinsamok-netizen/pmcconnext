import type { ReactNode } from "react";
import DataState from "@/components/ui/DataState";

type Report = Record<string, string | number | undefined>;
export default function ReportListMobile({ reports, formUrl, formatDate, photosUrl, lineStatus, pdfStatus }: {
  reports: Report[]; formUrl?: (report: Report) => string; formatDate: (value?: string | number) => string;
  photosUrl: (report: Report) => string; lineStatus: (value?: string | number) => string;
  pdfStatus: (report: Report) => ReactNode;
}) {
  return <div className="md:hidden">
    {!reports.length ? <DataState state="empty" title="ยังไม่มีรายงาน" description="เริ่มบันทึกงานวันนี้ได้จากปุ่มกรอกรายงานวันนี้" /> : <ul className="divide-y divide-slate-100">{reports.map(report => <li key={String(report.report_id)} className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0"><p className="text-sm font-bold text-slate-950">{formatDate(report.date)}</p><p className="truncate text-xs text-slate-500">{report.document_no || report.report_id}</p><p className="text-xs text-slate-500">{lineStatus(report.line_status)}</p></div>
      <div className="flex shrink-0 items-center gap-2">{formUrl ? <a href={formUrl(report)} target="_blank" rel="noreferrer" className="rounded-xl border border-orange-200 px-3 py-3 text-xs font-bold text-orange-700">ฟอร์ม</a> : null}{report.pdf_url ? <a href={String(report.pdf_url)} target="_blank" rel="noreferrer" className="rounded-xl border border-orange-200 px-3 py-3 text-xs font-bold text-orange-700">PDF</a> : pdfStatus(report)}{photosUrl(report) ? <a href={photosUrl(report)} target="_blank" rel="noreferrer" className="rounded-xl border border-slate-200 px-3 py-3 text-xs font-bold text-slate-700">รูป</a> : null}</div>
    </li>)}</ul>}
  </div>;
}
