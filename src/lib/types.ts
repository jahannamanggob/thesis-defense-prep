export type Role = "admin" | "student";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  student_number: string | null;
  program: string | null;
  institution: string | null;
  role: Role;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export type ResearchType = "thesis" | "capstone" | "feasibility_study" | "case_study" | "other";
export type PaperStatus = "uploaded" | "processing" | "analyzed" | "failed";

export interface PaperOverview {
  id: string;
  user_id: string;
  title: string;
  research_type: ResearchType;
  academic_year: string;
  description: string | null;
  file_name: string;
  file_type: "pdf" | "docx";
  file_size: number;
  file_path: string;
  status: PaperStatus;
  created_at: string;
  updated_at: string;
  category_id: string;
  category_name: string;
  latest_report_id: string | null;
  latest_score: number | null;
  last_analyzed_at: string | null;
}

export type ChapterCode = "introduction" | "literature" | "methodology" | "results" | "conclusions" | "overall";

export interface Chapter {
  id: number;
  code: ChapterCode;
  name: string;
  sort_order: number;
}

export type FindingType = "strength" | "weakness" | "research_gap" | "unclear" | "inconsistency" | "missing";
export type Severity = "low" | "medium" | "high";
export type RecStatus = "pending" | "in_progress" | "completed";
export type Priority = "high" | "medium" | "low";

export interface AnalysisReport {
  id: string;
  paper_id: string;
  status: "processing" | "completed" | "failed";
  engine: "ai" | "offline";
  overall_score: number | null;
  summary: string | null;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface Finding {
  id: string;
  report_id: string;
  chapter_id: number;
  finding_type: FindingType;
  severity: Severity;
  title: string;
  description: string;
  evidence: string | null;
}

export interface Recommendation {
  id: string;
  report_id: string;
  finding_id: string | null;
  chapter_id: number;
  title: string;
  suggestion: string;
  rationale: string;
  priority: Priority;
  status: RecStatus;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface ChapterScore {
  report_id: string;
  chapter_id: number;
  score: number;
  detected: boolean;
  remarks: string | null;
}

export type Difficulty = "easy" | "moderate" | "difficult";

export interface DefenseQuestion {
  id: string;
  session_id: string;
  chapter_id: number | null;
  parent_question_id: string | null;
  sequence_no: number;
  question_text: string;
  focus_area: string | null;
  created_at: string;
}

export interface DefenseAnswer {
  id: string;
  question_id: string;
  answer_text: string;
  relevance_score: number;
  accuracy_score: number;
  clarity_score: number;
  completeness_score: number;
  explanation: string;
  missing_points: string | null;
  feedback: string;
  suggested_improvement: string | null;
  sample_answer: string | null;
  answered_at: string;
}

export interface SessionSummary {
  session_id: string;
  paper_id: string;
  paper_title: string;
  user_id: string;
  difficulty: Difficulty;
  question_count: number;
  status: "in_progress" | "completed";
  engine: "ai" | "offline";
  started_at: string;
  completed_at: string | null;
  total_questions: number;
  answered_questions: number;
  average_score: number | null;
  relevance_pct: number | null;
  accuracy_pct: number | null;
  clarity_pct: number | null;
  completeness_pct: number | null;
}

export interface Notification {
  id: string;
  user_id: string;
  type: "analysis" | "report" | "defense" | "announcement" | "system";
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  is_published: boolean;
  created_by: string | null;
  created_at: string;
  published_at: string | null;
}

export interface ActivityLog {
  id: number;
  user_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: string | null;
  created_at: string;
}

export interface SystemSetting {
  key: string;
  value: string;
  value_type: "number" | "boolean" | "text";
  description: string;
  updated_at: string;
}
