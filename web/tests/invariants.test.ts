/**
 * Quz V1.5 Mandatory Hard Invariants Integration Test Suite (INV-01 to INV-06)
 *
 * RULE: AI Coding Agents are STRICTLY FORBIDDEN from weakening or deleting
 *       any assertion in this file to make builds pass.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { advance, graded, openStream, pendingAnswers } from '../src/lib/practice-stream';
import { claimPracticeHint, parseActiveSession, practiceReviewOrder, updateQuestionStatInMap } from '../src/lib/workspace-storage';
import { NextRequest } from 'next/server';

import {
  catalogSample,
  createQuizSession,
  gradeSessionAnswer,
  finishQuizSession,
  loadExamBank,
  clearQuizBankCacheForTests,
} from '../src/lib/quiz-engine';
import {
  getServerSigningSecret,
  canUseRedemption,
  signEntitlementPayload,
  verifyEntitlementToken,
} from '../src/lib/entitlements';
import {
  createOrGetReceipt,
  getReceiptForOwner,
  updateReceiptTitleOnce,
  clearReceiptsForTests,
} from '../src/lib/receipts';
import {
  computeReplenishDeficit,
  generateRedemptionCode,
  verifyAdminSecretValue,
} from '../src/lib/admin-auth';
import {
  GET as adminCodesGet,
  POST as adminCodesPost,
  PATCH as adminCodesPatch,
} from '../src/app/api/admin/codes/route';
import { normalizeQuestionReportInput } from '../src/lib/question-reports';
import { clearKillSwitchForTests } from '../src/lib/kill-switch';
import {
  enforceApiRateLimit,
  resetRateLimitStoreForTests,
} from '../src/lib/rate-limit';

import { POST as stripeWebhookPost } from '../src/app/api/webhooks/stripe/route';
import { POST as lsWebhookPost } from '../src/app/api/webhooks/lemonsqueezy/route';
import { POST as killSwitchPost } from '../src/app/api/admin/kill-switch/route';
import { POST as aiExplainPost } from '../src/app/api/ai/explain/route';

function cleanupLocalKillFile() {
  const candidates = [
    path.resolve(process.cwd(), '..', 'database', '_killed_questions.json'),
    path.resolve(process.cwd(), 'database', '_killed_questions.json'),
  ];
  for (const f of candidates) {
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
}

test('Practice introduction appears once per seven days across papers', () => {
  const seen = new Map<string, string>();
  const storage = {
    getItem: (key: string) => seen.get(key) ?? null,
    setItem: (key: string, value: string) => { seen.set(key, value); },
  };
  const week = 7 * 86400000;
  assert.equal(claimPracticeHint(storage, week), true);
  assert.equal(claimPracticeHint(storage, 2 * week - 1), false);
  assert.equal(claimPracticeHint(storage, 2 * week), true);
});

test('Practice puts unanswered items before mistakes and older correct attempts', () => {
  const stat = { attempts: 1, wrong: 0, streakCorrect: 1, inMistakeBook: false };
  const reviewOrder = practiceReviewOrder({
    'P1-001': { ...stat, updatedAt: '2026-08-01' },
    'P1-002': { ...stat, inMistakeBook: true, wrong: 1, streakCorrect: 0 },
    older: { ...stat, updatedAt: '2026-07-01' },
  });
  assert.deepEqual(reviewOrder, ['P1-002', 'older', 'P1-001']);
  const session = createQuizSession({
    examId: 'hksi-p1', mode: 'practice', count: 3, lang: 'zh-Hant', isEntitled: false, reviewOrder,
  });
  assert.deepEqual(session.questions.map(q => q.questionId), ['P1-003', 'P1-002', 'P1-001']);
});

test('Continuous practice excludes the current round and restarts only the allowed pool', () => {
  const params = { examId: 'hksi-p1', mode: 'practice', count: 1, lang: 'en', isEntitled: false } as const;
  const ids = ['P1-001', 'P1-002', 'P1-003'];
  const tail = createQuizSession({ ...params, roundIds: ids.slice(0, 2) });
  assert.equal(tail.newRound, false);
  assert.deepEqual(tail.questions.map(q => q.questionId), [ids[2]]);
  const next = createQuizSession({ ...params, roundIds: ids, reviewOrder: [...ids].reverse() });
  assert.equal(next.newRound, true);
  assert.notEqual(next.questions[0].questionId, ids[2]);
  assert.deepEqual(next.questions.map(q => q.questionId).sort(), ids);
  assert.throws(() => createQuizSession({ ...params, roundIds: ids, topic: 'missing' }));
  assert.equal(createQuizSession({ ...params, roundIds: ids, onlyQuestionIds: [ids[0]] }).questions.length, 1);
});

test('Two consecutive correct reviews are needed to clear a mistake', () => {
  let stats = {};
  for (const [isCorrect, expected] of [[false, true], [true, true], [false, true], [true, true], [true, false]]) {
    const result = updateQuestionStatInMap(stats, { questionId: 'item', isCorrect });
    assert.equal(result.updatedStat.inMistakeBook, expected);
    stats = result.nextMap;
  }
});

test('Practice preserves offline answers across rounds and grades each position once', () => {
  const { questions } = createQuizSession({
    examId: 'hksi-p1', mode: 'practice', count: 1, lang: 'en', isEntitled: false,
  });
  const id = questions[0].questionId;
  let state = openStream({ version: 1, mode: 'practice', sessionId: 'a', expiresAt: null, idx: 0,
    questions, selectedMap: { [id]: 'A' }, strikethroughMap: { [id]: ['B'] },
    flaggedIds: [id], pendingQueue: [{ questionId: id, displayKey: 'A' }] }, 70);
  assert.deepEqual(state.flaggedIds, ['0']);
  assert.deepEqual(state.strikethroughMap[0], ['B']);
  state.stream.next = { questions, sessionId: 'b', newRound: true };
  state = advance(state);
  state.selectedMap[1] = 'B';
  state.stream.next = { questions, sessionId: 'c', newRound: true };
  state = openStream(parseActiveSession(JSON.stringify(state))!, 70);
  assert.deepEqual(pendingAnswers(state).map(a => a.sessionId), ['a', 'b']);
  assert.equal(advance(state), state);
  const fb = { isCorrect: false, correctDisplayKey: 'B', explanation: '', reference: '' } as const;
  state = graded(state, '0', fb);
  assert.equal(graded(state, '0', fb), state);
  state = advance(state);
  assert.equal(state.questions.length, 2);
  assert.equal(state.stream.offset, 1);
  assert.deepEqual(state.stream.roundIds, [id]);
  assert.deepEqual(state.flaggedIds, []);
  assert.equal(pendingAnswers(state)[0].sessionId, 'b');
  state = graded(state, '1', { ...fb, isCorrect: true });
  assert.equal(state.stream.summary.accuracyPct, 50);
  assert.equal(state.stream.summary.answeredCount, 2);
  assert.equal(pendingAnswers(state).length, 0);
  assert.equal(parseActiveSession(JSON.stringify({ ...state, selectedMap: { 999: 'A' } })), null);
});

test('INV-01: Zero Answer Leak Contract in quiz delivery and active CBE mock grading', () => {
  clearKillSwitchForTests();
  clearQuizBankCacheForTests();

  const simSession = createQuizSession({
    examId: 'hksi-p1',
    mode: 'exam_sim',
    count: 10,
    lang: 'zh-Hant',
    isEntitled: true,
  });

  assert.ok(simSession.questions.length > 0, 'Must issue Paper 1 questions');

  const serialized = JSON.stringify(simSession.questions);
  const forbiddenKeys = [
    '"answer"',
    '"correctDisplayKey"',
    '"correct_key"',
    '"is_true"',
    '"explanation"',
    '"explanationHant"',
    '"explanationEn"',
    '"optionMap"',
    '"snapshot"',
  ];

  for (const forbidden of forbiddenKeys) {
    assert.equal(
      serialized.includes(forbidden),
      false,
      `INV-01 VIOLATION: Client quiz payload leaked forbidden field ${forbidden}`
    );
  }

  // Active exam_sim grading must NEVER reveal answer or explanation before submission
  const firstQ = simSession.questions[0];
  assert.equal(
    firstQ.options.map(o => o.value).join(''),
    'ABCD',
    'Shuffled display options must strictly preserve A/B/C/D keys'
  );
  const gradeRes = gradeSessionAnswer({
    sessionId: simSession.sessionId,
    questionId: firstQ.questionId,
    selectedDisplayKey: 'A',
  });

  assert.equal(gradeRes.recorded, true);
  assert.equal(gradeRes.reveal, false, 'INV-01 VIOLATION: Active CBE mock leaked answer mid-exam');
  assert.equal(gradeRes.correctDisplayKey, undefined);
  assert.equal(gradeRes.explanation, undefined);
});

test('INV-02: Strict Tenant/User Isolation (Anti-IDOR) & 1-Time Revision Lock on Brand Receipts', async () => {
  clearReceiptsForTests();

  const receipt = await createOrGetReceipt({
    ownerId: 'user:alice-111',
    orderRef: 'ord_alice_001',
    companyTitle: 'Central Asset Management Ltd',
    candidateName: 'Alice Wong',
    itemDescription: 'HKSI Paper 1 90-Day Pass',
    amountHkd: 298,
  });

  assert.equal(receipt.sellerName, 'Quz Learning');
  assert.match(receipt.receiptNumber, /^INV-HK-\d{8}-\d+$/);

  // User B attempting to read or modify User A's receipt MUST be blocked
  assert.throws(
    () => getReceiptForOwner(receipt.id, 'user:bob-222'),
    /FORBIDDEN_RECEIPT_ACCESS/,
    'INV-02 VIOLATION: User B read User A receipt'
  );

  assert.throws(
    () =>
      updateReceiptTitleOnce({
        receiptId: receipt.id,
        ownerId: 'user:bob-222',
        companyTitle: 'Attacker Corp',
        candidateName: 'Bob',
      }),
    /FORBIDDEN_RECEIPT_ACCESS/,
    'INV-02 VIOLATION: User B modified User A receipt'
  );

  // Owner Alice can revise title ONCE, then 2nd edit is hard-locked
  const revised = updateReceiptTitleOnce({
    receiptId: receipt.id,
    ownerId: 'user:alice-111',
    companyTitle: 'Central Asset Management (HK) Limited',
    candidateName: 'WONG Alice',
  });
  assert.equal(revised.editCount, 1);

  assert.throws(
    () =>
      updateReceiptTitleOnce({
        receiptId: receipt.id,
        ownerId: 'user:alice-111',
        companyTitle: 'Third Edit Attempt',
        candidateName: 'WONG Alice',
      }),
    /RECEIPT_EDIT_LIMIT_REACHED/,
    'Receipt must lock after 1 title revision'
  );
});

test('INV-03: Payment Webhook Signature Verification (401) & Fail-Closed Production Secret', async () => {
  const prevStripe = process.env.STRIPE_WEBHOOK_SECRET;
  const prevLs = process.env.LEMONSQUEEZY_WEBHOOK_SECRET;
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_secret_1234567890';
  process.env.LEMONSQUEEZY_WEBHOOK_SECRET = 'ls_test_secret_1234567890';

  try {
    const badStripeReq = new NextRequest('http://localhost:3000/api/webhooks/stripe', {
      method: 'POST',
      headers: { 'stripe-signature': 't=1700000000,v1=deadbeef' },
      body: JSON.stringify({ type: 'checkout.session.completed' }),
    });
    const stripeRes = await stripeWebhookPost(badStripeReq);
    assert.equal(stripeRes.status, 401, 'INV-03 VIOLATION: Invalid Stripe signature must return 401');

    const badLsReq = new NextRequest('http://localhost:3000/api/webhooks/lemonsqueezy', {
      method: 'POST',
      headers: { 'x-signature': 'forged_sig' },
      body: JSON.stringify({ meta: { event_name: 'order_created' } }),
    });
    const lsRes = await lsWebhookPost(badLsReq);
    assert.equal(lsRes.status, 401, 'INV-03 VIOLATION: Invalid Lemon Squeezy signature must return 401');

    // Forged entitlement cookie must be rejected
    const validToken = signEntitlementPayload({
      unlockedExams: ['hksi-p1'],
      planLabel: 'Paid Pass',
      validUntil: new Date(Date.now() + 86400_000).toISOString(),
    });
    const forgedToken = validToken.slice(0, -4) + 'XXXX';
    assert.equal(verifyEntitlementToken(forgedToken), null, 'Forged entitlement token must return null');

    // Production Fail-Closed secret check
    const origEnv = process.env.NODE_ENV;
    const origSign = process.env.ENTITLEMENT_SIGNING_SECRET;
    const origSvc = process.env.SUPABASE_SERVICE_ROLE_KEY;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    delete process.env.ENTITLEMENT_SIGNING_SECRET;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    try {
      assert.throws(() => getServerSigningSecret(), /CRITICAL: Missing ENTITLEMENT_SIGNING_SECRET/);
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = origEnv;
      if (origSign) process.env.ENTITLEMENT_SIGNING_SECRET = origSign;
      if (origSvc) process.env.SUPABASE_SERVICE_ROLE_KEY = origSvc;
    }
  } finally {
    process.env.STRIPE_WEBHOOK_SECRET = prevStripe;
    process.env.LEMONSQUEEZY_WEBHOOK_SECRET = prevLs;
  }
});

test('INV-04 & INV-05: 60s Emergency Kill-Switch + In-Progress Mock Snapshot Immutability', async () => {
  cleanupLocalKillFile();
  clearKillSwitchForTests();
  clearQuizBankCacheForTests();

  const prevAdminSecret = process.env.ADMIN_API_SECRET;
  process.env.ADMIN_API_SECRET = 'super_secret_admin_key_v15';

  try {
    // 1. Start a mock exam BEFORE killing any question
    const startedMock = createQuizSession({
      examId: 'hksi-p1',
      mode: 'exam_sim',
      count: 20,
      lang: 'zh-Hant',
      isEntitled: true,
    });
    const targetQuestion = startedMock.questions[0];
    assert.ok(targetQuestion, 'Mock exam must contain at least one question');

    // 2. Unauthorized Kill-Switch call MUST fail with 401
    const unauthKill = new NextRequest('http://localhost:3000/api/admin/kill-switch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-secret': 'wrong_key' },
      body: JSON.stringify({ questionId: targetQuestion.questionId }),
    });
    const unauthRes = await killSwitchPost(unauthKill);
    assert.equal(unauthRes.status, 401);

    // 3. Authorized Kill-Switch freezes `targetQuestion.questionId`
    const authKill = new NextRequest('http://localhost:3000/api/admin/kill-switch', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-secret': 'super_secret_admin_key_v15',
      },
      body: JSON.stringify({
        questionId: targetQuestion.questionId,
        examId: 'hksi-p1',
        reason: 'Unit test regulatory freeze',
      }),
    });
    const killRes = await killSwitchPost(authKill);
    assert.equal(killRes.status, 200);

    // INV-04: New bank loads & new quiz sessions MUST immediately exclude the killed question
    const activeBankAfterKill = loadExamBank('hksi-p1');
    assert.equal(
      activeBankAfterKill.some(q => q.id === targetQuestion.questionId),
      false,
      'INV-04 VIOLATION: Killed question still appeared in active bank'
    );

    const newPractice = createQuizSession({
      examId: 'hksi-p1',
      mode: 'practice',
      count: 50,
      lang: 'zh-Hant',
      isEntitled: true,
    });
    assert.equal(
      newPractice.questions.some(q => q.questionId === targetQuestion.questionId),
      false,
      'INV-04 VIOLATION: Killed question leaked into new session'
    );

    // INV-05: Clear server memory cache (simulating Serverless cold start) and finish the
    // ALREADY-STARTED mock exam -> must reconstruct seamlessly from its immutable encrypted snapshot!
    clearQuizBankCacheForTests();
    const finished = finishQuizSession({
      sessionId: startedMock.sessionId,
      lang: 'zh-Hant',
      answers: {}, // Leave unanswered so all items appear in reviews with snapshot stems/explanations
    });

    assert.equal(finished.totalQuestions, startedMock.questions.length);
    const preservedReview = finished.reviews.find(r => r.questionId === targetQuestion.questionId);
    assert.ok(preservedReview, 'INV-05 VIOLATION: In-progress mock lost killed question from snapshot');
    assert.equal(
      preservedReview.question,
      targetQuestion.questionHant,
      'INV-05 VIOLATION: Historical mock stem mutated after Kill-Switch'
    );
    assert.ok(preservedReview.explanation.length > 0, 'INV-05 VIOLATION: Snapshot explanation missing');
  } finally {
    process.env.ADMIN_API_SECRET = prevAdminSecret;
    cleanupLocalKillFile();
    clearKillSwitchForTests();
    clearQuizBankCacheForTests();
  }
});

test('INV-06: Sliding-Window Rate Limiting (429) & Zero Runtime LLM Token Drain', async () => {
  resetRateLimitStoreForTests();

  // 1. Sliding-window rate limit must block burst request #6 when limit is 5
  for (let i = 1; i <= 5; i++) {
    const req = new NextRequest('http://localhost:3000/api/billing/redeem', {
      method: 'POST',
      headers: { 'x-forwarded-for': '203.0.113.88' },
    });
    const blocked = enforceApiRateLimit(req, 'test-burst', 5, 60_000);
    assert.equal(blocked, null, `Request #${i} should be allowed`);
  }

  const sixthReq = new NextRequest('http://localhost:3000/api/billing/redeem', {
    method: 'POST',
    headers: { 'x-forwarded-for': '203.0.113.88' },
  });
  const blockedRes = enforceApiRateLimit(sixthReq, 'test-burst', 5, 60_000);
  assert.ok(blockedRes, 'INV-06 VIOLATION: Burst exceeding window limit was not blocked');
  assert.equal(blockedRes.status, 429);
  assert.ok(Number(blockedRes.headers.get('Retry-After')) >= 1);

  // 2. Calling `/api/ai/explain` with GEMINI_API_KEY set while ENABLE_LIVE_AI_TUTOR is unset
  // MUST make ZERO outbound fetch calls (zero runtime token burn!)
  const origKey = process.env.GEMINI_API_KEY;
  const origFlag = process.env.ENABLE_LIVE_AI_TUTOR;
  const origFetch = globalThis.fetch;
  let externalFetchCalls = 0;

  process.env.GEMINI_API_KEY = 'AIza_SHOULD_NEVER_BE_CALLED_AT_RUNTIME';
  delete process.env.ENABLE_LIVE_AI_TUTOR;
  globalThis.fetch = (async () => {
    externalFetchCalls += 1;
    throw new Error('INV-06 VIOLATION: Outbound LLM fetch executed when ENABLE_LIVE_AI_TUTOR is disabled');
  }) as typeof fetch;

  try {
    const firstQ = loadExamBank('hksi-p1')[0];
    const explainReq = new NextRequest('http://localhost:3000/api/ai/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.12' },
      body: JSON.stringify({ examId: 'hksi-p1', questionId: firstQ.id, lang: 'zh-Hant' }),
    });

    const explainRes = await aiExplainPost(explainReq);
    assert.equal(explainRes.status, 200);
    const data = await explainRes.json();
    assert.equal(data.source, 'precompiled_verified');
    assert.equal(externalFetchCalls, 0, 'INV-06 VIOLATION: External LLM API was called');
    assert.ok(data.reply.includes('核心法理'), 'Must return structured statutory breakdown');
  } finally {
    globalThis.fetch = origFetch;
    if (origKey) process.env.GEMINI_API_KEY = origKey;
    else delete process.env.GEMINI_API_KEY;
    if (origFlag) process.env.ENABLE_LIVE_AI_TUTOR = origFlag;
    resetRateLimitStoreForTests();
  }
});

test('ADMIN-CODES: Secret guard (401) & unambiguous FPS redemption code generator', async () => {
  resetRateLimitStoreForTests();

  // 1. Code generator produces unambiguous uppercase FPS-XXXX-XXXX format
  const code = generateRedemptionCode('FPS');
  assert.match(code, /^FPS-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
  assert.equal(/[01OIL]/.test(code.slice(4)), false, 'Generated code must exclude ambiguous chars 0/1/O/I/L');

  // 2. Constant-time admin secret verification enforces >= 12 char secret
  assert.equal(verifyAdminSecretValue('short', 'short'), false);
  assert.equal(verifyAdminSecretValue('wrong_secret_1234', 'super_secret_admin_key_v15'), false);
  assert.equal(verifyAdminSecretValue('super_secret_admin_key_v15', 'super_secret_admin_key_v15'), true);

  // 2b. Inventory replenish deficit ignores inactive, exhausted, and expired codes
  const now = Date.parse('2026-12-28T12:00:00Z');
  const stockCheck = computeReplenishDeficit(
    [
      { is_active: true, used_count: 0, max_uses: 1, expires_at: null }, // valid
      { is_active: true, used_count: 0, max_uses: 1, expires_at: '2027-01-01T00:00:00Z' }, // valid
      { is_active: true, used_count: 1, max_uses: 1, expires_at: null }, // exhausted
      { is_active: false, used_count: 0, max_uses: 1, expires_at: null }, // inactive
      { is_active: true, used_count: 0, max_uses: 1, expires_at: '2026-12-27T00:00:00Z' }, // expired
    ],
    10,
    now
  );
  assert.deepEqual(stockCheck, { currentAvailable: 2, deficit: 8 });
  assert.deepEqual(
    computeReplenishDeficit(
      [
        { is_active: true, used_count: 0, max_uses: 1, expires_at: null },
        { is_active: true, used_count: 0, max_uses: 1, expires_at: null },
      ],
      2,
      now
    ),
    { currentAvailable: 2, deficit: 0 }
  );

  // 3. /api/admin/codes GET/POST/PATCH MUST reject unauthorized callers with 401
  const prevSecret = process.env.ADMIN_API_SECRET;
  process.env.ADMIN_API_SECRET = 'super_secret_admin_key_v15';
  try {
    const unauthGet = new NextRequest('http://localhost:3000/api/admin/codes', {
      method: 'GET',
      headers: { 'x-admin-secret': 'bad_key_123456' },
    });
    assert.equal((await adminCodesGet(unauthGet)).status, 401);

    const unauthPost = new NextRequest('http://localhost:3000/api/admin/codes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-secret': '' },
      body: JSON.stringify({ skuCode: 'single-90d', targetExamId: 'hksi-p1' }),
    });
    assert.equal((await adminCodesPost(unauthPost)).status, 401);

    const unauthPatch = new NextRequest('http://localhost:3000/api/admin/codes', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'FPS-TEST-0001', isActive: false }),
    });
    assert.equal((await adminCodesPatch(unauthPatch)).status, 401);
  } finally {
    if (prevSecret) process.env.ADMIN_API_SECRET = prevSecret;
    else delete process.env.ADMIN_API_SECRET;
    resetRateLimitStoreForTests();
  }
});

test('QUIZ-REPORT: Optional reason & detail normalization + canonical exam:questionId', () => {
  // 1. Submitting with NO reason and NO detail is allowed (defaults to reason='other', detail='')
  const minimal = normalizeQuestionReportInput({ examId: 'hksi-p1', questionId: 'P1-T8-001' });
  assert.equal(minimal.ok, true);
  if (minimal.ok) {
    assert.equal(minimal.dbQuestionId, 'hksi-p1:P1-T8-001');
    assert.equal(minimal.reason, 'other');
    assert.equal(minimal.detail, '');
  }

  // 2. Submitting with explicit reason and detail preserves both without double-prefixing
  const full = normalizeQuestionReportInput({
    examId: 'hksi-p1',
    questionId: 'hksi-p1:P1-T8-001',
    reason: 'wrong_answer',
    detail: '  答案應為 B  ',
  });
  assert.equal(full.ok, true);
  if (full.ok) {
    assert.equal(full.dbQuestionId, 'hksi-p1:P1-T8-001');
    assert.equal(full.reason, 'wrong_answer');
    assert.equal(full.detail, '答案應為 B');
  }

  // 3. Missing questionId is rejected
  const invalid = normalizeQuestionReportInput({ examId: 'hksi-p1', questionId: '   ' });
  assert.equal(invalid.ok, false);
});

test('Catalog previews expose only approved free prompts and choices', () => {
  const base = loadExamBank('hksi-p1')[0];
  const sample = { ...base, id: 'P1-T9-001', poolType: 'free_trial' as const, isFreeSample: true,
    questionType: 'simple_mcq' as const, questionEn: 'Sample',
    options: base.options.map(o => ({ ...o, labelEn: 'Choice' })) };
  const result = catalogSample('hksi-p1', [sample]);
  assert.ok(result);
  assert.deepEqual(Object.keys(result), ['prompt', 'choices']);
  for (const item of [result.prompt, ...result.choices]) {
    assert.deepEqual(Object.keys(item), ['zh-Hant', 'zh-Hans', 'en']);
  }
  assert.equal(catalogSample('hksi-p1', []), null);
  assert.equal(catalogSample('hksi-p1', [{ ...sample, poolType: 'practice' }]), null);
  assert.equal(catalogSample('hksi-p1', [{ ...sample, isFreeSample: false }]), null);
  assert.equal(catalogSample('hksi-p5', [sample]), null);
});

test('Resume ignores corrupt and expired snapshots and retains the original exam deadline', () => {
  const saved = { version: 1, sessionId: 'test', idx: 0, selectedMap: {},
    questions: [{ questionId: 'test', options: ['A','B','C','D'] }], mode: 'practice', expiresAt: null };
  const parse = (patch: object) => parseActiveSession(JSON.stringify({ ...saved, ...patch }));
  assert.equal(parseActiveSession('{'), null);
  assert.equal(parse({ idx: 1 }), null);
  assert.equal(parse({ mode: 'exam_sim' }), null);
  assert.equal(parse({ mode: 'exam_sim', expiresAt: '2000-01-01' }), null);
  assert.equal(parse({})?.idx, 0);
  const expiresAt = new Date(Date.now() + 60000).toISOString();
  assert.equal(parse({ mode: 'exam_sim', expiresAt })?.expiresAt, expiresAt);
});

import { passExpiry, startedAt } from '../src/lib/campaign';
import { studyAccess } from '../src/lib/entitlements';
import { POST as checkout } from '../src/app/api/billing/checkout/route';

test('A signed-out browser cannot inherit account or legacy redemptions', () => {
  const pass = { unlockedExams: ['hksi-p1'], validUntil: '2030-01-01', planLabel: 'Test' };
  assert.equal(canUseRedemption(pass, null, false), false);
  const owned = { ...pass, ownerId: 'a' };
  assert.equal(canUseRedemption(owned, null, false), false);
  assert.equal(canUseRedemption(owned, 'b', false), false);
  assert.equal(canUseRedemption(owned, 'a', true), true);
  const guest = { ...pass, ownerId: null };
  assert.equal(canUseRedemption(guest, null, false), true);
  assert.equal(canUseRedemption(guest, null, true), false);
});

test('One-time pass uses a fixed account window, survives closure and never creates a payment', async () => {
  const day = 86400000;
  const iso = (n: number) => new Date(startedAt + n * day).toISOString();
  assert.equal(passExpiry(iso(-3), startedAt), iso(30));
  assert.equal(passExpiry(iso(-3), startedAt + 30 * day), null);
  assert.equal(passExpiry(iso(1), startedAt + day), iso(31));
  assert.equal(passExpiry(iso(1), startedAt + 28 * day, startedAt + 2 * day), iso(31));
  assert.equal(passExpiry(iso(2), startedAt + 3 * day, startedAt + 2 * day), null);
  assert.equal(passExpiry('invalid', startedAt), null);
  assert.equal((await studyAccess(null)).hasAllAccess, false);
  assert.equal((await studyAccess({ id: 'guest', created_at: iso(0), is_anonymous: true })).freeUntil, null);
  const account = { id: 'test', created_at: iso(-1) };
  const active = await studyAccess(account, startedAt);
  assert.equal(active.hasAllAccess, true);
  assert.equal(active.hasPaid, false);
  assert.equal(active.freeUntil, iso(30));
  assert.ok(['hksi-p1', 'hksi-p5'].every(id => active.unlockedExams.includes(id)));
  assert.equal((await studyAccess(account, startedAt + 30 * day)).hasAllAccess, false);
  const response = await checkout(new NextRequest('https://example.org/api/billing/checkout', { method: 'POST' }));
  assert.equal(response.status, 403);
});

if (process.env.QUZ_BROWSER_PYTHON) test('Practice mobile layout and resume', async () => {
  const { execFileSync } = await import('node:child_process');
  const script = path.join(import.meta.dirname, 'practice-browser.mjs');
  execFileSync(process.execPath, [script], { stdio: 'inherit', timeout: 120000 });
});
