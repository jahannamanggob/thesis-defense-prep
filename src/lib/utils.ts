import type { Tone } from "./constants";

import { twMerge } from "tailwind-merge";

/** Joins class names; when two Tailwind classes conflict (e.g. a component's default
 *  text colour and an override passed in), the one given last wins. */
export function cn(...classes: (string | false | null | undefined)[]) {
  return twMerge(classes.filter(Boolean).join(" "));
}

export function formatBytes(bytes: number) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function formatDate(value: string | null | undefined, withTime = false) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });
}

export function timeAgo(value: string) {
  const diff = (Date.now() - new Date(value).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)} d ago`;
  return formatDate(value);
}

/** Maps a 0–100 score to a qualitative band used consistently across the UI. */
export function scoreBand(score: number | null | undefined): { label: string; tone: Tone } {
  if (score == null) return { label: "Not scored", tone: "neutral" };
  if (score >= 85) return { label: "Excellent", tone: "success" };
  if (score >= 75) return { label: "Good", tone: "info" };
  if (score >= 60) return { label: "Fair", tone: "warning" };
  return { label: "Needs work", tone: "danger" };
}

export function errorMessage(err: unknown, fallback = "Something went wrong. Please try again.") {
  if (!err) return fallback;
  if (typeof err === "string") return err;
  if (err instanceof Error) return err.message;
  if (typeof err === "object" && "message" in err && typeof (err as { message: unknown }).message === "string") {
    return (err as { message: string }).message;
  }
  return fallback;
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.round(Number.isFinite(n) ? n : min)));
}
