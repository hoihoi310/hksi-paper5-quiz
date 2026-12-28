import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowLeft, ArrowRight, BookMarked } from 'lucide-react';
import { SEO_GUIDES } from '@/lib/seo-guides';
import ThemeSwitcher from '@/components/ThemeSwitcher';

export const metadata: Metadata = {
  title: 'HKSI 考點百科與必背速查表｜Quz HKSI Pro',
  description:
    '免費整理香港證監會 HKSI LE Paper 1/2/5/6/7/8/11/12 必背數字、法規門檻與 SFC Type 1/4/6/9 考試路徑懶人包。',
};

export default function GuidesIndexPage() {
  return (
    <div className="min-h-screen bg-ground pb-16 text-ink">
      <header className="sticky top-0 z-20 border-b border-shell-muted bg-shell text-on-shell">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-2.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-on-shell/90 transition-colors hover:bg-shell-muted hover:text-on-shell sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            返回 Quz HKSI Pro 首頁
          </Link>
          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 text-xs font-medium text-on-shell-muted sm:inline-flex">
              <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
              免費公開考點資料庫
            </span>
            <ThemeSwitcher />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-8">
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          HKSI 考牌必背考點百科與速查表
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-secondary">
          專為香港金融與高才通考生整理的免費考前急救指南，涵蓋 Paper 1 至 Paper 12 高頻法條數字與常見考場陷阱。
        </p>

        <div className="mt-7 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {SEO_GUIDES.map(guide => (
            <Link
              key={guide.slug}
              href={`/guides/${guide.slug}`}
              className="ledger-sheet-interactive group flex flex-col justify-between overflow-hidden rounded-xl"
            >
              <div className="p-5">
                <span className="inline-block rounded-md bg-shell px-2.5 py-0.5 font-mono text-xs font-bold text-on-shell">
                  HKSI {guide.examCode}
                </span>
                <h2 className="mt-3 text-base font-bold leading-snug text-ink group-hover:text-pine">
                  {guide.title}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-ink-secondary">{guide.description}</p>
              </div>
              <div className="ledger-rail flex items-center justify-between px-5 py-3 text-xs font-semibold text-pine">
                <span>閱讀完整速查表與免費試刷</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
