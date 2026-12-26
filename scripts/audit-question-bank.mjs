import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const databaseDir = path.join(root, 'database');
const docsDir = path.join(root, 'docs');
const strict = process.argv.includes('--strict');
const examArg = process.argv.find(a => a.startsWith('--exam='));
const targetDir = examArg ? path.join(databaseDir, examArg.split('=')[1]) : databaseDir;

function readQuestions(filePath) {
  const source = fs.readFileSync(filePath, 'utf8').replace(/,\s*([}\]])/g, '$1');
  const parsed = JSON.parse(source);
  return Array.isArray(parsed) ? parsed : parsed.questions || parsed.data || [];
}

function normalizeOptions(options) {
  if (Array.isArray(options)) {
    return options.map(o => ({ value: String(o.value), label: String(o.label) }));
  }
  return Object.entries(options || {}).map(([value, label]) => ({ value, label: String(label) }));
}

const files = fs.readdirSync(targetDir)
  .filter(name => name.toLowerCase().endsWith('.json'))
  .sort((a, b) => a.localeCompare(b, 'en'));

const stats = {
  total: 0,
  files: files.length,
  byTopic: {},
  byDifficulty: {},
  byAnswer: { A: 0, B: 0, C: 0, D: 0 },
  missingDifficulty: 0,
  missingReference: 0,
  missingExplanation: 0,
  longestIsCorrect: 0,
  shortestIsCorrect: 0,
  letterLeakIds: [],
  duplicateIds: [],
  duplicateQuestions: [],
  uniqueSubtopics: new Set(),
  lengthRatioSum: 0,
};

const seenIds = new Set();
const seenQuestions = new Map();
const rewriteQueue = [];

const LETTER_LEAK_RE = /(?:選項\s*[A-D]|[A-D]\s*選項|選\s*[A-D]|答案(?:為|是)\s*[A-D]|\b[A-D]\s*(?:與|和|及)\s*[A-D]\s*(?:屬|為|均|都)|[A-D]\s*則(?:違反|屬|不))/;

for (const file of files) {
  const fullPath = path.join(targetDir, file);
  const questions = readQuestions(fullPath);

  for (const q of questions) {
    stats.total++;
    const id = String(q.id || '');
    if (seenIds.has(id)) stats.duplicateIds.push(id);
    seenIds.add(id);

    const stem = String(q.question || '').trim();
    if (seenQuestions.has(stem)) stats.duplicateQuestions.push({ id, duplicateOf: seenQuestions.get(stem) });
    else seenQuestions.set(stem, id);

    const topic = q.topic || (id.match(/^T(\d+)-/) ? `Topic ${id.match(/^T(\d+)-/)[1]}` : 'Unknown');
    stats.byTopic[topic] = (stats.byTopic[topic] || 0) + 1;

    const diff = q.difficulty || 'MISSING';
    stats.byDifficulty[diff] = (stats.byDifficulty[diff] || 0) + 1;
    if (!q.difficulty) stats.missingDifficulty++;
    if (!q.reference) stats.missingReference++;
    if (!q.explanation) stats.missingExplanation++;
    if (q.subtopic) stats.uniqueSubtopics.add(q.subtopic);

    const ans = String(q.answer || '');
    if (stats.byAnswer[ans] !== undefined) stats.byAnswer[ans]++;

    const exp = String(q.explanation || '');
    if (LETTER_LEAK_RE.test(exp)) stats.letterLeakIds.push(id);

    const opts = normalizeOptions(q.options);
    const correctOpt = opts.find(o => o.value === ans);
    const distractors = opts.filter(o => o.value !== ans);
    if (correctOpt && distractors.length === 3) {
      const correctLen = correctOpt.label.trim().length;
      const maxLen = Math.max(...opts.map(o => o.label.trim().length));
      const minLen = Math.min(...opts.map(o => o.label.trim().length));
      const avgDistractorLen = distractors.reduce((s, o) => s + o.label.trim().length, 0) / 3;
      const ratio = avgDistractorLen > 0 ? correctLen / avgDistractorLen : 1;
      stats.lengthRatioSum += ratio;

      const isLongest = correctLen === maxLen && opts.filter(o => o.label.trim().length === maxLen).length === 1;
      const isShortest = correctLen === minLen && opts.filter(o => o.label.trim().length === minLen).length === 1;
      if (isLongest) stats.longestIsCorrect++;
      if (isShortest) stats.shortestIsCorrect++;

      if (isLongest || ratio >= 1.3) {
        rewriteQueue.push({
          file,
          id,
          topic,
          correctKey: ans,
          correctLen,
          avgDistractorLen: Number(avgDistractorLen.toFixed(1)),
          lengthRatio: Number(ratio.toFixed(2)),
          isLongest,
        });
      }
    }
  }
}

