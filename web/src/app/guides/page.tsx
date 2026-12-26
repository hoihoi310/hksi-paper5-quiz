import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowLeft, ArrowRight, BookMarked } from 'lucide-react';
import { SEO_GUIDES } from '@/lib/seo-guides';

export const metadata: Metadata = {
  title: 'HKSI 考點百科與必背速查表｜Quz HKSI Pro',
  description:
    '免費整理香港證監會 HKSI LE Paper 1/2/5/6/7/8/11/12 必背數字、法規門檻與 SFC Type 1/4/6/9 考試路徑懶人包。',
};

export default function GuidesIndexPage() {
  return (
    <div className="min-h-screen pb-16">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-blue-600">
            <ArrowLeft className="h-4 w-4" />
            返回 Quz HKSI Pro 首頁
          </Link>
          <span className="text-xs font-semibold text-indigo-600">免費公開考點資料庫</span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-10">
        <div className="flex items-center gap-2 text-indigo-600">
          <BookMarked className="h-5 w-5" />
          <span className="text-xs font-bold uppercase tracking-wider">HKSI Exam Study Guides</span>
        </div>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">HKSI 考牌必背考點百科與速查表</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          專為香港金融與高才通考生整理的免費考前急救指南，涵蓋 Paper 1 至 Paper 12 高頻法條數字與常見考場陷阱。
        </p>

        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {SEO_GUIDES.map(guide => (
            <Link
              key={guide.slug}
              href={`/guides/${guide.slug}`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-400 hover:shadow-md"
            >
              <div>
                <span className="inline-block rounded-md bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
                  HKSI {guide.examCode}
                </span>
                <h2 className="mt-3 text-base font-bold leading-snug text-slate-900 group-hover:text-blue-600">
                  {guide.title}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{guide.description}</p>
              </div>
              <div className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-blue-600">
                閱讀完整速查表與免費試刷
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
