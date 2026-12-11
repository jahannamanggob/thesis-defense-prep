"use client";

import { useState } from "react";
import { ChevronDown, MessageSquareQuote } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/misc";
import type { DefenseAnswer } from "@/lib/types";
import { cn, scoreBand } from "@/lib/utils";

export const totalScore = (a: DefenseAnswer) => a.relevance_score + a.accuracy_score + a.clarity_score + a.completeness_score;

const CRITERIA: { key: keyof DefenseAnswer; label: string; help: string }[] = [
  { key: "relevance_score", label: "Relevance", help: "Did you answer the question asked?" },
  { key: "accuracy_score", label: "Accuracy", help: "Is it consistent with your paper?" },
  { key: "clarity_score", label: "Clarity", help: "Is it organized and easy to follow?" },
  { key: "completeness_score", label: "Completeness", help: "Did you cover the expected points?" },
];

/** Shows the score breakdown and feedback for one evaluated answer. */
export function EvaluationCard({ answer, defaultOpenSample = false }: { answer: DefenseAnswer; defaultOpenSample?: boolean }) {
  const [showSample, setShowSample] = useState(defaultOpenSample);
  const total = totalScore(answer);
  const band = scoreBand(total);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3 sm:w-44 sm:flex-col sm:items-start sm:gap-1">
          <p className="text-4xl font-bold tabular-nums text-slate-900">
            {total}
            <span className="text-lg font-medium text-slate-500">/100</span>
          </p>
          <Badge tone={band.tone}>{band.label}</Badge>
        </div>
        <dl className="grid flex-1 gap-3 sm:grid-cols-2">
          {CRITERIA.map((c) => {
            const v = answer[c.key] as number;
            return (
              <div key={c.key}>
                <dt className="flex justify-between text-sm">
                  <span className="font-medium text-slate-700" title={c.help}>
                    {c.label}
                  </span>
                  <span className="tabular-nums text-slate-500">{v}/25</span>
                </dt>
                <dd>
                  <ProgressBar value={(v / 25) * 100} className="mt-1" label={`${c.label}: ${v} of 25`} />
                </dd>
              </div>
            );
          })}
        </dl>
      </div>

      <div className="rounded-lg bg-brand-50/60 p-4">
        <p className="text-sm font-semibold text-brand-900">Panel feedback</p>
        <p className="mt-1 text-sm leading-relaxed text-slate-700">{answer.feedback}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="text-sm font-semibold text-slate-900">Why this score</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">{answer.explanation}</p>
        </div>
        {answer.missing_points && (
          <div>
            <p className="text-sm font-semibold text-slate-900">Missing or weak points</p>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-sm text-slate-600">
              {answer.missing_points
                .split("\n")
                .map((l) => l.replace(/^[-•*]\s*/, "").trim())
                .filter(Boolean)
                .map((l) => (
                  <li key={l}>{l}</li>
                ))}
            </ul>
          </div>
        )}
      </div>

      {answer.suggested_improvement && (
        <div>
          <p className="text-sm font-semibold text-slate-900">How to improve</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">{answer.suggested_improvement}</p>
        </div>
      )}

      {answer.sample_answer && (
        <div className="rounded-lg border border-slate-200">
          <button
            onClick={() => setShowSample((s) => !s)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold text-slate-900"
            aria-expanded={showSample}
          >
            <span className="flex items-center gap-2">
              <MessageSquareQuote className="h-4 w-4 text-brand-600" aria-hidden /> Sample answer based on your paper
            </span>
            <ChevronDown className={cn("h-4 w-4 transition-transform", showSample && "rotate-180")} aria-hidden />
          </button>
          {showSample && <p className="border-t border-slate-100 px-4 py-3 text-sm leading-relaxed text-slate-700">{answer.sample_answer}</p>}
        </div>
      )}
    </div>
  );
}
