# AI-Use Disclosure

_Prepared by the student. Every statement below is accurate to the best of my knowledge._

## Tools used
- **Claude (Anthropic)** as an AI coding and setup assistant, used to generate the initial application code, database schema and documentation drafts, and to help me set up, deploy and debug the project.
- **Claude API** inside the application itself, for paper analysis, defense questions and answer evaluation (optional; a rule-based offline analyzer runs when no API key is configured). [State whether you enabled it in your demo: yes / no]

## What was AI-assisted
- Initial project structure, UI components and pages (Next.js / React / Tailwind)
- Database schema draft: tables, constraints, RLS policies, views, triggers (`supabase/schema.sql`)
- Prompts and JSON schemas used to call the Claude API (`src/lib/ai/`)
- First drafts of the README, ERD, data dictionary and normalization write-up
- Setup help from Claude: creating the Supabase project and applying the database schema, creating the admin account, and diagnosing deployment and sign-in errors
- Code for the student/admin sign-in switch and the "Continue with Google" button, which I then tested and committed
- Suggestions for the ERD table layout and the order of the commit stages

## What I did myself
- Chose the project topic 
- Requirements and feature decisions: I read my instructor's project requirements. I decided to keep two roles (student and administrator), with a separate admin sign-in page. I chose to add a student/admin sign-in switch, to remove the Next.js development badge from the login page, and to add "Continue with Google" for students only. I decided to run the demo with the built-in offline analyzer instead of paying for a Claude API key. I chose the Supabase region (Singapore) and decided to redeploy Vercel from scratch after the environment variables were wrong.
- Created and configured my own accounts: Supabase, GitHub, Vercel and Google Cloud (OAuth for Google sign-in)
- Deployed the app to Vercel, set the environment variables, found and fixed the incorrect Supabase URL setting, and configured the Supabase authentication URLs
- Created the admin account and the demo student account, and tested sign-in on both the local and the deployed site
- Read, tested and committed the code in stages (see the commit history)
- Changes and fixes I decided on: separate student/admin sign-in switch, removed the Next.js development badge, added "Continue with Google" for students
- Testing performed: student and admin accounts, paper upload and analysis, defense session, PDF download, Google sign-in, 375 px mobile layout
- Took the screenshots from the deployed site, exported the ERD from dbdiagram.io, and made the final documentation edits

## Verification
- I tested the features listed in the README on the deployed site with test accounts and a sample paper.
- I confirmed that RLS prevents students from seeing each other's data and that admins cannot read paper content. [Say how you checked this]
- I can explain the database design, the security model (RLS + roles) and how the AI features work. [Keep this line only after you have actually studied these parts]

## Data and privacy
- Only a sample paper and test accounts were used for testing and screenshots.
- No API keys or `.env` files are committed. The Supabase service_role key is not used anywhere in this project.
- The Google OAuth client secret is stored only in the Supabase dashboard and is not in the repository.
- When the Claude API is enabled, the text of an uploaded paper is sent to Anthropic for analysis. Students are told this on the upload page.