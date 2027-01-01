import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import * as OpenCC from 'opencc-js';
import { getExamMeta, type Lang } from './catalog';
import { getServerSigningSecret } from './entitlements';
import { getKilledQuestionIdsSync } from './kill-switch';

export type QuestionPoolType =
  | 'free_trial'
  | 'practice'
  | 'mock_1'
  | 'mock_2'
  | 'mock_3'
  | 'mock_4'
  | 'reserve';

export interface StoredStatement {
  id: string;
  zhHant: string;
  en: string | null;
}

export interface StoredOption {
  value: 'A' | 'B' | 'C' | 'D';
  label: string;
  labelEn: string | null;
}

export interface StoredQuestion {
  id: string;
  examId: string;
  topic: string;
  subtopic: string;
  difficulty: string;
  poolType: QuestionPoolType;
  questionType: 'simple_mcq' | 'complex_mcq';
  isFreeSample: boolean;
  bundleVersion: string;
  question: string;
  questionEn: string | null;
  statements: StoredStatement[] | null;
  options: StoredOption[];
  answer: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  explanationEn: string | null;
  reference: string;
}

export interface PublicStatement {
  id: string;
  zhHant: string;
  zhHans: string;
  en: string | null;
}

export interface PublicOption {
  value: 'A' | 'B' | 'C' | 'D';
  label: string;      // Current requested lang (backward-compatible)
  labelHant: string;
  labelHans: string;
  labelEn: string | null;
}

// Public question returned to the browser — STRICTLY NO answer / is_true / explanation / reference!
export interface PublicQuizQuestion {
  position: number;
  questionId: string;
  topic: string;
  subtopic: string;
  difficulty: string;
  questionType: 'simple_mcq' | 'complex_mcq';
  question: string;      // Current requested lang (backward-compatible)
  questionHant: string;
  questionHans: string;
  questionEn: string | null;
  statements: PublicStatement[] | null;
  options: PublicOption[];
}

export interface SessionItemSnapshot {
  questionHant: string;
  questionEn: string | null;
  options: Record<'A' | 'B' | 'C' | 'D', { zhHant: string; en: string | null }>;
  explanationHant: string;
  explanationEn: string | null;
  reference: string;
}

export interface ServerSessionItem {
  position: number;
  questionId: string;
  topic: string;
  subtopic: string;
  difficulty: string;
  optionMap: Record<'A' | 'B' | 'C' | 'D', 'A' | 'B' | 'C' | 'D'>;
  correctDisplayKey: 'A' | 'B' | 'C' | 'D';
  selectedDisplayKey: 'A' | 'B' | 'C' | 'D' | null;
  isCorrect: boolean | null;
  isFlagged: boolean;
  snapshot: SessionItemSnapshot;
}

export interface ServerQuizSession {
  sessionId: string;
  examId: string;
  mode: 'practice' | 'exam_sim';
  mockPool: string | null;
  bundleVersion: string;
  lang: Lang;
  isEntitled: boolean;
  durationMinutes: number | null;
  startedAt: string;
  expiresAt: string | null;
  completedAt: string | null;
  items: ServerSessionItem[];
}

const MOCK_POOLS = new Set<QuestionPoolType>(['mock_1', 'mock_2', 'mock_3', 'mock_4']);

const PAPER1_STARTER_SAMPLES: Omit<
  StoredQuestion,
  'examId' | 'isFreeSample' | 'poolType' | 'questionType' | 'bundleVersion' | 'statements'
