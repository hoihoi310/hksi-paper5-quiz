import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowLeft, CheckCircle2, Play } from 'lucide-react';
import { getSeoGuide, SEO_GUIDES } from '@/lib/seo-guides';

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
    <div className="min-h-screen pb-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <Link href="/guides" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-blue-600">
            <ArrowLeft className="h-4 w-4" />
            全部考點百科
          </Link>
          <Link
            href={`/exams/${guide.examId}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
          >
            <Play className="h-3.5 w-3.5" />
            免費試刷 {guide.examCode}
          </Link>
        </div>
      </header>

      <article className="mx-auto max-w-4xl px-4 pt-8">
        <span className="inline-block rounded-md bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
          HKSI {guide.examCode} · 更新日期 {guide.updatedAt}
        </span>
        <h1 className="mt-3 text-2xl font-extrabold leading-tight text-slate-900 sm:text-3xl">
          {guide.title}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">{guide.description}</p>

        {/* Key Takeaways */}
        <section className="mt-6 rounded-2xl border border-blue-100 bg-blue-50/50 p-5">
          <h2 className="text-sm font-bold text-slate-900">考前核心重點</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-700">
            {guide.summaryPoints.map((pt, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Cheat Sheet Table */}
        <section className="mt-8">
          <h2 className="text-lg font-bold text-slate-900">必背法規門檻與考場陷阱對照表</h2>
          <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                  <th className="px-4 py-3">考點項目</th>
                  <th className="px-4 py-3">法定標準 / 門檻</th>
                  <th className="px-4 py-3">高頻考場陷阱</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {guide.cheatTable.map((row, i) => (
                  <tr key={i}>
                    <td className="px-4 py-3 font-semibold text-slate-900">{row.item}</td>
                    <td className="px-4 py-3 text-blue-800">{row.rule}</td>
                    <td className="px-4 py-3 text-slate-600">{row.trap}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Conversion CTA Box */}
        <section className="mt-8 rounded-2xl bg-slate-900 p-6 text-white">
          <h2 className="text-lg font-bold">背完速查表，馬上測測你離 70% 及格線還有多遠？</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            免登入立即體驗 HKSI {guide.examCode} 精選 {guide.freeTrialCount} 題高頻陷阱自測 ＋ 1:1 仿真機考（支援刪去法與中英對照），作答後即看三段式法理拆解與章節弱點診斷。
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href={`/exams/${guide.examId}`}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-500"
            >
              <Play className="h-4 w-4" />
              免登入試刷 {guide.freeTrialCount} 題陷阱自測
            </Link>
            <Link
              href="/#pricing"
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-5 py-2.5 text-xs font-bold text-white hover:bg-white/20"
            >
              查看 30 / 90 天安心 Pass 方案
            </Link>
          </div>
        </section>

        {/* FAQ */}
        <section className="mt-8">
          <h2 className="text-lg font-bold text-slate-900">常見問題（FAQ）</h2>
          <div className="mt-3 space-y-3">
            {guide.faqs.map((faq, i) => (
              <div key={i} className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="text-sm font-bold text-slate-900">{faq.q}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{faq.a}</p>
              </div>
            ))}
          </div>
        </section>
      </article>
    </div>
  );
}
