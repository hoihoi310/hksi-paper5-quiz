'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Flag,
  KeyRound,
  Languages,
  Lock,
  MessageSquareWarning,
  Play,
  RotateCcw,
  ShieldCheck,
  Slash,
  Unlock,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { ExamMeta, Lang } from '@/lib/catalog';
import type { PublicOption, PublicQuizQuestion, PublicStatement } from '@/lib/quiz-engine';
import { getSupabaseBrowser } from '@/lib/supabase-browser';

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

interface FinishSummary {
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  accuracyPct: number;
  passScorePct: number;
  passed: boolean;
  bundleVersion?: string;
  topicBreakdown: { topic: string; correct: number; total: number; accuracyPct: number }[];
  reviews: {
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
  }[];
}

interface QuestionLocalStat {
  attempts: number;
  wrong: number;
  streakCorrect: number;
  inMistakeBook: boolean;
}

interface PersistedSessionState {
  version: 1;
  sessionId: string;
  mode: 'practice' | 'exam_sim';
  expiresAt: string | null;
  questions: PublicQuizQuestion[];
  idx: number;
  selectedMap: Record<string, 'A' | 'B' | 'C' | 'D'>;
  strikethroughMap: Record<string, ('A' | 'B' | 'C' | 'D')[]>;
  flaggedIds: string[];
  pendingQueue: { questionId: string; displayKey: 'A' | 'B' | 'C' | 'D' }[];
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
  const [stage, setStage] = useState<'lobby' | 'quiz' | 'result'>('lobby');
  const [isOffline, setIsOffline] = useState(false);

  // Lobby settings
  const [mode, setMode] = useState<'practice' | 'exam_sim'>('practice');
  const [practiceScope, setPracticeScope] = useState<'all_pool' | 'mistakes_only'>('all_pool');
  const [selectedMockPool, setSelectedMockPool] = useState<string>(mockPools[0] || 'auto');
  const [topic, setTopic] = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [count, setCount] = useState(20);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Smart Mistake Notebook stats (`streakCorrect >= 2` graduates out of mistake pool)
  const [mistakeIds, setMistakeIds] = useState<string[]>([]);
  const [restorableSession, setRestorableSession] = useState<PersistedSessionState | null>(null);

