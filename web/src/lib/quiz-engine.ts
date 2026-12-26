import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import * as OpenCC from 'opencc-js';
import { getExamMeta, Lang } from './catalog';

export interface StoredQuestion {
  id: string;
  examId: string;
  topic: string;
  subtopic: string;
  difficulty: string;
  isFreeSample: boolean;
  question: string;
  options: { value: 'A' | 'B' | 'C' | 'D'; label: string }[];
  answer: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  reference: string;
}

// Public question returned to the browser — STRICTLY NO answer / explanation / reference!
export interface PublicQuizQuestion {
  position: number;
  questionId: string;
  topic: string;
  subtopic: string;
  difficulty: string;
  question: string;
  options: { value: 'A' | 'B' | 'C' | 'D'; label: string }[];
}

export interface ServerSessionItem {
  position: number;
  questionId: string;
  topic: string;
  subtopic: string;
  difficulty: string;
  // Maps display letter (e.g. 'A') -> canonical letter in StoredQuestion (e.g. 'C')
  optionMap: Record<'A' | 'B' | 'C' | 'D', 'A' | 'B' | 'C' | 'D'>;
  correctDisplayKey: 'A' | 'B' | 'C' | 'D';
  selectedDisplayKey: 'A' | 'B' | 'C' | 'D' | null;
  isCorrect: boolean | null;
  isFlagged: boolean;
}

export interface ServerQuizSession {
  sessionId: string;
  examId: string;
  mode: 'practice' | 'exam_sim';
  lang: Lang;
  isEntitled: boolean;
  durationMinutes: number | null;
  startedAt: string;
  completedAt: string | null;
  items: ServerSessionItem[];
}

