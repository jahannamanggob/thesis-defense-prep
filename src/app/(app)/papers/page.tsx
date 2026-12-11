"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Download, FileText, MoreHorizontal, Search, Trash2, Upload } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/misc";
import { ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { deletePaper, downloadPaper } from "@/lib/papers";
import { RESEARCH_TYPES } from "@/lib/constants";
import type { Category, PaperOverview } from "@/lib/types";
import { errorMessage, formatBytes, formatDate, scoreBand } from "@/lib/utils";

export default function PapersPage() {
  const supabase = useSupabase();
  const { toast } = useToast();
  const [papers, setPapers] = useState<PaperOverview[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [year, setYear] = useState("");
  const [toDelete, setToDelete] = useState<PaperOverview | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    let query = supabase.from("v_paper_overview").select("*").order("updated_at", { ascending: false });
    if (q.trim()) query = query.or(`title.ilike.%${q.trim().replace(/[%,()]/g, "")}%,description.ilike.%${q.trim().replace(/[%,()]/g, "")}%`);
    if (category) query = query.eq("category_id", category);
    if (status) query = query.eq("status", status);
    if (year) query = query.eq("academic_year", year);
    const { data, error } = await query;
    if (error) toast(error.message, "error");
    setPapers((data as PaperOverview[]) ?? []);
    setLoading(false);
  }, [supabase, q, category, status, year, toast]);

  useEffect(() => {
    const t = setTimeout(load, 300); // debounce live search
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    supabase.from("research_categories").select("*").order("name").then(({ data }) => setCategories((data as Category[]) ?? []));
  }, [supabase]);

  const years = [...new Set(papers.map((p) => p.academic_year))];
  const filtersActive = q || category || status || year;

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deletePaper(supabase, toDelete);
      toast("Paper deleted.");
      setToDelete(null);
      load();
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="My Papers"
        description="Upload, manage, and analyze your thesis and capstone manuscripts."
        actions={
          <ButtonLink href="/papers/new">
            <Upload className="h-4 w-4" aria-hidden /> Upload paper
          </ButtonLink>
        }
      />

      <Card className="mb-4 p-3">
        <div className="grid gap-3 md:grid-cols-[1fr_auto_auto_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden />
            <Input
              type="search"
              placeholder="Search by title or description…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9"
              aria-label="Search papers"
            />
          </div>
          <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
            <option value="">All statuses</option>
            <option value="uploaded">Not analyzed</option>
            <option value="processing">Analyzing</option>
            <option value="analyzed">Analyzed</option>
            <option value="failed">Failed</option>
          </Select>
          <Select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Filter by academic year">
            <option value="">All years</option>
            {years.map((y) => (
              <option key={y} value={y}>
                AY {y}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : papers.length === 0 ? (
        filtersActive ? (
          <EmptyState
            icon={Search}
            title="No papers match your filters"
            description="Try a different keyword or clear the filters."
            action={
              <Button variant="outline" onClick={() => { setQ(""); setCategory(""); setStatus(""); setYear(""); }}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={FileText}
            title="No papers yet"
            description="Upload your thesis or capstone paper in PDF or DOCX format to get started."
            action={<ButtonLink href="/papers/new"><Upload className="h-4 w-4" aria-hidden /> Upload paper</ButtonLink>}
          />
        )
      ) : (
        <Card>
          <p className="sr-only" aria-live="polite">{papers.length} papers found</p>
          <ul className="divide-y divide-slate-100">
            {papers.map((p) => (
              <li key={p.id} className="relative flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4 sm:px-5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-xs font-bold uppercase text-brand-700">
                  {p.file_type}
                </div>
                <div className="min-w-0 flex-1">
                  <Link href={`/papers/${p.id}`} className="font-medium text-slate-900 hover:text-brand-700 hover:underline">
                    {p.title}
                  </Link>
                  <p className="mt-0.5 text-sm text-slate-500">
                    {p.category_name} · {RESEARCH_TYPES.find((t) => t.value === p.research_type)?.label} · AY {p.academic_year} ·{" "}
                    {formatBytes(p.file_size)} · Uploaded {formatDate(p.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-3 pl-15 sm:pl-0">
                  <StatusBadge status={p.status} />
                  {p.latest_score != null && <Badge tone={scoreBand(p.latest_score).tone}>Score {p.latest_score}</Badge>}
                  <div className="relative">
                    <button
                      onClick={() => setMenu(menu === p.id ? null : p.id)}
                      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                      aria-label={`More actions for ${p.title}`}
                      aria-expanded={menu === p.id}
                      aria-haspopup="menu"
                    >
                      <MoreHorizontal className="h-5 w-5" />
                    </button>
                    {menu === p.id && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setMenu(null)} aria-hidden />
                        <div role="menu" className="animate-pop-in absolute right-0 z-20 mt-1 w-44 rounded-lg border border-slate-200 bg-white py-1 shadow-[var(--shadow-pop)]">
                          <Link role="menuitem" href={`/papers/${p.id}`} className="block px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                            View details
                          </Link>
                          <button
                            role="menuitem"
                            onClick={() => {
                              setMenu(null);
                              downloadPaper(supabase, p.file_path, p.file_name).catch((e) => toast(errorMessage(e), "error"));
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                          >
                            <Download className="h-4 w-4" aria-hidden /> Download
                          </button>
                          <button
                            role="menuitem"
                            onClick={() => {
                              setMenu(null);
                              setToDelete(p);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden /> Delete
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete this paper?"
        message={
          <>
            <strong className="text-slate-800">{toDelete?.title}</strong> and all of its analysis reports, recommendations, and defense
            sessions will be permanently deleted. This cannot be undone.
          </>
        }
        confirmLabel="Delete paper"
      />
    </>
  );
}
