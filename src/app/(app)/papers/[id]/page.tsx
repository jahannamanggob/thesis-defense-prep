"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Download,
  FileSearch,
  Loader2,
  MessagesSquare,
  Pencil,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { useAuth } from "@/components/layout/auth-provider";
import { DownloadReportButton } from "@/components/reports/download-report-button";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, PageHeader, PageLoading, ScoreRing } from "@/components/ui/misc";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { FileDrop, PaperFields, type PaperFormErrors, type PaperFormValues, validatePaper } from "@/components/papers/paper-form";
import { type ClientSettings, deletePaper, downloadPaper, loadSettings, uploadPaperFile } from "@/lib/papers";
import { RESEARCH_TYPES } from "@/lib/constants";
import type { AnalysisReport, PaperOverview, SessionSummary } from "@/lib/types";
import { errorMessage, formatBytes, formatDate, scoreBand } from "@/lib/utils";

const ANALYSIS_STEPS = [
  "Reading the document",
  "Detecting chapters",
  "Reviewing each chapter",
  "Checking consistency across chapters",
  "Writing recommendations",
];

export default function PaperDetailPage() {
  const { id } = useParams<{ id: string }>();
  const supabase = useSupabase();
  const router = useRouter();
  const { toast } = useToast();
  const { profile, refreshUnread } = useAuth();
  const [paper, setPaper] = useState<PaperOverview | null>(null);
  const [reports, setReports] = useState<AnalysisReport[]>([]);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [settings, setSettings] = useState<ClientSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [tick, setTick] = useState(0);

  const [editOpen, setEditOpen] = useState(false);
  const [editValues, setEditValues] = useState<PaperFormValues | null>(null);
  const [editErrors, setEditErrors] = useState<PaperFormErrors>({});
  const [saving, setSaving] = useState(false);

  const [replaceOpen, setReplaceOpen] = useState(false);
  const [newFile, setNewFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string>();
  const [replacing, setReplacing] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    const [p, r, s] = await Promise.all([
      supabase.from("v_paper_overview").select("*").eq("id", id).maybeSingle(),
      supabase.from("analysis_reports").select("*").eq("paper_id", id).order("created_at", { ascending: false }),
      supabase.from("v_session_summary").select("*").eq("paper_id", id).order("started_at", { ascending: false }),
    ]);
    setPaper(p.data as PaperOverview | null);
    setReports((r.data as AnalysisReport[]) ?? []);
    setSessions((s.data as SessionSummary[]) ?? []);
    setLoading(false);
  }, [supabase, id]);

  useEffect(() => {
    load();
    loadSettings(supabase).then(setSettings);
  }, [load, supabase]);

  const processing = reports.find((r) => r.status === "processing");

  // Poll while an analysis is running
  useEffect(() => {
    if (!processing) return;
    const t = setInterval(() => {
      setTick((n) => n + 1);
      load();
    }, 4000);
    return () => clearInterval(t);
  }, [processing, load]);

  // Announce completion
  const latest = reports[0];
  const [lastStatus, setLastStatus] = useState<string | null>(null);
  useEffect(() => {
    if (!latest) return;
    if (lastStatus === "processing" && latest.status === "completed") {
      toast("Analysis complete! Your report is ready.");
      refreshUnread();
    }
    if (lastStatus === "processing" && latest.status === "failed") toast("The analysis failed. See the details below.", "error");
    setLastStatus(latest.status);
  }, [latest, lastStatus, toast, refreshUnread]);

  if (loading) return <PageLoading rows={2} />;
  if (!paper) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="Paper not found"
        description="It may have been deleted, or you don't have access to it."
        action={<ButtonLink href="/papers">Back to my papers</ButtonLink>}
      />
    );
  }

  async function startAnalysis() {
    setStarting(true);
    const res = await fetch(`/api/papers/${id}/analyze`, { method: "POST" });
    const body = await res.json().catch(() => ({}));
    setStarting(false);
    if (!res.ok) {
      toast(body.error ?? "Could not start the analysis.", "error");
      return;
    }
    toast(body.alreadyRunning ? "An analysis is already running." : "Analysis started. This usually takes 1–3 minutes.", "info");
    load();
  }

  async function saveDetails() {
    if (!editValues) return;
    const errs = validatePaper(editValues);
    setEditErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    const { error } = await supabase
      .from("papers")
      .update({
        title: editValues.title.trim(),
        category_id: editValues.category_id,
        research_type: editValues.research_type,
        academic_year: editValues.academic_year,
        description: editValues.description.trim() || null,
      })
      .eq("id", id);
    setSaving(false);
    if (error) return toast(error.message, "error");
    toast("Paper details updated.");
    setEditOpen(false);
    load();
  }

  async function replaceFile() {
    if (!newFile || !profile || !paper) {
      setFileError("Choose the new version of your paper.");
      return;
    }
    setReplacing(true);
    try {
      const up = await uploadPaperFile(supabase, profile.id, newFile);
      const { error } = await supabase
        .from("papers")
        .update({ file_path: up.path, file_name: up.name, file_type: up.ext, file_size: up.size, status: "uploaded" })
        .eq("id", id);
      if (error) {
        await supabase.storage.from("papers").remove([up.path]);
        throw error;
      }
      await supabase.from("paper_contents").delete().eq("paper_id", id); // force re-extraction
      await supabase.storage.from("papers").remove([paper.file_path]);
      toast("File replaced. Run a new analysis to review the updated version.");
      setReplaceOpen(false);
      setNewFile(null);
      load();
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setReplacing(false);
    }
  }

  async function confirmDelete() {
    if (!paper) return;
    setDeleting(true);
    try {
      await deletePaper(supabase, paper);
      toast("Paper deleted.");
      router.replace("/papers");
    } catch (err) {
      toast(errorMessage(err), "error");
      setDeleting(false);
    }
  }

  const completedReports = reports.filter((r) => r.status === "completed");
  const latestCompleted = completedReports[0];
  const stepIndex = Math.min(ANALYSIS_STEPS.length - 1, Math.floor(tick / 3));

  return (
    <>
      <Link href="/papers" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="h-4 w-4" aria-hidden /> My papers
      </Link>
      <PageHeader
        title={paper.title}
        eyebrow={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={paper.status} />
            <span>{paper.category_name}</span>·<span>{RESEARCH_TYPES.find((t) => t.value === paper.research_type)?.label}</span>·
            <span>AY {paper.academic_year}</span>
          </span>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => downloadPaper(supabase, paper.file_path, paper.file_name).catch((e) => toast(errorMessage(e), "error"))}>
              <Download className="h-4 w-4" aria-hidden /> Download
            </Button>
            <Button
              onClick={startAnalysis}
              loading={starting}
              disabled={!!processing}
              variant={latestCompleted ? "outline" : "primary"}
            >
              {latestCompleted ? <RefreshCw className="h-4 w-4" aria-hidden /> : <FileSearch className="h-4 w-4" aria-hidden />}
              {latestCompleted ? "Re-analyze" : "Analyze paper"}
            </Button>
            <ButtonLink href={`/defense/new?paper=${paper.id}`}>
              <MessagesSquare className="h-4 w-4" aria-hidden /> Practice defense
            </ButtonLink>
          </>
        }
      />

      {processing && (
        <Card className="mb-6 border-brand-200 bg-brand-50/40" role="status" aria-live="polite">
          <CardBody className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center">
            <Loader2 className="h-8 w-8 shrink-0 animate-spin text-brand-600" aria-hidden />
            <div className="flex-1">
              <p className="font-semibold text-slate-900">Analyzing your paper…</p>
              <p className="text-sm text-slate-600">
                {ANALYSIS_STEPS[stepIndex]}. You can leave this page — we&apos;ll notify you when the report is ready.
              </p>
              <ol className="mt-3 flex flex-wrap gap-2" aria-label="Analysis steps">
                {ANALYSIS_STEPS.map((s, i) => (
                  <li
                    key={s}
                    className={`rounded-full px-2.5 py-0.5 text-xs ${i <= stepIndex ? "bg-brand-600 text-white" : "bg-white text-slate-500 ring-1 ring-slate-200"}`}
                  >
                    {s}
                  </li>
                ))}
              </ol>
            </div>
          </CardBody>
        </Card>
      )}

      {latest?.status === "failed" && !processing && (
        <div className="mb-6 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">The last analysis failed</p>
            <p className="mt-0.5">{latest.error_message ?? "An unknown error occurred."}</p>
            <p className="mt-1 text-red-700">Fix the issue (for example, replace the file) and run the analysis again.</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader
              title="Latest analysis"
              action={
                latestCompleted && (
                  <div className="flex flex-wrap gap-2">
                    <DownloadReportButton reportId={latestCompleted.id} variant="outline" size="sm" />
                    <ButtonLink href={`/reports/${latestCompleted.id}`} size="sm">
                      Open report <ArrowRight className="h-4 w-4" aria-hidden />
                    </ButtonLink>
                  </div>
                )
              }
            />
            <CardBody>
              {latestCompleted ? (
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                  <ScoreRing score={latestCompleted.overall_score} size={104} label="overall" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={scoreBand(latestCompleted.overall_score).tone}>{scoreBand(latestCompleted.overall_score).label}</Badge>
                      <Badge tone={latestCompleted.engine === "ai" ? "brand" : "neutral"}>
                        {latestCompleted.engine === "ai" ? "AI analysis" : "Offline analyzer"}
                      </Badge>
                      <span className="text-xs text-slate-500">{formatDate(latestCompleted.completed_at, true)}</span>
                    </div>
                    <p className="mt-2 line-clamp-4 text-sm leading-relaxed text-slate-600">{latestCompleted.summary}</p>
                  </div>
                </div>
              ) : (
                <p className="py-6 text-center text-sm text-slate-500">
                  {processing ? "Your first report is being prepared." : "This paper has not been analyzed yet. Click “Analyze paper” to begin."}
                </p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Defense practice for this paper" />
            {sessions.length === 0 ? (
              <CardBody>
                <p className="text-sm text-slate-500">No practice sessions yet.</p>
              </CardBody>
            ) : (
              <ul className="divide-y divide-slate-100">
                {sessions.map((s) => (
                  <li key={s.session_id}>
                    <Link href={`/defense/${s.session_id}`} className="flex flex-wrap items-center gap-3 px-5 py-3 hover:bg-slate-50">
                      <Badge tone="brand" className="capitalize">{s.difficulty}</Badge>
                      <span className="text-sm text-slate-700">
                        {s.answered_questions}/{s.total_questions} answered
                      </span>
                      <span className="text-sm text-slate-500">{formatDate(s.started_at, true)}</span>
                      <span className="ml-auto flex items-center gap-2">
                        <StatusBadge status={s.status} />
                        {s.average_score != null && <span className="font-semibold tabular-nums">{s.average_score}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Document" />
            <CardBody className="space-y-3 text-sm">
              <dl className="space-y-2.5">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">File</dt>
                  <dd className="truncate text-right font-medium text-slate-800" title={paper.file_name}>{paper.file_name}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Size</dt>
                  <dd className="text-slate-800">{formatBytes(paper.file_size)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Uploaded</dt>
                  <dd className="text-slate-800">{formatDate(paper.created_at)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Last updated</dt>
                  <dd className="text-slate-800">{formatDate(paper.updated_at)}</dd>
                </div>
              </dl>
              {paper.description && <p className="border-t border-slate-100 pt-3 text-slate-600">{paper.description}</p>}
              <div className="grid gap-2 border-t border-slate-100 pt-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditValues({
                      title: paper.title,
                      category_id: paper.category_id,
                      research_type: paper.research_type,
                      academic_year: paper.academic_year,
                      description: paper.description ?? "",
                    });
                    setEditErrors({});
                    setEditOpen(true);
                  }}
                >
                  <Pencil className="h-4 w-4" aria-hidden /> Edit details
                </Button>
                <Button variant="outline" onClick={() => setReplaceOpen(true)} disabled={!!processing}>
                  <RefreshCw className="h-4 w-4" aria-hidden /> Replace file
                </Button>
                <Button variant="ghost" className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setDeleteOpen(true)}>
                  <Trash2 className="h-4 w-4" aria-hidden /> Delete paper
                </Button>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Analysis history" />
            {reports.length === 0 ? (
              <CardBody>
                <p className="text-sm text-slate-500">No analyses yet.</p>
              </CardBody>
            ) : (
              <ul className="divide-y divide-slate-100">
                {reports.map((r) => (
                  <li key={r.id}>
                    {r.status === "completed" ? (
                      <Link href={`/reports/${r.id}`} className="flex items-center justify-between gap-3 px-5 py-3 text-sm hover:bg-slate-50">
                        <span className="text-slate-600">{formatDate(r.completed_at, true)}</span>
                        <span className="font-semibold tabular-nums text-slate-900">{r.overall_score}</span>
                      </Link>
                    ) : (
                      <div className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                        <span className="text-slate-600">{formatDate(r.created_at, true)}</span>
                        <StatusBadge status={r.status === "processing" ? "processing" : "failed"} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit paper details"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={saveDetails} loading={saving} loadingText="Saving…">
              Save changes
            </Button>
          </>
        }
      >
        {editValues && <PaperFields values={editValues} onChange={setEditValues} errors={editErrors} />}
      </Modal>

      <Modal
        open={replaceOpen}
        onClose={() => setReplaceOpen(false)}
        title="Replace document file"
        description="Upload a revised version. Previous reports stay in your history for comparison."
        footer={
          <>
            <Button variant="outline" onClick={() => setReplaceOpen(false)} disabled={replacing}>
              Cancel
            </Button>
            <Button onClick={replaceFile} loading={replacing} loadingText="Uploading…">
              Replace file
            </Button>
          </>
        }
      >
        {settings && <FileDrop file={newFile} onFile={setNewFile} settings={settings} error={fileError} onError={setFileError} />}
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete this paper?"
        message="The file and all of its analysis reports, recommendations, and defense sessions will be permanently deleted. This cannot be undone."
        confirmLabel="Delete paper"
      />
    </>
  );
}
