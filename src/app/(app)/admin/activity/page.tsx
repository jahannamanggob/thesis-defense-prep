"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, Search } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { ACTION_LABELS } from "@/lib/admin";
import type { ActivityLog } from "@/lib/types";
import { formatDate } from "@/lib/utils";

const PAGE = 25;
type Row = ActivityLog & { profiles: { full_name: string; email: string } | null };

const TONES: Record<string, "neutral" | "info" | "success" | "warning" | "danger" | "brand"> = {
  register: "brand",
  login: "neutral",
  paper_upload: "info",
  paper_replace: "info",
  paper_delete: "warning",
  analysis_completed: "success",
  analysis_failed: "danger",
  defense_completed: "success",
  role_change: "warning",
  account_status_change: "warning",
  settings_update: "brand",
};

/** System Activity Monitoring. Logs contain actions and IDs only — never document content. */
export default function ActivityPage() {
  const supabase = useSupabase();
  const { toast } = useToast();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [q, setQ] = useState("");
  const [userIds, setUserIds] = useState<string[] | null>(null);

  // Resolve the name/email search into user ids first
  useEffect(() => {
    const term = q.trim().replace(/[%,()]/g, "");
    if (!term) {
      setUserIds(null);
      return;
    }
    const t = setTimeout(async () => {
      const { data } = await supabase.from("profiles").select("id").or(`full_name.ilike.%${term}%,email.ilike.%${term}%`).limit(200);
      setUserIds((data ?? []).map((d) => d.id));
    }, 300);
    return () => clearTimeout(t);
  }, [q, supabase]);

  const load = useCallback(
    async (offset = 0) => {
      if (userIds && userIds.length === 0) {
        setRows([]);
        setMore(false);
        setLoading(false);
        return;
      }
      let query = supabase
        .from("activity_logs")
        .select("*, profiles(full_name, email)")
        .order("created_at", { ascending: false })
        .range(offset, offset + PAGE - 1);
      if (action) query = query.eq("action", action);
      if (from) query = query.gte("created_at", new Date(from).toISOString());
      if (to) query = query.lt("created_at", new Date(new Date(to).getTime() + 86400000).toISOString());
      if (userIds) query = query.in("user_id", userIds);
      const { data, error } = await query;
      if (error) toast(error.message, "error");
      const list = (data as Row[]) ?? [];
      setRows((r) => (offset ? [...r, ...list] : list));
      setMore(list.length === PAGE);
      setLoading(false);
    },
    [supabase, action, from, to, userIds, toast],
  );

  useEffect(() => {
    load(0);
  }, [load]);

  return (
    <>
      <PageHeader
        title="Activity Logs"
        description="Registrations, logins, uploads, and completed analyses. Research content is never recorded."
      />
      <Card className="mb-4 p-3">
        <div className="grid gap-3 md:grid-cols-[1fr_auto_auto_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden />
            <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by user name or email…" className="pl-9" aria-label="Search by user" />
          </div>
          <Select value={action} onChange={(e) => setAction(e.target.value)} aria-label="Filter by activity">
            <option value="">All activities</option>
            {Object.entries(ACTION_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </Select>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
        </div>
      </Card>

      {loading ? (
        <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : rows.length === 0 ? (
        <EmptyState icon={Activity} title="No activity found" description="Try different filters." />
      ) : (
        <Card className="overflow-hidden">
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">When</th>
                  <th scope="col" className="px-3 py-3 font-medium">User</th>
                  <th scope="col" className="px-3 py-3 font-medium">Activity</th>
                  <th scope="col" className="px-5 py-3 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600">{formatDate(r.created_at, true)}</td>
                    <td className="px-3 py-3">
                      <span className="block font-medium text-slate-900">{r.profiles?.full_name ?? "System / deleted account"}</span>
                      <span className="block text-xs text-slate-500">{r.profiles?.email}</span>
                    </td>
                    <td className="px-3 py-3"><Badge tone={TONES[r.action] ?? "neutral"}>{ACTION_LABELS[r.action] ?? r.action}</Badge></td>
                    <td className="px-5 py-3 text-slate-600">{r.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {more && (
            <div className="border-t border-slate-100 p-3 text-center">
              <Button variant="outline" size="sm" onClick={() => load(rows.length)}>Load more</Button>
            </div>
          )}
        </Card>
      )}
    </>
  );
}
