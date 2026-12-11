"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, BookOpen, CheckCircle2, ClipboardCheck, ListOrdered, Printer, Target } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { EmptyState, PageHeader, PageLoading, ProgressBar, ScoreRing } from "@/components/ui/misc";
import { chapterById, PRIORITIES } from "@/lib/constants";
import type { ChapterScore, Finding, Recommendation } from "@/lib/types";
import { formatDate } from "@/lib/utils";

interface Readiness {
  paperTitle: string;
  reportId: string | null;
  analysisScore: number | null;
  defenseScore: number | null;
  sessionsCount: number;
  recCompletion: number | null;
  score: number | null;
  strengths: Finding[];
  chapters: (ChapterScore & { issues: number })[];
  topics: { label: string; score: number; count: number }[];
  weakestCriterion: { label: string; pct: number } | null;
  improvements: Recommendation[];
  generatedAt: string;
}

/** Research Readiness Assessment — combines the latest analysis with defense practice results. */
export default function ReadinessPage() {
  const supabase = useSupabase();
  const [papers, setPapers] = useState<{ id: string; title: string }[] | null>(null);
  const [paperId, setPaperId] = useState("");
  const [data, setData] = useState<Readiness | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase
      .from("papers")
      .select("id, title")
      .order("updated_at", { ascending: false })
      .then(({ data }) => {
        setPapers(data ?? []);
        if (data?.[0]) setPaperId(data[0].id);
      });
  }, [supabase]);

  const build = useCallback(async () => {
    if (!paperId || !papers) return;
    setLoading(true);
    const paperTitle = papers.find((p) => p.id === paperId)?.title ?? "";

    const { data: report } = await supabase
      .from("analysis_reports")
      .select("id, overall_score")
      .eq("paper_id", paperId)
      .eq("status", "completed")
      .order("completed_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const [scoresRes, findingsRes, recsRes, sessionsRes] = await Promise.all([
      report ? supabase.from("report_chapter_scores").select("*").eq("report_id", report.id) : Promise.resolve({ data: [] }),
      report ? supabase.from("analysis_findings").select("*").eq("report_id", report.id) : Promise.resolve({ data: [] }),
      report ? supabase.from("recommendations").select("*").eq("report_id", report.id) : Promise.resolve({ data: [] }),
      supabase.from("v_session_summary").select("*").eq("paper_id", paperId).eq("status", "completed").order("completed_at", { ascending: false }),
    ]);
    const findings = (findingsRes.data as Finding[]) ?? [];
    const recs = (recsRes.data as Recommendation[]) ?? [];
    const sessions = (sessionsRes.data ?? []) as { session_id: string; average_score: number | null; relevance_pct: number; accuracy_pct: number; clarity_pct: number; completeness_pct: number }[];
    const scored = sessions.filter((s) => s.average_score != null);
    const recent = scored.slice(0, 3);
    const defenseScore = recent.length ? Math.round(recent.reduce((a, s) => a + (s.average_score ?? 0), 0) / recent.length) : null;

    // Topics needing preparation: low-scoring answers grouped by focus area / chapter
    let topics: Readiness["topics"] = [];
    let weakestCriterion: Readiness["weakestCriterion"] = null;
    if (recent.length) {
      const { data: rows } = await supabase
        .from("defense_questions")
        .select("focus_area, chapter_id, defense_answers(relevance_score, accuracy_score, clarity_score, completeness_score)")
        .in("session_id", recent.map((s) => s.session_id));
      const groups = new Map<string, number[]>();
      (rows ?? []).forEach((r) => {
        const a = (Array.isArray(r.defense_answers) ? r.defense_answers[0] : r.defense_answers) as
          | { relevance_score: number; accuracy_score: number; clarity_score: number; completeness_score: number }
          | undefined;
        if (!a) return;
        const label = r.focus_area || chapterById(r.chapter_id)?.short || "General";
        const total = a.relevance_score + a.accuracy_score + a.clarity_score + a.completeness_score;
        groups.set(label, [...(groups.get(label) ?? []), total]);
      });
      topics = [...groups.entries()]
        .map(([label, v]) => ({ label, score: Math.round(v.reduce((a, b) => a + b, 0) / v.length), count: v.length }))
        .filter((t) => t.score < 75)
        .sort((a, b) => a.score - b.score)
        .slice(0, 8);
      const crit = (["relevance", "accuracy", "clarity", "completeness"] as const).map((c) => ({
        label: c[0].toUpperCase() + c.slice(1),
        pct: Math.round(recent.reduce((a, s) => a + (s[`${c}_pct`] ?? 0), 0) / recent.length),
      }));
      weakestCriterion = crit.sort((a, b) => a.pct - b.pct)[0];
    }

    const recCompletion = recs.length ? Math.round((recs.filter((r) => r.status === "completed").length / recs.length) * 100) : null;
    const parts: [number | null, number][] = [
      [report?.overall_score ?? null, 0.45],
      [defenseScore, 0.4],
      [recCompletion, 0.15],
    ];
    const present = parts.filter(([v]) => v != null) as [number, number][];
    const weight = present.reduce((a, [, w]) => a + w, 0);
    const score = present.length ? Math.round(present.reduce((a, [v, w]) => a + v * w, 0) / weight) : null;

    const issuesBy = (chapterId: number) => findings.filter((f) => f.chapter_id === chapterId && f.finding_type !== "strength" && f.severity !== "low").length;
    const order = { high: 0, medium: 1, low: 2 };

    setData({
      paperTitle,
      reportId: report?.id ?? null,
      analysisScore: report?.overall_score ?? null,
      defenseScore,
      sessionsCount: scored.length,
      recCompletion,
      score,
      strengths: findings.filter((f) => f.finding_type === "strength").slice(0, 6),
      chapters: ((scoresRes.data as ChapterScore[]) ?? [])
        .filter((c) => c.chapter_id <= 5 && c.score < 80)
        .map((c) => ({ ...c, issues: issuesBy(c.chapter_id) }))
        .sort((a, b) => a.score - b.score),
      topics,
      weakestCriterion,
      improvements: recs.filter((r) => r.status !== "completed").sort((a, b) => order[a.priority] - order[b.priority]).slice(0, 10),
      generatedAt: new Date().toISOString(),
    });
    setLoading(false);
  }, [supabase, paperId, papers]);

  useEffect(() => {
    build();
  }, [build]);

  if (!papers) return <PageLoading rows={3} />;
  if (papers.length === 0) {
    return (
      <>
        <PageHeader title="Research Readiness Report" />
        <EmptyState icon={ClipboardCheck} title="No papers yet" description="Upload and analyze a paper to see how ready you are for your defense." action={<ButtonLink href="/papers/new">Upload paper</ButtonLink>} />
      </>
    );
  }

  const level =
    data?.score == null
      ? { label: "Not enough data", tone: "neutral" as const, text: "Analyze your paper and complete at least one practice session." }
      : data.score >= 80
        ? { label: "Ready for defense", tone: "success" as const, text: "Your paper and answers are in good shape. Keep practicing the difficult questions." }
        : data.score >= 70
          ? { label: "Almost ready", tone: "info" as const, text: "A few targeted revisions and more practice will get you there." }
          : { label: "Needs more preparation", tone: "warning" as const, text: "Work through the high-priority improvements below before your defense." };

  return (
    <>
      <PageHeader
        title="Research Readiness Report"
        description="An overall preparation report based on your latest analysis and recent defense practice."
        actions={
          <div className="no-print flex flex-wrap gap-2">
            <Select value={paperId} onChange={(e) => setPaperId(e.target.value)} aria-label="Choose paper" className="w-64 max-w-full">
              {papers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title.length > 50 ? p.title.slice(0, 50) + "…" : p.title}
                </option>
              ))}
            </Select>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden /> Print
            </Button>
          </div>
        }
      />

      {loading || !data ? (
        <PageLoading rows={2} />
      ) : (
        <div className="space-y-6">
          <Card className="print-break">
            <CardBody className="flex flex-col gap-6 py-6 md:flex-row md:items-center">
              <div className="text-center">
                <ScoreRing score={data.score} size={140} label="readiness" />
                <Badge tone={level.tone} className="mt-2">{level.label}</Badge>
              </div>
              <div className="flex-1">
                <h2 className="font-serif text-xl font-bold">{data.paperTitle}</h2>
                <p className="mt-1 text-sm text-slate-600">{level.text}</p>
                <dl className="mt-5 grid gap-4 sm:grid-cols-3">
                  {[
                    ["Paper analysis", data.analysisScore, data.reportId ? <Link key="r" href={`/reports/${data.reportId}`} className="text-brand-700 hover:underline">View report</Link> : "Not analyzed yet"],
                    ["Defense practice", data.defenseScore, `${data.sessionsCount} completed session${data.sessionsCount === 1 ? "" : "s"} (last 3 averaged)`],
                    ["Improvements done", data.recCompletion, "of recommendations completed"],
                  ].map(([label, v, hint]) => (
                    <div key={label as string}>
                      <dt className="text-sm text-slate-500">{label}</dt>
                      <dd className="mt-0.5 text-2xl font-semibold tabular-nums">{v == null ? "—" : `${v}${label === "Improvements done" ? "%" : ""}`}</dd>
                      <ProgressBar value={(v as number) ?? 0} className="mt-1.5" label={label as string} />
                      <p className="mt-1 text-xs text-slate-500">{hint}</p>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 text-xs text-slate-500">Weighting: analysis 45% · defense practice 40% · improvements 15%. Generated {formatDate(data.generatedAt, true)}.</p>
              </div>
            </CardBody>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="print-break">
              <CardHeader title={<span className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-emerald-500" aria-hidden /> Strengths of your research</span>} />
              <CardBody>
                {data.strengths.length ? (
                  <ul className="space-y-3">
                    {data.strengths.map((s) => (
                      <li key={s.id} className="text-sm">
                        <p className="font-medium text-slate-800">{s.title}</p>
                        <p className="text-slate-500">{s.description}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-500">Run an analysis to identify strengths.</p>
                )}
              </CardBody>
            </Card>

            <Card className="print-break">
              <CardHeader title={<span className="flex items-center gap-2"><BookOpen className="h-5 w-5 text-amber-500" aria-hidden /> Chapters that need revision</span>} />
              <CardBody>
                {data.chapters.length ? (
                  <ul className="space-y-4">
                    {data.chapters.map((c) => (
                      <li key={c.chapter_id}>
                        <div className="flex justify-between gap-3 text-sm">
                          <span className="font-medium text-slate-800">{chapterById(c.chapter_id)?.name}</span>
                          <span className="tabular-nums text-slate-600">{c.detected ? c.score : "Missing"}</span>
                        </div>
                        <ProgressBar value={c.score} className="mt-1" label={`${chapterById(c.chapter_id)?.short} score`} />
                        {c.issues > 0 && <p className="mt-1 text-xs text-slate-500">{c.issues} medium/high-severity issue{c.issues > 1 ? "s" : ""}</p>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-500">{data.reportId ? "All chapters scored 80 or higher." : "Run an analysis to evaluate each chapter."}</p>
                )}
              </CardBody>
            </Card>

            <Card className="print-break">
              <CardHeader title={<span className="flex items-center gap-2"><Target className="h-5 w-5 text-sky-500" aria-hidden /> Topics that need more preparation</span>} />
              <CardBody>
                {data.weakestCriterion && (
                  <div className="mb-4 flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    <span>
                      Your weakest answer quality is <strong>{data.weakestCriterion.label.toLowerCase()}</strong> ({data.weakestCriterion.pct}%).
                    </span>
                  </div>
                )}
                {data.topics.length ? (
                  <ul className="space-y-2">
                    {data.topics.map((t) => (
                      <li key={t.label} className="flex items-center justify-between gap-3 text-sm">
                        <span className="text-slate-700">{t.label}</span>
                        <Badge tone={t.score < 60 ? "danger" : "warning"}>avg {t.score}</Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-500">
                    {data.sessionsCount ? "No weak topics in your recent sessions — try a harder difficulty." : "Complete a defense practice session to find topics to review."}
                  </p>
                )}
              </CardBody>
            </Card>

            <Card className="print-break">
              <CardHeader
                title={<span className="flex items-center gap-2"><ListOrdered className="h-5 w-5 text-brand-600" aria-hidden /> Prioritized improvements</span>}
                action={<Link href="/recommendations" className="no-print text-sm font-medium text-brand-700 hover:underline">Manage</Link>}
              />
              <CardBody>
                {data.improvements.length ? (
                  <ol className="space-y-3">
                    {data.improvements.map((r, i) => (
                      <li key={r.id} className="flex gap-3 text-sm">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{i + 1}</span>
                        <span className="min-w-0">
                          <span className="font-medium text-slate-800">{r.title}</span>{" "}
                          <Badge tone={PRIORITIES[r.priority].tone} className="ml-1">{r.priority}</Badge>
                          <span className="block text-slate-500">{chapterById(r.chapter_id)?.short}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-sm text-slate-500">{data.reportId ? "All recommendations are completed." : "No recommendations yet."}</p>
                )}
              </CardBody>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
