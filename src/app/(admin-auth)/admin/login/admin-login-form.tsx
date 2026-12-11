"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertCircle, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
// NEW: the student / admin switch buttons shown at the top of the card
import { RoleSwitch } from "@/components/auth/role-switch";

/** One message for every failure, so the form never reveals which emails are admin accounts. */
const DENIED = "Invalid credentials or insufficient permissions.";
const MAX_ATTEMPTS = 5;
const LOCK_SECONDS = 60;
const LOCK_KEY = "tp-admin-lock";

const PARAM_ERRORS: Record<string, string> = {
  deactivated: "This administrator account has been deactivated.",
  timeout: "You were signed out after 30 minutes of inactivity. Please sign in again.",
};

type LockState = { attempts: number; until: number };

function readLock(): LockState {
  try {
    return JSON.parse(sessionStorage.getItem(LOCK_KEY) ?? "") as LockState;
  } catch {
    return { attempts: 0, until: 0 };
  }
}

function writeLock(state: LockState) {
  sessionStorage.setItem(LOCK_KEY, JSON.stringify(state));
}

export function AdminLoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(PARAM_ERRORS[params.get("error") ?? ""] ?? null);
  const [lockedFor, setLockedFor] = useState(0);

  // Count down an active lock-out (kept for this browser tab, so a reload doesn't reset it).
  useEffect(() => {
    let wasLocked = false;
    const tick = () => {
      const left = Math.max(0, Math.ceil((readLock().until - Date.now()) / 1000));
      if (wasLocked && left === 0) setError(null); // the lock just ended: drop the stale lock-out message
      wasLocked = left > 0;
      setLockedFor(left);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  function recordFailure() {
    const lock = readLock();
    const attempts = lock.attempts + 1;
    if (attempts >= MAX_ATTEMPTS) {
      writeLock({ attempts: 0, until: Date.now() + LOCK_SECONDS * 1000 });
      setLockedFor(LOCK_SECONDS);
      setError(`Too many failed attempts. Try again in ${LOCK_SECONDS} seconds.`);
    } else {
      writeLock({ attempts, until: 0 });
      setError(`${DENIED} ${MAX_ATTEMPTS - attempts} attempt${MAX_ATTEMPTS - attempts === 1 ? "" : "s"} left before a short lock-out.`);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (lockedFor > 0) return;
    setError(null);
    if (!email || !password) {
      setError("Enter your administrator email and password.");
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { data, error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (authError) {
      setLoading(false);
      recordFailure();
      return;
    }
    // The role is read from the database (protected by RLS); a non-admin account is signed out again.
    const { data: profile } = await supabase.from("profiles").select("role, is_active").eq("id", data.user.id).single();
    if (!profile || profile.role !== "admin") {
      await supabase.auth.signOut();
      setLoading(false);
      recordFailure();
      return;
    }
    if (!profile.is_active) {
      await supabase.auth.signOut();
      setLoading(false);
      setError(PARAM_ERRORS.deactivated);
      return;
    }
    writeLock({ attempts: 0, until: 0 });
    await supabase.rpc("log_login");
    const next = params.get("next");
    router.replace(next && next.startsWith("/admin") && next !== "/admin/login" ? next : "/admin");
    router.refresh();
  }

  return (
    <div className="w-full max-w-md">
      <div className="rounded-2xl bg-white p-6 text-slate-800 shadow-pop sm:p-8">
        {/* NEW: "Sign in as student" / "Sign in as admin" buttons; the admin one is highlighted here */}
        <RoleSwitch active="admin" />
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-900 text-accent-300">
            <ShieldCheck className="h-6 w-6" aria-hidden />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">Administrator portal</p>
            <h1 className="font-serif text-2xl font-bold text-slate-900">Admin sign-in</h1>
          </div>
        </div>
        <p className="mt-4 text-sm text-slate-600">
          Restricted area for system administrators. Student accounts cannot sign in here.
        </p>

        {error && (
          <div className="mt-5 flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {error}
          </div>
        )}

        <form onSubmit={onSubmit} className="mt-5 space-y-4" noValidate>
          <Field label="Administrator email" htmlFor="admin-email" required>
            <Input
              id="admin-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={lockedFor > 0}
              required
            />
          </Field>
          <Field label="Password" htmlFor="admin-password" required>
            <div className="relative">
              <Input
                id="admin-password"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pr-10"
                disabled={lockedFor > 0}
                required
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-500 hover:text-slate-700"
                aria-label={show ? "Hide password" : "Show password"}
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>
          <Button type="submit" className="w-full" size="lg" loading={loading} loadingText="Verifying…" disabled={lockedFor > 0}>
            <Lock className="h-4 w-4" aria-hidden />
            {lockedFor > 0 ? `Locked — try again in ${lockedFor}s` : "Sign in to admin portal"}
          </Button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
          <Link href="/forgot-password" prefetch={false} className="font-medium text-brand-700 hover:underline">
            Forgot password?
          </Link>
          <span className="text-slate-500">Sign-ins are recorded</span>
        </div>
      </div>
      <p className="mt-6 text-center text-sm text-brand-100">
        Admin sessions end automatically after 30 minutes of inactivity.
      </p>
    </div>
  );
}