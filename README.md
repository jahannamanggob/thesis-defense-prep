# ThesisPrep AI â€” Thesis Analysis & Virtual Defense Panel

A web application that helps students prepare their thesis/capstone paper and practice for their defense. Students upload a paper (PDF or DOCX), receive a chapter-by-chapter **AI Research Analysis Report**, track the recommendations, and rehearse with an **AI Virtual Panelist** that asks questions one at a time, evaluates every answer, and asks follow-up questions. Administrators manage users, research categories, announcements, and system settings and monitor activity, **without ever seeing students' research content**.

> **Live URL:** https://thesisprep-ai.vercel.app

![Student dashboard](docs/screenshots/student-dashboard.png)

---

## Features

### Student
| Module | What it does |
|---|---|
| Account | Register, log in/out, forgot/reset password, profile management (name, student no., program, password) |
| Dashboard | Totals from SQL views (papers, analyses, sessions, pending recommendations), defense score trend, latest scores, top recommendations |
| Paper management | Upload PDF/DOCX with title, category, research type, description, academic year; view, download, edit details, replace file, delete (with confirmation); search + filter |
| AI chapter analysis | Detects Chapters 1â€“5, then finds research gaps, weaknesses, inconsistencies, unclear and missing explanations per chapter, with a score per chapter |
| Research Analysis Report | Overall score, summary, strengths and weaknesses, filterable findings, prioritized recommendations |
| PDF report download | One click downloads the analysis as a professionally formatted A4 PDF: cover with paper and student details, overall assessment, chapter score table, strengths, weaknesses, areas for improvement, numbered specific suggestions (what to do + why), next steps, page numbers. Generated on the server; only the paper's owner can download it |
| Recommendation tracking | Each recommendation is *Pending â†’ In progress â†’ Completed*; progress bars per paper |
| Virtual panel | Choose paper, difficulty (easy / moderate / difficult) and number of questions; one question at a time; optional follow-up questions |
| Answer evaluation | Relevance, accuracy, clarity and completeness (25 pts each), score explanation, missing points, feedback, how to improve, a sample answer |
| Readiness assessment | Combines paper quality (45%), defense performance (40%) and recommendation progress (15%) into a readiness level with next steps |
| Performance history | All sessions, score trend, per-criterion averages |
| Notifications | Analysis finished, defense completed, announcements; unread badge |

### Admin
| Module | What it does |
|---|---|
| Separate admin portal | Admins sign in at **`/admin/login`**, a dedicated page apart from the student login. Student accounts are refused there (one generic error that doesn't reveal which emails are admins), and admin accounts are refused at the student login. Lock-out after 5 failed attempts, automatic sign-out after 30 minutes of inactivity, `/admin/*` redirects signed-out visitors to the portal, and access is re-checked on every request (`proxy.ts`) and in the database (RLS + `is_admin()`) |
| Dashboard | Students, papers, completed analyses (by Claude / offline), defense sessions, papers per category, registrations per month, recent activity |
| User management | Search, filter by role/status, view, activate/deactivate, change role (with confirmation; an admin cannot demote or deactivate themselves) |
| Research categories | Create, rename, describe, activate/deactivate, delete (blocked when papers use it) |
| Announcements | Draft, publish (notifies all active students), delete |
| Activity monitoring | Logins, uploads, analyses, defenses, role changes, settings changes, with filters. **Never shows paper content** |
| System management | Max upload size, allowed formats (PDF/DOCX), max papers per student, max questions per session, AI on/off, maintenance banner, storage usage per student, AI processing status |

### Privacy by design
- The extracted text of a paper lives in `paper_contents`, whose RLS policy allows **only the owner**. Admins cannot read it, and they cannot read reports, findings, questions or answers either. They see counts and file metadata only.
- Files are stored in a **private** Supabase Storage bucket, inside a folder named after the user's id; downloads use short-lived signed URLs.

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router) Â· React 19 Â· TypeScript Â· Tailwind CSS v4 (+ tailwind-merge) Â· lucide-react icons |
| Backend | Next.js Route Handlers (server-only code for AI and text extraction) |
| Database / Auth / Storage | Supabase (PostgreSQL 15+, Row Level Security, Supabase Auth, Supabase Storage) |
| AI | Anthropic Claude API (`@anthropic-ai/sdk`) with structured (Zod-validated) outputs; a **built-in offline analyzer** is used when no API key is set |
| Text extraction | `unpdf` (PDF) Â· `mammoth` (DOCX) |
| PDF reports | `@react-pdf/renderer` (server-side, in a Route Handler) |
| Hosting | Vercel |

