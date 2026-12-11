"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CircleHelp,
  GitCompareArrows,
  MessagesSquare,
  Printer,
  SearchX,
  TriangleAlert,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, PageHeader, PageLoading, ProgressBar, ScoreRing, Segmented } from "@/components/ui/misc";
import { RecommendationItem } from "@/components/reports/recommendation-item";
import { DownloadReportButton } from "@/components/reports/download-report-button";
import { CHAPTERS, chapterById, FINDING_TYPES } from "@/lib/constants";
import type { AnalysisReport, ChapterScore, Finding, FindingType, Recommendation } from "@/lib/types";
import { cn, formatDate, scoreBand } from "@/lib/utils";

const FINDING_ICONS: Record<FindingType, LucideIcon> = {
  strength: CheckCircle2,
  weakness: TriangleAlert,
  research_gap: SearchX,
  unclear: CircleHelp,
  inconsistency: GitCompareArrows,
  missing: AlertTriangle,
};

type Filter = "all" | FindingType;

export default function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const supabase = useSupabase();
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [paper, setPaper] = useState<{ id: string; title: string } | null>(null);
  const [scores, setScores] = useState<ChapterScore[]>([]);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [chapter, setChapter] = useState<number | "all">("all");

  useEffect(() => {
    (async () => {
      const { data: r } = await supabase.from("analysis_reports").select("*, papers(id, title)").eq("id", id).maybeSingle();
      if (!r) {
        setLoading(false);
        return;
      }
      const [s, f, rc] = await Promise.all([
        supabase.from("report_chapter_scores").select("*").eq("report_id", id),
        supabase.from("analysis_findings").select("*").eq("report_id", id),
        supabase.from("recommendations").select("*").eq("report_id", id),
      ]);
      setReport(r as AnalysisReport);
      setPaper((r as unknown as { papers: { id: string; title: string } }).papers);
      setScores(((s.data as ChapterScore[]) ?? []).sort((a, b) => a.chapter_id - b.chapter_id));
      const sev = { high: 0, medium: 1, low: 2 };
      setFindings(((f.data as Finding[]) ?? []).sort((a, b) => a.chapter_id - b.chapter_id || sev[a.severity] - sev[b.severity]));
      setRecs(((rc.data as Recommendation[]) ?? []).sort((a, b) => sev[a.priority] - sev[b.priority]));
      setLoading(false);
    })();
  }, [supabase, id]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: findings.length };
    findings.forEach((f) => (c[f.finding_type] = (c[f.finding_type] ?? 0) + 1));
    return c;
  }, [findings]);

  if (loading) return <PageLoading rows={3} />;
  if (!report || !paper) {
    return <EmptyState icon={AlertCircle} title="Report not found" action={<ButtonLink href="/papers">Back to my papers</ButtonLink>} />;
  }
  if (report.status !== "completed") {
    return (
      <EmptyState
        icon={AlertCircle}
        title={report.status === "processing" ? "This report is still being prepared" : "This analysis failed"}
        description={report.error_message ?? "Check back in a minute."}
        action={<ButtonLink href={`/papers/${paper.id}`}>Go to paper</ButtonLink>}
      />
    );
  }

  const visible = findings.filter((f) => (filter === "all" || f.finding_type === filter) && (chapter === "all" || f.chapter_id === chapter));
  const strengths = findings.filter((f) => f.finding_type === "strength");
  const needsWork = scores.filter((s) => s.score < 75).map((s) => chapterById(s.chapter_id)?.short);
  const done = recs.filter((r) => r.status === "completed").length;

  return (
    <>
      <Link href={`/papers/${paper.id}`} className="no-print mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Back to paper
      </Link>
      <PageHeader
        eyebrow="AI Research Analysis Report"
        title={paper.title}
        description={`Generated ${formatDate(report.completed_at, true)} · ${report.engine === "ai" ? "Claude AI analysis" : "Offline analyzer"}`}
        actions={
          <div className="no-print flex flex-wrap gap-2">
            <DownloadReportButton reportId={report.id} />
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden /> Print
            </Button>
            <ButtonLink href={`/defense/new?paper=${paper.id}`} variant="outline">
              <MessagesSquare className="h-4 w-4" aria-hidden /> Practice defense
            </ButtonLink>
          </div>
        }
      />

      {/* Summary */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="print-break lg:col-span-2">
          <CardBody className="flex flex-col gap-6 py-6 sm:flex-row sm:items-center">
            <div className="text-center">
              <ScoreRing score={report.overall_score} size={128} label="overall" />
              <Badge tone={scoreBand(report.overall_score).tone} className="mt-2">
                {scoreBand(report.overall_score).label}
              </Badge>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold">Summary</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{report.summary}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-sm">
                <Badge tone="success">{strengths.length} strengths</Badge>
                <Badge tone="warning">{findings.length - strengths.length} issues</Badge>
                <Badge tone="brand">
                  {done}/{recs.length} recommendations done
                </Badge>
              </div>
            </div>
          </CardBody>
        </Card>
        <Card className="print-break">
          <CardHeader title="Sections that need improvement" />
          <CardBody>
            {needsWork.length ? (
              <ul className="space-y-2 text-sm">
                {needsWork.map((n) => (
                  <li key={n} className="flex items-center gap-2 text-slate-700">
                    <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden /> {n}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-600">Every chapter scored 75 or higher. Focus on polishing and defense practice.</p>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Chapter scores */}
      <Card className="print-break mt-6">
        <CardHeader title="Chapter-by-chapter scores" description="Click a chapter to filter the findings below." />
        <ul className="grid gap-px bg-slate-100 sm:grid-cols-2 lg:grid-cols-5">
          {scores
            .filter((s) => s.chapter_id <= 5)
            .map((s) => {
              const ch = chapterById(s.chapter_id)!;
              const active = chapter === s.chapter_id;
              return (
                <li key={s.chapter_id} className="bg-white">
                  <button
                    onClick={() => setChapter(active ? "all" : s.chapter_id)}
                    aria-pressed={active}
                    className={cn("h-full w-full p-4 text-left transition-colors hover:bg-slate-50", active && "bg-brand-50 ring-2 ring-inset ring-brand-400")}
                  >
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Chapter {s.chapter_id}</p>
                    <p className="font-semibold text-slate-900">{ch.short}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="text-2xl font-bold tabular-nums">{s.detected ? s.score : "—"}</span>
                      {!s.detected && <Badge tone="danger">Not found</Badge>}
                    </div>
                    <ProgressBar value={s.score} className="mt-2" label={`${ch.short} score`} />
                    {s.remarks && <p className="mt-2 text-xs leading-relaxed text-slate-500">{s.remarks}</p>}
                  </button>
                </li>
              );
            })}
        </ul>
      </Card>

      {/* Findings */}
      <Card className="mt-6">
        <CardHeader
          title="Findings"
          description="Strengths, weaknesses, research gaps, unclear statements, and inconsistencies."
          action={
            chapter !== "all" && (
              <Button size="sm" variant="ghost" onClick={() => setChapter("all")}>
                Show all chapters
              </Button>
            )
          }
        />
        <div className="no-print relative overflow-x-auto border-b border-slate-100 px-5 py-3">
          <Segmented<Filter>
            label="Filter findings by type"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All", count: counts.all },
              ...(Object.keys(FINDING_TYPES) as FindingType[])
                .filter((t) => counts[t])
                .map((t) => ({ value: t, label: FINDING_TYPES[t].label, count: counts[t] })),
            ]}
          />
        </div>
        {visible.length === 0 ? (
          <CardBody>
            <p className="py-6 text-center text-sm text-slate-500">No findings for this filter.</p>
          </CardBody>
        ) : (
          <ul className="divide-y divide-slate-100">
            {visible.map((f) => {
              const Icon = FINDING_ICONS[f.finding_type];
              const t = FINDING_TYPES[f.finding_type];
              return (
                <li key={f.id} className="print-break flex gap-3 px-5 py-4">
                  <Icon
                    className={cn(
                      "mt-0.5 h-5 w-5 shrink-0",
                      t.tone === "success" ? "text-emerald-500" : t.tone === "danger" ? "text-red-500" : t.tone === "info" ? "text-sky-500" : t.tone === "warning" ? "text-amber-500" : "text-slate-500",
                    )}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={t.tone}>{t.label}</Badge>
                      {f.finding_type !== "strength" && (
                        <Badge tone={f.severity === "high" ? "danger" : f.severity === "medium" ? "warning" : "neutral"}>{f.severity}</Badge>
                      )}
                      <span className="text-xs text-slate-500">{chapterById(f.chapter_id)?.name}</span>
                    </div>
                    <p className="mt-1.5 font-medium text-slate-900">{f.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">{f.description}</p>
                    {f.evidence && (
                      <blockquote className="mt-2 border-l-2 border-slate-300 pl-3 text-sm italic text-slate-500">{f.evidence}</blockquote>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* Recommendations */}
      <Card className="mt-6">
        <CardHeader
          title="Recommendations"
          description="Specific improvements, ordered by priority. Update the status as you revise your paper."
          action={<span className="text-sm text-slate-500">{done} of {recs.length} completed</span>}
        />
        <div className="px-5 pt-3">
          <ProgressBar value={recs.length ? (done / recs.length) * 100 : 0} label="Recommendations completed" />
        </div>
        {recs.length === 0 ? (
          <CardBody>
            <p className="text-sm text-slate-500">No recommendations.</p>
          </CardBody>
        ) : (
          <div className="mt-2 divide-y divide-slate-100">
            {recs
              .filter((r) => chapter === "all" || r.chapter_id === chapter)
              .map((r) => (
                <RecommendationItem key={r.id} rec={r} onChange={(nr) => setRecs((all) => all.map((x) => (x.id === nr.id ? nr : x)))} />
              ))}
          </div>
        )}
      </Card>

      <p className="mt-6 text-center text-xs text-slate-500">
        This report is an automated learning aid. Discuss major revisions with your research adviser. Chapters:{" "}
        {CHAPTERS.slice(0, 5).map((c) => c.short).join(" · ")}
      </p>
    </>
  );
}
