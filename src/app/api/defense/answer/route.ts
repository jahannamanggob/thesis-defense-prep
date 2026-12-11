import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, requireUser } from "@/lib/server/auth";
import { evaluateAnswer, getPaperText, pickEngine } from "@/lib/ai/engine";
import { clamp } from "@/lib/utils";

export const maxDuration = 300;

const Body = z.object({
  questionId: z.string().uuid(),
  answer: z.string().trim().min(1, "Please type your answer first.").max(8000, "Your answer is too long (max 8,000 characters)."),
});

/** Evaluates one answer for relevance, accuracy, clarity, and completeness. */
export async function POST(req: Request) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { supabase } = auth;

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid answer.");
  const { questionId, answer } = parsed.data;

  // RLS guarantees the question belongs to the signed-in student.
  const { data: question } = await supabase
    .from("defense_questions")
    .select("id, question_text, session_id, defense_sessions(id, status, difficulty, paper_id, papers(id, title, file_path, file_type))")
    .eq("id", questionId)
    .maybeSingle();
  if (!question) return jsonError("Question not found.", 404);

  const session = question.defense_sessions as unknown as {
    id: string;
    status: string;
    difficulty: "easy" | "moderate" | "difficult";
    papers: { id: string; title: string; file_path: string; file_type: "pdf" | "docx" };
  };
  if (session.status !== "in_progress") return jsonError("This session is already finished.");

  const { data: existing } = await supabase.from("defense_answers").select("id").eq("question_id", questionId).maybeSingle();
  if (existing) return jsonError("This question has already been answered.");

  const text = await getPaperText(supabase, session.papers);
  const engine = await pickEngine(supabase);
  const ev = await evaluateAnswer(engine, text, {
    question: question.question_text,
    answer,
    difficulty: session.difficulty,
    title: session.papers.title,
  });

  const { data: saved, error } = await supabase
    .from("defense_answers")
    .insert({
      question_id: questionId,
      answer_text: answer,
      relevance_score: clamp(ev.relevance, 0, 25),
      accuracy_score: clamp(ev.accuracy, 0, 25),
      clarity_score: clamp(ev.clarity, 0, 25),
      completeness_score: clamp(ev.completeness, 0, 25),
      explanation: ev.explanation,
      missing_points: ev.missing_points || null,
      feedback: ev.feedback,
      suggested_improvement: ev.suggested_improvement || null,
      sample_answer: ev.sample_answer || null,
    })
    .select("*")
    .single();
  if (error) return jsonError(error.message, 500);

  return NextResponse.json({ answer: saved });
}
