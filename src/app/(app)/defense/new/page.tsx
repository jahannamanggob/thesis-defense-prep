"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ArrowLeft, Gauge, Loader2, MessagesSquare } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Field, Select } from "@/components/ui/field";
import { EmptyState, PageHeader, PageLoading } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { DIFFICULTIES } from "@/lib/constants";
import { loadSettings } from "@/lib/papers";
import type { Difficulty } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function NewDefensePage() {
  return (
    <Suspense fallback={<PageLoading rows={1} />}>
      <NewDefense />
    </Suspense>
  );
}

function NewDefense() {
  const supabase = useSupabase();
  const router = useRouter();
  const params = useSearchParams();
  const { toast } = useToast();
  const [papers, setPapers] = useState<{ id: string; title: string; status: string }[] | null>(null);
  const [paperId, setPaperId] = useState(params.get("paper") ?? "");
  const [difficulty, setDifficulty] = useState<Difficulty>("moderate");
  const [count, setCount] = useState(5);
  const [max, setMax] = useState(15);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    supabase
      .from("papers")
      .select("id, title, status")
      .order("updated_at", { ascending: false })
      .then(({ data }) => {
        setPapers(data ?? []);
        if (!params.get("paper") && data?.[0]) setPaperId(data[0].id);
      });
    loadSettings(supabase).then((s) => setMax(s.max_questions_per_session));
  }, [supabase, params]);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    if (!paperId) return toast("Choose a paper first.", "error");
    setStarting(true);
    const res = await fetch("/api/defense/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paperId, difficulty, count }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setStarting(false);
      return toast(body.error ?? "Could not start the session.", "error");
    }
    router.push(`/defense/${body.sessionId}`);
  }

  if (!papers) return <PageLoading rows={1} />;

  return (
    <>
      <Link href="/defense" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Virtual panel
      </Link>
      <PageHeader title="New practice session" description="The panel will ask questions about the content of your paper." />

      {papers.length === 0 ? (
        <EmptyState
          icon={MessagesSquare}
          title="Upload a paper first"
          description="The virtual panel needs your paper to prepare relevant questions."
          action={<ButtonLink href="/papers/new">Upload paper</ButtonLink>}
        />
      ) : starting ? (
        <Card>
          <CardBody className="flex flex-col items-center py-16 text-center" role="status" aria-live="polite">
            <Loader2 className="h-10 w-10 animate-spin text-brand-600" aria-hidden />
            <p className="mt-4 text-lg font-semibold text-slate-900">The panel is reading your paper…</p>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              Preparing {count} {difficulty} question{count > 1 ? "s" : ""}. This can take up to a minute.
            </p>
          </CardBody>
        </Card>
      ) : (
        <form onSubmit={start} className="max-w-3xl space-y-6">
          <Card>
            <CardBody className="space-y-6 py-6">
              <Field label="Paper to defend" htmlFor="paper" required>
                <Select id="paper" value={paperId} onChange={(e) => setPaperId(e.target.value)}>
                  {papers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </Select>
              </Field>

              <fieldset>
                <legend className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                  <Gauge className="h-4 w-4" aria-hidden /> Difficulty
                </legend>
                <div className="grid gap-3 sm:grid-cols-3">
                  {DIFFICULTIES.map((d) => (
                    <label
                      key={d.value}
                      className={cn(
                        "cursor-pointer rounded-xl border p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500",
                        difficulty === d.value ? "border-brand-500 bg-brand-50 ring-1 ring-brand-500" : "border-slate-200 hover:border-slate-300",
                      )}
                    >
                      <input
                        type="radio"
                        name="difficulty"
                        value={d.value}
                        checked={difficulty === d.value}
                        onChange={() => setDifficulty(d.value)}
                        className="sr-only"
                      />
                      <span className="block font-semibold text-slate-900">{d.label}</span>
                      <span className="mt-1 block text-sm text-slate-500">{d.description}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div>
                <label htmlFor="count" className="flex justify-between text-sm font-medium text-slate-700">
                  <span>Number of questions</span>
                  <span className="tabular-nums text-brand-700">{count}</span>
                </label>
                <input
                  id="count"
                  type="range"
                  min={1}
                  max={max}
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className="mt-3 w-full accent-brand-700"
                />
                <div className="mt-1 flex justify-between text-xs text-slate-500">
                  <span>1</span>
                  <span>{max}</span>
                </div>
              </div>
            </CardBody>
          </Card>
          <div className="flex justify-end gap-2">
            <ButtonLink href="/defense" variant="outline">
              Cancel
            </ButtonLink>
            <Button type="submit" size="lg">
              <MessagesSquare className="h-4 w-4" aria-hidden /> Start session
            </Button>
          </div>
        </form>
      )}
    </>
  );
}
