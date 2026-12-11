import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, requireUser } from "@/lib/server/auth";
import { generateQuestions, getPaperText, pickEngine } from "@/lib/ai/engine";
import { getSettings } from "@/lib/server/settings";
import { chapterByCode, chapterById } from "@/lib/constants";

export const maxDuration = 300;

const Body = z.object({
  paperId: z.string().uuid(),
  difficulty: z.enum(["easy", "moderate", "difficult"]),
  count: z.number().int().min(1).max(20),
});

export async function POST(req: Request) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { supabase, user } = auth;

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError("Please choose a paper, a difficulty, and a valid number of questions.");
  const { paperId, difficulty, count } = parsed.data;

  const settings = await getSettings(supabase);
  if (count > settings.max_questions_per_session) {
    return jsonError(`You can request at most ${settings.max_questions_per_session} questions per session.`);
  }

  const { data: paper } = await supabase
    .from("papers")
    .select("id, user_id, title, file_path, file_type")
    .eq("id", paperId)
    .maybeSingle();
  if (!paper || paper.user_id !== user.id) return jsonError("Paper not found.", 404);

  let text: string;
  try {
    text = await getPaperText(supabase, paper);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Could not read the paper.", 422);
  }

  // Target the weakest areas from the latest analysis, if there is one.
  const { data: latest } = await supabase
    .from("analysis_reports")
    .select("id")
    .eq("paper_id", paperId)
    .eq("status", "completed")
    .order("completed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  let weakAreas: string[] = [];
  let weakChapters: string[] = [];
  if (latest) {
    const { data: findings } = await supabase
      .from("analysis_findings")
      .select("title, chapter_id, severity, finding_type")
      .eq("report_id", latest.id)
      .neq("finding_type", "strength")
      .order("severity", { ascending: true })
      .limit(8);
    weakAreas = (findings ?? []).map((f) => `${f.title} (${chapterById(f.chapter_id)?.short})`);
    weakChapters = [...new Set((findings ?? []).map((f) => chapterById(f.chapter_id)?.code ?? "overall"))];
  }

  const engine = await pickEngine(supabase);
  const generated = await generateQuestions(engine, text, { title: paper.title, difficulty, count, weakAreas, weakChapters });

  const { data: session, error } = await supabase
    .from("defense_sessions")
    .insert({ paper_id: paperId, difficulty, question_count: generated.questions.length, engine: generated.engine })
    .select("id")
    .single();
  if (error || !session) return jsonError(error?.message ?? "Could not create the session.", 500);

  const { error: qError } = await supabase.from("defense_questions").insert(
    generated.questions.map((q, i) => ({
      session_id: session.id,
      chapter_id: chapterByCode(q.chapter).id,
      sequence_no: i + 1,
      question_text: q.question,
      focus_area: q.focus_area,
    })),
  );
  if (qError) {
    await supabase.from("defense_sessions").delete().eq("id", session.id);
    return jsonError(qError.message, 500);
  }

  return NextResponse.json({ sessionId: session.id, engine: generated.engine });
}
