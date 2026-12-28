import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import ThemeSwitcher from '@/components/ThemeSwitcher';

export const metadata = {
  title: '私隱政策及個人資料收集聲明 (PICS)｜Quz Learning',
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-ground pb-16 text-ink">
      <header className="sticky top-0 z-20 border-b border-shell-muted bg-shell text-on-shell">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-2.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-on-shell/90 transition-colors hover:bg-shell-muted hover:text-on-shell sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            返回 Quz Learning 首頁
          </Link>
          <div className="flex items-center gap-2.5">
            <span className="hidden font-mono text-xs text-on-shell-muted sm:inline">Cap. 486 · V1.5</span>
            <ThemeSwitcher />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-8 text-sm leading-relaxed text-ink-secondary">
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          私隱政策及收集個人資料聲明（PICS — 香港第 486 章《個人資料（私隱）條例》合規）
        </h1>
        <p className="mt-1.5 font-mono text-xs text-ink-muted">生效版本：V1.5（最後更新日期：2026-12-26）</p>

        <div className="ledger-sheet mt-6 space-y-6 rounded-xl p-6 sm:p-8">
          <section>
            <h2 className="text-base font-bold text-ink">1. 收集資料之類別與目的</h2>
            <p className="mt-2">
              Quz Learning 依據香港《個人資料（私隱）條例》（PDPO）僅收集提供應試服務所必需之最少化資料：
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li><strong className="text-ink">帳號與同步資料</strong>：登入電郵地址、自選目標考期及作答／錯題紀錄（用於跨裝置學習進度同步）。</li>
              <li><strong className="text-ink">付款與報銷憑證資料</strong>：交易參考編號，以及用戶主動於自助收據功能填寫之公司抬頭與考生姓名（僅用於開立 PDF 報銷收據；信用卡號由 Stripe / Lemon Squeezy 直接加密處理，本平台絕不儲存完整卡號）。</li>
              <li><strong className="text-ink">未過免費續期核實資料</strong>：如用戶申請「未過免費續期」，所提交之成績單截圖將於人工核實完成後 <strong className="text-ink">7 天內自動排程永久刪除</strong>。</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-ink">2. 第三方資料處理者與直銷選擇權</h2>
            <p className="mt-2">
              本平台使用受業界安全認證之雲端託管服務商（包括 Supabase 資料庫、Vercel 邊緣網路及 Stripe / Lemon Squeezy 金流）處理服務請求。未經用戶主動勾選同意（Opt-in，系統絕不預設勾選），本平台不會將你的電郵用於任何直接促銷；即使透過企業團體兌換碼開通，未經員工本人明確授權同意，本平台亦不會向僱主機構披露個人作答明細。
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-ink">3. 查閱、更正及刪除個人資料權利</h2>
            <p className="mt-2">
              根據 PDPO，你有權要求查閱、更正或刪除本平台持有關於你的個人資料，或隨時撤回直銷同意。如需行使相關權利，請透過平台支援管道聯絡我們，我們將於法定期限內免費處理。
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
