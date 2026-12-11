"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ListChecks } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { EmptyState, PageHeader, PageLoading, ProgressBar, Segmented, StatCard } from "@/components/ui/misc";
import { RecommendationItem } from "@/components/reports/recommendation-item";
import { CHAPTERS } from "@/lib/constants";
import type { Recommendation, RecStatus } from "@/lib/types";
import { CheckCircle2, Clock, Hourglass } from "lucide-react";

type Row = Recommendation & { analysis_reports: { id: string; created_at: string; paper_id: string; papers: { id: string; title: string } } };

/** AI-Powered Research Improvement: every recommendation from each paper's LATEST report. */
export default function RecommendationsPage() {
  const supabase = useSupabase();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<"all" | RecStatus>("all");
  const [paper, setPaper] = useState("");
  const [chapter, setChapter] = useState("");
  const [priority, setPriority] = useState("");

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("recommendations")
        .select("*, analysis_reports!inner(id, created_at, paper_id, status, papers(id, title))")
        .eq("analysis_reports.status", "completed");
      const all = (data as Row[]) ?? [];
      // keep only the latest report per paper
      const latest = new Map<string, { id: string; created_at: string }>();
      all.forEach((r) => {
        const cur = latest.get(r.analysis_reports.paper_id);
        if (!cur || cur.created_at < r.analysis_reports.created_at) latest.set(r.analysis_reports.paper_id, r.analysis_reports);
      });
      const order = { high: 0, medium: 1, low: 2 };
      setRows(
        all
          .filter((r) => latest.get(r.analysis_reports.paper_id)?.id === r.analysis_reports.id)
          .sort((a, b) => order[a.priority] - order[b.priority]),
      );
      setLoading(false);
    })();
  }, [supabase]);

  const papers = useMemo(() => [...new Map(rows.map((r) => [r.analysis_reports.papers.id, r.analysis_reports.papers])).values()], [rows]);
  const base = rows.filter(
    (r) => (!paper || r.analysis_reports.papers.id === paper) && (!chapter || String(r.chapter_id) === chapter) && (!priority || r.priority === priority),
  );
  const visible = base.filter((r) => status === "all" || r.status === status);
  const count = (s: RecStatus) => base.filter((r) => r.status === s).length;

  if (loading) return <PageLoading rows={3} />;

  return (
    <>
      <PageHeader
        title="Research Improvements"
        description="Suggestions from your latest analyses. Mark each one as you revise your paper."
      />
      {rows.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="No recommendations yet"
          description="Analyze a paper to receive specific suggestions for each chapter."
          action={<ButtonLink href="/papers">Go to my papers</ButtonLink>}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Pending" value={count("pending")} icon={Hourglass} tone="accent" />
            <StatCard label="In progress" value={count("in_progress")} icon={Clock} tone="info" />
            <StatCard label="Completed" value={count("completed")} icon={CheckCircle2} tone="success" />
          </div>
          <div className="mt-4">
            <ProgressBar value={base.length ? (count("completed") / base.length) * 100 : 0} label="Overall completion" />
          </div>

          <Card className="mt-6">
            <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
              <Segmented
                label="Filter by status"
                value={status}
                onChange={setStatus}
                options={[
                  { value: "all", label: "All", count: base.length },
                  { value: "pending", label: "Pending", count: count("pending") },
                  { value: "in_progress", label: "In progress", count: count("in_progress") },
                  { value: "completed", label: "Completed", count: count("completed") },
                ]}
              />
              <div className="grid gap-2 sm:grid-cols-3">
                <Select value={paper} onChange={(e) => setPaper(e.target.value)} aria-label="Filter by paper">
                  <option value="">All papers</option>
                  {papers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title.length > 40 ? p.title.slice(0, 40) + "…" : p.title}
                    </option>
                  ))}
                </Select>
                <Select value={chapter} onChange={(e) => setChapter(e.target.value)} aria-label="Filter by chapter">
                  <option value="">All chapters</option>
                  {CHAPTERS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.short}
                    </option>
                  ))}
                </Select>
                <Select value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="Filter by priority">
                  <option value="">All priorities</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </Select>
              </div>
            </div>
            {visible.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-slate-500">Nothing here — try another filter.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {visible.map((r) => (
                  <RecommendationItem
                    key={r.id}
                    rec={r}
                    onChange={(nr) => setRows((all) => all.map((x) => (x.id === nr.id ? { ...x, ...nr } : x)))}
                    context={
                      papers.length > 1 && (
                        <Link href={`/reports/${r.analysis_reports.id}`} className="truncate text-xs text-brand-700 hover:underline">
                          {r.analysis_reports.papers.title}
                        </Link>
                      )
                    }
                  />
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </>
  );
}
