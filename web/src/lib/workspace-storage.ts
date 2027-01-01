import type { PublicQuizQuestion } from './quiz-engine';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface ReviewItem {
  position: number;
  questionId: string;
  topic: string;
  question: string;
  selectedDisplayKey: string | null;
  selectedLabel: string | null;
  correctDisplayKey: 'A' | 'B' | 'C' | 'D';
  correctLabel: string;
  explanation: string;
  reference: string;
}

export interface TopicBreakdownItem {
  topic: string;
  correct: number;
  total: number;
  accuracyPct: number;
}

export interface FinishSummary {
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  accuracyPct: number;
  passScorePct: number;
  passed: boolean;
  bundleVersion?: string;
  topicBreakdown: TopicBreakdownItem[];
  reviews: ReviewItem[];
}

export interface QuestionLocalStat {
  attempts: number;
  wrong: number;
  streakCorrect: number;
  inMistakeBook: boolean;
  topic?: string;
  questionPreview?: string;
  updatedAt?: string;
}

export type QuizSubMode = 'topic_practice' | 'mistake_review' | 'exam_sim';

export interface QuizHistoryEntry {
  id: string;
  examId: string;
  completedAt: string;
  mode: 'practice' | 'exam_sim';
  subMode: QuizSubMode;
  label: string;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  accuracyPct: number;
  passScorePct: number;
  passed: boolean;
  bundleVersion?: string;
  topicBreakdown: TopicBreakdownItem[];
  wrongReviews: ReviewItem[];
  skippedReviews: ReviewItem[];
}

export interface MistakeBookEntry {
  questionId: string;
  topic: string;
  questionPreview: string;
  attempts: number;
  wrong: number;
  streakCorrect: number;
  updatedAt: string;
}

const MAX_HISTORY_ENTRIES = 50;

export interface PracticeBatch {
  sessionId: string;
  questions: PublicQuizQuestion[];
  newRound?: boolean;
  accessUntil?: string | null;
}

export interface PracticeFeedback {
  isCorrect: boolean;
  correctDisplayKey: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  reference: string;
}

export interface PracticeStream {
  topic: string;
  difficulty: string;
  lastActive?: number;
  offset: number;
  split: number;
  previousId?: string;
  roundIds: string[];
  next?: PracticeBatch;
  feedback: Record<string, PracticeFeedback>;
  legacy: string[];
  summary: FinishSummary;
}

export interface PersistedSessionState {
  stream?: PracticeStream;
  version: 1;
  sessionId: string;
  mode: 'practice' | 'exam_sim';
  subMode?: QuizSubMode;
  sessionLabel?: string;
  expiresAt: string | null;
  startedAt?: string | null;
  questions: PublicQuizQuestion[];
  idx: number;
  selectedMap: Record<string, 'A' | 'B' | 'C' | 'D'>;
  strikethroughMap: Record<string, ('A' | 'B' | 'C' | 'D')[]>;
  flaggedIds: string[];
  pendingQueue: { questionId: string; displayKey: 'A' | 'B' | 'C' | 'D' }[];
}

const lastPaperKey = 'quz_last_paper';

export function rememberPaper(id: string) {
  try { localStorage.setItem(lastPaperKey, id); } catch { /* Private browsing */ }
}

export function lastPaper() {
  try { return localStorage.getItem(lastPaperKey) || ''; } catch { return ''; }
}

export function activeSessionKey(examId: string) {
  return 'quz_v15_active_session_' + examId;
}

export function readActiveSession(examId: string): PersistedSessionState | null {
  try {
    const key = activeSessionKey(examId);
    return parseActiveSession(localStorage.getItem(key)) ?? parseActiveSession(localStorage.getItem(key + '_stream'));
  } catch {
    return null;
  }
}

