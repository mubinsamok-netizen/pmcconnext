import type { ReactNode } from "react";
import { VO_STATUS_LABELS, VO_STATUS_STYLES, formatMoney } from "@/lib/variationOrders";

// Presentational pieces of the variation-order workspace, split out of VariationOrdersWorkspace.tsx unchanged.
export function Metric({ label, value, tone = "gray" }: { label: string; value: string; tone?: "gray" | "amber" | "sky" | "orange" | "green" | "red" }) {
  const tones = {
    gray: "border-slate-100 bg-slate-50 text-slate-900",
    amber: "border-amber-100 bg-amber-50 text-amber-800",
    sky: "border-sky-100 bg-sky-50 text-sky-800",
    orange: "border-orange-100 bg-orange-50 text-orange-800",
    green: "border-green-100 bg-green-50 text-green-800",
    red: "border-red-100 bg-red-50 text-red-800",
  };
  return (
    <div className={`rounded-xl border p-4 ${tones[tone]}`}>
      <div className="text-xs font-extrabold uppercase tracking-wide opacity-70">{label}</div>
      <div className="mt-2 text-xl font-extrabold">{value}</div>
    </div>
  );
}

// Display-only progress for the normal VO path; statuses outside it (rejected/expired/cancelled) show no steps.
const VO_STEP_LABELS = ["ร่าง", "รออนุมัติ", "อนุมัติ", "วางบิล", "ชำระครบ"];
const VO_STEP_INDEX: Partial<Record<keyof typeof VO_STATUS_LABELS, number>> = {
  draft: 0,
  pending_approval: 1,
  approved: 2,
  work_unlocked: 2,
  billed: 3,
  partial_payment: 3,
  overdue: 3,
  paid: 4,
};

export function VoStatusSteps({ status, showLabels = false }: { status: keyof typeof VO_STATUS_LABELS; showLabels?: boolean }) {
  const current = VO_STEP_INDEX[status];
  if (current === undefined) return null;
  return (
    <div aria-label={`ขั้นตอน: ${VO_STEP_LABELS[current]}`} className="mt-1.5">
      <div className="flex items-center gap-1">
        {VO_STEP_LABELS.map((label, index) => (
          <span key={label} title={label} className={`h-1.5 flex-1 rounded-full ${index <= current ? "bg-orange-500" : "bg-slate-200"}`} />
        ))}
      </div>
      {showLabels ? (
        <div className="mt-1 flex justify-between text-xs text-slate-500">
          {VO_STEP_LABELS.map((label, index) => <span key={label} className={index === current ? "font-bold text-slate-900" : ""}>{label}</span>)}
        </div>
      ) : null}
    </div>
  );
}

export function formatHistoryValue(key: string, value: string | number | undefined) {
  const text = String(value ?? "");
  if ((key === "timestamp" || key.endsWith("_at")) && /^\d{4}-\d{2}-\d{2}T/.test(text)) {
    const date = new Date(text);
    if (!Number.isNaN(date.getTime())) {
      return new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" }).format(date);
    }
  }
  return text || "-";
}

export function StatusBadge({ status }: { status: keyof typeof VO_STATUS_LABELS }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-extrabold ${VO_STATUS_STYLES[status]}`}>{VO_STATUS_LABELS[status]}</span>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-bold text-slate-700">{label}</span>
      {children}
    </label>
  );
}

export function Alert({ tone, children }: { tone: "success" | "error"; children: ReactNode }) {
  return (
    <div className={`rounded-xl border p-4 text-sm font-bold ${tone === "success" ? "border-green-100 bg-green-50 text-green-700" : "border-red-100 bg-red-50 text-red-700"}`}>
      {children}
    </div>
  );
}

export function EmptyText({ text }: { text: string }) {
  return <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm font-semibold text-slate-500">{text}</div>;
}

export function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2 last:border-0 last:pb-0">
      <span className="text-slate-500">{label}</span>
      <span className="max-w-[220px] text-right font-bold text-slate-900">{value}</span>
    </div>
  );
}

export function HistoryTable({
  title,
  rows,
  columns,
}: {
  title: string;
  rows: Array<Record<string, string | number | undefined>>;
  columns: Array<[string, string]>;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200">
      <div className="border-b border-slate-100 bg-slate-50 px-4 py-3 text-sm font-extrabold text-slate-900">{title}</div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-white text-xs font-bold text-slate-500">
            <tr>{columns.map(([, label]) => <th key={label} className="px-4 py-3">{label}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row, index) => (
              <tr key={`${title}-${index}`}>
                {columns.map(([key]) => (
                  <td key={key} className="px-4 py-3 text-slate-700">
                    {["amount_paid", "debit", "credit", "balance"].includes(key) ? formatMoney(row[key]) : formatHistoryValue(key, row[key])}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={columns.length} className="px-4 py-8 text-center text-slate-400">ยังไม่มีข้อมูล</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
