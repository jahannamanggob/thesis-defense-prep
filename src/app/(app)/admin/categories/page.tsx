"use client";

import { useCallback, useEffect, useState } from "react";
import { FolderTree, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/misc";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import type { Category } from "@/lib/types";
import { formatDate } from "@/lib/utils";

type Row = Category & { papers: { count: number }[] };

export default function CategoriesPage() {
  const supabase = useSupabase();
  const { toast } = useToast();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<Partial<Category> | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    let query = supabase.from("research_categories").select("*, papers(count)").order("name");
    if (q.trim()) query = query.ilike("name", `%${q.trim().replace(/[%,()]/g, "")}%`);
    if (status) query = query.eq("is_active", status === "active");
    const { data, error } = await query;
    if (error) toast(error.message, "error");
    setRows((data as Row[]) ?? []);
    setLoading(false);
  }, [supabase, q, status, toast]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  async function save() {
    if (!editing) return;
    const name = (editing.name ?? "").trim();
    if (name.length < 2) {
      setNameError("Enter a category name (at least 2 characters).");
      return;
    }
    setNameError(null);
    setSaving(true);
    const payload = { name, description: editing.description?.trim() || null, is_active: editing.is_active ?? true };
    const { error } = editing.id
      ? await supabase.from("research_categories").update(payload).eq("id", editing.id)
      : await supabase.from("research_categories").insert(payload);
    setSaving(false);
    if (error) {
      if (error.code === "23505") setNameError("A category with this name already exists.");
      else toast(error.message, "error");
      return;
    }
    toast(editing.id ? "Category updated." : "Category added.");
    setEditing(null);
    load();
  }

  async function toggle(row: Row) {
    const { error } = await supabase.from("research_categories").update({ is_active: !row.is_active }).eq("id", row.id);
    if (error) return toast(error.message, "error");
    toast(`${row.name} ${row.is_active ? "hidden from" : "shown in"} the upload form.`);
    load();
  }

  async function remove() {
    if (!toDelete) return;
    setDeleting(true);
    const { error } = await supabase.from("research_categories").delete().eq("id", toDelete.id);
    setDeleting(false);
    if (error) {
      toast(error.code === "23503" ? "This category is used by uploaded papers. Deactivate it instead." : error.message, "error");
      return;
    }
    toast("Category deleted.");
    setToDelete(null);
    load();
  }

  return (
    <>
      <PageHeader
        title="Research Categories"
        description="Categories students choose from when uploading a paper."
        actions={
          <Button onClick={() => { setNameError(null); setEditing({ is_active: true }); }}>
            <Plus className="h-4 w-4" aria-hidden /> Add category
          </Button>
        }
      />
      <Card className="mb-4 p-3">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden />
            <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search categories…" className="pl-9" aria-label="Search categories" />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </div>
      </Card>

      {loading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : rows.length === 0 ? (
        <EmptyState icon={FolderTree} title="No categories found" />
      ) : (
        <Card>
          <ul className="divide-y divide-slate-100">
            {rows.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-slate-900">{c.name}</p>
                    <Badge tone={c.is_active ? "success" : "neutral"}>{c.is_active ? "Active" : "Inactive"}</Badge>
                  </div>
                  <p className="mt-0.5 text-sm text-slate-500">
                    {c.description || "No description"} · {c.papers?.[0]?.count ?? 0} paper(s) · added {formatDate(c.created_at)}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" onClick={() => toggle(c)}>
                    {c.is_active ? "Deactivate" : "Activate"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setNameError(null); setEditing(c); }} aria-label={`Edit ${c.name}`}>
                    <Pencil className="h-4 w-4" aria-hidden />
                  </Button>
                  <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setToDelete(c)} aria-label={`Delete ${c.name}`}>
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit category" : "Add category"}
        footer={
          <>
            <Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>Cancel</Button>
            <Button onClick={save} loading={saving} loadingText="Saving…">Save</Button>
          </>
        }
      >
        {editing && (
          <div className="space-y-4">
            <Field label="Name" htmlFor="cat-name" error={nameError} required>
              <Input id="cat-name" value={editing.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} maxLength={80} aria-invalid={!!nameError || undefined} />
            </Field>
            <Field label="Description" htmlFor="cat-desc" hint="Optional">
              <Textarea id="cat-desc" rows={3} value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </Field>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={editing.is_active ?? true} onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })} className="h-4 w-4 rounded border-slate-300" />
              Active (shown in the upload form)
            </label>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={remove}
        loading={deleting}
        title="Delete this category?"
        message={
          (toDelete?.papers?.[0]?.count ?? 0) > 0
            ? `"${toDelete?.name}" is used by ${toDelete?.papers?.[0]?.count} paper(s) and cannot be deleted. Deactivate it instead.`
            : `"${toDelete?.name}" will be permanently deleted.`
        }
        confirmLabel="Delete category"
      />
    </>
  );
}