  // Quick redeem state
  const [redeemInput, setRedeemInput] = useState('');
  const [redeemNote, setRedeemNote] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Sync auth userId & cross-tab entitlement changes
  useEffect(() => {
    const sb = getSupabaseBrowser();
    if (sb) {
      sb.auth.getSession().then(({ data }) => {
        if (data.session?.user?.id) setUserId(data.session.user.id);
      });
    }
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
  const [summary, setSummary] = useState<FinishSummary | null>(null);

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
  const statsStorageKey = `quz_v15_question_stats_${exam.id}`;

  // Load mistake notebook & check any interrupted session on mount
  useEffect(() => {
    setIsOffline(typeof navigator !== 'undefined' ? !navigator.onLine : false);
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    try {
      const rawStats = localStorage.getItem(statsStorageKey);
      if (rawStats) {
        const parsed = JSON.parse(rawStats) as Record<string, QuestionLocalStat>;
        setMistakeIds(
          Object.entries(parsed)
            .filter(([, st]) => st.inMistakeBook)
            .map(([qid]) => qid)
        );
      }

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
  }, [sessionStorageKey, statsStorageKey]);

  // Persist active session state continuously for MTR offline / accidental tab refresh recovery
  useEffect(() => {
    if (stage !== 'quiz' || !sessionId || questions.length === 0) return;
    try {
      const snapshot: PersistedSessionState = {
        version: 1,
        sessionId,
        mode,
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
  }, [stage, sessionId, mode, expiresAt, questions, idx, selectedMap, strikethroughMap, flagged, pendingQueue, sessionStorageKey]);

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

  function recordQuestionStat(questionId: string, isCorrect: boolean) {
    try {
      const raw = localStorage.getItem(statsStorageKey);
      const map: Record<string, QuestionLocalStat> = raw ? JSON.parse(raw) : {};
      const cur = map[questionId] || { attempts: 0, wrong: 0, streakCorrect: 0, inMistakeBook: false };
      cur.attempts += 1;
      if (isCorrect) {
        cur.streakCorrect += 1;
        // Graduate from Mistake Notebook after 2 consecutive correct answers!
        if (cur.streakCorrect >= 2) {
          cur.inMistakeBook = false;
        }
      } else {
        cur.wrong += 1;
        cur.streakCorrect = 0;
        cur.inMistakeBook = true;
      }
      map[questionId] = cur;
      localStorage.setItem(statsStorageKey, JSON.stringify(map));
      setMistakeIds(
        Object.entries(map)
          .filter(([, st]) => st.inMistakeBook)
          .map(([qid]) => qid)
      );
    } catch {
      // Ignore storage errors
    }
  }

  function restoreSavedSession() {
    if (!restorableSession) return;
    setSessionId(restorableSession.sessionId);
    setMode(restorableSession.mode);
    setExpiresAt(restorableSession.expiresAt);
    setQuestions(restorableSession.questions);
    setIdx(restorableSession.idx);
    setSelectedMap(restorableSession.selectedMap);
    setStrikethroughMap(restorableSession.strikethroughMap || {});
    setFlagged(new Set(restorableSession.flaggedIds || []));
    setPendingQueue(restorableSession.pendingQueue || []);
    setFeedbackMap({});
    setSummary(null);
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

  async function startSession() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/quiz/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examId: exam.id,
          mode,
          mockPool: mode === 'exam_sim' && selectedMockPool !== 'auto' ? selectedMockPool : undefined,
          onlyQuestionIds:
            mode === 'practice' && practiceScope === 'mistakes_only' ? mistakeIds : undefined,
          count,
          topic,
          difficulty,
          lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || '無法啟動練習');
        return;
      }

      if (mode === 'exam_sim') {
        try {
          const prevMocks = Number(localStorage.getItem('quz_v15_mocks_started_count') || '0');
          localStorage.setItem('quz_v15_mocks_started_count', String(prevMocks + 1));
        } catch {
          // Ignore
        }
      }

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
        recordQuestionStat(questionId, Boolean(data.isCorrect));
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
      // Offline / MTR tunnel fallback: queue answer locally and sync automatically when online!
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
      const data = await res.json();
      if (res.ok) {
        const wrongSet = new Set<string>(
          (data.reviews || []).map((r: { questionId: string }) => r.questionId)
        );
        for (const q of questions) {
          if (selectedMap[q.questionId]) {
            recordQuestionStat(q.questionId, !wrongSet.has(q.questionId));
          }
        }
        try {
          localStorage.removeItem(sessionStorageKey);
        } catch {
          // Ignore
        }
        setSummary(data);
        setStage('result');
      }
    } catch {
      setErrorMsg('目前處於離線狀態，你的所有作答已安全保存在本機，請待網路恢復後再次點擊交卷。');
    } finally {
      setLoading(false);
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

  function downloadScorePoster() {
    if (!summary) return;
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1200;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 900, 1200);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 900, 1200);

    ctx.fillStyle = 'rgba(59,130,246,0.22)';
    ctx.fillRect(60, 64, 360, 44);
    ctx.fillStyle = '#93c5fd';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('QUZ LEARNING · 模擬考診斷成績單', 80, 93);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText(`HKSI ${exam.code}`, 60, 185);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '26px sans-serif';
    ctx.fillText(exam.title[lang], 60, 228);

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(60, 275, 780, 250);
    ctx.fillStyle = summary.passed ? '#34d399' : '#f87171';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(
      summary.passed ? `✓ 達平台模擬目標（${summary.passScorePct}% 及格線）` : `✕ 距離 ${summary.passScorePct}% 目標線尚需加強`,
      96,
      335
    );
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 110px sans-serif';
    ctx.fillText(`${summary.accuracyPct}%`, 96, 465);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '28px sans-serif';
    ctx.fillText(`答對 ${summary.correctCount} / ${summary.totalQuestions} 題`, 410, 455);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('各考綱章節觀察得分', 60, 595);

    summary.topicBreakdown.slice(0, 6).forEach((t, i) => {
      const y = 640 + i * 74;
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '22px sans-serif';
      ctx.fillText(`${t.topic}`, 60, y);
      ctx.fillStyle = t.accuracyPct >= 70 ? '#34d399' : '#f87171';
      ctx.fillText(`${t.accuracyPct}% (${t.correct}/${t.total})`, 700, y);

      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(60, y + 14, 780, 14);
      ctx.fillStyle = t.accuracyPct >= 70 ? '#10b981' : '#ef4444';
      ctx.fillRect(60, y + 14, Math.max(12, (780 * t.accuracyPct) / 100), 14);
    });

    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(60, 1080, 780, 70);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '20px sans-serif';
    ctx.fillText('Quz Learning 獨立考牌練習平台（非 HKSI 官方成績預測）', 95, 1123);

    const link = document.createElement('a');
    link.download = `quz-${exam.id}-score-${summary.accuracyPct}pct.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  function formatTime(sec: number) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  const currentQ = questions[idx];
  const hasBilingualCurrent = Boolean(currentQ?.questionEn);
  const watermarkTag = sessionId ? `QUZ-${exam.code.replace(/\s+/g, '')}-${sessionId.slice(-8).toUpperCase()}` : '';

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

            {/* Instant mid-exam language switching enabled without resetting timer! */}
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
          <div className="space-y-6">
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

            {/* Entitlement & Receipt Banner */}
            <div
              className={`rounded-2xl border p-5 ${
                isEntitled ? 'border-emerald-200 bg-emerald-50/70' : 'border-amber-200 bg-amber-50/70'
              }`}
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  {isEntitled ? (
                    <Unlock className="mt-0.5 h-5 w-5 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <Lock className="mt-0.5 h-5 w-5 text-amber-700" aria-hidden="true" />
                  )}
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {isEntitled
                        ? `已解鎖完整題庫（共 ${totalQuestions} 題）`
                        : `免費體驗模式（精選 ${freeQuestions} / ${totalQuestions} 題）`}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600">
                      {isEntitled
                        ? '支援中英即時對照、機考刪去法、斷網暫存復原及自助開立公司抬頭 PDF 報銷收據。'
                        : '正解嚴格隔離於伺服器端判題。開通單次通行證或輸入兌換碼即可解鎖完整題庫與隔離模擬卷。'}
                    </div>
                  </div>
                </div>

                {isEntitled ? (
                  <Link
                    href="/account"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-emerald-800 ring-1 ring-emerald-300 hover:bg-emerald-100"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    下載公司報銷 PDF 收據
                  </Link>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href="/#pricing"
                      className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                    >
                      查看 FPS / 方案定價
                    </Link>
                    <form onSubmit={handleQuickRedeem} className="flex gap-2">
                      <input
                        value={redeemInput}
                        onChange={e => setRedeemInput(e.target.value)}
                        placeholder="輸入 FPS 兌換碼"
                        aria-label="輸入 FPS 兌換碼"
                        className="w-36 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-mono uppercase"
                      />
                      <button
                        type="submit"
                        disabled={!redeemInput.trim()}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-600 disabled:opacity-50"
                      >
                        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                        解鎖
                      </button>
                    </form>
                  </div>
                )}
              </div>
              {redeemNote && (
                <div
                  className={`mt-2 rounded-lg px-3 py-2 text-xs font-semibold ${
                    redeemNote.type === 'ok'
                      ? 'bg-emerald-100/80 text-emerald-800'
                      : 'bg-red-50 text-red-700'
                  }`}
                >
                  {redeemNote.text}
                </div>
              )}
            </div>

            {/* Mode Cards */}
            <div className="grid gap-4 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode('practice')}
                className={`rounded-2xl border-2 p-5 text-left transition ${
                  mode === 'practice'
                    ? 'border-blue-600 bg-white shadow-md'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="text-xs font-bold text-blue-600">日常主題刷題 ＋ 智慧錯題本</div>
                <div className="mt-1 text-lg font-bold text-slate-900">即時判題 ＋ 公開法條拆解</div>
                <p className="mt-1.5 text-xs text-slate-600">
                  與模擬考題池嚴格隔離，每題即時揭曉法規依據；答錯自動納入錯題本，連續答對 2 次自動移出。
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('exam_sim')}
                className={`rounded-2xl border-2 p-5 text-left transition ${
                  mode === 'exam_sim'
                    ? 'border-blue-600 bg-white shadow-md'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="text-xs font-bold text-indigo-600">1:1 仿真電腦機考（HKSI CBE）</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {exam.examQuestionCount} 題 · {exam.examDurationMinutes} 分鐘 · {exam.passScorePct}% 目標線
                </div>
                <p className="mt-1.5 text-xs text-slate-600">
                  還原 HKSI 試場體感：選項刪去法、標記覆核、中英即時切換與斷網無損復原，交卷後產出章節診斷。
                </p>
              </button>
            </div>

            {/* Filters */}
            {mode === 'practice' ? (
              <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500">題庫範圍</label>
                  <select
                    value={practiceScope}
                    onChange={e => setPracticeScope(e.target.value as 'all_pool' | 'mistakes_only')}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="all_pool">日常練習題池</option>
                    <option value="mistakes_only" disabled={mistakeIds.length === 0}>
                      智慧錯題本（待攻克 {mistakeIds.length} 題）
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500">考綱章節（Topic）</label>
                  <select
                    value={topic}
                    onChange={e => setTopic(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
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
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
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
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    {[5, 10, 20, ...(isEntitled ? [40, 60] : [])].map(n => (
                      <option key={n} value={n}>
                        {n} 題
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              mockPools.length > 0 &&
              isEntitled && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <label className="block text-xs font-semibold text-slate-500">
                    選擇隔離平行模擬卷（與日常練習零重疊，開始後鎖定版本快照）
                  </label>
                  <select
                    value={selectedMockPool}
                    onChange={e => setSelectedMockPool(e.target.value)}
                    className="mt-1.5 w-full max-w-xs rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    {mockPools.map((mp, i) => (
                      <option key={mp} value={mp}>
                        平行模擬卷 Mock {i + 1}（{mp.toUpperCase()}）
                      </option>
                    ))}
                  </select>
                </div>
              )
            )}

            {errorMsg && (
              <div className="rounded-xl bg-red-50 p-3.5 text-sm font-medium text-red-700">{errorMsg}</div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                每次開考動態洗牌 A/B/C/D 選項，絕不下發正解至瀏覽器；支援右鍵或按鈕劃掉排除選項
              </div>
              <button
                onClick={startSession}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                {loading ? '安全發卷中...' : mode === 'exam_sim' ? '開始 1:1 仿真機考' : '開始刷題練習'}
              </button>
            </div>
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
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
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
                      : `未達 ${summary.passScorePct}% 目標線，錯題已自動收錄至智慧錯題本`}
                  </span>
                  <div className="mt-3 text-4xl font-extrabold text-slate-900">
                    {summary.accuracyPct}%{' '}
                    <span className="text-lg font-semibold text-slate-500">
                      （實際觀察得分：{summary.correctCount} / {summary.totalQuestions} 題）
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    說明：以上為本次測驗觀察得分與章節表現，不代表官方通過概率預測（鎖定題庫版本：{summary.bundleVersion || 'p1-v1.5.0'}）。
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={downloadScorePoster}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    下載診斷成績單
                  </button>
                  <button
                    onClick={() => setStage('lobby')}
                    className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    返回刷題大廳（錯題本 {mistakeIds.length} 題）
                  </button>
                  <Link
                    href="/"
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    返回首頁
                  </Link>
                </div>
              </div>

              {/* Topic Weakness Breakdown */}
              <div className="mt-6 border-t border-slate-100 pt-5">
                <h3 className="text-sm font-bold text-slate-900">各考綱章節觀察得分（平台內部練習指標）</h3>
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

            {/* Wrong Question Reviews */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-base font-bold text-slate-900">
                本次錯題與未答詳解（共 {summary.reviews.length} 題）
              </h3>
              {summary.reviews.length === 0 ? (
                <p className="mt-3 text-sm text-emerald-700">全部答對！沒有錯題。</p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {summary.reviews.map(r => (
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
                          你的答案：{r.selectedDisplayKey ? `${r.selectedDisplayKey}. ${r.selectedLabel}` : '未作答'}
                        </div>
                        <div className="font-semibold text-emerald-700">
                          正確答案：{r.correctDisplayKey}. {r.correctLabel}
                        </div>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-700">{r.explanation}</p>
                      {r.reference && <div className="mt-1 text-[11px] text-slate-400">公開法規出處：{r.reference}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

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
