-- =============================================================================
--  ThesisPrep AI — Thesis/Capstone Analysis & Virtual Panel Defense Simulator
--  Supabase (PostgreSQL) schema — run this whole file once in the SQL Editor.
--
--  Contents
--    0. Extensions
--    1. Tables (3NF)                     — 15 tables, 1 M:N junction
--    2. Helper functions (RLS helpers)
--    3. Triggers + trigger functions
--    4. Row Level Security policies     — enabled on EVERY table
--    5. Views (security_invoker)        — power the dashboards
--    6. RPC functions                   — admin stats, login logging
--    7. Storage bucket + storage policies
--    8. Seed data (chapters, categories, settings)
-- =============================================================================

-- 0. EXTENSIONS ---------------------------------------------------------------
create extension if not exists pgcrypto;  -- gen_random_uuid()

-- =============================================================================
-- 1. TABLES
-- =============================================================================

-- 1.1 profiles — one row per auth user (1:1 with auth.users)
create table public.profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  full_name       text not null check (char_length(full_name) between 2 and 120),
  email           text not null unique,
  student_number  text unique,
  program         text,
  institution     text,
  role            text not null default 'student' check (role in ('admin', 'student')),
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- 1.2 research_categories — managed by admins, used during upload
create table public.research_categories (
  id           uuid primary key default gen_random_uuid(),
  name         text not null unique check (char_length(name) between 2 and 80),
  description  text,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- 1.3 chapters — lookup table for the standard thesis chapters
create table public.chapters (
  id          smallint primary key,
  code        text not null unique,
  name        text not null,
  sort_order  smallint not null unique
);

-- 1.4 papers — uploaded thesis/capstone documents (metadata only)
create table public.papers (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles(id) on delete cascade,
  category_id    uuid not null references public.research_categories(id) on delete restrict,
  title          text not null check (char_length(title) between 5 and 300),
  research_type  text not null check (research_type in ('thesis', 'capstone', 'feasibility_study', 'case_study', 'other')),
  description    text,
  academic_year  text not null check (academic_year ~ '^\d{4}-\d{4}$'),
  file_path      text not null unique,
  file_name      text not null,
  file_type      text not null check (file_type in ('pdf', 'docx')),
  file_size      bigint not null check (file_size > 0),
  status         text not null default 'uploaded' check (status in ('uploaded', 'processing', 'analyzed', 'failed')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index papers_user_idx on public.papers(user_id);
create index papers_category_idx on public.papers(category_id);

-- 1.5 paper_contents — extracted text (1:1 with papers). Kept in its own table so
--     that admins can see paper metadata for statistics but NEVER the content.
create table public.paper_contents (
  paper_id      uuid primary key references public.papers(id) on delete cascade,
  content       text not null,
  word_count    integer not null check (word_count >= 0),
  extracted_at  timestamptz not null default now()
);

-- 1.6 analysis_reports — one AI analysis run of a paper
create table public.analysis_reports (
  id             uuid primary key default gen_random_uuid(),
  paper_id       uuid not null references public.papers(id) on delete cascade,
  status         text not null default 'processing' check (status in ('processing', 'completed', 'failed')),
  engine         text not null default 'ai' check (engine in ('ai', 'offline')),
  overall_score  smallint check (overall_score between 0 and 100),
  summary        text,
  error_message  text,
  created_at     timestamptz not null default now(),
  completed_at   timestamptz
);
create index analysis_reports_paper_idx on public.analysis_reports(paper_id);

-- 1.7 report_chapter_scores — M:N JUNCTION between analysis_reports and chapters
--     (a report scores many chapters; a chapter is scored in many reports)
create table public.report_chapter_scores (
  report_id   uuid not null references public.analysis_reports(id) on delete cascade,
  chapter_id  smallint not null references public.chapters(id) on delete restrict,
  score       smallint not null check (score between 0 and 100),
  detected    boolean not null default true,
  remarks     text,
  primary key (report_id, chapter_id)
);

-- 1.8 analysis_findings — strengths, weaknesses, gaps, inconsistencies, ...
create table public.analysis_findings (
  id            uuid primary key default gen_random_uuid(),
  report_id     uuid not null references public.analysis_reports(id) on delete cascade,
  chapter_id    smallint not null references public.chapters(id) on delete restrict,
  finding_type  text not null check (finding_type in ('strength', 'weakness', 'research_gap', 'unclear', 'inconsistency', 'missing')),
  severity      text not null default 'medium' check (severity in ('low', 'medium', 'high')),
  title         text not null,
  description   text not null,
  evidence      text,
  created_at    timestamptz not null default now()
);
create index analysis_findings_report_idx on public.analysis_findings(report_id);

-- 1.9 recommendations — improvement suggestions students can track
create table public.recommendations (
  id            uuid primary key default gen_random_uuid(),
  report_id     uuid not null references public.analysis_reports(id) on delete cascade,
  finding_id    uuid references public.analysis_findings(id) on delete set null,
  chapter_id    smallint not null references public.chapters(id) on delete restrict,
  title         text not null,
  suggestion    text not null,
  rationale     text not null,
  priority      text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  status        text not null default 'pending' check (status in ('pending', 'in_progress', 'completed')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  completed_at  timestamptz
);
create index recommendations_report_idx on public.recommendations(report_id);

-- 1.10 defense_sessions — a virtual panel practice session
create table public.defense_sessions (
  id              uuid primary key default gen_random_uuid(),
  paper_id        uuid not null references public.papers(id) on delete cascade,
  difficulty      text not null check (difficulty in ('easy', 'moderate', 'difficult')),
  question_count  smallint not null check (question_count between 1 and 20),
  status          text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  engine          text not null default 'ai' check (engine in ('ai', 'offline')),
  started_at      timestamptz not null default now(),
  completed_at    timestamptz
);
create index defense_sessions_paper_idx on public.defense_sessions(paper_id);

-- 1.11 defense_questions — panel questions (follow-ups point to their parent)
create table public.defense_questions (
  id                  uuid primary key default gen_random_uuid(),
  session_id          uuid not null references public.defense_sessions(id) on delete cascade,
  chapter_id          smallint references public.chapters(id) on delete restrict,
  parent_question_id  uuid references public.defense_questions(id) on delete cascade,
  sequence_no         smallint not null check (sequence_no > 0),
  question_text       text not null,
  focus_area          text,
  created_at          timestamptz not null default now(),
  unique (session_id, sequence_no)
);
create index defense_questions_session_idx on public.defense_questions(session_id);

-- 1.12 defense_answers — the student's answer + AI evaluation (1:1 with question)
create table public.defense_answers (
  id                     uuid primary key default gen_random_uuid(),
  question_id            uuid not null unique references public.defense_questions(id) on delete cascade,
  answer_text            text not null check (char_length(answer_text) >= 1),
  relevance_score        smallint not null check (relevance_score between 0 and 25),
  accuracy_score         smallint not null check (accuracy_score between 0 and 25),
  clarity_score          smallint not null check (clarity_score between 0 and 25),
  completeness_score     smallint not null check (completeness_score between 0 and 25),
  explanation            text not null,
  missing_points         text,
  feedback               text not null,
  suggested_improvement  text,
  sample_answer          text,
  answered_at            timestamptz not null default now()
);

-- 1.13 announcements — posted by admins
create table public.announcements (
  id            uuid primary key default gen_random_uuid(),
  title         text not null check (char_length(title) between 3 and 150),
  body          text not null,
  is_published  boolean not null default false,
  created_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  published_at  timestamptz
);

-- 1.14 notifications — per-user inbox
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  type        text not null check (type in ('analysis', 'report', 'defense', 'announcement', 'system')),
  title       text not null,
  message     text not null,
  link        text,
  is_read     boolean not null default false,
  created_at  timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, is_read);

-- 1.15 activity_logs — audit trail (never stores document content)
create table public.activity_logs (
  id           bigint generated always as identity primary key,
  user_id      uuid references public.profiles(id) on delete set null,
  action       text not null check (action in ('register', 'login', 'paper_upload', 'paper_replace', 'paper_delete',
                                               'analysis_completed', 'analysis_failed', 'defense_completed',
                                               'role_change', 'account_status_change', 'settings_update')),
  entity_type  text,
  entity_id    text,
  details      text,
  created_at   timestamptz not null default now()
);
create index activity_logs_created_idx on public.activity_logs(created_at desc);

-- 1.16 system_settings — key/value configuration (one row per setting)
create table public.system_settings (
  key          text primary key,
  value        text not null,
  value_type   text not null check (value_type in ('number', 'boolean', 'text')),
  description  text not null,
  updated_by   uuid references public.profiles(id) on delete set null,
  updated_at   timestamptz not null default now()
);

-- =============================================================================
-- 2. HELPER FUNCTIONS (SECURITY DEFINER so RLS policies don't recurse)
-- =============================================================================

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p
                 where p.id = auth.uid() and p.role = 'admin' and p.is_active);
$$;

create or replace function public.owns_paper(p_paper_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.papers where id = p_paper_id and user_id = auth.uid());
$$;

create or replace function public.owns_report(p_report_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.analysis_reports r join public.papers p on p.id = r.paper_id
                 where r.id = p_report_id and p.user_id = auth.uid());
$$;

create or replace function public.owns_session(p_session_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.defense_sessions s join public.papers p on p.id = s.paper_id
                 where s.id = p_session_id and p.user_id = auth.uid());
$$;

create or replace function public.owns_question(p_question_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.defense_questions q
                 join public.defense_sessions s on s.id = q.session_id
                 join public.papers p on p.id = s.paper_id
                 where q.id = p_question_id and p.user_id = auth.uid());
$$;

-- =============================================================================
-- 3. TRIGGERS
-- =============================================================================

-- 3.1 Auto-create a profile when a user signs up (auth.users -> profiles)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, student_number, program, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), 'New Student'),
    new.email,
    nullif(new.raw_user_meta_data->>'student_number', ''),
    nullif(new.raw_user_meta_data->>'program', ''),
    'student'
  );
  insert into public.activity_logs (user_id, action, entity_type, entity_id, details)
  values (new.id, 'register', 'profile', new.id::text, 'New student account registered');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3.2 Generic updated_at maintenance
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger categories_updated_at before update on public.research_categories
  for each row execute function public.set_updated_at();
