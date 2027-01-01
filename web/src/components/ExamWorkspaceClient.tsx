'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import ContinuousPractice from './ContinuousPractice';
import { openStream, type Stream } from '@/lib/practice-stream';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  BookOpenCheck,
  Calculator,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  Download,
  Eye,
  EyeOff,
  FileText,
  Flag,
  History,
  KeyRound,
  Languages,
  Lock,
  LogIn,
  MessageSquareWarning,
  Play,
  RotateCcw,
  ShieldCheck,
  Slash,
  Trash2,
  Unlock,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { ExamMeta, Lang } from '@/lib/catalog';
import { syncDocumentLang, UI_COPY } from '@/lib/i18n';
import type { PublicOption, PublicQuizQuestion, PublicStatement } from '@/lib/quiz-engine';
import { enrolmentOpen, passCopy } from '@/lib/campaign';
import { watchAccess, getBrowserAuthHeaders, getSupabaseBrowser } from '@/lib/supabase-browser';
import { downloadDiagnosticScorePoster } from '@/lib/score-poster';
import {
  activeSessionKey,
  claimPracticeHint,
  practiceReviewOrder,
  readActiveSession,
  appendHistoryEntry,
  createHistoryEntryFromFinish,
  deleteHistoryEntryFromSupabase,
  getCumulativeAnsweredCount,
  getMistakeBookEntries,
  getMistakeTopicCounts,
  historyEntryToSummary,
  loadQuestionStatsMap,
  loadQuizHistory,
  pushHistoryEntryToSupabase,
  pushMistakeStatsToSupabase,
  removeHistoryEntry,
  saveQuestionStatsMap,
  splitFinishReviews,
  syncWorkspaceWithSupabase,
  updateQuestionStatInMap,
  type PersistedSessionState,
  type FinishSummary,
  type QuestionLocalStat,
  type QuizHistoryEntry,
  type QuizSubMode,
} from '@/lib/workspace-storage';
import AuthModal from './AuthModal';
import ScientificCalculator from './ScientificCalculator';
import ThemeSwitcher from './ThemeSwitcher';

interface Props {
  exam: ExamMeta;
  initialLang: Lang;
  totalQuestions: number;
  freeQuestions: number;
  mockPools: string[];
  topics: { name: string; count: number }[];
  difficulties: string[];
  initialEntitled: boolean;
}

interface AnswerFeedback {
  isCorrect: boolean;
  correctDisplayKey: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  reference: string;
}

type LobbyTab = 'practice' | 'exam_sim' | 'mistakes' | 'history';

