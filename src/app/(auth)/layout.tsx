import Link from "next/link";
import { CheckCircle2, GraduationCap } from "lucide-react";
import { APP_NAME } from "@/lib/constants";

const POINTS = [
  "Chapter-by-chapter analysis of your paper",
  "Defense questions based on your actual content",
  "Scored feedback on every answer you give",
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-brand-900 p-10 text-white lg:flex lg:flex-col">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-700/40 blur-2xl" aria-hidden />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-accent-500/10 blur-3xl" aria-hidden />
        <Link href="/" className="relative flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-500 text-brand-950">
            <GraduationCap className="h-5 w-5" aria-hidden />
          </span>
          <span className="font-serif text-xl font-bold">{APP_NAME}</span>
        </Link>
        <div className="relative mt-auto max-w-md">
          <h2 className="font-serif text-3xl font-bold leading-tight text-white">
            Prepare for your thesis defense with a panel that never gets tired of your questions.
          </h2>
          <ul className="mt-8 space-y-3">
            {POINTS.map((p) => (
              <li key={p} className="flex items-center gap-3 text-brand-100">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-accent-300" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
          <p className="mt-10 text-sm text-brand-200">
            A learning and preparation tool — it supports, but does not replace, your adviser and panel.
          </p>
        </div>
      </aside>
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-8 flex items-center gap-2 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-800 text-accent-300">
              <GraduationCap className="h-5 w-5" aria-hidden />
            </span>
            <span className="font-serif text-lg font-bold text-brand-900">{APP_NAME}</span>
          </Link>
          {children}
        </div>
      </main>
    </div>
  );
}