>[] = [
  {
    id: 'P1-001',
    topic: 'Topic 1',
    subtopic: 'SFC Statutory Objectives (SFO s.4)',
    difficulty: 'Level 1',
    question: '根據《證券及期貨條例》（SFO）第 4 條，下列哪一項屬於證監會（SFC）的法定監管目標？',
    questionEn: 'Under section 4 of the Securities and Futures Ordinance (SFO), which of the following is a statutory regulatory objective of the SFC?',
    options: [
      {
        value: 'A',
        label: '維持和促進證券期貨業的公平性、效率、競爭力、透明度及秩序良好，並為投資大眾提供保障。',
        labelEn: 'To maintain and promote the fairness, efficiency, competitiveness, transparency and orderliness of the securities and futures industry, and to provide protection for the investing public.',
      },
      {
        value: 'B',
        label: '為所有在香港聯合交易所掛牌的上市公司提供股價下跌保險與最低回報擔保。',
        labelEn: 'To provide share price decline insurance and minimum return guarantees for all companies listed on the Stock Exchange of Hong Kong.',
      },
      {
        value: 'C',
        label: '直接制定香港銀行體系的基準存貸款利率及外匯聯繫匯率政策。',
        labelEn: 'To directly set benchmark deposit and lending interest rates and manage the Linked Exchange Rate System for the Hong Kong banking sector.',
      },
      {
        value: 'D',
        label: '代表零售投資者向破產上市公司董事會自動提起集體刑事檢控。',
        labelEn: 'To automatically bring class-action criminal prosecutions on behalf of retail investors against the boards of insolvent listed companies.',
      },
    ],
    answer: 'A',
    explanation: 'SFO 第 4 條列明證監會六大法定監管目標，包括維持市場公平效率透明度、促進公眾了解、保障投資大眾、減少罪行與失當行為、減低系統性風險及協助財政司司長維持金融穩定。',
    explanationEn: 'Section 4 of the SFO sets out six regulatory objectives of the SFC: maintaining market fairness/efficiency/transparency, promoting public understanding, protecting the investing public, minimizing crime and misconduct, reducing systemic risks, and assisting the Financial Secretary in maintaining financial stability.',
    reference: 'SFO s.4',
  },
  {
    id: 'P1-002',
    topic: 'Topic 3',
    subtopic: 'Licensing Regime - Regulated Activities',
    difficulty: 'Level 2',
    question: '某香港法團擬經營全權委託管理客戶的股票及債券投資組合業務（不涉及任何保險合約）。根據 SFO 附表 5，該法團必須向證監會申請哪一類受規管活動牌照？',
    questionEn: 'A Hong Kong corporation plans to provide discretionary portfolio management of equities and bonds for clients (involving no insurance contracts). Under Schedule 5 to the SFO, which regulated activity licence must it apply for?',
    options: [
      { value: 'A', label: '第 1 類（證券交易）受規管活動牌照即可涵蓋獨立全權委託資產管理。', labelEn: 'Type 1 (Dealing in Securities) regulated activity licence alone covers standalone discretionary asset management.' },
      { value: 'B', label: '第 9 類（提供資產管理）受規管活動牌照。', labelEn: 'Type 9 (Asset Management) regulated activity licence.' },
      { value: 'C', label: '第 6 類（就機構融資提供意見）受規管活動牌照。', labelEn: 'Type 6 (Advising on Corporate Finance) regulated activity licence.' },
      { value: 'D', label: '第 8 類（提供證券保證金融資）受規管活動牌照。', labelEn: 'Type 8 (Securities Margin Financing) regulated activity licence.' },
    ],
    answer: 'B',
    explanation: '依據 SFO 附表 5，為另一人提供管理證券或期貨合約投資組合的服務屬於第 9 類受規管活動（提供資產管理）。',
    explanationEn: 'Under Schedule 5 to the SFO, managing a portfolio of securities or futures contracts for another person on a discretionary basis constitutes Type 9 (Asset Management) regulated activity.',
    reference: 'SFO Schedule 5',
  },
  {
    id: 'P1-003',
    topic: 'Topic 5',
    subtopic: 'Client Money Rules (Cap. 571I)',
    difficulty: 'Level 2',
    question: '根據《證券及期貨（客戶款項）規則》，持牌法團在香港收取或持有屬於客戶的款項時，一般須於收取款項後的多少個營業日內存入獨立帳戶（Segregated Account）？',
    questionEn: 'Under the Securities and Futures (Client Money) Rules, within how many business days after receiving client money in Hong Kong must a licensed corporation generally pay it into a segregated account?',
    options: [
      { value: 'A', label: '1 個營業日內', labelEn: 'Within 1 business day' },
      { value: 'B', label: '3 個營業日內', labelEn: 'Within 3 business days' },
      { value: 'C', label: '5 個營業日內', labelEn: 'Within 5 business days' },
      { value: 'D', label: '7 個公曆日內', labelEn: 'Within 7 calendar days' },
    ],
    answer: 'A',
    explanation: '根據《證券及期貨（客戶款項）規則》第 4(4) 條，持牌法團須於收取客戶款項後的 1 個營業日內，將有關款項存入於香港認可財務機構開立的獨立信託帳戶。',
    explanationEn: 'Under section 4(4) of the Securities and Futures (Client Money) Rules (Cap. 571I), a licensed corporation must pay client money received in Hong Kong into a segregated trust account within one business day.',
    reference: 'Securities and Futures (Client Money) Rules (Cap. 571I) s.4(4)',
  },
];

