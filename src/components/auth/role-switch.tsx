import Link from "next/link";
import { GraduationCap, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/** Two side-by-side buttons to switch between the student and administrator sign-in pages. */
// `active` tells the component which page we are on, so that button is highlighted.
export function RoleSwitch({ active }: { active: "student" | "admin" }) {
  // Styles shared by both buttons: each takes half the width, icon and text centered
  const base =
    "flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors";
  // Style for the button of the page you are currently on (dark blue)
  const on = "bg-brand-800 text-white shadow-sm";
  // Style for the other button (plain, turns white when hovered)
  const off = "text-slate-600 hover:bg-white hover:text-slate-900";

  return (
    // The grey rounded bar that holds both buttons side by side
    <nav aria-label="Choose sign-in type" className="mb-6 flex gap-1 rounded-xl bg-slate-100 p-1">
      {/* Button 1: goes to the student sign-in page */}
      <Link
        href="/login"
        prefetch={false}
        aria-current={active === "student" ? "page" : undefined}
        className={cn(base, active === "student" ? on : off)}
      >
        <GraduationCap className="h-4 w-4" aria-hidden />
        Sign in as student
      </Link>

      {/* Button 2: goes to the admin sign-in page */}
      <Link
        href="/admin/login"
        prefetch={false}
        aria-current={active === "admin" ? "page" : undefined}
        className={cn(base, active === "admin" ? on : off)}
      >
        <ShieldCheck className="h-4 w-4" aria-hidden />
        Sign in as admin
      </Link>
    </nav>
  );
}