create trigger papers_updated_at before update on public.papers
  for each row execute function public.set_updated_at();
create trigger recommendations_updated_at before update on public.recommendations
  for each row execute function public.set_updated_at();

-- 3.3 Protect privileged profile columns: only admins may change role/is_active/email.
--     (auth.uid() is null when running from the SQL Editor, which is allowed so the
--      very first admin can be promoted manually.)
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role
       or new.is_active is distinct from old.is_active
       or new.email is distinct from old.email then
      raise exception 'Only administrators can change role, status, or email.';
    end if;
  end if;

  if new.role is distinct from old.role then
    insert into public.activity_logs (user_id, action, entity_type, entity_id, details)
    values (auth.uid(), 'role_change', 'profile', new.id::text, format('Role changed from %s to %s', old.role, new.role));
  end if;
  if new.is_active is distinct from old.is_active then
    insert into public.activity_logs (user_id, action, entity_type, entity_id, details)
    values (auth.uid(), 'account_status_change', 'profile', new.id::text,
            case when new.is_active then 'Account activated' else 'Account deactivated' end);
  end if;
  return new;
end;
$$;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- 3.4 Log paper uploads / replacements / deletions (metadata only — never content)
create or replace function public.log_paper_activity()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.activity_logs (user_id, action, entity_type, entity_id, details)
    values (new.user_id, 'paper_upload', 'paper', new.id::text, format('Uploaded a %s file', upper(new.file_type)));
  elsif tg_op = 'UPDATE' and new.file_path is distinct from old.file_path then
    insert into public.activity_logs (user_id, action, entity_type, entity_id, details)
    values (new.user_id, 'paper_replace', 'paper', new.id::text, 'Replaced the document file');
  elsif tg_op = 'DELETE' and exists (select 1 from public.profiles where id = old.user_id) then
    insert into public.activity_logs (user_id, action, entity_type, entity_id, details)
    values (old.user_id, 'paper_delete', 'paper', old.id::text, 'Deleted a paper');
    return old;
  end if;
  return new;
