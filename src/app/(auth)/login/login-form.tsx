"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { AlertCircle, Eye, EyeOff } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
// The student / admin switch buttons shown at the top of the page
import { RoleSwitch } from "@/components/auth/role-switch";
// NEW: Google sign-in button (students only)
import { GoogleButton } from "@/components/auth/google-button";

// Messages shown when the page is opened with ?error=... (set by the proxy or the callback route)
const PARAM_ERRORS: Record<string, string> = {
  deactivated: "Your account has been deactivated. Please contact the administrator.",
  link: "That link is invalid or has expired. Please request a new one.",
  admin: "Administrator accounts must sign in through the admin portal.",
};

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);       // show / hide the password
  const [loading, setLoading] = useState(false); // true while signing in
  const [error, setError] = useState<string | null>(PARAM_ERRORS[params.get("error") ?? ""] ?? null);

  // Email + password sign-in
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email || !password) {
      setError("Enter your email and password.");
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setLoading(false);
      setError(
        error.message.includes("Email not confirmed")
          ? "Please confirm your email first — check your inbox for the confirmation link."
          : "Incorrect email or password.",
      );
      return;
    }
    // Read the role from the database (protected by RLS)
    const { data: profile } = await supabase.from("profiles").select("role, is_active").eq("id", data.user.id).single();
    if (profile?.role === "admin") {
      // Admins have their own sign-in page (/admin/login); the student portal does not admit them.
      await supabase.auth.signOut();
      setLoading(false);
      setError(PARAM_ERRORS.admin);
      return;
    }
    if (profile && !profile.is_active) {
      await supabase.auth.signOut();
      setLoading(false);
      setError(PARAM_ERRORS.deactivated);
      return;
    }
    await supabase.rpc("log_login"); // record the sign-in in activity_logs
    const next = params.get("next");
    router.replace(next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/admin") ? next : "/dashboard");
    router.refresh();
  }

  return (
    <div>
      {/* "Sign in as student" / "Sign in as admin" buttons; the student one is highlighted here */}
      <RoleSwitch active="student" />
      <h1 className="font-serif text-3xl font-bold text-slate-900">Student sign-in</h1>
      <p className="mt-2 text-sm text-slate-500">Sign in to continue preparing for your defense.</p>

      {/* Red error box (wrong password, deactivated account, expired link, ...) */}
      {error && (
        <div className="mt-6 flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            {error}
            {error === PARAM_ERRORS.admin && (
              <>
                {" "}
                <Link href="/admin/login" className="font-semibold underline">
                  Go to admin sign-in
                </Link>
              </>
            )}
          </span>
        </div>
      )}

      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        <Field label="Email address" htmlFor="email" required>
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Password" htmlFor="password" required>
          <div className="relative">
            <Input
              id="password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pr-10"
              required
            />
            {/* Eye button: toggles password visibility */}
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-500 hover:text-slate-600"
              aria-label={show ? "Hide password" : "Show password"}
            >
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <div className="flex justify-end">
          <Link href="/forgot-password" prefetch={false} className="text-sm font-medium text-brand-700 hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" className="w-full" size="lg" loading={loading} loadingText="Signing in…">
          Sign in
        </Button>
      </form>

      {/* NEW: divider + "Continue with Google" (students only; the admin portal stays email + password) */}
      <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wide text-slate-400" aria-hidden>
        <span className="h-px flex-1 bg-slate-200" />
        or
        <span className="h-px flex-1 bg-slate-200" />
      </div>
      <GoogleButton next={params.get("next")} />

      <p className="mt-6 text-center text-sm text-slate-500">
        New here?{" "}
        <Link href="/signup" prefetch={false} className="font-medium text-brand-700 hover:underline">
          Create a student account
        </Link>
      </p>
    </div>
  );
}