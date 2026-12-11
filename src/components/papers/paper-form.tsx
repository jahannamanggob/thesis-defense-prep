"use client";

import { useEffect, useRef, useState } from "react";
import { FileUp, FileText, X } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { academicYears, RESEARCH_TYPES } from "@/lib/constants";
import { allowedTypes, type ClientSettings, validateFile } from "@/lib/papers";
import type { Category, ResearchType } from "@/lib/types";
import { cn, formatBytes } from "@/lib/utils";

export interface PaperFormValues {
  title: string;
  category_id: string;
  research_type: ResearchType;
  academic_year: string;
  description: string;
}

export type PaperFormErrors = Partial<Record<keyof PaperFormValues | "file", string>>;

export function validatePaper(values: PaperFormValues): PaperFormErrors {
  const e: PaperFormErrors = {};
  if (values.title.trim().length < 5) e.title = "Enter the full research title (at least 5 characters).";
  if (values.title.length > 300) e.title = "The title is too long (max 300 characters).";
  if (!values.category_id) e.category_id = "Choose a category.";
  if (!values.academic_year) e.academic_year = "Choose the academic year.";
  return e;
}

/** Metadata fields shared by the upload page and the edit-details dialog. */
export function PaperFields({
  values,
  onChange,
  errors,
}: {
  values: PaperFormValues;
  onChange: (v: PaperFormValues) => void;
  errors: PaperFormErrors;
}) {
  const supabase = useSupabase();
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    supabase
      .from("research_categories")
      .select("*")
      .order("name")
      .then(({ data }) => setCategories(((data as Category[]) ?? []).filter((c) => c.is_active || c.id === values.category_id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase]);

  const set = <K extends keyof PaperFormValues>(k: K, v: PaperFormValues[K]) => onChange({ ...values, [k]: v });
  const invalid = (k: keyof PaperFormErrors) => ({
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": errors[k] ? `${k}-error` : undefined,
  });

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Research title" htmlFor="title" error={errors.title} required className="sm:col-span-2">
        <Input id="title" value={values.title} onChange={(e) => set("title", e.target.value)} maxLength={300} {...invalid("title")} />
      </Field>
      <Field label="Category" htmlFor="category_id" error={errors.category_id} required>
        <Select id="category_id" value={values.category_id} onChange={(e) => set("category_id", e.target.value)} {...invalid("category_id")}>
          <option value="">Select a category…</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Research type" htmlFor="research_type" required>
        <Select id="research_type" value={values.research_type} onChange={(e) => set("research_type", e.target.value as ResearchType)}>
          {RESEARCH_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Academic year" htmlFor="academic_year" error={errors.academic_year} required>
        <Select id="academic_year" value={values.academic_year} onChange={(e) => set("academic_year", e.target.value)} {...invalid("academic_year")}>
          {academicYears().map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Short description" htmlFor="description" hint="Optional — a sentence or two about your study" className="sm:col-span-2">
        <Textarea id="description" rows={3} value={values.description} onChange={(e) => set("description", e.target.value)} maxLength={1000} />
      </Field>
    </div>
  );
}

/** Drag-and-drop file picker with client-side validation. */
export function FileDrop({
  file,
  onFile,
  settings,
  error,
  onError,
}: {
  file: File | null;
  onFile: (f: File | null) => void;
  settings: ClientSettings;
  error?: string;
  onError: (msg: string | undefined) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const types = allowedTypes(settings);

  const pick = (f: File | undefined) => {
    if (!f) return;
    const err = validateFile(f, settings);
    onError(err ?? undefined);
    onFile(err ? null : f);
  };

  if (file) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-brand-200 bg-brand-50/50 p-4">
        <FileText className="h-8 w-8 shrink-0 text-brand-600" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-slate-900">{file.name}</p>
          <p className="text-xs text-slate-500">{formatBytes(file.size)}</p>
        </div>
        <button
          type="button"
          onClick={() => onFile(null)}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-slate-800"
          aria-label="Remove selected file"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          pick(e.dataTransfer.files[0]);
        }}
        className={cn(
          "flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
          drag ? "border-brand-500 bg-brand-50" : error ? "border-red-300 bg-red-50/40" : "border-slate-300 bg-white hover:border-brand-400 hover:bg-slate-50",
        )}
        aria-describedby="file-help"
      >
        <FileUp className="h-9 w-9 text-brand-500" aria-hidden />
        <span className="mt-3 text-sm font-medium text-slate-800">
          <span className="text-brand-700 underline underline-offset-2">Choose a file</span> or drag it here
        </span>
        <span id="file-help" className="mt-1 text-xs text-slate-500">
          {types.map((t) => t.toUpperCase()).join(" or ")} · up to {settings.max_upload_mb} MB · text-based (not scanned) works best
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={types.map((t) => `.${t}`).join(",")}
        className="sr-only"
        onChange={(e) => pick(e.target.files?.[0])}
        aria-label="Upload research paper"
        tabIndex={-1}
      />
      {error && (
        <p className="mt-2 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