end;
$$;

create trigger papers_activity after insert or update or delete on public.papers
  for each row execute function public.log_paper_activity();

-- 3.5 When an analysis finishes: update paper status, notify student, log activity
create or replace function public.on_analysis_status_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_user uuid;
  v_title text;
begin
  if new.status = old.status then
    return new;
  end if;

  select user_id, title into v_user, v_title from public.papers where id = new.paper_id;

  if new.status = 'completed' then
    update public.papers set status = 'analyzed' where id = new.paper_id;
    insert into public.notifications (user_id, type, title, message, link)
    values (v_user, 'report', 'Analysis report is ready',
            format('The AI analysis of "%s" is complete. Your report and recommendations are now available.', v_title),
            '/reports/' || new.id);
    insert into public.activity_logs (user_id, action, entity_type, entity_id, details)
    values (v_user, 'analysis_completed', 'analysis_report', new.id::text, 'Analysis completed');
  elsif new.status = 'failed' then
    update public.papers set status = 'failed' where id = new.paper_id;
    insert into public.notifications (user_id, type, title, message, link)
    values (v_user, 'analysis', 'Document processing failed',
            format('We could not analyze "%s". Open the paper to see the reason and try again.', v_title),
            '/papers/' || new.paper_id);
    insert into public.activity_logs (user_id, action, entity_type, entity_id, details)
    values (v_user, 'analysis_failed', 'analysis_report', new.id::text, 'Analysis failed');
  end if;
  return new;
