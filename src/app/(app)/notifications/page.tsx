"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck, FileCheck2, Megaphone, MessagesSquare, Settings2, Trash2, TriangleAlert } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { useAuth } from "@/components/layout/auth-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader, PageLoading, Segmented } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import type { Announcement, Notification } from "@/lib/types";
import { cn, formatDate, timeAgo } from "@/lib/utils";

const ICONS: Record<Notification["type"], LucideIcon> = {
  analysis: TriangleAlert,
  report: FileCheck2,
  defense: MessagesSquare,
  announcement: Megaphone,
  system: Settings2,
};

export default function NotificationsPage() {
  const supabase = useSupabase();
  const { refreshUnread } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState<Notification[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const load = useCallback(async () => {
    const [n, a] = await Promise.all([
      supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.from("announcements").select("*").eq("is_published", true).order("published_at", { ascending: false }).limit(5),
    ]);
    setItems((n.data as Notification[]) ?? []);
    setAnnouncements((a.data as Announcement[]) ?? []);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  async function markRead(ids: string[]) {
    if (!ids.length) return;
    setItems((all) => all.map((n) => (ids.includes(n.id) ? { ...n, is_read: true } : n)));
    await supabase.from("notifications").update({ is_read: true }).in("id", ids);
    refreshUnread();
  }

  async function remove(id: string) {
    setItems((all) => all.filter((n) => n.id !== id));
    const { error } = await supabase.from("notifications").delete().eq("id", id);
    if (error) toast(error.message, "error");
    refreshUnread();
  }

  if (loading) return <PageLoading rows={2} />;
  const unread = items.filter((n) => !n.is_read);
  const visible = filter === "unread" ? unread : items;

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Processing updates, available reports, and system announcements."
        actions={
          <Button variant="outline" onClick={() => markRead(unread.map((n) => n.id))} disabled={!unread.length}>
            <CheckCheck className="h-4 w-4" aria-hidden /> Mark all as read
          </Button>
        }
      />

      {announcements.length > 0 && (
        <section aria-labelledby="ann" className="mb-6">
          <h2 id="ann" className="sr-only">Announcements</h2>
          <div className="space-y-3">
            {announcements.slice(0, 2).map((a) => (
              <div key={a.id} className="flex gap-3 rounded-xl border border-accent-300/60 bg-accent-50 p-4">
                <Megaphone className="mt-0.5 h-5 w-5 shrink-0 text-accent-600" aria-hidden />
                <div>
                  <p className="font-semibold text-slate-900">{a.title}</p>
                  <p className="mt-0.5 whitespace-pre-line text-sm text-slate-700">{a.body}</p>
                  <p className="mt-1 text-xs text-slate-500">{formatDate(a.published_at, true)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mb-4">
        <Segmented
          label="Filter notifications"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: items.length },
            { value: "unread", label: "Unread", count: unread.length },
          ]}
        />
      </div>

      {visible.length === 0 ? (
        <EmptyState icon={Bell} title={filter === "unread" ? "You're all caught up" : "No notifications yet"} description="We'll let you know when an analysis finishes or a report is ready." />
      ) : (
        <Card>
          <ul className="divide-y divide-slate-100">
            {visible.map((n) => {
              const Icon = ICONS[n.type];
              return (
                <li key={n.id} className={cn("flex gap-3 px-5 py-4", !n.is_read && "bg-brand-50/40")}>
                  <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", n.type === "analysis" ? "bg-red-50 text-red-600" : "bg-brand-50 text-brand-700")}>
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className={cn("text-sm text-slate-900", !n.is_read && "font-semibold")}>
                        {!n.is_read && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-brand-600 align-middle" aria-label="Unread" />}
                        {n.title}
                      </p>
                      <span className="shrink-0 text-xs text-slate-500">{timeAgo(n.created_at)}</span>
                    </div>
                    <p className="mt-0.5 text-sm text-slate-600">{n.message}</p>
                    <div className="mt-2 flex flex-wrap gap-3 text-sm">
                      {n.link && (
                        <Link href={n.link} onClick={() => markRead([n.id])} className="font-medium text-brand-700 hover:underline">
                          Open
                        </Link>
                      )}
                      {!n.is_read && (
                        <button onClick={() => markRead([n.id])} className="text-slate-500 hover:text-slate-800">
                          Mark as read
                        </button>
                      )}
                      <button onClick={() => remove(n.id)} className="inline-flex items-center gap-1 text-slate-500 hover:text-red-600" aria-label={`Delete notification: ${n.title}`}>
                        <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}
