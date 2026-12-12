# AI-Use Disclosure

_Fill in the bracketed parts honestly before submitting._

## Tools used
- **Claude (Anthropic)** as an AI coding assistant, used to generate the initial application code, database schema and documentation drafts.
- **Claude API** inside the application itself, for paper analysis, defense questions and answer evaluation (optional; a rule-based offline analyzer runs when no API key is configured).

## What was AI-assisted
- Initial project structure, UI components and pages (Next.js / React / Tailwind)
- Database schema draft: tables, constraints, RLS policies, views, triggers (`supabase/schema.sql`)
- Prompts and JSON schemas used to call the Claude API (`src/lib/ai/`)
- First drafts of the README, ERD, data dictionary and normalization write-up

## What I did myself
- [Requirements gathering and feature decisions]
- Set up my own Supabase project, GitHub repository and Vercel deployment
- Read, tested and committed the code in stages (see the commit history)
- [Changes and fixes I made: list them]
- [Testing performed: accounts, flows, screen sizes]
- [Screenshots, ERD export, final documentation edits]

## Verification
- I tested every feature listed in the README on the deployed site with test accounts and fictional data.
- I confirmed that RLS prevents students from seeing each other's data and that admins cannot read paper content.
- I can explain the database design, the security model (RLS + roles) and how the AI features work.

## Data and privacy
- Only fictional or anonymized papers and accounts were used for testing and screenshots.
- No API keys or `.env` files are committed. The Supabase service_role key is not used anywhere in this project.
- When the Claude API is enabled, the text of an uploaded paper is sent to Anthropic for analysis. Students are told this on the upload page.
