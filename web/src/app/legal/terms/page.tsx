import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import ThemeSwitcher from '@/components/ThemeSwitcher';

export const metadata = {
  title: '服務條款與免責聲明｜Quz Learning (HKSI LE 應試平台)',
};

export default function TermsPage() {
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
            <span className="hidden font-mono text-xs text-on-shell-muted sm:inline">V1.5 · 2026-12-26</span>
            <ThemeSwitcher />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-8 text-sm leading-relaxed text-ink-secondary">
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          服務條款、商品說明與法律免責聲明（Terms of Service & Disclaimer）
        </h1>
        <p className="mt-1.5 font-mono text-xs text-ink-muted">生效版本：V1.5（最後更新日期：2026-12-26）</p>

        <div className="ledger-sheet mt-6 space-y-6 rounded-xl p-6 sm:p-8">
          <section>
            <h2 className="text-base font-bold text-ink">1. 非官方獨立機構聲明（Non-Affiliation）</h2>
            <p className="mt-2">
              <strong className="text-ink">Quz Learning</strong> 為獨立營運之金融考試輔助學習平台，與香港證券及投資學會（HKSI Institute）、香港證券及期貨事務監察委員會（SFC）、香港金融管理局（HKMA）或香港交易所（HKEX）<strong className="text-ink">並無任何官方隸屬、合夥、授權或認可關係</strong>。本平台所有模擬試題與解析均依據香港公開法例（如《證券及期貨條例》第 571 章、《公司條例》第 622 章、《打擊洗錢條例》第 615 章）及公開監管守則原創編寫，並非官方真題庫。
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-ink">2. 非法律或合規意見免責（Not Legal Advice）</h2>
            <p className="mt-2">
              本平台提供之題目、速查表與考點解析僅作<strong className="text-ink">應試記憶與教育練習用途</strong>，當中可能為配合考試作答而對複雜法例作出教學簡化。任何內容均<strong className="text-ink">不構成正式法律意見、監管合規建議或投資建議</strong>。用戶在實際從事受規管活動或處理合規事務時，必須查閱最新官方成文法例及諮詢合資格法律／合規顧問；因將本平台應試筆記當作實務合規依據而招致之任何監管調查、處分或損失，本平台概不負責。
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-ink">3. 單次通行證計費、早鳥說明與退款政策（TDO 合規）</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-ink">單次效期通行證（Access Pass）</strong>：所有付費方案均為固定天數（如 30 天／90 天／365 天）單次買斷制，到期自動終止，<strong className="text-ink">絕不自動續費扣款</strong>。
              </li>
              <li>
                <strong className="text-ink">題量與準備度標示</strong>：產品頁明確區分免費體驗題、日常練習題與隔離模擬卷題數。平台內顯示之「章節掌握度」及「模擬考及格線（70%）」僅屬平台內部練習指標，不代表官方出題權重或保證通過考試。
              </li>
              <li>
                <strong className="text-ink">7 天冷靜期退款條款</strong>：自付款日起 7 個公曆日內，若帳號累計作答少於 20 題且未曾啟動任何全真模擬考（CBE Mock），可於「帳戶頁面」提交退款申請，經核實後原路全額退還並撤銷通行證。超出上述使用門檻後恕不退費。
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-ink">4. 責任限制上限（Limitation of Liability）</h2>
            <p className="mt-2">
              在適用香港法律允許之最大範圍內，Quz Learning 對任何因使用本服務而產生之直接或間接損失（包括但不限於考試不及格、重考報名費、職位晉升延誤、獎金損失或牌照申請延誤）概不承擔賠償責任；本平台在任何情況下對單一用戶承擔之總法律責任上限，<strong className="text-ink">嚴格以該用戶就相關通行證實際已支付予本平台之港幣總金額為上限</strong>。
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-ink">5. 知識產權與禁止爬蟲條款</h2>
            <p className="mt-2">
              通行證僅限購課考生本人單獨使用。嚴禁共用帳號、自動化爬蟲抓取、批量截圖外流或轉售本平台題庫；系統設有動態識別浮水印與滑動視窗限流保護，違規帳號將被即時凍結且不予退費。
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
