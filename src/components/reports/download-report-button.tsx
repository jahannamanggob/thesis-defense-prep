"use client";

import { useState } from "react";
import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

type Props = {
  reportId: string;
  variant?: "primary" | "outline" | "secondary";
  size?: "sm" | "md";
  label?: string;
};

/** Downloads the formatted PDF of a completed analysis report (generated on the server). */
export function DownloadReportButton({ reportId, variant = "primary", size = "md", label = "Download PDF" }: Props) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      const res = await fetch(`/api/reports/${reportId}/pdf`);
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Could not create the PDF. Please try again.");
      }
      const blob = await res.blob();
      const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "Analysis-Report.pdf";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast("PDF report downloaded.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not create the PDF.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant={variant} size={size} onClick={download} loading={busy} loadingText="Preparing PDF…">
      <FileDown className="h-4 w-4" aria-hidden /> {label}
    </Button>
  );
}
