"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, CornerDownRight, Flag, Lightbulb, Loader2, Send, UserRound } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { useAuth } from "@/components/layout/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Textarea } from "@/components/ui/field";
import { EmptyState, PageHeader, PageLoading, ProgressBar, ScoreRing } from "@/components/ui/misc";
import { ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { EvaluationCard, totalScore } from "@/components/defense/evaluation-card";
import { chapterById } from "@/lib/constants";
import type { DefenseAnswer, DefenseQuestion, SessionSummary } from "@/lib/types";
import { cn, formatDate, scoreBand } from "@/lib/utils";

const PANELISTS = ["Panelist 1 — Research Methods", "Panelist 2 — Subject Expert", "Panelist 3 — Statistician"];

export default function DefenseSessionPage() {
  const { id } = useParams<{ id: string }>();
  const supabase = useSupabase();
  const { toast } = useToast();
  const { refreshUnread } = useAuth();
  const [session, setSession] = useState<SessionSummary | null>(null);
  const [questions, setQuestions] = useState<DefenseQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, DefenseAnswer>>({});
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [followingUp, setFollowingUp] = useState(false);
  const [reviewId, setReviewId] = useState<string | null>(null); // the just-answered question being reviewed
  const [finishOpen, setFinishOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const answerRef = useRef<HTMLTextAreaElement>(null);
  const questionHeading = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async () => {
    const [s, q] = await Promise.all([
      supabase.from("v_session_summary").select("*").eq("session_id", id).maybeSingle(),
      supabase.from("defense_questions").select("*, defense_answers(*)").eq("session_id", id).order("sequence_no"),
    ]);
    setSession(s.data as SessionSummary | null);
    const qs = (q.data ?? []) as (DefenseQuestion & { defense_answers: DefenseAnswer | DefenseAnswer[] | null })[];
    setQuestions(qs);
    const map: Record<string, DefenseAnswer> = {};
    qs.forEach((x) => {
      const a = Array.isArray(x.defense_answers) ? x.defense_answers[0] : x.defense_answers;
      if (a) map[x.id] = a;
    });
    setAnswers(map);
    setLoading(false);
  }, [supabase, id]);

  useEffect(() => {
    load();
  }, [load]);

  // Order: each base question followed by its follow-up
  const ordered = useMemo(() => {
    const base = questions.filter((q) => !q.parent_question_id);
    return base.flatMap((b) => [b, ...questions.filter((q) => q.parent_question_id === b.id)]);
  }, [questions]);

  const current = useMemo(() => ordered.find((q) => !answers[q.id]) ?? null, [ordered, answers]);
  const baseCount = questions.filter((q) => !q.parent_question_id).length;
  const answeredCount = Object.keys(answers).length;
  const reviewing = reviewId ? questions.find((q) => q.id === reviewId) : null;

  useEffect(() => {
    if (!reviewing && current) questionHeading.current?.focus();
  }, [reviewing, current]);

  if (loading) return <PageLoading rows={2} />;
  if (!session) {
    return <EmptyState icon={AlertCircle} title="Session not found" action={<ButtonLink href="/defense">Back to sessions</ButtonLink>} />;
  }

  async function submitAnswer(e: React.FormEvent) {
    e.preventDefault();
    if (!current) return;
    if (draft.trim().split(/\s+/).filter(Boolean).length < 3) {
      toast("Please write a fuller answer (at least a sentence).", "error");
      answerRef.current?.focus();
      return;
    }
    setSubmitting(true);
    const res = await fetch("/api/defense/answer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: current.id, answer: draft.trim() }),
    });
    const body = await res.json().catch(() => ({}));
    setSubmitting(false);
    if (!res.ok) return toast(body.error ?? "Could not evaluate your answer.", "error");
    setAnswers((a) => ({ ...a, [current.id]: body.answer }));
    setReviewId(current.id);
    setDraft("");
  }

  async function askFollowUp() {
    if (!reviewing) return;
    setFollowingUp(true);
    const res = await fetch("/api/defense/follow-up", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: reviewing.id }),
    });
    const body = await res.json().catch(() => ({}));
    setFollowingUp(false);
    if (!res.ok) return toast(body.error ?? "Could not generate a follow-up question.", "error");
    setQuestions((qs) => [...qs, body.question]);
    setReviewId(null);
  }

  async function finish() {
    setFinishing(true);
    const { error } = await supabase
      .from("defense_sessions")
      .update({ status: "completed", completed_at: new Date().toISOString() })
      .eq("id", id);
    setFinishing(false);
    setFinishOpen(false);
    if (error) return toast(error.message, "error");
    toast("Session completed. Great work!");
    setReviewId(null);
    refreshUnread();
    load();
  }

  const hasFollowUp = (qid: string) => questions.some((q) => q.parent_question_id === qid);
  const panelistFor = (q: DefenseQuestion) => PANELISTS[(q.sequence_no - 1) % PANELISTS.length];
  const numberOf = (q: DefenseQuestion) => {
    if (q.parent_question_id) return "Follow-up";
    return `Question ${questions.filter((x) => !x.parent_question_id).findIndex((x) => x.id === q.id) + 1} of ${baseCount}`;
  };

  // ------------------------------------------------------------------ Completed
  if (session.status === "completed") {
    const scored = ordered.filter((q) => answers[q.id]);
    return (
      <>
        <Link href="/defense" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Virtual panel
        </Link>
        <PageHeader
          eyebrow={`Session results · ${formatDate(session.completed_at, true)}`}
          title={session.paper_title}
          actions={
            <ButtonLink href={`/defense/new?paper=${session.paper_id}`}>
              Practice again <ArrowRight className="h-4 w-4" aria-hidden />
            </ButtonLink>
          }
        />
        <Card>
          <CardBody className="flex flex-col gap-6 py-6 md:flex-row md:items-center">
            <div className="text-center">
              <ScoreRing score={session.average_score} size={132} label="average" />
              <Badge tone={scoreBand(session.average_score).tone} className="mt-2">
                {scoreBand(session.average_score).label}
              </Badge>
            </div>
            <div className="grid flex-1 gap-4 sm:grid-cols-2">
              {(
                [
                  ["Relevance", session.relevance_pct],
                  ["Accuracy", session.accuracy_pct],
                  ["Clarity", session.clarity_pct],
                  ["Completeness", session.completeness_pct],
                ] as const
              ).map(([label, v]) => (
                <div key={label}>
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-slate-700">{label}</span>
                    <span className="tabular-nums text-slate-500">{v ?? 0}%</span>
                  </div>
                  <ProgressBar value={v ?? 0} className="mt-1" label={`${label} ${v ?? 0}%`} />
                </div>
              ))}
              <p className="text-sm text-slate-500 sm:col-span-2">
                <span className="capitalize">{session.difficulty}</span> difficulty · {scored.length} answers evaluated ·{" "}
                {session.engine === "ai" ? "Claude AI panel" : "Offline panel"}
              </p>
            </div>
          </CardBody>
        </Card>

        <h2 className="mb-3 mt-8 text-lg font-semibold">Your answers and feedback</h2>
        <div className="space-y-4">
          {scored.map((q) => (
            <details key={q.id} className="group rounded-[var(--radius-card)] border border-slate-200 bg-white shadow-[var(--shadow-card)]">
              <summary className="flex cursor-pointer list-none items-start gap-4 px-5 py-4">
                <span
                  className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-sm font-bold tabular-nums",
                    totalScore(answers[q.id]) >= 75 ? "bg-emerald-50 text-emerald-700" : totalScore(answers[q.id]) >= 60 ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-700",
                  )}
                >
                  {totalScore(answers[q.id])}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap gap-2 text-xs text-slate-500">
                    <span>{numberOf(q)}</span>·<span>{chapterById(q.chapter_id)?.short}</span>
                    {q.focus_area && <>·<span>{q.focus_area}</span></>}
                  </span>
                  <span className="mt-1 block font-medium text-slate-900">{q.question_text}</span>
                </span>
              </summary>
              <div className="space-y-4 border-t border-slate-100 px-5 py-4">
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Your answer</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{answers[q.id].answer_text}</p>
                </div>
                <EvaluationCard answer={answers[q.id]} />
              </div>
            </details>
          ))}
        </div>
      </>
    );
  }

  // ------------------------------------------------------------------ In progress
  return (
    <>
      <Link href="/defense" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Virtual panel
      </Link>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-slate-500">
            Defense simulation · <span className="capitalize">{session.difficulty}</span>
          </p>
          <h1 className="truncate font-serif text-xl font-bold text-slate-900 sm:text-2xl">{session.paper_title}</h1>
        </div>
        <Button variant="outline" onClick={() => setFinishOpen(true)} disabled={answeredCount === 0}>
          <Flag className="h-4 w-4" aria-hidden /> Finish session
        </Button>
      </div>

      <div className="mb-6">
        <div className="mb-1.5 flex justify-between text-sm text-slate-500">
          <span>
            {answeredCount} of {ordered.length} answered
          </span>
          <span>{Math.round((answeredCount / Math.max(1, ordered.length)) * 100)}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={answeredCount} aria-valuemax={ordered.length} aria-label="Session progress">
          <div className="h-full rounded-full bg-brand-600 transition-[width]" style={{ width: `${(answeredCount / Math.max(1, ordered.length)) * 100}%` }} />
        </div>
      </div>

      {reviewing ? (
        <div className="space-y-4">
          <Card>
            <CardHeader
              title={<span className="text-sm font-medium text-slate-500">{numberOf(reviewing)} · Evaluation</span>}
              description={<span className="text-base text-slate-900">{reviewing.question_text}</span>}
            />
            <CardBody className="py-5">
              <EvaluationCard answer={answers[reviewing.id]} />
            </CardBody>
          </Card>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {!reviewing.parent_question_id && !hasFollowUp(reviewing.id) && (
              <Button variant="outline" onClick={askFollowUp} loading={followingUp} loadingText="Panelist is thinking…">
                <CornerDownRight className="h-4 w-4" aria-hidden /> Ask me a follow-up
              </Button>
            )}
            {current ? (
              <Button onClick={() => setReviewId(null)} disabled={followingUp}>
                Next question <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            ) : (
              <Button onClick={finish} loading={finishing} disabled={followingUp}>
                <Flag className="h-4 w-4" aria-hidden /> See session results
              </Button>
            )}
          </div>
        </div>
      ) : current ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
          <Card className="overflow-hidden">
            <div className="flex items-start gap-4 bg-brand-900 px-5 py-6 text-white sm:px-6">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/20">
                <UserRound className="h-6 w-6 text-accent-300" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-brand-200">
                  {panelistFor(current)} · {numberOf(current)}
                </p>
                <h2 ref={questionHeading} tabIndex={-1} className="mt-2 font-serif text-lg leading-snug text-white outline-none sm:text-xl">
                  {current.question_text}
                </h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {current.chapter_id && <Badge className="bg-white/10 text-brand-100 ring-white/20">{chapterById(current.chapter_id)?.short}</Badge>}
                  {current.focus_area && <Badge className="bg-white/10 text-brand-100 ring-white/20">{current.focus_area}</Badge>}
                </div>
              </div>
            </div>
            <form onSubmit={submitAnswer}>
              <CardBody className="space-y-3 py-5">
                <label htmlFor="answer" className="text-sm font-medium text-slate-700">
                  Your answer
                </label>
                <Textarea
                  id="answer"
                  ref={answerRef}
                  rows={8}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Answer as you would in front of the panel…"
                  disabled={submitting}
                  maxLength={8000}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) (e.currentTarget.form as HTMLFormElement).requestSubmit();
                  }}
                />
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-slate-500">
                    {draft.trim().split(/\s+/).filter(Boolean).length} words · Ctrl/⌘ + Enter to submit
                  </p>
                  <Button type="submit" loading={submitting} loadingText="Evaluating your answer…">
                    <Send className="h-4 w-4" aria-hidden /> Submit answer
                  </Button>
                </div>
              </CardBody>
            </form>
          </Card>

          <aside className="space-y-4">
            <Card>
              <CardBody>
                <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Lightbulb className="h-4 w-4 text-accent-500" aria-hidden /> Answering tips
                </p>
                <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-sm text-slate-600">
                  <li>Answer the question directly first.</li>
                  <li>Explain the reason behind it.</li>
                  <li>Cite evidence from your paper (method, table, finding).</li>
                  <li>Link it back to your objectives.</li>
                </ol>
              </CardBody>
            </Card>
            <Card>
              <CardBody>
                <p className="text-sm font-semibold text-slate-900">Scoring</p>
                <p className="mt-1 text-sm text-slate-600">
                  Each answer is scored out of 100: relevance, accuracy, clarity, and completeness (25 points each).
                </p>
              </CardBody>
            </Card>
          </aside>
        </div>
      ) : (
        <Card>
          <CardBody className="flex flex-col items-center py-14 text-center">
            {finishing ? <Loader2 className="h-8 w-8 animate-spin text-brand-600" aria-hidden /> : <Flag className="h-10 w-10 text-brand-600" aria-hidden />}
            <p className="mt-3 text-lg font-semibold">All questions answered</p>
            <p className="mt-1 text-sm text-slate-500">Finish the session to see your overall results.</p>
            <Button className="mt-5" onClick={finish} loading={finishing}>
              See session results
            </Button>
          </CardBody>
        </Card>
      )}

      <ConfirmDialog
        open={finishOpen}
        onClose={() => setFinishOpen(false)}
        onConfirm={finish}
        loading={finishing}
        tone="primary"
        title="Finish this session?"
        message={
          current
            ? `You still have ${ordered.length - answeredCount} unanswered question(s). Only answered questions will be scored.`
            : "Your answers will be summarized into a session report."
        }
        confirmLabel="Finish session"
      />
    </>
  );
}
