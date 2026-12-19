import type { ReactNode } from "react";

export type StatusTone = "gray" | "info" | "ok" | "warn" | "danger" | "brand";

const TONES: Record<StatusTone, string> = {
  gray: "bg-surface-muted text-ink-muted",
  info: "bg-blue-50 text-blue-700",
  ok: "bg-emerald-50 text-emerald-700",
  warn: "bg-amber-50 text-amber-800",
  danger: "bg-red-50 text-red-700",
  brand: "bg-orange-50 text-orange-700",
};

export default function StatusPill({ tone = "gray", icon, children, className = "" }: {
  tone?: StatusTone;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold leading-none ${TONES[tone]} ${className}`}>
      {icon}
      <span className="truncate">{children}</span>
    </span>
  );
}
