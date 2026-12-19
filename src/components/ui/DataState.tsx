import Link from "next/link";
import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";

type DataStateAction = { label: string; href?: string; onClick?: () => void };

type DataStateProps = {
  state: "loading" | "empty" | "error";
  title?: string;
  description?: ReactNode;
  action?: DataStateAction;
  icon?: ReactNode;
  compact?: boolean;
  /** Custom controls rendered under the message (e.g. a retry button with existing wording). */
  children?: ReactNode;
};

const DEFAULT_TITLES = {
  loading: "กำลังโหลดข้อมูล",
  empty: "ยังไม่มีข้อมูล",
  error: "โหลดข้อมูลไม่สำเร็จ",
};

/** One shared loading / empty / error block so pages never sit on an unexplained skeleton. */
export default function DataState({ state, title, description, action, icon, compact = false, children }: DataStateProps) {
  const tone = state === "error"
    ? "border-red-200 bg-red-50/60 text-red-700"
    : "border-line bg-surface text-ink-muted";
  const iconTone = state === "error" ? "bg-red-100 text-red-600" : "bg-surface-muted text-ink-muted";
  const defaultIcon = state === "loading"
    ? <span aria-hidden="true" className="h-6 w-6 animate-pulse rounded bg-slate-200" />
    : state === "error"
      ? <AlertTriangle size={22} />
      : <Inbox size={22} />;
  const actionClass = state === "error"
    ? "inline-flex items-center gap-2 rounded-xl border border-red-200 bg-surface px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50"
    : "inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2 text-sm font-bold text-white hover:bg-orange-700";

  return (
    <div
      role={state === "loading" ? "status" : undefined}
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-2 rounded-2xl border text-center ${compact ? "p-4" : "p-8"} ${tone}`}
    >
      <span className={`grid h-12 w-12 place-items-center rounded-2xl ${iconTone}`}>{icon || defaultIcon}</span>
      <p className="text-base font-bold text-ink">{title || DEFAULT_TITLES[state]}</p>
      {description ? <p className="max-w-md text-sm text-ink-muted">{description}</p> : null}
      {state === "loading" ? <div aria-hidden="true" className="w-full max-w-md space-y-2 motion-safe:animate-pulse"><div className="h-3 rounded bg-surface-muted" /><div className="h-3 w-3/4 rounded bg-surface-muted" /></div> : null}
      {action ? (
        action.href ? (
          <Link href={action.href} className={`mt-1 ${actionClass}`}>{action.label}</Link>
        ) : (
          <button type="button" onClick={action.onClick} className={`mt-1 ${actionClass}`}>
            {state === "error" ? <RefreshCw size={15} /> : null}
            {action.label}
          </button>
        )
      ) : null}
      {children}
    </div>
  );
}