const globalForQuiz = globalThis as unknown as {
  __quzBankCache?: Map<string, StoredQuestion[]>;
  __quzSessions?: Map<string, ServerQuizSession>;
  __quzToHans?: (input: string) => string;
};

function getToHansConverter(): (input: string) => string {
  if (!globalForQuiz.__quzToHans) {
    globalForQuiz.__quzToHans = OpenCC.Converter({ from: 'hk', to: 'cn' });
  }
  return globalForQuiz.__quzToHans;
}

export function toSimplifiedText(text: string): string {
  try {
    return getToHansConverter()(text);
  } catch {
    return text;
  }
}

export function localizeText(text: string, lang: Lang, enText?: string | null): string {
  if (lang === 'en' && enText && enText.trim()) {
    return enText.trim();
  }
  if (lang === 'zh-Hans') {
    return toSimplifiedText(text);
  }
  return text;
}

function resolveDatabaseRoot(): string {
  const candidates = [
    path.resolve(process.cwd(), '..', 'database'),
    path.resolve(process.cwd(), 'database'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  return candidates[0];
}

function isQuestionKilled(examId: string, questionId: string, killedIds: Set<string>): boolean {
  return killedIds.has(questionId) || killedIds.has(`${examId}:${questionId}`);
}

export function loadExamBank(examId: string): StoredQuestion[] {
  if (!globalForQuiz.__quzBankCache) {
    globalForQuiz.__quzBankCache = new Map();
  }

  // Local JSON replacements do not invalidate Next's long-lived development process.
  const cache = process.env.NODE_ENV === 'development' ? null : globalForQuiz.__quzBankCache;
  let baseQuestions = cache?.get(examId);

  if (!baseQuestions) {
    const dbRoot = resolveDatabaseRoot();
    const examSubDir = path.join(dbRoot, examId);
    let targetDir: string | null = null;
    if (fs.existsSync(examSubDir)) {
      targetDir = examSubDir;
    }

    if (targetDir) {
      const files = fs
        .readdirSync(targetDir)
        .filter(name => name.toLowerCase().endsWith('.json') && !name.startsWith('_'))
        .sort((a, b) => a.localeCompare(b, 'en'));

      const raw: Omit<StoredQuestion, 'examId' | 'isFreeSample' | 'poolType'>[] = [];
      const explicitPools: (QuestionPoolType | null)[] = [];

      for (const file of files) {
        const content = fs.readFileSync(path.join(targetDir, file), 'utf8').replace(/,\s*([}\]])/g, '$1');
        const parsed = JSON.parse(content);
        const arr = Array.isArray(parsed) ? parsed : parsed.questions || parsed.data || [];

        for (const q of arr) {
          const opts: StoredOption[] = (
            Array.isArray(q.options)
              ? q.options
              : Object.entries(q.options || {}).map(([value, label]) => ({ value, label }))
          ).map((o: { value: string; label: string; label_en?: string }) => ({
            value: String(o.value) as 'A' | 'B' | 'C' | 'D',
            label: String(o.label),
            labelEn: o.label_en ? String(o.label_en) : null,
          }));

          const statements: StoredStatement[] | null = Array.isArray(q.statements)
            ? q.statements.map((s: { id?: string; statement_id?: string; zh_hant?: string; label?: string; en?: string }) => ({
                id: String(s.id || s.statement_id || ''),
                zhHant: String(s.zh_hant || s.label || ''),
                en: s.en ? String(s.en) : null,
              }))
            : null;

          explicitPools.push(q.pool_type ? (String(q.pool_type) as QuestionPoolType) : null);

          raw.push({
            id: String(q.id),
            topic: String(q.topic || 'Topic 1'),
            subtopic: String(q.subtopic || 'General'),
            difficulty: String(q.difficulty || 'Level 2'),
            questionType: statements ? 'complex_mcq' : 'simple_mcq',
            bundleVersion: String(q.bundle_version || 'p1-v1.5.0'),
            question: String(q.question),
            questionEn: q.question_en ? String(q.question_en) : null,
            statements,
            options: opts,
            answer: String(q.answer) as 'A' | 'B' | 'C' | 'D',
            explanation: String(q.explanation || ''),
            explanationEn: q.explanation_en ? String(q.explanation_en) : null,
            reference: String(q.reference || ''),
          });
        }
      }

      const freeLimit = getExamMeta(examId)?.freeSampleLimit ?? 30;
      const byTopic = new Map<string, typeof raw>();
      for (const q of raw) {
        const list = byTopic.get(q.topic) || [];
        list.push(q);
        byTopic.set(q.topic, list);
      }
      const autoFreeIds = new Set<string>();
      for (const [, list] of byTopic.entries()) {
        const quota = Math.max(1, Math.round((list.length / (raw.length || 1)) * freeLimit));
        for (const q of list.slice(0, quota)) {
          if (autoFreeIds.size < freeLimit) autoFreeIds.add(q.id);
        }
      }

      baseQuestions = raw.map((q, idx) => {
        const explicit = explicitPools[idx];
        const isFree = explicit ? explicit === 'free_trial' : autoFreeIds.has(q.id);
        const poolType: QuestionPoolType = explicit || (isFree ? 'free_trial' : 'practice');
        return {
          ...q,
          examId,
          poolType,
          isFreeSample: isFree,
        };
      });
    } else if (examId === 'hksi-p1') {
      baseQuestions = PAPER1_STARTER_SAMPLES.map(q => ({
        ...q,
        examId,
        poolType: 'free_trial',
        questionType: 'simple_mcq',
        bundleVersion: 'p1-v1.5.0',
        statements: null,
        isFreeSample: true,
      }));
    } else {
      baseQuestions = [];
    }

    cache?.set(examId, baseQuestions);
  }

  // Filter out any emergency killed questions dynamically (INV-04 <=15s TTL)
  const killedIds = getKilledQuestionIdsSync();
  if (killedIds.size === 0) {
    return baseQuestions.filter(q => q.poolType !== 'reserve');
  }
  return baseQuestions.filter(
    q => q.poolType !== 'reserve' && !isQuestionKilled(examId, q.id, killedIds)
  );
}

