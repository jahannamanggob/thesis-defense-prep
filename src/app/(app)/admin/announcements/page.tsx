"use client";

import { useCallback, useEffect, useState } from "react";
import { Megaphone, Pencil, Plus, Trash2 } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { useAuth } from "@/components/layout/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/misc";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import type { Announcement } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export default function AnnouncementsPage() {
  const supabase = useSupabase();
  const { profile } = useAuth();
  const { toast } = useToast();
  const [rows, setRows] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Announcement> | null>(null);
  const [errors, setErrors] = useState<{ title?: string; body?: string }>({});
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<Announcement | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [publishing, setPublishing] = useState<Announcement | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from("announcements").select("*").order("created_at", { ascending: false });
    setRows((data as Announcement[]) ?? []);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    if (!editing) return;
    const e: typeof errors = {};
    if ((editing.title ?? "").trim().length < 3) e.title = "Enter a title (at least 3 characters).";
    if ((editing.body ?? "").trim().length < 5) e.body = "Write the announcement message.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    const payload = { title: editing.title!.trim(), body: editing.body!.trim() };
    const { error } = editing.id
      ? await supabase.from("announcements").update(payload).eq("id", editing.id)
      : await supabase.from("announcements").insert({ ...payload, is_published: !!editing.is_published, created_by: profile?.id });
    setSaving(false);
    if (error) return toast(error.message, "error");
    toast(editing.id ? "Announcement updated." : editing.is_published ? "Announcement published and students notified." : "Draft saved.");
    setEditing(null);
    load();
  }

  async function togglePublish(a: Announcement) {
    const { error } = await supabase.from("announcements").update({ is_published: !a.is_published }).eq("id", a.id);
    setPublishing(null);
    if (error) return toast(error.message, "error");
    toast(a.is_published ? "Announcement unpublished." : "Published — all active students were notified.");
    load();
  }

  async function remove() {
    if (!toDelete) return;
    setDeleting(true);
    const { error } = await supabase.from("announcements").delete().eq("id", toDelete.id);
    setDeleting(false);
    if (error) return toast(error.message, "error");
    toast("Announcement deleted.");
    setToDelete(null);
    load();
  }

  return (
    <>
      <PageHeader
        title="System Announcements"
        description="Publishing an announcement sends a notification to every active student."
        actions={
          <Button onClick={() => { setErrors({}); setEditing({ is_published: false }); }}>
            <Plus className="h-4 w-4" aria-hidden /> New announcement
          </Button>
        }
      />
      {loading ? (
        <div className="space-y-2">{[0, 1].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : rows.length === 0 ? (
        <EmptyState icon={Megaphone} title="No announcements yet" description="Post updates such as defense schedules, maintenance, or new features." />
      ) : (
        <div className="space-y-3">
          {rows.map((a) => (
            <Card key={a.id} className="p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-slate-900">{a.title}</h2>
                    <Badge tone={a.is_published ? "success" : "neutral"}>{a.is_published ? "Published" : "Draft"}</Badge>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{a.body}</p>
                  <p className="mt-2 text-xs text-slate-500">
                    Created {formatDate(a.created_at, true)}
                    {a.published_at && ` · Published ${formatDate(a.published_at, true)}`}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button size="sm" variant={a.is_published ? "ghost" : "secondary"} onClick={() => (a.is_published ? togglePublish(a) : setPublishing(a))}>
                    {a.is_published ? "Unpublish" : "Publish"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setErrors({}); setEditing(a); }} aria-label={`Edit ${a.title}`}>
                    <Pencil className="h-4 w-4" aria-hidden />
                  </Button>
                  <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setToDelete(a)} aria-label={`Delete ${a.title}`}>
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit announcement" : "New announcement"}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>Cancel</Button>
            <Button onClick={save} loading={saving} loadingText="Saving…">
              {editing?.id ? "Save changes" : editing?.is_published ? "Publish now" : "Save draft"}
            </Button>
          </>
        }
      >
        {editing && (
          <div className="space-y-4">
            <Field label="Title" htmlFor="ann-title" error={errors.title} required>
              <Input id="ann-title" value={editing.title ?? ""} maxLength={150} onChange={(e) => setEditing({ ...editing, title: e.target.value })} aria-invalid={!!errors.title || undefined} />
            </Field>
            <Field label="Message" htmlFor="ann-body" error={errors.body} required>
              <Textarea id="ann-body" rows={6} value={editing.body ?? ""} onChange={(e) => setEditing({ ...editing, body: e.target.value })} aria-invalid={!!errors.body || undefined} />
            </Field>
            {!editing.id && (
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={!!editing.is_published} onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })} className="h-4 w-4 rounded border-slate-300" />
                Publish immediately and notify all students
              </label>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!publishing}
        onClose={() => setPublishing(null)}
        onConfirm={() => publishing && togglePublish(publishing)}
        tone="primary"
        title="Publish this announcement?"
        message="Every active student will receive a notification. This cannot be unsent."
        confirmLabel="Publish"
      />
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={remove}
        loading={deleting}
        title="Delete this announcement?"
        message={`"${toDelete?.title}" will be permanently deleted. Notifications already sent will remain in students' inboxes.`}
        confirmLabel="Delete"
      />
    </>
  );
}
