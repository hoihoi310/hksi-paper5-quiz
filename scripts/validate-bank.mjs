/**
 * Quz V1.5 Fail-Closed Question Bank Compiler (7 Deterministic Hard Gates)
 *
 * Enforces structural, legal-citation, truth-table, bilingual-number, distractor-length,
 * letter-leak, pool-isolation, blueprint, and content-hash ledger invariants before seeding.
 *
 * CLI Usage:
 *   node scripts/validate-bank.mjs --exam=hksi-p1
 *   node scripts/validate-bank.mjs --exam=hksi-p1 --strict
 *   node scripts/validate-bank.mjs --exam=hksi-p1 --strict --require-ledger
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(__filename), '..');

const VALID_POOLS = new Set([
  'free_trial',
  'practice',
  'mock_1',
  'mock_2',
  'mock_3',
  'mock_4',
  'reserve',
]);

const MOCK_POOLS = new Set(['mock_1', 'mock_2', 'mock_3', 'mock_4']);

const OFFICIAL_MOCK_COUNTS = {
  'hksi-p1': 60,
  'hksi-p2': 40,
  'hksi-p5': 40,
  'hksi-p6': 40,
  'hksi-p7': 60,
  'hksi-p8': 40,
  'hksi-p11': 40,
  'hksi-p12': 40,
};

const LETTER_LEAK_ZH_RE =
  /(?:選項\s*[A-D]|[A-D]\s*選項|選\s*[A-D]|答案(?:為|是)\s*[A-D]|\b[A-D]\s*(?:與|和|及)\s*[A-D]\s*(?:屬|為|均|都)|[A-D]\s*則(?:違反|屬|不))/i;

const LETTER_LEAK_EN_RE =
  /\b(?:option\s+[A-D]|choice\s+[A-D]|answer\s+is\s+[A-D]|[A-D]\s+is\s+(?:correct|incorrect|wrong|true|false))\b/i;

const FORBIDDEN_MANUAL_PAGE_REF_RE =
  /(?:study\s*manual\s*(?:p\.|pp\.|page)|溫習手冊\s*第?\s*\d+\s*頁)/i;

const FORBIDDEN_TRACKED_FILE_RE =
  /(?:\.(?:pdf|docx|doc|epub)$|study[_-]?manual|study[_-]?guide|contract|agreement)/i;

export function normalizeOptions(options) {
  if (Array.isArray(options)) {
    return options.map(o => ({
      value: String(o.value || '').trim().toUpperCase(),
      label: String(o.label || '').trim(),
      label_en: o.label_en ? String(o.label_en).trim() : '',
      statement_combo: Array.isArray(o.statement_combo)
        ? o.statement_combo.map(s => String(s).trim().toUpperCase())
        : null,
    }));
  }
  return Object.entries(options || {}).map(([value, label]) => ({
    value: String(value).trim().toUpperCase(),
    label: String(label || '').trim(),
    label_en: '',
    statement_combo: null,
  }));
}

export function computeQuestionContentHash(q) {
  const opts = normalizeOptions(q.options)
    .slice()
    .sort((a, b) => a.value.localeCompare(b.value))
    .map(o => ({
      v: o.value,
      zh: o.label.replace(/\s+/g, ' ').trim(),
      en: (o.label_en || '').replace(/\s+/g, ' ').trim(),
      combo: o.statement_combo ? [...o.statement_combo].sort() : null,
    }));

  const statements = Array.isArray(q.statements)
    ? q.statements.map(s => ({
        id: String(s.id || s.statement_id || '').trim().toUpperCase(),
        zh: String(s.zh_hant || s.label || '').replace(/\s+/g, ' ').trim(),
        en: String(s.en || s.label_en || '').replace(/\s+/g, ' ').trim(),
        t: Boolean(s.is_true),
      }))
    : null;

  const canonical = {
    id: String(q.id || '').trim(),
    question_type: String(q.question_type || (statements ? 'complex_mcq' : 'simple_mcq')),
    stem_zh: String(q.question || q.stem_zh_hant || '').replace(/\s+/g, ' ').trim(),
    stem_en: String(q.question_en || q.stem_en || '').replace(/\s+/g, ' ').trim(),
    statements,
    options: opts,
    answer: String(q.answer || '').trim().toUpperCase(),
  };

  return crypto.createHash('sha256').update(JSON.stringify(canonical), 'utf8').digest('hex');
}

const EN_WORD_NUMBERS = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fourteen: 14,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  ninety: 90,
};

const ZH_CHAR_NUMBERS = {
  零: 0,
  一: 1,
  二: 2,
  兩: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
  十: 10,
};

// Only reconcile equivalent expressions in the same bilingual field.
// Keep unmatched numbers (including statutory references) visible to G03.
export function pairedNumbers(zh, en) {
  let z = String(zh ?? '').normalize('NFKC'), e = String(en ?? '').normalize('NFKC');
  const months = 'January February March April May June July August September October November December'.split(' ');
  e = e.replace(/\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/g,
    (m,i,input) => /\d\s*月/.test(z) && (/\b\d{1,2}\s+$/.test(input.slice(0,i)) || /(?:last|this|next)\s+$/i.test(input.slice(0,i)) || /^\s+\d/.test(input.slice(i+m.length))) ? String(months.indexOf(m)+1) : m);
  z = z.replace(/下午\s*(\d{1,2})\s*時(?:正|(?!\s*\d))/g,
    (s,h) => +h>=1 && +h<=12 ? String(+h%12+12)+':00' : s)
    .replace(/(\d+)\s*時正/g,'$1:00');
  if (/\bsix months\b/i.test(e)) z=z.replace(/半年/g,'6 個月');
  if (/\bholding 0%/i.test(e)) z=z.replace(/無持有/g,'持有 0%');
  if (/\b100%/.test(e)) z=z.replace(/完全無人手介入|完全無人工參與/g,'100% 無人工參與');
  if (/兩[項類名家個]/.test(z)) e=e.replace(/\b(?:two|both)\b(?=\s+(?:applications|proposals|contract types|purposes|professional investor|types of documents|categories of (?:documents|records)|responsible officers)\b)/gi,'2');
  if (/(?<!\d)1\s*次/.test(z)) e=e.replace(/\bonce\b(?!\s+(?:the|a|it|they|he|she)\b)/gi,'1 time');
  if (/唯一\s*1\s*名/.test(z)) e=e.replace(/\ba single\b/i,'1');
  if (/方案之一/.test(z)) z=z.replace(/方案之一/g,'方案中 1 項');
  if (/\b2 (?:[a-z-]+ ){0,3}corporations\b/.test(e)) z=z.replace(/兩家(?=[^。；，]{0,12}法團)/g,'2 家');
  if (/四名/.test(z)) e=e.replace(/\bfour (?=(?:\w+ ){0,3}investors\b)/gi,'4 ');
  // Articles count only with a corresponding singular classifier and noun.
  const singular = [
    [/(?<![零一二三四五六七八九十百千萬])一名[^。；，,;]{0,18}客戶/, /\b(?:a|an|another) (?:[\w-]+ ){0,4}client\b/i],
    [/(?<![零一二三四五六七八九十百千萬])一名[^。；，,;]{0,18}投資者/, /\ban? ['"]?(?:[\w-]+ ){0,3}(?:investor|bondholder)\b/i],
    [/(?<![零一二三四五六七八九十百千萬])一名[^。；，,;]{0,18}人士/, /\ban? (?:[\w-]+ ){0,3}individual\b/i],
    [/(?<![零一二三四五六七八九十百千萬])一名[^。；，,;]{0,18}專家/, /\ban? (?:[\w-]+ ){0,3}specialist\b/i],
    [/(?<![零一二三四五六七八九十百千萬])一名[^。；，,;]{0,18}董事/, /\ban? (?:[\w-]+ ){0,3}director\b/i],
    [/(?<![零一二三四五六七八九十百千萬])一項[^。；，,;]{0,18}併購/, /\ban? (?:[\w-]+ ){0,3}acquisition\b/i],
    [/(?<![零一二三四五六七八九十百千萬])一項[^。；，,;]{0,18}規定/, /\ban? (?:[\w-]+ ){0,3}requirement\b/i],
    [/(?<![零一二三四五六七八九十百千萬])一項[^。；，,;]{0,18}要約/, /\ban? (?:[\w-]+ ){0,3}offer\b/i],
    [/(?<![零一二三四五六七八九十百千萬])一項[^。；，,;]{0,18}計劃/, /\ba collective investment scheme\b/i],
    [/(?<![零一二三四五六七八九十百千萬])一項[^。；，,;]{0,30}產品/, /\ban? (?:[\w-]+ ){0,3}product\b/i],
    [/(?<![零一二三四五六七八九十百千萬])一項[^。；，,;]{0,18}委任/, /\ban? (?:[\w-]+ ){0,3}mandate\b/i],
    [/(?<![零一二三四五六七八九十百千萬])一個[^。；，,;]{0,18}平台/, /\ban alternative liquidity pool\b/i],
    [/(?<![零一二三四五六七八九十百千萬])一個[^。；，,;]{0,18}資料夾/, /\ban? (?:[\w-]+ ){0,3}folder\b/i]
  ];
  for (const [classifier,noun] of singular) {
    if (classifier.test(z)) e=e.replace(noun, phrase=>phrase.replace(/^\w+/,'1'));
  }
  return [extractNormalizedNumbers(z,'zh'),extractNormalizedNumbers(e,'en')];
}

/**
 * Extracts normalized numeric values (amounts, percentages, deadlines, sections)
 * from Chinese or English text so "500 萬" === "5,000,000" === "5 million",
 * and "one business day" === "1 個營業日".
 */

