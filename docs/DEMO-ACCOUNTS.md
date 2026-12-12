# Demo Accounts (for the project presentation)

Create these yourself on **your** deployment. Use fictional data only, and never real student papers.

| Role | Suggested email | How to create |
|---|---|---|
| Admin | `admin.demo@<your-domain-or-gmail-alias>` | Register normally, then in Supabase SQL Editor run: `update public.profiles set role = 'admin' where email = '...';`. Sign in at **`/admin/login`** |
| Student | `student.demo@...` | Register normally |
| Student 2 (to show RLS) | `student2.demo@...` | Register normally; shows that one student cannot see another's papers |

Tips
- Gmail supports aliases: `yourname+admin@gmail.com` and `yourname+student@gmail.com` both arrive in your inbox, which makes email confirmation easy.
- Put the demo credentials in your **submission form or report**, not in the GitHub README, and use a password you don't use anywhere else.
- Upload `docs/sample/sample-thesis.docx` (fictional) as the student to show the analysis report and the virtual panel.

Demo script (about 5 minutes)
1. Student: register → dashboard → upload sample paper → report (chapter scores, findings, recommendations) → **Download PDF** → mark one recommendation completed.
2. Student: virtual panel (moderate, 3 questions) → answer → evaluation → follow-up → finish → results → readiness report → performance history.
3. Admin: show that the student login refuses the admin account → sign in at `/admin/login` → dashboard stats → users (search, deactivate student 2) → categories → publish announcement (student sees notification) → activity logs → system settings (max upload size, formats, AI status, storage).
4. Show responsiveness by resizing to phone width.
5. Show Supabase: tables, RLS enabled, views, and that `paper_contents` is not readable by the admin.
