"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { useAuth } from "@/components/layout/auth-provider";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader, PageLoading } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { FileDrop, PaperFields, type PaperFormErrors, type PaperFormValues, validatePaper } from "@/components/papers/paper-form";
import { type ClientSettings, loadSettings, uploadPaperFile } from "@/lib/papers";
import { academicYears } from "@/lib/constants";
import { errorMessage } from "@/lib/utils";

export default function NewPaperPage() {
  const supabase = useSupabase();
  const router = useRouter();
  const { profile } = useAuth();
  const { toast } = useToast();
  const [settings, setSettings] = useState<ClientSettings | null>(null);
  const [count, setCount] = useState(0);
  const [values, setValues] = useState<PaperFormValues>({
    title: "",
    category_id: "",
    research_type: "thesis",
    academic_year: academicYears()[0],
    description: "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<PaperFormErrors>({});
  const [analyzeNow, setAnalyzeNow] = useState(true);
  const [step, setStep] = useState<string | null>(null);

  useEffect(() => {
    loadSettings(supabase).then(setSettings);
    supabase.from("papers").select("id", { count: "exact", head: true }).then(({ count }) => setCount(count ?? 0));
  }, [supabase]);

  if (!settings || !profile) return <PageLoading rows={1} />;
  const atLimit = count >= settings.max_papers_per_student;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validatePaper(values);
    if (!file) errs.file = "Choose your paper file (PDF or DOCX).";
    setErrors(errs);
    if (Object.keys(errs).length || !file || !profile) return;

    let uploadedPath: string | null = null;
    try {
      setStep("Uploading file…");
      const up = await uploadPaperFile(supabase, profile.id, file);
      uploadedPath = up.path;
      setStep("Saving details…");
      const { data, error } = await supabase
        .from("papers")
        .insert({
          user_id: profile.id,
          title: values.title.trim(),
          category_id: values.category_id,
          research_type: values.research_type,
          academic_year: values.academic_year,
          description: values.description.trim() || null,
          file_path: up.path,
          file_name: up.name,
          file_type: up.ext,
          file_size: up.size,
        })
        .select("id")
        .single();
      if (error) throw error;

      if (analyzeNow) {
        setStep("Starting analysis…");
        await fetch(`/api/papers/${data.id}/analyze`, { method: "POST" });
      }
      toast(analyzeNow ? "Paper uploaded. Analysis has started." : "Paper uploaded successfully.");
      router.push(`/papers/${data.id}`);
    } catch (err) {
      if (uploadedPath) await supabase.storage.from("papers").remove([uploadedPath]);
      toast(errorMessage(err, "Upload failed. Please try again."), "error");
      setStep(null);
    }
  }

  return (
    <>
      <Link href="/papers" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="h-4 w-4" aria-hidden /> My papers
      </Link>
      <PageHeader title="Upload a paper" description="Add your thesis or capstone manuscript and tell us a little about it." />

      {atLimit ? (
        <Card>
          <CardBody className="py-10 text-center text-sm text-slate-600">
            You have reached the limit of {settings.max_papers_per_student} papers. Delete an older paper to upload a new one.
          </CardBody>
        </Card>
      ) : (
        <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <Card>
            <CardBody className="space-y-6 py-6">
              <section aria-labelledby="file-heading">
                <h2 id="file-heading" className="mb-3 text-sm font-semibold text-slate-900">
                  1. Document file
                </h2>
                <FileDrop
                  file={file}
                  onFile={(f) => {
                    setFile(f);
                    if (f) setErrors((e) => ({ ...e, file: undefined }));
                    if (f && !values.title) setValues((v) => ({ ...v, title: f.name.replace(/\.(pdf|docx)$/i, "").replace(/[_-]+/g, " ") }));
                  }}
                  settings={settings}
                  error={errors.file}
                  onError={(m) => setErrors((e) => ({ ...e, file: m }))}
                />
              </section>
              <section aria-labelledby="details-heading">
                <h2 id="details-heading" className="mb-3 text-sm font-semibold text-slate-900">
                  2. Research details
                </h2>
                <PaperFields values={values} onChange={setValues} errors={errors} />
              </section>
              <label className="flex items-start gap-3 rounded-lg bg-slate-50 p-3">
                <input
                  type="checkbox"
                  checked={analyzeNow}
                  onChange={(e) => setAnalyzeNow(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-500"
                />
                <span className="text-sm">
                  <span className="font-medium text-slate-800">Analyze immediately after upload</span>
                  <span className="block text-slate-500">You&apos;ll get a notification when the report is ready.</span>
                  <span className="mt-1 block text-xs text-slate-500">
                    Privacy: your file is stored privately and only you can open it. When Claude AI is enabled, the paper&apos;s text is sent
                    to Anthropic&apos;s API to be analyzed. Administrators never see your paper&apos;s content.
                  </span>
                </span>
              </label>
              <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-5">
                <Button type="button" variant="outline" onClick={() => router.back()} disabled={!!step}>
                  Cancel
                </Button>
                <Button type="submit" loading={!!step} loadingText={step ?? undefined}>
                  Upload paper
                </Button>
              </div>
            </CardBody>
          </Card>

          <aside className="space-y-4">
            <Card>
              <CardBody>
                <h2 className="text-sm font-semibold text-slate-900">Tips for the best analysis</h2>
                <ul className="mt-3 list-disc space-y-2 pl-4 text-sm text-slate-600">
                  <li>Use clear chapter headings such as &ldquo;CHAPTER I — INTRODUCTION&rdquo;.</li>
                  <li>Upload a text-based PDF or DOCX; scanned images cannot be read.</li>
                  <li>Include all five chapters, even if some are still drafts.</li>
                </ul>
              </CardBody>
            </Card>
            <div className="flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm text-emerald-900">
              <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
              <p>Your file is stored privately. Only you can open it — administrators only see usage statistics.</p>
            </div>
          </aside>
        </form>
      )}
    </>
  );
}
