"use client";

import { useState } from "react";
import { ChevronDown, Lightbulb } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { chapterById, PRIORITIES, REC_STATUSES } from "@/lib/constants";
import type { Recommendation, RecStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

/** One recommendation with its rationale and a status control (pending / in progress / completed). */
export function RecommendationItem({
  rec,
  onChange,
  context,
}: {
  rec: Recommendation;
  onChange: (r: Recommendation) => void;
  context?: React.ReactNode;
}) {
  const supabase = useSupabase();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  async function setStatus(status: RecStatus) {
    if (status === rec.status) return;
    setSaving(true);
    const prev = rec;
    onChange({ ...rec, status }); // optimistic update
    const { data, error } = await supabase.from("recommendations").update({ status }).eq("id", rec.id).select("*").single();
    setSaving(false);
    if (error) {
      onChange(prev);
      toast(error.message, "error");
      return;
    }
    onChange(data as Recommendation);
    toast(`Marked as ${REC_STATUSES[status].label.toLowerCase()}.`);
  }

  return (
    <div className={cn("px-5 py-4", rec.status === "completed" && "bg-slate-50/60")}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <Lightbulb
          className={cn("mt-0.5 hidden h-5 w-5 shrink-0 sm:block", rec.status === "completed" ? "text-emerald-500" : "text-accent-500")}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={PRIORITIES[rec.priority].tone}>{PRIORITIES[rec.priority].label}</Badge>
            <span className="text-xs text-slate-500">{chapterById(rec.chapter_id)?.name}</span>
            {context}
          </div>
          <p className={cn("mt-1.5 font-medium text-slate-900", rec.status === "completed" && "text-slate-500 line-through decoration-slate-300")}>
            {rec.title}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">{rec.suggestion}</p>
          <button
            onClick={() => setOpen((o) => !o)}
            className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
            aria-expanded={open}
          >
            Why does this need revision?
            <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden />
          </button>
          {open && <p className="mt-2 rounded-lg bg-brand-50/60 p-3 text-sm leading-relaxed text-slate-700">{rec.rationale}</p>}
        </div>
        <div className="shrink-0">
          <label className="sr-only" htmlFor={`status-${rec.id}`}>
            Status of “{rec.title}”
          </label>
          <select
            id={`status-${rec.id}`}
            value={rec.status}
            disabled={saving}
            onChange={(e) => setStatus(e.target.value as RecStatus)}
            className={cn(
              "h-9 rounded-lg border px-2.5 pr-8 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-500/25",
              rec.status === "completed"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : rec.status === "in_progress"
                  ? "border-sky-200 bg-sky-50 text-sky-800"
                  : "border-slate-300 bg-white text-slate-700",
            )}
          >
            {(Object.keys(REC_STATUSES) as RecStatus[]).map((s) => (
              <option key={s} value={s}>
                {REC_STATUSES[s].label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