export function clearQuizBankCacheForTests(): void {
  globalForQuiz.__quzBankCache?.clear();
  globalForQuiz.__quzSessions?.clear();
}

// Only reviewed free samples may appear outside a graded session.
export function catalogSample(examId: string, bank: StoredQuestion[]) {
  const id = examId === 'hksi-p1' ? 'P1-T9-001' : examId === 'hksi-p5' ? 'P5-T2-094' : null;
  const q = bank.find(item => item.examId === examId && item.id === id);
  if (!q?.isFreeSample || q.poolType !== 'free_trial' || q.questionType !== 'simple_mcq' ||
      q.options.length !== 4 || !q.questionEn || q.options.some(o => !o.labelEn)) return null;

  const localized = (text: string, en: string | null) => ({
    'zh-Hant': text, 'zh-Hans': toSimplifiedText(text), en: en || text,
  });
  return {
    prompt: localized(q.question, q.questionEn),
    choices: q.options.map(o => localized(o.label, o.labelEn)),
  };
}

export function getExamBankSummary(examId: string, bank = loadExamBank(examId)): {
  totalQuestions: number;
  freeQuestions: number;
  mockPools: string[];
  topics: { name: string; count: number }[];
  difficulties: string[];
} {
  const topicMap = new Map<string, number>();
  const diffSet = new Set<string>();
  const mockPoolSet = new Set<string>();
  let freeQuestions = 0;

  for (const q of bank) {
    if (q.isFreeSample || q.poolType === 'free_trial') freeQuestions++;
    if (MOCK_POOLS.has(q.poolType)) mockPoolSet.add(q.poolType);
    topicMap.set(q.topic, (topicMap.get(q.topic) || 0) + 1);
    diffSet.add(q.difficulty);
  }

  const topics = [...topicMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))
    .map(([name, count]) => ({ name, count }));

  return {
    totalQuestions: bank.length,
    freeQuestions,
    mockPools: [...mockPoolSet].sort(),
    topics,
    difficulties: [...diffSet].sort(),
  };
}

function cryptoShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getSessionStore(): Map<string, ServerQuizSession> {
  if (!globalForQuiz.__quzSessions) {
    globalForQuiz.__quzSessions = new Map();
  }
  return globalForQuiz.__quzSessions;
}

