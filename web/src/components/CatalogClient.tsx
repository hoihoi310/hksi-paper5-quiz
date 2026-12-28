'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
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
  ShieldCheck,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import { ExamMeta, Lang, ProductSku } from '@/lib/catalog';
import { getSupabaseBrowser } from '@/lib/supabase-browser';
import AuthModal from './AuthModal';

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
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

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
        setPlanLabel(data.planLabel || '免費體驗版');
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

  // Redeem / Checkout modal state
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [redeemCode, setRedeemCode] = useState('');
  const [redeemMsg, setRedeemMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [fpsInfo, setFpsInfo] = useState<FpsCheckoutInfo | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);
  const [selectedTargetExam, setSelectedTargetExam] = useState<string>('hksi-p1');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const visibleExams =
    track === 'all' ? exams : exams.filter(e => e.meta.licenseTracks.includes(track));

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
        setRedeemMsg({ type: 'err', text: data.error || '兌換失敗' });
      } else {
        setPlanLabel(data.planLabel);
        const nextUnlocked = new Set<string>(data.unlockedExams || []);
        setUnlockedIds(nextUnlocked);
        if (nextUnlocked.size >= exams.length) setHasAllAccess(true);
        setRedeemMsg({ type: 'ok', text: `已成功解鎖：${data.planLabel}！所有頁面權益已同步更新。` });
        setRedeemCode('');
        try {
          localStorage.setItem('quz_entitlement_sync', String(Date.now()));
        } catch {
          // Ignore storage errors
        }
        router.refresh();
      }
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
        setCheckoutNotice(data.message || data.error || '請改用 FPS 轉數快通道開通。');
        setRedeemOpen(true);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white font-bold">
              Q
            </div>
            <div>
              <div className="text-base font-bold text-slate-900">Quz HKSI Pro</div>
              <div className="text-xs text-slate-500">SFC 持牌考科 1:1 仿真刷題平台</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                hasAllAccess || unlockedIds.size > 0
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {hasAllAccess || unlockedIds.size > 0 ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              {planLabel}
            </span>

            <Link
              href="/guides"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <BookMarked className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
              免費考點百科
            </Link>

            <Link
              href="/account"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FileText className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              報銷收據 / 考期
            </Link>

            <button
              onClick={() => setRedeemOpen(v => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <KeyRound className="h-3.5 w-3.5 text-blue-600" />
              FPS / 兌換碼解鎖
            </button>

            {userEmail ? (
              <button
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                title={userEmail}
              >
                <LogOut className="h-3.5 w-3.5" />
                {userEmail.split('@')[0]}
              </button>
            ) : (
              <button
                onClick={() => setAuthOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-600"
              >
                <LogIn className="h-3.5 w-3.5" />
                登入同步
              </button>
            )}

            <select
              value={lang}
              onChange={e => setLang(e.target.value as Lang)}
              aria-label="顯示語言"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="zh-Hant">繁體中文</option>
              <option value="zh-Hans">简体中文</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>
      </header>

      {/* Centered FPS Payment & Redemption Modal */}
      {redeemOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
          onClick={e => {
            if (e.target === e.currentTarget) setRedeemOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {fpsInfo ? `FPS 轉數快開通 · ${fpsInfo.planName}` : '輸入 FPS / B2B 兌換碼解鎖'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  0% 手續費香港 FPS 轉數快通道，完成核銷即時全站同步開通權益並支援開立公司報銷收據。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRedeemOpen(false)}
                aria-label="關閉視窗"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {checkoutNotice && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                {checkoutNotice}
              </div>
            )}

            {fpsInfo && (
              <div className="mt-4 space-y-3 rounded-xl border border-blue-200 bg-blue-50/60 p-4 text-xs">
                {(fpsInfo.skuCode === 'single-30d' || fpsInfo.skuCode === 'single-90d') && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-700">選擇開通考科</span>
                    <select
                      value={selectedTargetExam}
                      onChange={e => {
                        const nextExam = e.target.value;
                        setSelectedTargetExam(nextExam);
                        void handleCheckout(fpsInfo.skuCode, 'fps', nextExam);
                      }}
                      className="rounded-lg border border-blue-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
                    >
                      <option value="hksi-p1">HKSI Paper 1（410 題 v3.6）</option>
                      <option value="hksi-p5">HKSI Paper 5（1,000 題）</option>
                    </select>
                  </div>
                )}

                <div className="flex items-center justify-between border-b border-blue-100 pb-2">
                  <span className="text-slate-600">應付金額（一次性，無續費）</span>
                  <span className="text-base font-extrabold text-blue-700">HK${fpsInfo.amountHkd}</span>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-600">FPS 轉數快識別碼（{fpsInfo.receiverName}）</span>
                    {fpsInfo.fpsId ? (
                      <button
                        type="button"
                        onClick={() => copyText('fpsId', fpsInfo.fpsId!)}
                        className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-mono font-bold text-slate-900 ring-1 ring-slate-200 hover:bg-slate-50"
                      >
                        {fpsInfo.fpsId}
                        <Copy className="h-3 w-3 text-blue-600" />
                        {copiedField === 'fpsId' && <span className="text-[10px] text-emerald-600">已複製</span>}
                      </button>
                    ) : (
                      <span className="font-semibold text-amber-700">請聯絡客服取得最新 FPS 收款碼</span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-600">轉帳備註（Reference）</span>
                    <button
                      type="button"
                      onClick={() => copyText('ref', fpsInfo.referenceNote)}
                      className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-mono font-bold text-blue-700 ring-1 ring-blue-200 hover:bg-blue-50"
                    >
                      {fpsInfo.referenceNote}
                      <Copy className="h-3 w-3" />
                      {copiedField === 'ref' && <span className="text-[10px] text-emerald-600">已複製</span>}
                    </button>
                  </div>
                </div>

                {fpsInfo.whatsappUrl && (
                  <a
                    href={`${fpsInfo.whatsappUrl}?text=${encodeURIComponent(`你好，我已完成 FPS 轉帳 HK$${fpsInfo.amountHkd}（備註：${fpsInfo.referenceNote}），請發送兌換碼。`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    透過 WhatsApp 傳送轉帳截圖領取兌換碼
                  </a>
                )}

                {fpsInfo.demoCodeHint && (
                  <div className="rounded-lg bg-white/80 p-2 text-[11px] text-slate-600">
                    {fpsInfo.demoCodeHint}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleRedeem} className="mt-4 space-y-2.5">
              <label className="block text-xs font-semibold text-slate-700">
                已有兌換碼？輸入並立即開通：
              </label>
              <div className="flex gap-2">
                <input
                  value={redeemCode}
                  onChange={e => setRedeemCode(e.target.value)}
                  placeholder="例如：QUZ-XXXX-XXXX"
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono uppercase tracking-wider focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy || !redeemCode.trim()}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {busy ? '核銷中...' : '立即解鎖'}
                </button>
              </div>
            </form>

            {redeemMsg && (
              <div
                className={`mt-3 rounded-xl p-3 text-xs font-medium ${
                  redeemMsg.type === 'ok'
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border border-red-200 bg-red-50 text-red-700'
                }`}
              >
                <div>{redeemMsg.text}</div>
                {redeemMsg.type === 'ok' && (
                  <div className="mt-2 flex gap-2">
                    <Link
                      href={`/exams/${selectedTargetExam}?lang=${lang}`}
                      className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                    >
                      立即開始刷題 →
                    </Link>
                    <Link
                      href="/account"
                      className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 ring-1 ring-emerald-300 hover:bg-emerald-100"
                    >
                      下載公司報銷收據
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 text-white">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-500/20 px-3.5 py-1 text-xs font-semibold text-blue-200 ring-1 ring-blue-400/30">
            <ShieldCheck className="h-3.5 w-3.5" />
            伺服器端防盜題判卷引擎 · 覆蓋 HKSI LE 8 大核心牌照試卷
          </div>
          <h1 className="mt-4 max-w-3xl text-3xl font-extrabold tracking-tight sm:text-4xl">
            一次補考 HKSI 要 HK$1,800–2,000，
            <span className="text-blue-400">用 HK$188 買一次過關的把握</span>
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
            完整對齊 SFC Type 1/4（證券）、Type 6（機構融資）及 Type 9（資產管理）掛牌路徑。支援 1:1 仿真機考倒數計時、動態選項洗牌、章節弱點診斷與繁/簡/英切換，Paper 1 提供 30 題、Paper 5 提供 60 題免費體驗。
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/exams/hksi-p1?lang=${lang}`}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-900/30 hover:bg-blue-500"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              立即免費試刷 Paper 1（必考法規核心）
            </Link>
            <a
              href="#pricing"
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-5 py-3 text-sm font-semibold text-white ring-1 ring-white/20 hover:bg-white/15"
            >
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              查看單科通行證 / 公司報銷收據
            </a>
          </div>
        </div>
      </section>

      {/* Multi-Exam Catalog */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">首波 HKSI LE 8 大核心考科</h2>
            <p className="mt-1 text-sm text-slate-600">按你的 SFC 牌照目標篩選必考組合，點選即可進入免費體驗或 1:1 仿真機考。</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'all', label: '全部 8 科' },
              { id: 'type14', label: 'Type 1/4 證券 (1+2+7+8)' },
              { id: 'type6', label: 'Type 6 機構融資 (1+5+7+11)' },
              { id: 'type9', label: 'Type 9 資產管理 (1+6+7+12)' },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setTrack(tab.id as typeof track)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  track === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {visibleExams.map(({ meta, totalQuestions, freeQuestions }) => {
            const unlocked = hasAllAccess || unlockedIds.has(meta.id);
            const hasQuestions = totalQuestions > 0;
            return (
              <div
                key={meta.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
                      HKSI {meta.code}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        meta.examType === 'regulatory'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-indigo-50 text-indigo-700'
                      }`}
                    >
                      {meta.examType === 'regulatory' ? '法規卷' : '實務卷'}
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-bold text-slate-900">{meta.title[lang]}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{meta.description[lang]}</p>

                  <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="h-3.5 w-3.5 text-slate-400" />
                        正式題數 / 及格線
                      </span>
                      <span className="font-semibold text-slate-800">
                        {meta.examQuestionCount} 題 · {meta.passScorePct}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        官方考試時限
                      </span>
                      <span className="font-semibold text-slate-800">{meta.examDurationMinutes} 分鐘</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1">
                        <Award className="h-3.5 w-3.5 text-slate-400" />
                        目前題庫狀態
                      </span>
                      <span className={`font-semibold ${hasQuestions ? 'text-emerald-700' : 'text-slate-400'}`}>
                        {hasQuestions
                          ? unlocked
                            ? `已解鎖 ${totalQuestions} 題`
                            : `${totalQuestions} 題（免費 ${freeQuestions} 題）`
                          : '題庫建置中'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5">
                  {hasQuestions ? (
                    <Link
                      href={`/exams/${meta.id}?lang=${lang}`}
                      className="block w-full rounded-xl bg-slate-900 py-2.5 text-center text-xs font-semibold text-white hover:bg-blue-600"
                    >
                      {unlocked ? '進入完整題庫 / 仿真機考' : '免費試刷 / 進入模考'}
                    </Link>
                  ) : (
                    <button
                      disabled
                      className="block w-full cursor-not-allowed rounded-xl bg-slate-100 py-2.5 text-center text-xs font-semibold text-slate-400"
                    >
                      即將開放（放入 database/{meta.id} 自動啟用）
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-6xl px-4">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-slate-900">透明一次性 Pass 定價（無自動續費陷阱）</h2>
            <p className="mt-2 text-sm text-slate-600">
              支援信用卡 / Apple Pay（Lemon Squeezy 個人合規代收）與 0% 手續費香港 FPS 轉數快 / PayMe 兌換碼解鎖。
            </p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {products.map(sku => (
              <div
                key={sku.skuCode}
                className={`flex flex-col justify-between rounded-2xl p-6 ${
                  sku.recommended
                    ? 'border-2 border-blue-600 bg-blue-50/30 shadow-lg shadow-blue-900/5'
                    : 'border border-slate-200 bg-white'
                }`}
              >
                <div>
                  {sku.recommended && (
                    <span className="inline-block rounded-full bg-blue-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      最多考生選擇
                    </span>
                  )}
                  <h3 className="mt-2 text-base font-bold text-slate-900">{sku.name[lang]}</h3>
                  <p className="mt-1 text-xs text-slate-500">{sku.subtitle[lang]}</p>

                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-slate-900">HK${sku.priceHkd}</span>
                    {sku.originalPriceHkd && (
                      <span className="text-xs text-slate-400 line-through">HK${sku.originalPriceHkd}</span>
                    )}
                  </div>

                  <ul className="mt-4 space-y-2 text-xs text-slate-700">
                    {sku.features[lang].map((feat, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 space-y-2">
                  {hasAllAccess ? (
                    <div className="space-y-2">
                      <div className="rounded-xl bg-emerald-50 py-2 text-center text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                        ✓ 已開通全站完整權益
                      </div>
                      <Link
                        href="/account"
                        className="block w-full rounded-xl border border-slate-200 bg-white py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        查看收據與備考進度
                      </Link>
                    </div>
                  ) : (
                    <>
                      <button
                        onClick={() => handleCheckout(sku.skuCode, 'lemonsqueezy')}
                        disabled={busy}
                        className={`w-full rounded-xl py-2.5 text-xs font-semibold transition ${
                          sku.recommended
                            ? 'bg-blue-600 text-white hover:bg-blue-700'
                            : 'bg-slate-900 text-white hover:bg-slate-800'
                        }`}
                      >
                        信用卡 / Apple Pay 立即開通
                      </button>
                      <button
                        onClick={() => handleCheckout(sku.skuCode, 'fps')}
                        disabled={busy}
                        className="w-full rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        FPS 轉數快 / PayMe 兌換
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 space-y-2 border-t border-slate-100 pt-6 text-center text-xs text-slate-500">
            <p>
              付款即表示你已閱讀並同意本平台之{' '}
              <Link href="/legal/terms" className="font-semibold text-blue-600 hover:underline">
                服務條款、7 天退款政策與責任上限免責聲明
              </Link>{' '}
              及{' '}
              <Link href="/legal/privacy" className="font-semibold text-blue-600 hover:underline">
                私隱政策與個人資料收集聲明（PICS）
              </Link>
              。付款後可於「報銷收據 / 考期」頁面自助填寫公司抬頭下載正式 PDF 收據。
            </p>
            <p className="text-slate-400">
              非官方聲明：Quz Learning 為獨立考牌學習平台，所有模擬試題與解析均依據香港公開法例（SFO、CO、AMLO）及公開監管守則原創編寫，與香港證券及投資學會（HKSI）或香港證監會（SFC）無任何官方隸屬或認可關係，亦不構成正式法律或合規意見。
            </p>
          </div>
        </div>
      </section>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSignedIn={email => setUserEmail(email)}
      />
    </div>
  );
}
