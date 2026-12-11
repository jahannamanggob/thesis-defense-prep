"use client";

import type { SupabaseClient } from "@supabase/supabase-js";

export interface ClientSettings {
  max_upload_mb: number;
  allow_pdf: boolean;
  allow_docx: boolean;
  max_papers_per_student: number;
  max_questions_per_session: number;
  ai_analysis_enabled: boolean;
}

export async function loadSettings(supabase: SupabaseClient): Promise<ClientSettings> {
  const { data } = await supabase.from("system_settings").select("key, value, value_type");
  const s: Record<string, unknown> = {
    max_upload_mb: 20,
    allow_pdf: true,
    allow_docx: true,
    max_papers_per_student: 10,
    max_questions_per_session: 15,
    ai_analysis_enabled: true,
  };
  for (const row of data ?? []) {
    s[row.key] = row.value_type === "number" ? Number(row.value) : row.value_type === "boolean" ? row.value === "true" : row.value;
  }
  return s as unknown as ClientSettings;
}

export function allowedTypes(settings: ClientSettings) {
  return [settings.allow_pdf && "pdf", settings.allow_docx && "docx"].filter(Boolean) as ("pdf" | "docx")[];
}

/** Returns an error message, or null when the file is acceptable. */
export function validateFile(file: File, settings: ClientSettings): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase();
  const allowed = allowedTypes(settings);
  if (!ext || !allowed.includes(ext as "pdf" | "docx")) {
    return `Only ${allowed.map((a) => a.toUpperCase()).join(" or ")} files are accepted.`;
  }
  if (file.size > settings.max_upload_mb * 1024 * 1024) {
    return `The file is larger than the ${settings.max_upload_mb} MB limit.`;
  }
  if (file.size === 0) return "The file is empty.";
  return null;
}

const MIME = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

/** Uploads a file to the private "papers" bucket under the user's own folder. */
export async function uploadPaperFile(supabase: SupabaseClient, userId: string, file: File) {
  const ext = file.name.split(".").pop()!.toLowerCase() as "pdf" | "docx";
  const safe = file.name.replace(/[^\w.\-]+/g, "_").slice(-80);
  const path = `${userId}/${crypto.randomUUID()}-${safe}`;
  const { error } = await supabase.storage.from("papers").upload(path, file, { contentType: MIME[ext], upsert: false });
  if (error) throw error;
  return { path, ext, size: file.size, name: file.name };
}

export async function downloadPaper(supabase: SupabaseClient, path: string, fileName: string) {
  const { data, error } = await supabase.storage.from("papers").createSignedUrl(path, 60, { download: fileName });
  if (error || !data) throw error ?? new Error("Could not create a download link.");
  window.location.href = data.signedUrl;
}

/** Deletes a paper row (cascades to reports & sessions) and its stored file. */
export async function deletePaper(supabase: SupabaseClient, paper: { id: string; file_path: string }) {
  const { error } = await supabase.from("papers").delete().eq("id", paper.id);
  if (error) throw error;
  await supabase.storage.from("papers").remove([paper.file_path]);
}