export function parseActiveSession(raw: string | null): PersistedSessionState | null {
  try {
    const saved = JSON.parse(raw || 'null');
    if (saved?.version !== 1 || typeof saved.sessionId !== 'string' || !saved.sessionId ||
        !['practice', 'exam_sim'].includes(saved.mode) ||
        !Array.isArray(saved.questions) || !Number.isInteger(saved.idx) ||
        saved.idx < 0 || saved.idx >= saved.questions.length ||
        !saved.questions.every((q: { questionId?: string; options?: unknown }) =>
          q?.questionId && Array.isArray(q.options)) ||
        !saved.selectedMap || typeof saved.selectedMap !== 'object' ||
        (saved.flaggedIds != null && !Array.isArray(saved.flaggedIds)) ||
        (saved.pendingQueue != null && !Array.isArray(saved.pendingQueue)) ||
        (saved.mode === 'exam_sim' && !saved.expiresAt) ||
        (saved.expiresAt !== null && !(Date.parse(saved.expiresAt) > Date.now()))) return null;
    const s = saved.stream;
    if (s && (saved.mode !== 'practice' || !Number.isSafeInteger(s.offset) || s.offset < 0 ||
        !Number.isInteger(s.split) || s.split < 0 || s.split >= saved.questions.length ||
        (s.split && !s.previousId) || !Array.isArray(s.roundIds) || !Array.isArray(s.legacy) ||
        !s.feedback || !Array.isArray(s.summary?.topicBreakdown) || !Array.isArray(s.summary?.reviews) ||
        !Array.isArray(saved.flaggedIds) || !saved.strikethroughMap ||
        Object.keys(saved.selectedMap).some(k => !Number.isSafeInteger(+k) || String(+k) !== k ||
          +k < s.offset || +k >= s.offset + saved.questions.length || !/^[ABCD]$/.test(saved.selectedMap[k])) ||
        (s.next && (!s.next.sessionId || !Array.isArray(s.next.questions) || !s.next.questions.length ||
          !s.next.questions.every((q: PublicQuizQuestion) => q?.questionId && Array.isArray(q.options)))))) return null;
    return saved;
  } catch {
    return null;
  }
}

export function getStatsStorageKey(examId: string): string {
  return `quz_v15_question_stats_${examId}`;
}

export function getHistoryStorageKey(examId: string): string {
  return `quz_v15_quiz_history_${examId}`;
}

/**
 * Splits `/api/quiz/finish` reviews into:
 * - `wrongReviews`: answered incorrectly (shown immediately in Result UI)
 * - `skippedReviews`: unanswered questions (hidden by default in Result UI, optional per-question reveal)
 */
export function splitFinishReviews(reviews: ReviewItem[]): {
  wrongReviews: ReviewItem[];
  skippedReviews: ReviewItem[];
} {
  const wrongReviews: ReviewItem[] = [];
  const skippedReviews: ReviewItem[] = [];
  for (const r of reviews) {
    if (r.selectedDisplayKey) {
      wrongReviews.push(r);
    } else {
      skippedReviews.push(r);
    }
  }
  return { wrongReviews, skippedReviews };
}

