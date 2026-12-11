"use client";

import { useCallback, useEffect, useState } from "react";
import { Search, ShieldCheck, UserCheck, UserX, Users } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { useAuth } from "@/components/layout/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/misc";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import type { Profile } from "@/lib/types";
import { formatBytes, formatDate, initials } from "@/lib/utils";

type Action = { kind: "status" | "role"; user: Profile } | null;

export default function AdminUsersPage() {
  const supabase = useSupabase();
  const { profile: me } = useAuth();
  const { toast } = useToast();
  const [users, setUsers] = useState<Profile[]>([]);
  const [usage, setUsage] = useState<Record<string, { file_count: number; total_bytes: number }>>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [action, setAction] = useState<Action>(null);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<Profile | null>(null);

  const load = useCallback(async () => {
    let query = supabase.from("profiles").select("*").order("created_at", { ascending: false });
    const term = q.trim().replace(/[%,()]/g, "");
    if (term) query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%,student_number.ilike.%${term}%,program.ilike.%${term}%`);
    if (role) query = query.eq("role", role);
    if (status) query = query.eq("is_active", status === "active");
    const { data, error } = await query;
    if (error) toast(error.message, "error");
    setUsers((data as Profile[]) ?? []);
    setLoading(false);
  }, [supabase, q, role, status, toast]);

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    supabase
      .from("v_storage_usage")
      .select("*")
      .then(({ data }) => setUsage(Object.fromEntries((data ?? []).map((u) => [u.user_id, u]))));
  }, [supabase]);

  async function confirm() {
    if (!action) return;
    setBusy(true);
    const update =
      action.kind === "status" ? { is_active: !action.user.is_active } : { role: action.user.role === "admin" ? "student" : "admin" };
    const { error } = await supabase.from("profiles").update(update).eq("id", action.user.id);
    setBusy(false);
    if (error) return toast(error.message, "error");
    toast(
      action.kind === "status"
        ? `${action.user.full_name} was ${action.user.is_active ? "deactivated" : "activated"}.`
        : `${action.user.full_name} is now ${action.user.role === "admin" ? "a student" : "an admin"}.`,
    );
    setAction(null);
    load();
  }

  return (
    <>
      <PageHeader title="User Management" description="Search, filter, activate or deactivate accounts, and manage roles." />
      <Card className="mb-4 p-3">
        <div className="grid gap-3 md:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden />
            <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, student no., program…" className="pl-9" aria-label="Search users" />
          </div>
          <Select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filter by role">
            <option value="">All roles</option>
            <option value="student">Students</option>
            <option value="admin">Admins</option>
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </div>
      </Card>

      {loading ? (
        <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : users.length === 0 ? (
        <EmptyState icon={Users} title="No users found" description="Try another search or filter." />
      ) : (
        <Card className="overflow-hidden">
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">User</th>
                  <th scope="col" className="px-3 py-3 font-medium">Program</th>
                  <th scope="col" className="px-3 py-3 font-medium">Role</th>
                  <th scope="col" className="px-3 py-3 font-medium">Status</th>
                  <th scope="col" className="px-3 py-3 font-medium">Joined</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3">
                      <button onClick={() => setViewing(u)} className="flex items-center gap-3 text-left">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-800">{initials(u.full_name)}</span>
                        <span className="min-w-0">
                          <span className="block font-medium text-slate-900 hover:underline">{u.full_name}{u.id === me?.id && " (you)"}</span>
                          <span className="block text-xs text-slate-500">{u.email}</span>
                        </span>
                      </button>
                    </td>
                    <td className="px-3 py-3 text-slate-600">{u.program ?? "—"}</td>
                    <td className="px-3 py-3"><Badge tone={u.role === "admin" ? "brand" : "neutral"} className="capitalize">{u.role}</Badge></td>
                    <td className="px-3 py-3"><Badge tone={u.is_active ? "success" : "danger"}>{u.is_active ? "Active" : "Inactive"}</Badge></td>
                    <td className="px-3 py-3 text-slate-600">{formatDate(u.created_at)}</td>
                    <td className="px-5 py-3">
                      {u.id !== me?.id && (
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" onClick={() => setAction({ kind: "role", user: u })} title={u.role === "admin" ? "Make student" : "Make admin"}>
                            <ShieldCheck className="h-4 w-4" aria-hidden />
                            <span className="sr-only sm:not-sr-only">{u.role === "admin" ? "Make student" : "Make admin"}</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className={u.is_active ? "text-red-600 hover:bg-red-50" : "text-emerald-700 hover:bg-emerald-50"}
                            onClick={() => setAction({ kind: "status", user: u })}
                          >
                            {u.is_active ? <UserX className="h-4 w-4" aria-hidden /> : <UserCheck className="h-4 w-4" aria-hidden />}
                            <span className="sr-only sm:not-sr-only">{u.is_active ? "Deactivate" : "Activate"}</span>
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">{users.length} user{users.length === 1 ? "" : "s"}</p>
        </Card>
      )}

      <ConfirmDialog
        open={!!action}
        onClose={() => setAction(null)}
        onConfirm={confirm}
        loading={busy}
        tone={action?.kind === "status" && action.user.is_active ? "danger" : "primary"}
        title={
          action?.kind === "status"
            ? `${action.user.is_active ? "Deactivate" : "Activate"} this account?`
            : `Change role to ${action?.user.role === "admin" ? "student" : "admin"}?`
        }
        message={
          action?.kind === "status"
            ? action.user.is_active
              ? `${action.user.full_name} will be signed out and won't be able to log in until reactivated. Their data is kept.`
              : `${action?.user.full_name} will be able to sign in again.`
            : action?.user.role === "admin"
              ? `${action?.user.full_name} will lose access to the admin pages.`
              : `${action?.user.full_name} will be able to manage users, categories, and system settings.`
        }
        confirmLabel={action?.kind === "status" ? (action.user.is_active ? "Deactivate" : "Activate") : "Change role"}
      />

      <Modal open={!!viewing} onClose={() => setViewing(null)} title={viewing?.full_name ?? ""} description={viewing?.email}>
        {viewing && (
          <dl className="grid grid-cols-2 gap-4 text-sm">
            {[
              ["Student number", viewing.student_number ?? "—"],
              ["Program", viewing.program ?? "—"],
              ["Institution", viewing.institution ?? "—"],
              ["Role", viewing.role],
              ["Status", viewing.is_active ? "Active" : "Inactive"],
              ["Joined", formatDate(viewing.created_at)],
              ["Uploaded papers", String(usage[viewing.id]?.file_count ?? 0)],
              ["Storage used", formatBytes(usage[viewing.id]?.total_bytes ?? 0)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-slate-500">{k}</dt>
                <dd className="font-medium capitalize text-slate-900">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </Modal>
    </>
  );
}
