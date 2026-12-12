# Setup Guide: Supabase, GitHub and Vercel with Claude Desktop

This guide is for setting up the project with **your own** accounts, using Claude Desktop with the Supabase, GitHub and Vercel connectors. You can also do every step by hand in the websites; the manual steps are listed under each prompt.

Time needed: about 30–45 minutes.

---

## 0. Before you start

1. Unzip `thesis-defense-prep.zip` somewhere you will keep it, e.g. `Documents/thesis-defense-prep`.
2. Install **Node.js 20.9 or newer** (https://nodejs.org) and **Git** (https://git-scm.com).
3. In Claude Desktop, make sure the **Supabase**, **GitHub** and **Vercel** connectors are enabled and signed in with *your* accounts.
4. Open the project folder in Claude Desktop (Claude Code tab → choose the folder), so Claude can read the files and run commands.

Open a terminal in the project folder and install the packages:

```bash
npm install
```

---

## 1. Supabase (database, auth, storage)

### Prompt to give Claude
> Using the Supabase connector, create a new Supabase project named "thesisprep-ai" in my organization (free plan, region closest to the Philippines, e.g. Southeast Asia (Singapore)). When it is ready, apply the file `supabase/schema.sql` from this folder as a migration named `initial_schema`. Then list the tables to confirm all 16 public tables exist with RLS enabled, and run the security advisors. Finally give me the project URL and the anon/publishable key. Do NOT give me or use the service_role key.

### Manual steps (if you prefer)
1. https://supabase.com/dashboard → **New project** → set a strong database password (save it).
2. **SQL Editor → New query** → paste all of `supabase/schema.sql` → **Run**. It should finish with "Success. No rows returned".
3. **Project Settings → API**: copy the **Project URL** and the **anon / publishable** key.

### Authentication settings (do these in the dashboard)
1. **Authentication → URL Configuration**
   - Site URL: `http://localhost:3000` (change to your Vercel URL in step 4)
   - Redirect URLs: add `http://localhost:3000/**`
2. **Authentication → Sign In / Providers → Email**
   - *Confirm email* ON (recommended): new users must click the email link before logging in.
   - For a quick classroom demo you may turn it OFF so accounts work immediately.
   - Note: Supabase's built-in email sender allows only a few emails per hour. If many classmates register at once, turn confirmation off for the demo or set up custom SMTP.

---

## 2. Run it locally

```bash
cp .env.example .env.local
```

Open `.env.local` and paste your values:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-or-publishable-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
# Optional: enables Claude-powered analysis. Leave empty to use the built-in offline analyzer.
ANTHROPIC_API_KEY=
```

```bash
npm run dev
```

Open http://localhost:3000, click **Get started**, and create your account.

### Make yourself an admin
> Prompt: *Using the Supabase connector, run this SQL on my thesisprep-ai project: `update public.profiles set role = 'admin' where email = 'MY-EMAIL';`*

(Or paste it in the SQL Editor.) Log out, then sign in at the **admin portal: http://localhost:3000/admin/login** (later `https://your-app.vercel.app/admin/login`). The normal student login refuses admin accounts on purpose. Create a **second** account as a student for testing (see `DEMO-ACCOUNTS.md`).

Try the flow with the fictional sample paper in `docs/sample/sample-thesis.docx`: upload it → the analysis report appears → start a virtual panel session.

---

## 3. GitHub (version control)

The requirements ask for **15+ meaningful commits that show real, incremental work**. Do not squash everything into one commit, and do not fake dates. Follow [COMMIT-PLAN.md](COMMIT-PLAN.md): add the project in stages, reading and testing each part before committing it. That is also the best way to understand the code before your defense.

### Prompt to give Claude
> Initialize a git repository in this folder (if there is none), and create a new **private** GitHub repository named `thesisprep-ai` on my account with the GitHub connector. Make sure `.env.local` is ignored and never committed. Then walk me through `docs/COMMIT-PLAN.md` one commit at a time: for each commit, stage only the listed files, show me what they do, let me test, and commit with the message from the plan when I say "commit". Push to `main` at the end.

### Manual commands

```bash
git init -b main
```

```bash
git remote add origin https://github.com/YOUR-USERNAME/thesisprep-ai.git
```

Then follow the commit plan, and finally:

```bash
git push -u origin main
```

Check before every push that `.env.local` is **not** listed:

```bash
git status
```

---

## 4. Vercel (deployment)

### Prompt to give Claude
> Using the Vercel connector, create a new project from my GitHub repository `thesisprep-ai` (framework: Next.js, default build settings). Add these environment variables for Production and Preview: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (I will give you the values), and `ANTHROPIC_API_KEY` only if I give you one. Deploy, then tell me the production URL. After that, set `NEXT_PUBLIC_SITE_URL` to that URL and redeploy.

### Manual steps
1. https://vercel.com/new → import the GitHub repository → Framework preset **Next.js**.
2. **Environment Variables**: add the same variables as in `.env.local` (with `NEXT_PUBLIC_SITE_URL` = your Vercel URL). Never add the Supabase service_role key.
3. **Deploy**.

### After the first deploy
Supabase → **Authentication → URL Configuration**:
- Site URL: `https://your-app.vercel.app`
- Redirect URLs: keep `http://localhost:3000/**` and add `https://your-app.vercel.app/**`

Without this, email confirmation and password-reset links will point to the wrong address.

No `vercel.json` is needed (that rewrite is only for React + Vite projects).

---

## 5. Optional: Claude-powered analysis

Without a key, the app uses its **offline analyzer**, which works but is rule-based. For real AI analysis:

1. Create an API key at https://console.anthropic.com (API Keys). The API is billed separately from a Claude.ai subscription. Set a small monthly spend limit in the Console.
2. Add it as `ANTHROPIC_API_KEY` in `.env.local` and in Vercel (it is server-only, so **never** prefix it with `NEXT_PUBLIC_`).
3. As admin, open **System Settings** and check that it says **"Claude AI is active"** (the switch "Use Claude AI for analysis and evaluation" must be ON).

Cost guide: analyzing one full thesis with the default model costs roughly a few US cents to a few tens of cents depending on length; each defense answer evaluation costs much less. `ANTHROPIC_MODEL` can be changed to a cheaper model (e.g. `claude-sonnet-5-5` or `claude-haiku-5-5`) if needed.

Vercel Hobby plan limits a function to 300 seconds. Very long papers are analyzed within that time on the default settings; if an analysis ever shows as failed, click **Re-analyze**.

---

## 6. Final checklist (from the project guide)

- [ ] Live Vercel URL works; register, log in, log out, forgot password
- [ ] Student: upload → analysis report → recommendations → virtual panel → readiness → history
- [ ] Admin: dashboard, users (activate/deactivate, role), categories, announcements, activity logs, settings
- [ ] Test at 375 px (phone) and 1280 px (laptop) widths
- [ ] `.env.local` not in GitHub; no service_role key anywhere
- [ ] 15+ meaningful commits
- [ ] README has live URL and screenshots of **your** deployment
- [ ] ERD exported (dbdiagram.io), normalization and data dictionary in your documentation (`docs/DATABASE.md`)
- [ ] AI-use disclosure included (`docs/AI-DISCLOSURE.md`)
