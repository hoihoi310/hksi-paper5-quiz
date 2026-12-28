'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  BookOpenCheck,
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
import type { PublicOption, PublicQuizQuestion, PublicStatement } from '@/lib/quiz-engine';
import { getSupabaseBrowser } from '@/lib/supabase-browser';
import { downloadDiagnosticScorePoster } from '@/lib/score-poster';
import {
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
  type FinishSummary,
  type QuestionLocalStat,
  type QuizHistoryEntry,
  type QuizSubMode,
} from '@/lib/workspace-storage';
import AuthModal from './AuthModal';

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

interface PersistedSessionState {
  version: 1;
  sessionId: string;
  mode: 'practice' | 'exam_sim';
  subMode?: QuizSubMode;
  sessionLabel?: string;
  expiresAt: string | null;
  questions: PublicQuizQuestion[];
  idx: number;
  selectedMap: Record<string, 'A' | 'B' | 'C' | 'D'>;
  strikethroughMap: Record<string, ('A' | 'B' | 'C' | 'D')[]>;
  flaggedIds: string[];
  pendingQueue: { questionId: string; displayKey: 'A' | 'B' | 'C' | 'D' }[];
}

type LobbyTab = 'practice' | 'exam_sim' | 'mistakes' | 'history';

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

  const [stage, setStage] = useState<'lobby' | 'quiz' | 'result'>('lobby');
  const [lobbyTab, setLobbyTab] = useState<LobbyTab>('practice');
  const [isOffline, setIsOffline] = useState(false);

  // Lobby settings (decoupled per tab)
  const [mode, setMode] = useState<'practice' | 'exam_sim'>('practice');
  const [activeSubMode, setActiveSubMode] = useState<QuizSubMode>('topic_practice');
  const [activeSessionLabel, setActiveSessionLabel] = useState<string>('日常主題刷題');
  const [selectedMockPool, setSelectedMockPool] = useState<string>(mockPools[0] || 'auto');
  const [topic, setTopic] = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [count, setCount] = useState(20);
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
  const [questions, setQuestions] = useState<PublicQuizQuestion[]>([]);
  const [idx, setIdx] = useState(0);
  const [selectedMap, setSelectedMap] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [strikethroughMap, setStrikethroughMap] = useState<Record<string, ('A' | 'B' | 'C' | 'D')[]>>({});
  const [feedbackMap, setFeedbackMap] = useState<Record<string, AnswerFeedback>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [pendingQueue, setPendingQueue] = useState<{ questionId: string; displayKey: 'A' | 'B' | 'C' | 'D' }[]>([]);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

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

  const sessionStorageKey = `quz_v15_active_session_${exam.id}`;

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

  // Cross-tab entitlement listener
  useEffect(() => {
    const syncEntitlement = async () => {
      try {
        const res = await fetch('/api/entitlements', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        const unlocked = Boolean(
          data.hasAllAccess || (Array.isArray(data.unlockedExams) && data.unlockedExams.includes(exam.id))
        );
        setIsEntitled(unlocked);
        router.refresh();
      } catch {
        // Ignore network errors
      }
    };
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === 'quz_entitlement_sync') void syncEntitlement();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [exam.id, router]);

  // Load local mistake notebook, quiz history, and any interrupted session on mount
  useEffect(() => {
    setIsOffline(typeof navigator !== 'undefined' ? !navigator.onLine : false);
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    setStatsMap(loadQuestionStatsMap(exam.id));
    setHistoryList(loadQuizHistory(exam.id));

    try {
      const savedSession = localStorage.getItem(sessionStorageKey);
      if (savedSession) {
        const parsed = JSON.parse(savedSession) as PersistedSessionState;
        if (parsed.version === 1 && parsed.sessionId && parsed.questions?.length > 0) {
          const expired =
            parsed.expiresAt !== null && new Date(parsed.expiresAt).getTime() <= Date.now();
          if (!expired) {
            setRestorableSession(parsed);
          } else {
            localStorage.removeItem(sessionStorageKey);
          }
        }
      }
    } catch {
      // Ignore storage access failures
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [exam.id, sessionStorageKey]);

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

  function restoreSavedSession() {
    if (!restorableSession) return;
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
    try {
      localStorage.removeItem(sessionStorageKey);
    } catch {
      // Ignore
    }
    setRestorableSession(null);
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
    const targetCount =
      overrides?.countOverride ??
      (targetIds ? Math.min(targetIds.length, isEntitled ? 100 : 20) : count);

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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examId: exam.id,
          mode: targetMode,
          mockPool: targetMode === 'exam_sim' && selectedMockPool !== 'auto' ? selectedMockPool : undefined,
          onlyQuestionIds: targetIds && targetIds.length > 0 ? targetIds : undefined,
          count: targetCount,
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

      setMode(targetMode);
      setActiveSubMode(targetSubMode);
      setActiveSessionLabel(computedLabel);
      setSessionId(data.sessionId);
      setExpiresAt(data.expiresAt || null);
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
    const res = await fetch('/api/billing/redeem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: redeemInput, userId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setRedeemNote({ type: 'err', text: data.error || '無效的兌換碼' });
    } else {
      const unlockedList: string[] = Array.isArray(data.unlockedExams) ? data.unlockedExams : [];
      const coversThisExam = unlockedList.includes(exam.id);
      if (coversThisExam) {
        setIsEntitled(true);
        setShowRedeemForm(false);
        setRedeemNote({
          type: 'ok',
          text: `已解鎖：${data.planLabel}，現在可使用全部 ${totalQuestions} 題並開立公司報銷收據！`,
        });
      } else {
        setRedeemNote({
          type: 'err',
          text: `已兌換「${data.planLabel}」，但此方案未包含 HKSI ${exam.code}。`,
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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examId: exam.id, questionId, lang }),
      });
      const data = await res.json();
      if (res.ok && data.reply) {
        setBreakdownMap(prev => ({ ...prev, [questionId]: data.reply }));
      }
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
        <div className="space-y-2">
          <div>{zhText}</div>
          <div className="text-base font-medium text-slate-600">{q.questionEn}</div>
        </div>
      );
    }
    return primary;
  }

  function renderStatementText(s: PublicStatement) {
    const zh = lang === 'zh-Hans' ? s.zhHans : s.zhHant;
    if (bilingualCompare && s.en) {
      return (
        <div>
          <div>{zh}</div>
          <div className="text-xs text-slate-500">{s.en}</div>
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
          <div className="text-xs text-slate-500">{opt.labelEn}</div>
        </div>
      );
    }
    if (lang === 'en' && opt.labelEn) return opt.labelEn;
    return zh;
  }

  function formatTime(sec: number) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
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

  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-blue-600">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            返回科目總覽
          </Link>

          <div className="text-center">
            <div className="text-sm font-bold text-slate-900">
              HKSI {exam.code} · {exam.title[lang]}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(isOffline || pendingQueue.length > 0) && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900">
                <WifiOff className="h-3 w-3" aria-hidden="true" />
                離線暫存中（待同步 {pendingQueue.length}）
              </span>
            )}

            {stage !== 'quiz' &&
              (userId ? (
                <span
                  title={userEmail || '已登入雲端同步'}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    syncStatus === 'synced'
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                      : syncStatus === 'syncing'
                        ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Cloud className="h-3 w-3" aria-hidden="true" />
                  {syncStatus === 'syncing' ? '同步中...' : '已雲端同步'}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <LogIn className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                  登入同步進度
                </button>
              ))}

            {stage === 'quiz' && secondsLeft !== null && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono text-xs font-bold ${
                  secondsLeft < 300 ? 'bg-red-100 text-red-700' : 'bg-slate-900 text-white'
                }`}
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {formatTime(secondsLeft)}
              </span>
            )}

            {stage === 'quiz' && hasBilingualCurrent && (
              <button
                type="button"
                aria-pressed={bilingualCompare}
                onClick={() => setBilingualCompare(v => !v)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  bilingualCompare
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                中英對照
              </button>
            )}

            <select
              value={lang}
              aria-label="作答介面語言切換"
              onChange={e => setLang(e.target.value as Lang)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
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
              <div className="flex flex-col justify-between gap-3 rounded-2xl border-2 border-blue-500 bg-blue-50/80 p-4 sm:flex-row sm:items-center">
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    偵測到上次未完成的{restorableSession.mode === 'exam_sim' ? ' 1:1 仿真機考' : '刷題練習'}（已答{' '}
                    {Object.keys(restorableSession.selectedMap).length} / {restorableSession.questions.length} 題）
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600">
                    系統已自動保存你的作答進度、刪去法劃線與後端剩餘時間，可無損繼續作答。
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={restoreSavedSession}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    無損恢復作答
                  </button>
                  <button
                    type="button"
                    onClick={discardSavedSession}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    放棄舊卷
                  </button>
                </div>
              </div>
            )}

            {/* Compact Entitlement Strip (keeps learning actions front-and-center) */}
            <div
              className={`rounded-2xl border px-4 py-3 ${
                isEntitled ? 'border-emerald-200 bg-emerald-50/60' : 'border-amber-200 bg-amber-50/60'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                  {isEntitled ? (
                    <Unlock className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <Lock className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  )}
                  <span>
                    {isEntitled
                      ? `已解鎖完整題庫（共 ${totalQuestions} 題）`
                      : `免費體驗模式（精選 ${freeQuestions} / ${totalQuestions} 題）`}
                  </span>
                </div>

                {isEntitled ? (
                  <Link
                    href="/account"
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-300 hover:bg-emerald-50"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    公司報銷收據
                  </Link>
                ) : (
                  <div className="flex items-center gap-2">
                    <Link
                      href="/#pricing"
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                    >
                      查看方案
                    </Link>
                    <button
                      type="button"
                      onClick={() => setShowRedeemForm(v => !v)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-600"
                    >
                      <KeyRound className="h-3 w-3" aria-hidden="true" />
                      {showRedeemForm ? '收合兌換碼' : '兌換碼解鎖'}
                    </button>
                  </div>
                )}
              </div>

              {!isEntitled && showRedeemForm && (
                <form onSubmit={handleQuickRedeem} className="mt-3 flex flex-wrap gap-2 border-t border-amber-200/70 pt-3">
                  <input
                    value={redeemInput}
                    onChange={e => setRedeemInput(e.target.value)}
                    placeholder="輸入 FPS / B2B 兌換碼"
                    aria-label="輸入 FPS 兌換碼"
                    className="w-48 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-mono uppercase"
                  />
                  <button
                    type="submit"
                    disabled={!redeemInput.trim()}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-600 disabled:opacity-50"
                  >
                    確認解鎖
                  </button>
                </form>
              )}

              {redeemNote && (
                <div
                  className={`mt-2 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    redeemNote.type === 'ok'
                      ? 'bg-emerald-100/80 text-emerald-800'
                      : 'bg-red-50 text-red-700'
                  }`}
                >
                  {redeemNote.text}
                </div>
              )}
            </div>

            {/* Quick Learning Progress Strip (clickable shortcuts to Mistake Book & History) */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5">
                <div className="text-xs font-medium text-slate-500">累計練習題次</div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-2xl font-extrabold text-slate-900">{cumulativeAnswered}</span>
                  <span className="text-xs text-slate-500">題次</span>
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  {userId ? '已連結帳號並支援跨裝置同步' : '本機即時保存 · 登入可跨裝置同步'}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setLobbyTab('mistakes')}
                className={`rounded-2xl border px-4 py-3.5 text-left transition ${
                  mistakeEntries.length > 0
                    ? 'border-rose-200 bg-rose-50/40 hover:border-rose-400'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                  <span>智慧錯題本</span>
                  <span className="text-[11px] font-bold text-rose-600">前往攻克 →</span>
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span
                    className={`text-2xl font-extrabold ${
                      mistakeEntries.length > 0 ? 'text-rose-600' : 'text-slate-900'
                    }`}
                  >
                    {mistakeEntries.length}
                  </span>
                  <span className="text-xs text-slate-500">題待攻克</span>
                </div>
                <div className="mt-1 text-[11px] text-slate-500">連續答對 2 次自動移出錯題本</div>
              </button>

              <button
                type="button"
                onClick={() => setLobbyTab('history')}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-left transition hover:border-blue-300"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                  <span>作答歷史紀錄</span>
                  <span className="text-[11px] font-bold text-blue-600">查看全部 →</span>
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-slate-900">{historyList.length}</span>
                  <span className="text-xs text-slate-500">場已批改</span>
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {latestHistory
                    ? `最近一次：${latestHistory.accuracyPct}%（${formatDateTime(latestHistory.completedAt)}）`
                    : '交卷後自動保存，隨時回看與下載成績單'}
                </div>
              </button>
            </div>

            {/* 4 Independent Primary Navigation Tabs */}
            <nav
              aria-label="刷題工作台主要功能分頁"
              className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-100/80 p-1.5 sm:grid-cols-4"
            >
              {(
                [
                  {
                    id: 'practice' as const,
                    label: '日常主題刷題',
                    icon: BookOpen,
                    badge: null,
                    badgeTone: '',
                  },
                  {
                    id: 'exam_sim' as const,
                    label: '1:1 仿真機考',
                    icon: Clock,
                    badge: null,
                    badgeTone: '',
                  },
                  {
                    id: 'mistakes' as const,
                    label: '智慧錯題本',
                    icon: AlertTriangle,
                    badge: mistakeEntries.length > 0 ? mistakeEntries.length : null,
                    badgeTone: 'bg-rose-600 text-white',
                  },
                  {
                    id: 'history' as const,
                    label: '作答歷史',
                    icon: History,
                    badge: historyList.length > 0 ? historyList.length : null,
                    badgeTone: 'bg-slate-700 text-white',
                  },
                ]
              ).map(tab => {
                const Icon = tab.icon;
                const active = lobbyTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setLobbyTab(tab.id);
                      setErrorMsg(null);
                    }}
                    className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition sm:text-sm ${
                      active
                        ? 'bg-white text-blue-700 shadow-sm ring-1 ring-slate-200'
                        : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                    {tab.badge !== null && (
                      <span
                        className={`inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none ${tab.badgeTone}`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {errorMsg && (
              <div className="rounded-xl bg-red-50 p-3.5 text-sm font-medium text-red-700">{errorMsg}</div>
            )}

            {/* TAB 1: DAILY TOPIC PRACTICE */}
            {lobbyTab === 'practice' && (
              <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div>
                  <div className="text-xs font-bold text-blue-600">日常主題刷題</div>
                  <h2 className="mt-1 text-lg font-bold text-slate-900">按章節專項練習 · 即時判題與法條拆解</h2>
                  <p className="mt-1 text-xs text-slate-600">
                    與模擬考題池嚴格隔離，每答完一題立即揭曉法規依據；答錯題目會自動同步至「智慧錯題本」。
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500">考綱章節（Topic）</label>
                    <select
                      value={topic}
                      onChange={e => setTopic(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    >
                      <option value="all">全部章節</option>
                      {topics.map(t => (
                        <option key={t.name} value={t.name}>
                          {t.name}（{t.count} 題）
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500">難度（Difficulty）</label>
                    <select
                      value={difficulty}
                      onChange={e => setDifficulty(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    >
                      <option value="all">全部難度</option>
                      {difficulties.map(d => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500">
                      單次題數{!isEntitled ? '（免費上限 20）' : ''}
                    </label>
                    <select
                      value={count}
                      onChange={e => setCount(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    >
                      {[5, 10, 20, ...(isEntitled ? [40, 60] : [])].map(n => (
                        <option key={n} value={n}>
                          {n} 題
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    動態洗牌 A/B/C/D 選項，支援右鍵或按鈕劃掉排除干擾項
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void startSession({
                        mode: 'practice',
                        subMode: 'topic_practice',
                      })
                    }
                    disabled={loading}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    {loading ? '安全發卷中...' : '開始主題刷題'}
                  </button>
                </div>
              </section>
            )}

            {/* TAB 2: 1:1 CBE MOCK EXAM */}
            {lobbyTab === 'exam_sim' && (
              <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div>
                  <div className="text-xs font-bold text-indigo-600">1:1 仿真電腦機考（HKSI CBE）</div>
                  <h2 className="mt-1 text-lg font-bold text-slate-900">
                    {exam.examQuestionCount} 題 · {exam.examDurationMinutes} 分鐘 · {exam.passScorePct}% 及格目標線
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">
                    完整還原 HKSI 試場規則：考試期間不提前揭曉答案，支援選項刪去法、標記覆核、中英即時對照與斷網無損復原；交卷後自動存入作答歷史並產出完整章節診斷成績單。
                  </p>
                </div>

                {mockPools.length > 0 && isEntitled && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <label className="block text-xs font-semibold text-slate-600">
                      選擇隔離平行模擬卷（與日常練習零重疊，開考後鎖定版本快照）
                    </label>
                    <select
                      value={selectedMockPool}
                      onChange={e => setSelectedMockPool(e.target.value)}
                      className="mt-2 w-full max-w-xs rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      {mockPools.map((mp, i) => (
                        <option key={mp} value={mp}>
                          平行模擬卷 Mock {i + 1}（{mp.toUpperCase()}）
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    伺服器端嚴格計時與判題，交卷前絕不下發正解至瀏覽器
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
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    {loading ? '安全發卷中...' : '開始 1:1 仿真機考'}
                  </button>
                </div>
              </section>
            )}

            {/* TAB 3: SMART MISTAKE BOOK */}
            {lobbyTab === 'mistakes' && (
              <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold text-rose-600">智慧錯題本</div>
                    <h2 className="mt-1 text-lg font-bold text-slate-900">
                      待攻克錯題（共 {mistakeEntries.length} 題）
                    </h2>
                    <p className="mt-1 text-xs text-slate-600">
                      凡在練習或模擬考中答錯的題目皆會自動收錄；同一題<strong>連續答對 2 次</strong>即自動移出錯題本。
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
                              ? `智慧錯題本重刷（${filteredMistakeEntries.length} 題）`
                              : `錯題本重刷 · ${mistakeTopicFilter}`,
                        })
                      }
                      className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-rose-700 disabled:opacity-50"
                    >
                      <Play className="h-4 w-4" aria-hidden="true" />
                      {loading
                        ? '載入錯題中...'
                        : mistakeTopicFilter === 'all'
                          ? `一鍵重刷全部錯題（${filteredMistakeEntries.length} 題）`
                          : `重刷 ${mistakeTopicFilter} 錯題（${filteredMistakeEntries.length} 題）`}
                    </button>
                  )}
                </div>

                {mistakeEntries.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
                    <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" aria-hidden="true" />
                    <div className="mt-2 text-sm font-bold text-slate-800">目前沒有待攻克錯題</div>
                    <p className="mt-1 text-xs text-slate-500">
                      在「日常主題刷題」或「1:1 仿真機考」中答錯的題目，會自動出現在這裡方便集中消滅。
                    </p>
                    <button
                      type="button"
                      onClick={() => setLobbyTab('practice')}
                      className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      前往日常主題刷題
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Topic Filter Pills */}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setMistakeTopicFilter('all')}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                          mistakeTopicFilter === 'all'
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        全部章節（{mistakeEntries.length}）
                      </button>
                      {mistakeTopics.map(t => (
                        <button
                          key={t.topic}
                          type="button"
                          onClick={() => setMistakeTopicFilter(t.topic)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                            mistakeTopicFilter === t.topic
                              ? 'bg-rose-600 text-white'
                              : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                          }`}
                        >
                          {t.topic}（{t.count}）
                        </button>
                      ))}
                    </div>

                    {/* Mistake Question List */}
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                      {filteredMistakeEntries.slice(0, 50).map(item => (
                        <div
                          key={item.questionId}
                          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono font-bold text-slate-800">{item.questionId}</span>
                              <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                {item.topic}
                              </span>
                              <span className="text-[11px] text-rose-600">累計答錯 {item.wrong} 次</span>
                            </div>
                            {item.questionPreview && (
                              <p className="mt-1 truncate text-xs text-slate-600">{item.questionPreview}</p>
                            )}
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                              item.streakCorrect === 1
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            移出進度 {item.streakCorrect}/2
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
              <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-600">作答歷史紀錄</div>
                    <h2 className="mt-1 text-lg font-bold text-slate-900">
                      已批改場次（共 {historyList.length} 筆）
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      每次交卷自動保留完整得分、章節表現與當次詳解，點擊任一場次即可隨時重看或重新下載診斷成績單。
                    </p>
                  </div>

                  {!userId && (
                    <button
                      type="button"
                      onClick={() => setAuthOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
                      目前僅存於本機 · 登入開啟雲端同步
                    </button>
                  )}
                </div>

                {historyList.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
                    <History className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
                    <div className="mt-2 text-sm font-bold text-slate-800">尚無作答歷史紀錄</div>
                    <p className="mt-1 text-xs text-slate-500">
                      完成任一場「日常主題刷題」或「1:1 仿真機考」並交卷批改後，系統會自動在此保存紀錄。
                    </p>
                    <button
                      type="button"
                      onClick={() => setLobbyTab('practice')}
                      className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      立即開始刷題
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {historyList.map(entry => (
                      <div
                        key={entry.id}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/40 p-4 transition hover:border-blue-300 hover:bg-white"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                entry.subMode === 'exam_sim'
                                  ? 'bg-indigo-100 text-indigo-800'
                                  : entry.subMode === 'mistake_review'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-blue-100 text-blue-800'
                              }`}
                            >
                              {entry.subMode === 'exam_sim'
                                ? '仿真機考'
                                : entry.subMode === 'mistake_review'
                                  ? '錯題重刷'
                                  : '主題刷題'}
                            </span>
                            <span className="text-sm font-bold text-slate-900">{entry.label}</span>
                            <span className="text-xs text-slate-400">{formatDateTime(entry.completedAt)}</span>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                            <span
                              className={`font-extrabold ${
                                entry.passed ? 'text-emerald-700' : 'text-rose-600'
                              }`}
                            >
                              得分 {entry.accuracyPct}%（{entry.passed ? '達標' : '待加強'}）
                            </span>
                            <span className="text-slate-600">答對 {entry.correctCount}</span>
                            <span className="text-rose-600">答錯 {entry.wrongCount}</span>
                            <span className="text-amber-700">未答 {entry.skippedCount}</span>
                            <span className="text-slate-400">共 {entry.totalQuestions} 題</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openHistoryEntry(entry)}
                            className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                          >
                            查看診斷與解析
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
                            aria-label="下載此場診斷成績單"
                            title="下載此場診斷成績單"
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            成績單
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteHistory(entry.id)}
                            aria-label="刪除此筆紀錄"
                            title="刪除此筆紀錄"
                            className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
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
          <div className="grid gap-6 lg:grid-cols-[1fr_240px]">
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              {/* Subtle Dynamic Anti-Sharing Session Watermark (INV-07) */}
              {watermarkTag && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden opacity-[0.04]"
                >
                  <div className="-rotate-12 whitespace-nowrap font-mono text-3xl font-extrabold tracking-widest text-slate-900">
                    {watermarkTag} · {watermarkTag}
                  </div>
                </div>
              )}

              <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-sm font-bold text-slate-900">
                    第 {idx + 1} / {questions.length} 題
                  </span>
                  <span className="ml-2 text-xs text-slate-500">
                    {currentQ.topic} · {currentQ.subtopic}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                    {currentQ.difficulty}
                  </span>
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
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      flagged.has(currentQ.questionId)
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                    {flagged.has(currentQ.questionId) ? '已標記' : '標記覆核'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openReportModal(currentQ.questionId)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      reportedIds.has(currentQ.questionId)
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-700'
                    }`}
                  >
                    <MessageSquareWarning className="h-3.5 w-3.5" aria-hidden="true" />
                    {reportedIds.has(currentQ.questionId) ? '已反饋' : '錯題反饋'}
                  </button>
                </div>
              </div>

              <h2 className="relative mt-5 text-lg font-bold leading-relaxed text-slate-900">
                {renderQuestionStem(currentQ)}
              </h2>

              {/* Complex MCQ Roman-Numeral Statements Block (I, II, III, IV) */}
              {currentQ.statements && currentQ.statements.length > 0 && (
                <div className="relative mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-sm text-slate-800">
                  {currentQ.statements.map(st => (
                    <div key={st.id} className="flex items-start gap-2.5">
                      <span className="min-w-[2rem] font-mono text-xs font-bold text-slate-600">
                        ({st.id})
                      </span>
                      <div className="pretty-text leading-relaxed">{renderStatementText(st)}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Options List with CBE Strikethrough Elimination */}
              <div className="relative mt-5 space-y-3">
                {currentQ.options.map(opt => {
                  const chosen = selectedMap[currentQ.questionId] === opt.value;
                  const struck = (strikethroughMap[currentQ.questionId] || []).includes(opt.value);
                  const fb = feedbackMap[currentQ.questionId];

                  let style = 'border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/40';
                  if (fb) {
                    if (opt.value === fb.correctDisplayKey) style = 'border-emerald-500 bg-emerald-50';
                    else if (chosen && !fb.isCorrect) style = 'border-red-400 bg-red-50';
                  } else if (chosen) {
                    style = 'border-blue-600 bg-blue-50 ring-1 ring-blue-600';
                  } else if (struck) {
                    style = 'border-slate-200 bg-slate-50/70 opacity-55';
                  }

                  return (
                    <div
                      key={opt.value}
                      onContextMenu={e => {
                        e.preventDefault();
                        toggleStrikethrough(currentQ.questionId, opt.value);
                      }}
                      className={`flex items-stretch gap-2 rounded-xl border p-2 transition ${style}`}
                    >
                      <button
                        type="button"
                        onClick={() => submitChoice(currentQ.questionId, opt.value)}
                        className="flex flex-1 items-start gap-3 rounded-lg p-2 text-left text-sm"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 font-bold text-slate-700">
                          {opt.value}
                        </span>
                        <span
                          className={`pretty-text leading-relaxed text-slate-800 ${
                            struck && !chosen && !fb ? 'line-through text-slate-400' : ''
                          }`}
                        >
                          {renderOptionText(opt)}
                        </span>
                      </button>

                      {!fb && (
                        <button
                          type="button"
                          aria-label={`劃掉排除選項 ${opt.value}`}
                          aria-pressed={struck}
                          title="刪去法：劃掉排除此干擾項（亦可直接對選項按滑鼠右鍵）"
                          onClick={() => toggleStrikethrough(currentQ.questionId, opt.value)}
                          className={`inline-flex shrink-0 items-center justify-center rounded-lg px-2.5 text-xs font-semibold transition ${
                            struck
                              ? 'bg-slate-700 text-white'
                              : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                          }`}
                        >
                          <Slash className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Instant Server Feedback (Practice Mode) + Zero-Hallucination Precompiled Statutory Breakdown */}
              {feedbackMap[currentQ.questionId] && (
                <div className="relative mt-5 space-y-3">
                  <div
                    className={`rounded-xl p-4 text-sm ${
                      feedbackMap[currentQ.questionId].isCorrect
                        ? 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200'
                        : 'bg-red-50 text-red-900 ring-1 ring-red-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold">
                      {feedbackMap[currentQ.questionId].isCorrect ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-600" aria-hidden="true" />
                      )}
                      {feedbackMap[currentQ.questionId].isCorrect ? '答對！' : '答錯（已自動加入智慧錯題本）'}（正確答案：
                      {feedbackMap[currentQ.questionId].correctDisplayKey}）
                    </div>
                    <p className="mt-2 leading-relaxed">{feedbackMap[currentQ.questionId].explanation}</p>
                    {feedbackMap[currentQ.questionId].reference && (
                      <div className="mt-2 text-xs opacity-75">
                        公開法規依據：{feedbackMap[currentQ.questionId].reference}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                        <BookOpenCheck className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                        法規條文與考場陷阱深度拆解（受控審定版）
                      </div>
                      {!breakdownMap[currentQ.questionId] && (
                        <button
                          type="button"
                          disabled={breakdownLoading}
                          onClick={() => loadStatutoryBreakdown(currentQ.questionId)}
                          className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                        >
                          {breakdownLoading ? '載入中...' : '展開考場排除要點'}
                        </button>
                      )}
                    </div>
                    {breakdownMap[currentQ.questionId] && (
                      <div className="mt-3 whitespace-pre-wrap rounded-lg bg-white p-3 text-xs leading-relaxed text-slate-800 ring-1 ring-indigo-100">
                        {breakdownMap[currentQ.questionId]}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="mt-4 rounded-xl bg-amber-50 p-3 text-xs font-medium text-amber-900">
                  {errorMsg}
                </div>
              )}

              <div className="relative mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => setIdx(i => Math.max(0, i - 1))}
                  className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40"
                >
                  上一題
                </button>
                <div className="flex gap-2">
                  {idx < questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setIdx(i => i + 1)}
                      className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      下一題
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={finishQuiz}
                      disabled={loading}
                      className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      {loading ? '批改中...' : '交卷並查看診斷報告'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Right Sidebar: Question Navigator Grid */}
            <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-bold text-slate-900">
                題號導覽（已答 {Object.keys(selectedMap).length} / {questions.length}）
              </div>
              <div className="mt-3 grid grid-cols-5 gap-1.5">
                {questions.map((q, i) => {
                  const answered = Boolean(selectedMap[q.questionId]);
                  const isFlg = flagged.has(q.questionId);
                  const active = i === idx;
                  return (
                    <button
                      key={q.questionId}
                      type="button"
                      aria-label={`跳至第 ${i + 1} 題`}
                      onClick={() => setIdx(i)}
                      className={`rounded-lg py-1.5 text-xs font-bold transition ${
                        active
                          ? 'bg-blue-600 text-white'
                          : isFlg
                            ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-400'
                            : answered
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={finishQuiz}
                disabled={loading}
                className="mt-4 w-full rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                提前交卷批改
              </button>
            </aside>
          </div>
        )}

        {/* STAGE 3: RESULT & DIAGNOSTICS */}
        {stage === 'result' && summary && (
          <div className="space-y-6">
            {/* History Save / Review Banner */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs">
              <div className="font-semibold text-blue-900">
                {resultMeta?.fromHistory
                  ? `歷史紀錄回顧：${resultMeta.label}（${formatDateTime(resultMeta.completedAt)}）`
                  : `✓ 本次作答（${resultMeta?.label || '測驗'}）已自動保存至「作答歷史」${userId ? '並同步至雲端' : ''}`}
              </div>
              <button
                type="button"
                onClick={() => {
                  setLobbyTab('history');
                  setStage('lobby');
                }}
                className="font-bold text-blue-700 hover:underline"
              >
                前往作答歷史列表 →
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                      summary.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {summary.passed ? (
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    )}
                    {summary.passed
                      ? `達平台練習目標（≥ ${summary.passScorePct}% 及格線）`
                      : `未達 ${summary.passScorePct}% 目標線，答錯題目已收錄至智慧錯題本`}
                  </span>

                  <div className="mt-3 text-4xl font-extrabold text-slate-900">
                    {summary.accuracyPct}%{' '}
                    <span className="text-base font-semibold text-slate-500">
                      （已作答 {summary.answeredCount} / {summary.totalQuestions} 題）
                    </span>
                  </div>

                  {/* Explicit 3-stat pills: Correct / Wrong / Skipped */}
                  <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
                    <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700">
                      答對 {summary.correctCount} 題
                    </span>
                    <span className="rounded-lg bg-rose-50 px-2.5 py-1 text-rose-700">
                      答錯 {summary.wrongCount} 題
                    </span>
                    <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-800">
                      未作答 {summary.skippedCount} 題
                    </span>
                  </div>

                  <p className="mt-2 text-xs text-slate-500">
                    說明：以上為本次測驗觀察得分與章節表現，不代表官方通過概率預測（鎖定題庫版本：{summary.bundleVersion || 'p1-v1.5.0'}）。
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
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    下載診斷成績單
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
                          labelOverride: `重刷本次錯題（${wrongReviews.length} 題）`,
                        })
                      }
                      className="rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      重刷本次錯題（{wrongReviews.length}）
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setLobbyTab('practice');
                      setStage('lobby');
                    }}
                    className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    返回刷題大廳
                  </button>
                </div>
              </div>

              {/* Topic Weakness Breakdown */}
              <div className="mt-6 border-t border-slate-100 pt-5">
                <h3 className="text-sm font-bold text-slate-900">
                  各考綱章節觀察得分（共 {summary.topicBreakdown.length} 章）
                </h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {summary.topicBreakdown.map(t => (
                    <div key={t.topic} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-slate-800">{t.topic}</span>
                        <span className={t.accuracyPct >= 70 ? 'text-emerald-700' : 'text-red-600'}>
                          {t.accuracyPct}% ({t.correct}/{t.total})
                        </span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full ${t.accuracyPct >= 70 ? 'bg-emerald-500' : 'bg-red-500'}`}
                          style={{ width: `${t.accuracyPct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Review Section: Separated Wrong vs Skipped Tabs (Scheme B: Skipped hidden by default!) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setResultTab('wrong')}
                    className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                      resultTab === 'wrong'
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    本次答錯詳解（{wrongReviews.length} 題）
                  </button>
                  {skippedReviews.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setResultTab('skipped')}
                      className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                        resultTab === 'skipped'
                          ? 'bg-amber-600 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      未作答題目（{skippedReviews.length} 題 · 預設隱藏答案）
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
                        labelOverride: `補做未作答題目（${skippedReviews.length} 題）`,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    補做這 {skippedReviews.length} 道未答題
                  </button>
                )}
              </div>

              {/* TAB A: ANSWERED WRONG QUESTIONS */}
              {resultTab === 'wrong' && (
                <div className="mt-4">
                  {wrongReviews.length === 0 ? (
                    <div className="rounded-xl bg-emerald-50/70 p-5 text-center">
                      <p className="text-sm font-bold text-emerald-800">
                        {summary.answeredCount === 0
                          ? '本次尚未作答任何題目。'
                          : '太棒了！已作答的題目全數答對，沒有答錯題目。'}
                      </p>
                      {skippedReviews.length > 0 && (
                        <p className="mt-1 text-xs text-slate-600">
                          另有 {skippedReviews.length} 題未作答（已預設隱藏答案以避免劇透，可切換上方分頁查看或補做）。
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {wrongReviews.map(r => (
                        <div key={r.questionId} className="py-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs font-semibold text-slate-500">
                              第 {r.position} 題 · {r.topic} · {r.questionId}
                            </div>
                            <button
                              type="button"
                              onClick={() => openReportModal(r.questionId)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                                reportedIds.has(r.questionId)
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-700'
                              }`}
                            >
                              <MessageSquareWarning className="h-3.5 w-3.5" aria-hidden="true" />
                              {reportedIds.has(r.questionId) ? '已反饋' : '錯題反饋'}
                            </button>
                          </div>
                          <div className="mt-1 text-sm font-bold text-slate-900">{r.question}</div>
                          <div className="mt-2 space-y-1 rounded-xl bg-slate-50 p-3 text-xs">
                            <div className="text-red-700">
                              你的答案：{r.selectedDisplayKey}. {r.selectedLabel}
                            </div>
                            <div className="font-semibold text-emerald-700">
                              正確答案：{r.correctDisplayKey}. {r.correctLabel}
                            </div>
                          </div>
                          <p className="mt-2 text-xs leading-relaxed text-slate-700">{r.explanation}</p>
                          {r.reference && (
                            <div className="mt-1 text-[11px] text-slate-400">公開法規出處：{r.reference}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB B: SKIPPED QUESTIONS (Hidden by default; per-question manual reveal) */}
              {resultTab === 'skipped' && (
                <div className="mt-4 space-y-4">
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
                    為避免劇透影響後續刷題效果，未作答題目<strong>預設不展示正確答案與解析</strong>。建議直接點擊右上角「補做未答題」，或針對單題手動點擊「揭曉答案」。
                  </div>

                  <div className="divide-y divide-slate-100">
                    {skippedReviews.map(r => {
                      const isRevealed = revealedSkippedIds.has(r.questionId);
                      return (
                        <div key={r.questionId} className="py-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs font-semibold text-slate-500">
                              第 {r.position} 題 · {r.topic} · {r.questionId} ·{' '}
                              <span className="text-amber-700">未作答</span>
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
                              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                isRevealed
                                  ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                  : 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                              }`}
                            >
                              {isRevealed ? (
                                <>
                                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                                  隱藏答案
                                </>
                              ) : (
                                <>
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                  揭曉答案
                                </>
                              )}
                            </button>
                          </div>

                          <div className="mt-1 text-sm font-bold text-slate-900">{r.question}</div>

                          {isRevealed && (
                            <div className="mt-3 space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs">
                              <div className="font-semibold text-emerald-800">
                                正確答案：{r.correctDisplayKey}. {r.correctLabel}
                              </div>
                              <p className="leading-relaxed text-slate-700">{r.explanation}</p>
                              {r.reference && (
                                <div className="text-[11px] text-slate-500">公開法規出處：{r.reference}</div>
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

      {/* Inline Auth Modal for One-Click Cloud Sync */}
      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSignedIn={email => {
          setUserEmail(email);
          setAuthOpen(false);
        }}
      />

      {/* Optional-Reason Question Feedback Modal */}
      {reportTargetId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          onClick={e => {
            if (e.target === e.currentTarget && !reportBusy) setReportTargetId(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="report-modal-title" className="text-base font-bold text-slate-900">
                  錯題反饋
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  題號：<span className="font-mono font-semibold text-slate-700">{reportTargetId}</span>（原因與說明皆可選填，直接送出亦可）
                </p>
              </div>
              <button
                type="button"
                aria-label="關閉視窗"
                disabled={reportBusy}
                onClick={() => setReportTargetId(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <XCircle className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={submitQuestionReport} className="mt-4 space-y-4">
              <div>
                <div className="mb-2 text-xs font-semibold text-slate-700">問題類型（選填）</div>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['wrong_answer', '答案有誤'],
                      ['outdated_law', '法規已過時'],
                      ['ambiguous', '題意／選項不清'],
                      ['typo', '錯字／翻譯問題'],
                      ['other', '其他'],
                    ] as const
                  ).map(([val, label]) => {
                    const active = reportReason === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setReportReason(active ? '' : val)}
                        className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                          active
                            ? 'bg-blue-600 text-white'
                            : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="report-detail" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  補充原因（選填，可留空）
                </label>
                <textarea
                  id="report-detail"
                  rows={3}
                  maxLength={1000}
                  value={reportDetail}
                  onChange={e => setReportDetail(e.target.value)}
                  placeholder="例如：答案應為 B、條文已修訂或文字有誤…（不填也可直接按送出）"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {reportError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {reportError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={reportBusy}
                  onClick={() => setReportTargetId(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={reportBusy}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {reportBusy ? '送出中...' : '送出反饋'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
