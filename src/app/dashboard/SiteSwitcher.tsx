"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { ChevronDown } from "lucide-react";
import { fetcher } from "@/lib/fetcher";
import { siteHref } from "@/lib/siteNavigation";
import WorkspaceDialog from "@/components/ui/WorkspaceDialog";
import DataState from "@/components/ui/DataState";

export default function SiteSwitcher({ siteId, name, moduleTitle }: { siteId: string; name: string; moduleTitle: string }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { data, error, isLoading, mutate } = useSWR<{ data?: { project_id: string; name: string }[] }>(open ? "/api/projects?mode=basic" : null, fetcher, { revalidateOnFocus: false, dedupingInterval: 60_000 });
  const sites = (data?.data || []).filter(site => `${site.name} ${site.project_id}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <button type="button" onClick={() => setOpen(true)} aria-label="สลับไซต์งาน" className="min-w-0 flex-1 text-left md:hidden">
      <span className="flex items-center gap-1 text-sm font-bold text-gray-950"><span className="line-clamp-2">{name || siteId}</span><ChevronDown size={16} className="shrink-0" /></span>
      <span className="block text-xs text-gray-500">{moduleTitle}</span>
    </button>
    <WorkspaceDialog open={open} title="สลับไซต์งาน" onClose={() => setOpen(false)}>
      <input value={query} onChange={event => setQuery(event.target.value)} placeholder="ค้นหาชื่อหรือรหัสไซต์" aria-label="ค้นหาไซต์งาน" className="mb-3 w-full rounded-xl border border-gray-200 p-3 text-sm" />
      {isLoading ? <DataState state="loading" /> : error ? <DataState state="error" action={{ label: "ลองใหม่", onClick: () => { void mutate().catch(() => undefined); } }} /> : !sites.length ? <DataState state="empty" title="ไม่พบไซต์งาน" /> : <ul className="divide-y divide-gray-100">{sites.map(site => <li key={site.project_id}><Link href={siteHref(site.project_id)} onClick={() => setOpen(false)} aria-current={site.project_id === siteId ? "page" : undefined} className="block rounded-xl p-3 text-sm text-gray-900 hover:bg-orange-50"><span className="font-bold">{site.name}</span><span className="block text-xs text-gray-500">{site.project_id}</span></Link></li>)}</ul>}
    </WorkspaceDialog>
  </>;
}