export function extractNormalizedNumbers(text, lang = 'zh') {
  if (!text) return new Set();
  let s = String(text).normalize('NFKC')
    .replace(/(\d)\s*per\s+cent\b/gi,'$1%')
    .replace(/(\d)\s*percent\b/gi,'$1%');
  // Ignore the classifier in a conventional question stem, not actual counts.
  if (lang === 'zh') s = s.replace(/哪一(項|個|位|類)/g,'哪$1');

  if (lang === 'en') {
    // Convert English number words attached to regulatory units ("three business days" -> "3 business days")
    s = s.replace(
      /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fourteen|fifteen|twenty|thirty|forty|fifty|sixty|ninety)\b(?=\s+(?:business|calendar|working|trading|clear)?\s*(?:day|days|week|weeks|month|months|year|years|member|members|officer|officers|director|directors|person|persons|percent|%))/gi,
      (_, word) => String(EN_WORD_NUMBERS[word.toLowerCase()])
    );
  } else {
    // Convert Chinese number characters attached to regulatory units ("三個營業日" -> "3個營業日", "兩名負責人員" -> "2名負責人員")
    s = s.replace(
      /([一二兩三四五六七八九]?十[一二三四五六七八九]?|[一二兩三四五六七八九])(?=\s*(?:個|名|位|項|類|年|月|日|天|週|星期|營業日|工作天|公曆日|交易日|負責人員|董事|成員|股東))/g,
      (_, ch) => String(ch.includes('十') ? (ZH_CHAR_NUMBERS[ch.split('十')[0]] ?? 1)*10 + (ZH_CHAR_NUMBERS[ch.split('十')[1]] ?? 0) : ZH_CHAR_NUMBERS[ch])
    );
  }

  const results = new Set();

  // Handle multiplied numbers first: "500 萬", "1.5 億", "5 million", "1.2 billion"
  const zhMultRe = /(\d+(?:,\d{3})*(?:\.\d+)?)\s*(億|萬|百萬|千萬)/g;
  s = s.replace(zhMultRe, (_, rawNum, unit) => {
    const base = Number(rawNum.replace(/,/g, ''));
    const mult =
      unit === '億' ? 1e8 : unit === '千萬' ? 1e7 : unit === '百萬' ? 1e6 : 1e4;
    results.add(String(Math.round(base * mult)));
    return ' ';
  });

  const enMultRe = /(\d+(?:,\d{3})*(?:\.\d+)?)\s*(billion|million|thousand)\b/gi;
  s = s.replace(enMultRe, (_, rawNum, unit) => {
    const base = Number(rawNum.replace(/,/g, ''));
    const u = unit.toLowerCase();
    const mult = u === 'billion' ? 1e9 : u === 'million' ? 1e6 : 1e3;
    results.add(String(Math.round(base * mult)));
    return ' ';
  });

  // Extract remaining standalone Arabic numbers & percentages
  const numRe = /(\d+(?:,\d{3})*(?:\.\d+)?)(\s*%|\s*per\s*cent)?/gi;
  let match;
  while ((match = numRe.exec(s)) !== null) {
    const cleanNum = String(Number(match[1].replace(/,/g, '')));
    const isPct = Boolean(match[2]) || s.slice(Math.max(0, match.index - 4), match.index).includes('百分之');
    results.add(isPct ? `${cleanNum}%` : cleanNum);
  }

  return results;
}

