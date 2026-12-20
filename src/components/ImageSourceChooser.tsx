"use client";

import { useEffect, useState } from "react";
import { Camera, Images, X } from "lucide-react";

/** Re-open the original input with the chosen source, then restore its attributes. */
function openFileInput(input: HTMLInputElement, mode: "camera" | "library") {
  const previousAccept = input.getAttribute("accept");
  const previousCapture = input.getAttribute("capture");
  if (mode === "camera") {
    input.setAttribute("capture", "environment");
    input.setAttribute("accept", "image/*");
  } else {
    input.removeAttribute("capture");
  }
  input.dataset.pmcSourcePicked = "1";
  input.click();
  window.setTimeout(() => {
    if (previousAccept === null) input.removeAttribute("accept"); else input.setAttribute("accept", previousAccept);
    if (previousCapture === null) input.removeAttribute("capture"); else input.setAttribute("capture", previousCapture);
    delete input.dataset.pmcSourcePicked;
  }, 1000);
}

/**
 * On touch devices, any file input that accepts images first asks "ถ่ายรูป" or "เลือกรูปภาพ".
 * It only adjusts the input's capture attribute and then opens the same input, so each form's
 * own name, multiple and onChange handling stay exactly as they were.
 * An input can opt out with data-no-source-sheet.
 */
export default function ImageSourceChooser() {
  const [target, setTarget] = useState<HTMLInputElement | null>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || input.type !== "file" || input.disabled) return;
      if (input.dataset.pmcSourcePicked === "1") {
        delete input.dataset.pmcSourcePicked;
        return;
      }
      if (input.hasAttribute("data-no-source-sheet")) return;
      if (!(input.getAttribute("accept") || "").toLowerCase().includes("image")) return;
      if (!window.matchMedia("(pointer: coarse)").matches) return;
      event.preventDefault();
      setTarget(input);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    if (!target) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setTarget(null); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [target]);

  if (!target) return null;

  const accept = target.getAttribute("accept") || "";
  const imagesOnly = accept.split(",").every((part) => part.trim().toLowerCase().startsWith("image"));

  const open = (mode: "camera" | "library") => {
    const input = target;
    setTarget(null);
    openFileInput(input, mode);
  };

  return (
    <div className="fixed inset-0 z-[100] print:hidden">
      <button type="button" aria-label="ยกเลิก" onClick={() => setTarget(null)} className="absolute inset-0 bg-gray-950/40" />
      <div role="dialog" aria-modal="true" aria-label="เลือกวิธีแนบรูป" className="absolute inset-x-0 bottom-0 rounded-t-3xl bg-surface p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] shadow-2xl">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" />
        <div className="mb-2 flex items-center justify-between">
          <p className="text-base font-bold text-ink">แนบรูปภาพ</p>
          <button type="button" onClick={() => setTarget(null)} aria-label="ยกเลิก" className="grid h-9 w-9 place-items-center rounded-xl text-ink-muted hover:bg-surface-muted"><X size={18} /></button>
        </div>
        <div className="space-y-1">
          <button type="button" onClick={() => open("camera")} className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 text-left hover:bg-surface-muted">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-orange-50 text-orange-600"><Camera size={22} /></span>
            <span><span className="block text-[15px] font-bold text-ink">ถ่ายรูป</span><span className="block text-xs text-ink-muted">เปิดกล้องแล้วถ่ายรูปหน้างาน</span></span>
          </button>
          <button type="button" onClick={() => open("library")} className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 text-left hover:bg-surface-muted">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-orange-50 text-orange-600"><Images size={22} /></span>
            <span><span className="block text-[15px] font-bold text-ink">{imagesOnly ? "เลือกรูปภาพ" : "เลือกรูปภาพหรือไฟล์"}</span><span className="block text-xs text-ink-muted">{imagesOnly ? "จากอัลบั้มในเครื่อง" : "จากอัลบั้มหรือไฟล์ในเครื่อง"}</span></span>
          </button>
        </div>
      </div>
    </div>
  );
}
