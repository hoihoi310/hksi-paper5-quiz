'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  Clock,
  Download,
  Flag,
  KeyRound,
  Lock,
  Play,
  Send,
  ShieldCheck,
  Unlock,
  XCircle,
} from 'lucide-react';
import { ExamMeta, Lang } from '@/lib/catalog';
import type { PublicQuizQuestion } from '@/lib/quiz-engine';

interface Props {
  exam: ExamMeta;
  initialLang: Lang;
  totalQuestions: number;
  freeQuestions: number;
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

export default function ExamWorkspaceClient({
  exam,
  initialLang,
  totalQuestions,
  freeQuestions,
  topics,
  difficulties,
  initialEntitled,
}: Props) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [isEntitled, setIsEntitled] = useState(initialEntitled);
  const [stage, setStage] = useState<'lobby' | 'quiz' | 'result'>('lobby');

  // Lobby settings
  const [mode, setMode] = useState<'practice' | 'exam_sim'>('practice');
  const [topic, setTopic] = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [count, setCount] = useState(20);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Quick redeem state
  const [redeemInput, setRedeemInput] = useState('');
  const [redeemNote, setRedeemNote] = useState<string | null>(null);

  // Active session state (NOTE: ZERO correct answers exist in client state until graded!)
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<PublicQuizQuestion[]>([]);
  const [idx, setIdx] = useState(0);
  const [selectedMap, setSelectedMap] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [feedbackMap, setFeedbackMap] = useState<Record<string, AnswerFeedback>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [summary, setSummary] = useState<FinishSummary | null>(null);