end;
$$;

create trigger analysis_status_change after update of status on public.analysis_reports
  for each row execute function public.on_analysis_status_change();

-- Mark the paper as "processing" as soon as an analysis row is created
create or replace function public.on_analysis_created()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.papers set status = 'processing' where id = new.paper_id;
  return new;
end;
$$;

create trigger analysis_created after insert on public.analysis_reports
  for each row execute function public.on_analysis_created();

-- 3.6 Recommendation completion timestamp
create or replace function public.set_recommendation_completed_at()
returns trigger language plpgsql as $$
begin
  if new.status = 'completed' and old.status <> 'completed' then
    new.completed_at := now();
  elsif new.status <> 'completed' then
    new.completed_at := null;
  end if;
  return new;
end;
$$;

create trigger recommendations_completed_at before update of status on public.recommendations
  for each row execute function public.set_recommendation_completed_at();

-- 3.7 Defense session completed -> notify + log
create or replace function public.on_defense_completed()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_user uuid;
begin
  if new.status = 'completed' and old.status <> 'completed' then
    select user_id into v_user from public.papers where id = new.paper_id;
    insert into public.notifications (user_id, type, title, message, link)
    values (v_user, 'defense', 'Defense session completed',
            'Your virtual panel session has been evaluated. Review your scores and feedback.',
            '/defense/' || new.id);
    insert into public.activity_logs (user_id, action, entity_type, entity_id, details)
    values (v_user, 'defense_completed', 'defense_session', new.id::text,
            format('%s questions, %s difficulty', new.question_count, new.difficulty));
  end if;
  return new;
end;
$$;

create trigger defense_completed after update of status on public.defense_sessions
  for each row execute function public.on_defense_completed();

-- 3.8 Publishing an announcement notifies every active student
create or replace function public.on_announcement_published()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_published and (tg_op = 'INSERT' or not old.is_published) then
    new.published_at := now();
    insert into public.notifications (user_id, type, title, message, link)
    select p.id, 'announcement', new.title, left(new.body, 280), '/notifications'
    from public.profiles p
    where p.is_active and p.role = 'student';
  end if;
  return new;
end;
$$;

create trigger announcement_published before insert or update of is_published on public.announcements
  for each row execute function public.on_announcement_published();

