import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Ellipsis, Flag, Slash, Check, X } from 'lucide-react';
import type { ExamMeta, Lang } from '@/lib/catalog';
import { UI_COPY } from '@/lib/i18n';
import type { PublicOption, PublicQuizQuestion, PublicStatement } from '@/lib/quiz-engine';
import { advance, graded, pendingAnswers, type Choice, type Stream } from '@/lib/practice-stream';
import { activeSessionKey, loadQuestionStatsMap, practiceReviewOrder, type PracticeFeedback, type FinishSummary } from '@/lib/workspace-storage';
import { getBrowserAuthHeaders } from '@/lib/supabase-browser';
import ThemeSwitcher from './ThemeSwitcher';

const labels = {
  'zh-Hant': ['工具','查看解析','收起解析','結束並查看總結','重試','已答','本機無法儲存進度','暫停並返回','答對','題'],
  'zh-Hans': ['工具','查看解析','收起解析','结束并查看总结','重试','已答','本机无法保存进度','暂停并返回','答对','题'],
  en: ['Tools','Explain','Hide','End and view summary','Retry','Answered','Unable to save on this device','Save and return','Correct',''],
};

interface Props {
  initial: Stream;
  timer: ReactNode;
  exam: ExamMeta;
  lang: Lang;
  setLang: (l: Lang) => void;
  bilingual: boolean;
  toggleLanguage: () => void;
  renderStem: (q: PublicQuizQuestion) => ReactNode;
  renderOption: (o: PublicOption) => ReactNode;
  renderStatement: (s: PublicStatement) => ReactNode;
  onReport: (id: string) => void;
  onCalculate: () => void;
  onRecord: (id: string, correct: boolean, topic: string, preview: string) => void;
  onFinish: (summary: FinishSummary) => void;
  onLeave: () => void;
  offline: boolean;
  blocked: boolean;
  menu: React.RefObject<HTMLDialogElement | null>;
  reportedIds: Set<string>;
  access: boolean;
}

