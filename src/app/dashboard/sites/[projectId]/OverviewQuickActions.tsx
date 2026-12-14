import Link from "next/link";
import { Bug, Camera, FileText, NotebookPen } from "lucide-react";
import CustomerPortalShareButton from "@/components/CustomerPortalShareButton";

/** Field shortcuts kept on the first screen so site staff reach a form in one tap. */
export default function OverviewQuickActions({ projectId, isForeman }: { projectId: string; isForeman: boolean }) {
  const base = `/dashboard/sites/${encodeURIComponent(projectId)}`;
  const actions = [
    { label: "กรอกรายงานวันนี้", href: `${base}/reports?tab=form`, icon: FileText, primary: true },
    { label: "รูปภาพและไฟล์", href: `${base}/files`, icon: Camera },
    { label: "บันทึกหน้างาน", href: `${base}/notes`, icon: NotebookPen },
    ...(isForeman ? [] : [{ label: "Defect", href: `${base}/defects`, icon: Bug }]),
  ];
  return (
    <section aria-label="ทางลัดหน้างาน" className="space-y-3">
      <div className="grid grid-cols-4 gap-2 sm:flex sm:flex-wrap">
        {actions.map(({ label, href, icon: Icon, primary }) => (
          <Link
            key={label}
            href={href}
            className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center text-xs font-bold transition sm:flex-row sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm ${
              primary
                ? "border-orange-600 bg-orange-600 text-white hover:bg-orange-700"
                : "border-gray-200 bg-white text-gray-800 hover:border-orange-200 hover:text-orange-700"
            }`}
          >
            <Icon size={20} className="shrink-0" />
            <span className="leading-tight">{label}</span>
          </Link>
        ))}
      </div>
      {!isForeman ? (
        <div className="md:hidden">
          <CustomerPortalShareButton projectId={projectId} />
        </div>
      ) : null}
    </section>
  );
}
