/**
 * Batch Distractor Rewriter (Gemini API)
 *
 * Purpose:
 * Eliminates the "longest option is always correct" LLM bias in generated question banks
 * by rewriting distractors to match the tone, regulatory precision, and character length
 * (+/- 20%) of the correct answer without modifying the legal substance of the correct answer.
 *
 * Usage:
 *   GEMINI_API_KEY=your_key node scripts/rewrite-distractors.mjs --limit=20
 *   GEMINI_API_KEY=your_key node scripts/rewrite-distractors.mjs --all
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const databaseDir = path.join(root, 'database');
const queuePath = path.join(root, 'docs', 'distractor-rewrite-queue.json');

const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const limitArg = process.argv.find(a => a.startsWith('--limit='));
const runAll = process.argv.includes('--all');
const limit = runAll ? Infinity : Number(limitArg ? limitArg.split('=')[1] : 10);
const batchSize = 5;

if (!apiKey) {
  console.error('Missing GEMINI_API_KEY environment variable.');
  console.error('Run `node scripts/audit-question-bank.mjs` first, then run:');
  console.error('  $env:GEMINI_API_KEY="..."; node scripts/rewrite-distractors.mjs --limit=20');
  process.exit(1);
}

if (!fs.existsSync(queuePath)) {
  console.error('Missing docs/distractor-rewrite-queue.json. Run `node scripts/audit-question-bank.mjs` first.');
  process.exit(1);
}

const queue = JSON.parse(fs.readFileSync(queuePath, 'utf8')).slice(0, limit);
if (!queue.length) {
  console.log('Distractor rewrite queue is empty! Nothing to rewrite.');
  process.exit(0);
}

const fileCache = new Map();
function loadFile(fileName) {
  if (!fileCache.has(fileName)) {
    const fullPath = path.join(databaseDir, fileName);
    fileCache.set(fileName, JSON.parse(fs.readFileSync(fullPath, 'utf8')));
  }
  return fileCache.get(fileName);
}

async function rewriteBatch(questions) {
  const prompt = `You are a senior HKSI Licensing Examination (Hong Kong SFO / Listing Rules / Takeovers Code) editor.
Rewrite ONLY the 3 INCORRECT options (distractors) for each MCQ below so that:
1. Every distractor is strictly FALSE under Hong Kong law/rules and does NOT become accidentally correct.
2. Every distractor sounds realistic, formal, and plausible to an HKSI exam candidate (avoid absurd exaggerations).
3. The character length of EACH distractor is within 85% to 115% of the correct option's character length (so length never reveals the answer).
4. Keep the exact "id" and DO NOT alter the correct option text or correct letter.
5. Output valid JSON array: [{"id":"...","options":[{"value":"A","label":"..."},{"value":"B","label":"..."},{"value":"C","label":"..."},{"value":"D","label":"..."}]}]

Questions:
${JSON.stringify(questions.map(q => ({
  id: q.id,
  question: q.question,
  correctAnswer: q.answer,
  options: q.options,
  explanation: q.explanation,
})), null, 2)}`;

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.3 },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini API failed (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
  return JSON.parse(text);
}

let updated = 0;
for (let i = 0; i < queue.length; i += batchSize) {
  const slice = queue.slice(i, i + batchSize);
  const targets = slice.map(item => {
    const arr = loadFile(item.file);
    return { item, record: arr.find(q => q.id === item.id) };
  }).filter(x => x.record);

  console.log(`Rewriting batch ${i + 1}-${Math.min(i + batchSize, queue.length)} of ${queue.length}...`);
  const rewritten = await rewriteBatch(targets.map(t => t.record));
  const map = new Map(rewritten.map(r => [r.id, r.options]));

  for (const { record } of targets) {
    const nextOpts = map.get(record.id);
    if (!Array.isArray(nextOpts) || nextOpts.length !== 4) continue;
    const origCorrect = record.options.find(o => o.value === record.answer);
    const nextCorrect = nextOpts.find(o => o.value === record.answer);
    if (!origCorrect || !nextCorrect) continue;
    // Preserve exact original correct answer label to prevent legal drift
    nextCorrect.label = origCorrect.label;
    record.options = nextOpts.map(o => ({ value: String(o.value), label: String(o.label).trim() }));
    updated++;
  }
}

for (const [fileName, arr] of fileCache.entries()) {
  fs.writeFileSync(path.join(databaseDir, fileName), JSON.stringify(arr, null, 2) + '\n', 'utf8');
}

console.log(`Updated distractors on ${updated} questions. Re-run \`node scripts/audit-question-bank.mjs\` to verify.`);
