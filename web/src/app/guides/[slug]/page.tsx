import { enrolmentOpen } from '@/lib/campaign';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowLeft, CheckCircle2, Play } from 'lucide-react';
import { getSeoGuide, SEO_GUIDES } from '@/lib/seo-guides';
import { getExamBankSummary } from '@/lib/quiz-engine';
import ThemeSwitcher from '@/components/ThemeSwitcher';

export function generateStaticParams() {
  return SEO_GUIDES.map(g => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getSeoGuide(slug);
  if (!guide) return {};
  return {
    title: `${guide.title}｜Quz HKSI Pro`,
    description: guide.description,
    keywords: guide.keywords,
  };
}

export default async function GuideDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getSeoGuide(slug);
  if (!guide) notFound();

  const isExamLive = getExamBankSummary(guide.examId).totalQuestions > 0;
  const ctaHref = isExamLive ? `/exams/${guide.examId}` : '/exams/hksi-p1';
  const ctaHeaderLabel = isExamLive ? `免費試刷 ${guide.examCode}` : '免費試刷 Paper 1';
  const ctaBoxLabel = isExamLive
    ? `免登入試刷 ${guide.freeTrialCount} 題陷阱自測`
    : `${guide.examCode} 新版籌備中 · 先試刷 Paper 1`;
  const ctaBoxDesc = isExamLive
    ? `免登入立即體驗 HKSI ${guide.examCode} 精選 ${guide.freeTrialCount} 題高頻陷阱自測 ＋ 1:1 仿真機考（支援刪去法與中英對照），作答後即看三段式法理拆解與章節弱點診斷。`
    : `HKSI ${guide.examCode} 新版雙語題庫正在進行法源核對與盲審籌備中；歡迎先免登入體驗已上線的 Paper 1 核心法規卷 1:1 仿真機考與三段式法理拆解。`;

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: guide.faqs.map(f => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  return (
    <div className="min-h-screen bg-ground pb-16 text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <header className="sticky top-0 z-20 border-b border-shell-muted bg-shell text-on-shell">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-2.5">
          <Link
            href="/guides"
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-on-shell/90 transition-colors hover:bg-shell-muted hover:text-on-shell sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            全部考點百科
          </Link>
          <div className="flex items-center gap-2">
            <ThemeSwitcher />
            <Link
              href={ctaHref}
              className="inline-flex items-center gap-1.5 rounded-md bg-surface px-3 py-1.5 text-xs font-semibold text-shell transition-colors hover:bg-subtle"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              {ctaHeaderLabel}
            </Link>
          </div>
        </div>
      </header>

      <article className="mx-auto max-w-4xl px-4 pt-8">
        <h1 className="text-2xl font-bold leading-tight tracking-tight text-ink sm:text-3xl">
          {guide.title}
        </h1>
        <div className="mt-2.5 flex flex-wrap items-center gap-2 font-mono text-xs text-ink-muted">
          <span className="rounded bg-shell px-2 py-0.5 font-bold text-on-shell">
            HKSI {guide.examCode}
          </span>
          <span>更新日期 {guide.updatedAt}</span>
        </div>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-secondary">{guide.description}</p>

        {/* Key Takeaways */}
        <section className="mt-6 rounded-xl border border-pine-border bg-pine-tint/55 p-5">
          <h2 className="text-sm font-bold text-pine">考前核心重點</h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink">
            {guide.summaryPoints.map((pt, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-jade" aria-hidden="true" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Cheat Sheet Table */}
        <section className="mt-8">
          <h2 className="text-lg font-bold text-ink">必背法規門檻與考場陷阱對照表</h2>
          <div className="ledger-sheet mt-3 overflow-x-auto rounded-xl">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-hairline bg-subtle text-xs font-bold text-ink-secondary">
                  <th className="px-4 py-3">考點項目</th>
                  <th className="px-4 py-3">法定標準 / 門檻</th>
                  <th className="px-4 py-3">高頻考場陷阱</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline text-xs sm:text-sm">
                {guide.cheatTable.map((row, i) => (
                  <tr key={i} className="hover:bg-ground/50">
                    <td className="px-4 py-3 font-semibold text-ink">{row.item}</td>
                    <td className="px-4 py-3 font-medium text-pine">{row.rule}</td>
                    <td className="px-4 py-3 text-ink-secondary">{row.trap}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Conversion CTA Box */}
        <section className="mt-8 rounded-xl border border-shell-muted bg-shell p-6 text-on-shell">
          <h2 className="text-lg font-bold">背完速查表，馬上測測你離 70% 及格線還有多遠？</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-on-shell-muted">
            {ctaBoxDesc}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href={ctaHref}
              className="inline-flex items-center gap-2 rounded-lg bg-surface px-5 py-2.5 text-xs font-semibold text-shell transition-colors hover:bg-subtle"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {ctaBoxLabel}
            </Link>
            <Link
              href={enrolmentOpen ? '/' : '/#pricing'}
              className="inline-flex items-center gap-2 rounded-lg border border-on-shell/25 bg-shell-muted px-5 py-2.5 text-xs font-semibold text-on-shell transition-colors hover:bg-shell-deep"
            >
              {enrolmentOpen ? '登入查看全卷通行證' : '查看 30 / 90 天安心 Pass 方案'}
            </Link>
          </div>
        </section>

        {/* FAQ */}
        <section className="mt-8">
          <h2 className="text-lg font-bold text-ink">常見問題（FAQ）</h2>
          <div className="mt-3 space-y-3">
            {guide.faqs.map((faq, i) => (
              <div key={i} className="ledger-sheet rounded-xl p-4">
                <h3 className="text-sm font-bold text-ink">{faq.q}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">{faq.a}</p>
              </div>
            ))}
          </div>
        </section>
      </article>
    </div>
  );
}