// Built-in starter preview questions for Paper 1 so multi-exam switching works immediately before full P1 bank is uploaded
const PAPER1_STARTER_SAMPLES: Omit<StoredQuestion, 'examId' | 'isFreeSample'>[] = [
  {
    id: 'P1-001',
    topic: 'Topic 1',
    subtopic: 'SFC Statutory Objectives (SFO s.4)',
    difficulty: 'Level 1',
    question: '根據《證券及期貨條例》（SFO）第 4 條，下列哪一項屬於證監會（SFC）的法定監管目標？',
    options: [
      { value: 'A', label: '維持和促進證券期貨業的公平性、效率、競爭力、透明度及秩序良好，並為投資大眾提供保障。' },
      { value: 'B', label: '為所有在香港聯合交易所掛牌的上市公司提供股價下跌保險與最低回報擔保。' },
      { value: 'C', label: '直接制定香港銀行體系的基準存貸款利率及外匯聯繫匯率政策。' },
      { value: 'D', label: '代表零售投資者向破產上市公司董事會自動提起集體刑事檢控。' },
    ],
    answer: 'A',
    explanation: 'SFO 第 4 條列明證監會六大法定監管目標，包括維持市場公平效率透明度、促進公眾了解、保障投資大眾、減少罪行與失當行為、減低系統性風險及協助財政司司長維持金融穩定。',
    reference: 'SFO s.4; HKSI Paper 1 Study Manual Topic 1',
  },
  {
    id: 'P1-002',
    topic: 'Topic 2',
    subtopic: 'Licensing Regime - Regulated Activities',
    difficulty: 'Level 2',
    question: '某香港法團擬經營全權委託管理客戶的股票及債券投資組合業務（不涉及任何保險合約）。根據 SFO 附表 5，該法團必須向證監會申請哪一類受規管活動牌照？',
    options: [
      { value: 'A', label: '第 1 類（證券交易）牌照即可涵蓋全權委託投資管理業務。' },
      { value: 'B', label: '第 9 類（提供資產管理）受規管活動牌照。' },
      { value: 'C', label: '第 6 類（就機構融資提供意見）受規管活動牌照。' },
      { value: 'D', label: '第 8 類（提供證券保證金融資）受規管活動牌照。' },
    ],
    answer: 'B',
    explanation: '依據 SFO 附表 5，為另一人提供管理證券或期貨合約投資組合的服務屬於第 9 類受規管活動（提供資產管理）。',
    reference: 'SFO Schedule 5; HKSI Paper 1 Study Manual Topic 4',
  },
  {
    id: 'P1-003',
    topic: 'Topic 3',
    subtopic: 'Client Money Rules (Cap. 571I)',
    difficulty: 'Level 2',
    question: '根據《證券及期貨（客戶款項）規則》，持牌法團在香港收取或持有屬於客戶的款項時，一般須於收取款項後的多少個營業日內存入獨立帳戶（Segregated Account）？',
    options: [
      { value: 'A', label: '1 個營業日內' },
      { value: 'B', label: '3 個營業日內' },
      { value: 'C', label: '5 個營業日內' },
      { value: 'D', label: '7 個公曆日內' },
    ],
    answer: 'A',
    explanation: '根據《證券及期貨（客戶款項）規則》第 4(4) 條，持牌法團須於收取客戶款項後的 1 個營業日內，將有關款項存入於香港認可財務機構開立的獨立信託帳戶。',
    reference: 'Securities and Futures (Client Money) Rules s.4(4); HKSI Paper 1 Topic 5',
  },
  {
    id: 'P1-004',
    topic: 'Topic 4',
    subtopic: 'Code of Conduct - KYC & Suitability',
    difficulty: 'Level 2',
    question: '根據證監會《操守準則》第 5.2 段，持牌中介人在向客戶招攬銷售或建議投資產品時，對「合適性責任」（Suitability Obligation）應履行下列哪項要求？',
    options: [
      { value: 'A', label: '只要客戶簽署免責聲明，中介人即可推薦任何高風險複雜衍生產品。' },
      { value: 'B', label: '經考慮中介人所知悉或理應知悉的關於該客戶的資料後，確保有關建議或招攬行為在所有情況下都是合理的。' },
      { value: 'C', label: '僅對年滿 65 歲的長者投資者執行合適性評估，其餘客戶可全面豁免。' },
      { value: 'D', label: '只需確保該產品過去 12 個月錄得正回報即自動符合合適性規定。' },
    ],
    answer: 'B',
    explanation: '《操守準則》第 5.2 段規定，中介人向客戶作出建議或招攬行為時，經考慮客戶的財務狀況、投資經驗及投資目標後，必須確保該建議在所有情況下均屬合理。',
    reference: 'SFC Code of Conduct para 5.2; HKSI Paper 1 Topic 6',
  },
  {
    id: 'P1-005',
    topic: 'Topic 5',
    subtopic: 'AML/CFT - Record Keeping',
    difficulty: 'Level 2',
    question: '根據香港《打擊洗錢及恐怖分子資金籌集條例》（AMLO），持牌金融機構在與客戶的業務關係終止後，必須將該客戶的身份識別及核實紀錄保存至少多少年？',
    options: [
      { value: 'A', label: '2 年' },
      { value: 'B', label: '3 年' },
      { value: 'C', label: '5 年' },
      { value: 'D', label: '10 年' },
    ],
    answer: 'C',
    explanation: '根據 AMLO 附表 2 第 20 條，客戶盡職審查（CDD）文件及業務通訊紀錄須於相關業務關係結束後保存至少 5 年；交易紀錄亦須由交易完成日起保存至少 5 年。',
    reference: 'AMLO Schedule 2 s.20; HKSI Paper 1 Topic 7',
  },
];

// Global server-side caches (persisted across hot reloads in dev)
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

