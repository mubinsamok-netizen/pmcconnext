"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/fetcher";

type BasicProject = { project_id?: string; name?: string };

// Reuses the cached basic project list (same SWR key as the site list page).
export function useSiteName(siteId: string) {
  const { data } = useSWR<{ data?: BasicProject[] }>(siteId ? "/api/projects?mode=basic" : null, fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 60_000,
  });
  return data?.data?.find((project) => project.project_id === siteId)?.name || "";
}