rewriteQueue.sort((a, b) => b.lengthRatio - a.lengthRatio);

const pct = n => `${((n / (stats.total || 1)) * 100).toFixed(1)}%`;
const avgRatio = (stats.lengthRatioSum / (stats.total || 1)).toFixed(2);
const answerPcts = Object.fromEntries(
  Object.entries(stats.byAnswer).map(([k, v]) => [k, Number(((v / (stats.total || 1)) * 100).toFixed(1))])
);
const answerBalanced = Object.values(answerPcts).every(p => p >= 20 && p <= 30);
const longestPctNum = Number(((stats.longestIsCorrect / (stats.total || 1)) * 100).toFixed(1));
const lengthBalanced = longestPctNum <= 35;

const checks = [
  { name: '答案分布均衡 (A/B/C/D 各 20%–30%)', pass: answerBalanced, detail: `A:${answerPcts.A}% B:${answerPcts.B}% C:${answerPcts.C}% D:${answerPcts.D}%` },
  { name: '選項長度無顯著洩題 (最長選項即正解 <= 35%)', pass: lengthBalanced, detail: `${stats.longestIsCorrect}/${stats.total} (${longestPctNum}%), 正解/干擾平均字數比 ${avgRatio}x` },
  { name: '無缺失難度欄位 (difficulty)', pass: stats.missingDifficulty === 0, detail: `缺失 ${stats.missingDifficulty} 題` },
  { name: '無缺失法規出處 (reference)', pass: stats.missingReference === 0, detail: `缺失 ${stats.missingReference} 題` },
  { name: '無缺失解析 (explanation)', pass: stats.missingExplanation === 0, detail: `缺失 ${stats.missingExplanation} 題` },
  { name: '解析不含硬編碼選項字母 (避免洗牌矛盾)', pass: stats.letterLeakIds.length === 0, detail: stats.letterLeakIds.length ? stats.letterLeakIds.join(', ') : '0 題' },
  { name: '無重複題目 ID / 題幹', pass: stats.duplicateIds.length === 0 && stats.duplicateQuestions.length === 0, detail: `重複 ID: ${stats.duplicateIds.length}, 重複題幹: ${stats.duplicateQuestions.length}` },
];

const reportMd = `# 題庫品質自動化稽核報告

- 掃描路徑：\`${path.relative(root, targetDir) || 'database'}\`
- 總題數：**${stats.total} 題**（${stats.files} 個 JSON 檔）
- 產生時間：${new Date().toISOString()}

## 品質閘道檢查結果（Quality Gates）

| 檢查項目 | 狀態 | 實測結果 |
| :--- | :---: | :--- |
${checks.map(c => `| ${c.name} | ${c.pass ? '✅ PASS' : '❌ FAIL'} | ${c.detail} |`).join('\n')}

## 題庫分布統計

### 1. 答案分布
| 選項 | 題數 | 佔比 |
| :---: | :---: | :---: |
${Object.entries(stats.byAnswer).map(([k, v]) => `| ${k} | ${v} | ${pct(v)} |`).join('\n')}

### 2. Topic 分布
| Topic | 題數 | 佔比 |
| :--- | :---: | :---: |
${Object.entries(stats.byTopic).sort().map(([k, v]) => `| ${k} | ${v} | ${pct(v)} |`).join('\n')}

### 3. 難度分布
| Difficulty | 題數 | 佔比 |
| :--- | :---: | :---: |
${Object.entries(stats.byDifficulty).sort().map(([k, v]) => `| ${k} | ${v} | ${pct(v)} |`).join('\n')}

## 待重寫干擾項佇列

- 需優化干擾項（最長選項即正解或長度比 >= 1.3x）：**${rewriteQueue.length} 題**
- 詳細清單已匯出至 \`docs/distractor-rewrite-queue.json\`，可使用 \`node scripts/rewrite-distractors.mjs\` 搭配 \`GEMINI_API_KEY\` 分批改寫干擾項並重新驗證。
`;

fs.mkdirSync(docsDir, { recursive: true });
fs.writeFileSync(path.join(docsDir, 'question-bank-audit-report.md'), reportMd);
fs.writeFileSync(path.join(docsDir, 'distractor-rewrite-queue.json'), JSON.stringify(rewriteQueue, null, 2));

console.log(`Audited ${stats.total} questions across ${stats.files} files.`);
for (const c of checks) {
  console.log(`${c.pass ? '[PASS]' : '[FAIL]'} ${c.name} -> ${c.detail}`);
}

if (strict && checks.some(c => !c.pass)) {
  process.exit(1);
}
