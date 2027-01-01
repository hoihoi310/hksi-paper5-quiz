'use client';

import { useEffect, useState } from 'react';
import { getBrowserAuthHeaders } from '@/lib/supabase-browser';
import { passCopy, enrolmentOpen } from '@/lib/campaign';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  FileText,
  Lock,
  Printer,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import type { Lang } from '@/lib/catalog';
import { getStoredLang, syncDocumentLang, UI_COPY } from '@/lib/i18n';
import type { ReceiptRecord } from '@/lib/receipts';
import ThemeSwitcher from '@/components/ThemeSwitcher';

export default function AccountPage() {
  const [lang, setLang] = useState<Lang>('zh-Hant');
  const [freeUntil, setFreeUntil] = useState<string | null>(null);
  const [entitled, setEntitled] = useState(false);
  const [planLabel, setPlanLabel] = useState('');
  const [validUntil, setValidUntil] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);

  // 90-day fail-free extension claim state (F19)
  const [extExamId, setExtExamId] = useState('hksi-p1');
  const [extExamDate, setExtExamDate] = useState('');
  const [extEmail, setExtEmail] = useState('');
  const [extScoreRef, setExtScoreRef] = useState('');
  const [extResult, setExtResult] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [extBusy, setExtBusy] = useState(false);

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

  const copy = UI_COPY[lang];
  const t = copy.account;

  useEffect(() => {
    const stored = getStoredLang('zh-Hant');
    if (stored !== 'zh-Hant') setLang(stored);
  }, []);

  useEffect(() => {
    syncDocumentLang(lang);
  }, [lang]);

  useEffect(() => {
    try {
      const savedDate = localStorage.getItem('quz_target_exam_date') || '';
      if (savedDate) setTargetExamDate(savedDate);

      let total = 0;
      for (const examId of ['hksi-p1', 'hksi-p5']) {
        const mistakesRaw = localStorage.getItem(`quz_v15_question_stats_${examId}`);
        if (mistakesRaw) {
          const parsed = JSON.parse(mistakesRaw) as Record<string, { attempts?: number }>;
          total += Object.values(parsed).reduce((s, v) => s + (v.attempts || 0), 0);
        }
      }
      setAnsweredTotal(total);

      const mocksCount = Number(localStorage.getItem('quz_v15_mocks_started_count') || '0');
      setMocksStarted(mocksCount);
    } catch {
      // Ignore storage errors
    }

    const loadAccount = () => {
      setLoadError(false);
      getBrowserAuthHeaders().then(headers => Promise.all([fetch('/api/entitlements', { cache: 'no-store', headers }), fetch('/api/billing/receipt', { cache: 'no-store' })]))
        .then(async ([entRes, rcptRes]) => {
          if (!entRes.ok) {
            setLoadError(true);
          } else {
            const entData = await entRes.json();
            const hasPaid = entData.hasPaid;
            setFreeUntil(entData.freeUntil);
            setEntitled(hasPaid);
            setPlanLabel(entData.planLabel || '');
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
          setLoadError(true);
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
        setDateSavedMsg(t.dateSaved);
      } else {
        localStorage.removeItem('quz_target_exam_date');
        setDateSavedMsg(t.dateCleared);
      }
    } catch {
      setDateSavedMsg(t.dateSaveError);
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
        setReceiptMsg({ type: 'err', text: data.error || t.receiptFailed });
      } else {
        setReceipt(data.receipt);
        setReceiptMsg({
          type: 'ok',
          text: isUpdate ? t.receiptUpdatedOk : t.receiptCreatedOk,
        });
      }
    } catch {
      setReceiptMsg({ type: 'err', text: copy.common.networkError });
    } finally {
      setReceiptBusy(false);
    }
  }

  async function handleExtensionSubmit(e: React.FormEvent) {
    e.preventDefault();
    setExtBusy(true);
    setExtResult(null);
    try {
      const res = await fetch('/api/billing/extension-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examId: extExamId,
          examDate: extExamDate,
          contactEmail: extEmail,
          scoreRef: extScoreRef,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setExtResult({ type: 'err', text: data.error || copy.common.networkError });
      } else {
        setExtResult({ type: 'ok', text: data.message || t.extensionSentDefault });
      }
    } catch {
      setExtResult({ type: 'err', text: copy.common.networkError });
    } finally {
      setExtBusy(false);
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
      setRefundResult(data.message || data.error || t.refundSentDefault);
    } catch {
      setRefundResult(copy.common.networkError);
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

  const displayPlanLabel =
    !entitled && (!planLabel || planLabel === '免費體驗版' || planLabel === 'Free Trial')
      ? copy.common.freePlan
      : planLabel || copy.common.loading;

  const dateLocale = lang === 'en' ? 'en-HK' : lang === 'zh-Hans' ? 'zh-CN' : 'zh-HK';

  return (
    <div className="min-h-screen bg-ground pb-16 text-ink">
      {/* Top Navigation (hidden when printing PDF receipt) */}
      <header className="sticky top-0 z-20 border-b border-shell-muted bg-shell text-on-shell print:hidden">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-on-shell/90 transition-colors hover:bg-shell-muted hover:text-on-shell sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t.backHome}
          </Link>
          <h1 className="text-sm font-bold text-on-shell">{t.pageTitle}</h1>
          <div className="flex items-center gap-2.5">
            <Link
              href={`/exams/hksi-p1?lang=${lang}`}
              className="rounded-md bg-surface px-2.5 py-1 text-xs font-semibold text-shell transition-colors hover:bg-subtle"
            >
              {t.goPaper1}
            </Link>
            <ThemeSwitcher lang={lang} />
            <select
              value={lang}
              onChange={e => setLang(e.target.value as Lang)}
              aria-label={copy.common.langLabel}
              className="rounded-md border border-on-shell/20 bg-shell-deep px-2.5 py-1 text-xs font-medium text-on-shell"
            >
              <option value="zh-Hant">繁體中文</option>
              <option value="zh-Hans">简体中文</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 pt-6">
        {loadError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-seal-border bg-seal-bg px-4 py-3 text-xs font-medium text-seal print:hidden"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.accountLoadError}</span>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-seal px-3 py-1.5 text-xs font-semibold text-on-shell hover:bg-seal/90"
            >
              {t.retryBtn}
            </button>
          </div>
        )}

        {/* 1. Entitlement & Optional Exam Date Pacing (Hidden in Print) */}
        <section className="ledger-sheet rounded-xl p-5 sm:p-6 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
            <div>
              <div className="text-xs font-semibold text-ink-muted">{t.statusLabel}</div>
              <div className="mt-1 flex items-center gap-2 text-lg font-bold text-ink">
                {entitled || freeUntil ? (
                  <CheckCircle2 className="h-5 w-5 text-jade" aria-hidden="true" />
                ) : (
                  <Lock className="h-5 w-5 text-seal" aria-hidden="true" />
                )}
                {freeUntil && !entitled ? passCopy[lang].label : displayPlanLabel}
              </div>
              {freeUntil && <p className="mt-1 text-sm text-pine">{entitled && passCopy[lang].label + ' · '}{t.validUntil(new Date(freeUntil).toLocaleString(dateLocale))}</p>}
              {validUntil && (
                <div className="mt-0.5 font-mono text-xs text-ink-muted">
                  {t.validUntil(new Date(validUntil).toLocaleDateString(dateLocale))}
                </div>
              )}
            </div>
            {!enrolmentOpen && !entitled && !freeUntil && (
              <Link
                href="/#pricing"
                className="rounded-lg bg-pine px-4 py-2.5 text-xs font-semibold text-on-shell transition-colors hover:bg-pine-hover"
              >
                {t.upgradeCta}
              </Link>
            )}
          </div>

          <form onSubmit={handleSaveExamDate} className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <label htmlFor="target-exam-date" className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
                <Calendar className="h-3.5 w-3.5 text-pine" aria-hidden="true" />
                {t.examDateLabel}
              </label>
              <input
                id="target-exam-date"
                type="date"
                value={targetExamDate}
                onChange={e => setTargetExamDate(e.target.value)}
                className="mt-1.5 w-full max-w-xs rounded-lg border border-rule bg-surface px-3 py-2 text-sm text-ink focus:border-pine"
              />
              {daysUntilExam !== null && dailyQuota !== null && (
                <p className="mt-1.5 font-mono text-xs font-medium tabular-nums text-pine">
                  {t.examDatePacing(daysUntilExam, dailyQuota)}
                </p>
              )}
            </div>
            <button
              type="submit"
              className="rounded-lg bg-shell px-4 py-2.5 text-xs font-semibold text-on-shell transition-colors hover:bg-pine-hover"
            >
              {t.saveDateBtn}
            </button>
          </form>
          {dateSavedMsg && (
            <p role="status" aria-live="polite" className="mt-2 text-xs text-jade">
              {dateSavedMsg}
            </p>
          )}
        </section>

        {/* 2. Self-Serve Company Reimbursement PDF Receipt */}
        <section className="ledger-sheet rounded-xl p-5 sm:p-6 print:border-0 print:p-0 print:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-ink">
                <FileText className="h-4 w-4 text-pine" aria-hidden="true" />
                {t.receiptTitle}
              </h2>
              <p className="mt-1 text-xs text-ink-muted">{t.receiptDesc}</p>
            </div>
            {receipt && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-pine px-4 py-2.5 text-xs font-semibold text-on-shell transition-colors hover:bg-pine-hover"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                {t.printPdfBtn}
              </button>
            )}
          </div>

          <form onSubmit={handleSaveOrUpdateReceipt} className="mt-4 grid gap-3 sm:grid-cols-2 print:hidden">
            <div>
              <label htmlFor="receipt-company" className="block text-xs font-semibold text-ink-secondary">
                {t.companyLabel}
              </label>
              <input
                id="receipt-company"
                value={companyTitle}
                onChange={e => setCompanyTitle(e.target.value)}
                disabled={!entitled || (receipt !== null && receipt.editCount >= 1)}
                placeholder={t.companyPlaceholder}
                className="mt-1 w-full rounded-lg border border-rule bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-pine disabled:bg-subtle"
              />
            </div>
            <div>
              <label htmlFor="receipt-candidate" className="block text-xs font-semibold text-ink-secondary">
                {t.candidateLabel}
              </label>
              <input
                id="receipt-candidate"
                required
                value={candidateName}
                onChange={e => setCandidateName(e.target.value)}
                disabled={!entitled || (receipt !== null && receipt.editCount >= 1)}
                placeholder={t.candidatePlaceholder}
                className="mt-1 w-full rounded-lg border border-rule bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-pine disabled:bg-subtle"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
              <span className="text-xs text-ink-muted">
                {receipt
                  ? t.receiptIssuedHint(receipt.receiptNumber, Math.max(0, 1 - receipt.editCount))
                  : t.receiptLockedHint}
              </span>
              <button
                type="submit"
                disabled={!entitled || receiptBusy || (receipt !== null && receipt.editCount >= 1)}
                className="rounded-lg bg-pine px-5 py-2 text-xs font-semibold text-on-shell transition-colors hover:bg-pine-hover disabled:opacity-40"
              >
                {receipt ? t.receiptUpdateBtn : t.receiptCreateBtn}
              </button>
            </div>
          </form>

          {receiptMsg && (
            <div
              role={receiptMsg.type === 'err' ? 'alert' : 'status'}
              aria-live="polite"
              className={`mt-3 rounded-lg border p-3 text-xs font-medium print:hidden ${
                receiptMsg.type === 'ok'
                  ? 'border-jade-border bg-jade-bg text-jade'
                  : 'border-crimson-border bg-crimson-bg text-crimson'
              }`}
            >
              {receiptMsg.text}
            </div>
          )}

          {/* Print-Ready Official Receipt Document */}
          {receipt && (
            <div className="mt-6 rounded-xl border-2 border-shell bg-surface p-8 print:mt-0 print:rounded-none print:border print:border-slate-900">
              <div className="flex items-start justify-between border-b-2 border-shell pb-6 print:border-slate-900">
                <div>
                  <div className="text-2xl font-bold tracking-tight text-ink">
                    {receipt.sellerName}
                  </div>
                  <div className="mt-1 text-xs text-ink-secondary">
                    Hong Kong Financial Licensing Exam Preparation Platform
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold uppercase tracking-wider text-ink">
                    OFFICIAL RECEIPT
                  </div>
                  <div className="mt-1 font-mono text-xs font-bold text-ink-secondary">
                    No: {receipt.receiptNumber}{receipt.editCount > 0 ? `-R${receipt.editCount}` : ''}
                  </div>
                  <div className="font-mono text-xs text-ink-muted">
                    Date: {new Date(receipt.issuedAt).toISOString().slice(0, 10)}
                  </div>
                </div>
              </div>

              <div className="mt-6 grid gap-4 text-xs sm:grid-cols-2">
                <div>
                  <div className="font-bold uppercase tracking-wider text-ink-muted">Billed To</div>
                  {receipt.companyTitle && (
                    <div className="mt-1 text-sm font-bold text-ink">{receipt.companyTitle}</div>
                  )}
                  <div className="mt-0.5 text-sm font-semibold text-ink-secondary">
                    Candidate: {receipt.candidateName}
                  </div>
                </div>
                <div className="sm:text-right">
                  <div className="font-bold uppercase tracking-wider text-ink-muted">Payment Status</div>
                  <div className="mt-1 inline-block rounded border border-jade-border bg-jade-bg px-2.5 py-0.5 text-xs font-bold text-jade">
                    PAID IN FULL ({receipt.currency})
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-ink-muted">
                    Verification: {receipt.verificationCode}
                  </div>
                </div>
              </div>

              <div className="mt-6 overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-y border-rule bg-subtle text-ink-secondary">
                      <th className="px-3 py-2.5 font-bold">Description</th>
                      <th className="px-3 py-2.5 text-right font-bold">Qty</th>
                      <th className="px-3 py-2.5 text-right font-bold">Amount ({receipt.currency})</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-hairline">
                      <td className="px-3 py-3.5 font-medium text-ink">
                        {receipt.itemDescription}
                        <div className="mt-0.5 text-[11px] text-ink-muted">
                          Single-term Online Exam Practice & CBE Mock Access Pass (Non-recurring)
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono text-ink-secondary">1</td>
                      <td className="px-3 py-3.5 text-right font-mono font-bold tabular-nums text-ink">
                        HK${receipt.amountHkd.toFixed(2)}
                      </td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={2} className="px-3 pt-4 text-right text-sm font-bold text-ink">
                        Total Paid
                      </td>
                      <td className="px-3 pt-4 text-right font-mono text-base font-bold tabular-nums text-ink">
                        HK${receipt.amountHkd.toFixed(2)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="mt-8 border-t border-hairline pt-4 text-[11px] leading-relaxed text-ink-muted">
                This is a computer-generated official receipt issued by {receipt.sellerName} for professional examination preparation software access. No signature is required. Independent educational service; not affiliated with or endorsed by HKSI Institute or SFC.
              </div>
            </div>
          )}
        </section>

        {/* 3. 90-Day Fail-Free Extension Claim (Hidden in Print) */}
        <section className="ledger-sheet rounded-xl p-5 sm:p-6 print:hidden">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <ShieldCheck className="h-4 w-4 text-jade" aria-hidden="true" />
            {t.extensionTitle}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{t.extensionDesc}</p>
          <div className="mt-3 rounded-lg border border-jade-border bg-jade-bg/70 px-3.5 py-2.5 text-xs text-jade">
            {t.extensionPdpoNote}
          </div>

          <form onSubmit={handleExtensionSubmit} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="ext-exam" className="block text-xs font-semibold text-ink-secondary">
                {t.extensionExamLabel}
              </label>
              <select
                id="ext-exam"
                disabled={!entitled}
                value={extExamId}
                onChange={e => setExtExamId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-rule bg-surface px-3 py-2 text-sm text-ink focus:border-pine disabled:bg-subtle"
              >
                <option value="hksi-p1">HKSI Paper 1</option>
              </select>
            </div>
            <div>
              <label htmlFor="ext-date" className="block text-xs font-semibold text-ink-secondary">
                {t.extensionDateLabel}
              </label>
              <input
                id="ext-date"
                type="date"
                required
                disabled={!entitled}
                value={extExamDate}
                onChange={e => setExtExamDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-rule bg-surface px-3 py-2 text-sm text-ink focus:border-pine disabled:bg-subtle"
              />
            </div>
            <div>
              <label htmlFor="ext-email" className="block text-xs font-semibold text-ink-secondary">
                {t.extensionEmailLabel}
              </label>
              <input
                id="ext-email"
                type="email"
                required
                disabled={!entitled}
                value={extEmail}
                onChange={e => setExtEmail(e.target.value)}
                placeholder="your@email.com"
                className="mt-1 w-full rounded-lg border border-rule bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-pine disabled:bg-subtle"
              />
            </div>
            <div>
              <label htmlFor="ext-ref" className="block text-xs font-semibold text-ink-secondary">
                {t.extensionRefLabel}
              </label>
              <input
                id="ext-ref"
                disabled={!entitled}
                value={extScoreRef}
                onChange={e => setExtScoreRef(e.target.value)}
                placeholder={t.extensionRefPlaceholder}
                className="mt-1 w-full rounded-lg border border-rule bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-pine disabled:bg-subtle"
              />
            </div>
            <div className="flex items-center justify-end sm:col-span-2">
              <button
                type="submit"
                disabled={!entitled || extBusy}
                className="rounded-lg bg-jade px-5 py-2 text-xs font-semibold text-on-shell transition-colors hover:bg-pine-hover disabled:opacity-40"
              >
                {extBusy ? t.extensionSubmitting : t.extensionSubmitBtn}
              </button>
            </div>
          </form>

          {extResult && (
            <div
              role={extResult.type === 'err' ? 'alert' : 'status'}
              aria-live="polite"
              className={`mt-3 rounded-lg border p-3 text-xs font-medium ${
                extResult.type === 'ok'
                  ? 'border-jade-border bg-jade-bg text-jade'
                  : 'border-crimson-border bg-crimson-bg text-crimson'
              }`}
            >
              {extResult.text}
            </div>
          )}
        </section>

        {/* 4. Transparent 7-Day Refund Request Portal (Hidden in Print) */}
        <section className="ledger-sheet rounded-xl p-5 sm:p-6 print:hidden">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <RotateCcw className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
            {t.refundTitle}
          </h2>
          <p className="mt-1 text-xs text-ink-muted">{t.refundDesc}</p>

          <div className="mt-3 flex flex-wrap gap-2 font-mono text-xs tabular-nums">
            <span className="rounded-md border border-hairline bg-subtle px-2.5 py-1 font-medium text-ink-secondary">
              {t.refundAnsweredBadge(answeredTotal)}
            </span>
            <span className="rounded-md border border-hairline bg-subtle px-2.5 py-1 font-medium text-ink-secondary">
              {t.refundMocksBadge(mocksStarted)}
            </span>
          </div>

          <form onSubmit={handleRefundSubmit} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="refund-email" className="block text-xs font-semibold text-ink-secondary">
                {t.refundEmailPlaceholder}
              </label>
              <input
                id="refund-email"
                type="email"
                required
                disabled={!entitled}
                value={contactEmail}
                onChange={e => setContactEmail(e.target.value)}
                placeholder="your@email.com"
                className="mt-1 w-full rounded-lg border border-rule bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-pine disabled:bg-subtle"
              />
            </div>
            <div>
              <label htmlFor="refund-reason" className="block text-xs font-semibold text-ink-secondary">
                {t.refundReasonPlaceholder}
              </label>
              <input
                id="refund-reason"
                disabled={!entitled}
                value={refundReason}
                onChange={e => setRefundReason(e.target.value)}
                placeholder={t.refundReasonPlaceholder}
                className="mt-1 w-full rounded-lg border border-rule bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-pine disabled:bg-subtle"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
              <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-jade" aria-hidden="true" />
                {t.refundGuardNote}
              </span>
              <button
                type="submit"
                disabled={!entitled || refundBusy}
                className="rounded-lg border border-rule bg-surface px-4 py-2 text-xs font-semibold text-ink-secondary hover:bg-subtle disabled:opacity-40"
              >
                {refundBusy ? t.refundSubmitting : t.refundSubmitBtn}
              </button>
            </div>
          </form>
          {refundResult && (
            <div
              role="status"
              aria-live="polite"
              className="mt-3 rounded-lg border border-pine-border bg-pine-tint p-3 text-xs font-medium text-pine"
            >
              {refundResult}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
