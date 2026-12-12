# Database Design: ThesisPrep AI

PostgreSQL (Supabase). The full, runnable definition is [`supabase/schema.sql`](../supabase/schema.sql).

- **16 tables**, all in Third Normal Form (3NF)
- **1 many-to-many junction table:** `report_chapter_scores` (analysis_reports â†” chapters)
- **5 views**, **12 triggers**, **8 helper/RPC functions** (plus the trigger functions)
- **Row Level Security enabled on every table** (57 policies), plus 4 policies on the `papers` storage bucket
- Constraints used: PRIMARY KEY, FOREIGN KEY (with CASCADE / RESTRICT / SET NULL), NOT NULL, UNIQUE, CHECK

---

## 1. Entity Relationship Diagram (Crow's Foot)

The Mermaid diagram below renders on GitHub. For a drawn diagram, paste the DBML in section 1.2 into https://dbdiagram.io and export it as PNG (save it as `docs/erd.png` for your report).

### 1.1 Mermaid

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "has"
    PROFILES ||--o{ PAPERS : "uploads"
    RESEARCH_CATEGORIES ||--o{ PAPERS : "classifies"
    PAPERS ||--o| PAPER_CONTENTS : "has extracted text"
    PAPERS ||--o{ ANALYSIS_REPORTS : "is analyzed in"
    ANALYSIS_REPORTS ||--o{ REPORT_CHAPTER_SCORES : "scores"
    CHAPTERS ||--o{ REPORT_CHAPTER_SCORES : "is scored in"
    ANALYSIS_REPORTS ||--o{ ANALYSIS_FINDINGS : "contains"
    CHAPTERS ||--o{ ANALYSIS_FINDINGS : "located in"
    ANALYSIS_REPORTS ||--o{ RECOMMENDATIONS : "suggests"
    ANALYSIS_FINDINGS |o--o{ RECOMMENDATIONS : "addressed by"
    CHAPTERS ||--o{ RECOMMENDATIONS : "targets"
    PAPERS ||--o{ DEFENSE_SESSIONS : "is defended in"
    DEFENSE_SESSIONS ||--o{ DEFENSE_QUESTIONS : "asks"
    DEFENSE_QUESTIONS |o--o{ DEFENSE_QUESTIONS : "follow-up of"
    CHAPTERS |o--o{ DEFENSE_QUESTIONS : "about"
    DEFENSE_QUESTIONS ||--o| DEFENSE_ANSWERS : "answered by"
    PROFILES ||--o{ NOTIFICATIONS : "receives"
    PROFILES |o--o{ ACTIVITY_LOGS : "performs"
    PROFILES |o--o{ ANNOUNCEMENTS : "writes"
    PROFILES |o--o{ SYSTEM_SETTINGS : "last updated"

    PROFILES {
        uuid id PK,FK
        text full_name
        text email UK
        text student_number UK
        text program
        text role
        boolean is_active
    }
    RESEARCH_CATEGORIES {
        uuid id PK
        text name UK
        text description
        boolean is_active
    }
    PAPERS {
        uuid id PK
        uuid user_id FK
        uuid category_id FK
        text title
        text research_type
        text academic_year
        text file_path UK
        text file_type
        bigint file_size
        text status
    }
    PAPER_CONTENTS {
        uuid paper_id PK,FK
        text content
        int word_count
    }
    CHAPTERS {
        smallint id PK
        text code UK
        text name
        smallint sort_order UK
    }
    ANALYSIS_REPORTS {
        uuid id PK
        uuid paper_id FK
        text status
        text engine
        smallint overall_score
        text summary
    }
    REPORT_CHAPTER_SCORES {
        uuid report_id PK,FK
        smallint chapter_id PK,FK
        smallint score
        boolean detected
        text remarks
    }
    ANALYSIS_FINDINGS {
        uuid id PK
        uuid report_id FK
        smallint chapter_id FK
        text finding_type
        text severity
        text title
        text description
    }
    RECOMMENDATIONS {
        uuid id PK
        uuid report_id FK
        uuid finding_id FK
        smallint chapter_id FK
        text title
        text suggestion
        text priority
        text status
    }
    DEFENSE_SESSIONS {
        uuid id PK
        uuid paper_id FK
        text difficulty
        smallint question_count
        text status
        text engine
    }
    DEFENSE_QUESTIONS {
        uuid id PK
        uuid session_id FK
        uuid parent_question_id FK
        smallint chapter_id FK
        smallint sequence_no
        text question_text
    }
    DEFENSE_ANSWERS {
        uuid id PK
        uuid question_id FK,UK
        text answer_text
        smallint relevance_score
        smallint accuracy_score
        smallint clarity_score
        smallint completeness_score
        text feedback
    }
    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        text type
        text title
        boolean is_read
    }
    ACTIVITY_LOGS {
        bigint id PK
        uuid user_id FK
        text action
        text entity_type
    }
    ANNOUNCEMENTS {
        uuid id PK
        uuid created_by FK
        text title
        boolean is_published
    }
    SYSTEM_SETTINGS {
        text key PK
        text value
        text value_type
        uuid updated_by FK
    }
```

### 1.2 DBML (for dbdiagram.io)

```dbml
Table profiles {
  id uuid [pk, note: 'FK -> auth.users.id']
  full_name text [not null]
  email text [not null, unique]
  student_number text [unique]
  program text
  institution text
  role text [not null, default: 'student', note: 'admin | student']
  is_active boolean [not null, default: true]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}
Table research_categories {
  id uuid [pk]
  name text [not null, unique]
  description text
  is_active boolean [not null]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}
Table papers {
  id uuid [pk]
  user_id uuid [not null, ref: > profiles.id]
  category_id uuid [not null, ref: > research_categories.id]
  title text [not null]
  research_type text [not null]
  description text
  academic_year text [not null]
  file_path text [not null, unique]
  file_name text [not null]
  file_type text [not null]
  file_size bigint [not null]
  status text [not null]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}
Table paper_contents {
  paper_id uuid [pk, ref: - papers.id]
  content text [not null]
  word_count int [not null]
  extracted_at timestamptz [not null]
}
Table chapters {
  id smallint [pk]
  code text [not null, unique]
  name text [not null]
  sort_order smallint [not null, unique]
}
Table analysis_reports {
  id uuid [pk]
  paper_id uuid [not null, ref: > papers.id]
  status text [not null]
  engine text [not null]
  overall_score smallint
  summary text
  error_message text
  created_at timestamptz [not null]
  completed_at timestamptz
}
Table report_chapter_scores {
  report_id uuid [ref: > analysis_reports.id]
  chapter_id smallint [ref: > chapters.id]
  score smallint [not null]
  detected boolean [not null]
  remarks text
  indexes { (report_id, chapter_id) [pk] }
}
Table analysis_findings {
  id uuid [pk]
  report_id uuid [not null, ref: > analysis_reports.id]
  chapter_id smallint [not null, ref: > chapters.id]
  finding_type text [not null]
  severity text [not null]
  title text [not null]
  description text [not null]
  evidence text
  created_at timestamptz [not null]
}
Table recommendations {
  id uuid [pk]
  report_id uuid [not null, ref: > analysis_reports.id]
  finding_id uuid [ref: > analysis_findings.id]
  chapter_id smallint [not null, ref: > chapters.id]
  title text [not null]
  suggestion text [not null]
  rationale text [not null]
  priority text [not null]
  status text [not null]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
  completed_at timestamptz
}
Table defense_sessions {
  id uuid [pk]
  paper_id uuid [not null, ref: > papers.id]
  difficulty text [not null]
  question_count smallint [not null]
  status text [not null]
  engine text [not null]
  started_at timestamptz [not null]
  completed_at timestamptz
}
Table defense_questions {
  id uuid [pk]
  session_id uuid [not null, ref: > defense_sessions.id]
  chapter_id smallint [ref: > chapters.id]
  parent_question_id uuid [ref: > defense_questions.id]
  sequence_no smallint [not null]
  question_text text [not null]
  focus_area text
  created_at timestamptz [not null]
  indexes { (session_id, sequence_no) [unique] }
}
Table defense_answers {
  id uuid [pk]
  question_id uuid [not null, unique, ref: - defense_questions.id]
  answer_text text [not null]
  relevance_score smallint [not null]
  accuracy_score smallint [not null]
  clarity_score smallint [not null]
  completeness_score smallint [not null]
  explanation text [not null]
  missing_points text
  feedback text [not null]
  suggested_improvement text
  sample_answer text
  answered_at timestamptz [not null]
}
Table notifications {
  id uuid [pk]
  user_id uuid [not null, ref: > profiles.id]
  type text [not null]
  title text [not null]
  message text [not null]
  link text
  is_read boolean [not null]
  created_at timestamptz [not null]
}
Table activity_logs {
  id bigint [pk, increment]
  user_id uuid [ref: > profiles.id]
  action text [not null]
  entity_type text
  entity_id text
  details text
  created_at timestamptz [not null]
}
Table announcements {
  id uuid [pk]
  title text [not null]
  body text [not null]
  is_published boolean [not null]
  created_by uuid [ref: > profiles.id]
  created_at timestamptz [not null]
  published_at timestamptz
}
Table system_settings {
  key text [pk]
  value text [not null]
  value_type text [not null]
  description text [not null]
  updated_by uuid [ref: > profiles.id]
  updated_at timestamptz [not null]
}
```

### 1.3 Relationship summary

| Relationship | Cardinality | Notes |
|---|---|---|
| auth.users â†’ profiles | 1 : 1 | Created automatically by trigger `on_auth_user_created` |
| profiles â†’ papers | 1 : M | A student owns many papers |
| research_categories â†’ papers | 1 : M | `ON DELETE RESTRICT` (a category in use cannot be deleted) |
| papers â†’ paper_contents | 1 : 0..1 | Extracted text cached separately, owner-only |
| papers â†’ analysis_reports | 1 : M | Each (re-)analysis is a new report; the latest is the current one |
| **analysis_reports â†” chapters** | **M : N** | **Junction `report_chapter_scores`** with composite PK and its own attributes (score, detected, remarks) |
| analysis_reports â†’ analysis_findings | 1 : M | |
| analysis_reports â†’ recommendations | 1 : M | A recommendation may link to the finding it fixes (0..1) |
| papers â†’ defense_sessions | 1 : M | |
| defense_sessions â†’ defense_questions | 1 : M | `UNIQUE (session_id, sequence_no)` |
| defense_questions â†’ defense_questions | 1 : M (self) | Follow-up questions point to their parent |
| defense_questions â†’ defense_answers | 1 : 0..1 | `UNIQUE (question_id)` |
| profiles â†’ notifications / activity_logs / announcements | 1 : M | |

---

## 2. Data Dictionary

Legend: **PK** primary key Â· **FK** foreign key Â· **UQ** unique Â· **NN** not null Â· **CK** check constraint.
All `id uuid` columns default to `gen_random_uuid()`; all timestamps are `timestamptz` defaulting to `now()`.

### profiles: one row per user account
| Column | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK, FK â†’ auth.users(id) ON DELETE CASCADE | Same id as the Supabase Auth user |
| full_name | text | NN, CK length 2â€“120 | Display name |
| email | text | NN, UQ | Copied from auth on sign-up |
| student_number | text | UQ | Optional school ID number |
| program | text | | Course / program, e.g. BS Information Technology |
| institution | text | | School name |
| role | text | NN, CK in ('admin','student'), default 'student' | Used for RBAC |
| is_active | boolean | NN, default true | Deactivated accounts are signed out by `proxy.ts` |
| created_at / updated_at | timestamptz | NN | `updated_at` maintained by trigger |

### research_categories: admin-managed list of research areas
| Column | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK | |
| name | text | NN, UQ, CK length 2â€“80 | e.g. Information Technology |
| description | text | | |
| is_active | boolean | NN, default true | Inactive categories are hidden from the upload form |
| created_at / updated_at | timestamptz | NN | |

### papers: uploaded research papers (metadata only)
| Column | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK | |
| user_id | uuid | NN, FK â†’ profiles ON DELETE CASCADE | Owner |
| category_id | uuid | NN, FK â†’ research_categories ON DELETE RESTRICT | |
| title | text | NN, CK length 5â€“300 | |
| research_type | text | NN, CK in (thesis, capstone, feasibility_study, case_study, other) | |
| description | text | | Short abstract |
| academic_year | text | NN, CK format `YYYY-YYYY` | e.g. 2026-2027 |
| file_path | text | NN, UQ | Storage path `<user_id>/<uuid>-<name>` in private bucket `papers` |
| file_name | text | NN | Original file name |
| file_type | text | NN, CK in ('pdf','docx') | |
| file_size | bigint | NN, CK > 0 | Bytes |
| status | text | NN, CK in (uploaded, processing, analyzed, failed) | Maintained by triggers |
| created_at / updated_at | timestamptz | NN | |

### paper_contents: extracted text (owner-only, never visible to admins)
| Column | Type | Constraints | Description |
|---|---|---|---|
| paper_id | uuid | PK, FK â†’ papers ON DELETE CASCADE | 1 : 1 with papers |
| content | text | NN | Plain text extracted from the PDF/DOCX |
| word_count | integer | NN, CK â‰¥ 0 | |
| extracted_at | timestamptz | NN | |

### chapters: lookup of the standard thesis chapters
| Column | Type | Constraints | Description |
|---|---|---|---|
| id | smallint | PK | 1â€“6 |
| code | text | NN, UQ | introduction, literature, methodology, results, conclusions, overall |
| name | text | NN | Display name |
| sort_order | smallint | NN, UQ | |

### analysis_reports: one AI analysis run of a paper
| Column | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK | |
| paper_id | uuid | NN, FK â†’ papers ON DELETE CASCADE | |
| status | text | NN, CK in (processing, completed, failed) | |
| engine | text | NN, CK in ('ai','offline') | Which analyzer produced it |
| overall_score | smallint | CK 0â€“100 | |
| summary | text | | Overall assessment |
| error_message | text | | Set when status = failed |
| created_at / completed_at | timestamptz | created NN | |

### report_chapter_scores: **junction table** (analysis_reports M:N chapters)
| Column | Type | Constraints | Description |
|---|---|---|---|
| report_id | uuid | PK (part), FK â†’ analysis_reports ON DELETE CASCADE | |
| chapter_id | smallint | PK (part), FK â†’ chapters ON DELETE RESTRICT | |
| score | smallint | NN, CK 0â€“100 | Chapter quality score |
| detected | boolean | NN | Whether the chapter was found in the paper |
| remarks | text | | Short comment |

### analysis_findings: strengths and issues found in a report
| Column | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK | |
| report_id | uuid | NN, FK â†’ analysis_reports ON DELETE CASCADE | |
| chapter_id | smallint | NN, FK â†’ chapters | |
| finding_type | text | NN, CK in (strength, weakness, research_gap, unclear, inconsistency, missing) | |
| severity | text | NN, CK in (low, medium, high) | |
| title | text | NN | |
| description | text | NN | |
| evidence | text | | Short quote or location in the paper |
| created_at | timestamptz | NN | |

### recommendations: actionable improvements with progress tracking
| Column | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK | |
| report_id | uuid | NN, FK â†’ analysis_reports ON DELETE CASCADE | |
| finding_id | uuid | FK â†’ analysis_findings ON DELETE SET NULL | The issue it addresses (optional) |
| chapter_id | smallint | NN, FK â†’ chapters | |
| title | text | NN | |
| suggestion | text | NN | What to do |
| rationale | text | NN | Why it matters |
| priority | text | NN, CK in (high, medium, low) | |
| status | text | NN, CK in (pending, in_progress, completed), default pending | Updated by the student |
| created_at / updated_at / completed_at | timestamptz | | `completed_at` set by trigger |

### defense_sessions: one virtual panel practice
| Column | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK | |
| paper_id | uuid | NN, FK â†’ papers ON DELETE CASCADE | Owner is derived through the paper (no duplicated user_id â†’ 3NF) |
| difficulty | text | NN, CK in (easy, moderate, difficult) | |
| question_count | smallint | NN, CK 1â€“20 | |
| status | text | NN, CK in (in_progress, completed) | |
| engine | text | NN, CK in ('ai','offline') | |
| started_at / completed_at | timestamptz | started NN | |

### defense_questions
| Column | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK | |
| session_id | uuid | NN, FK â†’ defense_sessions ON DELETE CASCADE | |
| chapter_id | smallint | FK â†’ chapters | Chapter the question is about |
| parent_question_id | uuid | FK â†’ defense_questions ON DELETE CASCADE | Set for follow-up questions |
| sequence_no | smallint | NN, CK > 0, UQ with session_id | Order in the session |
| question_text | text | NN | |
| focus_area | text | | e.g. "Sampling" |
| created_at | timestamptz | NN | |

### defense_answers: the student's answer and its evaluation
| Column | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK | |
| question_id | uuid | NN, UQ, FK â†’ defense_questions ON DELETE CASCADE | One answer per question |
| answer_text | text | NN, CK length â‰¥ 1 | |
| relevance_score, accuracy_score, clarity_score, completeness_score | smallint | NN, CK 0â€“25 each | Total (0â€“100) is computed in view `v_answer_scores`, not stored (avoids a derived column) |
| explanation | text | NN | Why this score |
| missing_points | text | | |
| feedback | text | NN | |
| suggested_improvement | text | | |
| sample_answer | text | | |
| answered_at | timestamptz | NN | |

### notifications
| Column | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK | |
| user_id | uuid | NN, FK â†’ profiles ON DELETE CASCADE | Recipient |
| type | text | NN, CK in (analysis, report, defense, announcement, system) | |
| title / message | text | NN | |
| link | text | | In-app link |
| is_read | boolean | NN, default false | |
| created_at | timestamptz | NN | |

### activity_logs: audit trail (no research content is stored here)
| Column | Type | Constraints | Description |
|---|---|---|---|
| id | bigint | PK (identity) | |
| user_id | uuid | FK â†’ profiles ON DELETE SET NULL | Actor; null = system or deleted account |
| action | text | NN, CK in (register, login, paper_upload, paper_replace, paper_delete, analysis_completed, analysis_failed, defense_completed, role_change, account_status_change, settings_update) | |
| entity_type / entity_id | text | | What was affected |
| details | text | | Non-sensitive detail |
| created_at | timestamptz | NN | |

### announcements
| Column | Type | Constraints | Description |
|---|---|---|---|
| id | uuid | PK | |
| title | text | NN, CK length 3â€“150 | |
| body | text | NN | |
| is_published | boolean | NN, default false | Publishing notifies students (trigger) |
| created_by | uuid | FK â†’ profiles ON DELETE SET NULL | |
| created_at / published_at | timestamptz | | |

### system_settings: key/value configuration
| Column | Type | Constraints | Description |
|---|---|---|---|
| key | text | PK | e.g. `max_upload_mb`, `allow_pdf`, `ai_analysis_enabled` |
| value | text | NN | |
| value_type | text | NN, CK in (number, boolean, text) | How the app parses `value` |
| description | text | NN | Shown on the settings page |
| updated_by | uuid | FK â†’ profiles ON DELETE SET NULL | |
| updated_at | timestamptz | NN | |

---

## 3. Normalization (UNF â†’ 1NF â†’ 2NF â†’ 3NF)

### UNF: what a single "defense record" spreadsheet would look like
One row per student per paper, with repeating groups:

| student_email | student_name | program | paper_title | category | file | chapter_scores | findings | recommendations (+status) | session_difficulty | questions | answers | scores |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| maria@â€¦ | Maria Santos | BSIT | QR Attendanceâ€¦ | Information Technology | qr.docx | "Ch1: 71, Ch2: 64, â€¦" | "No framework; few citations; â€¦" | "Add framework (pending); Cite studies (done)" | moderate | "Q1â€¦; Q2â€¦" | "A1â€¦; A2â€¦" | "87; 74" |

Problems: multi-valued cells (chapter scores, findings, questions, answers), repeated student and category data for every paper, and updating a category name or a student's program means editing many rows.

### 1NF: atomic values, no repeating groups
Every multi-valued cell becomes its own row with a key:
- `Paper(paper_id, student_email, student_name, program, title, category_name, category_description, file_path, â€¦)`
- `ChapterScore(paper_id, report_no, chapter_code, chapter_name, score)`
- `Finding(finding_id, paper_id, report_no, chapter_code, type, severity, title, description)`
- `Recommendation(rec_id, paper_id, report_no, chapter_code, title, status, priority)`
- `Question(paper_id, session_no, sequence_no, difficulty, question_text, answer_text, relevance, accuracy, clarity, completeness, feedback)`

### 2NF: remove partial dependencies (on part of a composite key)
- In `ChapterScore(paper_id, report_no, chapter_code, â€¦)`, `chapter_name` depends only on `chapter_code` â†’ move it to **chapters(id, code, name)**. Scores depend on the whole key â†’ **report_chapter_scores(report_id, chapter_id, score, â€¦)**, which becomes the **M:N junction** between reports and chapters.
- In `Question(paper_id, session_no, sequence_no, â€¦)`, `difficulty` depends only on `(paper_id, session_no)` â†’ move it to **defense_sessions(id, paper_id, difficulty, question_count, â€¦)**. Questions get their own surrogate key â†’ **defense_questions(id, session_id, sequence_no, â€¦)** with `UNIQUE(session_id, sequence_no)`.
- Report-level attributes (overall score, summary, engine) depend only on `(paper_id, report_no)` â†’ **analysis_reports(id, paper_id, â€¦)**.

### 3NF: remove transitive dependencies (non-key â†’ non-key)
- `Paper.student_name` and `program` depend on `student_email`, not on the paper â†’ **profiles(id, full_name, email, program, â€¦)**; papers keep only `user_id`.
- `Paper.category_description` depends on `category_name` â†’ **research_categories(id, name, description)**; papers keep only `category_id`.
- Evaluation scores depend on the answer, not the question text â†’ **defense_answers(id, question_id, â€¦)** (1 : 0..1, so unanswered questions have no empty score columns).
- Derived values are **not stored**: an answer's total score is computed in `v_answer_scores`, a session's average in `v_session_summary`. `defense_sessions` has no `user_id` because the owner is already determined by `paper_id â†’ papers.user_id`.
- The large extracted text is split into **paper_contents** (1 : 1) so that admins can query `papers` metadata without the content ever being readable (separate RLS).

Result: every non-key attribute depends on **the key, the whole key, and nothing but the key**.

---

## 4. Views

| View | Purpose |
|---|---|
| `v_student_dashboard` | One row of totals for the signed-in student (papers, analyses, sessions, pending recommendations from latest reports, unread notifications). Powers the dashboard KPI cards |
| `v_paper_overview` | Paper + category name + latest completed report (score, date) via `LATERAL` join |
| `v_answer_scores` | Each answer with its computed total (sum of 4 criteria) |
| `v_session_summary` | Per session: answered count, average score, % per criterion |
| `v_storage_usage` | Per student: number of files and total bytes (admin storage monitor) |

All views use `security_invoker = true`, so the caller's RLS policies apply.

## 5. Triggers & functions

| Trigger | Table | What it does |
|---|---|---|
| `on_auth_user_created` | auth.users | Creates the `profiles` row and logs the registration |
| `profiles_updated_at`, `categories_updated_at`, `papers_updated_at`, `recommendations_updated_at` | various | Maintain `updated_at` |
| `profiles_guard` | profiles | Non-admins cannot change their own role, status or email; logs role/status changes |
| `papers_activity` | papers | Logs upload / replace / delete |
| `analysis_created` | analysis_reports | Sets paper status to `processing` |
| `analysis_status_change` | analysis_reports | Sets paper to `analyzed`/`failed`, notifies the student, logs it |
| `recommendations_completed_at` | recommendations | Stamps/clears `completed_at` |
| `defense_completed` | defense_sessions | Notifies the student and logs it |
| `announcement_published` | announcements | Sets `published_at` and notifies all active students |

Functions: `is_admin()`, `owns_paper()`, `owns_report()`, `owns_session()`, `owns_question()` (SECURITY DEFINER helpers used by RLS), `get_admin_stats()` (aggregates only; raises an error for non-admins), `log_login()`, `log_settings_update()`.

## 6. Row Level Security

| Table | Student | Admin |
|---|---|---|
| profiles | read/update own (cannot change role/status, enforced by trigger) | read/update all, delete |
| papers | full CRUD on own | **read metadata** of all (for monitoring) |
| paper_contents, analysis_reports, report_chapter_scores, analysis_findings, recommendations, defense_sessions, defense_questions, defense_answers | full CRUD on own (via ownership helpers) | **no access** (privacy of research content) |
| notifications | read/update/delete own | can insert |
| research_categories, chapters, system_settings | read | full manage (chapters read-only) |
| announcements | read published | full manage |
| activity_logs | no access | read, delete |
| storage `papers` bucket | read/write/delete only inside folder `<own user id>/` | no access to files |
