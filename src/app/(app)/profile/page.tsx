"use client";

import { useEffect, useState } from "react";
import { KeyRound, UserRound } from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import { useAuth } from "@/components/layout/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { PageHeader, PageLoading } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/utils";

export default function ProfilePage() {
  const supabase = useSupabase();
  const { profile, refreshProfile } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState({ full_name: "", student_number: "", program: "", institution: "" });
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ password: "", confirm: "" });
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setForm({
        full_name: profile.full_name,
        student_number: profile.student_number ?? "",
        program: profile.program ?? "",
        institution: profile.institution ?? "",
      });
    }
  }, [profile]);

  if (!profile) return <PageLoading rows={1} />;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (form.full_name.trim().length < 2) {
      setNameError("Enter your full name.");
      return;
    }
    setNameError(null);
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: form.full_name.trim(),
        student_number: form.student_number.trim() || null,
        program: form.program.trim() || null,
        institution: form.institution.trim() || null,
      })
      .eq("id", profile!.id);
    setSaving(false);
    if (error) {
      toast(error.message.includes("student_number") ? "That student number is already used by another account." : error.message, "error");
      return;
    }
    toast("Profile updated.");
    refreshProfile();
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pw.password.length < 8 || !/[A-Za-z]/.test(pw.password) || !/\d/.test(pw.password)) {
      setPwError("Use at least 8 characters with letters and numbers.");
      return;
    }
    if (pw.password !== pw.confirm) {
      setPwError("Passwords do not match.");
      return;
    }
    setPwError(null);
    setPwSaving(true);
    const { error } = await supabase.auth.updateUser({ password: pw.password });
    setPwSaving(false);
    if (error) return toast(error.message, "error");
    setPw({ password: "", confirm: "" });
    toast("Password changed.");
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <>
      <PageHeader title="My Profile" description="Manage your personal information and password." />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><UserRound className="h-5 w-5 text-brand-600" aria-hidden /> Personal information</span>} />
          <form onSubmit={save} noValidate>
            <CardBody className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="full_name" error={nameError} required className="sm:col-span-2">
                <Input id="full_name" value={form.full_name} onChange={set("full_name")} autoComplete="name" aria-invalid={!!nameError || undefined} />
              </Field>
              <Field label="Email" htmlFor="email" hint="Contact the administrator to change your email.">
                <Input id="email" value={profile.email} disabled />
              </Field>
              <Field label="Student number" htmlFor="student_number">
                <Input id="student_number" value={form.student_number} onChange={set("student_number")} />
              </Field>
              <Field label="Program / course" htmlFor="program">
                <Input id="program" value={form.program} onChange={set("program")} />
              </Field>
              <Field label="School / institution" htmlFor="institution">
                <Input id="institution" value={form.institution} onChange={set("institution")} autoComplete="organization" />
              </Field>
              <div className="flex justify-end sm:col-span-2">
                <Button type="submit" loading={saving} loadingText="Saving…">
                  Save changes
                </Button>
              </div>
            </CardBody>
          </form>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardBody className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Role</span>
                <Badge tone="brand" className="capitalize">{profile.role}</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Status</span>
                <Badge tone={profile.is_active ? "success" : "danger"}>{profile.is_active ? "Active" : "Inactive"}</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Member since</span>
                <span className="text-slate-800">{formatDate(profile.created_at)}</span>
              </div>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title={<span className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-brand-600" aria-hidden /> Change password</span>} />
            <form onSubmit={changePassword} noValidate>
              <CardBody className="space-y-4">
                <Field label="New password" htmlFor="new-password" hint="At least 8 characters with letters and numbers">
                  <Input id="new-password" type="password" autoComplete="new-password" value={pw.password} onChange={(e) => setPw((p) => ({ ...p, password: e.target.value }))} />
                </Field>
                <Field label="Confirm new password" htmlFor="confirm-password" error={pwError}>
                  <Input id="confirm-password" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))} aria-invalid={!!pwError || undefined} />
                </Field>
                <Button type="submit" variant="outline" className="w-full" loading={pwSaving} loadingText="Updating…">
                  Update password
                </Button>
              </CardBody>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}