---

## Screenshots

| | |
|---|---|
| ![Landing](docs/screenshots/landing.png) | ![Analysis report](docs/screenshots/analysis-report.png) |
| Landing page | AI Research Analysis Report |
| ![Defense evaluation](docs/screenshots/defense-evaluation.png) | ![Defense results](docs/screenshots/defense-results.png) |
| Answer evaluation | Session results |
| ![Admin dashboard](docs/screenshots/admin-dashboard.png) | ![Admin users](docs/screenshots/admin-users.png) |
| Admin dashboard | User management |
| ![Readiness](docs/screenshots/readiness.png) | ![Mobile](docs/screenshots/mobile-dashboard.png) |
| Readiness report | Mobile view (375 px) |
| ![Admin portal](docs/screenshots/admin-login.png) | ![PDF report](docs/screenshots/pdf-report.png) |
| Separate admin sign-in (`/admin/login`) | Downloaded PDF analysis report (page 1) |
| ![Defense question](docs/screenshots/defense-question.png) | |
| Virtual panel question | |

_Screenshots were taken from the deployed application using test accounts and a sample paper._

| ![Defense question](docs/screenshots/defense-question.png) | |
| Virtual panel question | |

_Screenshots were taken from the deployed application using test accounts and a sample paper._

### Database ERD (Crow's Foot)

![ERD](docs/erd.png)
---

## Setup (local)

**Requirements:** Node.js 20.9+ and a free Supabase project. An Anthropic API key is optional.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Fill in `.env.local`:

| Variable | Where to get it | Exposed to browser? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase â†’ Project Settings â†’ API â†’ Project URL | yes (safe) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase â†’ Project Settings â†’ API â†’ anon / publishable key | yes (safe, protected by RLS) |
| `ANTHROPIC_API_KEY` | console.anthropic.com â†’ API Keys (optional) | **no, server only** |
| `ANTHROPIC_MODEL` | optional, defaults to `claude-opus-5-5` | no |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` locally, your Vercel URL in production | yes |

> âš ï¸ Never put the Supabase **service_role** key in this project (it is not needed), never prefix a secret with `NEXT_PUBLIC_`, and never commit `.env.local` (it is in `.gitignore`).

**Database:** open Supabase â†’ SQL Editor â†’ New query, paste the whole of [`supabase/schema.sql`](supabase/schema.sql) and run it. It creates all tables, constraints, RLS policies, views, triggers, functions, the private `papers` storage bucket and seed data (chapters, categories, default settings).

**Auth URLs:** Supabase â†’ Authentication â†’ URL Configuration
- Site URL: `http://localhost:3000` (later: your Vercel URL)
- Redirect URLs: `http://localhost:3000/**` and `https://YOUR-APP.vercel.app/**`

Then run:

```bash
npm run dev
```

Open http://localhost:3000, register an account, and make it an admin from the SQL Editor:

```sql
update public.profiles set role = 'admin' where email = 'your-admin-email@example.com';
```

Admins then sign in at **http://localhost:3000/admin/login** (the student login refuses admin accounts). Admin accounts can only be created this way, never through public sign-up.

