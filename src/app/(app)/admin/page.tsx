"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Activity, AlertTriangle, ArrowRight, Cpu, FileCheck2, FileText, HardDrive, MessagesSquare, Users } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { BarList } from "@/components/ui/line-chart";
import { PageHeader, PageLoading, StatCard } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { ACTION_LABELS } from "@/lib/admin";
import type { ActivityLog } from "@/lib/types";
import { formatBytes, timeAgo } from "@/lib/utils";

interface Stats {
  total_students: number;
  active_students: number;
  total_papers: number;
  completed_analyses: number;
  processing_analyses: number;
  failed_analyses: number;
  defense_sessions: number;
  completed_sessions: number;
  storage_bytes: number;
  ai_reports: number;
  offline_reports: number;
  papers_by_category: { name: string; total: number }[];
  signups_by_month: { month: string; total: number }[];
}

export default function AdminDashboard() {
  const supabase = useSupabase();
  const { toast } = useToast();
  const [stats, setStats] = useState<Stats | null>(null);
  const [logs, setLogs] = useState<(ActivityLog & { profiles: { full_name: string } | null })[]>([]);

  useEffect(() => {
    supabase.rpc("get_admin_stats").then(({ data, error }) => {
      if (error) toast(error.message, "error");
      setStats(data as Stats);
    });
    supabase
      .from("activity_logs")
      .select("*, profiles(full_name)")
      .order("created_at", { ascending: false })
      .limit(8)
      .then(({ data }) => setLogs((data as typeof logs) ?? []));
  }, [supabase, toast]);

  if (!stats) return <PageLoading rows={2} />;

  return (
    <>
      <PageHeader title="Admin Dashboard" description="System-wide statistics. Students' research content is never shown here." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Registered students" value={stats.total_students} icon={Users} hint={`${stats.active_students} active`} />
        <StatCard label="Uploaded papers" value={stats.total_papers} icon={FileText} tone="info" hint={`${formatBytes(stats.storage_bytes)} stored`} />
        <StatCard
          label="Completed AI analyses"
          value={stats.completed_analyses}
          icon={FileCheck2}
          tone="success"
          hint={`${stats.ai_reports} by Claude · ${stats.offline_reports} offline`}
        />
        <StatCard
          label="Virtual defense sessions"
          value={stats.defense_sessions}
          icon={MessagesSquare}
          tone="accent"
          hint={`${stats.completed_sessions} completed`}
        />
      </div>

      {(stats.processing_analyses > 0 || stats.failed_analyses > 0) && (
        <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden />
          <span>
            {stats.processing_analyses} analysis{stats.processing_analyses === 1 ? "" : "es"} processing · {stats.failed_analyses} failed
          </span>
          <Link href="/admin/settings" className="ml-auto font-medium underline">
            AI service status
          </Link>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Papers by category" />
          <CardBody>
            <BarList items={stats.papers_by_category.map((c) => ({ label: c.name, value: c.total }))} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="New registrations" description="Last 6 months" />
          <CardBody>
            {stats.signups_by_month.length ? (
              <BarList
                items={stats.signups_by_month.map((m) => ({
                  label: new Date(m.month + "-01").toLocaleDateString("en-PH", { month: "long", year: "numeric" }),
                  value: m.total,
                }))}
              />
            ) : (
              <p className="text-sm text-slate-500">No registrations yet.</p>
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader
            title="Recent activity"
            action={<ButtonLink href="/admin/activity" variant="ghost" size="sm">All <ArrowRight className="h-4 w-4" aria-hidden /></ButtonLink>}
          />
          <ul className="divide-y divide-slate-100">
            {logs.map((l) => (
              <li key={l.id} className="flex gap-3 px-5 py-3 text-sm">
                <Activity className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" aria-hidden />
                <div className="min-w-0">
                  <p className="text-slate-800">
                    <span className="font-medium">{l.profiles?.full_name ?? "System / deleted account"}</span> · {ACTION_LABELS[l.action] ?? l.action}
                  </p>
                  <p className="text-xs text-slate-500">{timeAgo(l.created_at)}</p>
                </div>
              </li>
            ))}
            {logs.length === 0 && <li className="px-5 py-6 text-sm text-slate-500">No activity yet.</li>}
          </ul>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[
          { href: "/admin/users", label: "Manage users", icon: Users },
          { href: "/admin/settings", label: "Storage & AI status", icon: HardDrive },
          { href: "/admin/settings#ai", label: "System configuration", icon: Cpu },
        ].map((l) => (
          <Link key={l.label} href={l.href} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm font-medium text-slate-800 hover:border-brand-300 hover:bg-brand-50/40">
            <l.icon className="h-5 w-5 text-brand-600" aria-hidden /> {l.label}
            <ArrowRight className="ml-auto h-4 w-4 text-slate-500" aria-hidden />
          </Link>
        ))}
      </div>
    </>
  );
}
