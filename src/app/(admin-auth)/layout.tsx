import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { APP_NAME } from "@/lib/constants";

/** Layout for the separate administrator portal: no student marketing, no sign-up. */
export default function AdminAuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col bg-brand-950 text-white">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-700/30 blur-3xl" />
        <div className="absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-accent-500/10 blur-3xl" />
      </div>
      <header className="relative mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-500 text-brand-950">
            <GraduationCap className="h-5 w-5" aria-hidden />
          </span>
          <span className="font-serif text-lg font-bold text-white">{APP_NAME}</span>
        </Link>
        <Link href="/login" prefetch={false} className="text-sm font-medium text-brand-100 underline-offset-4 hover:text-white hover:underline">
          Student sign-in
        </Link>
      </header>
      <main className="relative flex flex-1 items-center justify-center px-4 pb-16 pt-4 sm:px-8">{children}</main>
    </div>
  );
}
