import { jsonError, requireUser } from "@/lib/server/auth";
import { renderReportPdf, type ReportPdfData } from "@/lib/pdf/report-pdf";
import type { ChapterScore, Finding, Recommendation } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Downloads a completed analysis report as a formatted PDF.
 * All queries run with the signed-in user's session, so Row Level Security decides access:
 * only the paper's owner can read its report (admins cannot read research content).
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/reports/[id]/pdf">) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { supabase } = auth;

  const { data: report } = await supabase
    .from("analysis_reports")
    .select(
      "id, status, overall_score, summary, engine, completed_at, papers(title, research_type, academic_year, file_name, description, user_id, research_categories(name))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!report) return jsonError("Report not found.", 404);
  if (report.status !== "completed") return jsonError("This report is not finished yet.", 409);

  const paper = report.papers as unknown as {
    title: string;
    research_type: string;
    academic_year: string;
    file_name: string;
    description: string | null;
    user_id: string;
    research_categories: { name: string } | null;
  };

  const [scores, findings, recs, profile] = await Promise.all([
    supabase.from("report_chapter_scores").select("*").eq("report_id", id),
    supabase.from("analysis_findings").select("*").eq("report_id", id),
    supabase.from("recommendations").select("*").eq("report_id", id),
    supabase.from("profiles").select("full_name, program, student_number, institution").eq("id", paper.user_id).maybeSingle(),
  ]);
  if (scores.error || findings.error || recs.error) return jsonError("Could not load the report. Please try again.", 500);

  const data: ReportPdfData = {
    report: {
      id: report.id,
      overall_score: report.overall_score,
      summary: report.summary,
      engine: report.engine as "ai" | "offline",
      completed_at: report.completed_at,
    },
    paper: {
      title: paper.title,
      research_type: paper.research_type,
      academic_year: paper.academic_year,
      file_name: paper.file_name,
      description: paper.description,
      category: paper.research_categories?.name ?? "-",
    },
    student: profile.data ?? { full_name: "Student", program: null, student_number: null, institution: null },
    scores: (scores.data as ChapterScore[]) ?? [],
    findings: (findings.data as Finding[]) ?? [],
    recommendations: (recs.data as Recommendation[]) ?? [],
  };

  const pdf = await renderReportPdf(data);
  const slug = paper.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 60) || "paper";
  const date = (report.completed_at ?? new Date().toISOString()).slice(0, 10);

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Analysis-Report-${slug}-${date}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
