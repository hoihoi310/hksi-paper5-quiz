import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, BookOpenCheck, Check, ChevronDown, Languages, Scale } from 'lucide-react';
import type { Lang } from '@/lib/catalog';
import { UI_COPY } from '@/lib/i18n';
import { lastPaper, rememberPaper, loadQuestionStatsMap, loadQuizHistory, readActiveSession } from '@/lib/workspace-storage';
import type { ExamCardData } from './CatalogClient';

export function ExamPeriod({ id, lang }: { id: string; lang: Lang }) {
  const t = UI_COPY[lang].catalog;
  return <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
    {id === 'hksi-p1' && t.p1Date + ' '}
    <a className="inline-block font-semibold text-pine underline underline-offset-4" target="_blank" rel="noopener"
      href="https://www.hksi.org/en/qualification/examinations/licensing-examination-for-securities-and-futures-intermediaries/overview/">{t.checkDate}</a>
  </p>;
}

function getProgress(id: string) {
  const saved = readActiveSession(id);
  const last = loadQuizHistory(id)[0];
  const topics = Array.isArray(last?.topicBreakdown) ? last.topicBreakdown : [];
  const weakest = topics.filter(row => typeof row?.topic === 'string' && row.total > 0 && Number.isFinite(row.accuracyPct))
    .sort((a, b) => a.accuracyPct - b.accuracyPct)[0];
  return {
    position: saved ? (saved.stream?.offset ?? 0) + saved.idx + 1 : 0,
    timed: saved?.mode === 'exam_sim',
    total: saved?.questions.length ?? 0,
    started: saved?.stream?.lastActive || Date.parse(saved?.startedAt || '') || 0,
    mistakes: Object.values(loadQuestionStatsMap(id)).filter(stat => stat?.inMistakeBook).length,
    score: Number.isFinite(last?.accuracyPct) ? last.accuracyPct : null,
    weakest,
  };
}

interface Props {
  papers: ExamCardData[];
  lang: Lang;
  validUntil: string | null;
  selectForPurchase: (id: string) => void;
}

