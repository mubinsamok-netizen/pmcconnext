"use client";

import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  FileText,
  ListPlus,
  Lock,
  MessageSquareText,
  Plus,
  Printer,
  RefreshCw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { useMemo, useRef, useState, useTransition, type ComponentType, type FormEvent } from "react";
import useSWR from "swr";
import DefectLoading from "./loading";
import { postDefectAction, prepareDefectPhotos, uploadDefectPhotos, type DefectPhotoProgress as PhotoProgress } from "@/lib/directDriveDefectUpload";
import { DefectPhotoProgress } from "./DefectPhotoProgress";
import { notify } from "@/lib/uiDialogs";

type DefectRound = Record<string, string | number | undefined> & {
  round_id: string;
  document_no?: string;
  title?: string;
  inspection_date?: string;
  inspector_name?: string;
  client_name?: string;
  status?: string;
  item_count?: string | number;
  open_count?: string | number;
  extension_days?: string | number;
  pdf_url?: string;
  tracking_pdf_url?: string;
  tracking_pdf_issued_at?: string;
  locked_at?: string;
  approval_url?: string;
  sent_to_customer_at?: string;
  line_group_id?: string;
  line_message?: string;
  acknowledged_by?: string;
  acknowledged_date?: string;
  acknowledgement_note?: string;
};

type DefectItem = Record<string, string | number | undefined> & {
  item_id: string;
  round_id: string;
  item_no?: string | number;
  zone?: string;
  discipline?: string;
  work_category?: string;
  description?: string;
  cause?: string;
  status?: string;
  owner?: string;
  due_date?: string;
  remarks?: string;
  before_photos_json?: string;
  after_photos_json?: string;
  repair_note?: string;
};

type DefectEvidence = Record<string, string | number | undefined> & {
  evidence_id: string;
  round_id: string;
  file_name?: string;
  file_url?: string;
  channel?: string;
  acknowledged_by?: string;
  acknowledged_date?: string;
};

type TabKey = "rounds" | "items" | "document" | "acknowledgement" | "tracking";

const ROUND_STATUS_LABELS: Record<string, string> = {
  draft: "ร่าง",
  issued: "ออกเอกสารแล้ว",
  acknowledged: "ลูกค้ายอมรับงานแก้ไขแล้ว",
  in_progress: "กำลังแก้ไข",
  ready_for_recheck: "แก้เสร็จรอตรวจซ้ำ",
  closed: "ปิดงาน",
};

const ITEM_STATUS_LABELS: Record<string, string> = {
  open: "รอแก้ไข",
  in_progress: "กำลังแก้ไข",
  fixed: "แก้ไขเสร็จ",
  rejected: "แก้ไขใหม่",
  passed: "ผ่าน",
};

