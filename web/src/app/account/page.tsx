'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  FileText,
  Lock,
  Printer,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import type { ReceiptRecord } from '@/lib/receipts';

export default function AccountPage() {
  const [entitled, setEntitled] = useState(false);
  const [planLabel, setPlanLabel] = useState('載入中...');
  const [validUntil, setValidUntil] = useState<string | null>(null);

  // Post-purchase optional exam date & rule-based daily quota
  const [targetExamDate, setTargetExamDate] = useState('');
  const [dateSavedMsg, setDateSavedMsg] = useState<string | null>(null);

  // Self-serve PDF reimbursement receipt state
  const [receipt, setReceipt] = useState<ReceiptRecord | null>(null);
  const [companyTitle, setCompanyTitle] = useState('');
  const [candidateName, setCandidateName] = useState('');
  const [receiptMsg, setReceiptMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [receiptBusy, setReceiptBusy] = useState(false);

  // Safe semi-automated refund request state
  const [contactEmail, setContactEmail] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refundResult, setRefundResult] = useState<string | null>(null);
  const [refundBusy, setRefundBusy] = useState(false);

  // Local usage stats for study pacing & refund transparency
  const [answeredTotal, setAnsweredTotal] = useState(0);
  const [mocksStarted, setMocksStarted] = useState(0);

  useEffect(() => {
    try {
      const savedDate = localStorage.getItem('quz_target_exam_date') || '';
      if (savedDate) setTargetExamDate(savedDate);

      const mistakesRaw = localStorage.getItem('quz_v15_question_stats_hksi-p1');
      if (mistakesRaw) {
        const parsed = JSON.parse(mistakesRaw) as Record<string, { attempts?: number }>;
        const total = Object.values(parsed).reduce((s, v) => s + (v.attempts || 0), 0);
        setAnsweredTotal(total);
      }
      const mocksCount = Number(localStorage.getItem('quz_v15_mocks_started_count') || '0');
      setMocksStarted(mocksCount);
    } catch {
      // Ignore storage errors
    }

    const loadAccount = () => {
      Promise.all([fetch('/api/entitlements', { cache: 'no-store' }), fetch('/api/billing/receipt', { cache: 'no-store' })])
        .then(async ([entRes, rcptRes]) => {
          if (entRes.ok) {
            const entData = await entRes.json();
            const hasPaid = Boolean(entData.hasAllAccess || (entData.unlockedExams || []).length > 0);
            setEntitled(hasPaid);
            setPlanLabel(entData.planLabel || '免費體驗版');
            setValidUntil(entData.validUntil || null);
          }
          if (rcptRes.ok) {
            const rcptData = await rcptRes.json();
            const latest: ReceiptRecord | undefined = rcptData.receipts?.[0];
            if (latest) {
              setReceipt(latest);
              setCompanyTitle(latest.companyTitle);
              setCandidateName(latest.candidateName);
            }
          }
        })
        .catch(() => {
          setPlanLabel('免費體驗版');
        });
    };

    loadAccount();
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === 'quz_entitlement_sync') loadAccount();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  function handleSaveExamDate(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (targetExamDate) {
        localStorage.setItem('quz_target_exam_date', targetExamDate);
        setDateSavedMsg('已更新目標考期與每日建議練習配額。');
      } else {
        localStorage.removeItem('quz_target_exam_date');
        setDateSavedMsg('已清除目標考期設定。');
      }
    } catch {
      setDateSavedMsg('無法儲存至瀏覽器暫存。');
    }
  }

  async function handleSaveOrUpdateReceipt(e: React.FormEvent) {
    e.preventDefault();
    setReceiptBusy(true);
    setReceiptMsg(null);
    try {
      const isUpdate = Boolean(receipt);
      const res = await fetch('/api/billing/receipt', {
        method: isUpdate ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receiptId: receipt?.id,
          companyTitle,
          candidateName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReceiptMsg({ type: 'err', text: data.error || '無法開立收據' });
      } else {
        setReceipt(data.receipt);
        setReceiptMsg({
          type: 'ok',
          text: isUpdate
            ? '已更新報銷收據抬頭（已完成唯一 1 次修訂並鎖定版本）。'
            : '已成功生成正式報銷收據！點擊右方按鈕即可列印或另存為 PDF。',
        });
      }
    } finally {
      setReceiptBusy(false);
    }
  }

  async function handleRefundSubmit(e: React.FormEvent) {
    e.preventDefault();
    setRefundBusy(true);
    setRefundResult(null);
    try {
      const res = await fetch('/api/billing/refund-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contactEmail,
          reason: refundReason,
          answeredCount: answeredTotal,
          startedMocksCount: mocksStarted,
          daysSincePurchase: 1,
        }),
      });
      const data = await res.json();
      setRefundResult(data.message || data.error || '已送出申請');
    } finally {
      setRefundBusy(false);
    }
  }

  const daysUntilExam = targetExamDate
    ? Math.max(
        1,
        Math.ceil((new Date(`${targetExamDate}T09:00:00+08:00`).getTime() - Date.now()) / 86400_000)
      )
    : null;
  const dailyQuota = daysUntilExam ? Math.min(60, Math.max(15, Math.ceil(360 / daysUntilExam))) : null;

  return (
    <div className="min-h-screen pb-16">
      {/* Top Navigation (hidden when printing PDF receipt) */}
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-blue-600"
          >
            <ArrowLeft className="h-4 w-4" />
            返回首頁與題庫
          </Link>
          <div className="text-sm font-bold text-slate-900">帳戶權益、報銷收據與備考設定</div>
          <Link href="/exams/hksi-p1" className="text-xs font-semibold text-blue-600 hover:underline">
            前往 Paper 1 刷題 →
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 pt-6">
        {/* 1. Entitlement & Optional Exam Date Pacing (Hidden in Print) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="text-xs font-semibold text-slate-500">目前通行證狀態</div>
              <div className="mt-1 flex items-center gap-2 text-lg font-bold text-slate-900">
                {entitled ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                ) : (
                  <Lock className="h-5 w-5 text-amber-600" />
                )}
                {planLabel}
              </div>
              {validUntil && (
                <div className="mt-0.5 text-xs text-slate-500">
                  有效期限至：{new Date(validUntil).toLocaleDateString('zh-HK')}（單次買斷・無自動續費）
                </div>
              )}
            </div>
            {!entitled && (
              <Link
                href="/#pricing"
                className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
              >
                升級解鎖完整題庫與報銷收據
              </Link>
            )}
          </div>

          <form onSubmit={handleSaveExamDate} className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Calendar className="h-3.5 w-3.5 text-blue-600" />
                目標考試日期（購後選填，系統自動倒推每日練習配額）
              </label>
              <input
                type="date"
                value={targetExamDate}
                onChange={e => setTargetExamDate(e.target.value)}
                className="mt-1.5 w-full max-w-xs rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              {daysUntilExam !== null && dailyQuota !== null && (
                <p className="mt-1.5 text-xs font-medium text-blue-700">
                  距離考試還有 <strong>{daysUntilExam}</strong> 天 · 建議每日完成 <strong>{dailyQuota}</strong> 題練習＋錯題複習
                </p>
              )}
            </div>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              儲存考期設定
            </button>
          </form>
          {dateSavedMsg && <p className="mt-2 text-xs text-emerald-700">{dateSavedMsg}</p>}
        </section>

        {/* 2. Self-Serve Company Reimbursement PDF Receipt */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm print:border-0 print:p-0 print:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <FileText className="h-4 w-4 text-blue-600" />
                一鍵自助公司報銷收據（PDF Official Receipt）
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                支援填寫券商／銀行／資管公司報銷抬頭與考生姓名，生成後僅限修訂 1 次以確保財務憑證合規。
              </p>
            </div>
            {receipt && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
              >
                <Printer className="h-4 w-4" />
                列印 / 另存為 PDF 收據
              </button>
            )}
          </div>

          <form onSubmit={handleSaveOrUpdateReceipt} className="mt-4 grid gap-3 sm:grid-cols-2 print:hidden">
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                公司報銷抬頭（Company Name，個人報銷可留空）
              </label>
              <input
                value={companyTitle}
                onChange={e => setCompanyTitle(e.target.value)}
                disabled={!entitled || (receipt !== null && receipt.editCount >= 1)}
                placeholder="例如：ABC Securities (HK) Limited"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                考生姓名（Candidate Full Name）*
              </label>
              <input
                required
                value={candidateName}
                onChange={e => setCandidateName(e.target.value)}
                disabled={!entitled || (receipt !== null && receipt.editCount >= 1)}
                placeholder="例如：CHAN Tai Man"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
            <div className="sm:col-span-2 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                {receipt
                  ? `目前已開立編號 ${receipt.receiptNumber}（剩餘可修訂次數：${Math.max(0, 1 - receipt.editCount)} 次）`
                  : '開通付費 Pass 後即可立即開立正式收據'}
              </span>
              <button
                type="submit"
                disabled={!entitled || receiptBusy || (receipt !== null && receipt.editCount >= 1)}
                className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-blue-600 disabled:opacity-40"
              >
                {receipt ? '更新收據抬頭（限 1 次）' : '立即開立正式收據'}
              </button>
            </div>
          </form>

          {receiptMsg && (
            <div
              className={`mt-3 rounded-xl p-3 text-xs font-medium print:hidden ${
                receiptMsg.type === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'
              }`}
            >
              {receiptMsg.text}
            </div>
          )}

          {/* Print-Ready Official Receipt Document */}
          {receipt && (
            <div className="mt-6 rounded-2xl border-2 border-slate-900 bg-white p-8 print:mt-0 print:rounded-none print:border">
              <div className="flex items-start justify-between border-b-2 border-slate-900 pb-6">
                <div>
                  <div className="text-2xl font-extrabold tracking-tight text-slate-900">
                    {receipt.sellerName}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    Hong Kong Financial Licensing Exam Preparation Platform
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-extrabold uppercase tracking-wider text-slate-900">
                    OFFICIAL RECEIPT
                  </div>
                  <div className="mt-1 font-mono text-xs font-bold text-slate-700">
                    No: {receipt.receiptNumber}{receipt.editCount > 0 ? `-R${receipt.editCount}` : ''}
                  </div>
                  <div className="text-xs text-slate-500">
                    Date: {new Date(receipt.issuedAt).toISOString().slice(0, 10)}
                  </div>
                </div>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2 text-xs">
                <div>
                  <div className="font-bold uppercase tracking-wider text-slate-400">Billed To</div>
                  {receipt.companyTitle && (
                    <div className="mt-1 text-sm font-bold text-slate-900">{receipt.companyTitle}</div>
                  )}
                  <div className="mt-0.5 text-sm font-semibold text-slate-800">
                    Candidate: {receipt.candidateName}
                  </div>
                </div>
                <div className="sm:text-right">
                  <div className="font-bold uppercase tracking-wider text-slate-400">Payment Status</div>
                  <div className="mt-1 inline-block rounded bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                    PAID IN FULL ({receipt.currency})
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-500">
                    Verification: {receipt.verificationCode}
                  </div>
                </div>
              </div>

              <table className="mt-6 w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-y border-slate-300 bg-slate-50 text-slate-600">
                    <th className="py-2.5 px-3 font-bold">Description</th>
                    <th className="py-2.5 px-3 text-right font-bold">Qty</th>
                    <th className="py-2.5 px-3 text-right font-bold">Amount ({receipt.currency})</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-200">
                    <td className="py-3.5 px-3 font-medium text-slate-900">
                      {receipt.itemDescription}
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Single-term Online Exam Practice & CBE Mock Access Pass (Non-recurring)
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right text-slate-700">1</td>
                    <td className="py-3.5 px-3 text-right font-mono font-bold text-slate-900">
                      HK${receipt.amountHkd.toFixed(2)}
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={2} className="pt-4 px-3 text-right text-sm font-bold text-slate-900">
                      Total Paid
                    </td>
                    <td className="pt-4 px-3 text-right font-mono text-base font-extrabold text-slate-900">
                      HK${receipt.amountHkd.toFixed(2)}
                    </td>
                  </tr>
                </tfoot>
              </table>

              <div className="mt-8 border-t border-slate-200 pt-4 text-[11px] leading-relaxed text-slate-500">
                This is a computer-generated official receipt issued by {receipt.sellerName} for professional examination preparation software access. No signature is required. Independent educational service; not affiliated with or endorsed by HKSI Institute or SFC.
              </div>
            </div>
          )}
        </section>

        {/* 3. Transparent 7-Day Refund Request Portal (Hidden in Print) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm print:hidden">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <RotateCcw className="h-4 w-4 text-slate-700" />
            7 天冷靜期退款申請（透明資格核驗）
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            符合「購買 7 天內、累計作答少於 20 題且未開啟全真模擬考」條件之訂單，可提交申請由後台原路退還款項。
          </p>

          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
              本機累計作答：{answeredTotal} / 20 題上限
            </span>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
              已開啟模考：{mocksStarted} / 0 次上限
            </span>
          </div>

          <form onSubmit={handleRefundSubmit} className="mt-4 grid gap-3 sm:grid-cols-2">
            <input
              type="email"
              required
              disabled={!entitled}
              value={contactEmail}
              onChange={e => setContactEmail(e.target.value)}
              placeholder="聯絡與收款通知電郵 *"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50"
            />
            <input
              disabled={!entitled}
              value={refundReason}
              onChange={e => setRefundReason(e.target.value)}
              placeholder="退款原因（例如：誤購考科／改期不考）"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50"
            />
            <div className="sm:col-span-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                人工覆核防盜刷保護已啟用，核准後即時撤銷通行證
              </span>
              <button
                type="submit"
                disabled={!entitled || refundBusy}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                {refundBusy ? '送出中...' : '送出退款申請'}
              </button>
            </div>
          </form>
          {refundResult && (
            <div className="mt-3 rounded-xl bg-blue-50 p-3 text-xs font-medium text-blue-900">
              {refundResult}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
