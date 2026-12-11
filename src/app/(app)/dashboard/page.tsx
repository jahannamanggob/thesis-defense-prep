"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, FileCheck2, FileText, ListChecks, MessagesSquare, Sparkles, Trophy, Upload } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { useAuth } from "@/components/layout/auth-provider";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, PageHeader, PageLoading, ScoreRing, StatCard } from "@/components/ui/misc";
import { LineChart } from "@/components/ui/line-chart";
import { chapterById, PRIORITIES } from "@/lib/constants";
import type { PaperOverview, Recommendation, SessionSummary } from "@/lib/types";
import { formatDate, scoreBand } from "@/lib/utils";

interface Kpis {
  papers_count: number;
  analyses_count: number;
  sessions_count: number;
  pending_recommendations: number;
}

export default function DashboardPage() {
  const supabase = useSupabase();
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [papers, setPapers] = useState<PaperOverview[]>([]);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [recs, setRecs] = useState<Recommendation[]>([]);

  useEffect(() => {
    (async () => {
      const [k, p, s, r] = await Promise.all([
        supabase.from("v_student_dashboard").select("*").single(),
        supabase.from("v_paper_overview").select("*").order("updated_at", { ascending: false }).limit(4),
        supabase.from("v_session_summary").select("*").order("started_at", { ascending: false }).limit(10),
        supabase.from("v_paper_overview").select("latest_report_id").not("latest_report_id", "is", null),
      ]);
      // Top recommendations come only from each paper's latest report (re-analysis supersedes older ones).
      const latestIds = ((r.data ?? []) as { latest_report_id: string }[]).map((x) => x.latest_report_id);
      const recRes = latestIds.length
        ? await supabase.from("recommendations").select("*").in("report_id", latestIds).neq("status", "completed").limit(50)
        : { data: [] };
      setKpis(k.data as Kpis);
      setPapers((p.data as PaperOverview[]) ?? []);
      setSessions((s.data as SessionSummary[]) ?? []);
      const order = { high: 0, medium: 1, low: 2 };
      setRecs(((recRes.data as Recommendation[]) ?? []).sort((a, b) => order[a.priority] - order[b.priority]).slice(0, 5));
      setLoading(false);
    })();
  }, [supabase]);

  if (loading) return <PageLoading />;

  const completed = sessions.filter((s) => s.status === "completed" && s.average_score != null);
  const latestScore = completed[0]?.average_score ?? null;
  const latestAnalysis = papers.find((p) => p.latest_score != null)?.latest_score ?? null;
  const firstName = profile?.full_name.split(" ")[0] ?? "there";

  return (
    <>
      <PageHeader
        title={`Hello, ${firstName}`}
        description="Here's where your research and defense preparation stand today."
        actions={
          <>
            <ButtonLink href="/papers/new" variant="outline">
              <Upload className="h-4 w-4" aria-hidden /> Upload paper
            </ButtonLink>
            <ButtonLink href="/defense/new">
              <MessagesSquare className="h-4 w-4" aria-hidden /> Practice defense
            </ButtonLink>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Uploaded papers" value={kpis?.papers_count ?? 0} icon={FileText} />
        <StatCard label="Completed analyses" value={kpis?.analyses_count ?? 0} icon={FileCheck2} tone="success" />
        <StatCard label="Defense sessions" value={kpis?.sessions_count ?? 0} icon={MessagesSquare} tone="info" />
        <StatCard
          label="Pending recommendations"
          value={kpis?.pending_recommendations ?? 0}
          icon={ListChecks}
          tone="accent"
          hint={<Link href="/recommendations" className="font-medium text-brand-700 hover:underline">Review improvements →</Link>}
        />
      </div>

      {papers.length === 0 ? (
        <EmptyState
          className="mt-6"
          icon={Sparkles}
          title="Start by uploading your thesis or capstone paper"
          description="Upload a PDF or DOCX file. The analyzer will review it chapter by chapter and prepare panel questions based on its content."
          action={
            <ButtonLink href="/papers/new">
              <Upload className="h-4 w-4" aria-hidden /> Upload your first paper
            </ButtonLink>
          }
        />
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader
              title="Defense practice trend"
              description="Average score of your completed virtual panel sessions"
              action={<ButtonLink href="/history" variant="ghost" size="sm">Details <ArrowRight className="h-4 w-4" aria-hidden /></ButtonLink>}
            />
            <CardBody>
              {completed.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  Complete a virtual panel session to see your progress here.
                </p>
              ) : (
                <LineChart
                  label="Session scores over time"
                  points={[...completed].reverse().map((s, i) => ({ x: `#${i + 1}`, y: s.average_score ?? 0, caption: formatDate(s.started_at) }))}
                />
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Recent scores" />
            <CardBody className="grid grid-cols-2 gap-4 text-center">
              <div>
                <ScoreRing score={latestAnalysis} size={92} />
                <p className="mt-2 text-sm font-medium text-slate-700">Latest analysis</p>
                <Badge tone={scoreBand(latestAnalysis).tone} className="mt-1">{scoreBand(latestAnalysis).label}</Badge>
              </div>
              <div>
                <ScoreRing score={latestScore} size={92} />
                <p className="mt-2 text-sm font-medium text-slate-700">Last defense</p>
                <Badge tone={scoreBand(latestScore).tone} className="mt-1">{scoreBand(latestScore).label}</Badge>
              </div>
              <div className="col-span-2">
                <ButtonLink href="/readiness" variant="secondary" className="w-full">
                  <Trophy className="h-4 w-4" aria-hidden /> View readiness report
                </ButtonLink>
              </div>
            </CardBody>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader
              title="Recent papers"
              action={<ButtonLink href="/papers" variant="ghost" size="sm">All papers <ArrowRight className="h-4 w-4" aria-hidden /></ButtonLink>}
            />
            <ul className="divide-y divide-slate-100">
              {papers.map((p) => (
                <li key={p.id}>
                  <Link href={`/papers/${p.id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-slate-50">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-xs font-bold uppercase text-brand-700">
                      {p.file_type}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-slate-900">{p.title}</p>
                      <p className="truncate text-sm text-slate-500">
                        {p.category_name} · AY {p.academic_year}
                      </p>
                    </div>
                    <div className="hidden shrink-0 sm:block">
                      <StatusBadge status={p.status} />
                    </div>
                    {p.latest_score != null && (
                      <span className="shrink-0 text-lg font-semibold tabular-nums text-slate-900">{p.latest_score}</span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader
              title="Top recommendations"
              action={<ButtonLink href="/recommendations" variant="ghost" size="sm">All</ButtonLink>}
            />
            {recs.length === 0 ? (
              <CardBody>
                <p className="text-sm text-slate-500">No pending recommendations. Run an analysis to get suggestions.</p>
              </CardBody>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recs.map((r) => (
                  <li key={r.id} className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <Badge tone={PRIORITIES[r.priority].tone}>{r.priority}</Badge>
                      <span className="truncate text-xs text-slate-500">{chapterById(r.chapter_id)?.short}</span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-800">{r.title}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
