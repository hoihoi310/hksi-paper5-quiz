-- ============================================================================
-- Quz V1.5 Commercial Hardening Migration (Solo-Founder + AI-Dev Edition)
-- Focus: Paper 1 Flagship Launch, 3-Pool Isolation, Complex MCQ, Session Lock,
--        60s Kill-Switch, Brand-Name PDF Reimbursement Receipts & HK PDPO/TDO
-- ============================================================================

-- 1. Extend `questions` for 3-Pool Isolation, Complex MCQ, Hash Lock & Kill-Switch
alter table public.questions
  add column if not exists pool_type text not null default 'practice'
    check (pool_type in ('free_trial', 'practice', 'mock_1', 'mock_2', 'mock_3', 'mock_4', 'reserve')),
  add column if not exists question_type text not null default 'simple_mcq'
    check (question_type in ('simple_mcq', 'complex_mcq')),
  add column if not exists statements_json jsonb, -- [{"id":"I","zh_hant":"...","zh_hans":"...","en":"..."}] (NO is_true here!)
  add column if not exists variant_group_id text,
  add column if not exists bundle_version text not null default 'p1-v1.5.0',
  add column if not exists content_hash text,
  add column if not exists is_killed boolean not null default false,
  add column if not exists killed_reason text,
  add column if not exists killed_at timestamptz;

-- Keep `is_free_sample` synchronized when `pool_type = 'free_trial'`
update public.questions
set pool_type = 'free_trial'
where is_free_sample = true and pool_type = 'practice';

-- 2. Extend `question_secrets` for Complex MCQ statement truth values & precompiled breakdowns
alter table public.question_secrets
  add column if not exists statement_truths_json jsonb, -- [{"id":"I","is_true":true,"rationale_zh_hant":"...","rationale_en":"..."}]
  add column if not exists exam_trap_zh_hant text,
  add column if not exists exam_trap_en text;

-- Defense-in-depth privilege lockdown on `question_secrets` & `redemption_codes` (INV-01)
revoke all on table public.question_secrets from public, anon, authenticated;
revoke all on table public.redemption_codes from public, anon, authenticated;

-- 3. Extend `quiz_sessions` for Immutable Mock Snapshots & Authoritative Timer Recovery (INV-05)
alter table public.quiz_sessions
  add column if not exists mock_pool text
    check (mock_pool is null or mock_pool in ('mock_1', 'mock_2', 'mock_3', 'mock_4')),
  add column if not exists bundle_version text not null default 'p1-v1.5.0',
  add column if not exists expires_at timestamptz,
  add column if not exists questions_snapshot_json jsonb; -- Immutable stem/options snapshot at mock start

-- 4. Enforce Webhook & Redemption Idempotency at DB Constraint Level (INV-03)
create unique index if not exists uq_user_entitlements_source_order
  on public.user_entitlements (source_order_id)
  where source_order_id is not null;

-- Turn off live AI tutor promise on products catalog to match V1.5 D09 (TDO accuracy)
update public.products
set includes_ai_tutor = false
where includes_ai_tutor = true;

-- 5. Self-Serve Company Reimbursement PDF Receipts (`INV-HK-YYYYMMDD-XXXX`)
create sequence if not exists public.receipt_seq start with 1001 increment by 1;

create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  receipt_number text not null unique default (
    'INV-HK-' || to_char(now() at time zone 'Asia/Hong_Kong', 'YYYYMMDD') || '-' || nextval('public.receipt_seq')::text
  ),
  seller_name text not null default 'Quz Learning',
  company_title text not null default '',
  candidate_name text not null default '',
  item_description text not null,
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'HKD',
  edit_count smallint not null default 0 check (edit_count between 0 and 1),
  verification_code text not null default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  issued_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Safe Semi-Automated Refund Requests (Eligibility checked automatically; payout approved by founder)
create table if not exists public.refund_requests (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  answered_questions_count integer not null default 0,
  started_mocks_count integer not null default 0,
  within_7_days boolean not null default false,
  auto_eligible boolean not null default false,
  reason text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

-- 7. HK PDPO Consent Audit Trail (Terms + PICS + Un-prechecked Direct Marketing Opt-in)
create table if not exists public.user_consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  terms_version text not null default 'v1.5',
  pics_version text not null default 'v1.5',
  marketing_opt_in boolean not null default false,
  ip_hash text,
  consented_at timestamptz not null default now()
);

-- 8. Immutable Admin Audit Log (Kill-Switch, Manual Extensions, Refund Approvals)
create table if not exists public.admin_audit_logs (
  id bigint generated always as identity primary key,
  action text not null,
  target_id text not null,
  reason text not null default '',
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);

revoke all on table public.admin_audit_logs from public, anon, authenticated;

-- ============================================================================
-- Row Level Security (RLS) — Wrapping `(select auth.uid())` for 100x speed
-- ============================================================================
alter table public.receipts enable row level security;
alter table public.refund_requests enable row level security;
alter table public.user_consents enable row level security;
alter table public.admin_audit_logs enable row level security;

-- Tighten public free-trial question policy to immediately exclude killed questions (INV-04)
drop policy if exists "Public read free sample questions" on public.questions;
create policy "Public read free sample questions"
  on public.questions for select
  using (
    (is_free_sample = true or pool_type = 'free_trial')
    and status = 'published'
    and is_killed = false
  );

-- Receipts: strictly owner-only read, insert, and 1-time title update (INV-02)
drop policy if exists "Users read own receipts" on public.receipts;
create policy "Users read own receipts"
  on public.receipts for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users create own receipts" on public.receipts;
create policy "Users create own receipts"
  on public.receipts for insert to authenticated
  with check ((select auth.uid()) = user_id and edit_count = 0);

drop policy if exists "Users update own receipt once" on public.receipts;
create policy "Users update own receipt once"
  on public.receipts for update to authenticated
  using ((select auth.uid()) = user_id and edit_count < 1)
  with check ((select auth.uid()) = user_id and edit_count <= 1);

-- Refund requests: owner-only read and submit
drop policy if exists "Users read own refund requests" on public.refund_requests;
create policy "Users read own refund requests"
  on public.refund_requests for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users submit own refund requests" on public.refund_requests;
create policy "Users submit own refund requests"
  on public.refund_requests for insert to authenticated
  with check ((select auth.uid()) = user_id and status = 'pending');

-- User consents: owner-only read and append
drop policy if exists "Users read own consents" on public.user_consents;
create policy "Users read own consents"
  on public.user_consents for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users record own consents" on public.user_consents;
create policy "Users record own consents"
  on public.user_consents for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- ============================================================================
-- Foreign Key & Partial Performance Indexes
-- ============================================================================
create index if not exists idx_questions_active_pool
  on public.questions (exam_id, pool_type, topic_id)
  where status = 'published' and is_killed = false;

create index if not exists idx_questions_killed
  on public.questions (exam_id, updated_at desc)
  where is_killed = true;

create index if not exists idx_questions_topic_fk
  on public.questions (topic_id);

create index if not exists idx_quiz_session_items_question_fk
  on public.quiz_session_items (question_id);

create index if not exists idx_uqs_question_fk
  on public.user_question_states (question_id);

create index if not exists idx_orders_sku_fk
  on public.orders (sku_code);

create index if not exists idx_orders_target_exam_fk
  on public.orders (target_exam_id)
  where target_exam_id is not null;

create index if not exists idx_receipts_user_id
  on public.receipts (user_id, issued_at desc);

create index if not exists idx_refund_requests_user_id
  on public.refund_requests (user_id, created_at desc);

create index if not exists idx_user_consents_user_id
  on public.user_consents (user_id, consented_at desc);
