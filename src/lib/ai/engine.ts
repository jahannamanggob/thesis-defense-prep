import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { analyzeWithClaude, evaluateWithClaude, followUpWithClaude, isClaudeConfigured, questionsWithClaude } from "./claude";
import { analyzeOffline, evaluateOffline, followUpOffline, questionsOffline } from "./offline";
import { countWords, extractDocumentText } from "./extract";
import type { AnalysisResult, EvaluationResult } from "./schemas";
import { getSettings } from "@/lib/server/settings";
import { chapterByCode } from "@/lib/constants";
import type { Difficulty } from "@/lib/types";
import { clamp } from "@/lib/utils";

export type Engine = "ai" | "offline";

/** Uses Claude when an API key is configured and the admin has not switched AI off. */
export async function pickEngine(supabase: SupabaseClient): Promise<Engine> {
  const settings = await getSettings(supabase);
  return isClaudeConfigured() && settings.ai_analysis_enabled ? "ai" : "offline";
}

/** Returns the paper's extracted text, extracting and caching it on first use. */
export async function getPaperText(supabase: SupabaseClient, paper: { id: string; file_path: string; file_type: "pdf" | "docx" }) {
  const { data: cached } = await supabase.from("paper_contents").select("content").eq("paper_id", paper.id).maybeSingle();
  if (cached?.content) return cached.content as string;

  const { data: file, error } = await supabase.storage.from("papers").download(paper.file_path);
  if (error || !file) throw new Error("The document file could not be downloaded from storage.");
  const text = await extractDocumentText(await file.arrayBuffer(), paper.file_type);
  if (countWords(text) < 150) {
    throw new Error(
      "Very little text could be read from this file. If it is a scanned PDF (images of pages), export it again as a text-based PDF or DOCX.",
    );
  }
  await supabase.from("paper_contents").upsert({ paper_id: paper.id, content: text, word_count: countWords(text) });
  return text;
}

/** Runs the full chapter-by-chapter analysis and stores the report. */
export async function runAnalysis(
  supabase: SupabaseClient,
  reportId: string,
  paper: { id: string; title: string; research_type: string; file_path: string; file_type: "pdf" | "docx" },
  engine: Engine,
) {
  try {
    const text = await getPaperText(supabase, paper);
    let result: AnalysisResult;
    let usedEngine: Engine = engine;
    let note = "";

    if (engine === "ai") {
      try {
        const out = await analyzeWithClaude(text, { title: paper.title, researchType: paper.research_type });
        result = out.result;
        if (out.truncated) note = " Note: the document was very long, so only the first ~600,000 characters were analyzed.";
      } catch (err) {
        console.error("Claude analysis failed, using offline analyzer:", err);
        result = analyzeOffline(text);
        usedEngine = "offline";
        note = " (The AI service was unavailable, so the offline analyzer was used.)";
      }
    } else {
      result = analyzeOffline(text);
    }

    await saveAnalysis(supabase, reportId, result);
    const { error } = await supabase
      .from("analysis_reports")
      .update({
        status: "completed",
        engine: usedEngine,
        overall_score: clamp(result.overall_score, 0, 100),
        summary: result.summary + note,
        completed_at: new Date().toISOString(),
      })
      .eq("id", reportId);
    if (error) throw error;
  } catch (err) {
    console.error("Analysis failed:", err);
    await supabase
      .from("analysis_reports")
      .update({
        status: "failed",
        error_message: err instanceof Error ? err.message : "Unknown error while analyzing the document.",
        completed_at: new Date().toISOString(),
      })
      .eq("id", reportId);
  }
}

async function saveAnalysis(supabase: SupabaseClient, reportId: string, result: AnalysisResult) {
  // Chapter scores (M:N junction) — one row per chapter, deduplicated
  const seen = new Set<number>();
  const chapterRows = result.chapters
    .map((c) => ({
      report_id: reportId,
      chapter_id: chapterByCode(c.chapter).id,
      score: clamp(c.score, 0, 100),
      detected: c.detected,
      remarks: c.remarks,
    }))
    .filter((r) => !seen.has(r.chapter_id) && seen.add(r.chapter_id));
  if (chapterRows.length) {
    const { error } = await supabase.from("report_chapter_scores").insert(chapterRows);
    if (error) throw error;
  }

  // Findings
  const refToId = new Map<string, string>();
  if (result.findings.length) {
    const { data, error } = await supabase
      .from("analysis_findings")
      .insert(
        result.findings.map((f) => ({
          report_id: reportId,
          chapter_id: chapterByCode(f.chapter).id,
          finding_type: f.type,
          severity: f.severity,
          title: f.title.slice(0, 300),
          description: f.description,
          evidence: f.evidence || null,
        })),
      )
      .select("id");
    if (error) throw error;
    data?.forEach((row, i) => refToId.set(result.findings[i].ref, row.id));
  }

  // Recommendations
  if (result.recommendations.length) {
    const { error } = await supabase.from("recommendations").insert(
      result.recommendations.map((r) => ({
        report_id: reportId,
        finding_id: refToId.get(r.finding_ref) ?? null,
        chapter_id: chapterByCode(r.chapter).id,
        title: r.title.slice(0, 300),
        suggestion: r.suggestion,
        rationale: r.rationale,
        priority: r.priority,
      })),
    );
    if (error) throw error;
  }
}

export async function generateQuestions(
  engine: Engine,
  text: string,
  opts: { title: string; difficulty: Difficulty; count: number; weakAreas: string[]; weakChapters: string[] },
) {
  if (engine === "ai") {
    try {
      const out = await questionsWithClaude(text, opts);
      if (out.questions.length > 0) return { questions: out.questions.slice(0, opts.count), engine: "ai" as Engine };
    } catch (err) {
      console.error("Claude question generation failed, using offline generator:", err);
    }
  }
  return { questions: questionsOffline(text, opts).questions, engine: "offline" as Engine };
}

export async function evaluateAnswer(
  engine: Engine,
  text: string,
  opts: { question: string; answer: string; difficulty: Difficulty; title: string },
): Promise<EvaluationResult> {
  if (engine === "ai") {
    try {
      return await evaluateWithClaude(text, opts);
    } catch (err) {
      console.error("Claude evaluation failed, using offline evaluator:", err);
    }
  }
  return evaluateOffline(text, opts);
}

export async function generateFollowUp(
  engine: Engine,
  text: string,
  opts: { question: string; answer: string; difficulty: Difficulty; missingPoints: string | null },
) {
  if (engine === "ai") {
    try {
      return await followUpWithClaude(text, opts);
    } catch (err) {
      console.error("Claude follow-up failed, using offline generator:", err);
    }
  }
  return followUpOffline(text, opts);
}
