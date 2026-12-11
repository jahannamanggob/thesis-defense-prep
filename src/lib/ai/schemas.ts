import { z } from "zod";

const chapterEnum = z.enum(["introduction", "literature", "methodology", "results", "conclusions", "overall"]);
const sectionEnum = z.enum(["introduction", "literature", "methodology", "results", "conclusions"]);

export const AnalysisSchema = z.object({
  summary: z.string().describe("3-5 sentence overview of the paper's quality and readiness for defense"),
  overall_score: z.number().describe("Overall quality score from 0 to 100"),
  chapters: z
    .array(
      z.object({
        chapter: sectionEnum,
        detected: z.boolean().describe("Whether this chapter exists in the paper"),
        score: z.number().describe("Chapter quality score from 0 to 100 (0 if missing)"),
        remarks: z.string().describe("One or two sentences explaining the score"),
      }),
    )
    .describe("Exactly one entry per chapter, all five chapters"),
  findings: z.array(
    z.object({
      ref: z.string().describe("Short unique id like F1, F2"),
      chapter: chapterEnum,
      type: z.enum(["strength", "weakness", "research_gap", "unclear", "inconsistency", "missing"]),
      severity: z.enum(["low", "medium", "high"]),
      title: z.string(),
      description: z.string().describe("What the issue or strength is and why it matters"),
      evidence: z.string().describe("A short quote or location from the paper; empty string if none"),
    }),
  ),
  recommendations: z.array(
    z.object({
      finding_ref: z.string().describe("ref of the related finding, or empty string"),
      chapter: chapterEnum,
      title: z.string(),
      suggestion: z.string().describe("Concrete, actionable revision the student should make"),
      rationale: z.string().describe("Why this section needs revision"),
      priority: z.enum(["high", "medium", "low"]),
    }),
  ),
});
export type AnalysisResult = z.infer<typeof AnalysisSchema>;

export const QuestionsSchema = z.object({
  questions: z.array(
    z.object({
      chapter: chapterEnum,
      focus_area: z.string().describe("2-5 word topic label, e.g. 'Sampling technique'"),
      question: z.string(),
    }),
  ),
});
export type QuestionsResult = z.infer<typeof QuestionsSchema>;

export const EvaluationSchema = z.object({
  relevance: z.number().describe("0-25: does the answer address the question asked?"),
  accuracy: z.number().describe("0-25: is it consistent with the paper's actual content?"),
  clarity: z.number().describe("0-25: is it well organized and easy to follow?"),
  completeness: z.number().describe("0-25: does it cover all the points a panel expects?"),
  explanation: z.string().describe("Why these scores were given"),
  missing_points: z.string().describe("Missing or weak points, as short lines; empty string if none"),
  feedback: z.string().describe("Constructive, encouraging feedback addressed to the student"),
  suggested_improvement: z.string().describe("How to improve this answer"),
  sample_answer: z.string().describe("A strong model answer grounded in the paper"),
});
export type EvaluationResult = z.infer<typeof EvaluationSchema>;

export const FollowUpSchema = z.object({
  question: z.string(),
  focus_area: z.string(),
});
export type FollowUpResult = z.infer<typeof FollowUpSchema>;
