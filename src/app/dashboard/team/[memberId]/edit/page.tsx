"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, Save } from "lucide-react";
import Link from "next/link";
import useSWR from "swr";
import { fetcher } from "@/lib/fetcher";
import { parseProjectIds } from "@/lib/projectIds";
import { getAppRole } from "@/lib/roles";

type Project = {
  project_id: string;
  name: string;
};

type TeamMember = {
  _rowIndex?: number;
  member_id: string;
  name: string;
  role?: string;
  email?: string;
  password?: string;
  phone?: string;
  project_ids?: string;
};

type ApiResponse<T> = {
  success: boolean;
  data: T[];
};

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "ไม่สามารถบันทึกข้อมูลพนักงานได้";
}

export default function EditTeamPage() {
  const router = useRouter();
  const params = useParams<{ memberId: string }>();
  const { data: session, status: sessionStatus } = useSession();
  const isAdmin = getAppRole(session?.user?.role) === "Admin";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState("");
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[] | null>(null);
  const { data: teamData, isLoading: teamLoading } = useSWR<ApiResponse<TeamMember>>(isAdmin ? "/api/team" : null, fetcher);
  const { data: projectsData, isLoading: projectsLoading } = useSWR<ApiResponse<Project>>(isAdmin ? "/api/projects?mode=basic" : null, fetcher);
  const projects = useMemo(() => projectsData?.data || [], [projectsData?.data]);
  const projectMap = useMemo(() => new Map(projects.map((project) => [project.project_id, project.name])), [projects]);

  const member = useMemo(() => {
    const decodedMemberId = decodeURIComponent(params.memberId);
    return (teamData?.data || []).find((item) => item.member_id === decodedMemberId);
  }, [params.memberId, teamData?.data]);

  const selectedProjects = useMemo(() => new Set(parseProjectIds(member?.project_ids)), [member?.project_ids]);

  useEffect(() => {
    if (sessionStatus !== "loading" && !isAdmin) {
      router.replace("/dashboard/projects");
    }
  }, [isAdmin, router, sessionStatus]);

  const effectiveSelectedProjectIds = selectedProjectIds ?? Array.from(selectedProjects);

  const toggleProject = (projectId: string, checked: boolean) => {
    setSelectedProjectIds((current) => {
      const base = current ?? Array.from(selectedProjects);
      if (checked) return base.includes(projectId) ? base : [...base, projectId];
      return base.filter((item) => item !== projectId);
    });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!member) return;

    setLoading(true);
    setError(null);

    const formData = new FormData(event.currentTarget);
    const roleValue = getAppRole(String(formData.get("role") || role || member.role || "Staff"));
    const data = {
      _rowIndex: member._rowIndex,
      member_id: member.member_id,
      ...Object.fromEntries(formData.entries()),
      project_ids: roleValue === "Admin" ? [] : effectiveSelectedProjectIds,
    };

    try {
      const res = await fetch("/api/team", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const result = await res.json();
        throw new Error(result.error || "Failed to update team member");
      }

      router.push("/dashboard/team");
      router.refresh();
    } catch (err: unknown) {
      setError(getErrorMessage(err));
      setLoading(false);
    }
  };

  if (sessionStatus === "loading" || !isAdmin) {
    return (
      <div className="max-w-2xl mx-auto rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500">
        กำลังตรวจสอบสิทธิ์...
      </div>
    );
  }

  if (teamLoading) {
    return (
      <div className="max-w-2xl mx-auto rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500">
        <span className="inline-block animate-spin text-xl">↻</span>
        <span className="ml-2">กำลังโหลดข้อมูลพนักงาน...</span>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <Link href="/dashboard/team" className="inline-flex items-center gap-2 text-sm font-semibold text-orange-600">
          <ArrowLeft size={16} />
          กลับไปหน้าพนักงาน
        </Link>
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500">
          ไม่พบพนักงานคนนี้ใน Master Sheet
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/dashboard/team" className="p-2 bg-white rounded-xl border border-slate-200 text-slate-500 hover:text-slate-900 transition">
          <ArrowLeft size={20} />
        </Link>
        <div>
          <h2 className="text-2xl font-bold text-slate-900">แก้ไขพนักงาน</h2>
          <p className="text-slate-500">อัปเดตข้อมูลพนักงานและสิทธิ์เข้าไซต์งานใน Master Sheet</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="p-4 bg-red-50 text-red-600 rounded-xl border border-red-100">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <Field label="ชื่อ-นามสกุล">
              <input name="name" required className="form-input" defaultValue={member.name} />
            </Field>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="อีเมล (สำหรับเข้าสู่ระบบ)">
                <input name="email" type="email" required className="form-input" defaultValue={member.email || ""} />
              </Field>

              <Field label="รหัสผ่าน (PIN)">
                <input name="password" type="text" className="form-input" defaultValue={member.password || ""} />
              </Field>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="เบอร์โทรศัพท์">
                <input name="phone" className="form-input" defaultValue={member.phone || ""} />
              </Field>

              <Field label="ตำแหน่ง (Role)">
                <select
                  name="role"
                  className="form-input bg-white"
                  value={role || getAppRole(member.role)}
                  onChange={(event) => setRole(event.target.value)}
                >
                  <option value="Engineer">Engineer</option>
                  <option value="Foreman">Foreman</option>
                  <option value="Project Manager">Project Manager</option>
                  <option value="Admin">Admin</option>
                  <option value="Staff">Staff</option>
                </select>
              </Field>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 p-4">
            <div className="mb-3">
              <h3 className="font-semibold text-slate-900">สิทธิ์เข้าถึงไซต์งาน</h3>
              <p className="text-sm text-slate-500">เลือกไซต์ที่พนักงานคนนี้รับผิดชอบ</p>
            </div>
            {getAppRole(role || member.role) === "Admin" ? (
              <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm font-semibold text-emerald-700">
                Admin เข้าได้ทุกไซต์โดยอัตโนมัติ ไม่ต้องเลือก project_ids
              </div>
            ) : projectsLoading ? (
              <div className="text-sm text-slate-500">กำลังโหลดไซต์งาน...</div>
            ) : projects.length === 0 ? (
              <div className="text-sm text-slate-400">ยังไม่มีไซต์งานใน Master Sheet</div>
            ) : (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-orange-700">
                  เลือกแล้ว {effectiveSelectedProjectIds.length} ไซต์
                </div>
                {effectiveSelectedProjectIds.length > 0 && (
                  <div className="flex flex-wrap gap-2 rounded-xl bg-orange-50 p-3">
                    {effectiveSelectedProjectIds.map((projectId) => (
                      <span key={projectId} className="inline-flex max-w-full items-center rounded-full bg-white px-2.5 py-1 text-xs font-bold text-orange-700 ring-1 ring-orange-200">
                        <span className="truncate">{projectMap.get(projectId) || projectId}</span>
                      </span>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {projects.map((project) => {
                    const selected = effectiveSelectedProjectIds.includes(project.project_id);

                    return (
                      <label
                        key={project.project_id}
                        className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition ${
                          selected
                            ? "border-orange-300 bg-orange-50"
                            : "border-slate-200 hover:border-orange-200"
                        }`}
                      >
                        <input
                          name="project_ids"
                          type="checkbox"
                          value={project.project_id}
                          checked={selected}
                          onChange={(event) => toggleProject(project.project_id, event.target.checked)}
                          className="h-4 w-4 accent-orange-600"
                        />
                        <span className="min-w-0">
                          <span className="block font-medium text-slate-800 truncate">{project.name}</span>
                          <span className="block text-xs text-slate-400">{project.project_id}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="pt-6 border-t border-slate-100 flex justify-end">
            <button
              disabled={loading}
              type="submit"
              className="flex items-center gap-2 px-6 py-3 bg-orange-600 text-white rounded-xl font-medium hover:bg-orange-700 transition disabled:opacity-70 disabled:cursor-wait"
            >
              {loading ? <span className="animate-spin text-xl">↻</span> : <Save size={20} />}
              {loading ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="space-y-2 block">
      <span className="text-sm font-semibold text-slate-700">{label}</span>
      {children}
    </label>
  );
}
