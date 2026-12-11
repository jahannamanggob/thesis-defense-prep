import { after, NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/server/auth";
import { pickEngine, runAnalysis } from "@/lib/ai/engine";

export const maxDuration = 300;

/** Starts an analysis. The heavy work runs after the response; the page polls the report status. */
export async function POST(_req: Request, ctx: RouteContext<"/api/papers/[id]/analyze">) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { supabase, user } = auth;

  const { data: paper } = await supabase
    .from("papers")
    .select("id, user_id, title, research_type, file_path, file_type, status")
    .eq("id", id)
    .maybeSingle();
  if (!paper || paper.user_id !== user.id) return jsonError("Paper not found.", 404);

  const { data: running } = await supabase
    .from("analysis_reports")
    .select("id, created_at")
    .eq("paper_id", id)
    .eq("status", "processing")
    .maybeSingle();
  if (running) {
    const ageMin = (Date.now() - new Date(running.created_at).getTime()) / 60000;
    if (ageMin < 6) return NextResponse.json({ reportId: running.id, alreadyRunning: true });
    // A stuck run (e.g., the server stopped) — mark it failed and start over.
    await supabase
      .from("analysis_reports")
      .update({ status: "failed", error_message: "The previous analysis timed out.", completed_at: new Date().toISOString() })
      .eq("id", running.id);
  }

  const engine = await pickEngine(supabase);
  const { data: report, error } = await supabase
    .from("analysis_reports")
    .insert({ paper_id: id, status: "processing", engine })
    .select("id")
    .single();
  if (error || !report) return jsonError(error?.message ?? "Could not start the analysis.", 500);

  after(() => runAnalysis(supabase, report.id, paper, engine));

  return NextResponse.json({ reportId: report.id, engine });
}
