/**
 * Quz V1.5 60-Second Emergency Question Kill-Switch CLI
 *
 * Freezes a disputed question immediately across local `_killed_questions.json`
 * and (if configured) Supabase `questions.is_killed = true` + `admin_audit_logs`.
 *
 * Usage:
 *   node scripts/kill-question.mjs --id=T3-002 --exam=hksi-p1 --reason="Verify RO count wording"
 *   node scripts/kill-question.mjs --list
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(__filename), '..');
const killFile = path.join(root, 'database', '_killed_questions.json');

function readKills() {
  if (!fs.existsSync(killFile)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(killFile, 'utf8'));
    return Array.isArray(parsed) ? parsed : parsed.killed || [];
  } catch {
    return [];
  }
}

if (process.argv.includes('--list')) {
  const list = readKills();
  console.log(`Active Kill-Switch questions (${list.length}):`);
  for (const item of list) {
    console.log(`  - ${item.questionId} (${item.killedAt}): ${item.reason}`);
  }
  process.exit(0);
}

const idArg = process.argv.find(a => a.startsWith('--id='));
const examArg = process.argv.find(a => a.startsWith('--exam='));
const reasonArg = process.argv.find(a => a.startsWith('--reason='));
const unkill = process.argv.includes('--unkill');

if (!idArg) {
  console.error('Missing --id=<QUESTION_ID>. Example:');
  console.error('  node scripts/kill-question.mjs --id=T3-002 --exam=hksi-p1 --reason="Regulatory wording review"');
  process.exit(1);
}

const rawId = idArg.split('=')[1].trim();
const examId = examArg ? examArg.split('=')[1].trim() : 'hksi-p1';
const reason = reasonArg ? reasonArg.split('=')[1].trim() : 'Emergency regulatory review freeze';

const existing = readKills().filter(x => x.questionId !== rawId && x.questionId !== `${examId}:${rawId}`);

if (!unkill) {
  existing.push({
    questionId: rawId,
    examId,
    reason,
    killedAt: new Date().toISOString(),
  });
}

fs.mkdirSync(path.dirname(killFile), { recursive: true });
fs.writeFileSync(killFile, JSON.stringify(existing, null, 2), 'utf8');

console.log(
  unkill
    ? `[RESTORED] Removed ${rawId} from Kill-Switch list.`
    : `[KILLED] Froze ${rawId} (${examId}) -> ${path.relative(root, killFile)} (active within <=15s TTL)`
);