export default function StudyHome({ papers, lang, validUntil, selectForPurchase }: Props) {
  const t = UI_COPY[lang].catalog;
  const w = UI_COPY[lang].workspace;
  const [selected, setSelected] = useState('');
  function choosePaper(id: string) {
    rememberPaper(id);
    setSelected(id);
    if (!owned.length) selectForPurchase(id);
  }
  const [progress, setProgress] = useState<Record<string, ReturnType<typeof getProgress>>>({});
  const owned = papers.filter(p => p.isEntitled);
  const ids = owned.map(p => p.meta.id).join(',');
  useEffect(() => {
    function refresh() {
      const preferred = lastPaper();
      if (preferred) setSelected(preferred);
      const next: typeof progress = {};
      for (const id of ids.split(',').filter(Boolean)) next[id] = getProgress(id);
      setProgress(next);
    }
    refresh();
    window.addEventListener('pageshow', refresh);
    window.addEventListener('popstate', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('popstate', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [ids]);

  const paid = owned.length > 0;
  const choices = paid ? owned : papers;
  const current = choices.find(p => p.meta.id === selected) ||
    choices.filter(p => progress[p.meta.id]?.position)
      .sort((a,b) => progress[b.meta.id].started - progress[a.meta.id].started)[0] || choices[0];
  if (!current) return null;
  const { meta, sample } = current;
  const stats = progress[meta.id];
  const resume = paid && !!stats?.position;
  const href = `/exams/${meta.id}?lang=${lang}`;
  const canPreview = !paid && sample;
  const methods = [
    [BookOpenCheck, t.distinguish, t.distinguishText],
    [Scale, t.sources, t.sourcesText],
    [Languages, t.bilingual, t.bilingualText],
  ] as const;

  return <div className="study-home mx-auto max-w-6xl px-5 sm:px-7">
    <section className="grid items-center gap-8 py-8 lg:grid-cols-[1fr_1.08fr] lg:gap-16 lg:py-16">
      <div className="min-w-0">
        <h1 className="study-title text-[2rem] leading-[1.36] font-bold text-pine sm:text-5xl">
          {paid ? (resume ? t.continueStudy : t.myPapers) : <>{t.heroTitlePrefix}{' '}<span className="block text-seal">{t.heroTitleHighlight}</span></>}
        </h1>
        {!paid && <p className="mt-4 max-w-[28em] text-base leading-[1.8] text-ink-secondary sm:text-lg">{t.heroDesc}</p>}
        {paid ? <div className="mt-5">
          <p className="text-xl font-semibold">{meta.code} · {meta.title[lang]}</p>
        </div> : <div className="mt-5 grid gap-2.5" role="group" aria-label={t.liveSectionTitle}>
          {choices.map(p => {
            const active = meta.id === p.meta.id;
            return <button key={p.meta.id} aria-pressed={active}
              onClick={() => { choosePaper(p.meta.id); }}
              className={`flex min-h-16 flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-4 py-2.5 text-left ${active ? 'border-pine bg-pine text-on-shell' : 'border-rule bg-surface hover:border-pine'}`}>
              <span className="flex flex-1 flex-col items-start gap-x-3 sm:flex-row sm:flex-wrap sm:items-center">
                <i className="font-serif text-xl whitespace-nowrap">{p.meta.code}</i>
                <b>{p.meta.title[lang]}</b>
              </span>
              <span className="text-sm">{t.freeCount} {p.freeQuestions}</span>
              {active && <Check className="size-5" aria-hidden />}
            </button>;
          })}
        </div>}
        {resume && stats.timed && <div className="mt-5">
          <p>{t.position} {stats.position} / {stats.total}</p>
          <progress className="w-full accent-pine" value={stats.position} max={stats.total} aria-label={t.position}/>
        </div>}
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link className="inline-flex w-full min-h-12 sm:w-auto items-center justify-center gap-4 rounded-md bg-pine px-5 py-3 font-bold text-on-shell hover:bg-pine-hover"
            href={href + (resume ? '&view=resume' : '')}>
            {resume ? t.resume : paid ? t.openPaper : t.heroPrimaryCta} <ArrowRight className="size-5" aria-hidden />
          </Link>
          {paid ? <label className="flex min-h-11 min-w-0 flex-wrap items-center gap-2 font-semibold text-pine">
            {lang === 'en' ? 'Switch paper' : lang === 'zh-Hans' ? '切换考卷' : '切換考卷'}
            <select className="min-h-11 max-w-full rounded-md border border-rule bg-surface px-3"
              value={meta.id} onChange={e => choosePaper(e.target.value)}>
              {choices.map(p => <option key={p.meta.id} value={p.meta.id}>{p.meta.code} · {p.meta.title[lang]}</option>)}
            </select>
          </label> : <a className="inline-flex min-h-11 items-center font-semibold text-pine underline underline-offset-4" href="#papers">
            {t.heroSecondaryCta}
          </a>}
        </div>
        {paid ? <details className="mt-3 text-ink-secondary">
          <summary className="cursor-pointer py-3">{lang === 'en' ? 'Paper details' : lang === 'zh-Hans' ? '考卷详情' : '考卷詳情'}</summary>
          {validUntil && <p>{t.validTo} {new Date(validUntil).toLocaleDateString(lang)}</p>}
          <ExamPeriod id={meta.id} lang={lang}/>
        </details> : <ExamPeriod id={meta.id} lang={lang}/>}
      </div>

      {paid ? <section id="study-log" className="study-sheet">
        <h2 className="study-title text-2xl font-bold">{t.studyLog}</h2>
        <p className="my-4 text-ink-secondary">{stats?.score != null ? <>{t.latest} · {stats.score}%</> : t.emptyHistory}</p>
        {stats?.weakest && <p className="mb-4">{t.weakest} · {stats.weakest.topic} ({stats.weakest.accuracyPct}%)</p>}
        {[[w.tabMistakes + (stats ? ' · ' + stats.mistakes : ''), 'mistakes'], [t.mockHome, 'exam_sim'], [w.tabHistory, 'history']].map(([label,view]) =>
          <Link key={view} className="flex items-center justify-between border-t border-hairline py-4 font-semibold text-pine hover:underline" href={href + '&view=' + view}>
            {label}<ArrowRight className="size-5" aria-hidden />
          </Link>)}
      </section> : canPreview ? <section key={meta.id} className="study-sheet">
        <div className="mb-4 flex flex-wrap items-center gap-3 border-b border-hairline pr-8 pb-4" aria-live="polite">
          <i className="font-serif text-xl text-seal">{meta.code}</i><b>{t.sample}</b>
        </div>
        <fieldset>
          <legend className="mb-4 text-lg leading-[1.7] font-bold sm:text-xl">{sample.prompt[lang]}</legend>
          {sample.choices.map((choice,i) =>
            <label key={i} className="mb-2.5 flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-rule px-3 py-2.5 text-[1.0625rem] leading-relaxed hover:bg-subtle has-checked:border-pine has-checked:bg-pine-tint has-focus-visible:outline-2 has-focus-visible:outline-pine">
              <input className="peer sr-only" type="radio" name="sample" value={i}/>
              <span className="grid size-7 shrink-0 place-items-center rounded-full border border-rule font-serif peer-checked:bg-pine peer-checked:text-on-shell">{'ABCD'[i]}</span>
              {choice[lang]}
            </label>)}
        </fieldset>
        <details className="group mt-3 border-t border-hairline">
          <summary className="flex min-h-12 cursor-pointer items-center justify-between font-bold text-pine">{t.peek}<ChevronDown className="size-5 group-open:rotate-180" aria-hidden /></summary>
          <p className="mb-3 leading-relaxed">{meta.id === 'hksi-p1' ? t.p1Source : t.p5Source}</p>
        </details>
        <p className="text-sm text-ink-secondary">{t.previewNote}</p>
      </section> : <div className="study-sheet"><h2 className="text-xl font-bold">{meta.title[lang]}</h2><p className="mt-3">{meta.description[lang]}</p></div>}
    </section>
    {!paid && <section className="border-t border-rule py-9">
      <h2 className="study-title text-2xl font-bold sm:text-3xl">{t.methodTitle}</h2>
      <div className="mt-6 grid gap-6 md:grid-cols-3 md:gap-10">
        {methods.map(([Icon,title,body]) => <div key={title}>
          <h3 className="flex items-center gap-3 text-lg font-bold"><Icon className="size-6 shrink-0 text-seal" aria-hidden />{title}</h3>
          <p className="mt-2 leading-relaxed text-ink-secondary">{body}</p>
        </div>)}
      </div>
    </section>}
    <p className="border-b border-rule pb-5 text-sm text-ink-secondary">{t.heroBadge}</p>
  </div>;
}