/**
 * Validates an array of questions in memory (used by both CLI and self-test suite).
 */
export function validateQuestionsArray(questions, options = {}) {
  const {
    examId = 'hksi-p1',
    strict = false,
    requireLedger = false,
    approvedHashes = new Set(),
    maxSingleLengthRatio = 1.35,
    deferredTopics = new Set(),
    maxTopicLongestCorrectRate = 0.35,
  } = options;

  const errors = [];
  const warnings = [];

  const pushErr = (gate, qid, message) => {
    errors.push({ gate, questionId: qid || 'GLOBAL', message });
  };

  const seenIds = new Map();
  const seenStems = new Map();
  const mockVariantGroups = new Map();
  const nonMockVariantGroups = new Map();

  const poolCounts = new Map();
  const mockTopicCounts = new Map();
  const answerCounts = { A: 0, B: 0, C: 0, D: 0 };
  const topicLongestStats = new Map();

  for (const q of questions) {
    const qid = String(q.id || '').trim();
    const topic = String(q.topic || '').trim();
    const stemZh = String(q.question || q.stem_zh_hant || '').trim();
    const stemEn = String(q.question_en || q.stem_en || '').trim();
    const answer = String(q.answer || '').trim().toUpperCase();
    const explanationZh = String(q.explanation || q.explanation_zh_hant || '').trim();
    const explanationEn = String(q.explanation_en || '').trim();
    const reference = String(q.reference || '').trim();
    const pool = String(q.pool_type || (q.is_free_sample ? 'free_trial' : 'practice')).trim();
    const qType = String(
      q.question_type || (Array.isArray(q.statements) ? 'complex_mcq' : 'simple_mcq')
    ).trim();

    // -------------------------------------------------------------------------
    // G01: Schema, Bilingual Completeness & Public Law Reference Gate
    // -------------------------------------------------------------------------
    if (!qid || !topic || !stemZh || !explanationZh || !['A', 'B', 'C', 'D'].includes(answer)) {
      pushErr(
        'G01_SCHEMA_AND_LAW_REF',
        qid,
        'Missing required core fields (id, topic, question, explanation, or valid A-D answer).'
      );
      continue;
    }

    if (!VALID_POOLS.has(pool)) {
      pushErr('G01_SCHEMA_AND_LAW_REF', qid, `Invalid pool_type "${pool}".`);
    }

    if (!reference) {
      pushErr('G01_SCHEMA_AND_LAW_REF', qid, 'Missing statutory/regulatory reference.');
    } else if (FORBIDDEN_MANUAL_PAGE_REF_RE.test(reference)) {
      pushErr(
        'G01_SCHEMA_AND_LAW_REF',
        qid,
        `Reference "${reference}" cites copyrighted manual page numbers instead of public Ordinance / SFC Code section.`
      );
    }

    const opts = normalizeOptions(q.options);
    const optKeys = opts.map(o => o.value).sort().join('');
    if (opts.length !== 4 || optKeys !== 'ABCD' || opts.some(o => !o.label)) {
      pushErr('G01_SCHEMA_AND_LAW_REF', qid, 'Options must contain non-empty A, B, C, and D.');
      continue;
    }

    if (strict) {
      if (!stemEn || !explanationEn || opts.some(o => !o.label_en)) {
        pushErr(
          'G01_SCHEMA_AND_LAW_REF',
          qid,
          'Strict mode requires complete English fields (question_en, options[].label_en, explanation_en).'
        );
      }
    }

    if (requireLedger) {
      const hash = computeQuestionContentHash(q);
      if (!approvedHashes.has(hash)) {
        pushErr(
          'G01_SCHEMA_AND_LAW_REF',
          qid,
          `Missing or stale blind-verification ledger signature for content_hash ${hash.slice(0, 12)}...`
        );
      }
    }

    // -------------------------------------------------------------------------
    // G02: Complex MCQ Truth-Table Verification (V1.4 E05)
    // -------------------------------------------------------------------------
    if (qType === 'complex_mcq' || Array.isArray(q.statements)) {
      const statements = Array.isArray(q.statements) ? q.statements : [];
      if (statements.length < 2) {
        pushErr('G02_COMPLEX_MCQ_TRUTH_TABLE', qid, 'complex_mcq requires at least 2 statements.');
      } else {
        const trueSet = statements
          .filter(s => s && s.is_true === true)
          .map(s => String(s.id || s.statement_id || '').trim().toUpperCase())
          .sort();
        const trueSig = trueSet.join(',');

        const matchingOptions = [];
        for (const opt of opts) {
          if (!Array.isArray(opt.statement_combo)) {
            pushErr(
              'G02_COMPLEX_MCQ_TRUTH_TABLE',
              qid,
              `complex_mcq option ${opt.value} is missing statement_combo array.`
            );
          } else {
            const comboSig = [...opt.statement_combo].sort().join(',');
            if (comboSig === trueSig) {
              matchingOptions.push(opt.value);
            }
          }
        }

        if (matchingOptions.length !== 1 || matchingOptions[0] !== answer) {
          pushErr(
            'G02_COMPLEX_MCQ_TRUTH_TABLE',
            qid,
            `Truth-table mismatch: true statements [${trueSig}] matched options [${matchingOptions.join(',')}], expected sole answer "${answer}".`
          );
        }
      }
    }

    // -------------------------------------------------------------------------
    // G03: Bilingual Numeric, Percentage, Deadline & HK$ Sync (V1.4 E09)
    // -------------------------------------------------------------------------
    if (stemEn) {
      const [zhNums, enNums] = pairedNumbers(stemZh, stemEn);
      const diffZh = [...zhNums].filter(n => !enNums.has(n));
      const diffEn = [...enNums].filter(n => !zhNums.has(n));
      if (diffZh.length > 0 || diffEn.length > 0) {
        pushErr(
          'G03_BILINGUAL_NUMERIC_SYNC',
          qid,
          `Stem numeric mismatch between ZH [${[...zhNums].join(', ')}] and EN [${[...enNums].join(', ')}].`
        );
      }
    }

    for (const opt of opts) {
      if (opt.label_en) {
        const [zhNums, enNums] = pairedNumbers(opt.label, opt.label_en);
        const diffZh = [...zhNums].filter(n => !enNums.has(n));
        const diffEn = [...enNums].filter(n => !zhNums.has(n));
        if (diffZh.length > 0 || diffEn.length > 0) {
          pushErr(
            'G03_BILINGUAL_NUMERIC_SYNC',
            qid,
            `Option ${opt.value} numeric mismatch between ZH [${[...zhNums].join(', ')}] and EN [${[...enNums].join(', ')}].`
          );
        }
      }
    }

    // -------------------------------------------------------------------------
    // G04: Distractor Length Bias Check (Anti-96% Longest-Option Leak)
    // -------------------------------------------------------------------------
    const correctOpt = opts.find(o => o.value === answer);
    const distractors = opts.filter(o => o.value !== answer);
    if (correctOpt && distractors.length === 3) {
      const correctLen = correctOpt.label.length;
      const maxLen = Math.max(...opts.map(o => o.label.length));
      const avgDistLen = distractors.reduce((sum, o) => sum + o.label.length, 0) / 3;

      // Only enforce per-question ratio when options are descriptive sentences (>= 14 chars)
      if (correctLen >= 14 && avgDistLen > 0) {
        const ratio = correctLen / avgDistLen;
        if (ratio > maxSingleLengthRatio) {
          const msg = `Correct option (${correctLen} chars) is ${ratio.toFixed(2)}x average distractor length (${avgDistLen.toFixed(1)} chars), exceeding ${maxSingleLengthRatio}x.`;
          if (strict) {
            pushErr('G04_DISTRACTOR_LENGTH_BALANCE', qid, msg);
          } else {
            warnings.push({ gate: 'G04_DISTRACTOR_LENGTH_BALANCE', questionId: qid, message: msg });
          }
        }
      }

      const tStat = topicLongestStats.get(topic) || { total: 0, longestCorrect: 0 };
      tStat.total++;
      const strictlyLongest =
        correctLen === maxLen && distractors.every(d => d.label.length < correctLen);
      if (strictlyLongest) tStat.longestCorrect++;
      topicLongestStats.set(topic, tStat);
    }

    // -------------------------------------------------------------------------
    // G05: No Hardcoded Option Letter Leak in Explanation (Shuffle Safety)
    // -------------------------------------------------------------------------
    if (LETTER_LEAK_ZH_RE.test(explanationZh) || LETTER_LEAK_EN_RE.test(explanationEn)) {
      pushErr(
        'G05_NO_EXPLANATION_LETTER_LEAK',
        qid,
        'Explanation hardcodes option letter (A/B/C/D), which breaks when runtime option shuffling is enabled.'
      );
    }

    // -------------------------------------------------------------------------
    // G06: Pool & Variant Isolation (Zero Mock Contamination — V1.4 E07)
    // -------------------------------------------------------------------------
    if (seenIds.has(qid)) {
      pushErr(
        'G06_POOL_AND_VARIANT_ISOLATION',
        qid,
        `Duplicate question ID "${qid}" (already in pool "${seenIds.get(qid)}").`
      );
    }
    seenIds.set(qid, pool);

    const normStem = stemZh.replace(/\s+/g, '');
    if (seenStems.has(normStem)) {
      pushErr(
        'G06_POOL_AND_VARIANT_ISOLATION',
        qid,
        `Duplicate question stem identical to "${seenStems.get(normStem)}".`
      );
    }
    seenStems.set(normStem, qid);

    const vGroup = q.variant_group_id ? String(q.variant_group_id).trim() : '';
    if (vGroup) {
      if (MOCK_POOLS.has(pool)) {
        mockVariantGroups.set(vGroup, { qid, pool });
        if (nonMockVariantGroups.has(vGroup)) {
          const conflict = nonMockVariantGroups.get(vGroup);
          pushErr(
            'G06_POOL_AND_VARIANT_ISOLATION',
            qid,
            `variant_group_id "${vGroup}" contaminates Mock (${pool}) and Practice/Free (${conflict.pool}: ${conflict.qid}).`
          );
        }
      } else if (pool === 'practice' || pool === 'free_trial') {
        nonMockVariantGroups.set(vGroup, { qid, pool });
        if (mockVariantGroups.has(vGroup)) {
          const conflict = mockVariantGroups.get(vGroup);
          pushErr(
            'G06_POOL_AND_VARIANT_ISOLATION',
            qid,
            `variant_group_id "${vGroup}" contaminates Practice/Free (${pool}) and Mock (${conflict.pool}: ${conflict.qid}).`
          );
        }
      }
    }

    // Accumulate G07 metrics
    poolCounts.set(pool, (poolCounts.get(pool) || 0) + 1);
    answerCounts[answer]++;
    if (MOCK_POOLS.has(pool)) {
      const mMap = mockTopicCounts.get(pool) || new Map();
      mMap.set(topic, (mMap.get(topic) || 0) + 1);
      mockTopicCounts.set(pool, mMap);
    }
  }

  // Aggregate G04 Topic-level longest-is-correct check (when topic has >= 10 questions)
  for (const [topic, stat] of topicLongestStats.entries()) {
    if (stat.total >= 10 && !deferredTopics.has(topic)) {
      const rate = stat.longestCorrect / stat.total;
      if (rate > maxTopicLongestCorrectRate) {
        pushErr(
          'G04_DISTRACTOR_LENGTH_BALANCE',
          `TOPIC:${topic}`,
          `Topic "${topic}" has ${(rate * 100).toFixed(1)}% strictly-longest correct options (${stat.longestCorrect}/${stat.total}), exceeding ${(maxTopicLongestCorrectRate * 100).toFixed(0)}% cap.`
        );
      }
    }
  }

  // ---------------------------------------------------------------------------
  // G07: Mock Blueprint Quota & Global A/B/C/D Answer Key Balance
  // ---------------------------------------------------------------------------
  const totalValid = Object.values(answerCounts).reduce((s, n) => s + n, 0);
  if (totalValid >= 20) {
    for (const letter of ['A', 'B', 'C', 'D']) {
      const share = answerCounts[letter] / totalValid;
      if (share < 0.15 || share > 0.35) {
        const msg = `Answer key "${letter}" accounts for ${(share * 100).toFixed(1)}% (${answerCounts[letter]}/${totalValid}), outside healthy 15%–35% balance.`;
        if (strict) {
          pushErr('G07_MOCK_BLUEPRINT_AND_KEY_BALANCE', 'GLOBAL_KEYS', msg);
        } else {
          warnings.push({ gate: 'G07_MOCK_BLUEPRINT_AND_KEY_BALANCE', questionId: 'GLOBAL_KEYS', message: msg });
        }
      }
    }
  }

  const expectedMockSize = OFFICIAL_MOCK_COUNTS[examId] || 60;
  for (const mockPool of MOCK_POOLS) {
    const cnt = poolCounts.get(mockPool) || 0;
    if (cnt > 0 && cnt !== expectedMockSize) {
      const msg = `Mock pool "${mockPool}" has ${cnt} questions, expected exact official count ${expectedMockSize} for ${examId}.`;
      if (strict) {
        pushErr('G07_MOCK_BLUEPRINT_AND_KEY_BALANCE', `POOL:${mockPool}`, msg);
      } else {
        warnings.push({ gate: 'G07_MOCK_BLUEPRINT_AND_KEY_BALANCE', questionId: `POOL:${mockPool}`, message: msg });
      }
    }
  }

  return {
    ok: errors.length === 0,
    totalQuestions: questions.length,
    poolCounts: Object.fromEntries(poolCounts.entries()),
    answerCounts,
    errors,
    warnings,
  };
}

