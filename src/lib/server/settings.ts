import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface AppSettings {
  max_upload_mb: number;
  allow_pdf: boolean;
  allow_docx: boolean;
  max_papers_per_student: number;
  ai_analysis_enabled: boolean;
  max_questions_per_session: number;
  maintenance_notice: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  max_upload_mb: 20,
  allow_pdf: true,
  allow_docx: true,
  max_papers_per_student: 10,
  ai_analysis_enabled: true,
  max_questions_per_session: 15,
  maintenance_notice: "",
};

export async function getSettings(supabase: SupabaseClient): Promise<AppSettings> {
  const { data } = await supabase.from("system_settings").select("key, value, value_type");
  const settings: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const row of data ?? []) {
    settings[row.key] = row.value_type === "number" ? Number(row.value) : row.value_type === "boolean" ? row.value === "true" : row.value;
  }
  return settings as unknown as AppSettings;
}