  // AI Tutor state (per question)
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiReplyMap, setAiReplyMap] = useState<Record<string, { text: string; remaining: number; limit: number }>>({});
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    if (stage !== 'quiz' || secondsLeft === null) return;
    if (secondsLeft <= 0) {
      void finishQuiz();
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft(prev => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, secondsLeft]);

  async function startSession() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/quiz/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examId: exam.id, mode, count, topic, difficulty, lang }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || '無法啟動練習');
        return;
      }
      setSessionId(data.sessionId);
      setQuestions(data.questions || []);
      setIdx(0);
      setSelectedMap({});
      setFeedbackMap({});
      setFlagged(new Set());
      setSummary(null);
      setSecondsLeft(data.durationMinutes ? data.durationMinutes * 60 : null);
      setStage('quiz');
    } finally {
      setLoading(false);
    }
  }

  async function submitChoice(questionId: string, displayKey: 'A' | 'B' | 'C' | 'D') {
    if (!sessionId) return;
    // In practice mode, lock after graded
    if (mode === 'practice' && feedbackMap[questionId]) return;

    setSelectedMap(prev => ({ ...prev, [questionId]: displayKey }));
    const res = await fetch('/api/quiz/answer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, questionId, selectedDisplayKey: displayKey, lang }),
    });
    const data = await res.json();
    if (res.ok && data.reveal) {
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
        setSummary(data);
        setStage('result');
      }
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
      body: JSON.stringify({ code: redeemInput }),
    });
    const data = await res.json();
    if (!res.ok) {
      setRedeemNote(data.error || '無效的兌換碼');
    } else {
      setIsEntitled(true);
      setRedeemInput('');
      setRedeemNote(`已解鎖：${data.planLabel}，現在可使用全部 ${totalQuestions} 題！`);
    }
  }

  async function askAiTutor(questionId: string, promptText: string) {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examId: exam.id, questionId, followUp: promptText, lang }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'AI 助教暫時無法回應');
        return;
      }
      setAiReplyMap(prev => ({
        ...prev,
        [questionId]: { text: data.reply, remaining: data.remaining, limit: data.limit },
      }));
      setAiInput('');
    } finally {
      setAiLoading(false);
    }
  }

  function downloadScorePoster() {
    if (!summary) return;
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1200;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, 900, 1200);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 900, 1200);

    // Header badge
    ctx.fillStyle = 'rgba(59,130,246,0.22)';
    ctx.fillRect(60, 64, 340, 44);
    ctx.fillStyle = '#93c5fd';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('QUZ HKSI PRO · 模擬考戰績單', 80, 93);

    // Exam title
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText(`HKSI ${exam.code}`, 60, 185);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '26px sans-serif';
    ctx.fillText(exam.title[lang], 60, 228);

    // Score card
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(60, 275, 780, 250);
    ctx.fillStyle = summary.passed ? '#34d399' : '#f87171';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(
      summary.passed ? `✓ PASS（達 ${summary.passScorePct}% 及格線）` : `✕ 距離 ${summary.passScorePct}% 及格線還差一點`,
      96,
      335
    );
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 110px sans-serif';
    ctx.fillText(`${summary.accuracyPct}%`, 96, 465);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '28px sans-serif';
    ctx.fillText(`答對 ${summary.correctCount} / ${summary.totalQuestions} 題`, 410, 455);

    // Topic breakdown bars
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('各考綱章節掌握度', 60, 595);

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

    // Footer CTA
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(60, 1080, 780, 70);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '22px sans-serif';
    ctx.fillText('HKSI Paper 1/2/5/6/7/8/11/12 免費 60 題試刷 · Quz HKSI Pro', 95, 1123);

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

  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-blue-600">
            <ArrowLeft className="h-4 w-4" />
            返回 8 科目錄
          </Link>
          <div className="text-center">
            <div className="text-sm font-bold text-slate-900">
              HKSI {exam.code} · {exam.title[lang]}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {stage === 'quiz' && secondsLeft !== null && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono text-xs font-bold ${
                  secondsLeft < 300 ? 'bg-red-100 text-red-700' : 'bg-slate-900 text-white'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                {formatTime(secondsLeft)}
              </span>
            )}
            <select
              value={lang}
              onChange={e => setLang(e.target.value as Lang)}
              disabled={stage === 'quiz'}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 disabled:opacity-50"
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
            {/* Entitlement Banner */}
            <div
              className={`rounded-2xl border p-5 ${
                isEntitled ? 'border-emerald-200 bg-emerald-50/70' : 'border-amber-200 bg-amber-50/70'
              }`}
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  {isEntitled ? (
                    <Unlock className="mt-0.5 h-5 w-5 text-emerald-700" />
                  ) : (
                    <Lock className="mt-0.5 h-5 w-5 text-amber-700" />
                  )}
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {isEntitled
                        ? `已解鎖完整題庫（共 ${totalQuestions} 題）`
                        : `目前為免費體驗模式（可使用精選 ${freeQuestions} / ${totalQuestions} 題）`}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600">
                      {isEntitled
                        ? '伺服器端防盜題判卷與動態選項洗牌已啟用，可無限次練習與 1:1 仿真機考。'
                        : '所有答案皆隔離於伺服器端判題。輸入 FPS / 體驗碼 FPS-DEMO-HKSI 即可立即解鎖全題庫。'}
                    </div>
                  </div>
                </div>

                {!isEntitled && (
                  <form onSubmit={handleQuickRedeem} className="flex gap-2">
                    <input
                      value={redeemInput}
                      onChange={e => setRedeemInput(e.target.value)}
                      placeholder="輸入 FPS-DEMO-HKSI"
                      className="w-40 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs uppercase"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-600"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      解鎖
                    </button>
                  </form>
                )}
              </div>
              {redeemNote && <div className="mt-2 text-xs font-semibold text-blue-700">{redeemNote}</div>}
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
                <div className="text-xs font-bold text-blue-600">日常刷題模式</div>
                <div className="mt-1 text-lg font-bold text-slate-900">即時判題 ＋ 法條詳解</div>
                <p className="mt-1.5 text-xs text-slate-600">
                  每提交一題立刻由伺服器回傳對錯、詳細解析與法規出處，適合逐章攻克盲點。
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
                <div className="text-xs font-bold text-indigo-600">1:1 仿真電腦機考（CBE）</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {exam.examQuestionCount} 題 · {exam.examDurationMinutes} 分鐘 · {exam.passScorePct}% 及格
                </div>
                <p className="mt-1.5 text-xs text-slate-600">
                  完全模擬 HKSI 試場流程：倒數計時、標記覆核、答題期間不揭曉正解，交卷後產出章節弱點診斷。
                </p>
              </button>
            </div>

            {/* Filters (Practice mode) */}
            {mode === 'practice' && (
              <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-3">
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
                    練習題數{!isEntitled ? '（免費單次最多 20 題）' : ''}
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
            )}

            {errorMsg && (
              <div className="rounded-xl bg-red-50 p-3.5 text-sm font-medium text-red-700">{errorMsg}</div>
            )}

            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                每次開考由伺服器動態打亂題序與 A/B/C/D 選項順序，絕不下發正解至瀏覽器
              </div>
              <button
                onClick={startSession}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
              >
                <Play className="h-4 w-4" />
                {loading ? '正在從伺服器安全發題...' : mode === 'exam_sim' ? '開始 1:1 仿真機考' : '開始刷題練習'}
              </button>
            </div>
          </div>
        )}

        {/* STAGE 2: ACTIVE QUIZ */}
        {stage === 'quiz' && currentQ && (
          <div className="grid gap-6 lg:grid-cols-[1fr_240px]">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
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
                    <Flag className="h-3.5 w-3.5" />
                    {flagged.has(currentQ.questionId) ? '已標記' : '標記覆核'}
                  </button>
                </div>
              </div>

              <h2 className="mt-5 text-lg font-bold leading-relaxed text-slate-900">{currentQ.question}</h2>

              <div className="mt-5 space-y-3">
                {currentQ.options.map(opt => {
                  const chosen = selectedMap[currentQ.questionId] === opt.value;
                  const fb = feedbackMap[currentQ.questionId];
                  let style = 'border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/40';
                  if (fb) {
                    if (opt.value === fb.correctDisplayKey) style = 'border-emerald-500 bg-emerald-50';
                    else if (chosen && !fb.isCorrect) style = 'border-red-400 bg-red-50';
                  } else if (chosen) {
                    style = 'border-blue-600 bg-blue-50 ring-1 ring-blue-600';
                  }

                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => submitChoice(currentQ.questionId, opt.value)}
                      className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left text-sm transition ${style}`}
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 font-bold text-slate-700">
                        {opt.value}
                      </span>
                      <span className="leading-relaxed text-slate-800">{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Instant Server Feedback (Practice Mode) + AI Tutor */}
              {feedbackMap[currentQ.questionId] && (
                <div className="mt-5 space-y-3">
                  <div
                    className={`rounded-xl p-4 text-sm ${
                      feedbackMap[currentQ.questionId].isCorrect
                        ? 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200'
                        : 'bg-red-50 text-red-900 ring-1 ring-red-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold">
                      {feedbackMap[currentQ.questionId].isCorrect ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-600" />
                      )}
                      {feedbackMap[currentQ.questionId].isCorrect ? '答對！' : '答錯'}（正確答案：
                      {feedbackMap[currentQ.questionId].correctDisplayKey}）
                    </div>
                    <p className="mt-2 leading-relaxed">{feedbackMap[currentQ.questionId].explanation}</p>
                    {feedbackMap[currentQ.questionId].reference && (
                      <div className="mt-2 text-xs opacity-75">
                        法規出處：{feedbackMap[currentQ.questionId].reference}
                      </div>
                    )}
                  </div>

                  {/* AI Tutor Follow-up Panel */}
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                        <Bot className="h-4 w-4 text-indigo-600" />
                        AI 考牌助教追問（嚴格綁定香港法例）
                      </div>
                      {aiReplyMap[currentQ.questionId] && (
                        <span className="text-[11px] font-medium text-indigo-700">
                          今日剩餘額度：{aiReplyMap[currentQ.questionId].remaining} / {aiReplyMap[currentQ.questionId].limit}
                        </span>
                      )}
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {[
                        '用白話舉個香港實務例子',
                        '為什麼其他三個選項是錯的？',
                        '給我一句考場必背口訣',
                      ].map(chip => (
                        <button
                          key={chip}
                          type="button"
                          disabled={aiLoading}
                          onClick={() => askAiTutor(currentQ.questionId, chip)}
                          className="rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-indigo-800 ring-1 ring-indigo-200 hover:bg-indigo-100 disabled:opacity-50"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>

                    <form
                      onSubmit={e => {
                        e.preventDefault();
                        if (aiInput.trim()) void askAiTutor(currentQ.questionId, aiInput.trim());
                      }}
                      className="mt-2.5 flex gap-2"
                    >
                      <input
                        value={aiInput}
                        onChange={e => setAiInput(e.target.value)}
                        placeholder="對這題有疑問？直接追問 AI 助教..."
                        className="flex-1 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
                      />
                      <button
                        type="submit"
                        disabled={aiLoading || !aiInput.trim()}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {aiLoading ? '解析中...' : '發問'}
                      </button>
                    </form>

                    {aiError && <div className="mt-2 text-xs font-semibold text-red-700">{aiError}</div>}
                    {aiReplyMap[currentQ.questionId] && (
                      <div className="mt-3 whitespace-pre-wrap rounded-lg bg-white p-3 text-xs leading-relaxed text-slate-800 ring-1 ring-indigo-100">
                        {aiReplyMap[currentQ.questionId].text}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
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
            <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm h-fit">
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
                      onClick={() => setIdx(i)}
                      className={`h-8 rounded-lg text-xs font-bold transition ${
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
                    {summary.passed ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                    {summary.passed
                      ? `通過模擬考試（達到 ${summary.passScorePct}% 及格線）`
                      : `未達 ${summary.passScorePct}% 及格線，建議針對弱點章節加強`}
                  </span>
                  <div className="mt-3 text-4xl font-extrabold text-slate-900">
                    {summary.accuracyPct}%{' '}
                    <span className="text-lg font-semibold text-slate-500">
                      （{summary.correctCount} / {summary.totalQuestions} 題正確）
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={downloadScorePoster}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    下載戰績海報（打卡分享）
                  </button>
                  <button
                    onClick={() => setStage('lobby')}
                    className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    再做一次練習 / 模考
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
                <h3 className="text-sm font-bold text-slate-900">各考綱章節掌握度診斷</h3>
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
                      <div className="text-xs font-semibold text-slate-500">
                        第 {r.position} 題 · {r.topic} · {r.questionId}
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
                      {r.reference && <div className="mt-1 text-[11px] text-slate-400">出處：{r.reference}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