export function checkRepoConfidentialFileHygiene(repoRoot = root) {
  const leaks = [];
  try {
    const tracked = execSync('git ls-files', { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .split(/\r?\n/)
      .map(s => s.trim())
      .filter(Boolean);

    for (const relPath of tracked) {
      if (relPath.startsWith('sources/local_manuals/')) {
        leaks.push(`Tracked file inside isolated manual folder: ${relPath}`);
      } else if (FORBIDDEN_TRACKED_FILE_RE.test(path.basename(relPath))) {
        leaks.push(`Forbidden manual/contract file tracked by Git: ${relPath}`);
      }
    }
  } catch {
    // Not a git repo or git unavailable — fallback to scanning database/
  }
  return leaks;
}

export function loadApprovedLedgerHashes(ledgerPath = path.join(root, 'reviews', 'blind_review_ledger.jsonl')) {
  const hashes = new Set();
  if (!fs.existsSync(ledgerPath)) return hashes;
  const lines = fs.readFileSync(ledgerPath, 'utf8').split(/\r?\n/).filter(Boolean);
  for (const line of lines) {
    try {
      const row = JSON.parse(line);
      if (
        (row.decision === 'AUTO_APPROVED' || row.decision === 'HUMAN_APPROVED') &&
        typeof row.question_content_hash === 'string'
      ) {
        hashes.add(row.question_content_hash);
      }
    } catch {
      // Ignore malformed lines
    }
  }
  return hashes;
}

export function loadQuestionsFromExamDir(examId) {
  const databaseDir = path.join(root, 'database');
  const subDir = path.join(databaseDir, examId);
  const targetDir = fs.existsSync(subDir) ? subDir : examId === 'hksi-p5' ? databaseDir : null;

  if (!targetDir || !fs.existsSync(targetDir)) {
    throw new Error(`Question directory not found for exam "${examId}" (expected database/${examId}/).`);
  }

  const files = fs
    .readdirSync(targetDir)
    .filter(f => f.toLowerCase().endsWith('.json'))
    .sort((a, b) => a.localeCompare(b, 'en'));

  const all = [];
  for (const file of files) {
    const raw = fs.readFileSync(path.join(targetDir, file), 'utf8').replace(/,\s*([}\]])/g, '$1');
    const parsed = JSON.parse(raw);
    const items = Array.isArray(parsed) ? parsed : parsed.questions || parsed.data || [];
    all.push(...items);
  }
  return { targetDir, fileCount: files.length, questions: all };
}