export default function ContinuousPractice(p: Props) {
  const { exam, lang, offline } = p;
  const { workspace: t, common } = UI_COPY[lang];
  const l = labels[lang];
  const [state, setState] = useState(p.initial);
  const latest = useRef(state);
  const [collapsed, setCollapsed] = useState<string | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [batchError, setBatchError] = useState('');
  const [answerError, setAnswerError] = useState('');
  const [waiting, setWaiting] = useState(false);
  const { menu } = p;
  const page = useRef<HTMLElement>(null);
  const detail = useRef<HTMLDivElement>(null);
  const { stream: s, idx, questions } = state;
  const q = questions[idx];
  const number = s.offset + idx;
  const key = String(number);
  const fb = s.feedback[key];
  const expanded = !!fb && collapsed !== key;
  const flagged = state.flaggedIds.includes(key);
  const strikes = state.strikethroughMap[key] || [];
  const pending = pendingAnswers(state);
  const first = pending[0];
  const nearEnd = questions.length - idx <= 6;
  const atEnd = idx === questions.length - 1;
  const held = atEnd && first && Number(first.key) < s.offset + s.split;
  const storeKey = activeSessionKey(exam.id) + '_stream';

  function update(next: Stream) {
    if (next === latest.current) return;
    next = { ...next, stream: { ...next.stream, lastActive: Date.now() } };
    latest.current = next;
    setState(next);
    try {
      localStorage.setItem(storeKey, JSON.stringify(next));
      setSaveError(false);
    } catch { setSaveError(true); }
  }
  useEffect(() => {
    try {
      localStorage.setItem(storeKey, JSON.stringify(latest.current));
      localStorage.removeItem(activeSessionKey(exam.id));
    } catch { setSaveError(true); }
    window.scrollTo(0, 0);
  }, [storeKey]);

  useEffect(() => {
    if (offline) return;
    setBatchError('');
    setAnswerError('');
  }, [offline]);

  // One in-flight answer, always bound to its original server session.
  useEffect(() => {
    if (offline || !first || answerError) return;
    const controller = new AbortController();
    async function send() {
      try {
        const res = await fetch('/api/quiz/answer', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...first, lang }), signal: controller.signal,
        });
        const data = await res.json();
        if (!res.ok || !data.reveal) throw new Error(data.error || common.networkError);
        if (controller.signal.aborted) return;
        const current = latest.current;
        const next = graded(current, first.key, data);
        if (next === current) return;
        update(next);
        const item = current.questions[Number(first.key) - current.stream.offset];
        if (!current.stream.legacy.includes(first.key))
          p.onRecord(item.questionId, data.isCorrect, item.topic, item.questionHant);
      } catch (e) {
        if (!controller.signal.aborted) setAnswerError(e instanceof Error ? e.message : common.networkError);
      }
    }
    void send();
    return () => controller.abort();
  }, [first?.key, first?.sessionId, offline, answerError]);

  // A prefetched batch may outlive a temporary pass while the tab is idle.
  const expired = () => !!s.next?.accessUntil && Date.parse(s.next.accessUntil) <= Date.now();
  function dropPrefetch() {
    const current = latest.current;
    update({ ...current, stream: { ...current.stream, next: undefined } });
  }
  useEffect(() => {
    if (!s.next?.accessUntil) return;
    const delay = Date.parse(s.next.accessUntil) - Date.now();
    if (delay <= 0) return dropPrefetch();
    if (delay < 2147483647) {
      const timer = setTimeout(dropPrefetch, delay);
      return () => clearTimeout(timer);
    }
  }, [s.next]);

  useEffect(() => {
    if (!nearEnd || s.next || offline || batchError) return;
    const controller = new AbortController();
    async function load() {
      try {
        const headers = await getBrowserAuthHeaders();
        const res = await fetch('/api/quiz/start', {
          method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({ examId: exam.id, lang, mode: 'practice', continuous: true,
            topic: s.topic, difficulty: s.difficulty, roundIds: s.roundIds,
            reviewOrder: practiceReviewOrder(loadQuestionStatsMap(exam.id)) }),
        });
        const data = await res.json();
        if (!res.ok || !data.questions?.length) throw new Error(data.error || common.networkError);
        if (controller.signal.aborted) return;
        const current = latest.current;
        const next = { sessionId: data.sessionId, questions: data.questions, newRound: data.newRound, accessUntil: data.accessUntil };
        update({ ...current, stream: { ...current.stream, next } });
      } catch (e) {
        if (!controller.signal.aborted) setBatchError(e instanceof Error ? e.message : common.networkError);
      }
    }
    void load();
    return () => controller.abort();
  }, [nearEnd, state.sessionId, s.next, offline, batchError, p.access]);

  useEffect(() => {
    if (waiting && s.next && !held && !expired()) {
      setWaiting(false);
      update(advance(latest.current));
    }
  }, [waiting, s.next, held]);
  useEffect(() => {
    setCollapsed(null);
    page.current?.scrollTo(0, 0);
  }, [number]);
  useEffect(() => {
    // Scroll only the question pane. Android may scroll the outer viewport with scrollIntoView.
    if (expanded && detail.current && page.current) {
      const pane = page.current;
      const top = detail.current.getBoundingClientRect().top - pane.getBoundingClientRect().top;
      if (top > pane.clientHeight * 0.6) pane.scrollTop += top - pane.clientHeight * 0.25;
    }
  }, [expanded]);

  function choose(choice: Choice) {
    const current = latest.current;
    if (current.selectedMap[key]) return;
    update({ ...current, selectedMap: { ...current.selectedMap, [key]: choice } });
  }
  function mark() {
    update({ ...state, flaggedIds: flagged ? state.flaggedIds.filter(id => id !== key) : [...state.flaggedIds, key] });
  }
  function move(dir: number) {
    setWaiting(false);
    if (dir < 0) {
      if (idx) update({ ...state, idx: idx - 1 });
    } else if (atEnd && (!s.next || held || expired())) {
      if (expired()) dropPrefetch();
      setWaiting(true);
    } else update(advance(state));
  }
  useEffect(() => {
    function press(e: KeyboardEvent) {
      if (p.blocked || menu.current?.open || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      if (e.key === 'ArrowRight') move(1);
      else if (e.key === 'ArrowLeft') move(-1);
      else if (e.key.toLowerCase() === 'f') mark();
      else if (/^[a-d1-4]$/i.test(e.key)) choose((e.key.toUpperCase().replace(/[1-4]/, n => 'ABCD'[Number(n)-1])) as Choice);
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  });
  function strike(value: Choice) {
    const list = strikes.includes(value) ? strikes.filter(v => v !== value) : [...strikes, value];
    update({ ...state, strikethroughMap: { ...state.strikethroughMap, [key]: list } });
  }
  function leave() {
    if (!saveError || window.confirm(t.discardConfirmMsg)) p.onLeave();
  }
  const shortTopic = (q.topic || '').split(/[·：:｜|]/)[0].trim();
  const { answeredCount, correctCount, accuracyPct } = s.summary;
  const issue = answerError || (atEnd && batchError);
  return <div className="flex h-dvh flex-col bg-ground text-ink">
    {p.timer}
    <div className="mx-auto flex w-full max-w-3xl shrink-0 items-center gap-2 px-4 sm:px-6 text-sm text-ink-secondary" aria-live="polite">
      <b className="shrink-0 text-seal">{lang === 'en' ? 'Q' : '第 '}{number + 1} {l[9]}</b>
      <span className="min-w-0 flex-1 truncate">· {shortTopic}</span>
      {flagged && <Flag size={16} fill="currentColor" aria-label={t.flagged}/>}
      <button className="grid size-11 shrink-0 place-items-center" onClick={() => menu.current?.showModal()} aria-label={l[0]}><Ellipsis/></button>
    </div>
    <main ref={page} className="min-h-0 flex-1 overflow-y-auto overscroll-contain [overflow-wrap:anywhere]">
      <article className="mx-auto max-w-3xl px-4 pb-3 pt-1 sm:px-6">
        <h1 className="text-lg font-bold leading-[1.55] sm:text-xl">{p.renderStem(q)}</h1>
        {q.statements?.map(st => <div key={st.id} className="mt-2 flex gap-2 leading-relaxed">
          <b className="w-[2.6em] shrink-0 whitespace-nowrap">({st.id})</b><div className="min-w-0">{p.renderStatement(st)}</div>
        </div>)}
        <div className="mt-3 grid gap-2">
          {q.options.map(o => {
            const selected = state.selectedMap[key] === o.value;
            const correct = fb?.correctDisplayKey === o.value;
            const wrong = fb && !fb.isCorrect && selected;
            const struck = !fb && strikes.includes(o.value);
            const tone = correct ? 'border-jade bg-jade-bg' : wrong ? 'border-crimson bg-crimson-bg' :
              selected ? 'border-pine bg-pine-tint' : 'border-rule bg-surface';
            return <div key={o.value} className={'flex rounded-lg border ' + tone}
              onContextMenu={e => { e.preventDefault(); if (!fb) strike(o.value); }}>
              <button className="flex min-h-12 min-w-0 flex-1 items-start gap-2.5 py-2.5 pl-3 text-left text-[1.0625rem] leading-[1.5]"
                aria-pressed={selected} disabled={!!state.selectedMap[key]} onClick={() => choose(o.value)}>
                <b className="grid size-6 shrink-0 place-items-center rounded bg-subtle font-mono text-sm">{o.value}</b>
                <span className={struck ? 'text-ink-secondary line-through' : ''}>{p.renderOption(o)}</span>
              </button>
              {fb ? <span className="grid w-11 shrink-0 place-items-center">
                {correct ? <Check className="text-jade"/> : wrong ? <X className="text-crimson"/> : null}
              </span> : <button onClick={() => strike(o.value)} aria-label={t.strikeAria(o.value)}
                aria-pressed={struck} className="grid min-h-11 w-11 shrink-0 place-items-center text-ink-secondary"><Slash size={15}/></button>}
            </div>;
          })}
        </div>
        {expanded && <div ref={detail}>
          <AnswerDetails lang={lang} fb={fb}/>
        </div>}
      </article>
    </main>
    <footer className="max-h-[45dvh] shrink-0 overflow-auto border-t border-rule bg-surface pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-3xl px-3 text-center">
        {saveError && <p role="alert">{l[6]}</p>}
        {offline && <p role="status">{t.offlineBadge(pending.length)}</p>}
        {issue && <div role="alert" className="text-sm">{issue} <button className="min-h-11 font-bold underline"
          onClick={() => { setBatchError(''); setAnswerError(''); }}>{l[4]}</button></div>}
        <div role="status" className={'text-sm font-semibold ' + (fb?.isCorrect ? 'text-jade' : 'text-crimson')}>
          {fb && <div className="pt-2">{fb.isCorrect ? t.correctBanner : '✕ ' + t.correctAnswerLabel(fb.correctDisplayKey)}</div>}
        </div>
        <div className="grid min-h-14 grid-cols-3 items-center gap-1 py-1.5 text-base font-semibold [overflow-wrap:anywhere]">
          <button className="flex min-h-11 items-center justify-center disabled:opacity-40" disabled={!idx} onClick={() => move(-1)}>
            <ChevronLeft className="hidden sm:block"/>{t.prevQuestion}
          </button>
          <button className="min-h-11 text-pine disabled:opacity-40" disabled={!fb} aria-expanded={expanded}
            onClick={() => { if (expanded) page.current?.scrollTo(0, 0); setCollapsed(expanded ? key : null); }}>{expanded ? l[2] : l[1]}</button>
          <button className="flex min-h-11 items-center justify-center rounded-md bg-pine px-1 text-on-shell"
            disabled={waiting && !issue} onClick={() => move(1)}>{waiting && !offline && !issue ? common.loading : t.nextQuestion}<ChevronRight className="hidden sm:block"/></button>
        </div>
      </div>
    </footer>
    <QuizTools {...p} reported={p.reportedIds.has(q.questionId)} q={q} flagged={flagged} mark={mark}>
        <p className="py-3">{l[5]} {answeredCount} · {l[8]} {correctCount} · {accuracyPct}%</p>
        <button className="min-h-12 text-left font-bold text-pine" onClick={leave}>{l[7]}</button>
        <button className="min-h-12 text-left font-bold text-seal disabled:opacity-50" disabled={!answeredCount || !!first}
          onClick={() => p.onFinish(s.summary)}>{l[3]}</button>
    </QuizTools>
  </div>;
}

export function AnswerDetails({ lang, fb }: { lang: Lang; fb: PracticeFeedback }) {
  const [explanation, reference] = lang === 'en' ? ['Explanation', 'Legal references']
    : ['答案解析', lang === 'zh-Hans' ? '法规出处' : '法規出處'];
  return <div className="mx-auto mt-4 max-w-prose divide-y divide-dashed divide-rule border-t border-rule text-base leading-relaxed">
    {fb.explanation?.trim() && <section className="py-4">
      <h3 className="mb-1 font-bold text-pine">{explanation}</h3>
      <p className="whitespace-pre-line">{fb.explanation}</p>
    </section>}
    {fb.reference?.trim() && <section className="py-4">
      <h3 className="mb-1 font-bold text-pine">{reference}</h3>
      <p className="whitespace-pre-line text-ink-secondary">{fb.reference}</p>
    </section>}
  </div>;
}

export function QuizTools(p: Pick<Props, 'lang' | 'setLang' | 'bilingual' | 'toggleLanguage' | 'onCalculate' | 'onReport'> & {
  menu: React.RefObject<HTMLDialogElement | null>;
  q: PublicQuizQuestion;
  flagged: boolean;
  reported?: boolean;
  mark: () => void;
  children: ReactNode;
}) {
  const { menu, q, lang } = p;
  const { workspace: t, common } = UI_COPY[lang];
  const l = labels[lang];
  return (
    <dialog ref={menu} aria-label={l[0]} className="m-auto max-h-[85dvh] w-[min(92vw,25rem)] overflow-auto rounded-xl bg-surface p-4 text-ink backdrop:bg-black/40">
      <div className="flex items-center justify-between"><strong>{l[0]}</strong>
        <button className="grid size-11 place-items-center" aria-label={common.close} onClick={() => menu.current?.close()}><X/></button></div>
      <p className="mb-3 text-sm text-ink-secondary">{q.topic} · {q.subtopic} · {q.difficulty}</p>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-shell p-2 text-on-shell">
        <select className="min-h-11 rounded bg-shell-deep px-2" aria-label={common.langLabel}
          value={lang} onChange={e => p.setLang(e.target.value as Lang)}>
          <option value="zh-Hant">繁體中文</option><option value="zh-Hans">简体中文</option><option value="en">English</option>
        </select>
        <ThemeSwitcher lang={lang} compact/>
      </div>
      <div className="grid divide-y divide-hairline text-left">
        <button className="flex min-h-12 items-center justify-between" aria-pressed={p.flagged}
          onClick={() => { p.mark(); menu.current?.close(); }}>{p.flagged ? t.flagged : t.flagForReview}<Flag size={17} fill={p.flagged ? 'currentColor' : 'none'}/></button>
        {q.questionEn && <button className="flex min-h-12 items-center justify-between" onClick={p.toggleLanguage} aria-pressed={p.bilingual}>{t.bilingualToggle}{p.bilingual && <Check/>}</button>}
        <button className="min-h-12 text-left" onClick={() => { menu.current?.close(); p.onCalculate(); }}>{t.calculator}</button>
        <button className="min-h-12 text-left" onClick={() => { menu.current?.close(); p.onReport(q.questionId); }}>{p.reported ? t.reported : t.reportIssue}</button>
        {p.children}
      </div>
    </dialog>
  );
}
