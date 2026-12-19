export default function DashboardLoading() {
  return (
    <div role="status" aria-label="กำลังเตรียมหน้า" className="mx-auto w-full max-w-6xl space-y-5">
      <div aria-hidden="true" className="space-y-5 motion-safe:animate-pulse">
        <div className="h-8 w-56 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-28 rounded-2xl bg-slate-100 dark:bg-slate-900" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-slate-100 dark:bg-slate-900" />
      </div>
    </div>
  );
}