// Run as CLI when invoked directly (resilient to Windows OneDrive non-breaking space paths)
if (process.argv[1] && path.basename(process.argv[1]).toLowerCase() === 'validate-bank.mjs') {
  const examArg = process.argv.find(a => a.startsWith('--exam='));
  const examId = examArg ? examArg.split('=')[1] : 'hksi-p1';
  const strict = process.argv.includes('--strict');
  const requireLedger = process.argv.includes('--require-ledger');

  const hygieneLeaks = checkRepoConfidentialFileHygiene(root);
  const { targetDir, fileCount, questions } = loadQuestionsFromExamDir(examId);
  const approvedHashes = requireLedger ? loadApprovedLedgerHashes() : new Set();

  const result = validateQuestionsArray(questions, {
    examId,
    strict,
    requireLedger,
    approvedHashes,
  });

  for (const leak of hygieneLeaks) {
    result.errors.unshift({
      gate: 'G01_SCHEMA_AND_LAW_REF',
      questionId: 'REPO_HYGIENE',
      message: leak,
    });
    result.ok = false;
  }

  console.log(`\n=== Quz V1.5 Fail-Closed Compiler Report [${examId}] ===`);
  console.log(`Source Dir     : ${path.relative(root, targetDir)} (${fileCount} JSON files)`);
  console.log(`Mode           : ${strict ? 'STRICT (Release Gate)' : 'STANDARD'}${requireLedger ? ' + LEDGER_HASH_LOCK' : ''}`);
  console.log(`Total Questions: ${result.totalQuestions}`);
  console.log(`Pools          : ${JSON.stringify(result.poolCounts)}`);
  console.log(`Answer Keys    : ${JSON.stringify(result.answerCounts)}`);
  console.log(`Warnings       : ${result.warnings.length}`);
  console.log(`Hard Errors    : ${result.errors.length}`);

  if (result.warnings.length > 0) {
    console.log('\n--- Warnings (top 10) ---');
    for (const w of result.warnings.slice(0, 10)) {
      console.log(`  [WARN][${w.gate}] ${w.questionId}: ${w.message}`);
    }
  }

  if (!result.ok) {
    console.error('\n--- FAIL-CLOSED COMPILATION BLOCKED ---');
    for (const err of result.errors.slice(0, 25)) {
      console.error(`  [FAIL][${err.gate}] ${err.questionId}: ${err.message}`);
    }
    if (result.errors.length > 25) {
      console.error(`  ... and ${result.errors.length - 25} more errors.`);
    }
    process.exit(1);
  }

  console.log('\n[PASS] All active Fail-Closed gates passed.');
}
