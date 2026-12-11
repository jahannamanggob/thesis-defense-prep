"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Award, FileCheck2, History, MessagesSquare, Repeat, TrendingUp } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { BarList, LineChart } from "@/components/ui/line-chart";
import { EmptyState, PageHeader, PageLoading, StatCard } from "@/components/ui/misc";
import { chapterById, FINDING_TYPES } from "@/lib/constants";
import type { FindingType, SessionSummary } from "@/lib/types";
import { formatDate, scoreBand } from "@/lib/utils";

interface ReportRow {
  id: string;
  overall_score: number | null;
  engine: string;
  completed_at: string;
  papers: { id: string; title: string };
}

/** Performance Tracking & History — progress across reports and practice sessions. */
export default function HistoryPage() {
  const supabase = useSupabase();
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [findings, setFindings] = useState<{ finding_type: FindingType; chapter_id: number; title: string }[]>([]);
  const [answers, setAnswers] = useState<{ label: string; total: number }[]>([]);
  const [paper, setPaper] = useState("");

  useEffect(() => {
    (async () => {
      const [s, r, f, a] = await Promise.all([
        supabase.from("v_session_summary").select("*").order("started_at", { ascending: true }),
        supabase.from("analysis_reports").select("id, overall_score, engine, completed_at, papers(id, title)").eq("status", "completed").order("completed_at", { ascending: false }),
        supabase.from("analysis_findings").select("finding_type, chapter_id, title").neq("finding_type", "strength"),
        supabase.from("defense_questions").select("focus_area, chapter_id, defense_answers(relevance_score, accuracy_score, clarity_score, completeness_score)"),
      ]);
      setSessions((s.data as SessionSummary[]) ?? []);
      setReports((r.data as unknown as ReportRow[]) ?? []);
      setFindings((f.data as typeof findings) ?? []);
      setAnswers(
        (a.data ?? [])
          .map((q) => {
            const ans = (Array.isArray(q.defense_answers) ? q.defense_answers[0] : q.defense_answers) as
              | { relevance_score: number; accuracy_score: number; clarity_score: number; completeness_score: number }
              | undefined;
            if (!ans) return null;
            return {
              label: q.focus_area || chapterById(q.chapter_id)?.short || "General",
              total: ans.relevance_score + ans.accuracy_score + ans.clarity_score + ans.completeness_score,
            };
          })
          .filter((x): x is { label: string; total: number } => !!x),
      );
      setLoading(false);
    })();
  }, [supabase]);

  const papers = useMemo(() => [...new Map(sessions.map((s) => [s.paper_id, s.paper_title])).entries()], [sessions]);
  const completed = sessions.filter((s) => s.status === "completed" && s.average_score != null && (!paper || s.paper_id === paper));

  if (loading) return <PageLoading rows={3} />;
  if (!sessions.length && !reports.length) {
    return (
      <>
        <PageHeader title="Performance & History" />
        <EmptyState icon={History} title="Nothing to track yet" description="Your analysis reports and defense sessions will appear here." action={<ButtonLink href="/papers/new">Upload a paper</ButtonLink>} />
      </>
    );
  }

  const scores = completed.map((s) => s.average_score as number);
  const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
  const best = scores.length ? Math.max(...scores) : null;
  const improvement = scores.length >= 2 ? scores[scores.length - 1] - scores[0] : null;
  const crit = (k: "relevance_pct" | "accuracy_pct" | "clarity_pct" | "completeness_pct") =>
    completed.length ? Math.round(completed.reduce((a, s) => a + (s[k] ?? 0), 0) / completed.length) : 0;

  // Recurring weaknesses: finding types and chapters that keep appearing across reports
  const typeCounts = new Map<string, number>();
  findings.forEach((f) => typeCounts.set(FINDING_TYPES[f.finding_type].label, (typeCounts.get(FINDING_TYPES[f.finding_type].label) ?? 0) + 1));
  const chapterCounts = new Map<string, number>();
  findings.forEach((f) => {
    const c = chapterById(f.chapter_id)?.short ?? "Other";
    chapterCounts.set(c, (chapterCounts.get(c) ?? 0) + 1);
  });
  const topicMap = new Map<string, number[]>();
  answers.forEach((a) => topicMap.set(a.label, [...(topicMap.get(a.label) ?? []), a.total]));
  const weakTopics = [...topicMap.entries()]
    .map(([label, v]) => ({ label, value: Math.round(v.reduce((a, b) => a + b, 0) / v.length), n: v.length }))
    .filter((t) => t.value < 75)
    .sort((a, b) => a.value - b.value)
    .slice(0, 6);

  return (
    <>
      <PageHeader
        title="Performance & History"
        description="Review past reports and practice sessions, and see how you are improving."
        actions={
          papers.length > 1 && (
            <Select value={paper} onChange={(e) => setPaper(e.target.value)} aria-label="Filter by paper" className="w-64 max-w-full">
              <option value="">All papers</option>
              {papers.map(([id, title]) => (
                <option key={id} value={id}>
                  {title.length > 50 ? title.slice(0, 50) + "…" : title}
                </option>
              ))}
            </Select>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Completed sessions" value={completed.length} icon={MessagesSquare} />
        <StatCard label="Average score" value={avg ?? "—"} icon={TrendingUp} tone="info" />
        <StatCard label="Best score" value={best ?? "—"} icon={Award} tone="accent" />
        <StatCard
          label="Change since first session"
          value={improvement == null ? "—" : `${improvement > 0 ? "+" : ""}${improvement}`}
          icon={Repeat}
          tone={improvement != null && improvement < 0 ? "danger" : "success"}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Score progress" description="Average answer score per completed session" />
          <CardBody>
            {completed.length ? (
              <LineChart label="Defense session scores" points={completed.map((s, i) => ({ x: `#${i + 1}`, y: s.average_score ?? 0, caption: `${formatDate(s.started_at)} (${s.difficulty})` }))} />
            ) : (
              <p className="py-10 text-center text-sm text-slate-500">Complete a session to start tracking your progress.</p>
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Answer quality" description="Average across sessions" />
          <CardBody>
            <BarList
              max={100}
              items={[
                { label: "Relevance", value: crit("relevance_pct"), suffix: "%" },
                { label: "Accuracy", value: crit("accuracy_pct"), suffix: "%" },
                { label: "Clarity", value: crit("clarity_pct"), suffix: "%" },
                { label: "Completeness", value: crit("completeness_pct"), suffix: "%" },
              ]}
            />
          </CardBody>
        </Card>
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Recurring weaknesses</h2>
      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader title="Issue types in your papers" />
          <CardBody>
            {typeCounts.size ? <BarList items={[...typeCounts.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }))} /> : <p className="text-sm text-slate-500">No issues recorded.</p>}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Chapters with most issues" />
          <CardBody>
            {chapterCounts.size ? <BarList items={[...chapterCounts.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }))} /> : <p className="text-sm text-slate-500">No issues recorded.</p>}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Weakest defense topics" />
          <CardBody>
            {weakTopics.length ? (
              <BarList max={100} items={weakTopics.map((t) => ({ label: `${t.label} (${t.n}×)`, value: t.value }))} />
            ) : (
              <p className="text-sm text-slate-500">No consistently weak topics. Nice!</p>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Analysis reports" />
          {reports.length === 0 ? (
            <CardBody><p className="text-sm text-slate-500">No reports yet.</p></CardBody>
          ) : (
            <ul className="divide-y divide-slate-100">
              {reports.filter((r) => !paper || r.papers.id === paper).map((r) => (
                <li key={r.id}>
                  <Link href={`/reports/${r.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                    <FileCheck2 className="h-5 w-5 shrink-0 text-brand-500" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-800">{r.papers.title}</span>
                      <span className="text-xs text-slate-500">{formatDate(r.completed_at, true)}</span>
                    </span>
                    <Badge tone={scoreBand(r.overall_score).tone}>{r.overall_score}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="Defense sessions" />
          {sessions.length === 0 ? (
            <CardBody><p className="text-sm text-slate-500">No sessions yet.</p></CardBody>
          ) : (
            <ul className="divide-y divide-slate-100">
              {[...sessions].reverse().filter((s) => !paper || s.paper_id === paper).map((s) => (
                <li key={s.session_id}>
                  <Link href={`/defense/${s.session_id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                    <MessagesSquare className="h-5 w-5 shrink-0 text-brand-500" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-800">{s.paper_title}</span>
                      <span className="text-xs capitalize text-slate-500">{s.difficulty} · {formatDate(s.started_at, true)}</span>
                    </span>
                    {s.status === "completed" ? <Badge tone={scoreBand(s.average_score).tone}>{s.average_score ?? "—"}</Badge> : <StatusBadge status={s.status} />}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
