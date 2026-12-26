/**
 * Multi-Exam Original MCQ Generator Pipeline (HKSI Paper 1/2/6/7/8/11/12)
 *
 * Generates syllabus-aligned, anti-bias original Hong Kong licensing MCQs
 * with balanced A/B/C/D answers and balanced option lengths (+/- 15%) using Gemini API.
 *
 * Usage:
 *   $env:GEMINI_API_KEY="YOUR_KEY"
 *   node scripts/generate-exam-bank.mjs --exam=hksi-p1 --topic="Topic 4" --count=25
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const EXAM_SPECS = {
  'hksi-p1': {
    name: 'HKSI LE Paper 1: Fundamentals of Securities and Futures Regulation',
    topics: [
      'Topic 1: Regulatory Overview of HK Financial Industry (SFC, HKMA, SFO Objectives)',
      'Topic 2: Principles of Relevant HK Law and New Companies Ordinance',
      'Topic 3: Securities and Futures Ordinance (SFO) Overview & Regulated Activities',
      'Topic 4: Licensing and Registration (RO, MIC, Fit & Proper, Substantial Shareholders)',
      'Topic 5: Business Conduct & Client Relations (Client Money, Client Securities, Contract Notes)',
      'Topic 6: Business Operations & Practices (Code of Conduct, Suitability, PI, AMLO)',
      'Topic 7: Participating in Hong Kong Exchanges (SEHK, HKFE, CCASS, Short Selling)',
      'Topic 8: Corporate Finance & SFC Authorized Products (Listing Rules, Takeovers Code, CIS)',
      'Topic 9: Market Misconduct, Unsolicited Calls, ICF & FDRC',
    ],
  },
  'hksi-p2': {
    name: 'HKSI LE Paper 2: Regulation of Securities',
    topics: [
      'Topic 1: Regulatory Framework for Securities Industry',
      'Topic 2: Licensing, Financial Resources Rules (FRR) & Record Keeping',
      'Topic 3: Code of Conduct & Margin Financing Controls',
      'Topic 4: SEHK Trading Rules, Options & Clearing (CCASS)',
      'Topic 5: Market Misconduct & Enforcement for Securities Dealing',
    ],
  },
  'hksi-p6': {
    name: 'HKSI LE Paper 6: Regulation of Asset Management',
    topics: [
      'Topic 1: Regulatory Framework for Asset Management in HK',
      'Topic 2: Fund Manager Code of Conduct (FMCC) & Conflicts of Interest',
      'Topic 3: SFC Handbook for Unit Trusts & Mutual Funds (UT Code)',
      'Topic 4: MPF, OFC, LPF & Private Fund Regulations',
      'Topic 5: Valuation, Liquidity Risk Management, Custody & Climate Risk',
    ],
  },
  'hksi-p7': {
    name: 'HKSI LE Paper 7: Financial Markets',
    topics: [
      'Topic 1: The Global & Hong Kong Financial System',
      'Topic 2: Equity Market & Primary/Secondary Issuance',
      'Topic 3: Debt & Money Markets, Yield & Duration',
      'Topic 4: Foreign Exchange & Derivatives Markets',
      'Topic 5: Financial Risk Management & Market Players',
    ],
  },
  'hksi-p8': {
    name: 'HKSI LE Paper 8: Securities',
    topics: [
      'Topic 1: Overview of HK Securities Industry & Stock Market Structure',
      'Topic 2: Equity Valuation, Financial Statement Analysis & Ratios',
      'Topic 3: Debt Securities, Structured Products & ETFs',
      'Topic 4: Trading, Clearing, Settlement & Corporate Actions',
      'Topic 5: Portfolio Construction & Securities Investment Strategies',
    ],
  },
  'hksi-p11': {
    name: 'HKSI LE Paper 11: Corporate Finance',
    topics: [
      'Topic 1: Corporate Finance Advisory & Capital Structure',
      'Topic 2: Business Valuation (DCF, Multiples, WACC, CAPM)',
      'Topic 3: Equity Capital Markets, IPO Pricing & Bookbuilding',
      'Topic 4: Mergers, Acquisitions, LBOs & Takeover Defences',
      'Topic 5: Corporate Restructuring, Spin-offs & Debt Financing',
    ],
  },
  'hksi-p12': {
    name: 'HKSI LE Paper 12: Asset Management',
    topics: [
      'Topic 1: Investment Process, IPS & Behavioral Finance',
      'Topic 2: Modern Portfolio Theory, CAPM & Factor Models',
      'Topic 3: Equity & Fixed Income Portfolio Management',
      'Topic 4: Alternative Investments, Derivatives & Hedging',
      'Topic 5: Performance Measurement, Attribution & GIPS',
    ],
  },
};

const examArg = process.argv.find(a => a.startsWith('--exam='));
const topicArg = process.argv.find(a => a.startsWith('--topic='));
const countArg = process.argv.find(a => a.startsWith('--count='));

const examId = examArg ? examArg.split('=')[1] : 'hksi-p1';
const topicLabel = topicArg ? topicArg.split('=')[1] : 'Topic 1';
const count = Math.min(Math.max(Number(countArg ? countArg.split('=')[1] : 10), 4), 50);

const spec = EXAM_SPECS[examId];
if (!spec) {
  console.error(`Unsupported examId "${examId}". Supported: ${Object.keys(EXAM_SPECS).join(', ')}`);
  process.exit(1);
}

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('Missing GEMINI_API_KEY. Example:');
  console.error(`  $env:GEMINI_API_KEY="YOUR_KEY"; node scripts/generate-exam-bank.mjs --exam=${examId} --topic="${topicLabel}" --count=${count}`);
  process.exit(1);
}

const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const topicNum = (topicLabel.match(/(\d+)/) || ['1', '1'])[1];
const outDir = path.join(root, 'database', examId);
fs.mkdirSync(outDir, { recursive: true });

const prompt = `You are a licensed Hong Kong SFC Responsible Officer and HKSI exam author.
Create ${count} ORIGINAL Traditional Chinese (Hong Kong terminology: 證監會、聯交所、持牌法團、負責人員、證券及期貨條例) multiple-choice questions for:
Exam: ${spec.name}
Focus Topic: ${topicLabel}
Syllabus Context: ${spec.topics.join(' | ')}

STRICT QUALITY RULES (MUST PASS AUTOMATED QA):
1. Distribute correct answers EVENLY across A, B, C, and D (roughly 25% each).
2. CRITICAL: All 4 options (A, B, C, D) in EVERY question MUST have nearly equal character length (within +/- 15% of each other). Never make the correct option noticeably longer!
3. Every distractor must sound legally formal and plausible (use common exam traps like wrong day counts, wrong thresholds, wrong regulatory bodies).
4. NEVER reference option letters ("A 選項", "選項 B") inside "explanation" because options are shuffled at runtime.
5. Every question MUST include: id (format "T${topicNum}-XXX"), topic ("Topic ${topicNum}"), subtopic, difficulty ("Level 1"|"Level 2"|"Level 3"), question, options ([{value:"A",label:"..."},...]), answer ("A"|"B"|"C"|"D"), explanation, reference (exact HK ordinance/rule + HKSI manual topic).
6. Output ONLY a valid JSON array.`;

console.log(`Generating ${count} anti-bias questions for ${examId} (${topicLabel}) via ${model}...`);

const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.4 },
  }),
});

if (!res.ok) {
  console.error(`Gemini API error (${res.status}):`, await res.text());
  process.exit(1);
}

const data = await res.json();
const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
const generated = JSON.parse(rawText);

const outFile = path.join(outDir, `topic${topicNum}-${Date.now()}.json`);
fs.writeFileSync(outFile, JSON.stringify(generated, null, 2) + '\n', 'utf8');
console.log(`Saved ${generated.length} questions to ${path.relative(root, outFile)}.`);
console.log(`Run QA audit now: node scripts/audit-question-bank.mjs --exam=${examId} --strict`);
