"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  Bell,
  BookOpenCheck,
  ClipboardCheck,
  FileText,
  FolderTree,
  GraduationCap,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Megaphone,
  Menu,
  MessagesSquare,
  Settings,
  UserCircle,
  Users,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AuthProvider, useAuth } from "./auth-provider";
import { APP_NAME } from "@/lib/constants";
import { cn, initials } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const STUDENT_NAV: { section: string; items: NavItem[] }[] = [
  { section: "Overview", items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }] },
  {
    section: "Research",
    items: [
      { href: "/papers", label: "My Papers", icon: FileText },
      { href: "/recommendations", label: "Improvements", icon: ListChecks },
    ],
  },
  {
    section: "Defense prep",
    items: [
      { href: "/defense", label: "Virtual Panel", icon: MessagesSquare },
      { href: "/readiness", label: "Readiness Report", icon: ClipboardCheck },
      { href: "/history", label: "Performance", icon: History },
    ],
  },
];

const ADMIN_NAV: { section: string; items: NavItem[] }[] = [
  { section: "Overview", items: [{ href: "/admin", label: "Admin Dashboard", icon: LayoutDashboard }] },
  {
    section: "Manage",
    items: [
      { href: "/admin/users", label: "Users", icon: Users },
      { href: "/admin/categories", label: "Research Categories", icon: FolderTree },
      { href: "/admin/announcements", label: "Announcements", icon: Megaphone },
    ],
  },
  {
    section: "System",
    items: [
      { href: "/admin/activity", label: "Activity Logs", icon: Activity },
      { href: "/admin/settings", label: "System Settings", icon: Settings },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <Shell>{children}</Shell>
    </AuthProvider>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const { profile, unread, signOut, maintenanceNotice } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const nav = profile?.role === "admin" ? ADMIN_NAV : STUDENT_NAV;

  // Close the mobile drawer when navigating
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const isActive = (href: string) =>
    href === "/admin" || href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(href + "/");

  const sidebar = (
    <nav aria-label="Main navigation" className="flex h-full flex-col">
      <Link href={profile?.role === "admin" ? "/admin" : "/dashboard"} className="flex items-center gap-2.5 px-5 py-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-500 text-brand-950">
          <GraduationCap className="h-5 w-5" aria-hidden />
        </span>
        <span className="font-serif text-lg font-bold tracking-tight text-white">{APP_NAME}</span>
      </Link>
      <div className="flex-1 space-y-6 overflow-y-auto px-3 py-2">
        {nav.map((group) => (
          <div key={group.section}>
            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-brand-200">{group.section}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      isActive(item.href) ? "bg-white/12 text-white" : "text-brand-100 hover:bg-white/6 hover:text-white",
                    )}
                  >
                    <item.icon className={cn("h-[18px] w-[18px]", isActive(item.href) ? "text-accent-300" : "")} aria-hidden />
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10 p-3">
        <Link
          href="/profile"
          className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm text-brand-100 hover:bg-white/6"
          aria-current={pathname === "/profile" ? "page" : undefined}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white">
            {profile ? initials(profile.full_name) : "…"}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-medium text-white">{profile?.full_name ?? "Loading…"}</span>
            <span className="block truncate text-xs capitalize text-brand-200">{profile?.role ?? ""}</span>
          </span>
        </Link>
        <button
          onClick={signOut}
          className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-brand-100 hover:bg-white/6 hover:text-white"
        >
          <LogOut className="h-[18px] w-[18px]" aria-hidden /> Sign out
        </button>
      </div>
    </nav>
  );

  return (
    <div className="min-h-dvh lg:pl-64">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-brand-900 lg:block">{sidebar}</aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <aside className="animate-pop-in absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-brand-900 shadow-xl">
            <button
              onClick={() => setOpen(false)}
              className="absolute right-3 top-5 rounded-lg p-1.5 text-brand-100 hover:bg-white/10"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      {/* Top bar */}
      <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
        <button
          onClick={() => setOpen(true)}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="Open menu"
          aria-expanded={open}
        >
          <Menu className="h-5 w-5" />
        </button>
        <Link href="/" className="flex items-center gap-2 lg:hidden">
          <BookOpenCheck className="h-5 w-5 text-brand-700" aria-hidden />
          <span className="font-serif font-bold text-brand-900">{APP_NAME}</span>
        </Link>
        <div className="ml-auto flex items-center gap-1">
          <Link
            href="/notifications"
            className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
          >
            <Bell className="h-5 w-5" />
            {unread > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </Link>
          <Link href="/profile" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900" aria-label="My profile">
            <UserCircle className="h-5 w-5" />
          </Link>
        </div>
      </header>

      {maintenanceNotice && (
        <div className="no-print border-b border-accent-300/60 bg-accent-50 px-4 py-2.5 text-center text-sm text-accent-700 sm:px-6" role="status">
          <Megaphone className="mr-1.5 inline h-4 w-4 align-[-3px]" aria-hidden />
          {maintenanceNotice}
        </div>
      )}

      <main id="main" className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
        {children}
      </main>
    </div>
  );
}
