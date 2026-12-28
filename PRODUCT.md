# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary:** Individual Hong Kong financial practitioners preparing for HKSI LE licensing examinations (SFC Types 1/4, 6, and 9 representatives and Responsible Officers). They self-fund fixed-term exam sprint passes, often claiming employer reimbursement, and study across desktop and mobile in Traditional Chinese, Simplified Chinese, or English.
- **Secondary:** Corporate compliance officers, HR teams, and team leads purchasing B2B redemption codes for staff exam preparation.

## Product Purpose

**Quz Learning** (product line: **Quz HKSI Pro**) is an independent HKSI LE exam-practice and 1:1 computer-based exam (CBE) simulation platform covering 8 core papers (Papers 1, 2, 5, 6, 7, 8, 11, and 12). Success means helping candidates pass on their exam date with transparent, source-backed questions, realistic timed mock exams, and topic-level weakness diagnostics.

The `web/` multi-exam commercial platform is the single primary product. Root `hksi_paper5_quiz_supabase.html` is retained strictly as a legacy/offline reference for Paper 5.

## Positioning

- **Anti-scraping server-side grading:** `/api/quiz/start` dynamically shuffles questions and options without sending correct answers or explanations to the browser; `/api/quiz/answer` grades server-side, backed by dynamic user watermarking and sliding-window rate limiting.
- **Verifiable regulatory rigor (Paper 1 v3.6):** 440 Paper 1 questions built against bilingual official primary sources (SFC codes, Hong Kong ordinances, HKEX rules), independently blind-reviewed per language, and hash-locked in `reviews/blind_review_ledger.jsonl`.
- **Hong Kong-native purchase and compliance model:** Fixed-term non-auto-renewing passes via Stripe, Lemon Squeezy, HK FPS (0% fee), and B2B redeem codes, paired with 1-click company-name PDF reimbursement receipts, a 7-day cooling-off refund, and a 90-day fail-free extension on eligible SKUs.

## Operating Context

- **Licensing tracks:** Type 1/4 (Papers 1 + 7 + 8, RO adds Paper 2), Type 6 (Papers 1 + 5 + 11), and Type 9 (Papers 1 + 6 + 12).
- **Study modes:** Daily topic practice and isolated 1:1 CBE timed mock exams (strikethrough, flag for review, countdown timer, 70% internal pass benchmark, post-exam topic breakdown).
- **Language switching:** Instant client-side switching between Traditional Chinese (`zh-Hant`, default), Simplified Chinese (`zh-Hans` via `opencc-js`), and English (`en`).
- **Accounts & billing:** Optional Supabase Email OTP sign-in for cross-device sync, entitlement checks, self-serve PDF reimbursement receipt generation, and refund requests.
- **Operational tooling:** Admin routes for B2B/FPS redeem codes and kill-switch control; question production managed through `scripts/p1-production.mjs`, `scripts/draft-batch.mjs`, `scripts/source-review.mjs`, and `scripts/blind-pilot.mjs`.

## Capabilities and Constraints

- **Confirmed platform capabilities (`web/`):** Exam catalog with license-track filtering, server-graded quiz engine, 1:1 CBE mock workspace, isolated mock packs, chapter mastery diagnostics, trilingual display toggle, Email OTP auth modal, entitlements and redemption codes, PDF reimbursement receipts, refund request workflow, legal/privacy pages, SEO study guides, and admin routes.
- **Current SKUs (`web/src/lib/catalog.ts`):**
  - `single-30d`: Single exam, 30 days, HK\$188.
  - `single-90d`: Single exam, 90 days, HK\$298 (was HK\$368), includes 90-day fail-free extension.
  - `bundle-type6-90d`: 3-paper license bundle, 90 days, HK\$498 (was HK\$894), includes 90-day fail-free extension per paper.
  - `all-access-365d`: All 8 HKSI LE papers, 365 days, HK\$788 (was HK\$1,504), includes 90-day fail-free extension.
  - `includesAiTutor` is `false` across all current SKUs (intentional D09 cost and hallucination gate: `ENABLE_LIVE_AI_TUTOR` defaults to off in `web/src/app/api/ai/explain/route.ts`, which serves deterministic zero-token precompiled 3-part regulatory breakdowns with `source: 'precompiled_verified'`).
  - **Paper 1 v3.6 pool breakdown (verified in `database/hksi-p1/p1-v3.6-440.json`):** 440 total questions = 30 `free_trial` + 260 `practice` + 60 `mock_1` + 60 `mock_2` + 30 `reserve`. `web/src/lib/quiz-engine.ts` excludes `reserve` from candidate pools (kept as kill-switch replacements), leaving **410 active questions** (290 practice/trial + 2×60 mocks). `web/src/lib/catalog.ts` badge updated to avoid double-counting mocks.
  - **Exam expansion roadmap (`docs/hksi_le_v1_5_execution_plan.md`):**
    - Wave 1 (live): Paper 1 (v3.6) and Paper 5 (1,000 legacy questions maintained as-is).
    - Wave 2 (after first revenue): Paper 7 + Paper 8 (to unlock the Type 1/4 bundle `1+7+8`).
    - Later / TBD (no committed dates): Papers 2, 6, 11, and 12; IIQE & CMFAS referenced in `all-access-365d` copy are future roadmap aspirations without committed launch dates.