const STATUS_STYLES: Record<string, string> = {
  draft: "bg-slate-50 text-slate-700 border-slate-200",
  issued: "bg-blue-50 text-blue-700 border-blue-200",
  acknowledged: "bg-emerald-50 text-emerald-700 border-emerald-200",
  open: "bg-red-50 text-red-700 border-red-200",
  in_progress: "bg-amber-50 text-amber-700 border-amber-200",
  fixed: "bg-cyan-50 text-cyan-700 border-cyan-200",
  rejected: "bg-orange-50 text-orange-700 border-orange-200",
  passed: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

const DISCIPLINES = [
  ["AR", "สถาปัตยกรรม"],
  ["ST", "โครงสร้าง"],
  ["SN", "สุขาภิบาล"],
  ["EE", "ไฟฟ้า"],
  ["ME", "เครื่องกล"],
  ["LAND", "ภูมิสถาปัตย์"],
  ["OTHER", "อื่น ๆ"],
];

const TABS: Array<{ key: TabKey; label: string; description: string; icon: ComponentType<{ size?: number; className?: string }> }> = [
  { key: "rounds", label: "รอบตรวจ", description: "สร้างและเลือกรอบ", icon: ClipboardList },
  { key: "items", label: "รายการ Defect", description: "เพิ่มจุดที่ลูกค้าชี้", icon: ListPlus },
  { key: "document", label: "เอกสาร", description: "ออก PDF / Print", icon: Printer },
  { key: "acknowledgement", label: "รับทราบ", description: "แนบแชทลูกค้า", icon: MessageSquareText },
  { key: "tracking", label: "ติดตามแก้ไข", description: "รูปหลังแก้และปิดงาน", icon: CheckCircle2 },
];

function todayInputValue() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function statusLabel(value?: string | number) {
  const key = String(value || "");
  return ROUND_STATUS_LABELS[key] || ITEM_STATUS_LABELS[key] || key || "-";
}

function statusClass(value?: string | number) {
  return STATUS_STYLES[String(value || "")] || "bg-slate-50 text-slate-700 border-slate-200";
}

function parsePhotoCount(value?: string | number) {
  if (!value) return 0;
  try {
    const parsed = JSON.parse(String(value));
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

function openPrintDialog(html: string) {
  const printWindow = window.open("", "_blank", "width=1024,height=768");
  if (!printWindow) {
    notify("เบราว์เซอร์บล็อกหน้าต่าง print กรุณาอนุญาต popup แล้วลองใหม่");
    return;
  }
  let hasPrinted = false;
  const triggerPrint = () => {
    if (hasPrinted || printWindow.closed) return;
    hasPrinted = true;
    printWindow.focus();
    printWindow.print();
  };
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.onload = triggerPrint;
  window.setTimeout(triggerPrint, 900);
}

function stepState(tab: TabKey, selectedRound: DefectRound | undefined, itemCount: number, evidenceCount: number) {
  if (tab === "rounds") return selectedRound ? "done" : "current";
  if (!selectedRound) return "locked";
  if (tab === "items") return itemCount > 0 ? "done" : "current";
  if (tab === "document") return selectedRound.pdf_url ? "done" : itemCount > 0 ? "current" : "locked";
  if (tab === "acknowledgement") return evidenceCount > 0 ? "done" : selectedRound.pdf_url ? "current" : "locked";
  return itemCount > 0 ? "current" : "locked";
}

function SectionHeader({
  icon: Icon,
  title,
  description,
}: {
  icon: ComponentType<{ size?: number; className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-orange-50 text-orange-600">
        <Icon size={19} />
      </span>
      <div>
        <h3 className="text-lg font-bold text-slate-900">{title}</h3>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
    </div>
  );
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
      <div className="font-bold text-slate-900">{title}</div>
      <p className="mt-1 text-sm text-slate-500">{description}</p>
    </div>
  );
}

async function fetchDefects(url: string) {
  const response = await fetch(url, { headers: { "X-PMC-No-Global-Loading": "1" } });
  if (!response.ok) throw new Error("รีเฟรชรายการ Defect ไม่สำเร็จ");
  return response.json();
}

export function DefectsWorkspace({
  projectId,
  projectName,
  clientName,
}: {
  projectId: string;
  projectName: string;
  clientName?: string;
}) {
  const apiPath = `/api/sites/${encodeURIComponent(projectId)}/defects`;
  const { data, error, isLoading, mutate } = useSWR(apiPath, fetchDefects);
  const [selectedRoundId, setSelectedRoundId] = useState("");
  const [activeTab, setActiveTab] = useState<TabKey>("rounds");
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();
  const [photoProgress, setPhotoProgress] = useState<PhotoProgress[]>([]);
  const [photoTarget, setPhotoTarget] = useState("");
  const [photoSaving, setPhotoSaving] = useState(false);
  const savingPhotos = useRef(false);
  const pendingPhotos = useRef<{ key: string; ids: string[] } | null>(null);

  const rounds = useMemo(() => (data?.rounds || []) as DefectRound[], [data?.rounds]);
  const items = useMemo(() => (data?.items || []) as DefectItem[], [data?.items]);
  const evidence = useMemo(() => (data?.evidence || []) as DefectEvidence[], [data?.evidence]);
  const selectedRound = rounds.find((round) => round.round_id === selectedRoundId) || rounds[0];
  const roundItems = selectedRound ? items.filter((item) => item.round_id === selectedRound.round_id) : [];
  const roundEvidence = selectedRound ? evidence.filter((item) => item.round_id === selectedRound.round_id) : [];
  const locked = Boolean(selectedRound?.locked_at || selectedRound?.status === "acknowledged" || selectedRound?.status === "closed");
  const finalAccepted = Boolean(selectedRound?.status === "acknowledged" || selectedRound?.status === "closed");
  const acknowledgementUrl = String(selectedRound?.approval_url || "").includes("/defect-acknowledgement/")
    ? String(selectedRound?.approval_url || "")
    : "";
  const customerListAcknowledged = Boolean(selectedRound?.locked_at || selectedRound?.acknowledged_date || roundEvidence.length > 0);
  const openItems = roundItems.filter((item) => !["passed", "closed"].includes(String(item.status || "")));
  const readyForCustomerApproval = roundItems.length > 0 && roundItems.every((item) => ["fixed", "passed", "closed"].includes(String(item.status || "")));

  function postAction(body: Record<string, unknown>) {
    return postDefectAction(apiPath, body, true);
  }

  async function createRound(formData: FormData) {
    setMessage("");
    const payload = await postAction({
      action: "create_round",
      title: formData.get("title"),
      inspection_date: formData.get("inspection_date"),
      inspector_name: formData.get("inspector_name"),
      client_name: formData.get("client_name"),
      extension_days: formData.get("extension_days"),
      notes: formData.get("notes"),
    });
    await mutate();
    setSelectedRoundId(payload.data?.round_id || "");
    setActiveTab("items");
    setMessage("สร้างรอบตรวจแล้ว ต่อไปเพิ่มรายการ defect ได้เลย");
  }

  async function addItem(formData: FormData, beforePhotoIds: string[]) {
    if (!selectedRound) return;
    await postDefectAction(apiPath, {
      action: "add_item",
      round_id: selectedRound.round_id,
      zone: formData.get("zone"),
      discipline: formData.get("discipline"),
      work_category: formData.get("work_category"),
      description: formData.get("description"),
      cause: formData.get("cause"),
      owner: formData.get("owner"),
      due_date: formData.get("due_date"),
      remarks: formData.get("remarks"),
      before_photo_ids: beforePhotoIds,
    }, true);
    setMessage("เพิ่มรายการ defect แล้ว");
  }

  async function issuePdf() {
    if (!selectedRound) return;
    setMessage("");
    const payload = await postAction({ action: "issue_pdf", round_id: selectedRound.round_id });
    await mutate();
    setActiveTab("acknowledgement");
    setMessage("ออก PDF แล้ว และเปิด print dialog ให้แล้ว");
    if (payload.document_html) openPrintDialog(payload.document_html);
  }

  const acknowledgementPreparation = useRef<{ input: HTMLInputElement; files: File[]; result: Promise<File[]> } | null>(null);

  function prepareAcknowledgement(input: HTMLInputElement) {
    pendingPhotos.current = null;
    acknowledgementPreparation.current = null;
    const files = Array.from(input.files ?? []).filter(file => file.size > 0);
    if (!files.length || files.length > 6) return;
    const result = prepareDefectPhotos(files);
    void result.catch(() => undefined);
    acknowledgementPreparation.current = { input, files, result };
  }

  async function acknowledge(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingPhotos.current || isPending || !selectedRound) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const input = form.elements.namedItem("evidence");
    const files = Array.from(input instanceof HTMLInputElement ? input.files ?? [] : []).filter(file => file.size > 0);
    if (!files.length || files.length > 6) {
      setMessage("กรุณาแนบรูปหลักฐาน 1–6 ไฟล์");
      return;
    }

    const target = { round_id: selectedRound.round_id, evidence: "acknowledgement" as const };
    const key = JSON.stringify([apiPath, target, files.map(file => [file.name, file.size, file.lastModified])]);
    const previous = pendingPhotos.current?.key === key ? pendingPhotos.current : null;
    savingPhotos.current = true;
    setPhotoSaving(true);
    setPhotoTarget("acknowledgement");
    setMessage("");
    setPhotoProgress(files.map(file => ({ name: file.name, stage: previous ? "confirm" : "prepare", percent: previous ? 100 : 0 })));

    try {
      const prepared = acknowledgementPreparation.current;
      const preparation = prepared && prepared.input === input &&
        files.length === prepared.files.length &&
        files.every((file, index) => file === prepared.files[index]) ? prepared.result : undefined;
      const ids = previous?.ids ?? await uploadDefectPhotos(apiPath, target, files,
        (index, progress) => setPhotoProgress(current => current.map((file, position) => position === index ? progress : file)),
        preparation);
      pendingPhotos.current = { key, ids };
      await postDefectAction(apiPath, {
        action: "acknowledge",
        round_id: selectedRound.round_id,
        channel: values.get("channel"),
        acknowledged_by: values.get("acknowledged_by"),
        acknowledged_date: values.get("acknowledged_date"),
        notes: values.get("notes"),
        evidence_file_ids: ids,
      }, true);
      pendingPhotos.current = null;
      form.reset();
      acknowledgementPreparation.current = null;
      setActiveTab("tracking");
      setMessage("บันทึกหลักฐานลูกค้ารับทราบและล็อกรอบตรวจแล้ว");
      void mutate(fetchDefects(apiPath), { revalidate: false }).catch(() => undefined);
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : "บันทึกหลักฐานรับทราบไม่สำเร็จ");
    } finally {
      savingPhotos.current = false;
      setPhotoSaving(false);
      setPhotoProgress([]);
    }
  }

  async function sendCustomerAcknowledgement() {
    if (!selectedRound) return;
    setMessage("");
    const payload = await postAction({
      action: "send_customer_acknowledgement",
      round_id: selectedRound.round_id,
      origin: window.location.origin,
    });
    await mutate();
    setActiveTab("acknowledgement");
    setMessage(payload.data?.test_mode
      ? `ส่ง LINE ทดสอบให้ลูกค้ารับทราบรายการไปยังกลุ่ม ${payload.data.line_group_id} แล้ว`
      : "ส่ง LINE ให้ลูกค้ารับทราบรายการแล้ว");
  }

  async function sendCustomerApproval() {
    if (!selectedRound) return;
    setMessage("");
    const payload = await postAction({
      action: "send_customer_approval",
      round_id: selectedRound.round_id,
      origin: window.location.origin,
    });
    await mutate();
    setActiveTab("tracking");
    setMessage(payload.data?.test_mode
      ? `ส่ง LINE ทดสอบให้ลูกค้ารับรองงานแก้ไขไปยังกลุ่ม ${payload.data.line_group_id} แล้ว`
      : "ส่ง LINE ให้ลูกค้ารับรองงานแก้ไขแล้ว");
  }

  async function updateItem(formData: FormData, afterPhotoIds: string[]) {
    const itemId = String(formData.get("item_id") || "");
    await postDefectAction(apiPath, {
      action: "update_item_status",
      item_id: itemId,
      status: formData.get("status"),
      owner: formData.get("owner"),
      due_date: formData.get("due_date"),
      repair_note: formData.get("repair_note"),
      after_photo_ids: afterPhotoIds,
    }, true);
    setMessage("อัปเดตรายการแล้ว");
  }

  async function saveWithPhotos(event: FormEvent<HTMLFormElement>, phase: "before" | "after") {
    event.preventDefault();
    if (savingPhotos.current || isPending || !selectedRound) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const files = values.getAll(`${phase}_photos`).filter((file): file is File => file instanceof File && file.size > 0);
    if (files.length > 4) {
      setMessage("กรุณาเลือกรูปไม่เกิน 4 ไฟล์ต่อครั้ง");
      return;
    }
    const target = phase === "before"
      ? { round_id: selectedRound.round_id }
      : { item_id: String(values.get("item_id") || "") };
    const key = JSON.stringify([apiPath, target, files.map((file) => [file.name, file.size, file.lastModified])]);
    const previous = pendingPhotos.current?.key === key ? pendingPhotos.current : null;
    const initialStage = previous ? "confirm" : "prepare";
    savingPhotos.current = true;
    setPhotoSaving(true);
    setPhotoTarget(target.item_id || "before");
    setMessage("");
    setPhotoProgress(files.map((file) => ({ name: file.name, stage: initialStage, percent: previous ? 100 : 0 })));
    try {
      const ids = previous?.ids ?? (files.length ? await uploadDefectPhotos(apiPath, target, files,
        (index, progress) => setPhotoProgress((current) => current.map((file, position) => position === index ? progress : file))) : []);
      if (ids.length) pendingPhotos.current = { key, ids };
      await (phase === "before" ? addItem(values, ids) : updateItem(values, ids));
      pendingPhotos.current = null;
      if (phase === "before") form.reset();
      else {
        const input = form.elements.namedItem("after_photos");
        if (input instanceof HTMLInputElement) input.value = "";
      }
      void mutate(fetchDefects(apiPath), { revalidate: false }).catch(() => undefined);
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : "บันทึกรูป Defect ไม่สำเร็จ");
    } finally {
      savingPhotos.current = false;
      setPhotoSaving(false);
      setPhotoProgress([]);
    }
  }

  async function issueTrackingPdf() {
    if (!selectedRound) return;
    setMessage("");
    await postAction({ action: "issue_tracking_pdf", round_id: selectedRound.round_id });
    await mutate();
    setMessage("สร้าง PDF รายงานติดตามการแก้ไขแล้ว");
  }

  function run(action: (formData: FormData) => Promise<void>, formData: FormData) {
    startTransition(async () => {
      try {
        await action(formData);
      } catch (err) {
        setMessage(err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
      }
    });
  }

  if (isLoading && !data) return <DefectLoading />;

  const messageIsError = Boolean(error || message.includes("ผิดพลาด") || message.includes("กรุณา") || message.includes("ไม่"));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-3 sm:p-4">
          <div className="text-xs font-semibold text-slate-500">รอบตรวจทั้งหมด</div>
          <div className="mt-1 text-xl font-bold sm:mt-2 sm:text-2xl text-slate-900">{rounds.length}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3 sm:p-4">
          <div className="text-xs font-semibold text-slate-500">รายการในรอบนี้</div>
          <div className="mt-1 text-xl font-bold sm:mt-2 sm:text-2xl text-slate-900">{roundItems.length}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3 sm:p-4">
          <div className="text-xs font-semibold text-slate-500">คงค้าง</div>
          <div className="mt-1 text-xl font-bold sm:mt-2 sm:text-2xl text-red-600">{openItems.length}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3 sm:p-4">
          <div className="text-xs font-semibold text-slate-500">หลักฐานรับทราบ</div>
          <div className="mt-1 text-xl font-bold sm:mt-2 sm:text-2xl text-emerald-700">{roundEvidence.length}</div>
        </div>
      </div>

      {isPending && (
        <div role="status" aria-label="กำลังดำเนินการ" className="rounded-lg border border-slate-200 bg-white px-4 py-3">
          <div aria-hidden="true" className="h-4 w-48 max-w-full rounded bg-slate-200 motion-safe:animate-pulse" />
        </div>
      )}

      {(message || error) && (
        <div className={`rounded-lg border px-4 py-3 text-sm ${messageIsError ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>
          {error ? "ไม่สามารถโหลดข้อมูล defect ได้" : message}
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wide text-orange-600">Defect workflow</div>
              <h3 className="mt-1 truncate text-xl font-bold text-slate-900">{selectedRound?.title || "ยังไม่ได้เลือกรอบตรวจ"}</h3>
              <p className="mt-1 text-sm text-slate-500">{projectName} · ทำงานตามลำดับแท็บจากซ้ายไปขวา</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {selectedRound ? (
                <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClass(selectedRound.status)}`}>
                  {locked ? <Lock size={13} /> : <ShieldCheck size={13} />}
                  {statusLabel(selectedRound.status)}
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => mutate()}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <RefreshCw size={16} />
                รีเฟรช
              </button>
            </div>
          </div>
        </div>

        <div className="flex gap-1 overflow-x-auto border-b border-slate-100 bg-slate-50/70 p-2 [&>*]:shrink-0 md:grid md:grid-cols-5 md:[&>*]:shrink">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const state = stepState(tab.key, selectedRound, roundItems.length, roundEvidence.length);
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                disabled={state === "locked" && tab.key !== "rounds"}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-left transition sm:gap-3 sm:px-3 sm:py-3 ${
                  active
                    ? "bg-white text-orange-700 shadow-sm ring-1 ring-orange-200"
                    : state === "locked"
                      ? "text-slate-400"
                      : "text-slate-600 hover:bg-white hover:text-slate-900"
                }`}
              >
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                  state === "done"
                    ? "bg-emerald-50 text-emerald-600"
                    : active
                      ? "bg-orange-50 text-orange-600"
                      : "bg-white text-slate-400"
                }`}>
                  {state === "done" ? <CheckCircle2 size={17} /> : state === "locked" ? <Lock size={15} /> : <Icon size={17} />}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold">{tab.label}</span>
                  <span className="hidden truncate text-xs opacity-75 sm:block">{tab.description}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="p-3 sm:p-4 lg:p-5">
          {activeTab === "rounds" && (
            <div className="grid gap-5 [&>*]:min-w-0 xl:grid-cols-[420px_minmax(0,1fr)]">
              <form action={(formData) => run(createRound, formData)} className="rounded-lg border border-slate-200 p-4">
                <SectionHeader icon={Plus} title="สร้างรอบตรวจส่งมอบ" description="เริ่มรอบใหม่เมื่อตรวจบ้านกับลูกค้า หรือเมื่อลูกค้าแจ้งเพิ่มหลังรับทราบรอบก่อนหน้า" />
                <div className="mt-4 space-y-3">
                  <input name="title" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200" placeholder="เช่น ตรวจส่งมอบครั้งที่ 1" />
                  <input name="inspection_date" type="date" defaultValue={todayInputValue()} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200" />
                  <input name="extension_days" type="number" min="0" step="1" defaultValue="0" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200" placeholder="จำนวนวันที่ต้องบวกเพิ่ม" />
                  <input name="inspector_name" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200" placeholder="ผู้ตรวจ/วิศวกร" />
                  <input name="client_name" defaultValue={clientName || ""} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200" placeholder="ชื่อลูกค้า/ผู้แทน" />
                  <textarea name="notes" rows={3} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200" placeholder="หมายเหตุรอบตรวจ" />
                  <button disabled={isPending} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60">
                    <Plus size={16} />
                    สร้างรอบตรวจ
                  </button>
                </div>
              </form>

              <div className="rounded-lg border border-slate-200 p-4">
                <SectionHeader icon={FileText} title="เลือกรอบตรวจ" description="เลือกเอกสารที่ต้องการเพิ่มรายการ ออก PDF หรือแนบหลักฐานรับทราบ" />
                <div className="mt-4 space-y-3">
                  {rounds.length === 0 ? (
                    <EmptyState title="ยังไม่มีรอบตรวจ" description="สร้างรอบตรวจแรกจากฟอร์มด้านซ้ายก่อน" />
                  ) : rounds.map((round) => {
                    const active = selectedRound?.round_id === round.round_id;
                    return (
                      <button
                        key={round.round_id}
                        type="button"
                        onClick={() => setSelectedRoundId(round.round_id)}
                        className={`w-full rounded-lg border p-3 text-left transition ${active ? "border-orange-300 bg-orange-50/50 ring-2 ring-orange-100" : "border-slate-200 hover:bg-slate-50"}`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="truncate font-bold text-slate-900">{round.document_no || round.round_id} - {round.title || "รอบตรวจ"}</div>
                            <div className="mt-1 text-xs text-slate-500">{round.inspection_date || "-"} · {round.inspector_name || "ยังไม่ระบุผู้ตรวจ"}</div>
                          </div>
                          <span className={`shrink-0 rounded-full border px-2 py-1 text-xs font-semibold ${statusClass(round.status)}`}>
                            {statusLabel(round.status)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === "items" && (
            <div className="grid gap-5 [&>*]:min-w-0 xl:grid-cols-[460px_minmax(0,1fr)]">
              {selectedRound && !locked ? (
                <form onSubmit={(event) => void saveWithPhotos(event, "before")} data-no-global-loading="true" className="rounded-lg border border-slate-200 p-4">
                  <SectionHeader icon={Camera} title="เพิ่มจุดที่ลูกค้าชี้" description="กรอกหนึ่งรายการต่อหนึ่งจุด พร้อมรูปก่อนแก้เพื่อใช้ในรายงาน PDF" />
                  <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-1">
                    <input name="zone" required className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200" placeholder="พื้นที่/โซน เช่น ห้องน้ำ - 1" />
                    <select name="discipline" defaultValue="AR" className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200">
                      {DISCIPLINES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                    <input name="work_category" className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200" placeholder="งาน เช่น ผนัง, พื้น, หน้าต่าง" />
                    <input name="owner" className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200" placeholder="ผู้แก้ไข/ทีมรับผิดชอบ" />
                    <textarea name="description" required rows={3} className="md:col-span-2 xl:col-span-1 rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200" placeholder="รายละเอียดรายการที่ต้องแก้ไข" />
                    <textarea name="cause" rows={2} className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200" placeholder="สาเหตุ/ข้อมูลประกอบ" />
                    <textarea name="remarks" rows={2} className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200" placeholder="หมายเหตุ" />
                    <input name="due_date" type="date" className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200" />
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">
                      <Upload size={16} />
                      รูปก่อนแก้
                      <input name="before_photos" type="file" accept="image/*" multiple disabled={photoSaving} className="sr-only" onChange={() => { pendingPhotos.current = null; }} />
                    </label>
                  </div>
                  {photoTarget === "before" && <div className="mt-3"><DefectPhotoProgress files={photoProgress} /></div>}
                  <button disabled={isPending || photoSaving} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:opacity-60">
                    <Plus size={16} />
                    เพิ่มรายการ
                  </button>
                </form>
              ) : selectedRound ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                  <div className="flex items-center gap-2 font-bold"><Lock size={16} /> รอบตรวจนี้ล็อกแล้ว</div>
                  <p className="mt-1">ถ้าลูกค้าแจ้งเพิ่มหลังรับทราบ ให้สร้างรอบตรวจเพิ่มเติมเพื่อแยกหลักฐานให้ชัดเจน</p>
                </div>
              ) : (
                <EmptyState title="ยังไม่ได้เลือกรอบตรวจ" description="ไปที่แท็บรอบตรวจเพื่อสร้างหรือเลือกรอบก่อน" />
              )}

              <DefectList items={roundItems} />
            </div>
          )}

          {activeTab === "document" && (
            <div className="grid gap-5 [&>*]:min-w-0 xl:grid-cols-[420px_minmax(0,1fr)]">
              <div className="rounded-lg border border-slate-200 p-4">
                <SectionHeader icon={Printer} title="ออกเอกสารให้ลูกค้า" description="ระบบจะสร้าง PDF ทางการพร้อมโลโก้บริษัท และเปิด print dialog ให้ทันที" />
                <div className="mt-4 space-y-3 text-sm text-slate-600">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="font-bold text-slate-900">{selectedRound?.document_no || "ยังไม่มีเลขเอกสาร"}</div>
                    <div className="mt-1">{roundItems.length} รายการ · คงค้าง {openItems.length} รายการ</div>
                  </div>
                  {selectedRound?.pdf_url ? (
                    <a href={String(selectedRound.pdf_url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-800">
                      <FileCheck2 size={16} />
                      เปิด PDF ล่าสุด
                    </a>
                  ) : null}
                  <button
                    type="button"
                    disabled={!selectedRound || roundItems.length === 0 || locked || isPending}
                    onClick={() => startTransition(() => { issuePdf().catch((err) => setMessage(err instanceof Error ? err.message : "ออก PDF ไม่สำเร็จ")); })}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Printer size={16} />
                    ออก PDF / Print
                  </button>
                  {locked ? <p className="text-xs text-emerald-700">รอบนี้ล็อกแล้ว ไม่สามารถออกเอกสารทับได้</p> : null}
                  {!selectedRound || roundItems.length === 0 ? <p className="text-xs text-slate-500">ต้องเลือกรอบตรวจและมีรายการ defect อย่างน้อย 1 รายการก่อน</p> : null}
                </div>
              </div>
              <DefectList items={roundItems} compact />
            </div>
          )}

          {activeTab === "acknowledgement" && (
            <div className="grid gap-5 [&>*]:min-w-0 xl:grid-cols-[460px_minmax(0,1fr)]">
              {selectedRound?.pdf_url && !locked ? (
                <div className="space-y-4">
                  <div className="rounded-lg border border-orange-200 bg-orange-50 p-4">
                    <SectionHeader icon={MessageSquareText} title="ส่งลิงก์ให้ลูกค้ารับทราบรายการ" description="ระบบจะส่งเข้ากลุ่ม LINE ที่ล็อกไว้ของโครงการ ลูกค้ากดรับทราบแล้วรอบนี้จะถูกล็อกเป็นหลักฐาน" />
                    <div className="mt-4 flex flex-col gap-2 sm:flex-row xl:flex-col">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => startTransition(() => { sendCustomerAcknowledgement().catch((err) => setMessage(err instanceof Error ? err.message : "ส่ง LINE ไม่สำเร็จ")); })}
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-orange-700 disabled:opacity-60"
                      >
                        <MessageSquareText size={16} />
                        ส่ง LINE รับทราบรายการ
                      </button>
                      {acknowledgementUrl ? (
                        <a href={acknowledgementUrl} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-lg border border-orange-200 bg-white px-4 py-2 text-sm font-bold text-orange-700 hover:bg-orange-100">
                          <FileText size={16} />
                          เปิดลิงก์รับทราบ
                        </a>
                      ) : null}
                    </div>
                    {acknowledgementUrl ? <p className="mt-3 break-all text-xs font-semibold text-orange-800">{acknowledgementUrl}</p> : null}
                  </div>

                  <form data-no-global-loading="true" onSubmit={(event) => void acknowledge(event)} className="rounded-lg border border-slate-200 p-4">
                    <SectionHeader icon={ShieldCheck} title="แนบหลักฐานแทนลิงก์" description="ใช้กรณีลูกค้าตอบในแชทอยู่แล้ว แนบรูปแล้วระบบจะล็อกรอบตรวจนี้เหมือนกัน" />
                    <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-1">
                      <select name="channel" defaultValue="LINE" className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-200">
                        <option value="LINE">LINE</option>
                        <option value="WhatsApp">WhatsApp</option>
                        <option value="Email">Email</option>
                        <option value="Other">อื่น ๆ</option>
                      </select>
                      <input name="acknowledged_date" type="date" defaultValue={todayInputValue()} className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-200" />
                      <input name="acknowledged_by" defaultValue={clientName || ""} className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-200" placeholder="ผู้ที่ตอบรับในแชท" />
                      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">
                        <Upload size={16} />
                        แคปหน้าจอแชท
                        <input name="evidence" type="file" accept="image/*" multiple disabled={photoSaving} className="sr-only" onChange={event => prepareAcknowledgement(event.currentTarget)} />
                      </label>
                      <textarea name="notes" rows={2} className="md:col-span-2 xl:col-span-1 rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-200" placeholder="หมายเหตุ เช่น ลูกค้าตอบว่า รับทราบตามเอกสาร" />
                    </div>
                    {photoTarget === "acknowledgement" && <div className="mt-3"><DefectPhotoProgress files={photoProgress} /></div>}
                    <button disabled={isPending || photoSaving} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60">
                      <ShieldCheck size={16} />
                      บันทึกลูกค้ารับทราบและล็อกเอกสาร
                    </button>
                  </form>
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 p-4">
                  <SectionHeader icon={ShieldCheck} title="หลักฐานรับทราบ" description="รอบที่ล็อกแล้วจะแสดงหลักฐานด้านขวา หากยังไม่มี PDF ให้ไปแท็บเอกสารก่อน" />
                  <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                    {locked ? "รอบตรวจนี้บันทึกการรับทราบแล้ว" : "ต้องออก PDF ก่อนจึงจะแนบหลักฐานรับทราบได้"}
                  </div>
                  {customerListAcknowledged && selectedRound?.acknowledged_by ? (
                    <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
                      รับทราบโดย {selectedRound.acknowledged_by} {selectedRound.acknowledged_date ? `เมื่อ ${selectedRound.acknowledged_date}` : ""}
                    </div>
                  ) : null}
                  {acknowledgementUrl ? (
                    <a href={acknowledgementUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">
                      <FileText size={16} />
                      เปิดลิงก์รับทราบ
                    </a>
                  ) : null}
                </div>
              )}

              <EvidenceList evidence={roundEvidence} />
            </div>
          )}

          {activeTab === "tracking" && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <FileCheck2 size={18} />
                    PDF รายงานติดตามการแก้ไข
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    สร้างรายงานติดตามล่าสุดจากสถานะ ผู้รับผิดชอบ บันทึกการแก้ไข และรูปก่อน/หลังแก้ ก่อนส่งให้ลูกค้ารับรองงานแก้ไข
                  </p>
                  {selectedRound?.tracking_pdf_url ? (
                    <a href={String(selectedRound.tracking_pdf_url)} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-2 text-xs font-bold text-blue-700 hover:text-blue-800">
                      <FileText size={14} />
                      เปิด PDF รายงานติดตามล่าสุด
                    </a>
                  ) : (
                    <p className="mt-2 text-xs font-bold text-slate-500">ยังไม่มี PDF รายงานติดตามล่าสุด</p>
                  )}
                  {selectedRound?.sent_to_customer_at ? (
                    <p className="mt-2 text-xs font-bold text-emerald-700">
                      ส่งให้ลูกค้ารับรองงานแก้ไขแล้ว: {new Date(String(selectedRound.sent_to_customer_at)).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" })}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row md:flex-col lg:flex-row">
                  <button
                    type="button"
                    onClick={() => startTransition(() => { issueTrackingPdf().catch((err) => setMessage(err instanceof Error ? err.message : "สร้าง PDF รายงานติดตามไม่สำเร็จ")); })}
                    disabled={!selectedRound?.pdf_url || roundItems.length === 0 || isPending}
                    title={!selectedRound?.pdf_url ? "ต้องออก PDF รายการ Defect ก่อน" : ""}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <FileCheck2 size={16} />
                    สร้าง PDF ติดตาม
                  </button>
                  <button
                    type="button"
                    onClick={() => startTransition(() => { sendCustomerApproval().catch((err) => setMessage(err instanceof Error ? err.message : "ส่ง LINE ไม่สำเร็จ")); })}
                    disabled={!selectedRound?.tracking_pdf_url || !readyForCustomerApproval || finalAccepted || isPending}
                    title={!selectedRound?.tracking_pdf_url ? "ต้องสร้าง PDF รายงานติดตามก่อน" : !readyForCustomerApproval ? "ต้องอัปเดต defect เป็นแก้เสร็จ/ผ่านครบก่อน" : ""}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <MessageSquareText size={16} />
                    ส่งให้ลูกค้ารับรองงานแก้ไข
                  </button>
                </div>
              </div>
              <TrackingList items={roundItems} isPending={isPending || photoSaving} photoTarget={photoTarget} photoProgress={photoProgress} onSubmit={(event) => void saveWithPhotos(event, "after")} onFilesChange={() => { pendingPhotos.current = null; }} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DefectList({ items, compact = false }: { items: DefectItem[]; compact?: boolean }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="border-b border-slate-100 p-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <AlertCircle size={18} className="text-red-600" />
          รายการ defect ในรอบนี้
        </div>
      </div>
      <ul className="divide-y divide-slate-100 md:hidden">
        {items.map((item) => (
          <li key={item.item_id} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 font-bold text-slate-900"><span className="mr-1.5 text-slate-400">#{item.item_no}</span>{item.zone || "-"}</div>
              <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClass(item.status)}`}>{statusLabel(item.status)}</span>
            </div>
            <p className="mt-1 break-words text-sm text-slate-700">{item.description || "-"}</p>
            {!compact && item.cause ? <p className="mt-1 text-xs text-slate-500">สาเหตุ: {item.cause}</p> : null}
            {!compact && item.remarks ? <p className="mt-1 text-xs text-slate-500">หมายเหตุ: {item.remarks}</p> : null}
            <p className="mt-2 text-xs text-slate-500">{item.discipline || "-"} · ก่อนแก้ {parsePhotoCount(item.before_photos_json)} รูป · หลังแก้ {parsePhotoCount(item.after_photos_json)} รูป</p>
          </li>
        ))}
        {items.length === 0 ? <li className="p-4"><EmptyState title="ยังไม่มีรายการ defect" description="เพิ่มรายการจากฟอร์มในแท็บรายการ Defect" /></li> : null}
      </ul>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th className="px-4 py-3 font-semibold">No.</th>
              <th className="px-4 py-3 font-semibold">พื้นที่ / รายการ</th>
              <th className="px-4 py-3 font-semibold">หมวด</th>
              <th className="px-4 py-3 font-semibold">รูป</th>
              <th className="px-4 py-3 font-semibold">สถานะ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => (
              <tr key={item.item_id} className="align-top">
                <td className="px-4 py-4 font-semibold text-slate-500">{item.item_no}</td>
                <td className="px-4 py-4">
                  <div className="font-bold text-slate-900">{item.zone || "-"}</div>
                  <div className="mt-1 text-slate-700">{item.description || "-"}</div>
                  {!compact && item.cause ? <div className="mt-1 text-xs text-slate-500">สาเหตุ: {item.cause}</div> : null}
                  {!compact && item.remarks ? <div className="mt-1 text-xs text-slate-500">หมายเหตุ: {item.remarks}</div> : null}
                </td>
                <td className="px-4 py-4 text-slate-600">{item.discipline || "-"}</td>
                <td className="px-4 py-4 text-xs text-slate-500">
                  ก่อนแก้ {parsePhotoCount(item.before_photos_json)} รูป<br />
                  หลังแก้ {parsePhotoCount(item.after_photos_json)} รูป
                </td>
                <td className="px-4 py-4">
                  <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClass(item.status)}`}>
                    {statusLabel(item.status)}
                  </span>
                </td>
              </tr>
            ))}
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10">
                  <EmptyState title="ยังไม่มีรายการ defect" description="เพิ่มรายการจากฟอร์มในแท็บรายการ Defect" />
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function EvidenceList({ evidence }: { evidence: DefectEvidence[] }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <SectionHeader icon={ShieldCheck} title="หลักฐานที่แนบแล้ว" description="ใช้เป็นหลักฐานว่าฝั่งวิศวกรได้รับข้อความรับทราบจากลูกค้า" />
      <div className="mt-4 grid gap-2">
        {evidence.length === 0 ? (
          <EmptyState title="ยังไม่มีหลักฐานรับทราบ" description="แนบรูปแชทหลังออก PDF แล้ว" />
        ) : evidence.map((item) => (
          <a key={item.evidence_id} href={String(item.file_url || "#")} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-200 p-3 text-sm hover:bg-slate-50">
            <div className="font-semibold text-slate-900">{item.file_name || "หลักฐาน"}</div>
            <div className="mt-1 text-xs text-slate-500">{item.channel || "-"} · {item.acknowledged_by || "-"} · {item.acknowledged_date || "-"}</div>
          </a>
        ))}
      </div>
    </div>
  );
}

function TrackingList({
  items,
  isPending,
  onSubmit,
  onFilesChange,
  photoTarget,
  photoProgress,
}: {
  items: DefectItem[];
  isPending: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onFilesChange: () => void;
  photoTarget: string;
  photoProgress: PhotoProgress[];
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="border-b border-slate-100 p-4">
        <SectionHeader icon={CheckCircle2} title="ติดตามการแก้ไข" description="อัปเดตสถานะ ผู้รับผิดชอบ และแนบรูปหลังแก้เป็นหลักฐานปิดงาน" />
      </div>
      {/* One row per item: stacked card on phones, three columns (item / status / update) from lg. */}
      <div className="hidden grid-cols-[minmax(0,1fr)_150px_400px] gap-4 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-500 lg:grid">
        <div>รายการ</div>
        <div>สถานะปัจจุบัน</div>
        <div>อัปเดตงานแก้ไข</div>
      </div>
      <div className="divide-y divide-slate-100">
        {items.map((item) => (
          <div key={item.item_id} className="grid gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_150px_400px] lg:gap-4">
            <div className="flex min-w-0 items-start justify-between gap-3 lg:block">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-400">#{item.item_no} · {item.zone || "-"}</div>
                <div className="mt-1 break-words font-bold text-slate-900">{item.description || "-"}</div>
                <div className="mt-1 text-xs text-slate-500">ผู้แก้ไข: {item.owner || "-"} · รูปหลังแก้ {parsePhotoCount(item.after_photos_json)} รูป</div>
              </div>
              <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold lg:hidden ${statusClass(item.status)}`}>
                {statusLabel(item.status)}
              </span>
            </div>
            <div className="hidden lg:block">
              <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClass(item.status)}`}>
                {statusLabel(item.status)}
              </span>
            </div>
            <form onSubmit={onSubmit} data-no-global-loading="true" className="grid min-w-0 gap-2 rounded-lg bg-slate-50 p-3 lg:bg-transparent lg:p-0">
              <input type="hidden" name="item_id" value={item.item_id} />
              <div className="grid grid-cols-2 gap-2">
                <select name="status" defaultValue={String(item.status || "open")} className="h-11 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-sm outline-none focus:ring-2 focus:ring-orange-200 lg:h-auto lg:py-1.5 lg:text-xs">
                  {Object.entries(ITEM_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                <input name="due_date" type="date" defaultValue={String(item.due_date || "")} className="h-11 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-sm outline-none focus:ring-2 focus:ring-orange-200 lg:h-auto lg:py-1.5 lg:text-xs" />
              </div>
              <input name="owner" defaultValue={String(item.owner || "")} className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-orange-200 lg:h-auto lg:px-2 lg:py-1.5 lg:text-xs" placeholder="ผู้แก้ไข" />
              <input name="repair_note" defaultValue={String(item.repair_note || "")} className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-orange-200 lg:h-auto lg:px-2 lg:py-1.5 lg:text-xs" placeholder="บันทึกการแก้ไข" />
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
                <label className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 lg:h-auto lg:py-1.5 lg:text-xs">
                  <Upload size={14} />
                  รูปหลังแก้
                  <input name="after_photos" type="file" accept="image/*" multiple disabled={isPending} className="sr-only" onChange={onFilesChange} />
                </label>
                <button disabled={isPending} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 lg:order-last lg:h-auto lg:py-1.5 lg:text-xs">
                  <CheckCircle2 size={14} />
                  บันทึก
                </button>
              </div>
              {photoTarget === item.item_id && <DefectPhotoProgress files={photoProgress} />}
            </form>
          </div>
        ))}
        {items.length === 0 ? (
          <div className="px-4 py-10">
            <EmptyState title="ยังไม่มีรายการให้ติดตาม" description="เพิ่ม defect ก่อน แล้วกลับมาปรับสถานะหลังเริ่มแก้ไข" />
          </div>
        ) : null}
      </div>
    </div>
  );
}