function PracticeNote({ hint, note }: { hint: string; note: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [showHint, setShowHint] = useState(false);
  useEffect(() => {
    if (!ref.current || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || entry.intersectionRatio < 0.5) return;
      observer.disconnect();
      try {
        setShowHint(claimPracticeHint(window.localStorage));
      } catch { /* Skip the reminder when storage is disabled. */ }
    }, { threshold: 0.5 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return <p ref={ref} className="flex items-start gap-2 text-sm leading-relaxed text-ink-secondary">
    <ShieldCheck className="mt-1 size-4 shrink-0 text-jade" aria-hidden="true" />
    {showHint ? hint : note}
  </p>;
}

export default function ExamWorkspaceClient({
  exam,
  initialLang,
  totalQuestions,
  freeQuestions,
  mockPools,
  topics,
  difficulties,
  initialEntitled,
}: Props) {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>(initialLang);
  const [bilingualCompare, setBilingualCompare] = useState(false);
  const [isEntitled, setIsEntitled] = useState(initialEntitled);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'local' | 'syncing' | 'synced' | 'error'>('local');

  const [stage, setStage] = useState<'lobby' | 'quiz' | 'stream' | 'result'>('lobby');
  const [lobbyTab, setLobbyTab] = useState<LobbyTab>('practice');
  const [isOffline, setIsOffline] = useState(false);

  // Lobby settings (decoupled per tab)
  const [mode, setMode] = useState<'practice' | 'exam_sim'>('practice');
  const [activeSubMode, setActiveSubMode] = useState<QuizSubMode>('topic_practice');
  const [activeSessionLabel, setActiveSessionLabel] = useState<string>('日常主題刷題');
  const [selectedMockPool, setSelectedMockPool] = useState<string>(mockPools[0] || 'auto');
  const [topic, setTopic] = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [stream, setStream] = useState<Stream | null>(null);
  const [mistakeTopicFilter, setMistakeTopicFilter] = useState('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Persistent local + cloud-synced workspace data
  const [statsMap, setStatsMap] = useState<Record<string, QuestionLocalStat>>({});
  const [historyList, setHistoryList] = useState<QuizHistoryEntry[]>([]);
  const [restorableSession, setRestorableSession] = useState<PersistedSessionState | null>(null);

  // Compact redeem drawer state
  const [showRedeemForm, setShowRedeemForm] = useState(false);
  const [redeemInput, setRedeemInput] = useState('');
  const [redeemNote, setRedeemNote] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Active session state (STRICT INV-01: ZERO correct answers exist in client state until graded!)
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [questions, setQuestions] = useState<PublicQuizQuestion[]>([]);
  const [idx, setIdx] = useState(0);
  const [selectedMap, setSelectedMap] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [strikethroughMap, setStrikethroughMap] = useState<Record<string, ('A' | 'B' | 'C' | 'D')[]>>({});
  const [feedbackMap, setFeedbackMap] = useState<Record<string, AnswerFeedback>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [pendingQueue, setPendingQueue] = useState<{ questionId: string; displayKey: 'A' | 'B' | 'C' | 'D' }[]>([]);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const [freeUntil, setFreeUntil] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const pass = passCopy[lang];
  const copy = UI_COPY[lang];
  const t = copy.workspace;

  useEffect(() => {
    syncDocumentLang(lang);
  }, [lang]);

  useEffect(() => {
    if (!submitConfirmOpen && !exitConfirmOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !loading) {
        setSubmitConfirmOpen(false);
        setExitConfirmOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [submitConfirmOpen, exitConfirmOpen, loading]);

  // Result stage state (Scheme B: skipped answers hidden by default, per-question manual reveal)
  const [summary, setSummary] = useState<FinishSummary | null>(null);
  const [resultMeta, setResultMeta] = useState<{
    label: string;
    completedAt: string;
    fromHistory: boolean;
  } | null>(null);
  const [resultTab, setResultTab] = useState<'wrong' | 'skipped'>('wrong');
  const [revealedSkippedIds, setRevealedSkippedIds] = useState<Set<string>>(new Set());

  // Precompiled statutory breakdown state (zero live LLM cost)
  const [breakdownLoading, setBreakdownLoading] = useState(false);
  const [breakdownMap, setBreakdownMap] = useState<Record<string, string>>({});

  // Question issue / error feedback modal state (reason & detail both optional)
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<string>('');
  const [reportDetail, setReportDetail] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportedIds, setReportedIds] = useState<Set<string>>(new Set());

  const sessionStorageKey = activeSessionKey(exam.id);

  // Derived mistake book & progress metrics
  const mistakeEntries = useMemo(() => getMistakeBookEntries(statsMap), [statsMap]);
  const mistakeTopics = useMemo(() => getMistakeTopicCounts(mistakeEntries), [mistakeEntries]);
  const filteredMistakeEntries = useMemo(
    () =>
      mistakeTopicFilter === 'all'
        ? mistakeEntries
        : mistakeEntries.filter(e => e.topic === mistakeTopicFilter),
    [mistakeEntries, mistakeTopicFilter]
  );
  const cumulativeAnswered = useMemo(() => getCumulativeAnsweredCount(statsMap), [statsMap]);

  const { wrongReviews, skippedReviews } = useMemo(
    () => splitFinishReviews(summary?.reviews || []),
    [summary]
  );

  // Sync auth userId, cross-tab entitlement changes, and Supabase cloud workspace sync
  useEffect(() => {
    const sb = getSupabaseBrowser();
    let cancelled = false;

    const runCloudSync = async (uid: string) => {
      if (!sb) return;
      setSyncStatus('syncing');
      const res = await syncWorkspaceWithSupabase(sb, uid, exam.id);
      if (cancelled) return;
      setHistoryList(res.history);
      setStatsMap(res.statsMap);
      setSyncStatus(res.ok ? 'synced' : 'error');
    };

    if (sb) {
      sb.auth.getSession().then(({ data }) => {
        if (cancelled) return;
        const user = data.session?.user;
        if (user?.id) {
          setUserId(user.id);
          setUserEmail(user.email || null);
          void runCloudSync(user.id);
        }
      });

      const {
        data: { subscription },
      } = sb.auth.onAuthStateChange((_event, session) => {
        if (cancelled) return;
        const user = session?.user;
        if (user?.id) {
          setUserId(user.id);
          setUserEmail(user.email || null);
          void runCloudSync(user.id);
        } else {
          setUserId(null);
          setUserEmail(null);
          setSyncStatus('local');
        }
      });

      return () => {
        cancelled = true;
        subscription.unsubscribe();
      };
    }

    return () => {
      cancelled = true;
    };
  }, [exam.id]);

  useEffect(() => watchAccess(data => {
    const unlocked = data.hasAllAccess || data.unlockedExams.includes(exam.id);
    setIsEntitled(unlocked);
    setFreeUntil(data.freeUntil);
    setExpired(data.passExpired);
  }), [exam.id]);

  // Load local mistake notebook, quiz history, and any interrupted session on mount
  useEffect(() => {
    setIsOffline(typeof navigator !== 'undefined' ? !navigator.onLine : false);
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    setStatsMap(loadQuestionStatsMap(exam.id));
    setHistoryList(loadQuizHistory(exam.id));

    const target = new URLSearchParams(window.location.search).get('view');
    if (target === 'exam_sim' || target === 'mistakes' || target === 'history') setLobbyTab(target);
    const saved = readActiveSession(exam.id);
    setRestorableSession(saved);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [exam.id, sessionStorageKey]);

  useEffect(() => {
    if (restorableSession && (isEntitled || restorableSession.mode === 'practice') && new URLSearchParams(window.location.search).get('view') === 'resume') {
      window.history.replaceState(window.history.state, '', window.location.pathname + '?lang=' + lang);
      restoreSavedSession(restorableSession);
      setRestorableSession(null);
    }
  }, [isEntitled, restorableSession]);

  // Persist active session state continuously for MTR offline / accidental tab refresh recovery
  useEffect(() => {
    if (stage !== 'quiz' || !sessionId || questions.length === 0) return;
    try {
      const snapshot: PersistedSessionState = {
        version: 1,
        sessionId,
        mode,
        subMode: activeSubMode,
        sessionLabel: activeSessionLabel,
        expiresAt,
        startedAt,
        questions,
        idx,
        selectedMap,
        strikethroughMap,
        flaggedIds: [...flagged],
        pendingQueue,
      };
      localStorage.setItem(sessionStorageKey, JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota warnings
    }
  }, [
    stage,
    sessionId,
    mode,
    activeSubMode,
    activeSessionLabel,
    expiresAt,
    startedAt,
    questions,
    idx,
    selectedMap,
    strikethroughMap,
    flagged,
    pendingQueue,
    sessionStorageKey,
  ]);

  // Flush queued answers automatically once MTR signal / network reconnects
  useEffect(() => {
    if (isOffline || pendingQueue.length === 0 || !sessionId) return;
    const queueCopy = [...pendingQueue];
    setPendingQueue([]);
    void (async () => {
      for (const item of queueCopy) {
        try {
          const res = await fetch('/api/quiz/answer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              sessionId,
              questionId: item.questionId,
              selectedDisplayKey: item.displayKey,
              lang,
            }),
          });
          const data = await res.json();
          if (res.ok && data.reveal) {
            const qObj = questions.find(q => q.questionId === item.questionId);
            recordQuestionStat(item.questionId, Boolean(data.isCorrect), qObj?.topic, qObj?.questionHant);
            setFeedbackMap(prev => ({
              ...prev,
              [item.questionId]: {
                isCorrect: data.isCorrect,
                correctDisplayKey: data.correctDisplayKey,
                explanation: data.explanation,
                reference: data.reference,
              },
            }));
          }
        } catch {
          setPendingQueue(prev => [...prev, item]);
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOffline, pendingQueue, sessionId, lang]);

  // Server-authoritative countdown timer (immune to tab sleep drift)
  useEffect(() => {
    if (stage !== 'quiz' || !expiresAt) return;
    const tick = () => {
      const remaining = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        void finishQuiz();
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, expiresAt]);

  // Elapsed stopwatch for untimed practice sessions
  useEffect(() => {
    if (stage !== 'quiz' || expiresAt || !startedAt) return;
    const tick = () => {
      const elapsed = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
      setElapsedSeconds(elapsed);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [stage, expiresAt, startedAt]);

  // Close floating calculator whenever leaving quiz stage
  useEffect(() => {
    if (stage !== 'quiz' && stage !== 'stream') {
      setCalculatorOpen(false);
    }
  }, [stage]);

  function recordQuestionStat(
    questionId: string,
    isCorrect: boolean,
    qTopic?: string,
    questionPreview?: string,
    skipCloudPush = false
  ): QuestionLocalStat {
    const current = loadQuestionStatsMap(exam.id);
    const { nextMap, updatedStat } = updateQuestionStatInMap(current, {
      questionId,
      isCorrect,
      topic: qTopic,
      questionPreview,
    });
    saveQuestionStatsMap(exam.id, nextMap);
    setStatsMap(nextMap);

    if (!skipCloudPush && userId) {
      const sb = getSupabaseBrowser();
      if (sb) {
        void pushMistakeStatsToSupabase(sb, userId, exam.id, [{ questionId, stat: updatedStat }]);
      }
    }
    return updatedStat;
  }

  function restoreSavedSession(restorableSession: PersistedSessionState | null) {
    if (!restorableSession) return;
    if (restorableSession.mode === 'practice' && (!restorableSession.subMode || restorableSession.subMode === 'topic_practice')) {
      beginPractice(openStream(restorableSession, exam.passScorePct));
      return;
    }
    setSessionId(restorableSession.sessionId);
    setMode(restorableSession.mode);
    setActiveSubMode(
      restorableSession.subMode ||
        (restorableSession.mode === 'exam_sim' ? 'exam_sim' : 'topic_practice')
    );
    setActiveSessionLabel(
      restorableSession.sessionLabel ||
        (restorableSession.mode === 'exam_sim' ? '1:1 仿真機考' : '日常主題刷題')
    );
    setExpiresAt(restorableSession.expiresAt);
    const restoredStart = restorableSession.startedAt || new Date().toISOString();
    setStartedAt(restoredStart);
    setElapsedSeconds(
      Math.max(0, Math.floor((Date.now() - new Date(restoredStart).getTime()) / 1000))
    );
    setQuestions(restorableSession.questions);
    setIdx(restorableSession.idx);
    setSelectedMap(restorableSession.selectedMap);
    setStrikethroughMap(restorableSession.strikethroughMap || {});
    setFlagged(new Set(restorableSession.flaggedIds || []));
    setPendingQueue(restorableSession.pendingQueue || []);
    setFeedbackMap({});
    setSummary(null);
    setResultMeta(null);
    if (restorableSession.expiresAt) {
      setSecondsLeft(
        Math.max(0, Math.floor((new Date(restorableSession.expiresAt).getTime() - Date.now()) / 1000))
      );
    } else {
      setSecondsLeft(null);
    }
    setRestorableSession(null);
    setStage('quiz');
  }

  function discardSavedSession() {
    if (typeof window !== 'undefined' && !window.confirm(t.discardConfirmMsg)) return;
    try {
      localStorage.removeItem(restorableSession?.stream ? sessionStorageKey + '_stream' : sessionStorageKey);
    } catch {
      // Ignore
    }
    setRestorableSession(readActiveSession(exam.id));
  }

  function beginPractice(next: Stream) {
    setStream(next);
    setActiveSubMode('topic_practice');
    setMode('practice');
    setRestorableSession(null);
    setBreakdownMap({});
    setSummary(null);
    setErrorMsg(null);
    setStage('stream');
  }

  function finishPractice(summary: FinishSummary) {
    const entry = createHistoryEntryFromFinish({
      examId: exam.id, mode: 'practice', subMode: 'topic_practice',
      label: stream?.sessionLabel || t.tabPractice, summary,
    });
    setHistoryList(appendHistoryEntry(exam.id, entry, historyList));
    const sb = userId && getSupabaseBrowser();
    if (sb && userId) void pushHistoryEntryToSupabase(sb, userId, entry);
    try { localStorage.removeItem(sessionStorageKey + '_stream'); } catch { /* Storage unavailable */ }
    setStream(null);
    setRestorableSession(readActiveSession(exam.id));
    openHistoryEntry(entry);
    setResultMeta({ label: entry.label, completedAt: entry.completedAt, fromHistory: false });
    window.scrollTo(0, 0);
  }

  async function startSession(overrides?: {
    mode?: 'practice' | 'exam_sim';
    subMode?: QuizSubMode;
    onlyQuestionIds?: string[];
    topicOverride?: string;
    difficultyOverride?: string;
    countOverride?: number;
    labelOverride?: string;
  }) {
    const targetMode = overrides?.mode ?? (lobbyTab === 'exam_sim' ? 'exam_sim' : 'practice');
    const targetSubMode: QuizSubMode =
      overrides?.subMode ??
      (targetMode === 'exam_sim'
        ? 'exam_sim'
        : lobbyTab === 'mistakes'
          ? 'mistake_review'
          : 'topic_practice');
    const targetTopic = overrides?.topicOverride ?? (targetSubMode === 'topic_practice' ? topic : 'all');
    const targetDifficulty =
      overrides?.difficultyOverride ?? (targetSubMode === 'topic_practice' ? difficulty : 'all');
    const targetIds = overrides?.onlyQuestionIds;
    const continuous = targetMode === 'practice' && targetSubMode === 'topic_practice' && !targetIds;
    if (restorableSession && (continuous || !restorableSession.stream) && !window.confirm(t.discardConfirmMsg)) return;
    const targetCount =
      overrides?.countOverride ??
      (targetIds ? Math.min(targetIds.length, isEntitled ? 100 : 20) : 20);

    const computedLabel =
      overrides?.labelOverride ||
      (targetMode === 'exam_sim'
        ? selectedMockPool !== 'auto'
          ? `1:1 仿真機考 · ${selectedMockPool.toUpperCase()}`
          : '1:1 仿真機考'
        : targetSubMode === 'mistake_review'
          ? mistakeTopicFilter === 'all'
            ? '智慧錯題本重刷'
            : `錯題本重刷 · ${mistakeTopicFilter}`
          : targetTopic === 'all'
            ? '日常主題刷題 · 全部章節'
            : `日常主題刷題 · ${targetTopic}`);

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/quiz/start', {
        method: 'POST',
        headers: { ...await getBrowserAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examId: exam.id,
          mode: targetMode,
          mockPool: targetMode === 'exam_sim' && selectedMockPool !== 'auto' ? selectedMockPool : undefined,
          onlyQuestionIds: targetIds && targetIds.length > 0 ? targetIds : undefined,
          reviewOrder: targetSubMode === 'topic_practice' && !targetIds
            ? practiceReviewOrder(statsMap) : undefined,
          continuous, count: targetCount,
          topic: targetTopic,
          difficulty: targetDifficulty,
          lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || '無法啟動練習');
        return;
      }

      if (targetMode === 'exam_sim') {
        try {
          const prevMocks = Number(localStorage.getItem('quz_v15_mocks_started_count') || '0');
          localStorage.setItem('quz_v15_mocks_started_count', String(prevMocks + 1));
        } catch {
          // Ignore
        }
      }

      if (continuous) {
        beginPractice(openStream({
          version: 1, sessionId: data.sessionId, mode: 'practice', subMode: targetSubMode,
          sessionLabel: computedLabel, expiresAt: null, startedAt: data.startedAt,
          questions: data.questions, idx: 0, selectedMap: {}, strikethroughMap: {}, flaggedIds: [], pendingQueue: [],
        }, exam.passScorePct, targetTopic, targetDifficulty));
        return;
      }
      setMode(targetMode);
      setActiveSubMode(targetSubMode);
      setActiveSessionLabel(computedLabel);
      setSessionId(data.sessionId);
      setExpiresAt(data.expiresAt || null);
      setStartedAt(new Date().toISOString());
      setElapsedSeconds(0);
      setCalculatorOpen(false);
      setQuestions(data.questions || []);
      setIdx(0);
      setSelectedMap({});
      setStrikethroughMap({});
      setFeedbackMap({});
      setFlagged(new Set());
      setPendingQueue([]);
      setBreakdownMap({});
      setSummary(null);
      setResultMeta(null);
      setRevealedSkippedIds(new Set());
      setSecondsLeft(data.durationMinutes ? data.durationMinutes * 60 : null);
      setRestorableSession(null);
      setStage('quiz');
    } catch {
      setErrorMsg(copy.common.networkError);
    } finally {
      setLoading(false);
    }
  }

  function toggleStrikethrough(questionId: string, optKey: 'A' | 'B' | 'C' | 'D') {
    setStrikethroughMap(prev => {
      const existing = prev[questionId] || [];
      const next = existing.includes(optKey)
        ? existing.filter(k => k !== optKey)
        : [...existing, optKey];
      return { ...prev, [questionId]: next };
    });
  }

  async function submitChoice(questionId: string, displayKey: 'A' | 'B' | 'C' | 'D') {
    if (!sessionId) return;
    if (mode === 'practice' && feedbackMap[questionId]) return;

    setSelectedMap(prev => ({ ...prev, [questionId]: displayKey }));

    try {
      const res = await fetch('/api/quiz/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, questionId, selectedDisplayKey: displayKey, lang }),
      });
      const data = await res.json();
      if (res.ok && data.reveal) {
        const qObj = questions.find(q => q.questionId === questionId);
        recordQuestionStat(questionId, Boolean(data.isCorrect), qObj?.topic, qObj?.questionHant);
        setFeedbackMap(prev => ({
          ...prev,
          [questionId]: {
            isCorrect: data.isCorrect,
            correctDisplayKey: data.correctDisplayKey,
            explanation: data.explanation,
            reference: data.reference,
          },
        }));
      }
    } catch {
      setIsOffline(true);
      setPendingQueue(prev => [
        ...prev.filter(p => p.questionId !== questionId),
        { questionId, displayKey },
      ]);
    }
  }

  async function finishQuiz() {
    if (!sessionId) return;
    setLoading(true);
    try {
      const res = await fetch('/api/quiz/finish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, lang, answers: selectedMap }),
      });
      const data = (await res.json()) as FinishSummary;
      if (res.ok) {
        const wrongSet = new Set<string>(
          (data.reviews || []).filter(r => r.selectedDisplayKey).map(r => r.questionId)
        );
        const batchStatsToPush: { questionId: string; stat: QuestionLocalStat }[] = [];

        // In practice mode, answered items were already recorded via submitChoice; avoid double-counting
        for (const q of questions) {
          if (selectedMap[q.questionId] && (mode === 'exam_sim' || !feedbackMap[q.questionId])) {
            const stat = recordQuestionStat(
              q.questionId,
              !wrongSet.has(q.questionId),
              q.topic,
              q.questionHant,
              true
            );
            batchStatsToPush.push({ questionId: q.questionId, stat });
          }
        }

        // Persist completed session to History (localStorage + Supabase if signed in)
        const historyEntry = createHistoryEntryFromFinish({
          examId: exam.id,
          mode,
          subMode: activeSubMode,
          label: activeSessionLabel,
          summary: data,
        });
        const nextHistory = appendHistoryEntry(exam.id, historyEntry, historyList);
        setHistoryList(nextHistory);

        if (userId) {
          const sb = getSupabaseBrowser();
          if (sb) {
            void Promise.all([
              pushHistoryEntryToSupabase(sb, userId, historyEntry),
              batchStatsToPush.length > 0
                ? pushMistakeStatsToSupabase(sb, userId, exam.id, batchStatsToPush)
                : Promise.resolve(true),
            ]);
          }
        }

        try {
          localStorage.removeItem(sessionStorageKey);
          setRestorableSession(readActiveSession(exam.id));
        } catch {
          // Ignore
        }

        setSummary(data);
        setResultMeta({
          label: historyEntry.label,
          completedAt: historyEntry.completedAt,
          fromHistory: false,
        });
        setResultTab('wrong');
        setRevealedSkippedIds(new Set());
        setStage('result');
      }
    } catch {
      setErrorMsg('目前處於離線狀態，你的所有作答已安全保存在本機，請待網路恢復後再次點擊交卷。');
    } finally {
      setLoading(false);
    }
  }

  function openHistoryEntry(entry: QuizHistoryEntry) {
    setSummary(historyEntryToSummary(entry));
    setResultMeta({
      label: entry.label,
      completedAt: entry.completedAt,
      fromHistory: true,
    });
    setResultTab('wrong');
    setRevealedSkippedIds(new Set());
    setStage('result');
  }

  function handleDeleteHistory(entryId: string) {
    if (typeof window !== 'undefined' && !window.confirm(t.deleteHistoryConfirmMsg)) return;
    const next = removeHistoryEntry(exam.id, entryId, historyList);
    setHistoryList(next);
    if (userId) {
      const sb = getSupabaseBrowser();
      if (sb) {
        void deleteHistoryEntryFromSupabase(sb, userId, entryId);
      }
    }
  }

  async function handleQuickRedeem(e: React.FormEvent) {
    e.preventDefault();
    setRedeemNote(null);
    try {
      const res = await fetch('/api/billing/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: redeemInput, userId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRedeemNote({ type: 'err', text: data.error || copy.catalog.redeemFailed });
      } else {
        const unlockedList: string[] = Array.isArray(data.unlockedExams) ? data.unlockedExams : [];
        const coversThisExam = unlockedList.includes(exam.id);
        if (coversThisExam) {
          setIsEntitled(true);
          setShowRedeemForm(false);
          setRedeemNote({
            type: 'ok',
            text: copy.catalog.redeemSuccess(data.planLabel),
          });
        } else {
          setRedeemNote({
            type: 'err',
            text: `${data.planLabel} (${exam.code} N/A)`,
          });
        }
        setRedeemInput('');
        try {
          localStorage.setItem('quz_entitlement_sync', String(Date.now()));
        } catch {
          // Ignore storage errors
        }
        router.refresh();
      }
    } catch {
      setRedeemNote({ type: 'err', text: copy.common.networkError });
    }
  }

  function openReportModal(questionId: string) {
    setReportTargetId(questionId);
    setReportReason('');
    setReportDetail('');
    setReportError(null);
  }

  async function submitQuestionReport(e: React.FormEvent) {
    e.preventDefault();
    if (!reportTargetId || reportBusy) return;
    setReportBusy(true);
    setReportError(null);
    try {
      const res = await fetch('/api/quiz/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examId: exam.id,
          questionId: reportTargetId,
          reason: reportReason || 'other',
          detail: reportDetail.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReportError(data.error || '提交反饋失敗，請稍後再試');
        return;
      }
      setReportedIds(prev => {
        const next = new Set(prev);
        next.add(reportTargetId);
        return next;
      });
      setReportTargetId(null);
    } catch {
      setReportError('無法連線至伺服器，請稍後再試');
    } finally {
      setReportBusy(false);
    }
  }

  async function loadStatutoryBreakdown(questionId: string) {
    if (breakdownMap[questionId]) return;
    setBreakdownLoading(true);
    try {
      const res = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: { ...await getBrowserAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ examId: exam.id, questionId, lang }),
      });
      const data = await res.json();
      if (res.ok && data.reply) {
        setBreakdownMap(prev => ({ ...prev, [questionId]: data.reply }));
      } else {
        setErrorMsg(data.error || copy.common.networkError);
      }
    } catch {
      setErrorMsg(copy.common.networkError);
    } finally {
      setBreakdownLoading(false);
    }
  }

  function renderQuestionStem(q: PublicQuizQuestion) {
    const primary =
      lang === 'en' && q.questionEn
        ? q.questionEn
        : lang === 'zh-Hans'
          ? q.questionHans || q.question
          : q.questionHant || q.question;

    if (bilingualCompare && q.questionEn) {
      const zhText = lang === 'zh-Hans' ? q.questionHans || q.question : q.questionHant || q.question;
      return (
        <div className="space-y-2.5">
          <div>{zhText}</div>
          <div className="border-t border-hairline pt-2 text-[15px] font-medium leading-relaxed text-ink-secondary">
            {q.questionEn}
          </div>
        </div>
      );
    }
    return primary;
  }

  function renderStatementText(s: PublicStatement) {
    const zh = lang === 'zh-Hans' ? s.zhHans : s.zhHant;
    if (bilingualCompare && s.en) {
      return (
        <div className="space-y-1">
          <div>{zh}</div>
          <div className="text-xs leading-relaxed text-ink-muted">{s.en}</div>
        </div>
      );
    }
    if (lang === 'en' && s.en) return s.en;
    return zh;
  }

  function renderOptionText(opt: PublicOption) {
    const zh = lang === 'zh-Hans' ? opt.labelHans || opt.label : opt.labelHant || opt.label;
    if (bilingualCompare && opt.labelEn) {
      return (
        <div className="space-y-1">
          <div>{zh}</div>
          <div className="text-xs leading-relaxed text-ink-muted">{opt.labelEn}</div>
        </div>
      );
    }
    if (lang === 'en' && opt.labelEn) return opt.labelEn;
    return zh;
  }

  function formatTime(sec: number) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function formatDateTime(iso: string) {
    try {
      return new Date(iso).toLocaleString('zh-HK', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  }

  const currentQ = questions[idx];
  const hasBilingualCurrent = Boolean(currentQ?.questionEn);
  const watermarkTag = sessionId ? `QUZ-${exam.code.replace(/\s+/g, '')}-${sessionId.slice(-8).toUpperCase()}` : '';
  const latestHistory = historyList[0] || null;
  const answeredCount = Object.keys(selectedMap).length;
  const unansweredCount = Math.max(0, questions.length - answeredCount);
  const flaggedCount = flagged.size;
  const firstUnansweredIdx = questions.findIndex(q => !selectedMap[q.questionId]);
  const firstFlaggedIdx = questions.findIndex(q => flagged.has(q.questionId));

  // CBE Keyboard Shortcuts (F18): A-D / 1-4 answer, ArrowLeft/Right navigate, F flag
  useEffect(() => {
    if (
      stage !== 'quiz' ||
      !currentQ ||
      submitConfirmOpen ||
      exitConfirmOpen ||
      Boolean(reportTargetId) ||
      authOpen
    ) {
      return;
    }
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = ev.key.toUpperCase();
      const mapNum: Record<string, 'A' | 'B' | 'C' | 'D'> = { '1': 'A', '2': 'B', '3': 'C', '4': 'D' };
      const optionKey = (['A', 'B', 'C', 'D'].includes(key) ? key : mapNum[key]) as
        | 'A'
        | 'B'
        | 'C'
        | 'D'
        | undefined;

      if (optionKey && currentQ.options.some(o => o.value === optionKey)) {
        ev.preventDefault();
        void submitChoice(currentQ.questionId, optionKey);
        return;
      }
      if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        setIdx(i => Math.max(0, i - 1));
        return;
      }
      if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        setIdx(i => Math.min(questions.length - 1, i + 1));
        return;
      }
      if (key === 'F') {
        ev.preventDefault();
        setFlagged(prev => {
          const next = new Set(prev);
          if (next.has(currentQ.questionId)) next.delete(currentQ.questionId);
          else next.add(currentQ.questionId);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, currentQ, submitConfirmOpen, exitConfirmOpen, reportTargetId, authOpen, questions.length]);

  useEffect(() => {
    if (!reportTargetId) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !reportBusy) setReportTargetId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reportTargetId, reportBusy]);

  return (
    <div className={`min-h-screen bg-ground text-ink ${stage === 'stream' ? '' : stage === 'quiz' ? 'pb-24 lg:pb-16' : 'pb-16'}`}>
      {stage === 'stream' && stream ? <ContinuousPractice
        initial={stream} exam={exam} lang={lang} setLang={setLang} bilingual={bilingualCompare}
        toggleLanguage={() => setBilingualCompare(v => !v)} renderStem={renderQuestionStem}
        renderStatement={renderStatementText} renderOption={renderOptionText}
        onCalculate={() => setCalculatorOpen(true)} onReport={openReportModal} onRecord={recordQuestionStat}
        offline={isOffline} blocked={calculatorOpen || !!reportTargetId} breakdown={breakdownMap}
        explain={loadStatutoryBreakdown} explaining={breakdownLoading} error={errorMsg} access={isEntitled}
        onFinish={finishPractice} onLeave={() => router.push('/')}
      /> : <>
      <header className="sticky top-0 z-20 border-b border-shell-muted bg-shell text-on-shell">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2.5">
          <Link
            href="/"
            onClick={e => {
              if (stage === 'quiz') {
                e.preventDefault();
                setExitConfirmOpen(true);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-on-shell/90 transition-colors hover:bg-shell-muted hover:text-on-shell sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t.backCatalog}
          </Link>

          <div className="min-w-0 text-center">
            <h1 className="truncate text-sm font-bold tracking-tight text-on-shell">
              <span className="font-mono">HKSI {exam.code}</span> · {exam.title[lang]}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(isOffline || pendingQueue.length > 0) && (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1 rounded-md border border-seal-border bg-seal-bg px-2.5 py-1 text-[11px] font-bold text-seal"
              >
                <WifiOff className="h-3 w-3" aria-hidden="true" />
                {t.offlineBadge(pendingQueue.length)}
              </span>
            )}

            {stage !== 'quiz' &&
              (userId ? (
                <span
                  title={userEmail || t.synced}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                    syncStatus === 'synced'
                      ? 'border border-jade-border/40 bg-jade text-on-shell'
                      : syncStatus === 'syncing'
                        ? 'border border-on-shell/20 bg-shell-muted text-on-shell'
                        : 'border border-on-shell/15 bg-shell-deep text-on-shell-muted'
                  }`}
                >
                  <Cloud className="h-3 w-3" aria-hidden="true" />
                  {syncStatus === 'syncing' ? t.syncing : t.synced}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-surface px-2.5 py-1 text-xs font-semibold text-shell transition-colors hover:bg-subtle"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.signInSync}
                </button>
              ))}

            {stage === 'quiz' && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-xs font-bold tabular-nums ${
                  secondsLeft !== null
                    ? secondsLeft <= 60
                      ? 'bg-crimson text-on-shell'
                      : secondsLeft < 300
                        ? 'bg-seal text-on-shell'
                        : 'bg-surface text-shell'
                    : 'border border-on-shell/20 bg-shell-muted text-on-shell'
                }`}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden font-sans text-[11px] font-semibold opacity-80 sm:inline">
                  {secondsLeft !== null ? t.timeRemaining : t.timeElapsed}
                </span>
                <span>{formatTime(secondsLeft !== null ? secondsLeft : elapsedSeconds)}</span>
              </span>
            )}

            {stage === 'quiz' && (
              <button
                type="button"
                aria-pressed={calculatorOpen}
                onClick={() => setCalculatorOpen(v => !v)}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  calculatorOpen
                    ? 'bg-surface text-shell'
                    : 'border border-on-shell/20 bg-shell-muted text-on-shell hover:bg-shell-deep'
                }`}
              >
                <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{t.calculator}</span>
              </button>
            )}

            {stage === 'quiz' && hasBilingualCurrent && (
              <button
                type="button"
                aria-pressed={bilingualCompare}
                onClick={() => setBilingualCompare(v => !v)}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  bilingualCompare
                    ? 'bg-surface text-shell'
                    : 'border border-on-shell/20 bg-shell-muted text-on-shell hover:bg-shell-deep'
                }`}
              >
                <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                {t.bilingualToggle}
              </button>
            )}

            <ThemeSwitcher lang={lang} compact={stage === 'quiz'} />

            <select
              value={lang}
              aria-label={copy.common.langLabel}
              onChange={e => setLang(e.target.value as Lang)}
              className="rounded-md border border-on-shell/20 bg-shell-deep px-2.5 py-1 text-xs font-medium text-on-shell"
            >
              <option value="zh-Hant">繁體中文</option>
              <option value="zh-Hans">简体中文</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-6">
        {/* STAGE 1: LOBBY */}
        {stage === 'lobby' && (
          <div className="space-y-5">
            {/* Crash / MTR Offline Resume Banner */}
            {restorableSession && (
              <div className="flex flex-col justify-between gap-3 rounded-xl border-2 border-pine bg-pine-tint p-4 sm:flex-row sm:items-center">
                <div>
                  <div className="text-sm font-bold text-ink">
                    {restorableSession.stream ? copy.catalog.continueStudy : t.resumeTitle(
                      restorableSession.mode === 'exam_sim',
                      Object.keys(restorableSession.selectedMap).length,
                      restorableSession.questions.length
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-ink-secondary">{restorableSession.stream ? t.practiceDesc : t.resumeDesc}</div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => restoreSavedSession(restorableSession)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-pine px-4 py-2 text-xs font-semibold text-on-shell transition-colors hover:bg-pine-hover"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.resumeBtn}
                  </button>
                  <button
                    type="button"
                    onClick={discardSavedSession}
                    className="rounded-lg border border-rule bg-surface px-3 py-2 text-xs font-semibold text-ink-secondary hover:bg-subtle"
                  >
                    {t.discardBtn}
                  </button>
                </div>
              </div>
            )}

            {/* Compact Entitlement Strip */}
            <div
              className={`rounded-xl border px-4 py-3 ${
                isEntitled ? 'border-jade-border bg-jade-bg/80' : 'border-seal-border bg-seal-bg/80'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                  {isEntitled ? (
                    <Unlock className="h-4 w-4 text-jade" aria-hidden="true" />
                  ) : (
                    <Lock className="h-4 w-4 text-seal" aria-hidden="true" />
                  )}
                  <span>
                    {isEntitled ? t.entitledBanner(totalQuestions) : t.freeBanner(freeQuestions, totalQuestions)}
                  </span>
                </div>

                {freeUntil ? (
                  <span className="text-sm font-semibold text-jade">{pass.label} · {copy.catalog.validTo} {new Date(freeUntil).toLocaleDateString(lang)}</span>
                ) : enrolmentOpen && !isEntitled ? (
                  userId ? (expired && <span className="text-sm">{pass.expired}</span>) :
                    <button className="min-h-11 rounded-md bg-pine px-4 py-2 font-semibold text-on-shell" onClick={() => setAuthOpen(true)}>{pass.invite}</button>
                ) : isEntitled ? (
                  <Link
                    href="/account"
                    className="inline-flex items-center gap-1.5 rounded-md border border-jade-border bg-surface px-2.5 py-1 text-xs font-semibold text-jade hover:bg-jade-bg"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.receiptShortcut}
                  </Link>
                ) : (
                  <div className="flex items-center gap-2">
                    <Link
                      href="/#pricing"
                      className="rounded-md border border-seal-border bg-surface px-2.5 py-1 text-xs font-semibold text-seal hover:bg-seal-bg"
                    >
                      {t.viewPlans}
                    </Link>
                    <button
                      type="button"
                      onClick={() => setShowRedeemForm(v => !v)}
                      className="inline-flex items-center gap-1 rounded-md bg-pine px-2.5 py-1 text-xs font-semibold text-on-shell hover:bg-pine-hover"
                    >
                      <KeyRound className="h-3 w-3" aria-hidden="true" />
                      {showRedeemForm ? t.hideRedeem : t.openRedeem}
                    </button>
                  </div>
                )}
              </div>

              {!isEntitled && showRedeemForm && (
                <form onSubmit={handleQuickRedeem} className="mt-3 flex flex-wrap gap-2 border-t border-seal-border/70 pt-3">
                  <input
                    value={redeemInput}
                    onChange={e => setRedeemInput(e.target.value)}
                    placeholder={t.redeemPlaceholder}
                    aria-label={t.redeemPlaceholder}
                    className="w-52 rounded-md border border-rule bg-surface px-3 py-1.5 font-mono text-xs uppercase text-ink focus:border-pine"
                  />
                  <button
                    type="submit"
                    disabled={!redeemInput.trim()}
                    className="inline-flex items-center gap-1 rounded-md bg-pine px-3.5 py-1.5 text-xs font-semibold text-on-shell hover:bg-pine-hover disabled:opacity-50"
                  >
                    {t.redeemConfirm}
                  </button>
                </form>
              )}

              {redeemNote && (
                <div
                  role={redeemNote.type === 'err' ? 'alert' : 'status'}
                  aria-live="polite"
                  className={`mt-2 rounded-md border px-3 py-1.5 text-xs font-semibold ${
                    redeemNote.type === 'ok'
                      ? 'border-jade-border bg-jade-bg text-jade'
                      : 'border-crimson-border bg-crimson-bg text-crimson'
                  }`}
                >
                  {redeemNote.text}
                </div>
              )}
            </div>

            {/* Learning Ledger Progress Strip */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="ledger-sheet rounded-xl px-4 py-3.5">
                <div className="text-xs font-medium text-ink-muted">{t.statAnsweredTitle}</div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-mono text-2xl font-bold tabular-nums text-ink">{cumulativeAnswered}</span>
                  <span className="text-xs text-ink-muted">{t.statAnsweredUnit}</span>
                </div>
                <div className="mt-1 text-[11px] text-ink-muted">
                  {userId ? t.statCloudConnected : t.statLocalOnly}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setLobbyTab('mistakes')}
                className={`rounded-xl border px-4 py-3.5 text-left transition-colors ${
                  mistakeEntries.length > 0
                    ? 'border-crimson-border bg-crimson-bg/60 hover:border-crimson'
                    : 'ledger-sheet-interactive'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold text-ink-secondary">
                  <span>{t.statMistakesTitle}</span>
                  <span className="text-[11px] font-semibold text-crimson">{t.statMistakesAction}</span>
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span
                    className={`font-mono text-2xl font-bold tabular-nums ${
                      mistakeEntries.length > 0 ? 'text-crimson' : 'text-ink'
                    }`}
                  >
                    {mistakeEntries.length}
                  </span>
                  <span className="text-xs text-ink-muted">{t.statMistakesUnit}</span>
                </div>
                <div className="mt-1 text-[11px] text-ink-muted">{t.statMistakesHint}</div>
              </button>

              <button
                type="button"
                onClick={() => setLobbyTab('history')}
                className="ledger-sheet-interactive rounded-xl px-4 py-3.5 text-left"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-ink-secondary">
                  <span>{t.statHistoryTitle}</span>
                  <span className="text-[11px] font-semibold text-pine">{t.statHistoryAction}</span>
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono text-2xl font-bold tabular-nums text-ink">{historyList.length}</span>
                  <span className="text-xs text-ink-muted">{t.statHistoryUnit}</span>
                </div>
                <div className="mt-1 text-[11px] text-ink-muted">
                  {latestHistory
                    ? t.statHistoryLatest(latestHistory.accuracyPct, formatDateTime(latestHistory.completedAt))
                    : t.statHistoryEmptyHint}
                </div>
              </button>
            </div>

            {/* 4 Independent Primary Navigation Tabs */}
            <nav
              aria-label={t.tabNavAria}
              className="grid grid-cols-2 gap-1.5 rounded-xl border border-hairline bg-subtle p-1.5 sm:grid-cols-4"
            >
              {(
                [
                  {
                    id: 'practice' as const,
                    label: t.tabPractice,
                    icon: BookOpen,
                    badge: null,
                    badgeTone: '',
                  },
                  {
                    id: 'exam_sim' as const,
                    label: t.tabExamSim,
                    icon: Clock,
                    badge: null,
                    badgeTone: '',
                  },
                  {
                    id: 'mistakes' as const,
                    label: t.tabMistakes,
                    icon: AlertTriangle,
                    badge: mistakeEntries.length > 0 ? mistakeEntries.length : null,
                    badgeTone: 'bg-crimson text-on-shell',
                  },
                  {
                    id: 'history' as const,
                    label: t.tabHistory,
                    icon: History,
                    badge: historyList.length > 0 ? historyList.length : null,
                    badgeTone: 'bg-shell text-on-shell',
                  },
                ]
              ).map(tab => {
                const Icon = tab.icon;
                const active = lobbyTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setLobbyTab(tab.id);
                      setErrorMsg(null);
                    }}
                    className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors sm:text-sm ${
                      active
                        ? 'bg-surface text-pine shadow-xs ring-1 ring-hairline'
                        : 'text-ink-secondary hover:bg-surface/60 hover:text-ink'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                    {tab.badge !== null && (
                      <span
                        className={`inline-flex min-w-[1.25rem] items-center justify-center rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none tabular-nums ${tab.badgeTone}`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {errorMsg && (
              <div role="alert" className="rounded-lg border border-crimson-border bg-crimson-bg p-3.5 text-sm font-medium text-crimson">
                {errorMsg}
              </div>
            )}

            {/* TAB 1: DAILY TOPIC PRACTICE */}
            {lobbyTab === 'practice' && (
              <section className="ledger-sheet space-y-5 rounded-xl p-5 sm:p-6">
                <div>
                  <h2 className="text-lg font-bold text-ink">{t.practiceHeading}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{t.practiceDesc}</p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="practice-topic" className="block text-xs font-semibold text-ink-secondary">
                      {t.topicLabel}
                    </label>
                    <select
                      id="practice-topic"
                      value={topic}
                      onChange={e => setTopic(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-rule bg-surface px-3 py-2.5 text-sm text-ink focus:border-pine"
                    >
                      <option value="all">{t.allTopics}</option>
                      {topics.map(item => (
                        <option key={item.name} value={item.name}>
                          {t.topicCountOption(item.name, item.count)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="practice-difficulty" className="block text-xs font-semibold text-ink-secondary">
                      {t.difficultyLabel}
                    </label>
                    <select
                      id="practice-difficulty"
                      value={difficulty}
                      onChange={e => setDifficulty(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-rule bg-surface px-3 py-2.5 text-sm text-ink focus:border-pine"
                    >
                      <option value="all">{t.allDifficulties}</option>
                      {difficulties.map(d => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
                  <PracticeNote hint={t.practiceOrderHint} note={t.practiceFooterNote} />
                  <button
                    type="button"
                    onClick={() =>
                      void startSession({
                        mode: 'practice',
                        subMode: 'topic_practice',
                      })
                    }
                    disabled={loading}
                    className="inline-flex items-center gap-2 rounded-lg bg-pine px-6 py-2.5 text-sm font-semibold text-on-shell transition-colors hover:bg-pine-hover disabled:opacity-50"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    {loading ? t.startingQuiz : t.startPracticeBtn}
                  </button>
                </div>
              </section>
            )}

            {/* TAB 2: 1:1 CBE MOCK EXAM */}
            {lobbyTab === 'exam_sim' && (
              <section className="ledger-sheet space-y-5 rounded-xl p-5 sm:p-6">
                <div>
                  <h2 className="text-lg font-bold text-ink">
                    {t.mockHeading(exam.examQuestionCount, exam.examDurationMinutes, exam.passScorePct)}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{t.mockDesc}</p>
                </div>

                {mockPools.length > 0 && isEntitled && (
                  <div className="rounded-lg border border-hairline bg-subtle/60 p-4">
                    <label htmlFor="mock-pool-select" className="block text-xs font-semibold text-ink-secondary">
                      {t.mockPoolLabel}
                    </label>
                    <select
                      id="mock-pool-select"
                      value={selectedMockPool}
                      onChange={e => setSelectedMockPool(e.target.value)}
                      className="mt-2 w-full max-w-xs rounded-lg border border-rule bg-surface px-3 py-2 text-sm text-ink focus:border-pine"
                    >
                      {mockPools.map((mp, i) => (
                        <option key={mp} value={mp}>
                          {t.mockPoolOption(i + 1, mp.toUpperCase())}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
                  <div className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                    <ShieldCheck className="h-4 w-4 text-jade" aria-hidden="true" />
                    {t.mockFooterNote}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void startSession({
                        mode: 'exam_sim',
                        subMode: 'exam_sim',
                      })
                    }
                    disabled={loading}
                    className="inline-flex items-center gap-2 rounded-lg bg-pine px-6 py-2.5 text-sm font-semibold text-on-shell transition-colors hover:bg-pine-hover disabled:opacity-50"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    {loading ? t.startingQuiz : t.startMockBtn}
                  </button>
                </div>
              </section>
            )}

            {/* TAB 3: SMART MISTAKE BOOK */}
            {lobbyTab === 'mistakes' && (
              <section className="ledger-sheet space-y-5 rounded-xl p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-ink">
                      {t.mistakesHeading(mistakeEntries.length)}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                      {t.mistakesDescPrefix}
                      <strong className="text-ink">{t.mistakesDescStrong}</strong>
                      {t.mistakesDescSuffix}
                    </p>
                  </div>

                  {filteredMistakeEntries.length > 0 && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() =>
                        void startSession({
                          mode: 'practice',
                          subMode: 'mistake_review',
                          onlyQuestionIds: filteredMistakeEntries.map(e => e.questionId),
                          countOverride: Math.min(filteredMistakeEntries.length, isEntitled ? 100 : 20),
                          labelOverride:
                            mistakeTopicFilter === 'all'
                              ? t.mistakesDrillAll(filteredMistakeEntries.length)
                              : t.mistakesDrillTopic(mistakeTopicFilter, filteredMistakeEntries.length),
                        })
                      }
                      className="inline-flex items-center gap-2 rounded-lg bg-crimson px-5 py-2.5 text-xs font-semibold text-on-shell transition-colors hover:bg-crimson/90 disabled:opacity-50"
                    >
                      <Play className="h-4 w-4" aria-hidden="true" />
                      {loading
                        ? t.mistakesLoading
                        : mistakeTopicFilter === 'all'
                          ? t.mistakesDrillAll(filteredMistakeEntries.length)
                          : t.mistakesDrillTopic(mistakeTopicFilter, filteredMistakeEntries.length)}
                    </button>
                  )}
                </div>

                {mistakeEntries.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-rule bg-subtle/40 p-8 text-center">
                    <CheckCircle2 className="mx-auto h-7 w-7 text-jade" aria-hidden="true" />
                    <div className="mt-2 text-sm font-bold text-ink">{t.mistakesEmptyTitle}</div>
                    <p className="mt-1 text-xs text-ink-muted">{t.mistakesEmptyDesc}</p>
                    <button
                      type="button"
                      onClick={() => setLobbyTab('practice')}
                      className="mt-4 rounded-lg bg-pine px-4 py-2 text-xs font-semibold text-on-shell hover:bg-pine-hover"
                    >
                      {t.mistakesEmptyCta}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setMistakeTopicFilter('all')}
                        className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                          mistakeTopicFilter === 'all'
                            ? 'bg-shell text-on-shell'
                            : 'border border-hairline bg-surface text-ink-secondary hover:bg-subtle'
                        }`}
                      >
                        {t.allTopicsCount(mistakeEntries.length)}
                      </button>
                      {mistakeTopics.map(mt => (
                        <button
                          key={mt.topic}
                          type="button"
                          onClick={() => setMistakeTopicFilter(mt.topic)}
                          className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                            mistakeTopicFilter === mt.topic
                              ? 'bg-crimson text-on-shell'
                              : 'border border-crimson-border bg-crimson-bg text-crimson hover:bg-crimson-bg/70'
                          }`}
                        >
                          {mt.topic} ({mt.count})
                        </button>
                      ))}
                    </div>

                    <div className="divide-y divide-hairline rounded-lg border border-hairline">
                      {filteredMistakeEntries.slice(0, 50).map(item => (
                        <div
                          key={item.questionId}
                          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono font-bold text-ink">{item.questionId}</span>
                              <span className="rounded bg-subtle px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                                {item.topic}
                              </span>
                              <span className="text-[11px] text-crimson">{t.wrongTimes(item.wrong)}</span>
                            </div>
                            {item.questionPreview && (
                              <p className="mt-1 truncate text-xs text-ink-secondary">{item.questionPreview}</p>
                            )}
                          </div>
                          <span
                            className={`shrink-0 rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums ${
                              item.streakCorrect === 1
                                ? 'border-seal-border bg-seal-bg text-seal'
                                : 'border-crimson-border bg-crimson-bg text-crimson'
                            }`}
                          >
                            {t.streakProgress(item.streakCorrect)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </section>
            )}

            {/* TAB 4: QUIZ HISTORY */}
            {lobbyTab === 'history' && (
              <section className="ledger-sheet space-y-4 rounded-xl p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-ink">
                      {t.historyHeading(historyList.length)}
                    </h2>
                    <p className="mt-1 text-xs text-ink-muted">{t.historyDesc}</p>
                  </div>

                  {!userId && (
                    <button
                      type="button"
                      onClick={() => setAuthOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-pine-border bg-pine-tint px-3.5 py-2 text-xs font-semibold text-pine hover:bg-pine-tint/70"
                    >
                      <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.historyLocalBanner}
                    </button>
                  )}
                </div>

                {historyList.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-rule bg-subtle/40 p-8 text-center">
                    <History className="mx-auto h-7 w-7 text-ink-muted" aria-hidden="true" />
                    <div className="mt-2 text-sm font-bold text-ink">{t.historyEmptyTitle}</div>
                    <p className="mt-1 text-xs text-ink-muted">{t.historyEmptyDesc}</p>
                    <button
                      type="button"
                      onClick={() => setLobbyTab('practice')}
                      className="mt-4 rounded-lg bg-pine px-4 py-2 text-xs font-semibold text-on-shell hover:bg-pine-hover"
                    >
                      {t.historyEmptyCta}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {historyList.map(entry => (
                      <div
                        key={entry.id}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-hairline bg-ground/40 p-4 transition-colors hover:border-pine-border hover:bg-surface"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                entry.subMode === 'exam_sim'
                                  ? 'border-pine-border bg-pine-tint text-pine'
                                  : entry.subMode === 'mistake_review'
                                    ? 'border-crimson-border bg-crimson-bg text-crimson'
                                    : 'border-hairline bg-subtle text-ink-secondary'
                              }`}
                            >
                              {entry.subMode === 'exam_sim'
                                ? t.subModeExamSim
                                : entry.subMode === 'mistake_review'
                                  ? t.subModeMistake
                                  : t.subModePractice}
                            </span>
                            <span className="text-sm font-bold text-ink">{entry.label}</span>
                            <span className="font-mono text-xs text-ink-muted">{formatDateTime(entry.completedAt)}</span>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
                            <span
                              className={`font-bold ${
                                entry.passed ? 'text-jade' : 'text-crimson'
                              }`}
                            >
                              {t.historyScore(entry.accuracyPct, entry.passed)}
                            </span>
                            <span className="text-ink-secondary">{t.historyCorrect(entry.correctCount)}</span>
                            <span className="text-crimson">{t.historyWrong(entry.wrongCount)}</span>
                            <span className="text-seal">{t.historySkipped(entry.skippedCount)}</span>
                            <span className="text-ink-muted">{t.historyTotal(entry.totalQuestions)}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openHistoryEntry(entry)}
                            className="rounded-lg bg-pine px-3.5 py-2 text-xs font-semibold text-on-shell hover:bg-pine-hover"
                          >
                            {t.viewReportBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              downloadDiagnosticScorePoster({
                                exam,
                                lang,
                                summary: historyEntryToSummary(entry),
                                completedAt: entry.completedAt,
                                sessionLabel: entry.label,
                              })
                            }
                            aria-label={t.posterAria}
                            title={t.posterAria}
                            className="inline-flex items-center gap-1 rounded-lg border border-rule bg-surface px-3 py-2 text-xs font-semibold text-ink-secondary hover:bg-subtle hover:text-ink"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            {t.posterBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteHistory(entry.id)}
                            aria-label={t.deleteHistoryAria}
                            title={t.deleteHistoryAria}
                            className="rounded-lg p-2 text-ink-muted hover:bg-crimson-bg hover:text-crimson"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {/* STAGE 2: ACTIVE QUIZ (1:1 HKSI CBE Interface) */}
        {stage === 'quiz' && currentQ && (
          <div className="space-y-4">
            {/* Timer Milestone Warning Banner (F17) */}
            {secondsLeft !== null && secondsLeft > 0 && secondsLeft <= 300 && (
              <div
                role="status"
                aria-live="polite"
                className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-semibold ${
                  secondsLeft <= 60
                    ? 'border-crimson-border bg-crimson-bg text-crimson'
                    : 'border-seal-border bg-seal-bg text-seal'
                }`}
              >
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{secondsLeft <= 60 ? t.timerWarn1Min : t.timerWarn5Min}</span>
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-[1fr_252px]">
              <div className="ledger-sheet relative overflow-hidden rounded-xl p-5 sm:p-6">
                {/* Subtle Dynamic Anti-Sharing Session Watermark (INV-07) */}
                {watermarkTag && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden opacity-[0.035]"
                  >
                    <div className="-rotate-12 whitespace-nowrap font-mono text-3xl font-extrabold tracking-widest text-ink">
                      {watermarkTag} · {watermarkTag}
                    </div>
                  </div>
                )}

                {/* Question Statutory Metadata Rail */}
                <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3.5">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-mono text-sm font-bold tabular-nums text-ink">
                      {t.questionIndex(idx + 1, questions.length)}
                    </span>
                    <span className="text-xs text-ink-muted">
                      {currentQ.topic} · {currentQ.subtopic}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md border border-hairline bg-subtle px-2 py-0.5 text-[11px] font-semibold text-ink-secondary">
                      {currentQ.difficulty}
                    </span>
                    <button
                      type="button"
                      aria-pressed={calculatorOpen}
                      onClick={() => setCalculatorOpen(v => !v)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        calculatorOpen
                          ? 'border-pine bg-pine text-on-shell'
                          : 'border-hairline bg-surface text-ink-secondary hover:bg-subtle hover:text-ink'
                      }`}
                    >
                      <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.calculator}
                    </button>
                    <button
                      type="button"
                      aria-pressed={flagged.has(currentQ.questionId)}
                      onClick={() =>
                        setFlagged(prev => {
                          const next = new Set(prev);
                          if (next.has(currentQ.questionId)) next.delete(currentQ.questionId);
                          else next.add(currentQ.questionId);
                          return next;
                        })
                      }
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        flagged.has(currentQ.questionId)
                          ? 'border-seal-border bg-seal-bg text-seal'
                          : 'border-hairline bg-surface text-ink-secondary hover:bg-subtle hover:text-ink'
                      }`}
                    >
                      <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                      {flagged.has(currentQ.questionId) ? t.flagged : t.flagForReview}
                    </button>
                    <button
                      type="button"
                      onClick={() => openReportModal(currentQ.questionId)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        reportedIds.has(currentQ.questionId)
                          ? 'border-jade-border bg-jade-bg text-jade'
                          : 'border-hairline bg-surface text-ink-secondary hover:border-crimson-border hover:bg-crimson-bg hover:text-crimson'
                      }`}
                    >
                      <MessageSquareWarning className="h-3.5 w-3.5" aria-hidden="true" />
                      {reportedIds.has(currentQ.questionId) ? t.reported : t.reportIssue}
                    </button>
                  </div>
                </div>

                <h2 className="relative mt-5 text-lg font-bold leading-[1.7] text-ink sm:text-xl">
                  {renderQuestionStem(currentQ)}
                </h2>

                {/* Complex MCQ Roman-Numeral Statements Block (I, II, III, IV) */}
                {currentQ.statements && currentQ.statements.length > 0 && (
                  <div className="relative mt-4 space-y-2.5 rounded-lg border border-hairline bg-subtle/50 p-4 text-base text-ink">
                    {currentQ.statements.map(st => (
                      <div key={st.id} className="flex items-start gap-2.5">
                        <span className="min-w-[2.25rem] font-mono text-xs font-bold text-pine">
                          ({st.id})
                        </span>
                        <div className="pretty-text leading-relaxed">{renderStatementText(st)}</div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Options List with CBE Strikethrough Elimination */}
                <div className="relative mt-5 space-y-2.5">
                  {currentQ.options.map(opt => {
                    const chosen = selectedMap[currentQ.questionId] === opt.value;
                    const struck = (strikethroughMap[currentQ.questionId] || []).includes(opt.value);
                    const fb = feedbackMap[currentQ.questionId];

                    let style = 'border-hairline bg-surface hover:border-pine-border hover:bg-pine-tint/40';
                    if (fb) {
                      if (opt.value === fb.correctDisplayKey) style = 'border-jade bg-jade-bg';
                      else if (chosen && !fb.isCorrect) style = 'border-crimson bg-crimson-bg';
                    } else if (chosen) {
                      style = 'border-pine bg-pine-tint ring-1 ring-pine';
                    } else if (struck) {
                      style = 'border-hairline bg-subtle/40 opacity-55';
                    }

                    return (
                      <div
                        key={opt.value}
                        onContextMenu={e => {
                          e.preventDefault();
                          toggleStrikethrough(currentQ.questionId, opt.value);
                        }}
                        className={`flex items-stretch gap-2 rounded-lg border p-2 transition-colors ${style}`}
                      >
                        <button
                          type="button"
                          onClick={() => submitChoice(currentQ.questionId, opt.value)}
                          className="flex min-h-11 flex-1 items-start gap-3 rounded-md p-2 text-left text-[1.0625rem] sm:text-lg"
                        >
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded font-mono text-xs font-bold ${
                              chosen && !fb
                                ? 'bg-pine text-on-shell'
                                : fb && opt.value === fb.correctDisplayKey
                                  ? 'bg-jade text-on-shell'
                                  : fb && chosen && !fb.isCorrect
                                    ? 'bg-crimson text-on-shell'
                                    : 'bg-subtle text-ink-secondary'
                            }`}
                          >
                            {opt.value}
                          </span>
                          <span
                            className={`pretty-text leading-relaxed text-ink ${
                              struck && !chosen && !fb ? 'line-through text-ink-muted' : ''
                            }`}
                          >
                            {renderOptionText(opt)}
                          </span>
                        </button>

                        {!fb && (
                          <button
                            type="button"
                            aria-label={t.strikeAria(opt.value)}
                            aria-pressed={struck}
                            title={t.strikeTitle}
                            onClick={() => toggleStrikethrough(currentQ.questionId, opt.value)}
                            className={`inline-flex shrink-0 items-center justify-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors ${
                              struck
                                ? 'bg-shell text-on-shell'
                                : 'text-ink-muted hover:bg-subtle hover:text-ink'
                            }`}
                          >
                            <Slash className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="text-[11px]">{t.strikeShortLabel}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Instant Server Feedback (Practice Mode) + Precompiled Statutory Breakdown */}
                {feedbackMap[currentQ.questionId] && (
                  <div className="relative mt-5 space-y-3" role="status" aria-live="polite">
                    <div
                      className={`rounded-lg border p-4 text-sm ${
                        feedbackMap[currentQ.questionId].isCorrect
                          ? 'border-jade-border bg-jade-bg text-ink'
                          : 'border-crimson-border bg-crimson-bg text-ink'
                      }`}
                    >
                      <div
                        className={`flex items-center gap-2 font-bold ${
                          feedbackMap[currentQ.questionId].isCorrect ? 'text-jade' : 'text-crimson'
                        }`}
                      >
                        {feedbackMap[currentQ.questionId].isCorrect ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                        {feedbackMap[currentQ.questionId].isCorrect ? t.correctBanner : t.wrongBanner}
                        {t.correctAnswerLabel(feedbackMap[currentQ.questionId].correctDisplayKey)}
                      </div>
                      <p className="mt-2 leading-relaxed text-ink-secondary">
                        {feedbackMap[currentQ.questionId].explanation}
                      </p>
                      {feedbackMap[currentQ.questionId].reference && (
                        <div className="mt-2.5 border-t border-hairline/70 pt-2 font-mono text-xs text-ink-muted">
                          {t.statutoryRefLabel}
                          {feedbackMap[currentQ.questionId].reference}
                        </div>
                      )}
                    </div>

                    <div className="rounded-lg border border-pine-border bg-pine-tint/50 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-pine">
                          <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
                          {t.breakdownTitle}
                        </div>
                        {!breakdownMap[currentQ.questionId] && (
                          <button
                            type="button"
                            disabled={breakdownLoading}
                            onClick={() => loadStatutoryBreakdown(currentQ.questionId)}
                            className="rounded-md bg-pine px-3 py-1 text-xs font-semibold text-on-shell hover:bg-pine-hover disabled:opacity-50"
                          >
                            {breakdownLoading ? t.breakdownLoading : t.breakdownExpandBtn}
                          </button>
                        )}
                      </div>
                      {breakdownMap[currentQ.questionId] && (
                        <div className="mt-3 whitespace-pre-wrap rounded-md border border-hairline bg-surface p-3.5 text-xs leading-relaxed text-ink">
                          {breakdownMap[currentQ.questionId]}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <div role="alert" className="mt-4 rounded-lg border border-seal-border bg-seal-bg p-3 text-xs font-medium text-seal">
                    {errorMsg}
                  </div>
                )}

                <div className="relative mt-6 flex items-center justify-between border-t border-hairline pt-4">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => setIdx(i => Math.max(0, i - 1))}
                    className="rounded-lg border border-rule bg-surface px-4 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:bg-subtle hover:text-ink disabled:opacity-40"
                  >
                    {t.prevQuestion}
                  </button>
                  <div className="flex gap-2">
                    {idx < questions.length - 1 ? (
                      <button
                        type="button"
                        onClick={() => setIdx(i => i + 1)}
                        className="rounded-lg bg-pine px-5 py-2 text-xs font-semibold text-on-shell transition-colors hover:bg-pine-hover"
                      >
                        {t.nextQuestion}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSubmitConfirmOpen(true)}
                        disabled={loading}
                        className="rounded-lg bg-jade px-5 py-2 text-xs font-semibold text-on-shell transition-colors hover:bg-pine-hover"
                      >
                        {loading ? t.gradingBusy : t.submitAndViewReport}
                      </button>
                    )}
                  </div>
                </div>

                <div className="relative mt-3 hidden items-center justify-end font-mono text-[11px] text-ink-muted lg:flex">
                  {t.shortcutHintDesktop}
                </div>
              </div>

              {/* Signature Move: Compact 60-Question CBE Matrix Navigator */}
              <aside id="question-navigator" className="ledger-sheet h-fit overflow-hidden rounded-xl">
                <div className="border-b border-hairline bg-subtle/60 px-4 py-3">
                  <div className="flex items-center justify-between font-mono text-xs font-bold tabular-nums text-ink">
                    <span>{t.navigatorTitle(answeredCount, questions.length)}</span>
                    {flaggedCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-seal">
                        <Flag className="h-3 w-3" aria-hidden="true" />
                        {flaggedCount}
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4">
                  <div className="grid grid-cols-5 gap-1.5">
                    {questions.map((q, i) => {
                      const answered = Boolean(selectedMap[q.questionId]);
                      const isFlg = flagged.has(q.questionId);
                      const active = i === idx;
                      return (
                        <button
                          key={q.questionId}
                          type="button"
                          aria-label={t.navigatorJumpAria(i + 1)}
                          onClick={() => setIdx(i)}
                          className={`rounded-md py-1.5 font-mono text-xs font-bold tabular-nums transition-colors ${
                            active
                              ? 'bg-pine text-on-shell'
                              : isFlg
                                ? 'border border-seal-border bg-seal-bg text-seal'
                                : answered
                                  ? 'border border-jade-border bg-jade-bg text-jade'
                                  : 'border border-hairline bg-ground text-ink-secondary hover:bg-subtle hover:text-ink'
                          }`}
                        >
                          {i + 1}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubmitConfirmOpen(true)}
                    disabled={loading}
                    className="mt-4 w-full rounded-lg bg-shell py-2.5 text-xs font-semibold text-on-shell transition-colors hover:bg-pine-hover"
                  >
                    {t.submitEarlyBtn}
                  </button>
                </div>
              </aside>
            </div>

            {/* Sticky Mobile Bottom Action Bar (MTR thumb zone) */}
            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-surface px-4 py-2.5 shadow-lg lg:hidden">
              <div className="mx-auto flex max-w-5xl items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => setIdx(i => Math.max(0, i - 1))}
                  className="rounded-lg border border-rule bg-surface px-3.5 py-2.5 text-xs font-semibold text-ink-secondary hover:bg-subtle disabled:opacity-40"
                >
                  {t.prevQuestion}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('question-navigator')?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="rounded-lg border border-hairline bg-subtle px-3.5 py-2.5 font-mono text-xs font-bold tabular-nums text-ink hover:bg-hairline"
                >
                  {t.mobileNavBtn} {answeredCount}/{questions.length}
                </button>
                {idx < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setIdx(i => i + 1)}
                    className="rounded-lg bg-pine px-4 py-2.5 text-xs font-semibold text-on-shell hover:bg-pine-hover"
                  >
                    {t.nextQuestion}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => setSubmitConfirmOpen(true)}
                    className="rounded-lg bg-jade px-4 py-2.5 text-xs font-semibold text-on-shell hover:bg-pine-hover"
                  >
                    {loading ? t.gradingBusy : t.submitConfirmSubmitNow}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* STAGE 3: RESULT & DIAGNOSTICS */}
        {stage === 'result' && summary && (
          <div className="space-y-6">
            {/* History Save / Review Banner */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-pine-border bg-pine-tint px-4 py-2.5 text-xs">
              <div className="font-semibold text-pine">
                {resultMeta?.fromHistory
                  ? t.resultFromHistory(resultMeta.label, formatDateTime(resultMeta.completedAt))
                  : t.resultSaved(resultMeta?.label || t.tabPractice, Boolean(userId))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setLobbyTab('history');
                  setStage('lobby');
                }}
                className="font-semibold text-pine underline-offset-4 hover:underline"
              >
                {t.goHistoryList}
              </button>
            </div>

            <div className="ledger-sheet rounded-xl p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${
                      summary.passed
                        ? 'border-jade-border bg-jade-bg text-jade'
                        : 'border-crimson-border bg-crimson-bg text-crimson'
                    }`}
                  >
                    {summary.passed ? (
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    )}
                    {summary.passed
                      ? t.resultPassed(summary.passScorePct)
                      : t.resultFailed(summary.passScorePct)}
                  </span>

                  <div className="mt-3 font-mono text-4xl font-bold tabular-nums text-ink">
                    {summary.accuracyPct}%{' '}
                    <span className="font-sans text-base font-medium text-ink-muted">
                      {t.resultAnsweredOf(summary.answeredCount, summary.totalQuestions)}
                    </span>
                  </div>

                  {/* Explicit 3-stat pills: Correct / Wrong / Skipped */}
                  <div className="mt-3 flex flex-wrap gap-2 font-mono text-xs font-semibold tabular-nums">
                    <span className="rounded-md border border-jade-border bg-jade-bg px-2.5 py-1 text-jade">
                      {t.resultCorrectPill(summary.correctCount)}
                    </span>
                    <span className="rounded-md border border-crimson-border bg-crimson-bg px-2.5 py-1 text-crimson">
                      {t.resultWrongPill(summary.wrongCount)}
                    </span>
                    <span className="rounded-md border border-seal-border bg-seal-bg px-2.5 py-1 text-seal">
                      {t.resultSkippedPill(summary.skippedCount)}
                    </span>
                  </div>

                  <p className="mt-2.5 text-xs text-ink-muted">
                    {t.resultDisclaimer(summary.bundleVersion || 'p1-v1.5.0')}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadDiagnosticScorePoster({
                        exam,
                        lang,
                        summary,
                        completedAt: resultMeta?.completedAt,
                        sessionLabel: resultMeta?.label,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rule bg-surface px-4 py-2.5 text-xs font-semibold text-ink transition-colors hover:bg-subtle"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.downloadPosterBtn}
                  </button>

                  {wrongReviews.length > 0 && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() =>
                        void startSession({
                          mode: 'practice',
                          subMode: 'mistake_review',
                          onlyQuestionIds: wrongReviews.map(r => r.questionId),
                          countOverride: wrongReviews.length,
                          labelOverride: t.retakeWrongBtn(wrongReviews.length),
                        })
                      }
                      className="rounded-lg bg-crimson px-4 py-2.5 text-xs font-semibold text-on-shell hover:bg-crimson/90 disabled:opacity-50"
                    >
                      {t.retakeWrongBtn(wrongReviews.length)}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setLobbyTab('practice');
                      setStage('lobby');
                    }}
                    className="rounded-lg bg-pine px-4 py-2.5 text-xs font-semibold text-on-shell hover:bg-pine-hover"
                  >
                    {t.backLobbyBtn}
                  </button>
                </div>
              </div>

              {/* Topic Weakness Breakdown with 70% Pass Benchmark Line */}
              <div className="mt-6 border-t border-hairline pt-5">
                <h2 className="text-sm font-bold text-ink">
                  {t.topicBreakdownTitle(summary.topicBreakdown.length)}
                </h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {summary.topicBreakdown.map(tb => (
                    <div key={tb.topic} className="rounded-lg border border-hairline bg-ground/50 p-3.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-ink">{tb.topic}</span>
                        <span className={`font-mono tabular-nums ${tb.accuracyPct >= 70 ? 'text-jade' : 'text-crimson'}`}>
                          {tb.accuracyPct}% ({tb.correct}/{tb.total})
                        </span>
                      </div>
                      <div className="relative mt-2 h-2 overflow-hidden rounded-full bg-subtle">
                        <div
                          className={`h-full rounded-full ${tb.accuracyPct >= 70 ? 'bg-jade' : 'bg-crimson'}`}
                          style={{ width: `${tb.accuracyPct}%` }}
                        />
                        <div
                          aria-hidden="true"
                          title="70%"
                          className="absolute inset-y-0 left-[70%] w-0.5 bg-ink/40"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Review Section: Separated Wrong vs Skipped Tabs */}
            <div className="ledger-sheet rounded-xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setResultTab('wrong')}
                    className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                      resultTab === 'wrong'
                        ? 'bg-crimson text-on-shell'
                        : 'border border-hairline bg-subtle text-ink-secondary hover:bg-hairline'
                    }`}
                  >
                    {t.wrongTabLabel(wrongReviews.length)}
                  </button>
                  {skippedReviews.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setResultTab('skipped')}
                      className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                        resultTab === 'skipped'
                          ? 'bg-seal text-on-shell'
                          : 'border border-hairline bg-subtle text-ink-secondary hover:bg-hairline'
                      }`}
                    >
                      {t.skippedTabLabel(skippedReviews.length)}
                    </button>
                  )}
                </div>

                {resultTab === 'skipped' && skippedReviews.length > 0 && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() =>
                      void startSession({
                        mode: 'practice',
                        subMode: 'topic_practice',
                        onlyQuestionIds: skippedReviews.map(r => r.questionId),
                        countOverride: Math.min(skippedReviews.length, isEntitled ? 100 : 20),
                        labelOverride: t.redoSkippedBtn(skippedReviews.length),
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-seal px-3.5 py-2 text-xs font-semibold text-on-shell hover:bg-seal/90 disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.redoSkippedBtn(skippedReviews.length)}
                  </button>
                )}
              </div>

              {/* TAB A: ANSWERED WRONG QUESTIONS */}
              {resultTab === 'wrong' && (
                <div className="mt-4">
                  {wrongReviews.length === 0 ? (
                    <div className="rounded-lg border border-jade-border bg-jade-bg/70 p-5 text-center">
                      <p className="text-sm font-bold text-jade">
                        {summary.answeredCount === 0 ? t.wrongEmptyNoneAnswered : t.wrongEmptyAllCorrect}
                      </p>
                      {skippedReviews.length > 0 && (
                        <p className="mt-1 text-xs text-ink-secondary">
                          {t.wrongEmptyHasSkipped(skippedReviews.length)}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="divide-y divide-hairline">
                      {wrongReviews.map(r => (
                        <div key={r.questionId} className="py-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="font-mono text-xs font-semibold text-ink-muted">
                              {t.reviewPos(r.position, r.topic, r.questionId)}
                            </div>
                            <button
                              type="button"
                              onClick={() => openReportModal(r.questionId)}
                              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                                reportedIds.has(r.questionId)
                                  ? 'border-jade-border bg-jade-bg text-jade'
                                  : 'border-hairline bg-surface text-ink-secondary hover:border-crimson-border hover:bg-crimson-bg hover:text-crimson'
                              }`}
                            >
                              <MessageSquareWarning className="h-3.5 w-3.5" aria-hidden="true" />
                              {reportedIds.has(r.questionId) ? t.reported : t.reportIssue}
                            </button>
                          </div>
                          <div className="mt-1.5 text-sm font-bold leading-relaxed text-ink">{r.question}</div>
                          <div className="mt-2.5 space-y-1.5 rounded-lg border border-hairline bg-subtle/50 p-3 text-xs">
                            <div className="text-crimson">
                              {t.yourAnswer}
                              {r.selectedDisplayKey}. {r.selectedLabel}
                            </div>
                            <div className="font-semibold text-jade">
                              {t.correctAnswerPrefix}
                              {r.correctDisplayKey}. {r.correctLabel}
                            </div>
                          </div>
                          <p className="mt-2.5 text-base leading-relaxed text-ink-secondary">{r.explanation}</p>
                          {r.reference && (
                            <div className="mt-1.5 font-mono text-[11px] text-ink-muted">
                              {t.statutoryRefLabel}
                              {r.reference}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB B: SKIPPED QUESTIONS */}
              {resultTab === 'skipped' && (
                <div className="mt-4 space-y-4">
                  <div className="rounded-lg border border-seal-border bg-seal-bg/70 px-4 py-3 text-xs text-seal">
                    {t.skippedNoticePrefix}
                    <strong>{t.skippedNoticeStrong}</strong>
                    {t.skippedNoticeSuffix}
                  </div>

                  <div className="divide-y divide-hairline">
                    {skippedReviews.map(r => {
                      const isRevealed = revealedSkippedIds.has(r.questionId);
                      return (
                        <div key={r.questionId} className="py-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="font-mono text-xs font-semibold text-ink-muted">
                              {t.reviewPos(r.position, r.topic, r.questionId)} ·{' '}
                              <span className="font-sans text-seal">{t.unansweredTag}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedSkippedIds(prev => {
                                  const next = new Set(prev);
                                  if (next.has(r.questionId)) next.delete(r.questionId);
                                  else next.add(r.questionId);
                                  return next;
                                })
                              }
                              className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                isRevealed
                                  ? 'border-hairline bg-subtle text-ink-secondary hover:bg-hairline'
                                  : 'border-seal-border bg-seal-bg text-seal hover:bg-seal-bg/70'
                              }`}
                            >
                              {isRevealed ? (
                                <>
                                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                                  {t.hideAnswer}
                                </>
                              ) : (
                                <>
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                  {t.revealAnswer}
                                </>
                              )}
                            </button>
                          </div>

                          <div className="mt-1.5 text-sm font-bold leading-relaxed text-ink">{r.question}</div>

                          {isRevealed && (
                            <div className="mt-3 space-y-2 rounded-lg border border-jade-border bg-jade-bg/60 p-3.5 text-xs">
                              <div className="font-semibold text-jade">
                                {t.correctAnswerPrefix}
                                {r.correctDisplayKey}. {r.correctLabel}
                              </div>
                              <p className="leading-relaxed text-ink-secondary">{r.explanation}</p>
                              {r.reference && (
                                <div className="font-mono text-[11px] text-ink-muted">
                                  {t.statutoryRefLabel}
                                  {r.reference}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
      </>}

      {/* Mid-Exam Exit Confirmation Modal (F16) */}
      {exitConfirmOpen && stage === 'quiz' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-shell-deep/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-confirm-title"
          onClick={e => {
            if (e.target === e.currentTarget) setExitConfirmOpen(false);
          }}
        >
          <div className="ledger-modal w-full max-w-md rounded-xl p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-seal-border bg-seal-bg text-seal">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 id="exit-confirm-title" className="text-base font-bold text-ink">
                  {t.exitConfirmTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                  {mode === 'exam_sim' ? t.exitConfirmDescMock : t.exitConfirmDescPractice}
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setExitConfirmOpen(false)}
                className="rounded-lg border border-rule bg-surface px-4 py-2 text-xs font-semibold text-ink-secondary hover:bg-subtle"
              >
                {t.submitConfirmKeepWorking}
              </button>
              <button
                type="button"
                onClick={() => {
                  setExitConfirmOpen(false);
                  router.push('/');
                }}
                className="rounded-lg bg-shell px-5 py-2 text-xs font-semibold text-on-shell hover:bg-pine-hover"
              >
                {t.exitConfirmLeave}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pre-Submit Confirmation Modal (F5) */}
      {submitConfirmOpen && stage === 'quiz' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-shell-deep/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-confirm-title"
          onClick={e => {
            if (e.target === e.currentTarget && !loading) setSubmitConfirmOpen(false);
          }}
        >
          <div className="ledger-modal w-full max-w-md rounded-xl p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-seal-border bg-seal-bg text-seal">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 id="submit-confirm-title" className="text-base font-bold text-ink">
                  {t.submitConfirmTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                  {mode === 'exam_sim' ? t.submitConfirmDescMock : t.submitConfirmDescPractice}
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-hairline bg-subtle/60 p-3 text-center">
              <div>
                <div className="text-[11px] font-medium text-ink-muted">{t.submitConfirmAnswered}</div>
                <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-jade">
                  {answeredCount}/{questions.length}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-ink-muted">{t.submitConfirmUnanswered}</div>
                <div
                  className={`mt-0.5 font-mono text-lg font-bold tabular-nums ${
                    unansweredCount > 0 ? 'text-seal' : 'text-ink'
                  }`}
                >
                  {unansweredCount}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-ink-muted">{t.submitConfirmFlagged}</div>
                <div
                  className={`mt-0.5 font-mono text-lg font-bold tabular-nums ${
                    flaggedCount > 0 ? 'text-seal' : 'text-ink'
                  }`}
                >
                  {flaggedCount}
                </div>
              </div>
            </div>

            {firstUnansweredIdx >= 0 && (
              <button
                type="button"
                onClick={() => {
                  setIdx(firstUnansweredIdx);
                  setSubmitConfirmOpen(false);
                }}
                className="mt-3 w-full rounded-lg border border-seal-border bg-seal-bg py-2 text-xs font-semibold text-seal hover:bg-seal-bg/70"
              >
                {t.submitConfirmJumpUnanswered} (#{firstUnansweredIdx + 1})
              </button>
            )}

            {firstUnansweredIdx < 0 && firstFlaggedIdx >= 0 && (
              <button
                type="button"
                onClick={() => {
                  setIdx(firstFlaggedIdx);
                  setSubmitConfirmOpen(false);
                }}
                className="mt-3 w-full rounded-lg border border-seal-border bg-seal-bg py-2 text-xs font-semibold text-seal hover:bg-seal-bg/70"
              >
                {t.submitConfirmJumpFlagged} (#{firstFlaggedIdx + 1})
              </button>
            )}

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => setSubmitConfirmOpen(false)}
                className="rounded-lg border border-rule bg-surface px-4 py-2 text-xs font-semibold text-ink-secondary hover:bg-subtle"
              >
                {t.submitConfirmKeepWorking}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setSubmitConfirmOpen(false);
                  void finishQuiz();
                }}
                className="rounded-lg bg-jade px-5 py-2 text-xs font-semibold text-on-shell hover:bg-pine-hover disabled:opacity-50"
              >
                {loading ? t.gradingBusy : t.submitConfirmSubmitNow}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline Auth Modal for One-Click Cloud Sync */}
      <ScientificCalculator
        open={calculatorOpen && (stage === 'quiz' || stage === 'stream')}
        onClose={() => setCalculatorOpen(false)}
        lang={lang}
      />

      <AuthModal
        open={authOpen}
        lang={lang}
        onClose={() => setAuthOpen(false)}
        onSignedIn={email => {
          setUserEmail(email);
          setAuthOpen(false);
        }}
      />

      {/* Optional-Reason Question Feedback Modal */}
      {reportTargetId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-shell-deep/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          onClick={e => {
            if (e.target === e.currentTarget && !reportBusy) setReportTargetId(null);
          }}
        >
          <div className="ledger-modal w-full max-w-md rounded-xl p-5">
            <div className="flex items-start justify-between gap-3 border-b border-hairline pb-3">
              <div>
                <h2 id="report-modal-title" className="text-base font-bold text-ink">
                  {t.reportModalTitle}
                </h2>
                <p className="mt-0.5 font-mono text-xs text-ink-muted">{t.reportModalSubtitle(reportTargetId)}</p>
              </div>
              <button
                type="button"
                aria-label={copy.common.close}
                disabled={reportBusy}
                onClick={() => setReportTargetId(null)}
                className="rounded-lg p-1 text-ink-muted hover:bg-subtle hover:text-ink"
              >
                <XCircle className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={submitQuestionReport} className="mt-4 space-y-4">
              <div>
                <div className="mb-2 text-xs font-semibold text-ink-secondary">{t.reportReasonLabel}</div>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['wrong_answer', t.reportReasons.wrong_answer],
                      ['outdated_law', t.reportReasons.outdated_law],
                      ['ambiguous', t.reportReasons.ambiguous],
                      ['typo', t.reportReasons.typo],
                      ['other', t.reportReasons.other],
                    ] as const
                  ).map(([val, label]) => {
                    const active = reportReason === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setReportReason(active ? '' : val)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-pine text-on-shell'
                            : 'border border-hairline bg-subtle text-ink-secondary hover:bg-hairline'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="report-detail" className="mb-1.5 block text-xs font-semibold text-ink-secondary">
                  {t.reportDetailLabel}
                </label>
                <textarea
                  id="report-detail"
                  rows={3}
                  maxLength={1000}
                  value={reportDetail}
                  onChange={e => setReportDetail(e.target.value)}
                  placeholder={t.reportDetailPlaceholder}
                  className="w-full rounded-lg border border-rule bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-pine"
                />
              </div>

              {reportError && (
                <div role="alert" className="rounded-lg border border-crimson-border bg-crimson-bg px-3 py-2 text-xs text-crimson">
                  {reportError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={reportBusy}
                  onClick={() => setReportTargetId(null)}
                  className="rounded-lg border border-rule bg-surface px-4 py-2 text-xs font-semibold text-ink-secondary hover:bg-subtle"
                >
                  {copy.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={reportBusy}
                  className="rounded-lg bg-pine px-4 py-2 text-xs font-semibold text-on-shell hover:bg-pine-hover disabled:opacity-60"
                >
                  {reportBusy ? t.reportSubmitting : t.reportSubmitBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
