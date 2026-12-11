"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MessagesSquare, Plus } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { EmptyState, PageHeader, PageLoading } from "@/components/ui/misc";
import type { SessionSummary } from "@/lib/types";
import { formatDate, scoreBand } from "@/lib/utils";

export default function DefenseListPage() {
  const supabase = useSupabase();
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [difficulty, setDifficulty] = useState("");

  useEffect(() => {
    let query = supabase.from("v_session_summary").select("*").order("started_at", { ascending: false });
    if (status) query = query.eq("status", status);
    if (difficulty) query = query.eq("difficulty", difficulty);
    query.then(({ data }) => {
      setSessions((data as SessionSummary[]) ?? []);
      setLoading(false);
    });
  }, [supabase, status, difficulty]);

  return (
    <>
      <PageHeader
        title="Virtual Panel"
        description="Rehearse your defense with questions generated from your own paper."
        actions={
          <ButtonLink href="/defense/new">
            <Plus className="h-4 w-4" aria-hidden /> New practice session
          </ButtonLink>
        }
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status" className="w-auto">
          <option value="">All sessions</option>
          <option value="in_progress">In progress</option>
          <option value="completed">Completed</option>
        </Select>
        <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} aria-label="Filter by difficulty" className="w-auto">
          <option value="">All difficulties</option>
          <option value="easy">Easy</option>
          <option value="moderate">Moderate</option>
          <option value="difficult">Difficult</option>
        </Select>
      </div>
      {loading ? (
        <PageLoading rows={2} />
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={MessagesSquare}
          title={status || difficulty ? "No sessions match these filters" : "No practice sessions yet"}
          description="Choose a paper, pick a difficulty, and answer the panel's questions one at a time."
          action={<ButtonLink href="/defense/new">Start practicing</ButtonLink>}
        />
      ) : (
        <Card>
          <ul className="divide-y divide-slate-100">
            {sessions.map((s) => (
              <li key={s.session_id}>
                <Link href={`/defense/${s.session_id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-900">{s.paper_title}</p>
                    <p className="mt-0.5 text-sm text-slate-500">
                      {formatDate(s.started_at, true)} · {s.answered_questions}/{s.total_questions} answered
                    </p>
                  </div>
                  <Badge tone="brand" className="capitalize">{s.difficulty}</Badge>
                  <StatusBadge status={s.status} />
                  <span className="w-16 text-right">
                    {s.average_score != null ? (
                      <span className="text-lg font-semibold tabular-nums" title={scoreBand(s.average_score).label}>
                        {s.average_score}
                      </span>
                    ) : (
                      <span className="text-sm text-slate-500">—</span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