export function localizeText(text: string, lang: Lang): string {
  if (lang === 'zh-Hans') {
    try {
      return getToHansConverter()(text);
    } catch {
      return text;
    }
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

export function loadExamBank(examId: string): StoredQuestion[] {
  if (!globalForQuiz.__quzBankCache) {
    globalForQuiz.__quzBankCache = new Map();
  }
  const cached = globalForQuiz.__quzBankCache.get(examId);
  if (cached) return cached;

  const dbRoot = resolveDatabaseRoot();
  const examSubDir = path.join(dbRoot, examId);
  let targetDir: string | null = null;
  if (fs.existsSync(examSubDir)) {
    targetDir = examSubDir;
  } else if (examId === 'hksi-p5' && fs.existsSync(dbRoot)) {
    targetDir = dbRoot;
  }

  let questions: StoredQuestion[] = [];
  if (targetDir) {
    const files = fs.readdirSync(targetDir)
      .filter(name => name.toLowerCase().endsWith('.json'))
      .sort((a, b) => a.localeCompare(b, 'en'));

    const raw: Omit<StoredQuestion, 'examId' | 'isFreeSample'>[] = [];
    for (const file of files) {
      const content = fs.readFileSync(path.join(targetDir, file), 'utf8').replace(/,\s*([}\]])/g, '$1');
      const parsed = JSON.parse(content);
      const arr = Array.isArray(parsed) ? parsed : (parsed.questions || parsed.data || []);
      for (const q of arr) {
        const opts = (Array.isArray(q.options)
          ? q.options
          : Object.entries(q.options || {}).map(([value, label]) => ({ value, label })))
          .map((o: { value: string; label: string }) => ({
            value: String(o.value) as 'A' | 'B' | 'C' | 'D',
            label: String(o.label),
          }));
        raw.push({
          id: String(q.id),
          topic: String(q.topic || 'Topic 1'),
          subtopic: String(q.subtopic || 'General'),
          difficulty: String(q.difficulty || 'Level 2'),
          question: String(q.question),
          options: opts,
          answer: String(q.answer) as 'A' | 'B' | 'C' | 'D',
          explanation: String(q.explanation || ''),
          reference: String(q.reference || ''),
        });
      }
    }

    // Mark 60 proportional questions as free samples across topics
    const freeLimit = getExamMeta(examId)?.freeSampleLimit ?? 60;
    const byTopic = new Map<string, typeof raw>();
    for (const q of raw) {
      const list = byTopic.get(q.topic) || [];
      list.push(q);
      byTopic.set(q.topic, list);
    }
    const freeIds = new Set<string>();
    for (const [, list] of byTopic.entries()) {
      const quota = Math.max(1, Math.round((list.length / (raw.length || 1)) * freeLimit));
      for (const q of list.slice(0, quota)) {
        if (freeIds.size < freeLimit) freeIds.add(q.id);
      }
    }

    questions = raw.map(q => ({
      ...q,
      examId,
      isFreeSample: freeIds.has(q.id),
    }));
  } else if (examId === 'hksi-p1') {
    questions = PAPER1_STARTER_SAMPLES.map(q => ({
      ...q,
      examId,
      isFreeSample: true,
    }));
  }

  globalForQuiz.__quzBankCache.set(examId, questions);
  return questions;
}

