"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, MailCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

type Errors = Partial<Record<"full_name" | "email" | "password" | "confirm", string>>;

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState({ full_name: "", student_number: "", program: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  function validate(): Errors {
    const e: Errors = {};
    if (form.full_name.trim().length < 2) e.full_name = "Enter your full name.";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = "Enter a valid email address.";
    if (form.password.length < 8) e.password = "Use at least 8 characters.";
    else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) e.password = "Use both letters and numbers.";
    if (form.confirm !== form.password) e.confirm = "Passwords do not match.";
    return e;
  }

  async function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    setServerError(null);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    setLoading(true);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: {
        data: { full_name: form.full_name.trim(), student_number: form.student_number.trim(), program: form.program.trim() },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
      },
    });
    setLoading(false);
    if (error) {
      setServerError(error.message.includes("registered") ? "An account with this email already exists." : error.message);
      return;
    }
    if (data.session) {
      await supabase.rpc("log_login");
      router.replace("/dashboard");
      router.refresh();
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <div className="text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50">
          <MailCheck className="h-7 w-7 text-emerald-600" aria-hidden />
        </div>
        <h1 className="mt-4 font-serif text-2xl font-bold">Check your email</h1>
        <p className="mt-2 text-sm text-slate-500">
          We sent a confirmation link to <strong className="text-slate-700">{form.email}</strong>. Open it to activate your account, then sign in.
        </p>
        <Link href="/login" prefetch={false} className="mt-6 inline-block text-sm font-medium text-brand-700 hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }

  const fieldProps = (k: keyof Errors) => ({
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": errors[k] ? `${k}-error` : undefined,
  });

  return (
    <div>
      <h1 className="font-serif text-3xl font-bold text-slate-900">Create your account</h1>
      <p className="mt-2 text-sm text-slate-500">Free for students. Takes less than a minute.</p>

      {serverError && (
        <div className="mt-6 flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {serverError}
        </div>
      )}

      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        <Field label="Full name" htmlFor="full_name" error={errors.full_name} required>
          <Input id="full_name" autoComplete="name" value={form.full_name} onChange={set("full_name")} {...fieldProps("full_name")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Student number" htmlFor="student_number" hint="Optional">
            <Input id="student_number" value={form.student_number} onChange={set("student_number")} />
          </Field>
          <Field label="Program / course" htmlFor="program" hint="e.g., BS Information Technology">
            <Input id="program" value={form.program} onChange={set("program")} />
          </Field>
        </div>
        <Field label="Email address" htmlFor="email" error={errors.email} required>
          <Input id="email" type="email" autoComplete="email" value={form.email} onChange={set("email")} {...fieldProps("email")} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password} hint="At least 8 characters with letters and numbers" required>
          <Input id="password" type="password" autoComplete="new-password" value={form.password} onChange={set("password")} {...fieldProps("password")} />
        </Field>
        <Field label="Confirm password" htmlFor="confirm" error={errors.confirm} required>
          <Input id="confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} {...fieldProps("confirm")} />
        </Field>
        <Button type="submit" className="w-full" size="lg" loading={loading} loadingText="Creating account…">
          Create account
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account?{" "}
        <Link href="/login" prefetch={false} className="font-medium text-brand-700 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
