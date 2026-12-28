/**
 * Multi-Exam Question Bank Seeder for Supabase
 *
 * Reads normalized JSON banks from `database/` (for hksi-p5) or `database/<examId>/`,
 * tags 60 balanced free-sample questions per exam, separates public stems/options
 * from `question_secrets` (answers + explanations), and upserts to Supabase using
 * the SERVICE_ROLE key.
 *
 * Usage:
 *   node scripts/seed-supabase.mjs --exam=hksi-p5 --dry-run
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/seed-supabase.mjs --exam=hksi-p5
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
  validateQuestionsArray,
  checkRepoConfidentialFileHygiene,
  computeQuestionContentHash,
  loadApprovedLedgerHashes,
} from './validate-bank.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let toHans = s => s;
try {
  const webRequire = createRequire(path.join(root, 'web', 'package.json'));
  const OpenCC = webRequire('opencc-js');
  toHans = OpenCC.Converter({ from: 'hk', to: 'cn' });
} catch {
  // Fallback to identity when web/node_modules is unavailable
}
const examArg = process.argv.find(a => a.startsWith('--exam='));
const examId = examArg ? examArg.split('=')[1] : 'hksi-p1';
const dryRun = process.argv.includes('--dry-run');
const strict = process.argv.includes('--strict');
const requireLedger = process.argv.includes('--require-ledger');
const bundleVersion = (process.argv.find(a => a.startsWith('--bundle=')) || '--bundle=p1-v1.5.0').split('=')[1];
const freeLimit = Number((process.argv.find(a => a.startsWith('--free=')) || '--free=30').split('=')[1]);

const examSubDir = path.join(root, 'database', examId);
const sourceDir = fs.existsSync(examSubDir) ? examSubDir : (examId === 'hksi-p5' ? path.join(root, 'database') : null);

if (!sourceDir) {
  console.error(`No question bank directory found for exam "${examId}" (expected database/${examId}/).`);
  process.exit(1);
}

const files = fs.readdirSync(sourceDir)
  .filter(f => f.toLowerCase().endsWith('.json'))
  .sort((a, b) => a.localeCompare(b, 'en'));

if (!files.length) {
  console.error(`No JSON files found in ${sourceDir}.`);
  process.exit(1);
}

const rawQuestions = [];
for (const file of files) {
  const text = fs.readFileSync(path.join(sourceDir, file), 'utf8').replace(/,\s*([}\]])/g, '$1');
  const parsed = JSON.parse(text);
  const arr = Array.isArray(parsed) ? parsed : (parsed.questions || parsed.data || []);
  rawQuestions.push(...arr);
}

// Enforce V1.5 Fail-Closed Compilation Gates BEFORE preparing or seeding any database rows
const hygieneLeaks = checkRepoConfidentialFileHygiene(root);
if (hygieneLeaks.length > 0) {
  console.error('[FAIL-CLOSED] Confidential manual/contract hygiene violation:');
  hygieneLeaks.forEach(l => console.error(`  - ${l}`));
  process.exit(1);
}

const validation = validateQuestionsArray(rawQuestions, {
  examId,
  strict,
  requireLedger,
  approvedHashes: requireLedger ? loadApprovedLedgerHashes() : new Set(),
});

if (!validation.ok) {
  console.error(`[FAIL-CLOSED] Question bank failed ${validation.errors.length} validation gates. Seeding aborted.`);
  for (const err of validation.errors.slice(0, 15)) {
    console.error(`  [${err.gate}] ${err.questionId}: ${err.message}`);
  }
  process.exit(1);
}

const difficultyNum = d => {
  const s = String(d || '');
  if (s.includes('1')) return 1;
  if (s.includes('3')) return 3;
  return 2;
};

// Build standardized exam topics
const topicCounts = new Map();
for (const q of rawQuestions) {
  const topicCode = q.topic || 'Topic 1';
  topicCounts.set(topicCode, (topicCounts.get(topicCode) || 0) + 1);
}

const sortedTopics = [...topicCounts.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
const topicRows = sortedTopics.map(([topicCode, count], idx) => ({
  id: `${examId}:${topicCode}`,
  exam_id: examId,
  topic_code: topicCode,
  topic_order: idx + 1,
  title_zh_hant: topicCode,
  title_zh_hans: topicCode,
  title_en: topicCode,
  syllabus_weight_pct: Number(((count / rawQuestions.length) * 100).toFixed(2)),
}));

// Select proportional free sample IDs across topics
const freeIds = new Set();
for (const [topicCode, count] of sortedTopics) {
  const quota = Math.max(1, Math.round((count / rawQuestions.length) * freeLimit));
  const topicQs = rawQuestions.filter(q => (q.topic || 'Topic 1') === topicCode);
  for (const q of topicQs.slice(0, quota)) {
    if (freeIds.size < freeLimit) freeIds.add(q.id);
  }
}

const questionRows = [];
const secretRows = [];

for (const q of rawQuestions) {
  const qid = `${examId}:${q.id}`;
  const topicCode = q.topic || 'Topic 1';
  const options = (Array.isArray(q.options) ? q.options : Object.entries(q.options || {}).map(([value, label]) => ({ value, label })))
    .map(o => ({
      key: String(o.value),
      zh_hant: String(o.label),
      zh_hans: String(o.label_hans || toHans(String(o.label))),
      en: o.label_en ? String(o.label_en) : null,
      statement_combo: Array.isArray(o.statement_combo) ? o.statement_combo : undefined,
    }));

  const isFree = q.pool_type ? q.pool_type === 'free_trial' : freeIds.has(q.id);
  const poolType = q.pool_type || (isFree ? 'free_trial' : 'practice');
  const qType = q.question_type || (Array.isArray(q.statements) ? 'complex_mcq' : 'simple_mcq');
  const publicStatements = Array.isArray(q.statements)
    ? q.statements.map(s => ({
        id: String(s.id || s.statement_id),
        zh_hant: String(s.zh_hant || s.label || ''),
        zh_hans: String(s.zh_hans || toHans(String(s.zh_hant || s.label || ''))),
        en: s.en ? String(s.en) : null,
      }))
    : null;
  const secretStatementTruths = Array.isArray(q.statements)
    ? q.statements.map(s => ({
        id: String(s.id || s.statement_id),
        is_true: Boolean(s.is_true),
        rationale_zh_hant: s.rationale_zh_hant ? String(s.rationale_zh_hant) : null,
        rationale_en: s.rationale_en ? String(s.rationale_en) : null,
      }))
    : null;

  questionRows.push({
    id: qid,
    exam_id: examId,
    topic_id: `${examId}:${topicCode}`,
    subtopic: String(q.subtopic || 'General'),
    difficulty: difficultyNum(q.difficulty),
    is_free_sample: isFree,
    pool_type: poolType,
    question_type: qType,
    statements_json: publicStatements,
    variant_group_id: q.variant_group_id ? String(q.variant_group_id) : null,
    bundle_version: bundleVersion,
    content_hash: computeQuestionContentHash(q),
    syllabus_version: '2026-v1.5',
    status: 'published',
    stem_zh_hant: String(q.question),
    stem_zh_hans: String(q.question_hans || toHans(String(q.question))),
    stem_en: q.question_en ? String(q.question_en) : null,
    options_json: options,
  });

  secretRows.push({
    question_id: qid,
    correct_key: String(q.answer),
    explanation_zh_hant: String(q.explanation || ''),
    explanation_zh_hans: String(q.explanation_hans || toHans(String(q.explanation || ''))),
    explanation_en: q.explanation_en ? String(q.explanation_en) : null,
    reference: String(q.reference || ''),
    statement_truths_json: secretStatementTruths,
  });
}

console.log(`Prepared ${questionRows.length} questions (${freeIds.size} free samples) across ${topicRows.length} topics for ${examId}.`);

if (dryRun) {
  console.log('[DRY RUN] Sample topic:', topicRows[0]);
  console.log('[DRY RUN] Sample public question (NO answer):', { ...questionRows[0], options_json: `[${questionRows[0].options_json.length} options]` });
  console.log('[DRY RUN] Sample secret row (SERVER ONLY):', { question_id: secretRows[0].question_id, correct_key: secretRows[0].correct_key, reference: secretRows[0].reference });
  process.exit(0);
}

const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceKey) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables (or run with --dry-run).');
  process.exit(1);
}

async function upsertBatch(table, rows, onConflict) {
  for (let i = 0; i < rows.length; i += 100) {
    const chunk = rows.slice(i, i + 100);
    const headers = {
      apikey: serviceKey,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    };
    if (!serviceKey.startsWith('sb_secret_')) {
      headers.Authorization = `Bearer ${serviceKey}`;
    }
    const res = await fetch(`${supabaseUrl}/rest/v1/${table}?on_conflict=${onConflict}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(chunk),
    });
    if (!res.ok) {
      throw new Error(`Upsert ${table} failed (${res.status}): ${await res.text()}`);
    }
  }
}

await upsertBatch('exam_topics', topicRows, 'id');
await upsertBatch('questions', questionRows, 'id');
await upsertBatch('question_secrets', secretRows, 'question_id');
console.log(`Successfully seeded ${questionRows.length} questions & secrets for ${examId} into Supabase.`);
