"use client"; // runs in the browser, because it reacts to a click

import { useState } from "react";
import { createClient } from "@/lib/supabase/client"; // browser Supabase client
import { Button } from "@/components/ui/button";

/** Official multi-colour Google "G" mark (inline SVG so no external image is needed). */
function GoogleLogo() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/**
 * "Continue with Google" button for STUDENTS.
 * Starts the Supabase OAuth flow; Google then sends the browser back to /auth/callback,
 * which exchanges the code for a session and applies the same role / active checks as the password form.
 */
export function GoogleButton({ next }: { next?: string | null }) {
  const [loading, setLoading] = useState(false);          // true while we redirect to Google
  const [error, setError] = useState<string | null>(null); // message shown under the button

  async function onClick() {
    setError(null);
    setLoading(true);
    const supabase = createClient();

    // Only allow safe in-app paths after sign-in (blocks open redirects and the admin area)
    const safeNext = next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/admin") ? next : "/dashboard";

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      // flow=google tells the callback route to apply the student-only checks
      options: { redirectTo: `${window.location.origin}/auth/callback?flow=google&next=${encodeURIComponent(safeNext)}` },
    });

    if (error) {
      setLoading(false);
      setError("Google sign-in is not available right now. Please use your email and password.");
    }
    // on success the browser is redirected to Google, so there is nothing more to do here
  }

  return (
    <div>
      <Button type="button" variant="outline" size="lg" className="w-full" onClick={onClick} loading={loading} loadingText="Redirecting to Google…">
        <GoogleLogo />
        Continue with Google
      </Button>
      {/* Error message appears only if the provider is switched off or misconfigured */}
      {error && (
        <p className="mt-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}