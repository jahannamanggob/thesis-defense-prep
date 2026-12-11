import type { ChapterCode, Difficulty, FindingType, Priority, RecStatus, ResearchType } from "./types";

export const APP_NAME = "ThesisPrep AI";
export const APP_TAGLINE = "Analyze your paper. Rehearse your defense. Walk in ready.";

export const CHAPTERS: { id: number; code: ChapterCode; short: string; name: string }[] = [
  { id: 1, code: "introduction", short: "Introduction", name: "Chapter 1 — Introduction" },
  { id: 2, code: "literature", short: "Literature", name: "Chapter 2 — Review of Related Literature and Studies" },
  { id: 3, code: "methodology", short: "Methodology", name: "Chapter 3 — Research Methodology" },
  { id: 4, code: "results", short: "Results", name: "Chapter 4 — Results and Discussion" },
  { id: 5, code: "conclusions", short: "Conclusions", name: "Chapter 5 — Summary, Conclusions, and Recommendations" },
  { id: 6, code: "overall", short: "Whole paper", name: "Whole Paper / Cross-Chapter" },
];

export const chapterById = (id: number | null | undefined) => CHAPTERS.find((c) => c.id === id);
export const chapterByCode = (code: string) => CHAPTERS.find((c) => c.code === code) ?? CHAPTERS[5];

export const RESEARCH_TYPES: { value: ResearchType; label: string }[] = [
  { value: "thesis", label: "Thesis" },
  { value: "capstone", label: "Capstone Project" },
  { value: "feasibility_study", label: "Feasibility Study" },
  { value: "case_study", label: "Case Study" },
  { value: "other", label: "Other" },
];

export const FINDING_TYPES: Record<FindingType, { label: string; tone: Tone }> = {
  strength: { label: "Strength", tone: "success" },
  weakness: { label: "Weakness", tone: "warning" },
  research_gap: { label: "Research gap", tone: "info" },
  unclear: { label: "Unclear statement", tone: "neutral" },
  inconsistency: { label: "Inconsistency", tone: "danger" },
  missing: { label: "Missing explanation", tone: "warning" },
};

export const DIFFICULTIES: { value: Difficulty; label: string; description: string }[] = [
  { value: "easy", label: "Easy", description: "Clarifying questions about your objectives, scope, and key terms." },
  { value: "moderate", label: "Moderate", description: "Questions that test your methodology, data, and interpretation." },
  { value: "difficult", label: "Difficult", description: "Critical questions on validity, limitations, gaps, and contribution." },
];

export const PRIORITIES: Record<Priority, { label: string; tone: Tone }> = {
  high: { label: "High priority", tone: "danger" },
  medium: { label: "Medium priority", tone: "warning" },
  low: { label: "Low priority", tone: "neutral" },
};

export const REC_STATUSES: Record<RecStatus, { label: string; tone: Tone }> = {
  pending: { label: "Pending", tone: "neutral" },
  in_progress: { label: "In progress", tone: "info" },
  completed: { label: "Completed", tone: "success" },
};

export type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "brand";

/** Academic years offered in the upload form, e.g. 2026-2027 back to 2019-2020. */
export function academicYears(): string[] {
  const now = new Date();
  const start = now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1;
  return Array.from({ length: 8 }, (_, i) => `${start - i}-${start - i + 1}`);
}