-- =============================================================================
-- 4. ROW LEVEL SECURITY — enabled on every application table
-- =============================================================================
alter table public.profiles              enable row level security;
alter table public.research_categories   enable row level security;
alter table public.chapters              enable row level security;
alter table public.papers                enable row level security;
alter table public.paper_contents        enable row level security;
alter table public.analysis_reports      enable row level security;
alter table public.report_chapter_scores enable row level security;
alter table public.analysis_findings     enable row level security;
alter table public.recommendations       enable row level security;
alter table public.defense_sessions      enable row level security;
alter table public.defense_questions     enable row level security;
alter table public.defense_answers       enable row level security;
alter table public.announcements         enable row level security;
alter table public.notifications         enable row level security;
alter table public.activity_logs         enable row level security;
alter table public.system_settings       enable row level security;

-- profiles: own row or admin
create policy "profiles_select_own_or_admin" on public.profiles for select
  using (id = auth.uid() or public.is_admin());
create policy "profiles_update_own_or_admin" on public.profiles for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
create policy "profiles_delete_admin" on public.profiles for delete
  using (public.is_admin() and id <> auth.uid());
-- (INSERT happens only through the handle_new_user trigger)

-- research_categories: everyone signed in can read; admins manage
create policy "categories_select_authenticated" on public.research_categories for select
  to authenticated using (true);
create policy "categories_insert_admin" on public.research_categories for insert
  with check (public.is_admin());
create policy "categories_update_admin" on public.research_categories for update
  using (public.is_admin()) with check (public.is_admin());
create policy "categories_delete_admin" on public.research_categories for delete
  using (public.is_admin());

-- chapters: read-only lookup
create policy "chapters_select_authenticated" on public.chapters for select
  to authenticated using (true);

-- papers: owner CRUD; admin may read metadata (for statistics/monitoring)
create policy "papers_select_own_or_admin" on public.papers for select
  using (user_id = auth.uid() or public.is_admin());
create policy "papers_insert_own" on public.papers for insert
  with check (user_id = auth.uid());
create policy "papers_update_own" on public.papers for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "papers_delete_own" on public.papers for delete
  using (user_id = auth.uid());

