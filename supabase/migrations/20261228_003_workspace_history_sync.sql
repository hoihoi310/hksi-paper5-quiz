-- Quz Workspace Cloud Sync: Quiz History & Smart Mistake Book
-- Safe additive migration with strict per-user RLS (`(select auth.uid()) = user_id`).

create table if not exists public.user_quiz_history (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_id text not null,
  mode text not null check (mode in ('practice', 'exam_sim')),
  sub_mode text not null check (sub_mode in ('topic_practice', 'mistake_review', 'exam_sim')),
  label text not null,
  total_questions integer not null check (total_questions > 0),
  answered_count integer not null check (answered_count >= 0),
  correct_count integer not null check (correct_count >= 0),
  wrong_count integer not null check (wrong_count >= 0),
  skipped_count integer not null check (skipped_count >= 0),
  accuracy_pct integer not null check (accuracy_pct between 0 and 100),
  pass_score_pct integer not null check (pass_score_pct between 0 and 100),
  passed boolean not null,
  bundle_version text,
  payload jsonb not null default '{}'::jsonb,
  completed_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.user_mistake_book (
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_id text not null,
  question_id text not null,
  attempts integer not null default 0 check (attempts >= 0),
  wrong integer not null default 0 check (wrong >= 0),
  streak_correct integer not null default 0 check (streak_correct >= 0),
  in_mistake_book boolean not null default false,
  topic text,
  question_preview text,
  updated_at timestamptz not null default now(),
  primary key (user_id, exam_id, question_id)
);

alter table public.user_quiz_history enable row level security;
alter table public.user_mistake_book enable row level security;

drop policy if exists "Users manage own quiz history" on public.user_quiz_history;
create policy "Users manage own quiz history"
  on public.user_quiz_history
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own mistake book" on public.user_mistake_book;
create policy "Users manage own mistake book"
  on public.user_mistake_book
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create index if not exists idx_user_quiz_history_user_exam_completed
  on public.user_quiz_history (user_id, exam_id, completed_at desc);

create index if not exists idx_user_mistake_book_active
  on public.user_mistake_book (user_id, exam_id)
  where in_mistake_book = true;
