-- ============================================================================
-- Quz Commercial Multi-Exam Platform Schema Migration (100k+ Users Ready)
-- First Wave: HKSI LE Papers 1, 2, 5, 6, 7, 8, 11, 12
-- Security Model: Answers & explanations live in `question_secrets` (server-only)
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. User Profiles (extends existing profiles table safely)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '學習者',
  preferred_lang text not null default 'zh-Hant' check (preferred_lang in ('zh-Hant', 'zh-Hans', 'en')),
  target_exam_date date,
  referral_source text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists preferred_lang text not null default 'zh-Hant';
alter table public.profiles add column if not exists target_exam_date date;
alter table public.profiles add column if not exists referral_source text;
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

-- 2. Exams Catalog (Multi-Exam Ready)
create table if not exists public.exams (
  id text primary key,
  category text not null,                   -- 'HKSI' | 'IIQE' | 'MPF' | 'CMFAS' | 'CFA'
  code text not null,                       -- 'Paper 1', 'Paper 5', etc.
  exam_type text not null default 'regulatory' check (exam_type in ('regulatory', 'practical')),
  title_zh_hant text not null,
  title_zh_hans text not null,
  title_en text not null,
  description_zh_hant text not null default '',
  description_zh_hans text not null default '',
  description_en text not null default '',
  pass_score_pct integer not null default 70 check (pass_score_pct between 1 and 100),
  exam_question_count integer not null default 40 check (exam_question_count > 0),
  exam_duration_minutes integer not null default 60 check (exam_duration_minutes > 0),
  free_sample_limit integer not null default 60,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Seed First-Wave HKSI LE 8 Core Papers
insert into public.exams (
  id, category, code, exam_type,
  title_zh_hant, title_zh_hans, title_en,
  description_zh_hant, description_zh_hans, description_en,
  pass_score_pct, exam_question_count, exam_duration_minutes, sort_order
) values
  ('hksi-p1', 'HKSI', 'Paper 1', 'regulatory',
   '證券及期貨規例基礎', '证券及期货规例基础', 'Fundamentals of Securities and Futures Regulation',
   '所有 SFC 持牌代表與負責人員核心必考法規卷（Type 1/4/6/9 必考）',
   '所有 SFC 持牌代表与负责人员核心必考法规卷（Type 1/4/6/9 必考）',
   'Core regulatory paper required across SFC regulated activities (Types 1/4/6/9).',
   70, 60, 90, 10),
  ('hksi-p2', 'HKSI', 'Paper 2', 'regulatory',
   '證券規例', '证券规例', 'Regulation of Securities',
   'Type 1（證券交易）及 Type 4（就證券提供意見）負責人員（RO）必考法規卷',
   'Type 1（证券交易）及 Type 4（就证券提供意见）负责人员（RO）必考法规卷',
   'Regulatory paper for Responsible Officers in Type 1 and Type 4 regulated activities.',
   70, 40, 60, 20),
  ('hksi-p5', 'HKSI', 'Paper 5', 'regulatory',
   '機構融資規例', '机构融资规例', 'Regulation of Corporate Finance',
   'Type 6（就機構融資提供意見）負責人員（RO）必考法規卷，涵蓋 SFO、上市規則與收購守則',
   'Type 6（就机构融资提供意见）负责人员（RO）必考法规卷，涵盖 SFO、上市规则与收购守则',
   'Regulatory paper for Type 6 Corporate Finance covering SFO, Listing Rules and Takeovers Code.',
   70, 40, 60, 30),
  ('hksi-p6', 'HKSI', 'Paper 6', 'regulatory',
   '資產管理規例', '资产管理规例', 'Regulation of Asset Management',
   'Type 9（提供資產管理）負責人員（RO）必考法規卷，涵蓋 FMCC 及基金監管',
   'Type 9（提供资产管理）负责人员（RO）必考法规卷，涵盖 FMCC 及基金监管',
   'Regulatory paper for Type 9 Asset Management covering FMCC and collective investment schemes.',
   70, 40, 60, 40),
  ('hksi-p7', 'HKSI', 'Paper 7', 'practical',
   '金融市場', '金融市场', 'Financial Markets',
   '香港金融體系、貨幣市場、股債衍生工具與資本市場運作基礎實務卷',
   '香港金融体系、货币市场、股债衍生工具与资本市场运作基础实务卷',
   'Foundational practical paper covering financial systems, markets, and instruments.',
   70, 60, 90, 50),
  ('hksi-p8', 'HKSI', 'Paper 8', 'practical',
   '證券', '证券', 'Securities',
   'Type 1/4 實務卷（經典 1+7+8 組合），涵蓋股票定價、交易結算與公司行動',
   'Type 1/4 实务卷（经典 1+7+8 组合），涵盖股票定价、交易结算与公司行动',
   'Practical securities paper (part of the classic 1+7+8 Type 1/4 licensing path).',
   70, 40, 60, 60),
  ('hksi-p11', 'HKSI', 'Paper 11', 'practical',
   '機構融資', '机构融资', 'Corporate Finance',
   'Type 6 實務卷，涵蓋企業估值、IPO 承銷、併購重組與融資架構（90 分鐘高難度實務卷）',
   'Type 6 实务卷，涵盖企业估值、IPO 承销、并购重组与融资架构（90 分钟高难度实务卷）',
   'Practical corporate finance paper covering valuation, IPOs, M&A and capital raising.',
   70, 40, 90, 70),
  ('hksi-p12', 'HKSI', 'Paper 12', 'practical',
   '資產管理', '资产管理', 'Asset Management',
   'Type 9 實務卷，涵蓋投資組合理論、資產配置、績效歸因與風險管理',
   'Type 9 实务卷，涵盖投资组合理论、资产配置、绩效归因与风险管理',
   'Practical asset management paper covering portfolio management, allocation and risk.',
   70, 40, 60, 80)
on conflict (id) do update set
  title_zh_hant = excluded.title_zh_hant,
  title_zh_hans = excluded.title_zh_hans,
  title_en = excluded.title_en,
  exam_question_count = excluded.exam_question_count,
  exam_duration_minutes = excluded.exam_duration_minutes,
  sort_order = excluded.sort_order;

-- 3. Standardized Exam Syllabus Topics
create table if not exists public.exam_topics (
  id text primary key,                      -- e.g. 'hksi-p5:Topic 1'
  exam_id text not null references public.exams(id) on delete cascade,
  topic_code text not null,                 -- 'Topic 1'
  topic_order integer not null default 1,
  title_zh_hant text not null,
  title_zh_hans text not null,
  title_en text not null,
  syllabus_weight_pct numeric(5,2) not null default 25.00
);

-- 4. Questions (Public/Entitled Stems & Options ONLY — NO ANSWERS HERE)
create table if not exists public.questions (
  id text primary key,                      -- e.g. 'hksi-p5:T1-001'
  exam_id text not null references public.exams(id) on delete cascade,
  topic_id text not null references public.exam_topics(id) on delete cascade,
  subtopic text not null default 'General',
  difficulty smallint not null default 2 check (difficulty between 1 and 3),
  is_free_sample boolean not null default false,
  syllabus_version text not null default '2026-v1',
  status text not null default 'published' check (status in ('draft', 'review', 'published', 'archived')),
  stem_zh_hant text not null,
  stem_zh_hans text not null,
  stem_en text,
  options_json jsonb not null,              -- [{"key":"A","zh_hant":"...","zh_hans":"...","en":"..."}]
  updated_at timestamptz not null default now()
);

-- 5. Question Secrets (Answers & Explanations — STRICTLY SERVER-ONLY!)
create table if not exists public.question_secrets (
  question_id text primary key references public.questions(id) on delete cascade,
  correct_key text not null check (correct_key in ('A', 'B', 'C', 'D')),
  explanation_zh_hant text not null,
  explanation_zh_hans text not null,
  explanation_en text,
  reference text not null default '',
  updated_at timestamptz not null default now()
);

-- 6. Server-Controlled Quiz Sessions (Anti-Leak & Exam Simulation)
create table if not exists public.quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade, -- nullable for guest free trial
  guest_token text,
  exam_id text not null references public.exams(id),
  mode text not null check (mode in ('practice', 'exam_sim', 'wrong_redo', 'srs_review')),
  total_questions integer not null check (total_questions > 0),
  duration_minutes integer,                 -- set for exam_sim
  answered_count integer not null default 0,
  correct_count integer not null default 0,
  score_pct integer,
  passed boolean,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed', 'abandoned')),
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.quiz_session_items (
  id bigint generated by default as identity primary key,
  session_id uuid not null references public.quiz_sessions(id) on delete cascade,
  position integer not null,
  question_id text not null references public.questions(id),
  -- Maps displayed letters {"A":"C","B":"A","C":"D","D":"B"} -> canonical option keys
  option_map jsonb not null,
  selected_display_key text check (selected_display_key in ('A', 'B', 'C', 'D')),
  selected_canonical_key text check (selected_canonical_key in ('A', 'B', 'C', 'D')),
  is_correct boolean,
  is_flagged boolean not null default false,
  answered_at timestamptz,
  unique (session_id, position)
);

-- 7. Unified User Question Learning State (Done + Wrong + Marked + SM-2 SRS)
create table if not exists public.user_question_states (
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_id text not null references public.exams(id) on delete cascade,
  question_id text not null references public.questions(id) on delete cascade,
  attempts_count integer not null default 0,
  wrong_count integer not null default 0,
  streak_correct integer not null default 0,
  ease_factor numeric(4,2) not null default 2.50,
  interval_days integer not null default 0,
  is_currently_wrong boolean not null default false,
  is_marked boolean not null default false,
  next_review_at timestamptz,
  last_answered_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

-- 8. Commercial Catalog, Orders, Entitlements & Redemption Codes
create table if not exists public.products (
  sku_code text primary key,
  name_zh_hant text not null,
  name_zh_hans text not null,
  name_en text not null,
  scope_type text not null check (scope_type in ('exam', 'bundle', 'all')),
  scope_exams text[] not null default '{}', -- e.g. {'hksi-p1','hksi-p7','hksi-p8'}
  duration_days integer not null check (duration_days > 0),
  price_hkd_cents integer not null check (price_hkd_cents > 0),
  includes_ai_tutor boolean not null default false,
  pass_guarantee boolean not null default false,
  lemonsqueezy_variant_id text,
  stripe_price_id text,
  is_active boolean not null default true
);

insert into public.products (
  sku_code, name_zh_hant, name_zh_hans, name_en,
  scope_type, scope_exams, duration_days, price_hkd_cents, includes_ai_tutor, pass_guarantee
) values
  ('single-30d', '單科 30 天衝刺 Pass', '单科 30 天冲刺 Pass', 'Single Exam 30-Day Sprint Pass',
   'exam', '{}', 30, 18800, false, false),
  ('single-90d', '單科 90 天安心 Pass（含未過續期保障）', '单科 90 天安心 Pass（含未过续期保障）', 'Single Exam 90-Day Pass + Guarantee',
   'exam', '{}', 90, 29800, true, true),
  ('bundle-type14-90d', '證券 Type 1/4 套餐（Paper 1+7+8｜90天）', '证券 Type 1/4 套餐（Paper 1+7+8｜90天）', 'Type 1/4 Bundle (P1+P7+P8 | 90 Days)',
   'bundle', '{"hksi-p1","hksi-p7","hksi-p8"}', 90, 49800, true, true),
  ('bundle-type6-90d', '機構融資 Type 6 套餐（Paper 1+5+11｜90天）', '机构融资 Type 6 套餐（Paper 1+5+11｜90天）', 'Type 6 Corporate Finance Bundle (P1+P5+P11)',
   'bundle', '{"hksi-p1","hksi-p5","hksi-p11"}', 90, 49800, true, true),
  ('bundle-type9-90d', '資產管理 Type 9 套餐（Paper 1+6+12｜90天）', '资产管理 Type 9 套餐（Paper 1+6+12｜90天）', 'Type 9 Asset Management Bundle (P1+P6+P12)',
   'bundle', '{"hksi-p1","hksi-p6","hksi-p12"}', 90, 49800, true, true),
  ('all-access-365d', 'HKSI 全站 8 科年費 Pro', 'HKSI 全站 8 科年费 Pro', 'All-Access HKSI 8-Paper Annual Pro',
   'all', '{"hksi-p1","hksi-p2","hksi-p5","hksi-p6","hksi-p7","hksi-p8","hksi-p11","hksi-p12"}', 365, 78800, true, true)
on conflict (sku_code) do update set
  price_hkd_cents = excluded.price_hkd_cents,
  scope_exams = excluded.scope_exams,
  includes_ai_tutor = excluded.includes_ai_tutor,
  pass_guarantee = excluded.pass_guarantee;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  provider text not null check (provider in ('lemonsqueezy', 'stripe', 'fps_manual', 'b2b_invoice')),
  provider_order_id text unique not null,
  sku_code text not null references public.products(sku_code),
  target_exam_id text references public.exams(id), -- required when sku_code is single-*
  amount_cents integer not null,
  currency text not null default 'HKD',
  status text not null check (status in ('pending', 'paid', 'refunded', 'failed')),
  referral_code text,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create table if not exists public.user_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  scope_type text not null check (scope_type in ('exam', 'bundle', 'all')),
  scope_exams text[] not null default '{}',
  includes_ai_tutor boolean not null default false,
  pass_guarantee boolean not null default false,
  valid_from timestamptz not null default now(),
  valid_until timestamptz not null,
  source_order_id uuid references public.orders(id),
  created_at timestamptz not null default now()
);

-- Supports FPS/PayMe individual orders, KOL promos, and B2B corporate seat batches
create table if not exists public.redemption_codes (
  code text primary key,
  sku_code text not null references public.products(sku_code),
  target_exam_id text references public.exams(id),
  batch_label text not null default 'fps-manual', -- e.g. 'fps-2026-12', 'b2b-aia-team-a'
  max_uses integer not null default 1 check (max_uses > 0),
  used_count integer not null default 0 check (used_count >= 0),
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.referral_codes (
  code text primary key,
  owner_user_id uuid references auth.users(id) on delete set null,
  partner_type text not null default 'user' check (partner_type in ('user', 'kol', 'agency', 'corporate')),
  discount_pct integer not null default 10 check (discount_pct between 0 and 80),
  commission_pct integer not null default 0 check (commission_pct between 0 and 50),
  redemption_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- 9. Crowdsourced Question Quality Feedback
create table if not exists public.question_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  question_id text not null references public.questions(id) on delete cascade,
  reason text not null check (reason in ('outdated_law', 'wrong_answer', 'typo', 'ambiguous', 'other')),
  detail text not null,
  status text not null default 'open' check (status in ('open', 'verified', 'fixed', 'dismissed')),
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.exams enable row level security;
alter table public.exam_topics enable row level security;
alter table public.questions enable row level security;
alter table public.question_secrets enable row level security; -- ZERO client policies = server-only!
alter table public.quiz_sessions enable row level security;
alter table public.quiz_session_items enable row level security;
alter table public.user_question_states enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.user_entitlements enable row level security;
alter table public.redemption_codes enable row level security; -- server-only!
alter table public.referral_codes enable row level security;
alter table public.question_reports enable row level security;

-- Public read-only catalog metadata
drop policy if exists "Public read active exams" on public.exams;
create policy "Public read active exams"
  on public.exams for select using (is_active = true);

drop policy if exists "Public read exam topics" on public.exam_topics;
create policy "Public read exam topics"
  on public.exam_topics for select using (true);

drop policy if exists "Public read active products" on public.products;
create policy "Public read active products"
  on public.products for select using (is_active = true);

-- Questions: ONLY free samples are readable directly; paid questions are served via authenticated API
drop policy if exists "Public read free sample questions" on public.questions;
create policy "Public read free sample questions"
  on public.questions for select using (is_free_sample = true and status = 'published');

-- User-owned tables
drop policy if exists "Users read own entitlements" on public.user_entitlements;
create policy "Users read own entitlements"
  on public.user_entitlements for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users read own orders" on public.orders;
create policy "Users read own orders"
  on public.orders for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users manage own question states" on public.user_question_states;
create policy "Users manage own question states"
  on public.user_question_states for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users read own quiz sessions" on public.quiz_sessions;
create policy "Users read own quiz sessions"
  on public.quiz_sessions for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users create question reports" on public.question_reports;
create policy "Users create question reports"
  on public.question_reports for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- ============================================================================
-- High-Scale Performance Indexes (100,000+ Users)
-- ============================================================================
create index if not exists idx_exam_topics_exam_order
  on public.exam_topics (exam_id, topic_order);

create index if not exists idx_questions_exam_status_free
  on public.questions (exam_id, status, is_free_sample, topic_id);

create index if not exists idx_quiz_sessions_user_exam_time
  on public.quiz_sessions (user_id, exam_id, started_at desc);

create index if not exists idx_quiz_session_items_session_pos
  on public.quiz_session_items (session_id, position);

create index if not exists idx_uqs_user_exam_wrong
  on public.user_question_states (user_id, exam_id)
  where is_currently_wrong = true;

create index if not exists idx_uqs_user_exam_marked
  on public.user_question_states (user_id, exam_id)
  where is_marked = true;

create index if not exists idx_uqs_user_exam_srs
  on public.user_question_states (user_id, exam_id, next_review_at);

create index if not exists idx_entitlements_user_valid
  on public.user_entitlements (user_id, valid_until desc);

create index if not exists idx_orders_user_created
  on public.orders (user_id, created_at desc);
