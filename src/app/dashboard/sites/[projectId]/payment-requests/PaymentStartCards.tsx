import { FileText, BriefcaseBusiness } from "lucide-react";
import type { PaymentRequestType } from "@/lib/paymentRequests";

export default function PaymentStartCards({ onNew }: { onNew: (type: PaymentRequestType) => void }) {
  return <section aria-label="เริ่มสร้างเอกสาร" className="grid gap-3 sm:grid-cols-2">
    {([{ type: "voucher", label: "ใบสำคัญจ่าย", icon: FileText, help: "ข้อมูลผู้รับเงิน รายการจ่าย และหลักฐานแนบ" }, { type: "contractor_claim", label: "ใบเบิกงวดงานผู้รับเหมา", icon: BriefcaseBusiness, help: "ข้อมูลผู้รับเหมา งวดงาน และรายการตามสัญญา" }] as const).map(({ type, label, icon: Icon, help }) => <button key={type} type="button" onClick={() => onNew(type)} className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-orange-300">
      <Icon size={24} className="mb-2 text-orange-600" /><h3 className="font-bold text-slate-950">{label}</h3><p className="mt-1 text-sm text-slate-500">{help}</p><p className="mt-3 text-xs text-slate-500">1 กรอกข้อมูล · 2 แนบหลักฐาน · 3 สร้าง PDF</p><span className="mt-3 inline-block rounded-xl bg-orange-600 px-4 py-2 text-sm font-bold text-white">เริ่มสร้างเอกสาร</span>
    </button>)}
  </section>;
}
