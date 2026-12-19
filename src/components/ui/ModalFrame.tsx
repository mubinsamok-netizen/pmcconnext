"use client";

import { useEffect, type ReactNode } from "react";

/**
 * Shared modal frame: same backdrop everywhere, a bottom sheet on phones and a centered card from sm up.
 * It only frames existing content; closing stays with the content's own buttons so behaviour is unchanged.
 */
export default function ModalFrame({ label, width = "max-w-xl", children }: {
  label: string;
  width?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 backdrop-blur-sm sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`max-h-[92dvh] w-full ${width} overflow-y-auto rounded-t-2xl bg-surface shadow-2xl sm:max-h-[90vh] sm:rounded-2xl`}
      >
        {children}
      </div>
    </div>
  );
}
