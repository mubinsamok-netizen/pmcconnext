"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, X } from "lucide-react";

export type AppSelectOption = { value: string; label: string };

/**
 * App-style select: a bottom sheet with large rows on phones, a dropdown list from md up.
 * Value/onChange work like a controlled <select>, so form state handling stays the same.
 */
export default function AppSelect({ value, onChange, options, label, placeholder = "เลือก", disabled = false, className = "" }: {
  value: string;
  onChange: (value: string) => void;
  options: AppSelectOption[];
  label: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [isPhone, setIsPhone] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    const phone = window.matchMedia("(max-width: 767px)").matches;
    const frame = window.requestAnimationFrame(() => setIsPhone(phone));
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    const onDown = (event: MouseEvent) => {
      if (!phone && rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
  };

  const list = (
    <ul id={listId} role="listbox" aria-label={label} className="space-y-1">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <li key={option.value || "__empty"} role="option" aria-selected={active}>
            <button
              type="button"
              onClick={() => choose(option.value)}
              className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-4 text-left text-[15px] md:min-h-10 md:text-sm ${
                active ? "bg-orange-50 font-bold text-orange-700" : "text-ink hover:bg-surface-muted"
              }`}
            >
              <span className={option.value ? "" : "text-ink-soft"}>{option.label}</span>
              {active ? <Check size={18} className="shrink-0" /> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`${label}: ${selected?.label || placeholder}`}
        onClick={() => setOpen((current) => !current)}
        className={`form-input flex items-center justify-between gap-2 bg-surface text-left disabled:opacity-60 ${className}`}
      >
        <span className={`truncate ${selected?.value ? "text-ink" : "text-ink-soft"}`}>{selected?.label || placeholder}</span>
        <ChevronDown size={18} className={`shrink-0 text-ink-soft transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && !isPhone && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-72 overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-xl">
          {list}
        </div>
      )}

      {open && isPhone && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[95]">
          <button type="button" aria-label="ปิด" onClick={() => setOpen(false)} className="absolute inset-0 bg-gray-950/40" />
          <div role="dialog" aria-modal="true" aria-label={label} className="absolute inset-x-0 bottom-0 max-h-[75dvh] overflow-y-auto rounded-t-3xl bg-surface p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] shadow-2xl">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" />
            <div className="mb-2 flex items-center justify-between">
              <p className="text-base font-bold text-ink">{label}</p>
              <button type="button" onClick={() => setOpen(false)} aria-label="ปิด" className="grid h-9 w-9 place-items-center rounded-xl text-ink-muted hover:bg-surface-muted"><X size={18} /></button>
            </div>
            {list}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