-- paper_contents: OWNER ONLY (admins can never read a student's research text)
create policy "contents_select_own" on public.paper_contents for select
  using (public.owns_paper(paper_id));
create policy "contents_insert_own" on public.paper_contents for insert
  with check (public.owns_paper(paper_id));
create policy "contents_update_own" on public.paper_contents for update
  using (public.owns_paper(paper_id)) with check (public.owns_paper(paper_id));
create policy "contents_delete_own" on public.paper_contents for delete
  using (public.owns_paper(paper_id));

-- analysis_reports: owner only
create policy "reports_select_own" on public.analysis_reports for select
  using (public.owns_paper(paper_id));
create policy "reports_insert_own" on public.analysis_reports for insert
  with check (public.owns_paper(paper_id));
create policy "reports_update_own" on public.analysis_reports for update
  using (public.owns_paper(paper_id)) with check (public.owns_paper(paper_id));
create policy "reports_delete_own" on public.analysis_reports for delete
  using (public.owns_paper(paper_id));

-- report_chapter_scores: owner only
create policy "chapter_scores_select_own" on public.report_chapter_scores for select
  using (public.owns_report(report_id));
create policy "chapter_scores_insert_own" on public.report_chapter_scores for insert
  with check (public.owns_report(report_id));
create policy "chapter_scores_update_own" on public.report_chapter_scores for update
  using (public.owns_report(report_id)) with check (public.owns_report(report_id));
create policy "chapter_scores_delete_own" on public.report_chapter_scores for delete
  using (public.owns_report(report_id));

-- analysis_findings: owner only
create policy "findings_select_own" on public.analysis_findings for select
  using (public.owns_report(report_id));
create policy "findings_insert_own" on public.analysis_findings for insert
  with check (public.owns_report(report_id));
create policy "findings_update_own" on public.analysis_findings for update
  using (public.owns_report(report_id)) with check (public.owns_report(report_id));
create policy "findings_delete_own" on public.analysis_findings for delete
  using (public.owns_report(report_id));

-- recommendations: owner only
create policy "recommendations_select_own" on public.recommendations for select
  using (public.owns_report(report_id));
create policy "recommendations_insert_own" on public.recommendations for insert
  with check (public.owns_report(report_id));
create policy "recommendations_update_own" on public.recommendations for update
  using (public.owns_report(report_id)) with check (public.owns_report(report_id));
create policy "recommendations_delete_own" on public.recommendations for delete
  using (public.owns_report(report_id));

-- defense_sessions: owner only
create policy "sessions_select_own" on public.defense_sessions for select
  using (public.owns_paper(paper_id));
create policy "sessions_insert_own" on public.defense_sessions for insert
  with check (public.owns_paper(paper_id));
create policy "sessions_update_own" on public.defense_sessions for update
  using (public.owns_paper(paper_id)) with check (public.owns_paper(paper_id));
create policy "sessions_delete_own" on public.defense_sessions for delete
  using (public.owns_paper(paper_id));

-- defense_questions: owner only
create policy "questions_select_own" on public.defense_questions for select
  using (public.owns_session(session_id));
create policy "questions_insert_own" on public.defense_questions for insert
  with check (public.owns_session(session_id));
create policy "questions_update_own" on public.defense_questions for update
  using (public.owns_session(session_id)) with check (public.owns_session(session_id));
create policy "questions_delete_own" on public.defense_questions for delete
  using (public.owns_session(session_id));

-- defense_answers: owner only
create policy "answers_select_own" on public.defense_answers for select
  using (public.owns_question(question_id));
create policy "answers_insert_own" on public.defense_answers for insert
  with check (public.owns_question(question_id));
create policy "answers_update_own" on public.defense_answers for update
  using (public.owns_question(question_id)) with check (public.owns_question(question_id));
create policy "answers_delete_own" on public.defense_answers for delete
  using (public.owns_question(question_id));

-- announcements: students read published ones; admins manage all
create policy "announcements_select" on public.announcements for select
  to authenticated using (is_published or public.is_admin());
create policy "announcements_insert_admin" on public.announcements for insert
  with check (public.is_admin());
create policy "announcements_update_admin" on public.announcements for update
  using (public.is_admin()) with check (public.is_admin());
create policy "announcements_delete_admin" on public.announcements for delete
  using (public.is_admin());

-- notifications: owner reads/updates/deletes; inserts come from triggers (security definer)
create policy "notifications_select_own" on public.notifications for select
  using (user_id = auth.uid());
create policy "notifications_insert_admin" on public.notifications for insert
  with check (public.is_admin());
create policy "notifications_update_own" on public.notifications for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications_delete_own" on public.notifications for delete
  using (user_id = auth.uid());

-- activity_logs: admins read; nobody edits (rows are written by triggers / RPC)
create policy "activity_select_admin" on public.activity_logs for select
  using (public.is_admin());
create policy "activity_delete_admin" on public.activity_logs for delete
  using (public.is_admin());

-- system_settings: everyone signed in reads; admins update
create policy "settings_select_authenticated" on public.system_settings for select
  to authenticated using (true);
create policy "settings_insert_admin" on public.system_settings for insert
  with check (public.is_admin());
create policy "settings_update_admin" on public.system_settings for update
  using (public.is_admin()) with check (public.is_admin());

-- =============================================================================
-- 5. VIEWS (security_invoker = true -> the caller's RLS policies still apply)
-- =============================================================================

-- 5.1 Answer total score (sum of the 4 criteria — computed, never stored)
create or replace view public.v_answer_scores
with (security_invoker = true) as
select a.id as answer_id,
       a.question_id,
       q.session_id,
       q.chapter_id,
       a.relevance_score, a.accuracy_score, a.clarity_score, a.completeness_score,
       (a.relevance_score + a.accuracy_score + a.clarity_score + a.completeness_score) as total_score,
       a.answered_at
from public.defense_answers a
join public.defense_questions q on q.id = a.question_id;

-- 5.2 Session summary (average score, progress)
create or replace view public.v_session_summary
with (security_invoker = true) as
select s.id as session_id,
       s.paper_id,
       p.title as paper_title,
       p.user_id,
       s.difficulty,
       s.question_count,
       s.status,
       s.engine,
       s.started_at,
       s.completed_at,
       count(q.id)                                                 as total_questions,
       count(a.id)                                                 as answered_questions,
       round(avg(a.relevance_score + a.accuracy_score + a.clarity_score + a.completeness_score))::int as average_score,
       round(avg(a.relevance_score) * 4)::int                      as relevance_pct,
       round(avg(a.accuracy_score) * 4)::int                       as accuracy_pct,
       round(avg(a.clarity_score) * 4)::int                        as clarity_pct,
       round(avg(a.completeness_score) * 4)::int                   as completeness_pct
from public.defense_sessions s
join public.papers p on p.id = s.paper_id
left join public.defense_questions q on q.session_id = s.id
left join public.defense_answers a on a.question_id = q.id
group by s.id, p.id;

-- 5.3 Paper overview (category + latest analysis)
create or replace view public.v_paper_overview
with (security_invoker = true) as
select p.id, p.user_id, p.title, p.research_type, p.academic_year, p.description,
       p.file_name, p.file_type, p.file_size, p.file_path, p.status,
       p.created_at, p.updated_at,
       c.id as category_id, c.name as category_name,
       lr.id as latest_report_id, lr.overall_score as latest_score, lr.completed_at as last_analyzed_at
from public.papers p
join public.research_categories c on c.id = p.category_id
left join lateral (
  select r.id, r.overall_score, r.completed_at
  from public.analysis_reports r
  where r.paper_id = p.id and r.status = 'completed'
  order by r.completed_at desc
  limit 1
) lr on true;

-- 5.4 Student dashboard KPIs (one row for the signed-in student)
create or replace view public.v_student_dashboard
with (security_invoker = true) as
select
  auth.uid() as user_id,
  (select count(*) from public.papers where user_id = auth.uid())                                 as papers_count,
  (select count(*) from public.analysis_reports r join public.papers p on p.id = r.paper_id
     where p.user_id = auth.uid() and r.status = 'completed')                                     as analyses_count,
  (select count(*) from public.defense_sessions s join public.papers p on p.id = s.paper_id
     where p.user_id = auth.uid())                                                                as sessions_count,
  -- only recommendations from each paper's LATEST completed report (older reports are superseded)
  (select count(*) from public.recommendations rc
     join public.v_paper_overview po on po.latest_report_id = rc.report_id
     where po.user_id = auth.uid() and rc.status <> 'completed')                                  as pending_recommendations,
  (select count(*) from public.notifications where user_id = auth.uid() and not is_read)          as unread_notifications;

-- 5.5 Storage usage per student (admin monitoring; counts & sizes only)
create or replace view public.v_storage_usage
with (security_invoker = true) as
select p.user_id, pr.full_name, count(*) as file_count, sum(p.file_size)::bigint as total_bytes
from public.papers p
join public.profiles pr on pr.id = p.user_id
group by p.user_id, pr.full_name;

-- =============================================================================
-- 6. RPC FUNCTIONS
-- =============================================================================

-- 6.1 Admin dashboard statistics (aggregates only, never content)
create or replace function public.get_admin_stats()
returns json language plpgsql stable security definer set search_path = public as $$
declare
  result json;
begin
  if not public.is_admin() then
    raise exception 'Access denied';
  end if;

  select json_build_object(
    'total_students',      (select count(*) from profiles where role = 'student'),
    'active_students',     (select count(*) from profiles where role = 'student' and is_active),
    'total_papers',        (select count(*) from papers),
    'completed_analyses',  (select count(*) from analysis_reports where status = 'completed'),
    'processing_analyses', (select count(*) from analysis_reports where status = 'processing'),
    'failed_analyses',     (select count(*) from analysis_reports where status = 'failed'),
    'defense_sessions',    (select count(*) from defense_sessions),
    'completed_sessions',  (select count(*) from defense_sessions where status = 'completed'),
    'storage_bytes',       (select coalesce(sum(file_size), 0) from papers),
    'ai_reports',          (select count(*) from analysis_reports where engine = 'ai'),
    'offline_reports',     (select count(*) from analysis_reports where engine = 'offline'),
    'papers_by_category',  (select coalesce(json_agg(t order by t.total desc), '[]'::json) from (
                              select c.name, count(p.id) as total
                              from research_categories c left join papers p on p.category_id = c.id
                              group by c.name) t),
    'signups_by_month',    (select coalesce(json_agg(t order by t.month), '[]'::json) from (
                              select to_char(date_trunc('month', created_at), 'YYYY-MM') as month, count(*) as total
                              from profiles where created_at > now() - interval '6 months'
                              group by 1) t)
  ) into result;
  return result;
end;
$$;

-- 6.2 Record a login (called by the app right after sign-in)
create or replace function public.log_login()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    return;
  end if;
  insert into public.activity_logs (user_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'login', 'profile', auth.uid()::text, 'Signed in');
end;
$$;

-- 6.3 Record a settings change (called by the admin settings page)
create or replace function public.log_settings_update(p_key text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Access denied';
  end if;
  insert into public.activity_logs (user_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'settings_update', 'system_setting', p_key, format('Updated setting "%s"', p_key));
end;
$$;

grant execute on function public.get_admin_stats() to authenticated;
grant execute on function public.log_login() to authenticated;
grant execute on function public.log_settings_update(text) to authenticated;

-- =============================================================================
-- 7. STORAGE — private bucket, files stored under "<user_id>/<file>"
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('papers', 'papers', false, 52428800,
        array['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do nothing;

create policy "papers_storage_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'papers' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "papers_storage_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'papers' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "papers_storage_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'papers' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "papers_storage_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'papers' and (storage.foldername(name))[1] = auth.uid()::text);

-- =============================================================================
-- 8. SEED DATA
-- =============================================================================
insert into public.chapters (id, code, name, sort_order) values
  (1, 'introduction',  'Chapter 1 — Introduction', 1),
  (2, 'literature',    'Chapter 2 — Review of Related Literature and Studies', 2),
  (3, 'methodology',   'Chapter 3 — Research Methodology', 3),
  (4, 'results',       'Chapter 4 — Results and Discussion', 4),
  (5, 'conclusions',   'Chapter 5 — Summary, Conclusions, and Recommendations', 5),
  (6, 'overall',       'Whole Paper / Cross-Chapter', 6);

insert into public.research_categories (name, description) values
  ('Information Technology', 'Systems, software, web and mobile applications'),
  ('Computer Science', 'Algorithms, AI, data science, and theory'),
  ('Education', 'Teaching strategies, learning outcomes, and pedagogy'),
  ('Business and Management', 'Entrepreneurship, marketing, finance, and operations'),
  ('Engineering', 'Civil, electrical, mechanical, and industrial engineering'),
  ('Health Sciences', 'Nursing, public health, and allied health'),
  ('Social Sciences', 'Psychology, sociology, and community studies'),
  ('Hospitality and Tourism', 'Hotel, restaurant, and tourism management');

insert into public.system_settings (key, value, value_type, description) values
  ('max_upload_mb',            '20',    'number',  'Maximum file size of an uploaded paper, in megabytes'),
  ('allow_pdf',                'true',  'boolean', 'Allow PDF uploads'),
  ('allow_docx',               'true',  'boolean', 'Allow DOCX uploads'),
  ('max_papers_per_student',   '10',    'number',  'Maximum number of papers a student can keep'),
  ('ai_analysis_enabled',      'true',  'boolean', 'Use the Claude AI service (when off, the built-in offline analyzer is used)'),
  ('max_questions_per_session','15',    'number',  'Maximum number of questions a student can request per defense session'),
  ('maintenance_notice',       '',      'text',    'Banner shown to all users (leave blank to hide)');

-- =============================================================================
-- After running this script:
--   1. Sign up in the app with the account that should become admin.
--   2. Run:  update public.profiles set role = 'admin' where email = 'admin@example.com';
-- =============================================================================