export function getExamBankSummary(examId: string): {
  totalQuestions: number;
  freeQuestions: number;
  topics: { name: string; count: number }[];
  difficulties: string[];
} {
  const bank = loadExamBank(examId);
  const topicMap = new Map<string, number>();
  const diffSet = new Set<string>();
  let freeQuestions = 0;

  for (const q of bank) {
    if (q.isFreeSample) freeQuestions++;
    topicMap.set(q.topic, (topicMap.get(q.topic) || 0) + 1);
    diffSet.add(q.difficulty);
  }

  const topics = [...topicMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))
    .map(([name, count]) => ({ name, count }));

  return {
    totalQuestions: bank.length,
    freeQuestions,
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

interface CompactSessionToken {
  id: string;
  e: string;
  m: 'p' | 'x';
  l: Lang;
  en: boolean;
  d: number | null;
  s: string;
  q: [string, string][];
}

function getSessionCipherKey(): Buffer {
  const secret =
    process.env.ENTITLEMENT_SIGNING_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'quz-local-demo-signing-secret-change-in-production';
  return crypto.createHash('sha256').update(`quz-session-v1:${secret}`).digest();
}

function encodeSessionToken(session: ServerQuizSession): string {
  const compact: CompactSessionToken = {
    id: session.sessionId,
    e: session.examId,
    m: session.mode === 'exam_sim' ? 'x' : 'p',
    l: session.lang,
    en: session.isEntitled,
    d: session.durationMinutes,
    s: session.startedAt,
    q: session.items.map(item => [
      item.questionId,
      `${item.optionMap.A}${item.optionMap.B}${item.optionMap.C}${item.optionMap.D}`,
    ]),
  };
  const deflated = zlib.deflateRawSync(Buffer.from(JSON.stringify(compact), 'utf8'));
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getSessionCipherKey(), iv);
  const encrypted = Buffer.concat([cipher.update(deflated), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

function resolveSession(sessionId: string): ServerQuizSession {
  const cached = getSessionStore().get(sessionId);
  if (cached) return cached;

  if (!sessionId.startsWith('v1.')) {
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
    const letters: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];

    const items: ServerSessionItem[] = compact.q.map(([questionId, order], position) => {
      const q = bankMap.get(questionId);
      const optionMap = {
        A: (order[0] || 'A') as 'A' | 'B' | 'C' | 'D',
        B: (order[1] || 'B') as 'A' | 'B' | 'C' | 'D',
        C: (order[2] || 'C') as 'A' | 'B' | 'C' | 'D',
        D: (order[3] || 'D') as 'A' | 'B' | 'C' | 'D',
      };
      const correctDisplayKey = letters.find(k => optionMap[k] === q?.answer) || 'A';
      return {
        position,
        questionId,
        topic: q?.topic || 'Topic 1',
        subtopic: q?.subtopic || 'General',
        difficulty: q?.difficulty || 'Level 2',
        optionMap,
        correctDisplayKey,
        selectedDisplayKey: null,
        isCorrect: null,
        isFlagged: false,
      };
    });

    const reconstructed: ServerQuizSession = {
      sessionId,
      examId: compact.e,
      mode: compact.m === 'x' ? 'exam_sim' : 'practice',
      lang: compact.l,
      isEntitled: compact.en,
      durationMinutes: compact.d,
      startedAt: compact.s,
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
  count: number;
  topic?: string;
  difficulty?: string;
  lang: Lang;
  isEntitled: boolean;
}): {
  sessionId: string;
  examId: string;
  mode: 'practice' | 'exam_sim';
  durationMinutes: number | null;
  startedAt: string;
  poolStats: { accessibleCount: number; totalBankCount: number; isEntitled: boolean };
  questions: PublicQuizQuestion[];
} {
  const meta = getExamMeta(params.examId);
  if (!meta) throw new Error('Unknown exam ID');

  const fullBank = loadExamBank(params.examId);
  if (fullBank.length === 0) {
    throw new Error('Exam question bank is currently being prepared');
  }

  // Enforce server-side paywall: non-entitled users ONLY access isFreeSample pool
  const accessiblePool = params.isEntitled ? fullBank : fullBank.filter(q => q.isFreeSample);
  let filtered = accessiblePool;
  if (params.topic && params.topic !== 'all') {
    filtered = filtered.filter(q => q.topic === params.topic);
  }
  if (params.difficulty && params.difficulty !== 'all') {
    filtered = filtered.filter(q => q.difficulty === params.difficulty);
  }
  if (filtered.length === 0) {
    throw new Error('No questions match the selected filters in your accessible pool');
  }

  const requestedCount = params.mode === 'exam_sim'
    ? Math.min(meta.examQuestionCount, filtered.length)
    : Math.min(Math.max(1, params.count), params.isEntitled ? 100 : 20, filtered.length);

  const selected = cryptoShuffle(filtered).slice(0, requestedCount);
  const letters: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];

  const serverItems: ServerSessionItem[] = [];
  const publicQuestions: PublicQuizQuestion[] = [];

  selected.forEach((q, position) => {
    const shuffledOpts = cryptoShuffle(q.options);
    const optionMap = {} as Record<'A' | 'B' | 'C' | 'D', 'A' | 'B' | 'C' | 'D'>;
    let correctDisplayKey: 'A' | 'B' | 'C' | 'D' = 'A';

    const displayOptions = shuffledOpts.map((opt, idx) => {
      const displayKey = letters[idx];
      optionMap[displayKey] = opt.value;
      if (opt.value === q.answer) correctDisplayKey = displayKey;
      return {
        value: displayKey,
        label: localizeText(opt.label, params.lang),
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
    });

    // STRICT ANTI-LEAK: Only stem, metadata, and shuffled display options are returned!
    publicQuestions.push({
      position,
      questionId: q.id,
      topic: q.topic,
      subtopic: q.subtopic,
      difficulty: q.difficulty,
      question: localizeText(q.question, params.lang),
      options: displayOptions,
    });
  });

  const rawId = crypto.randomUUID();
  const startedAt = new Date().toISOString();
  const durationMinutes = params.mode === 'exam_sim' ? meta.examDurationMinutes : null;

  const sessionObj: ServerQuizSession = {
    sessionId: rawId,
    examId: params.examId,
    mode: params.mode,
    lang: params.lang,
    isEntitled: params.isEntitled,
    durationMinutes,
    startedAt,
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
    durationMinutes,
    startedAt,
    poolStats: {
      accessibleCount: accessiblePool.length,
      totalBankCount: fullBank.length,
      isEntitled: params.isEntitled,
    },
    questions: publicQuestions,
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

  // In 1:1 Exam Simulator mode, record silently and do NOT reveal answer until finish!
  if (session.mode === 'exam_sim') {
    return { recorded: true, reveal: false };
  }

  const bank = loadExamBank(session.examId);
  const fullQuestion = bank.find(q => q.id === item.questionId);
  const lang = params.lang || session.lang;

  return {
    recorded: true,
    reveal: true,
    isCorrect: item.isCorrect,
    correctDisplayKey: item.correctDisplayKey,
    explanation: localizeText(fullQuestion?.explanation || '', lang),
    reference: fullQuestion?.reference || '',
  };
}

export function finishQuizSession(params: {
  sessionId: string;
  lang?: Lang;
  answers?: Record<string, string>;
}) {
  const session = resolveSession(params.sessionId);

  // Merge client-submitted display choices so finish works cleanly across cold Serverless instances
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
  const bank = loadExamBank(session.examId);
  const bankMap = new Map(bank.map(q => [q.id, q]));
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
    const q = bankMap.get(item.questionId);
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

    if (q && item.isCorrect !== true) {
      const canonicalCorrect = item.optionMap[item.correctDisplayKey];
      const canonicalSelected = item.selectedDisplayKey ? item.optionMap[item.selectedDisplayKey] : null;
      const correctOpt = q.options.find(o => o.value === canonicalCorrect);
      const selectedOpt = canonicalSelected ? q.options.find(o => o.value === canonicalSelected) : null;

      reviews.push({
        position: item.position + 1,
        questionId: item.questionId,
        topic: item.topic,
        question: localizeText(q.question, lang),
        selectedDisplayKey: item.selectedDisplayKey,
        selectedLabel: selectedOpt ? localizeText(selectedOpt.label, lang) : null,
        correctDisplayKey: item.correctDisplayKey,
        correctLabel: correctOpt ? localizeText(correctOpt.label, lang) : '',
        isCorrect: false,
        explanation: localizeText(q.explanation, lang),
        reference: q.reference,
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
