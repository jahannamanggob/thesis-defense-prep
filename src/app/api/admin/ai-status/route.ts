import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/server/auth";
import { isClaudeConfigured } from "@/lib/ai/claude";

/** Tells the admin settings page whether a Claude API key is configured (never returns the key). */
export async function GET() {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { data: isAdmin } = await auth.supabase.rpc("is_admin");
  if (!isAdmin) return jsonError("Forbidden", 403);
  return NextResponse.json({
    configured: isClaudeConfigured(),
    model: process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
  });
}
