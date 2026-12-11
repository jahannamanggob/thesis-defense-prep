import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  ClipboardCheck,
  FileSearch,
  GraduationCap,
  ListChecks,
  MessagesSquare,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { APP_NAME, APP_TAGLINE } from "@/lib/constants";

const FEATURES = [
  {
    icon: FileSearch,
    title: "Chapter-by-chapter analysis",
    body: "Finds research gaps, weaknesses, missing explanations, unclear statements, and inconsistencies between chapters.",
  },
  {
    icon: ListChecks,
    title: "Actionable improvements",
    body: "Every issue comes with a suggestion and the reason it matters. Track each one as pending, in progress, or done.",
  },
  {
    icon: MessagesSquare,
    title: "Virtual panelist",
    body: "Practice with defense questions drawn from your own paper — easy, moderate, or difficult — with follow-ups.",
  },
  {
    icon: BarChart3,
    title: "Scored feedback",
    body: "Each answer is scored on relevance, accuracy, clarity, and completeness, with a model answer from your paper.",
  },
  {
    icon: ClipboardCheck,
    title: "Readiness report",
    body: "One page that tells you what is strong, what to revise, and what to review before defense day.",
  },
  {
    icon: ShieldCheck,
    title: "Private by design",
    body: "Your documents are stored privately. Administrators see statistics — never the content of your research.",
  },
];

const STEPS = [
  { icon: Upload, title: "Upload", body: "Add your thesis or capstone as PDF or DOCX." },
  { icon: FileSearch, title: "Analyze", body: "Get a report on each chapter in a few minutes." },
  { icon: MessagesSquare, title: "Rehearse", body: "Answer panel questions one at a time." },
  { icon: GraduationCap, title: "Defend", body: "Walk in knowing your weak spots are covered." },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-white">
      <header className="sticky top-0 z-20 border-b border-slate-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-800 text-accent-300">
              <GraduationCap className="h-5 w-5" aria-hidden />
            </span>
            <span className="font-serif text-lg font-bold text-brand-900">{APP_NAME}</span>
          </Link>
          <nav className="flex items-center gap-2" aria-label="Account">
            <ButtonLink href="/login" variant="ghost" size="sm">
              Sign in
            </ButtonLink>
            <ButtonLink href="/signup" size="sm">
              Get started
            </ButtonLink>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden bg-brand-900">
          <div className="absolute -right-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-brand-700/40 blur-3xl" aria-hidden />
          <div className="absolute -bottom-40 left-10 h-96 w-96 rounded-full bg-accent-500/10 blur-3xl" aria-hidden />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-accent-100 ring-1 ring-white/15">
                For thesis and capstone students
              </p>
              <h1 className="mt-5 font-serif text-4xl font-bold leading-[1.1] tracking-tight text-white sm:text-5xl">
                {APP_TAGLINE}
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-brand-100">
                Upload your paper, see where a panel is likely to push back, and practice your answers with an AI panelist that
                has read every chapter.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink href="/signup" variant="accent" size="lg">
                  Create a free account <ArrowRight className="h-4 w-4" aria-hidden />
                </ButtonLink>
                <ButtonLink href="/login" size="lg" className="bg-white/10 hover:bg-white/15">
                  I already have an account
                </ButtonLink>
              </div>
            </div>

            {/* Product preview */}
            <div className="relative" aria-hidden>
              <div className="rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-black/5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-500">Analysis report</p>
                    <p className="font-semibold text-slate-900">Mobile Attendance System for SHS Students</p>
                  </div>
                  <div className="flex h-14 w-14 items-center justify-center rounded-full border-[5px] border-sky-500 text-lg font-bold text-slate-900">
                    78
                  </div>
                </div>
                <ul className="mt-4 space-y-2.5 text-sm">
                  {[
                    ["Research gap", "Gap vs. existing RFID systems is not stated", "bg-sky-50 text-sky-800"],
                    ["Missing", "No reliability test reported for the questionnaire", "bg-amber-50 text-amber-800"],
                    ["Inconsistency", "Objective 3 has no matching conclusion", "bg-red-50 text-red-700"],
                    ["Strength", "Clear IPO conceptual framework", "bg-emerald-50 text-emerald-800"],
                  ].map(([tag, text, cls]) => (
                    <li key={text} className="flex items-center gap-3">
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>{tag}</span>
                      <span className="truncate text-slate-700">{text}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="absolute -bottom-8 -left-4 w-72 rounded-2xl bg-white p-4 shadow-xl ring-1 ring-black/5 sm:-left-10">
                <p className="text-xs font-medium text-brand-600">Panelist · Difficult</p>
                <p className="mt-1 text-sm text-slate-800">&ldquo;How did you establish the validity of your survey instrument?&rdquo;</p>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6" aria-labelledby="how">
          <h2 id="how" className="text-center font-serif text-3xl font-bold">
            How it works
          </h2>
          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-xl border border-slate-200 p-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">
                    {i + 1}
                  </span>
                  <s.icon className="h-5 w-5 text-brand-600" aria-hidden />
                </div>
                <h3 className="mt-4 font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-slate-500">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-slate-50 py-16" aria-labelledby="features">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 id="features" className="text-center font-serif text-3xl font-bold">
              Everything you need before defense day
            </h2>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <div key={f.title} className="rounded-xl border border-slate-200 bg-white p-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50">
                    <f.icon className="h-5 w-5 text-brand-700" aria-hidden />
                  </div>
                  <h3 className="mt-4 font-semibold">{f.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
          <h2 className="font-serif text-3xl font-bold">Ready to rehearse?</h2>
          <p className="mx-auto mt-3 max-w-xl text-slate-500">
            {APP_NAME} is an additional learning tool. Always consult your adviser — and let the practice build your confidence.
          </p>
          <ButtonLink href="/signup" size="lg" className="mt-6">
            Start preparing <ArrowRight className="h-4 w-4" aria-hidden />
          </ButtonLink>
        </section>
      </main>

      <footer className="border-t border-slate-100 py-8 text-center text-sm text-slate-500">
        © {new Date().getFullYear()} {APP_NAME}. Built as an academic project.
      </footer>
    </div>
  );
}
