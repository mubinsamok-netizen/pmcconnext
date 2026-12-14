import type { ComponentType, ReactNode } from "react";

export type SitePageProject = {
  project_id: string;
  name: string;
  client?: string;
  status?: string;
};

export function SiteShell({
  eyebrow,
  title,
  description,
  icon: Icon,
  wide = false,
  hideHeader = false,
  children,
}: {
  project: SitePageProject;
  eyebrow: string;
  title: string;
  description: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  wide?: boolean;
  hideHeader?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={`${wide ? "max-w-[1680px]" : "max-w-6xl"} mx-auto min-w-0 space-y-4 sm:space-y-6`}>
      {!hideHeader && (
        // The top bar already shows site › module, so the page header stays short: icon, title, one line of help.
        <div className="schedule-screen-only flex items-start gap-3" data-eyebrow={eyebrow}>
          <span className="mt-0.5 hidden h-10 w-10 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-600 sm:grid">
            <Icon size={20} />
          </span>
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">{title}</h2>
            <p className="hidden text-sm text-gray-500 sm:block">{description}</p>
          </div>
        </div>
      )}

      {children || (
        <div className="schedule-screen-only bg-white rounded-2xl border border-dashed border-gray-200 p-10 text-center">
          <h3 className="font-bold text-gray-900">โครงหน้านี้พร้อมต่อรายละเอียด</h3>
          <p className="text-sm text-gray-500 mt-2">ตอนนี้เป็น placeholder เพื่อจัด navigation และ context ของไซต์ให้ครบก่อน</p>
        </div>
      )}
    </div>
  );
}
