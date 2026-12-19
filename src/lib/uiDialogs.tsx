"use client";

import { createRoot } from "react-dom/client";
import ConfirmDialog from "@/components/ConfirmDialog";

type ConfirmOptions = {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
};

/**
 * Promise-based replacement for window.confirm(): same yes/no result for the caller,
 * shown with the app's own dialog instead of the browser prompt.
 */
export function confirmAction({ title, message, confirmLabel = "ยืนยัน", cancelLabel = "ยกเลิก" }: ConfirmOptions): Promise<boolean> {
  if (typeof document === "undefined") return Promise.resolve(false);
  return new Promise((resolve) => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    let settled = false;
    const close = (value: boolean) => {
      if (settled) return;
      settled = true;
      root.unmount();
      host.remove();
      resolve(value);
    };
    root.render(
      <ConfirmDialog
        open
        title={title}
        message={message}
        confirmLabel={confirmLabel}
        cancelLabel={cancelLabel}
        onConfirm={() => close(true)}
        onCancel={() => close(false)}
      />
    );
  });
}

/** Non-blocking replacement for window.alert(): a short toast at the bottom of the screen. */
export function notify(message: string, tone: "error" | "info" = "error") {
  if (typeof document === "undefined") return;
  const toast = document.createElement("div");
  toast.setAttribute("role", tone === "error" ? "alert" : "status");
  toast.className = [
    "fixed inset-x-4 bottom-24 z-[90] mx-auto max-w-md rounded-2xl px-4 py-3 text-sm font-semibold shadow-lg md:bottom-6",
    tone === "error" ? "bg-red-600 text-white" : "bg-slate-900 text-white",
  ].join(" ");
  toast.textContent = message;
  document.body.appendChild(toast);
  window.setTimeout(() => toast.remove(), 6000);
  toast.addEventListener("click", () => toast.remove());
}
