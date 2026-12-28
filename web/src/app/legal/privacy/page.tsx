import Link from 'next/link';

export const metadata = {
  title: '私隱政策及個人資料收集聲明 (PICS)｜Quz Learning',
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 text-sm leading-relaxed text-slate-700">
      <Link href="/" className="text-xs font-semibold text-blue-600 hover:underline">
        ← 返回 Quz Learning 首頁
      </Link>

      <h1 className="mt-4 text-2xl font-extrabold text-slate-900">
        私隱政策及收集個人資料聲明（PICS — 香港第 486 章《個人資料（私隱）條例》合規）
      </h1>
      <p className="mt-1 text-xs text-slate-500">生效版本：V1.5（最後更新日期：2026-12-26）</p>

      <div className="mt-6 space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <section>
          <h2 className="text-base font-bold text-slate-900">1. 收集資料之類別與目的</h2>
          <p className="mt-2">
            Quz Learning 依據香港《個人資料（私隱）條例》（PDPO）僅收集提供應試服務所必需之最少化資料：
          </p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li><strong>帳號與同步資料</strong>：登入電郵地址、自選目標考期及作答／錯題紀錄（用於跨裝置學習進度同步）。</li>
            <li><strong>付款與報銷憑證資料</strong>：交易參考編號，以及用戶主動於自助收據功能填寫之公司抬頭與考生姓名（僅用於開立 PDF 報銷收據；信用卡號由 Stripe / Lemon Squeezy 直接加密處理，本平台絕不儲存完整卡號）。</li>
            <li><strong>未過免費續期核實資料</strong>：如用戶申請「未過免費續期」，所提交之成績單截圖將於人工核實完成後 <strong>7 天內自動排程永久刪除</strong>。</li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-bold text-slate-900">2. 第三方資料處理者與直銷選擇權</h2>
          <p className="mt-2">
            本平台使用受業界安全認證之雲端託管服務商（包括 Supabase 資料庫、Vercel 邊緣網路及 Stripe / Lemon Squeezy 金流）處理服務請求。未經用戶主動勾選同意（Opt-in，系統絕不預設勾選），本平台不會將你的電郵用於任何直接促銷；即使透過企業團體兌換碼開通，未經員工本人明確授權同意，本平台亦不會向僱主機構披露個人作答明細。
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-slate-900">3. 查閱、更正及刪除個人資料權利</h2>
          <p className="mt-2">
            根據 PDPO，你有權要求查閱、更正或刪除本平台持有關於你的個人資料，或隨時撤回直銷同意。如需行使相關權利，請透過平台支援管道聯絡我們，我們將於法定期限內免費處理。
          </p>
        </section>
      </div>
    </main>
  );
}
