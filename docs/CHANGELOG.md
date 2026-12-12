# Changelog

## v1.1: Admin portal, readable colors, PDF reports

No database changes: `supabase/schema.sql` is unchanged, so an existing Supabase project needs **no migration**.
Two npm packages were added (`@react-pdf/renderer`, `tailwind-merge`), so run `npm install` after updating.

### 1. Separate, secure admin login
- New page **`/admin/login`** with its own layout (no student sign-up or marketing).
- Student accounts are refused at the admin portal, and admin accounts are refused at the student login (`/login`), which links to the portal.
- One generic error ("Invalid credentials or insufficient permissions") for every failure, so the form never reveals which emails belong to admins.
- Lock-out for 60 seconds after 5 failed attempts in a browser tab. This is a usability layer; the server-side protection is Supabase Auth's own rate limiting.
- Admins are signed out automatically after 30 minutes of inactivity, and signing out returns them to `/admin/login`.
- `proxy.ts`: signed-out visitors to any `/admin/*` page go to `/admin/login?next=…`; signed-in students are sent back to `/dashboard`; a deactivated admin is signed out to the admin portal. Data access is still enforced by RLS (`is_admin()`).

### 2. Text color and contrast (WCAG AA)
- **Root cause of text blending into dark cards:** the global `h1, h2, h3 { color: slate-900 }` rule was outside Tailwind's CSS layers, so it overrode `text-white` on headings (e.g. the defense question on the navy card). Base styles now live in `@layer base`.
- **Component color overrides were ignored:** `cn()` now uses `tailwind-merge`, so a color passed to `Badge`/`Button` replaces the default instead of competing with it (e.g. the chips under the defense question).
- The unwanted blue focus box around the defense question is gone (the focus style is now overridable, too).
- Muted text darkened slightly (`slate-500` token → `#56657b`), every `text-slate-400` used for text or icons raised to `slate-500`, sidebar section labels → `brand-200`, gold button hover keeps dark text.
- Layout fixes found while testing at 375 px: cards no longer stretch past their grid column (`Card` gets `min-w-0`), and horizontally scrolling tables are `relative` so their screen-reader-only button labels can't widen the page.
- Verified with an automated axe-core color-contrast audit of 25 pages and states (public, student, admin, defense question and evaluation): **0 violations** (before: 72).

### 3. Download the analysis as a PDF
- **Download PDF** button on the report page (and on the paper page next to "Open report").
- New API route `GET /api/reports/[id]/pdf` renders an A4 PDF on the server with `@react-pdf/renderer`: cover with paper and student details, overall score and assessment, chapter score table, **strengths**, **weaknesses**, **areas for improvement**, numbered **specific suggestions** (what to do, why it matters, priority, status), suggested next steps, and "Confidential · Page X of Y" footer.
- Uses the student's own session, so RLS decides access: other students get 404, signed-out users 401, and admins cannot download students' reports.

### Files
| Change | Files |
|---|---|
| Added | `src/app/(admin-auth)/layout.tsx`, `src/app/(admin-auth)/admin/login/page.tsx`, `src/app/(admin-auth)/admin/login/admin-login-form.tsx`, `src/app/api/reports/[id]/pdf/route.ts`, `src/lib/pdf/report-pdf.tsx`, `src/components/reports/download-report-button.tsx`, `docs/CHANGELOG.md` |
| Changed (features) | `src/lib/supabase/proxy.ts`, `src/components/layout/auth-provider.tsx`, `src/app/(auth)/login/login-form.tsx`, `src/app/(app)/reports/[id]/page.tsx`, `src/app/(app)/papers/[id]/page.tsx`, `next.config.ts`, `package.json`, `package-lock.json` |
| Changed (contrast & layout) | `src/app/globals.css`, `src/lib/utils.ts`, `src/components/ui/button.tsx`, `src/components/ui/card.tsx`, `admin/users`, `admin/activity`, `admin/settings` pages, `src/components/layout/app-shell.tsx`, `src/app/(auth)/layout.tsx`, and `text-slate-400` → `text-slate-500` in ~15 page/component files |
| Docs | `README.md`, `docs/SETUP-WITH-CLAUDE-DESKTOP.md`, `docs/DEMO-ACCOUNTS.md`, `docs/screenshots/*` |

### Suggested commits (if the project is already on GitHub)
Copy the updated files over your project, review them, then commit in these steps:

1. `fix(ui): layer base styles and merge Tailwind classes so text stays readable on dark cards`: `globals.css`, `utils.ts`, `package.json`, `package-lock.json`
2. `style: raise muted text and sidebar label contrast to WCAG AA`: the remaining contrast files
3. `feat(auth): add separate admin portal with lock-out and idle sign-out`: admin-auth files, `proxy.ts`, `auth-provider.tsx`, `login-form.tsx`
4. `feat(reports): download analysis report as formatted PDF`: PDF route, `report-pdf.tsx`, download button, report/paper pages, `next.config.ts`
5. `docs: document admin portal and PDF reports`: docs and screenshots

`git status` shows exactly which files changed. Make sure `.env.local` is not among them.
