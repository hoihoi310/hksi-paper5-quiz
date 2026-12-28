'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Award,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import { ExamMeta, Lang, ProductSku } from '@/lib/catalog';
import { getStoredLang, syncDocumentLang, UI_COPY } from '@/lib/i18n';
import { getSupabaseBrowser } from '@/lib/supabase-browser';
import AuthModal from './AuthModal';
import ThemeSwitcher from './ThemeSwitcher';

interface FpsCheckoutInfo {
  skuCode: string;
  planName: string;
  amountHkd: number;
  fpsId: string | null;
  receiverName: string;
  whatsappUrl: string | null;
  referenceNote: string;
  demoCodeHint: string | null;
}

interface ExamCardData {
  meta: ExamMeta;
  totalQuestions: number;
  freeQuestions: number;
  isEntitled: boolean;
}

interface Props {
  exams: ExamCardData[];
  products: ProductSku[];
  initialPlanLabel: string;
  initialHasAllAccess: boolean;
}

export default function CatalogClient({
  exams,
  products,
  initialPlanLabel,
  initialHasAllAccess,
}: Props) {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>('zh-Hant');
  const [track, setTrack] = useState<'all' | 'type14' | 'type6' | 'type9'>('all');
  const [planLabel, setPlanLabel] = useState(initialPlanLabel);
  const [hasAllAccess, setHasAllAccess] = useState(initialHasAllAccess);
  const [unlockedIds, setUnlockedIds] = useState<Set<string>>(
    new Set(exams.filter(e => e.isEntitled).map(e => e.meta.id))
  );

  // Auth modal state
  const [authOpen, setAuthOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  const liveExams = useMemo(() => exams.filter(e => e.totalQuestions > 0), [exams]);
  const upcomingExams = useMemo(() => exams.filter(e => e.totalQuestions === 0), [exams]);
  const liveExamIds = useMemo(() => new Set(liveExams.map(e => e.meta.id)), [liveExams]);

  // Redeem / Checkout modal state
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [redeemCode, setRedeemCode] = useState('');
  const [redeemMsg, setRedeemMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [fpsInfo, setFpsInfo] = useState<FpsCheckoutInfo | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);
  const [selectedTargetExam, setSelectedTargetExam] = useState<string>(
    liveExams[0]?.meta.id || 'hksi-p1'
  );
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const copy = UI_COPY[lang];
  const t = copy.catalog;

  useEffect(() => {
    const stored = getStoredLang('zh-Hant');
    if (stored !== 'zh-Hant') setLang(stored);
  }, []);

  useEffect(() => {
    syncDocumentLang(lang);
  }, [lang]);

  useEffect(() => {
    if (!redeemOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !busy) setRedeemOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [redeemOpen, busy]);

  useEffect(() => {
    const sb = getSupabaseBrowser();
    if (sb) {
      sb.auth.getSession().then(({ data }) => {
        if (data.session?.user?.email) setUserEmail(data.session.user.email);
        if (data.session?.user?.id) setUserId(data.session.user.id);
      });
    }

    const syncEntitlements = async () => {
      try {
        const res = await fetch('/api/entitlements', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        setPlanLabel(data.planLabel || UI_COPY[getStoredLang('zh-Hant')].common.freePlan);
        setHasAllAccess(Boolean(data.hasAllAccess));
        setUnlockedIds(new Set<string>(data.unlockedExams || []));
        router.refresh();
      } catch {
        // Ignore network errors
      }
    };

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === 'quz_entitlement_sync') void syncEntitlements();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [router]);

  async function handleSignOut() {
    const sb = getSupabaseBrowser();
    if (sb) await sb.auth.signOut();
    setUserEmail(null);
    setUserId(null);
  }

  const visibleLiveExams =
    track === 'all' ? liveExams : liveExams.filter(e => e.meta.licenseTracks.includes(track));
  const visibleUpcomingExams =
    track === 'all' ? upcomingExams : upcomingExams.filter(e => e.meta.licenseTracks.includes(track));

  const displayPlanLabel =
    !hasAllAccess && unlockedIds.size === 0 && (planLabel === '免費體驗版' || planLabel === 'Free Trial')
      ? copy.common.freePlan
      : planLabel;

  function isSkuFulfillable(sku: ProductSku): boolean {
    if (sku.scopeType === 'exam') return liveExams.length > 0;
    return sku.scopeExams.length > 0 && sku.scopeExams.every(id => liveExamIds.has(id));
  }

  function copyText(label: string, value: string) {
    navigator.clipboard?.writeText(value).then(() => {
      setCopiedField(label);
      setTimeout(() => setCopiedField(prev => (prev === label ? null : prev)), 2000);
    });
  }

  async function handleRedeem(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setRedeemMsg(null);
    try {
      const res = await fetch('/api/billing/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: redeemCode, userId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRedeemMsg({ type: 'err', text: data.error || t.redeemFailed });
      } else {
        setPlanLabel(data.planLabel);
        const nextUnlocked = new Set<string>(data.unlockedExams || []);
        setUnlockedIds(nextUnlocked);
        if (nextUnlocked.size >= exams.length) setHasAllAccess(true);
        setRedeemMsg({ type: 'ok', text: t.redeemSuccess(data.planLabel) });
        setRedeemCode('');
        try {
          localStorage.setItem('quz_entitlement_sync', String(Date.now()));
        } catch {
          // Ignore storage errors
        }
        router.refresh();
      }
    } catch {
      setRedeemMsg({ type: 'err', text: copy.common.networkError });
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckout(skuCode: string, provider: 'lemonsqueezy' | 'fps', examOverride?: string) {
    setBusy(true);
    setCheckoutNotice(null);
    setRedeemMsg(null);
    const targetExamId = examOverride || selectedTargetExam;
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skuCode, targetExamId, provider, email: userEmail }),
      });
      const data = await res.json();
      if (data.mode === 'redirect' && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      if (data.mode === 'fps_manual') {
        setFpsInfo({
          skuCode: data.skuCode,
          planName: data.planName || skuCode,
          amountHkd: data.amountHkd,
          fpsId: data.fpsId || null,
          receiverName: data.receiverName || 'Quz Learning',
          whatsappUrl: data.whatsappUrl || null,
          referenceNote: data.referenceNote,
          demoCodeHint: data.demoCodeHint || null,
        });
        setRedeemOpen(true);
      } else {
        setFpsInfo(null);
        setCheckoutNotice(data.message || data.error || t.checkoutFallbackNotice);
        setRedeemOpen(true);
      }
    } catch {
      setFpsInfo(null);
      setCheckoutNotice(copy.common.networkError);
      setRedeemOpen(true);
    } finally {
      setBusy(false);
    }
  }

  const selectedExamMeta = liveExams.find(e => e.meta.id === selectedTargetExam)?.meta || liveExams[0]?.meta;
  const hasPaidEntitlement = hasAllAccess || unlockedIds.size > 0;

  return (
    <div className="min-h-screen bg-ground text-ink">
      {/* Committed Victoria Pine Top Shell */}
      <header className="sticky top-0 z-30 border-b border-shell-muted bg-shell text-on-shell">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-surface font-mono text-sm font-bold text-shell">
              Q
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight text-on-shell sm:text-base">
                Quz HKSI Pro
              </div>
              <div className="hidden truncate text-[11px] text-on-shell-muted sm:block">
                {t.subtitle}
              </div>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav aria-label="Primary" className="hidden items-center gap-1.5 md:flex">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                hasPaidEntitlement
                  ? 'border border-jade-border/40 bg-jade text-on-shell'
                  : 'border border-on-shell/15 bg-shell-muted text-on-shell-muted'
              }`}
            >
              {hasPaidEntitlement ? (
                <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {displayPlanLabel}
            </span>

            <Link
              href="/guides"
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-on-shell/90 transition-colors hover:bg-shell-muted hover:text-on-shell"
            >
              <BookMarked className="h-3.5 w-3.5 text-on-shell-muted" aria-hidden="true" />
              {t.navGuides}
            </Link>

            <Link
              href="/account"
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-on-shell/90 transition-colors hover:bg-shell-muted hover:text-on-shell"
            >
              <FileText className="h-3.5 w-3.5 text-on-shell-muted" aria-hidden="true" />
              {t.navAccount}
            </Link>

            <button
              type="button"
              onClick={() => setRedeemOpen(v => !v)}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-on-shell/90 transition-colors hover:bg-shell-muted hover:text-on-shell"
            >
              <KeyRound className="h-3.5 w-3.5 text-on-shell-muted" aria-hidden="true" />
              {t.navRedeem}
            </button>

            <span className="mx-1 h-4 w-px bg-on-shell/15" aria-hidden="true" />

            {userEmail ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-md border border-on-shell/20 bg-shell-muted px-2.5 py-1.5 text-xs font-semibold text-on-shell transition-colors hover:bg-shell-deep"
                title={userEmail}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {userEmail.split('@')[0]}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-surface px-3 py-1.5 text-xs font-semibold text-shell transition-colors hover:bg-subtle"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                {t.signInSync}
              </button>
            )}

            <ThemeSwitcher lang={lang} />

            <select
              value={lang}
              onChange={e => setLang(e.target.value as Lang)}
              aria-label={copy.common.langLabel}
              className="rounded-md border border-on-shell/20 bg-shell-deep px-2.5 py-1.5 text-xs font-medium text-on-shell"
            >
              <option value="zh-Hant">繁體中文</option>
              <option value="zh-Hans">简体中文</option>
              <option value="en">English</option>
            </select>
          </nav>

          {/* Mobile Compact Controls */}
          <div className="flex shrink-0 items-center gap-1.5 md:hidden">
            <ThemeSwitcher lang={lang} compact />

            <select
              value={lang}
              onChange={e => setLang(e.target.value as Lang)}
              aria-label={copy.common.langLabel}
              className="rounded-md border border-on-shell/20 bg-shell-deep px-2 py-1.5 text-xs font-medium text-on-shell"
            >
              <option value="zh-Hant">繁中</option>
              <option value="zh-Hans">简中</option>
              <option value="en">EN</option>
            </select>

            <button
              type="button"
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? t.menuCloseAria : t.menuOpenAria}
              onClick={() => setMobileMenuOpen(v => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-on-shell/20 bg-shell-muted text-on-shell transition-colors hover:bg-shell-deep"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Collapsible Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-shell-muted bg-shell-deep px-4 py-3 md:hidden"
          >
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between pb-1">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                    hasPaidEntitlement
                      ? 'bg-jade text-on-shell'
                      : 'border border-on-shell/15 bg-shell-muted text-on-shell-muted'
                  }`}
                >
                  {hasPaidEntitlement ? (
                    <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {displayPlanLabel}
                </span>
              </div>

              <Link
                href="/guides"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-lg border border-on-shell/10 bg-shell-muted/60 px-3.5 py-2.5 text-sm font-medium text-on-shell hover:bg-shell-muted"
              >
                <BookMarked className="h-4 w-4 text-on-shell-muted" aria-hidden="true" />
                {t.navGuides}
              </Link>

              <Link
                href="/account"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-lg border border-on-shell/10 bg-shell-muted/60 px-3.5 py-2.5 text-sm font-medium text-on-shell hover:bg-shell-muted"
              >
                <FileText className="h-4 w-4 text-on-shell-muted" aria-hidden="true" />
                {t.navAccount}
              </Link>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setRedeemOpen(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg border border-on-shell/10 bg-shell-muted/60 px-3.5 py-2.5 text-left text-sm font-medium text-on-shell hover:bg-shell-muted"
              >
                <KeyRound className="h-4 w-4 text-on-shell-muted" aria-hidden="true" />
                {t.navRedeem}
              </button>

              {userEmail ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void handleSignOut();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg border border-on-shell/20 bg-shell px-3.5 py-2.5 text-left text-sm font-medium text-on-shell hover:bg-shell-muted"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  {userEmail}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAuthOpen(true);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-surface px-3.5 py-2.5 text-sm font-semibold text-shell hover:bg-subtle"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  {t.signInSync}
                </button>
              )}
            </div>
          </nav>
        )}
      </header>

      {/* Centered FPS Payment & Redemption Modal */}
      {redeemOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-shell-deep/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="fps-modal-title"
          onClick={e => {
            if (e.target === e.currentTarget && !busy) setRedeemOpen(false);
          }}
        >
          <div className="ledger-modal w-full max-w-lg rounded-xl p-6">
            <div className="flex items-start justify-between gap-3 border-b border-hairline pb-3.5">
              <div>
                <h2 id="fps-modal-title" className="text-base font-bold text-ink">
                  {fpsInfo ? t.fpsModalTitlePlan(fpsInfo.planName) : t.fpsModalTitleRedeem}
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">{t.fpsModalDesc}</p>
              </div>
              <button
                type="button"
                onClick={() => setRedeemOpen(false)}
                aria-label={copy.common.close}
                className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-subtle hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {checkoutNotice && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-seal-border bg-seal-bg p-3 text-xs leading-relaxed text-seal"
              >
                {checkoutNotice}
              </div>
            )}

            {fpsInfo && (
              <div className="mt-4 space-y-3 rounded-lg border border-pine-border bg-pine-tint/55 p-4 text-xs">
                {(fpsInfo.skuCode === 'single-30d' || fpsInfo.skuCode === 'single-90d') && liveExams.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="fps-exam-select" className="font-semibold text-ink-secondary">
                      {t.fpsTargetExam}
                    </label>
                    <select
                      id="fps-exam-select"
                      value={selectedTargetExam}
                      onChange={e => {
                        const nextExam = e.target.value;
                        setSelectedTargetExam(nextExam);
                        void handleCheckout(fpsInfo.skuCode, 'fps', nextExam);
                      }}
                      className="rounded-md border border-pine-border bg-surface px-2.5 py-1 text-xs font-semibold text-ink"
                    >
                      {liveExams.map(ex => (
                        <option key={ex.meta.id} value={ex.meta.id}>
                          {t.selectExamOption(ex.meta.code, ex.totalQuestions)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex items-center justify-between border-b border-pine-border/60 pb-2">
                  <span className="text-ink-secondary">{t.fpsAmountLabel}</span>
                  <span className="font-mono text-base font-bold tabular-nums text-pine">
                    HK${fpsInfo.amountHkd}
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-ink-secondary">{t.fpsIdLabel(fpsInfo.receiverName)}</span>
                    {fpsInfo.fpsId ? (
                      <button
                        type="button"
                        onClick={() => copyText('fpsId', fpsInfo.fpsId!)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-hairline bg-surface px-2.5 py-1 font-mono font-semibold text-ink hover:bg-subtle"
                      >
                        {fpsInfo.fpsId}
                        <Copy className="h-3 w-3 text-pine" aria-hidden="true" />
                        {copiedField === 'fpsId' && (
                          <span className="text-[10px] text-jade">{t.copied}</span>
                        )}
                      </button>
                    ) : (
                      <span className="font-semibold text-seal">{t.fpsIdFallback}</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-ink-secondary">{t.fpsRefLabel}</span>
                    <button
                      type="button"
                      onClick={() => copyText('ref', fpsInfo.referenceNote)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-pine-border bg-surface px-2.5 py-1 font-mono font-semibold text-pine hover:bg-pine-tint/50"
                    >
                      {fpsInfo.referenceNote}
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      {copiedField === 'ref' && (
                        <span className="text-[10px] text-jade">{t.copied}</span>
                      )}
                    </button>
                  </div>
                </div>

                {fpsInfo.whatsappUrl && (
                  <a
                    href={`${fpsInfo.whatsappUrl}?text=${encodeURIComponent(
                      t.fpsWhatsappMsg(fpsInfo.amountHkd, fpsInfo.referenceNote)
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-jade px-3 py-2 text-xs font-semibold text-on-shell hover:bg-pine-hover"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.fpsWhatsappCta}
                  </a>
                )}

                {fpsInfo.demoCodeHint && (
                  <div className="rounded-md bg-surface/90 p-2 text-[11px] text-ink-muted">
                    {fpsInfo.demoCodeHint}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleRedeem} className="mt-4 space-y-2">
              <label htmlFor="redeem-code-input" className="block text-xs font-semibold text-ink-secondary">
                {t.redeemInputLabel}
              </label>
              <div className="flex gap-2">
                <input
                  id="redeem-code-input"
                  value={redeemCode}
                  onChange={e => setRedeemCode(e.target.value)}
                  placeholder={t.redeemInputPlaceholder}
                  className="flex-1 rounded-lg border border-rule bg-surface px-3.5 py-2.5 font-mono text-sm uppercase tracking-wider text-ink placeholder:text-ink-muted focus:border-pine"
                />
                <button
                  type="submit"
                  disabled={busy || !redeemCode.trim()}
                  className="rounded-lg bg-pine px-5 py-2.5 text-sm font-semibold text-on-shell transition-colors hover:bg-pine-hover disabled:opacity-50"
                >
                  {busy ? t.redeemBusy : t.redeemSubmit}
                </button>
              </div>
            </form>

            {redeemMsg && (
              <div
                role={redeemMsg.type === 'err' ? 'alert' : 'status'}
                aria-live="polite"
                className={`mt-3 rounded-lg border p-3 text-xs font-medium ${
                  redeemMsg.type === 'ok'
                    ? 'border-jade-border bg-jade-bg text-jade'
                    : 'border-crimson-border bg-crimson-bg text-crimson'
                }`}
              >
                <div>{redeemMsg.text}</div>
                {redeemMsg.type === 'ok' && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <Link
                      href={`/exams/${selectedTargetExam}?lang=${lang}`}
                      className="rounded-md bg-pine px-3 py-1.5 text-xs font-semibold text-on-shell hover:bg-pine-hover"
                    >
                      {t.redeemStartPractice}
                    </Link>
                    <Link
                      href="/account"
                      className="rounded-md border border-jade-border bg-surface px-3 py-1.5 text-xs font-semibold text-jade hover:bg-jade-bg"
                    >
                      {t.redeemDownloadReceipt}
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <main>
        {/* Compact Operational Masthead — Direct Path to Live Exams Above the Fold */}
        <section className="border-b border-hairline bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="max-w-3xl">
                <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  {t.heroTitlePrefix}
                  <span className="text-pine">{t.heroTitleHighlight}</span>
                </h1>
                <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-ink-secondary">
                  {t.heroDesc}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <Link
                  href={`/exams/hksi-p1?lang=${lang}`}
                  className="inline-flex items-center gap-2 rounded-lg bg-pine px-4 py-2.5 text-sm font-semibold text-on-shell transition-colors hover:bg-pine-hover"
                >
                  {t.heroPrimaryCta}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href="#pricing"
                  className="inline-flex items-center gap-2 rounded-lg border border-rule bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-subtle"
                >
                  <CreditCard className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  {t.heroSecondaryCta}
                </a>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-2 border-t border-hairline pt-3.5 text-xs text-ink-muted">
              <ShieldCheck className="h-4 w-4 shrink-0 text-pine" aria-hidden="true" />
              <span>{t.heroBadge}</span>
            </div>
          </div>
        </section>

        {/* Live Exam Launch Ledger */}
        <section className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-ink">{t.liveSectionTitle}</h2>
              <p className="mt-1 text-sm text-ink-secondary">{t.liveSectionDesc}</p>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="SFC license tracks">
              {(
                [
                  { id: 'all', label: t.trackAll },
                  { id: 'type14', label: t.track14 },
                  { id: 'type6', label: t.track6 },
                  { id: 'type9', label: t.track9 },
                ] as const
              ).map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={track === tab.id}
                  onClick={() => setTrack(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    track === tab.id
                      ? 'bg-shell text-on-shell'
                      : 'border border-hairline bg-surface text-ink-secondary hover:border-rule hover:bg-subtle'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-2">
            {visibleLiveExams.map(({ meta, totalQuestions, freeQuestions }) => {
              const unlocked = hasAllAccess || unlockedIds.has(meta.id);
              return (
                <article
                  key={meta.id}
                  className="ledger-sheet-interactive flex flex-col justify-between overflow-hidden rounded-xl"
                >
                  <div className="p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-shell px-2.5 py-1 font-mono text-xs font-bold tracking-wide text-on-shell">
                          HKSI {meta.code}
                        </span>
                        {meta.badge && (
                          <span className="rounded-md border border-jade-border bg-jade-bg px-2 py-0.5 text-[11px] font-semibold text-jade">
                            {meta.badge}
                          </span>
                        )}
                      </div>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                          meta.examType === 'regulatory'
                            ? 'border-seal-border bg-seal-bg text-seal'
                            : 'border-pine-border bg-pine-tint text-pine'
                        }`}
                      >
                        {meta.examType === 'regulatory' ? t.examTypeRegulatory : t.examTypePractical}
                      </span>
                    </div>

                    <h3 className="mt-3.5 text-lg font-bold leading-snug text-ink">
                      {meta.title[lang]}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary sm:text-sm">
                      {meta.description[lang]}
                    </p>
                  </div>

                  {/* Signature Move: Statutory Margin Rail */}
                  <div className="ledger-rail px-5 py-4 sm:px-6">
                    <div className="grid gap-2.5 text-xs sm:grid-cols-3">
                      <div className="flex items-center justify-between sm:block">
                        <span className="inline-flex items-center gap-1.5 text-ink-muted">
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          {t.statOfficialFormat}
                        </span>
                        <div className="font-mono font-semibold tabular-nums text-ink sm:mt-1">
                          {t.statOfficialFormatVal(meta.examQuestionCount, meta.passScorePct)}
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:block">
                        <span className="inline-flex items-center gap-1.5 text-ink-muted">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {t.statDuration}
                        </span>
                        <div className="font-mono font-semibold tabular-nums text-ink sm:mt-1">
                          {t.statDurationVal(meta.examDurationMinutes)}
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:block">
                        <span className="inline-flex items-center gap-1.5 text-ink-muted">
                          <Award className="h-3.5 w-3.5" aria-hidden="true" />
                          {t.statBankStatus}
                        </span>
                        <div className="font-mono font-semibold tabular-nums text-jade sm:mt-1">
                          {unlocked
                            ? t.statBankUnlocked(totalQuestions)
                            : t.statBankFree(totalQuestions, freeQuestions)}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4">
                      <Link
                        href={`/exams/${meta.id}?lang=${lang}`}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-pine py-2.5 text-xs font-semibold text-on-shell transition-colors hover:bg-pine-hover sm:text-sm"
                      >
                        {unlocked ? t.ctaEnterFull : t.ctaStartTrial}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {visibleLiveExams.length === 1 && track !== 'all' && (
            <p className="mt-3 text-xs text-ink-muted">{t.liveEmptyForTrack}</p>
          )}

          {/* Compact Upcoming Roadmap Ledger */}
          {visibleUpcomingExams.length > 0 && (
            <div className="mt-8 rounded-xl border border-hairline bg-subtle/60 p-5">
              <div>
                <h3 className="text-sm font-bold text-ink">{t.roadmapTitle}</h3>
                <p className="mt-0.5 text-xs text-ink-secondary">{t.roadmapDesc}</p>
              </div>
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {visibleUpcomingExams.map(({ meta }) => (
                  <div
                    key={meta.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-hairline bg-surface px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-ink">HKSI {meta.code}</span>
                        <span className="truncate text-xs font-medium text-ink-secondary">
                          {meta.title[lang]}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] tabular-nums text-ink-muted">
                        {t.roadmapMeta(meta.examQuestionCount, meta.examDurationMinutes)}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md border border-hairline bg-subtle px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                      {t.roadmapBadge}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="border-t border-hairline bg-surface py-12 sm:py-14">
          <div className="mx-auto max-w-6xl px-4">
            <div className="max-w-3xl">
              <h2 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">{t.pricingTitle}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">{t.pricingDesc}</p>
            </div>

            <div className="mt-7 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
              {products.map(sku => {
                const fulfillable = isSkuFulfillable(sku);
                const isSingleExam = sku.scopeType === 'exam';
                return (
                  <div
                    key={sku.skuCode}
                    className={`flex flex-col justify-between rounded-xl p-5 ${
                      !fulfillable
                        ? 'border border-dashed border-rule bg-ground/70'
                        : sku.recommended
                          ? 'border-2 border-pine bg-pine-tint/35'
                          : 'border border-hairline bg-surface'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {fulfillable && sku.recommended && (
                          <span className="inline-block rounded-md bg-pine px-2.5 py-0.5 text-[11px] font-semibold text-on-shell">
                            {t.recommendedBadge}
                          </span>
                        )}
                        {!fulfillable && (
                          <span className="inline-block rounded-md border border-hairline bg-subtle px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted">
                            {t.comingSoonBundleBadge}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2.5 text-base font-bold text-ink">{sku.name[lang]}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{sku.subtitle[lang]}</p>

                      <div className="mt-4 flex items-baseline gap-2 border-b border-hairline pb-4">
                        <span className="font-mono text-2xl font-bold tabular-nums text-ink sm:text-3xl">
                          HK${sku.priceHkd}
                        </span>
                        {sku.originalPriceHkd && (
                          <span className="font-mono text-xs tabular-nums text-ink-muted line-through">
                            HK${sku.originalPriceHkd}
                          </span>
                        )}
                      </div>

                      <ul className="mt-4 space-y-2 text-xs text-ink-secondary">
                        {sku.features[lang].map((feat, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-jade" aria-hidden="true" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-6 space-y-2">
                      {hasAllAccess ? (
                        <div className="space-y-2">
                          <div className="rounded-lg border border-jade-border bg-jade-bg py-2 text-center text-xs font-semibold text-jade">
                            {t.allAccessActive}
                          </div>
                          <Link
                            href="/account"
                            className="block w-full rounded-lg border border-rule bg-surface py-2 text-center text-xs font-semibold text-ink hover:bg-subtle"
                          >
                            {t.viewAccountReceipts}
                          </Link>
                        </div>
                      ) : !fulfillable ? (
                        <div className="space-y-2">
                          <p className="rounded-lg border border-hairline bg-surface p-2.5 text-[11px] leading-relaxed text-ink-secondary">
                            {t.bundleGatedNote}
                          </p>
                          <button
                            type="button"
                            disabled
                            className="w-full cursor-not-allowed rounded-lg bg-subtle py-2.5 text-xs font-semibold text-ink-muted"
                          >
                            {t.bundleGatedCta}
                          </button>
                        </div>
                      ) : (
                        <>
                          {isSingleExam && liveExams.length > 0 && (
                            <div>
                              <label
                                htmlFor={`sku-exam-${sku.skuCode}`}
                                className="mb-1 block text-[11px] font-semibold text-ink-secondary"
                              >
                                {t.selectExamLabel}
                              </label>
                              <select
                                id={`sku-exam-${sku.skuCode}`}
                                value={selectedTargetExam}
                                onChange={e => setSelectedTargetExam(e.target.value)}
                                className="w-full rounded-lg border border-rule bg-surface px-2.5 py-2 text-xs font-semibold text-ink"
                              >
                                {liveExams.map(ex => (
                                  <option key={ex.meta.id} value={ex.meta.id}>
                                    {t.selectExamOption(ex.meta.code, ex.totalQuestions)}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCheckout(sku.skuCode, 'lemonsqueezy', selectedTargetExam)}
                            disabled={busy}
                            className={`w-full rounded-lg py-2.5 text-xs font-semibold transition-colors ${
                              sku.recommended
                                ? 'bg-pine text-on-shell hover:bg-pine-hover'
                                : 'bg-shell text-on-shell hover:bg-pine-hover'
                            }`}
                          >
                            {t.payCardCta}
                            {isSingleExam && selectedExamMeta ? ` · ${selectedExamMeta.code}` : ''}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCheckout(sku.skuCode, 'fps', selectedTargetExam)}
                            disabled={busy}
                            className="w-full rounded-lg border border-rule bg-surface py-2 text-xs font-semibold text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
                          >
                            {t.payFpsCta}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <footer className="mt-10 space-y-2 border-t border-hairline pt-6 text-xs text-ink-secondary">
              <p>
                {t.legalPrefix}
                <Link href="/legal/terms" className="font-semibold text-pine underline-offset-4 hover:underline">
                  {t.legalTerms}
                </Link>
                {t.legalAnd}
                <Link href="/legal/privacy" className="font-semibold text-pine underline-offset-4 hover:underline">
                  {t.legalPrivacy}
                </Link>
                {t.legalSuffix}
              </p>
              <p className="text-ink-muted">{t.disclaimer}</p>
            </footer>
          </div>
        </section>
      </main>

      <AuthModal
        open={authOpen}
        lang={lang}
        onClose={() => setAuthOpen(false)}
        onSignedIn={email => setUserEmail(email)}
      />
    </div>
  );
}
