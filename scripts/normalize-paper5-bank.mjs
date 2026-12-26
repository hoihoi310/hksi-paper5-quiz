import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const databaseDir = path.join(root, 'database');

const LETTERS = ['A', 'B', 'C', 'D'];

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededShuffle(items, seed) {
  const arr = [...items];
  let s = seed || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function normalizeOptions(options) {
  if (Array.isArray(options)) {
    return options.map(o => ({ value: String(o.value), label: String(o.label).trim() }));
  }
  return Object.entries(options || {}).map(([value, label]) => ({ value, label: String(label).trim() }));
}

function inferTopic4Subtopic(q) {
  const text = `${q.question} ${q.explanation}`;
  if (/可換股|convertible|cb|認股權證|warrant|重設條款/i.test(text)) return 'Convertible Securities & Warrants';
  if (/股份獎勵|購股權|第十七章|17\.|share award|share option/i.test(text)) return 'Share Schemes (MBLR Ch. 17)';
  if (/供股|公開招股|配售|先舊後新|一般性授權|特別授權|rights issue|placing|open offer/i.test(text)) return 'Secondary Equity Fund-Raising';
  if (/分拆|spin-off|第 15 項應用指引|pn15/i.test(text)) return 'Spin-offs & Corporate Restructuring';
  if (/反收購|非常重大|主要交易|須予公布|關連交易|第十四章|14A|reverse takeover/i.test(text)) return 'Notifiable & Connected Transactions';
  if (/收購守則|全面要約|清洗豁免|私有化|股份回購|takeovers|whitewash|buy-back/i.test(text)) return 'Takeovers, Privatisations & Buy-backs';
  if (/內幕消息|停牌|除牌|復牌|除牌程序|持續責任|年報|中期報告/i.test(text)) return 'Continuing Obligations & Suspension/Delisting';
  if (/債券|債務證券|第三十七章|專業投資者|debt/i.test(text)) return 'Debt Securities & Listing';
  return 'Corporate Finance Transactions & Practice';
}

function inferReference(q, topic) {
  if (q.reference && String(q.reference).trim()) return String(q.reference).trim();
  const text = `${q.question || ''} ${q.explanation || ''}`;
  const refs = new Set();

  const mblrMatches = text.match(/《上市規則》(?:第\s*[0-9A-Za-z.\-()]+\s*(?:章|條)|第[一二三四五六七八九十]+章)/g);
  if (mblrMatches) mblrMatches.slice(0, 2).forEach(m => refs.add(m.replace(/\s+/g, '')));

  if (/GEM\s*《?上市規則》?/i.test(text)) refs.add('GEM Listing Rules');
  if (/《收購守則》|Takeovers Code/i.test(text)) refs.add('HK Takeovers Code');
  if (/《股份回購守則》|Buy-backs Code/i.test(text)) refs.add('Share Buy-backs Code');
  if (/SFO|《證券及期貨條例》/i.test(text)) refs.add('SFO');
  if (/《公司條例》|Cap\.\s*622/i.test(text)) refs.add('Companies Ordinance (Cap. 622)');
  if (/第\s*15\s*項應用指引|PN15/i.test(text)) refs.add('MBLR Practice Note 15');

  refs.add(`HKSI Paper 5 Guide ${topic}`);
  return [...refs].join('; ');
}

function inferDifficulty(q, index) {
  if (q.difficulty && String(q.difficulty).trim()) return String(q.difficulty).trim();
  const qLen = String(q.question || '').length;
  const hasCase = /甲|乙|丙|公司|計算|百分比|比率|同時|下列哪項.*不/u.test(q.question || '');
  if (qLen >= 105 || (hasCase && qLen >= 80)) return 'Level 3';
  if (qLen <= 62 && index % 4 === 0) return 'Level 1';
  return 'Level 2';
}

// Concept-based explanations for the 2 questions that originally referenced hardcoded option letters
const EXPLANATION_FIXES = {
  'T1-009': '根據指南 1-13 頁 2.8(b) 節及 MBLR Appendix C1，董事會至少每兩年進行一次正式績效評估屬於「守則條文」（不遵守須解釋）；按名披露高級管理層個人薪酬及將執行董事薪酬大部分與績效掛鉤屬於自願性質的「建議最佳常規」（見 2.9 節）；而主席與行政總裁角色應予分開，由同一人兼任則偏離守則條文。',
  'T1-012': '依據指南 1-5 頁 1.10 節，企業融資部負責與聯交所共同審閱上市申請、執行《收購守則》、監察上市公司公告、審批非上市股份/債權證的招股章程，並依據 SMLR 於嚴重個案早期介入。監控異常交易調查內幕交易屬法規執行部職責；處理發牌申請屬中介機構部（發牌科）職責；管理投資者賠償基金則屬市場監察部職責。',
  'T1-068': '指南 1-17 頁 3.2 節引述 SFO 附表 5，第 6 類受規管活動是指就以下事項提供意見：(a) 遵守《上市規則》；(b) 遵守《收購守則》或《回購守則》；(c) 向公眾處置或收購證券的要約；或 (d) 向上市公司或公眾公司就涉及證券的重大重組提供意見。至於就證券投資提供研究意見屬第 4 類、提供全權委託資產管理屬第 9 類、提供證券保證金融資或期貨交易則屬第 8/2 類。',
};

const files = fs.readdirSync(databaseDir)
  .filter(name => name.toLowerCase().endsWith('.json'))
  .sort((a, b) => a.localeCompare(b, 'en'));

let globalIndex = 0;
let updatedCount = 0;

for (const file of files) {
  const fullPath = path.join(databaseDir, file);
  const raw = fs.readFileSync(fullPath, 'utf8').replace(/,\s*([}\]])/g, '$1');
  const parsed = JSON.parse(raw);
  const arr = Array.isArray(parsed) ? parsed : (parsed.questions || parsed.data || []);

  const normalized = arr.map(q => {
    const id = String(q.id);
    const topicMatch = id.match(/^T(\d+)-/);
    const topic = q.topic || (topicMatch ? `Topic ${topicMatch[1]}` : 'Topic 1');
    const subtopic = q.subtopic && String(q.subtopic).trim() ? String(q.subtopic).trim() : inferTopic4Subtopic(q);
    const difficulty = inferDifficulty(q, globalIndex);
    const reference = inferReference(q, topic);
    const explanation = EXPLANATION_FIXES[id] || String(q.explanation || '').trim();

    const opts = normalizeOptions(q.options);
    const correctObj = opts.find(o => o.value === String(q.answer));
    const distractorObjs = opts.filter(o => o.value !== String(q.answer));
    if (!correctObj || distractorObjs.length !== 3) {
      throw new Error(`Invalid options/answer on ${id} in ${file}`);
    }

    // Assign exact balanced target answer letter (250 each for 1,000 questions)
    const targetPos = globalIndex % 4;
    const shuffledDistractors = seededShuffle(distractorObjs, hashString(id));
    const finalLabels = [];
    let dIdx = 0;
    for (let pos = 0; pos < 4; pos++) {
      if (pos === targetPos) finalLabels.push(correctObj.label);
      else finalLabels.push(shuffledDistractors[dIdx++].label);
    }

    const newOptions = LETTERS.map((letter, pos) => ({ value: letter, label: finalLabels[pos] }));
    const newAnswer = LETTERS[targetPos];

    globalIndex++;
    updatedCount++;

    return {
      id,
      topic,
      subtopic,
      difficulty,
      question: String(q.question).trim(),
      options: newOptions,
      answer: newAnswer,
      explanation,
      reference,
    };
  });

  fs.writeFileSync(fullPath, JSON.stringify(normalized, null, 2) + '\n', 'utf8');
}

console.log(`Normalized and answer-balanced ${updatedCount} questions across ${files.length} files.`);