interface CompactSessionItemTuple {
  id: string;
  ord: string;
  t: string;
  st: string;
  df: string;
  ans: 'A' | 'B' | 'C' | 'D';
  snap?: SessionItemSnapshot;
}

interface CompactSessionToken {
  id: string;
  e: string;
  m: 'p' | 'x';
  mp: string | null;
  bv: string;
  l: Lang;
  en: boolean;
  d: number | null;
  s: string;
  exp: string | null;
  q: CompactSessionItemTuple[];
}

function getSessionCipherKey(): Buffer {
  const secret = getServerSigningSecret();
  return crypto.createHash('sha256').update(`quz-session-v1.5:${secret}`).digest();
}

function encodeSessionToken(session: ServerQuizSession): string {
  // Include immutable snapshot inside encrypted token for exam_sim (INV-05 across cold starts)
  const includeSnapshot = session.mode === 'exam_sim' && session.items.length <= 65;
  const compact: CompactSessionToken = {
    id: session.sessionId,
    e: session.examId,
    m: session.mode === 'exam_sim' ? 'x' : 'p',
    mp: session.mockPool,
    bv: session.bundleVersion,
    l: session.lang,
    en: session.isEntitled,
    d: session.durationMinutes,
    s: session.startedAt,
    exp: session.expiresAt,
    q: session.items.map(item => ({
      id: item.questionId,
      ord: `${item.optionMap.A}${item.optionMap.B}${item.optionMap.C}${item.optionMap.D}`,
      t: item.topic,
      st: item.subtopic,
      df: item.difficulty,
      ans: item.correctDisplayKey,
      snap: includeSnapshot ? item.snapshot : undefined,
    })),
  };
  const deflated = zlib.deflateRawSync(Buffer.from(JSON.stringify(compact), 'utf8'));
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getSessionCipherKey(), iv);
  const encrypted = Buffer.concat([cipher.update(deflated), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v15.${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

function resolveSession(sessionId: string): ServerQuizSession {
  const cached = getSessionStore().get(sessionId);
  if (cached) return cached;

  if (!sessionId.startsWith('v15.')) {
    throw new Error('Session not found or expired');
  }

  const parts = sessionId.split('.');
  if (parts.length !== 4) {
    throw new Error('Invalid session token');
  }

  try {
    const iv = Buffer.from(parts[1], 'base64url');
    const tag = Buffer.from(parts[2], 'base64url');
    const encrypted = Buffer.from(parts[3], 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getSessionCipherKey(), iv);
    decipher.setAuthTag(tag);
    const deflated = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    const compact = JSON.parse(zlib.inflateRawSync(deflated).toString('utf8')) as CompactSessionToken;

    const bank = loadExamBank(compact.e);
    const bankMap = new Map(bank.map(q => [q.id, q]));

    const items: ServerSessionItem[] = compact.q.map((tuple, position) => {
      const q = bankMap.get(tuple.id);
      const optionMap = {
        A: (tuple.ord[0] || 'A') as 'A' | 'B' | 'C' | 'D',
        B: (tuple.ord[1] || 'B') as 'A' | 'B' | 'C' | 'D',
        C: (tuple.ord[2] || 'C') as 'A' | 'B' | 'C' | 'D',
        D: (tuple.ord[3] || 'D') as 'A' | 'B' | 'C' | 'D',
      };

      const fallbackOpts = {} as Record<'A' | 'B' | 'C' | 'D', { zhHant: string; en: string | null }>;
      for (const k of ['A', 'B', 'C', 'D'] as const) {
        const found = q?.options.find(o => o.value === k);
        fallbackOpts[k] = { zhHant: found?.label || '', en: found?.labelEn || null };
      }

      const snapshot: SessionItemSnapshot = tuple.snap || {
        questionHant: q?.question || '',
        questionEn: q?.questionEn || null,
        options: fallbackOpts,
        explanationHant: q?.explanation || '',
        explanationEn: q?.explanationEn || null,
        reference: q?.reference || '',
      };

      return {
        position,
        questionId: tuple.id,
        topic: tuple.t,
        subtopic: tuple.st,
        difficulty: tuple.df,
        optionMap,
        correctDisplayKey: tuple.ans,
        selectedDisplayKey: null,
        isCorrect: null,
        isFlagged: false,
        snapshot,
      };
    });

    const reconstructed: ServerQuizSession = {
      sessionId,
      examId: compact.e,
      mode: compact.m === 'x' ? 'exam_sim' : 'practice',
      mockPool: compact.mp,
      bundleVersion: compact.bv,
      lang: compact.l,
      isEntitled: compact.en,
      durationMinutes: compact.d,
      startedAt: compact.s,
      expiresAt: compact.exp,
      completedAt: null,
      items,
    };

    getSessionStore().set(sessionId, reconstructed);
    return reconstructed;
  } catch {
    throw new Error('Session not found or expired');
  }
}

export function createQuizSession(params: {
  examId: string;
  mode: 'practice' | 'exam_sim';
  mockPool?: string;
  onlyQuestionIds?: string[];
  reviewOrder?: string[];
  roundIds?: string[];
  count: number;
  topic?: string;
  difficulty?: string;
  lang: Lang;
  isEntitled: boolean;
}): {
  sessionId: string;
  examId: string;
  mode: 'practice' | 'exam_sim';
  mockPool: string | null;
  bundleVersion: string;
  durationMinutes: number | null;
  startedAt: string;
  expiresAt: string | null;
  poolStats: { accessibleCount: number; totalBankCount: number; isEntitled: boolean };
  questions: PublicQuizQuestion[];
  newRound?: boolean;
} {
  const meta = getExamMeta(params.examId);
  if (!meta) throw new Error('Unknown exam ID');

  const fullBank = loadExamBank(params.examId);
  if (fullBank.length === 0) {
    throw new Error('Exam question bank is currently being prepared');
  }

  // Enforce server-side paywall: non-entitled users ONLY access free_trial / isFreeSample
  const accessiblePool = params.isEntitled
    ? fullBank
    : fullBank.filter(q => q.isFreeSample || q.poolType === 'free_trial');

  let filtered = accessiblePool;

  if (params.mode === 'practice') {
    // Practice mode NEVER leaks isolated Mock Exam questions when non-mock questions exist
    filtered = filtered.filter(q => !MOCK_POOLS.has(q.poolType));

    if (params.onlyQuestionIds && params.onlyQuestionIds.length > 0) {
      const idSet = new Set(params.onlyQuestionIds);
      filtered = filtered.filter(q => idSet.has(q.id));
    }
    if (params.topic && params.topic !== 'all') {
      filtered = filtered.filter(q => q.topic === params.topic);
    }
    if (params.difficulty && params.difficulty !== 'all') {
      filtered = filtered.filter(q => q.difficulty === params.difficulty);
    }
  } else if (params.mode === 'exam_sim' && params.mockPool && params.isEntitled) {
    const mockDedicated = filtered.filter(q => q.poolType === params.mockPool);
    if (mockDedicated.length > 0) {
      filtered = mockDedicated;
    }
  }

  if (filtered.length === 0) {
    throw new Error('No questions match the selected filters in your accessible pool');
  }

  const requestedCount =
    params.mode === 'exam_sim'
      ? Math.min(meta.examQuestionCount, filtered.length)
      : Math.min(Math.max(1, params.count), params.isEntitled ? 100 : 20, filtered.length);

  const round = params.mode === 'practice' && !params.onlyQuestionIds ? params.roundIds : undefined;
  const seen = new Set(round);
  const remaining = round ? filtered.filter(q => !seen.has(q.id)) : filtered;
  const newRound = !remaining.length;
  const candidates = cryptoShuffle(newRound ? filtered : remaining);
  if (params.mode === 'practice' && !params.onlyQuestionIds && params.reviewOrder?.length) {
    // Rank only the already accessible pool. Unattempted questions retain their random order.
    const rank = new Map(params.reviewOrder.map((id, i) => [id, i]));
    candidates.sort((a, b) => (rank.get(a.id) ?? -1) - (rank.get(b.id) ?? -1));
  }
  if (newRound && candidates.length > 1 && candidates[0].id === round?.at(-1)) {
    candidates.push(candidates.shift()!);
  }
  const selected = candidates.slice(0, round ? 20 : requestedCount);
  const letters: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];

  const serverItems: ServerSessionItem[] = [];
  const publicQuestions: PublicQuizQuestion[] = [];
  const bundleVersion = selected[0]?.bundleVersion || 'p1-v1.5.0';

  selected.forEach((q, position) => {
    const shuffledOpts = cryptoShuffle(q.options);
    const optionMap = {} as Record<'A' | 'B' | 'C' | 'D', 'A' | 'B' | 'C' | 'D'>;
    const canonicalOptsSnap = {} as Record<'A' | 'B' | 'C' | 'D', { zhHant: string; en: string | null }>;
    for (const orig of q.options) {
      canonicalOptsSnap[orig.value] = { zhHant: orig.label, en: orig.labelEn };
    }

    let correctDisplayKey: 'A' | 'B' | 'C' | 'D' = 'A';

    const displayOptions: PublicOption[] = shuffledOpts.map((opt, idx) => {
      const displayKey = letters[idx];
      optionMap[displayKey] = opt.value;
      if (opt.value === q.answer) correctDisplayKey = displayKey;
      return {
        value: displayKey,
        label: localizeText(opt.label, params.lang, opt.labelEn),
        labelHant: opt.label,
        labelHans: toSimplifiedText(opt.label),
        labelEn: opt.labelEn,
      };
    });

    serverItems.push({
      position,
      questionId: q.id,
      topic: q.topic,
      subtopic: q.subtopic,
      difficulty: q.difficulty,
      optionMap,
      correctDisplayKey,
      selectedDisplayKey: null,
      isCorrect: null,
      isFlagged: false,
      snapshot: {
        questionHant: q.question,
        questionEn: q.questionEn,
        options: canonicalOptsSnap,
        explanationHant: q.explanation,
        explanationEn: q.explanationEn,
        reference: q.reference,
      },
    });

    const publicStatements: PublicStatement[] | null = q.statements
      ? q.statements.map(s => ({
          id: s.id,
          zhHant: s.zhHant,
          zhHans: toSimplifiedText(s.zhHant),
          en: s.en,
        }))
      : null;

    // STRICT ANTI-LEAK (INV-01): Zero answer / is_true / explanation / reference fields!
    publicQuestions.push({
      position,
      questionId: q.id,
      topic: q.topic,
      subtopic: q.subtopic,
      difficulty: q.difficulty,
      questionType: q.questionType,
      question: localizeText(q.question, params.lang, q.questionEn),
      questionHant: q.question,
      questionHans: toSimplifiedText(q.question),
      questionEn: q.questionEn,
      statements: publicStatements,
      options: displayOptions,
    });
  });

  const rawId = crypto.randomUUID();
  const startedMs = Date.now();
  const startedAt = new Date(startedMs).toISOString();
  const durationMinutes = params.mode === 'exam_sim' ? meta.examDurationMinutes : null;
  const expiresAt =
    durationMinutes !== null ? new Date(startedMs + durationMinutes * 60_000).toISOString() : null;

  const sessionObj: ServerQuizSession = {
    sessionId: rawId,
    examId: params.examId,
    mode: params.mode,
    mockPool: params.mockPool || null,
    bundleVersion,
    lang: params.lang,
    isEntitled: params.isEntitled,
    durationMinutes,
    startedAt,
    expiresAt,
    completedAt: null,
    items: serverItems,
  };

  const sessionId = encodeSessionToken(sessionObj);
  sessionObj.sessionId = sessionId;
  getSessionStore().set(sessionId, sessionObj);

  return {
    sessionId,
    examId: params.examId,
    mode: params.mode,
    mockPool: sessionObj.mockPool,
    bundleVersion,
    durationMinutes,
    startedAt,
    expiresAt,
    poolStats: {
      accessibleCount: accessiblePool.length,
      totalBankCount: fullBank.length,
      isEntitled: params.isEntitled,
    },
    questions: publicQuestions,
    ...(round && { newRound }),
  };
}

export function gradeSessionAnswer(params: {
  sessionId: string;
  questionId: string;
  selectedDisplayKey: 'A' | 'B' | 'C' | 'D';
  lang?: Lang;
}): {
  recorded: boolean;
  reveal: boolean;
  isCorrect?: boolean;
  correctDisplayKey?: 'A' | 'B' | 'C' | 'D';
  explanation?: string;
  reference?: string;
} {
  const session = resolveSession(params.sessionId);

  const item = session.items.find(i => i.questionId === params.questionId);
  if (!item) throw new Error('Question not in session');

  item.selectedDisplayKey = params.selectedDisplayKey;
  item.isCorrect = params.selectedDisplayKey === item.correctDisplayKey;

  // In 1:1 Exam Simulator mode, record silently and do NOT reveal answer until finish! (INV-01)
  if (session.mode === 'exam_sim') {
    return { recorded: true, reveal: false };
  }

  const lang = params.lang || session.lang;

  return {
    recorded: true,
    reveal: true,
    isCorrect: item.isCorrect,
    correctDisplayKey: item.correctDisplayKey,
    explanation: localizeText(item.snapshot.explanationHant, lang, item.snapshot.explanationEn),
    reference: item.snapshot.reference,
  };
}

export function finishQuizSession(params: {
  sessionId: string;
  lang?: Lang;
  answers?: Record<string, string>;
}) {
  const session = resolveSession(params.sessionId);

  if (params.answers && typeof params.answers === 'object') {
    for (const item of session.items) {
      const submitted = params.answers[item.questionId];
      if (submitted && ['A', 'B', 'C', 'D'].includes(submitted.toUpperCase())) {
        const key = submitted.toUpperCase() as 'A' | 'B' | 'C' | 'D';
        item.selectedDisplayKey = key;
        item.isCorrect = key === item.correctDisplayKey;
      }
    }
  }

  const meta = getExamMeta(session.examId);
  const passScorePct = meta?.passScorePct ?? 70;
  const lang = params.lang || session.lang;

  session.completedAt = new Date().toISOString();

  let correctCount = 0;
  let answeredCount = 0;
  let skippedCount = 0;

  const topicStats = new Map<string, { topic: string; total: number; correct: number }>();
  const reviews: {
    position: number;
    questionId: string;
    topic: string;
    question: string;
    selectedDisplayKey: string | null;
    selectedLabel: string | null;
    correctDisplayKey: 'A' | 'B' | 'C' | 'D';
    correctLabel: string;
    isCorrect: boolean;
    explanation: string;
    reference: string;
  }[] = [];

  for (const item of session.items) {
    // Use immutable session snapshot (INV-05: immune to subsequent question edits or kills!)
    const snap = item.snapshot;
    const stat = topicStats.get(item.topic) || { topic: item.topic, total: 0, correct: 0 };
    stat.total++;

    if (item.selectedDisplayKey) {
      answeredCount++;
      if (item.isCorrect) {
        correctCount++;
        stat.correct++;
      }
    } else {
      skippedCount++;
    }
    topicStats.set(item.topic, stat);

    if (item.isCorrect !== true) {
      const canonicalCorrect = item.optionMap[item.correctDisplayKey];
      const canonicalSelected = item.selectedDisplayKey ? item.optionMap[item.selectedDisplayKey] : null;
      const correctSnap = snap.options[canonicalCorrect];
      const selectedSnap = canonicalSelected ? snap.options[canonicalSelected] : null;

      reviews.push({
        position: item.position + 1,
        questionId: item.questionId,
        topic: item.topic,
        question: localizeText(snap.questionHant, lang, snap.questionEn),
        selectedDisplayKey: item.selectedDisplayKey,
        selectedLabel: selectedSnap ? localizeText(selectedSnap.zhHant, lang, selectedSnap.en) : null,
        correctDisplayKey: item.correctDisplayKey,
        correctLabel: correctSnap ? localizeText(correctSnap.zhHant, lang, correctSnap.en) : '',
        isCorrect: false,
        explanation: localizeText(snap.explanationHant, lang, snap.explanationEn),
        reference: snap.reference,
      });
    }
  }

  const totalQuestions = session.items.length;
  const accuracyPct = Math.round((correctCount / (totalQuestions || 1)) * 100);
  const passed = accuracyPct >= passScorePct;

  const topicBreakdown = [...topicStats.values()]
    .sort((a, b) => a.topic.localeCompare(b.topic, undefined, { numeric: true }))
    .map(t => ({
      topic: t.topic,
      correct: t.correct,
      total: t.total,
      accuracyPct: Math.round((t.correct / (t.total || 1)) * 100),
    }));

  return {
    sessionId: session.sessionId,
    examId: session.examId,
    mode: session.mode,
    bundleVersion: session.bundleVersion,
    totalQuestions,
    answeredCount,
    correctCount,
    wrongCount: answeredCount - correctCount,
    skippedCount,
    accuracyPct,
    passScorePct,
    passed,
    topicBreakdown,
    reviews,
    isEntitled: session.isEntitled,
  };
}
