import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, requireUser } from "@/lib/server/auth";
import { generateFollowUp, getPaperText, pickEngine } from "@/lib/ai/engine";

export const maxDuration = 300;

const Body = z.object({ questionId: z.string().uuid() });

/** Generates a follow-up question based on the student's previous answer. */
export async function POST(req: Request) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { supabase } = auth;

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError("Invalid request.");
  const { questionId } = parsed.data;

  const { data: question } = await supabase
    .from("defense_questions")
    .select(
      "id, question_text, chapter_id, session_id, defense_answers(answer_text, missing_points), defense_sessions(id, status, difficulty, papers(id, title, file_path, file_type))",
    )
    .eq("id", questionId)
    .maybeSingle();
  if (!question) return jsonError("Question not found.", 404);

  const session = question.defense_sessions as unknown as {
    id: string;
    status: string;
    difficulty: "easy" | "moderate" | "difficult";
    papers: { id: string; title: string; file_path: string; file_type: "pdf" | "docx" };
  };
  const answerRow = (Array.isArray(question.defense_answers) ? question.defense_answers[0] : question.defense_answers) as
    | { answer_text: string; missing_points: string | null }
    | undefined;
  if (session.status !== "in_progress") return jsonError("This session is already finished.");
  if (!answerRow) return jsonError("Answer the question before asking for a follow-up.");

  const { data: child } = await supabase.from("defense_questions").select("id").eq("parent_question_id", questionId).maybeSingle();
  if (child) return jsonError("A follow-up was already asked for this question.");

  const text = await getPaperText(supabase, session.papers);
  const engine = await pickEngine(supabase);
  const fu = await generateFollowUp(engine, text, {
    question: question.question_text,
    answer: answerRow.answer_text,
    difficulty: session.difficulty,
    missingPoints: answerRow.missing_points,
  });

  const { data: last } = await supabase
    .from("defense_questions")
    .select("sequence_no")
    .eq("session_id", session.id)
    .order("sequence_no", { ascending: false })
    .limit(1)
    .single();

  const { data: saved, error } = await supabase
    .from("defense_questions")
    .insert({
      session_id: session.id,
      chapter_id: question.chapter_id,
      parent_question_id: questionId,
      sequence_no: (last?.sequence_no ?? 0) + 1,
      question_text: fu.question,
      focus_area: fu.focus_area,
    })
    .select("*")
    .single();
  if (error) return jsonError(error.message, 500);
  return NextResponse.json({ question: saved });
}
