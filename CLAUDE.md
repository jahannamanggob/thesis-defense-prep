@AGENTS.md

# Project context: ThesisPrep AI

Finals project: Next.js 16 (App Router) + Supabase + optional Claude API. Students upload thesis papers, get chapter analysis, and practice with a virtual defense panel; admins manage the system.

- Database: `supabase/schema.sql` is the single source of truth (16 tables, RLS on all, views, triggers). Change the schema by adding a new migration, never by editing data rules only in the UI.
- Route protection: `src/proxy.ts` → `src/lib/supabase/proxy.ts`. Authorization is enforced by RLS in the database.
- AI: `src/lib/ai/engine.ts` chooses Claude (`claude.ts`) or the offline analyzer (`offline.ts`).
- Docs: `README.md`, `docs/` (setup guide, ERD, data dictionary, normalization, commit plan, AI disclosure).

## Rules
- Never use or request the Supabase service_role key; never put secrets in `NEXT_PUBLIC_*` variables; never commit `.env*` files (only `.env.example`).
- Commits must be real, incremental and meaningful (see `docs/COMMIT-PLAN.md`); never rewrite dates or fake history.
- Use only fictional/anonymized data for testing and screenshots.
- Before finishing a change: `npm run lint` and `npm run build`.