export function createHistoryEntryFromFinish(params: {
  id?: string;
  examId: string;
  mode: 'practice' | 'exam_sim';
  subMode: QuizSubMode;
  label: string;
  summary: FinishSummary;
  completedAt?: string;
}): QuizHistoryEntry {
  const { wrongReviews, skippedReviews } = splitFinishReviews(params.summary.reviews || []);
  const id =
    params.id ||
    (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `hist_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);

  return {
    id,
    examId: params.examId,
    completedAt: params.completedAt || new Date().toISOString(),
    mode: params.mode,
    subMode: params.subMode,
    label: params.label,
    totalQuestions: params.summary.totalQuestions,
    answeredCount: params.summary.answeredCount,
    correctCount: params.summary.correctCount,
    wrongCount: params.summary.wrongCount,
    skippedCount: params.summary.skippedCount,
    accuracyPct: params.summary.accuracyPct,
    passScorePct: params.summary.passScorePct,
    passed: params.summary.passed,
    bundleVersion: params.summary.bundleVersion,
    topicBreakdown: params.summary.topicBreakdown || [],
    wrongReviews,
    skippedReviews,
  };
}

export function historyEntryToSummary(entry: QuizHistoryEntry): FinishSummary {
  return {
    totalQuestions: entry.totalQuestions,
    answeredCount: entry.answeredCount,
    correctCount: entry.correctCount,
    wrongCount: entry.wrongCount,
    skippedCount: entry.skippedCount,
    accuracyPct: entry.accuracyPct,
    passScorePct: entry.passScorePct,
    passed: entry.passed,
    bundleVersion: entry.bundleVersion,
    topicBreakdown: entry.topicBreakdown,
    reviews: [...entry.wrongReviews, ...entry.skippedReviews].sort((a, b) => a.position - b.position),
  };
}

export function loadQuestionStatsMap(examId: string): Record<string, QuestionLocalStat> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(getStatsStorageKey(examId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, QuestionLocalStat>) : {};
  } catch {
    return {};
  }
}

export function saveQuestionStatsMap(
  examId: string,
  map: Record<string, QuestionLocalStat>
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStatsStorageKey(examId), JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function updateQuestionStatInMap(
  currentMap: Record<string, QuestionLocalStat>,
  params: {
    questionId: string;
    isCorrect: boolean;
    topic?: string;
    questionPreview?: string;
    nowIso?: string;
  }
): {
  nextMap: Record<string, QuestionLocalStat>;
  updatedStat: QuestionLocalStat;
} {
  const prev = currentMap[params.questionId] || {
    attempts: 0,
    wrong: 0,
    streakCorrect: 0,
    inMistakeBook: false,
  };
  const next: QuestionLocalStat = {
    attempts: prev.attempts + 1,
    wrong: params.isCorrect ? prev.wrong : prev.wrong + 1,
    streakCorrect: params.isCorrect ? prev.streakCorrect + 1 : 0,
    inMistakeBook: params.isCorrect ? prev.inMistakeBook && prev.streakCorrect + 1 < 2 : true,
    topic: params.topic || prev.topic,
    questionPreview: params.questionPreview
      ? params.questionPreview.slice(0, 120)
      : prev.questionPreview,
    updatedAt: params.nowIso || new Date().toISOString(),
  };
  return {
    nextMap: { ...currentMap, [params.questionId]: next },
    updatedStat: next,
  };
}

export function practiceReviewOrder(stats: Record<string, QuestionLocalStat>): string[] {
  const lastAttempt = (stat: QuestionLocalStat) => Date.parse(stat.updatedAt ?? '') || 0;
  return Object.entries(stats)
    .filter(([, stat]) => stat?.attempts > 0)
    .sort(([, a], [, b]) => Number(!!b.inMistakeBook) - Number(!!a.inMistakeBook)
      || lastAttempt(a) - lastAttempt(b))
    .map(([id]) => id);
}

export function claimPracticeHint(storage: Pick<Storage, 'getItem' | 'setItem'>, now = Date.now()) {
  const key = 'quz_practice_order_seen';
  const last = Number(storage.getItem(key));
  if (last > 0 && last <= now && now - last < 7 * 86400000) return false;
  storage.setItem(key, String(now));
  return true;
}

export function getMistakeBookEntries(map: Record<string, QuestionLocalStat>): MistakeBookEntry[] {
  return Object.entries(map)
    .filter(([, st]) => st.inMistakeBook)
    .map(([questionId, st]) => ({
      questionId,
      topic: st.topic || '未分類章節',
      questionPreview: st.questionPreview || '',
      attempts: st.attempts,
      wrong: st.wrong,
      streakCorrect: st.streakCorrect,
      updatedAt: st.updatedAt || '',
    }))
    .sort((a, b) => {
      if (b.updatedAt !== a.updatedAt) return b.updatedAt.localeCompare(a.updatedAt);
      return b.wrong - a.wrong;
    });
}

export function getMistakeTopicCounts(entries: MistakeBookEntry[]): { topic: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const e of entries) {
    counts.set(e.topic, (counts.get(e.topic) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))
    .map(([topic, count]) => ({ topic, count }));
}

export function getCumulativeAnsweredCount(map: Record<string, QuestionLocalStat>): number {
  return Object.values(map).reduce((sum, st) => sum + (st.attempts || 0), 0);
}

export function loadQuizHistory(examId: string): QuizHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getHistoryStorageKey(examId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as QuizHistoryEntry[];
  } catch {
    return [];
  }
}

export function saveQuizHistory(examId: string, list: QuizHistoryEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      getHistoryStorageKey(examId),
      JSON.stringify(list.slice(0, MAX_HISTORY_ENTRIES))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function mergeHistoryLists(
  localList: QuizHistoryEntry[],
  remoteList: QuizHistoryEntry[]
): QuizHistoryEntry[] {
  const byId = new Map<string, QuizHistoryEntry>();
  for (const item of [...remoteList, ...localList]) {
    const existing = byId.get(item.id);
    if (!existing || item.completedAt > existing.completedAt) {
      byId.set(item.id, item);
    }
  }
  return [...byId.values()]
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
    .slice(0, MAX_HISTORY_ENTRIES);
}

export function mergeQuestionStatsMaps(
  localMap: Record<string, QuestionLocalStat>,
  remoteMap: Record<string, QuestionLocalStat>
): Record<string, QuestionLocalStat> {
  const merged: Record<string, QuestionLocalStat> = { ...remoteMap };
  for (const [qid, localStat] of Object.entries(localMap)) {
    const remoteStat = merged[qid];
    if (!remoteStat) {
      merged[qid] = localStat;
      continue;
    }
    const localTime = localStat.updatedAt || '';
    const remoteTime = remoteStat.updatedAt || '';
    const pickLocal =
      localTime > remoteTime || (localTime === remoteTime && localStat.attempts >= remoteStat.attempts);
    const newer = pickLocal ? localStat : remoteStat;
    const older = pickLocal ? remoteStat : localStat;
    merged[qid] = {
      attempts: Math.max(localStat.attempts, remoteStat.attempts),
      wrong: Math.max(localStat.wrong, remoteStat.wrong),
      streakCorrect: newer.streakCorrect,
      inMistakeBook: newer.inMistakeBook,
      topic: newer.topic || older.topic,
      questionPreview: newer.questionPreview || older.questionPreview,
      updatedAt: newer.updatedAt || older.updatedAt,
    };
  }
  return merged;
}

export function appendHistoryEntry(
  examId: string,
  entry: QuizHistoryEntry,
  currentList?: QuizHistoryEntry[]
): QuizHistoryEntry[] {
  const base = currentList ?? loadQuizHistory(examId);
  const next = mergeHistoryLists([entry], base);
  saveQuizHistory(examId, next);
  return next;
}

export function removeHistoryEntry(
  examId: string,
  entryId: string,
  currentList?: QuizHistoryEntry[]
): QuizHistoryEntry[] {
  const base = currentList ?? loadQuizHistory(examId);
  const next = base.filter(item => item.id !== entryId);
  saveQuizHistory(examId, next);
  return next;
}

// ============================================================================
// Supabase Cloud Sync (Activated automatically when user is authenticated)
// ============================================================================

interface RemoteHistoryRow {
  id: string;
  exam_id: string;
  mode: 'practice' | 'exam_sim';
  sub_mode: QuizSubMode;
  label: string;
  total_questions: number;
  answered_count: number;
  correct_count: number;
  wrong_count: number;
  skipped_count: number;
  accuracy_pct: number;
  pass_score_pct: number;
  passed: boolean;
  bundle_version: string | null;
  payload: {
    topicBreakdown?: TopicBreakdownItem[];
    wrongReviews?: ReviewItem[];
    skippedReviews?: ReviewItem[];
  } | null;
  completed_at: string;
}

interface RemoteMistakeRow {
  question_id: string;
  attempts: number;
  wrong: number;
  streak_correct: number;
  in_mistake_book: boolean;
  topic: string | null;
  question_preview: string | null;
  updated_at: string;
}

function historyToRemoteRow(userId: string, entry: QuizHistoryEntry) {
  return {
    id: entry.id,
    user_id: userId,
    exam_id: entry.examId,
    mode: entry.mode,
    sub_mode: entry.subMode,
    label: entry.label,
    total_questions: entry.totalQuestions,
    answered_count: entry.answeredCount,
    correct_count: entry.correctCount,
    wrong_count: entry.wrongCount,
    skipped_count: entry.skippedCount,
    accuracy_pct: entry.accuracyPct,
    pass_score_pct: entry.passScorePct,
    passed: entry.passed,
    bundle_version: entry.bundleVersion || null,
    payload: {
      topicBreakdown: entry.topicBreakdown,
      wrongReviews: entry.wrongReviews,
      skippedReviews: entry.skippedReviews,
    },
    completed_at: entry.completedAt,
  };
}

function remoteRowToHistory(row: RemoteHistoryRow): QuizHistoryEntry {
  return {
    id: row.id,
    examId: row.exam_id,
    completedAt: row.completed_at,
    mode: row.mode,
    subMode: row.sub_mode,
    label: row.label,
    totalQuestions: row.total_questions,
    answeredCount: row.answered_count,
    correctCount: row.correct_count,
    wrongCount: row.wrong_count,
    skippedCount: row.skipped_count,
    accuracyPct: row.accuracy_pct,
    passScorePct: row.pass_score_pct,
    passed: row.passed,
    bundleVersion: row.bundle_version || undefined,
    topicBreakdown: row.payload?.topicBreakdown || [],
    wrongReviews: row.payload?.wrongReviews || [],
    skippedReviews: row.payload?.skippedReviews || [],
  };
}

export async function pushHistoryEntryToSupabase(
  sb: SupabaseClient,
  userId: string,
  entry: QuizHistoryEntry
): Promise<boolean> {
  try {
    const { error } = await sb
      .from('user_quiz_history')
      .upsert(historyToRemoteRow(userId, entry), { onConflict: 'user_id,id' });
    return !error;
  } catch {
    return false;
  }
}

export async function deleteHistoryEntryFromSupabase(
  sb: SupabaseClient,
  userId: string,
  entryId: string
): Promise<boolean> {
  try {
    const { error } = await sb
      .from('user_quiz_history')
      .delete()
      .eq('user_id', userId)
      .eq('id', entryId);
    return !error;
  } catch {
    return false;
  }
}

export async function pushMistakeStatsToSupabase(
  sb: SupabaseClient,
  userId: string,
  examId: string,
  items: { questionId: string; stat: QuestionLocalStat }[]
): Promise<boolean> {
  if (items.length === 0) return true;
  try {
    const rows = items.map(({ questionId, stat }) => ({
      user_id: userId,
      exam_id: examId,
      question_id: questionId,
      attempts: stat.attempts,
      wrong: stat.wrong,
      streak_correct: stat.streakCorrect,
      in_mistake_book: stat.inMistakeBook,
      topic: stat.topic || null,
      question_preview: stat.questionPreview || null,
      updated_at: stat.updatedAt || new Date().toISOString(),
    }));
    const { error } = await sb
      .from('user_mistake_book')
      .upsert(rows, { onConflict: 'user_id,exam_id,question_id' });
    return !error;
  } catch {
    return false;
  }
}

/**
 * Bidirectional merge between localStorage and Supabase for an authenticated user.
 * Pulls remote rows, merges with local data, saves locally, and pushes any local-only items up.
 */
export async function syncWorkspaceWithSupabase(
  sb: SupabaseClient,
  userId: string,
  examId: string
): Promise<{
  ok: boolean;
  history: QuizHistoryEntry[];
  statsMap: Record<string, QuestionLocalStat>;
}> {
  const localHistory = loadQuizHistory(examId);
  const localStats = loadQuestionStatsMap(examId);

  try {
    const [histRes, statsRes] = await Promise.all([
      sb
        .from('user_quiz_history')
        .select('*')
        .eq('user_id', userId)
        .eq('exam_id', examId)
        .order('completed_at', { ascending: false })
        .limit(MAX_HISTORY_ENTRIES),
      sb
        .from('user_mistake_book')
        .select('*')
        .eq('user_id', userId)
        .eq('exam_id', examId),
    ]);

    if (histRes.error || statsRes.error) {
      return { ok: false, history: localHistory, statsMap: localStats };
    }

    const remoteHistory = ((histRes.data || []) as RemoteHistoryRow[]).map(remoteRowToHistory);
    const remoteStats: Record<string, QuestionLocalStat> = {};
    for (const row of (statsRes.data || []) as RemoteMistakeRow[]) {
      remoteStats[row.question_id] = {
        attempts: row.attempts,
        wrong: row.wrong,
        streakCorrect: row.streak_correct,
        inMistakeBook: row.in_mistake_book,
        topic: row.topic || undefined,
        questionPreview: row.question_preview || undefined,
        updatedAt: row.updated_at,
      };
    }

    const mergedHistory = mergeHistoryLists(localHistory, remoteHistory);
    const mergedStats = mergeQuestionStatsMaps(localStats, remoteStats);

    saveQuizHistory(examId, mergedHistory);
    saveQuestionStatsMap(examId, mergedStats);

    // Push local-only history items up to Supabase
    const remoteHistIds = new Set(remoteHistory.map(h => h.id));
    const missingRemoteHist = mergedHistory.filter(h => !remoteHistIds.has(h.id));
    if (missingRemoteHist.length > 0) {
      await sb
        .from('user_quiz_history')
        .upsert(
          missingRemoteHist.map(h => historyToRemoteRow(userId, h)),
          { onConflict: 'user_id,id' }
        );
    }

    // Push local stats that are newer or missing remotely
    const statsToPush: { questionId: string; stat: QuestionLocalStat }[] = [];
    for (const [qid, stat] of Object.entries(mergedStats)) {
      const rem = remoteStats[qid];
      if (
        !rem ||
        stat.attempts > rem.attempts ||
        (stat.updatedAt && (!rem.updatedAt || stat.updatedAt > rem.updatedAt))
      ) {
        statsToPush.push({ questionId: qid, stat });
      }
    }
    if (statsToPush.length > 0) {
      await pushMistakeStatsToSupabase(sb, userId, examId, statsToPush);
    }

    return { ok: true, history: mergedHistory, statsMap: mergedStats };
  } catch {
    return { ok: false, history: localHistory, statsMap: localStats };
  }
}
