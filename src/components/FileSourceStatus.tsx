"use client";

import DataSkeleton from "./DataSkeleton";
import DataState from "./ui/DataState";

export default function FileSourceStatus({ label, loading, error, onRetry }: {
  label: string;
  loading: boolean;
  error?: string;
  onRetry: () => void;
}) {
  if (loading) return <DataSkeleton rows={1} label={`กำลังเตรียม${label}`} />;
  if (!error) return null;
  return <DataState state="error" title={`โหลด${label}ไม่สำเร็จ`} description={error} action={{ label: "ลองใหม่", onClick: onRetry }} compact />;
}
