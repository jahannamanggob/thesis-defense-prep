import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server"; // server Supabase client (reads cookies)

/**
 * Handles email confirmation, password-recovery links and Google sign-in from Supabase Auth.
 * For Google sign-in (?flow=google) the same rules as the student password form apply:
 *  - administrator accounts are refused (they must use /admin/login)
 *  - deactivated accounts are refused
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");   // one-time code sent back by Supabase / Google
  const flow = searchParams.get("flow");   // "google" when the request came from the Google button
  const next = searchParams.get("next") ?? "/dashboard";
  // Only allow in-app paths (blocks redirects to other websites)
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";

  if (code) {
    const supabase = await createClient();
    // Turn the one-time code into a real signed-in session
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (flow === "google" && data.user) {
        // Same checks as the password form: look at the role and active flag in the database
        const { data: profile } = await supabase.from("profiles").select("role, is_active").eq("id", data.user.id).single();
        if (profile?.role === "admin") {
          await supabase.auth.signOut();
          return NextResponse.redirect(`${origin}/login?error=admin`);
        }
        if (profile && !profile.is_active) {
          await supabase.auth.signOut();
          return NextResponse.redirect(`${origin}/login?error=deactivated`);
        }
        await supabase.rpc("log_login"); // record the sign-in in activity_logs
      }
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }
  // Invalid or expired code
  return NextResponse.redirect(`${origin}/login?error=link`);
}