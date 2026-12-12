# Suggested Commit Plan (18 commits)

The project guide requires **15+ meaningful commits showing incremental work**. The code in this zip is complete, so build the history honestly: add it **in stages**, and before each commit **read the files, run the app, and test that part**. Each commit is a real checkpoint of what you understood and verified. Do **not** change commit dates or invent history.

Tip: after each stage run `npm run lint` and `npm run build` (from stage 5 on), and `git status` to confirm `.env.local` is never staged.

> Some early stages will not compile on their own because later files are missing. That is fine: commit them as setup steps and test from stage 5 onward.

| # | Stage | Files to add | Commit message | What to test / understand |
|---|---|---|---|---|
| 1 | Project scaffold | `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `next-env.d.ts`, `.gitignore`, `.env.example`, `src/app/favicon.ico` | `chore: scaffold Next.js 16 + TypeScript + Tailwind project` | `.gitignore` excludes `node_modules` and `.env*` |
| 2 | Database schema | `supabase/schema.sql` | `feat(db): add 3NF schema, constraints, RLS, views and triggers` | Run it in Supabase; read each section |
| 3 | Design system | `src/app/globals.css`, `src/app/layout.tsx`, `src/components/ui/*` | `feat(ui): add design tokens and reusable UI components` | Colors, fonts, buttons, fields, modal, toast |
| 4 | Supabase clients & types | `src/lib/supabase/*`, `src/lib/types.ts`, `src/lib/constants.ts`, `src/lib/utils.ts` | `feat: add Supabase clients, shared types and helpers` | Browser vs server client |
| 5 | Route protection | `src/proxy.ts` | `feat(auth): protect routes and enforce roles in proxy` | Signed-out users are sent to /login |
| 6 | Authentication pages | `src/app/(auth)/**`, `src/app/(admin-auth)/**`, `src/app/auth/callback/route.ts` | `feat(auth): add student and admin sign-in, register, forgot and reset password` | Register, confirm, log in, reset password |
| 7 | Landing page | `src/app/page.tsx` | `feat: add landing page` | Responsive at 375 px |
| 8 | App shell & dashboard | `src/components/layout/*`, `src/app/(app)/layout.tsx`, `src/app/(app)/dashboard/page.tsx` | `feat: add app shell, navigation and student dashboard` | Sidebar, mobile menu, KPI cards from `v_student_dashboard` |
| 9 | Paper upload & management | `src/lib/papers.ts`, `src/components/papers/*`, `src/app/(app)/papers/**` | `feat(papers): upload, view, edit, replace, download and delete papers` | Validation, search/filter, delete confirmation |
| 10 | Text extraction & chapters | `src/lib/ai/extract.ts`, `src/lib/ai/chapters.ts` | `feat(ai): extract text from PDF/DOCX and detect chapters` | Try `docs/sample/sample-thesis.docx` |
| 11 | Offline analyzer | `src/lib/ai/offline.ts`, `src/lib/ai/schemas.ts` | `feat(ai): add rule-based offline analyzer and evaluator` | How each chapter is checked |
| 12 | Claude integration | `src/lib/ai/claude.ts`, `src/lib/ai/engine.ts`, `src/lib/server/*`, `src/app/api/papers/**` | `feat(ai): add Claude analysis with offline fallback` | Report generated after upload |
| 13 | Analysis report & recommendations | `src/components/reports/*`, `src/lib/pdf/*`, `src/app/api/reports/**`, `src/app/(app)/reports/**`, `src/app/(app)/recommendations/page.tsx` | `feat(reports): add analysis report, PDF download and recommendation tracking` | Change a status to Completed |
| 14 | Virtual panel | `src/app/api/defense/**`, `src/components/defense/*`, `src/app/(app)/defense/**` | `feat(defense): add virtual panel with evaluation and follow-ups` | Full session, follow-up, results |
| 15 | Readiness, history, notifications, profile | `src/app/(app)/readiness/page.tsx`, `src/app/(app)/history/page.tsx`, `src/app/(app)/notifications/page.tsx`, `src/app/(app)/profile/page.tsx` | `feat: add readiness assessment, performance history, notifications and profile` | Mark notifications read, edit profile |
| 16 | Admin dashboard & users | `src/lib/admin.ts`, `src/app/api/admin/**`, `src/app/(app)/admin/page.tsx`, `src/app/(app)/admin/users/page.tsx` | `feat(admin): add admin dashboard and user management` | Deactivate a test student; they cannot log in |
| 17 | Admin categories, announcements, activity, settings | `src/app/(app)/admin/categories/**`, `announcements/**`, `activity/**`, `settings/**` | `feat(admin): add categories, announcements, activity logs and system settings` | Publish an announcement → student gets a notification |
| 18 | Documentation | `README.md`, `docs/**`, `AGENTS.md`, `CLAUDE.md` | `docs: add README, ERD, data dictionary, setup guide and AI disclosure` | Replace screenshots with ones from your deployment; add live URL |

After deploying, a few extra honest commits come naturally, for example:
- `docs: add live URL and deployment screenshots`
- `fix: …` for anything you adjust while testing
- `style: …` for UI tweaks you make yourself

Quick commands for one stage (example: stage 2):

```bash
git add supabase/schema.sql
```

```bash
git commit -m "feat(db): add 3NF schema, constraints, RLS, views and triggers"
```