Step-by-step guides: [docs/SETUP-WITH-CLAUDE-DESKTOP.md](docs/SETUP-WITH-CLAUDE-DESKTOP.md) (Supabase, GitHub and Vercel through Claude Desktop) and [docs/DEMO-ACCOUNTS.md](docs/DEMO-ACCOUNTS.md).

### AI modes
- **With `ANTHROPIC_API_KEY`:** Claude reads the whole paper and returns validated JSON (findings, scores, recommendations, questions, evaluations). Requests opt into server-side refusal fallback (`fallbacks: "default"`), so a declined request is retried on a fallback model automatically.
- **Without a key** (or when an admin turns AI off in System Settings): the built-in rule-based analyzer checks each chapter for the elements panels expect (objectives, framework, sampling, instrument validity, interpretation, etc.), uses a question bank, and scores answers by comparing them with the paper. Every report and session records which engine produced it.

---

## Deployment (Vercel)

1. Push the project to a GitHub repository (see the commit plan in [docs/COMMIT-PLAN.md](docs/COMMIT-PLAN.md)).
2. Vercel â†’ Add New Project â†’ import the repository (framework preset: Next.js, no `vercel.json` needed).
3. Add the environment variables from the table above in Vercel â†’ Settings â†’ Environment Variables. Set `NEXT_PUBLIC_SITE_URL` to the Vercel URL.
4. Deploy, then add the Vercel URL to Supabase â†’ Authentication â†’ URL Configuration (Site URL + Redirect URLs).

---

## Database summary (ERD)

16 tables in 3NF, 5 views, 12 triggers, RLS on every table. Full ERD (Crow's Foot, Mermaid + DBML for dbdiagram.io), data dictionary and UNFâ†’3NF normalization: **[docs/DATABASE.md](docs/DATABASE.md)**.

```
auth.users 1â”€1 profiles 1â”€< papers >â”€1 research_categories
papers 1â”€1 paper_contents            papers 1â”€< analysis_reports 1â”€< analysis_findings
analysis_reports >â”€< chapters   (junction: report_chapter_scores)
analysis_reports 1â”€< recommendations >â”€0..1 analysis_findings
papers 1â”€< defense_sessions 1â”€< defense_questions 1â”€0..1 defense_answers
defense_questions 1â”€< defense_questions (follow-ups)
profiles 1â”€< notifications Â· profiles 1â”€< activity_logs Â· profiles 1â”€< announcements
system_settings (key/value)
```

| Requirement | Where |
|---|---|
| Many-to-many junction table | `report_chapter_scores` (reports â†” chapters, composite PK) |
| Views | `v_student_dashboard`, `v_paper_overview`, `v_session_summary`, `v_answer_scores`, `v_storage_usage` |
| Triggers | auto-create profile on sign-up, `updated_at`, role-escalation guard, paper status sync, notifications, activity logging |
| RBAC | `profiles.role` (`student` / `admin`) + `is_admin()` used in RLS policies and in `src/proxy.ts` route protection |

---

## Project structure

```
src/
  app/(auth)/        student login, signup, forgot/reset password
  app/(admin-auth)/  separate admin portal: /admin/login
  app/(app)/         student pages + admin/ pages (shared shell)
  app/api/           analyze, report PDF, defense start/answer/follow-up, admin AI status
  components/        ui kit, layout shell, papers, reports, defense
  lib/ai/            text extraction, chapter detection, Claude calls, offline analyzer
  lib/pdf/           formatted PDF version of the analysis report (@react-pdf/renderer)
  lib/supabase/      browser/server clients, session proxy
  proxy.ts           route protection (Next 16 "proxy", formerly middleware)
supabase/schema.sql  complete database
docs/                ERD, data dictionary, normalization, setup guides
```

## AI-use disclosure

This project was built with the help of an AI coding assistant (Claude). See [docs/AI-DISCLOSURE.md](docs/AI-DISCLOSURE.md) for what was AI-assisted and what the student did and verified.