- **Mandatory legal and compliance constraints (`web/src/app/legal/terms/page.tsx`, `privacy/page.tsx`):**
  - **Non-affiliation:** Independent platform with no official affiliation, partnership, authorization, or endorsement from HKSI Institute, SFC, HKMA, or HKEX.
  - **Not legal/compliance advice:** Content is strictly for exam practice and education, not formal legal, compliance, or investment advice.
  - **HK PDPO (Cap. 486):** Minimal data collection; no pre-checked direct marketing opt-in; no disclosure of individual employee answers to B2B code sponsors without explicit employee consent; fail-free extension score screenshots auto-deleted within 7 days after verification.
  - **HK TDO:** Fixed-term single-purchase passes that never auto-renew; transparent separation of free sample, practice, and mock question counts; 70% pass score framed as an internal practice metric (not an official guarantee); 7-day cooling-off refund if fewer than 20 questions answered and no CBE mock started; total liability capped at actual HKD paid.
- **Production & verification guardrails (`AGENTS.md`, `brain/principles.md`):**
  - Question generation, blind review, approval, import, and publishing are strictly gated by `generationPaused === false`.
  - Question revisions must preserve ID, `base` fingerprint, answer, and history; content edits invalidate prior receipts.
  - Engineering verification runs exclusively via `.\scripts\verify.ps1` using synthetic or isolated copies without overwriting progress, receipts, reports, or active kill-switch lists.
- **Open / gated items:**
  - **Paper 1 v3.6 pre-exam applicability gate (2027-02-15):** HKSI confirms Version 3.6 (published Dec 2026) takes effect for exams on or after **15 February 2027** (Version 3.5 remains valid through 14 February 2027). Because 49 days remain as of 2026-12-28, receipts intentionally keep `applicable: false` pending a final pre-cutoff check for interim regulatory amendments and HKSI updates (suggested ~2027-02-01).
  - Live LLM Tutor remains off under D09; revisit only if a future SKU explicitly funds and approves LLM guardrails.
  - Release dates for Papers 2, 6, 7, 8, 11, 12, and IIQE / CMFAS remain unscheduled (do not fabricate dates).

## Brand Commitments

- **Parent brand:** Quz Learning (canonical name across legal, header, and brand contexts).
- **Product line / subtitle:** Quz HKSI Pro (used for the HKSI LE exam-prep product line).
- **Languages:** Traditional Chinese (`zh-Hant`, default), Simplified Chinese (`zh-Hans`), and English (`en`).

## Evidence on Hand

- `database/hksi-p1/p1-v3.6-440.json` — 440 Paper 1 v3.6 questions, blind-reviewed and hash-locked via `reviews/blind_review_ledger.jsonl`, seeded to Supabase (`ybtiyqvswnzubjpwvbnz`).
- `database/*.json` — Paper 5 question bank (1,000 questions noted in `README.md` and `web/src/lib/catalog.ts`).
- `docs/p1-440.md`, `docs/p1-440.html`, `docs/p1-question-blueprint.json`, `docs/p1-syllabus-gap-analysis.md` — Paper 1 blueprint, interactive summary, and syllabus gap analysis.
- `web/src/app/legal/terms/page.tsx` and `web/src/app/legal/privacy/page.tsx` — V1.5 Terms of Service and PICS (updated 2026-12-26).
- **Absences (do not fabricate):** No verified local question banks yet for Papers 2, 6, 7, 8, 11, or 12; no verified customer testimonials, official pass-rate claims, press coverage, or regulatory endorsements.

## Product Principles

1. **Verifiable over convenient:** Every formal question, count, and regulatory claim traces to primary bilingual sources, versioned fingerprints, and explicit approval records—never fabricate pass rates, endorsements, or unverified syllabus claims.
2. **Transparent commercial honesty:** Single-purchase fixed terms, exact separation of free vs. paid vs. mock pools, clear cooling-off rules, and plain-language non-affiliation disclaimers build practitioner trust.
3. **Exam realism with study clarity:** Mirror real CBE constraints (timing, flagging, strikethrough, isolated mock pools) without hiding the diagnostic feedback candidates need to close chapter gaps.
4. **Privacy and IP protection by default:** Grade server-side, collect only minimal PDPO-compliant data, and keep individual practice records private even on B2B-sponsored accounts.

## Accessibility & Inclusion

- Trilingual interface and display conversion (`zh-Hant`, `zh-Hans`, `en`).
- Minimum interactive target sizing configured in `web/src/app/globals.css` (`24px` default, `44px` on `pointer: coarse` touch devices) and `@media print` styling for receipts and printable views.
- No formal WCAG certification level established yet.
