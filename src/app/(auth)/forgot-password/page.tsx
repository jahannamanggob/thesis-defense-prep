"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, MailCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Enter a valid email address.");
      return;
    }
    setError(null);
    setLoading(true);
    const supabase = createClient();
    const base = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
    await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${base}/auth/callback?next=/reset-password` });
    setLoading(false);
    setSent(true); // Always show success so the form does not reveal which emails are registered.
  }

  return (
    <div>
      <Link href="/login" prefetch={false} className="mb-6 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Back to sign in
      </Link>
      {sent ? (
        <div>
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50">
            <MailCheck className="h-7 w-7 text-emerald-600" aria-hidden />
          </div>
          <h1 className="mt-4 font-serif text-2xl font-bold">Check your inbox</h1>
          <p className="mt-2 text-sm text-slate-500">
            If an account exists for <strong className="text-slate-700">{email}</strong>, you will receive a link to reset your password.
          </p>
        </div>
      ) : (
        <>
          <h1 className="font-serif text-3xl font-bold text-slate-900">Reset your password</h1>
          <p className="mt-2 text-sm text-slate-500">Enter the email you registered with and we&apos;ll send you a reset link.</p>
          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
            <Field label="Email address" htmlFor="email" error={error} required>
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!error || undefined} />
            </Field>
            <Button type="submit" className="w-full" size="lg" loading={loading} loadingText="Sending…">
              Send reset link
            </Button>
          </form>
        </>
      )}
    </div>
  );
}
