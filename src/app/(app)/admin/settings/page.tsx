"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Cpu, FileCog, HardDrive, Megaphone, XCircle } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { BarList } from "@/components/ui/line-chart";
import { PageHeader, PageLoading, StatCard } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import type { SystemSetting } from "@/lib/types";
import { formatBytes, formatDate } from "@/lib/utils";

interface AiStatus {
  configured: boolean;
  model: string;
}
interface Stats {
  storage_bytes: number;
  total_papers: number;
  processing_analyses: number;
  failed_analyses: number;
  completed_analyses: number;
  ai_reports: number;
  offline_reports: number;
}

function Toggle({ id, checked, onChange, label, description }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <label htmlFor={id} className="text-sm font-medium text-slate-800">{label}</label>
        {description && <p className="text-sm text-slate-500">{description}</p>}
      </div>
      <button
        id={id}
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${checked ? "bg-brand-600" : "bg-slate-300"}`}
      >
        <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : "translate-x-0.5"}`} />
      </button>
    </div>
  );
}

/** System Management: configuration, upload restrictions, storage usage, and AI processing status. */
export default function SettingsPage() {
  const supabase = useSupabase();
  const { toast } = useToast();
  const [settings, setSettings] = useState<Record<string, SystemSetting>>({});
  const [values, setValues] = useState<Record<string, string>>({});
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [usage, setUsage] = useState<{ full_name: string; total_bytes: number; file_count: number }[]>([]);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const { data } = await supabase.from("system_settings").select("*");
    const map = Object.fromEntries(((data as SystemSetting[]) ?? []).map((s) => [s.key, s]));
    setSettings(map);
    setValues(Object.fromEntries(Object.values(map).map((s) => [s.key, s.value])));
  }, [supabase]);

  useEffect(() => {
    load();
    fetch("/api/admin/ai-status").then((r) => r.json()).then(setAi).catch(() => setAi({ configured: false, model: "unknown" }));
    supabase.rpc("get_admin_stats").then(({ data }) => setStats(data as Stats));
    supabase
      .from("v_storage_usage")
      .select("*")
      .order("total_bytes", { ascending: false })
      .limit(8)
      .then(({ data }) => setUsage(data ?? []));
  }, [load, supabase]);

  if (!Object.keys(settings).length || !stats) return <PageLoading rows={3} />;

  const set = (k: string, v: string) => setValues((s) => ({ ...s, [k]: v }));
  const bool = (k: string) => values[k] === "true";
  const changed = Object.keys(values).filter((k) => values[k] !== settings[k]?.value);

  async function save() {
    const e: Record<string, string> = {};
    const mb = Number(values.max_upload_mb);
    if (!Number.isInteger(mb) || mb < 1 || mb > 50) e.max_upload_mb = "Enter a whole number from 1 to 50 (the storage bucket limit is 50 MB).";
    const papers = Number(values.max_papers_per_student);
    if (!Number.isInteger(papers) || papers < 1 || papers > 100) e.max_papers_per_student = "Enter a whole number from 1 to 100.";
    const qs = Number(values.max_questions_per_session);
    if (!Number.isInteger(qs) || qs < 1 || qs > 20) e.max_questions_per_session = "Enter a whole number from 1 to 20.";
    if (!bool("allow_pdf") && !bool("allow_docx")) e.allow = "At least one file format must be allowed.";
    setErrors(e);
    if (Object.keys(e).length) return;

    setSaving(true);
    for (const key of changed) {
      const { error } = await supabase.from("system_settings").update({ value: values[key].trim?.() ?? values[key], updated_at: new Date().toISOString() }).eq("key", key);
      if (error) {
        setSaving(false);
        return toast(error.message, "error");
      }
      await supabase.rpc("log_settings_update", { p_key: key });
    }
    setSaving(false);
    toast(`Saved ${changed.length} setting${changed.length === 1 ? "" : "s"}.`);
    load();
  }

  const aiActive = !!ai?.configured && bool("ai_analysis_enabled");

  return (
    <>
      <PageHeader
        title="System Settings"
        description="General configuration, upload restrictions, storage, and AI service status."
        actions={
          <Button onClick={save} loading={saving} loadingText="Saving…" disabled={!changed.length}>
            Save changes{changed.length ? ` (${changed.length})` : ""}
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card id="ai">
          <CardHeader title={<span className="flex items-center gap-2"><Cpu className="h-5 w-5 text-brand-600" aria-hidden /> AI service</span>} />
          <CardBody className="space-y-5">
            <div className="flex items-start gap-3 rounded-lg bg-slate-50 p-3">
              {aiActive ? <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" aria-hidden /> : <XCircle className="mt-0.5 h-5 w-5 text-amber-600" aria-hidden />}
              <div className="text-sm">
                <p className="font-medium text-slate-900">
                  {aiActive ? "Claude AI is active" : ai?.configured ? "Claude AI is switched off" : "No Claude API key configured"}
                </p>
                <p className="text-slate-500">
                  {ai?.configured
                    ? `Model: ${ai.model}. ${aiActive ? "" : "The offline analyzer is being used."}`
                    : "Add ANTHROPIC_API_KEY to the server environment variables to enable AI analysis. Until then, the built-in offline analyzer is used."}
                </p>
              </div>
            </div>
            <Toggle
              id="ai_analysis_enabled"
              checked={bool("ai_analysis_enabled")}
              onChange={(v) => set("ai_analysis_enabled", String(v))}
              label="Use Claude AI for analysis and evaluation"
              description="Turn off to save API credits; the offline analyzer will be used instead."
            />
            <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              {[
                ["Processing", stats.processing_analyses],
                ["Failed", stats.failed_analyses],
                ["By Claude", stats.ai_reports],
                ["Offline", stats.offline_reports],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg border border-slate-200 p-3">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="text-xl font-semibold tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><FileCog className="h-5 w-5 text-brand-600" aria-hidden /> Document upload restrictions</span>} />
          <CardBody className="space-y-5">
            <fieldset className="space-y-4">
              <legend className="mb-1 text-sm font-medium text-slate-800">Supported file formats</legend>
              <Toggle id="allow_pdf" checked={bool("allow_pdf")} onChange={(v) => set("allow_pdf", String(v))} label="PDF (.pdf)" />
              <Toggle id="allow_docx" checked={bool("allow_docx")} onChange={(v) => set("allow_docx", String(v))} label="Word (.docx)" />
              {errors.allow && <p className="text-sm text-red-600" role="alert">{errors.allow}</p>}
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Max file size (MB)" htmlFor="max_upload_mb" error={errors.max_upload_mb}>
                <Input id="max_upload_mb" type="number" min={1} max={50} value={values.max_upload_mb ?? ""} onChange={(e) => set("max_upload_mb", e.target.value)} />
              </Field>
              <Field label="Max papers per student" htmlFor="max_papers_per_student" error={errors.max_papers_per_student}>
                <Input id="max_papers_per_student" type="number" min={1} max={100} value={values.max_papers_per_student ?? ""} onChange={(e) => set("max_papers_per_student", e.target.value)} />
              </Field>
              <Field label="Max questions per session" htmlFor="max_questions_per_session" error={errors.max_questions_per_session}>
                <Input id="max_questions_per_session" type="number" min={1} max={20} value={values.max_questions_per_session ?? ""} onChange={(e) => set("max_questions_per_session", e.target.value)} />
              </Field>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><Megaphone className="h-5 w-5 text-brand-600" aria-hidden /> Site-wide notice</span>} />
          <CardBody>
            <Field label="Banner message" htmlFor="maintenance_notice" hint="Shown at the top of every page for all users. Leave blank to hide.">
              <Textarea id="maintenance_notice" rows={3} maxLength={300} value={values.maintenance_notice ?? ""} onChange={(e) => set("maintenance_notice", e.target.value)} placeholder="e.g., Scheduled maintenance on Saturday, 8:00–10:00 PM." />
            </Field>
            <p className="mt-3 text-xs text-slate-500">For longer messages that notify students, use Announcements.</p>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><HardDrive className="h-5 w-5 text-brand-600" aria-hidden /> Storage usage</span>} />
          <CardBody className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <StatCard label="Total stored" value={formatBytes(stats.storage_bytes)} icon={HardDrive} />
              <StatCard label="Files" value={stats.total_papers} icon={FileCog} tone="info" />
            </div>
            <p className="text-xs text-slate-500">Supabase Free plan includes 1 GB of file storage.</p>
            {usage.length > 0 && (
              <div>
                <p className="mb-3 text-sm font-medium text-slate-800">Top users by storage</p>
                <BarList items={usage.map((u) => ({ label: `${u.full_name} (${u.file_count})`, value: Math.round(u.total_bytes / 1024 / 1024 * 10) / 10, suffix: " MB" }))} />
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="All settings" description="Raw configuration values stored in the system_settings table." />
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-5 py-2.5 font-medium">Key</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Value</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Description</th>
                <th scope="col" className="px-5 py-2.5 font-medium">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {Object.values(settings).map((s) => (
                <tr key={s.key}>
                  <td className="px-5 py-2.5 font-mono text-xs text-slate-700">{s.key}</td>
                  <td className="px-3 py-2.5">{s.value === "" ? <span className="text-slate-500">(empty)</span> : <Badge tone="neutral">{s.value}</Badge>}</td>
                  <td className="px-3 py-2.5 text-slate-600">{s.description}</td>
                  <td className="px-5 py-2.5 text-slate-500">{formatDate(s.updated_at, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
