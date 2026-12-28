'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  LogOut,
  PackagePlus,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Ticket,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { HKSI_EXAMS, PRODUCT_SKUS, getExamMeta, getProductSku } from '@/lib/catalog';

interface RedemptionCodeRow {
  code: string;
  sku_code: string;
  target_exam_id: string | null;
  batch_label: string;
  max_uses: number;
  used_count: number;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

type StatusFilter = 'all' | 'available' | 'exhausted' | 'inactive';

const SESSION_KEY = 'quz_admin_api_secret';

function getCodeStatus(row: RedemptionCodeRow): 'available' | 'exhausted' | 'expired' | 'inactive' {
  if (!row.is_active) return 'inactive';
  if (row.used_count >= row.max_uses) return 'exhausted';
  if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) return 'expired';
  return 'available';
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '永久有效';
  try {
    return new Date(iso).toLocaleString('zh-HK', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function AdminCodesPage() {
  const [secretInput, setSecretInput] = useState('');
  const [adminSecret, setAdminSecret] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [codes, setCodes] = useState<RedemptionCodeRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  // Create form state
  const [skuCode, setSkuCode] = useState('single-90d');
  const [targetExamId, setTargetExamId] = useState('hksi-p1');
  const [batchLabel, setBatchLabel] = useState(() => `fps-${new Date().toISOString().slice(0, 7)}`);
  const [count, setCount] = useState(1);
  const [maxUses, setMaxUses] = useState(1);
  const [expiresDate, setExpiresDate] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [recentlyCreated, setRecentlyCreated] = useState<RedemptionCodeRow[]>([]);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [togglingCode, setTogglingCode] = useState<string | null>(null);

  // One-click stock replenish state
  const [replenishSku, setReplenishSku] = useState('single-90d');
  const [replenishExam, setReplenishExam] = useState('hksi-p1');
  const [targetStock, setTargetStock] = useState(10);
  const [replenishBusy, setReplenishBusy] = useState(false);
  const [replenishMsg, setReplenishMsg] = useState<{ type: 'ok' | 'info' | 'err'; text: string } | null>(null);

  const selectedSku = useMemo(() => getProductSku(skuCode), [skuCode]);
  const selectedReplenishSku = useMemo(() => getProductSku(replenishSku), [replenishSku]);

  const replenishStockInfo = useMemo(() => {
    const isExam = selectedReplenishSku?.scopeType === 'exam';
    let available = 0;
    for (const row of codes) {
      if (row.sku_code !== replenishSku) continue;
      if (isExam && row.target_exam_id !== replenishExam) continue;
      if (!isExam && row.target_exam_id !== null) continue;
      if (getCodeStatus(row) === 'available') available += 1;
    }
    return {
      available,
      deficit: Math.max(0, targetStock - available),
    };
  }, [codes, replenishSku, replenishExam, selectedReplenishSku, targetStock]);

  const fetchCodes = useCallback(async (secret: string) => {
    setLoading(true);
    setListError(null);
    try {
      const res = await fetch('/api/admin/codes?limit=300', {
        headers: { 'x-admin-secret': secret },
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          sessionStorage.removeItem(SESSION_KEY);
          setAdminSecret(null);
          setAuthError(data.error || '管理員金鑰無效');
        } else {
          setListError(data.error || '載入兌換碼失敗');
        }
        return false;
      }
      setCodes(data.codes || []);
      return true;
    } catch {
      setListError('無法連線至伺服器');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (saved) {
        setAdminSecret(saved);
        fetchCodes(saved);
      }
    } catch {
      // Ignore storage errors
    }
  }, [fetchCodes]);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = secretInput.trim();
    if (!trimmed) {
      setAuthError('請輸入管理員金鑰');
      return;
    }
    setAuthBusy(true);
    setAuthError(null);
    const ok = await fetchCodes(trimmed);
    setAuthBusy(false);
    if (ok) {
      try {
        sessionStorage.setItem(SESSION_KEY, trimmed);
      } catch {
        // Ignore storage errors
      }
      setAdminSecret(trimmed);
      setSecretInput('');
    }
  }

  function handleLock() {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    setAdminSecret(null);
    setCodes([]);
    setRecentlyCreated([]);
    setAuthError(null);
  }

  async function handleCreateCodes(e: React.FormEvent) {
    e.preventDefault();
    if (!adminSecret) return;
    setCreateBusy(true);
    setCreateError(null);

    try {
      const expiresAt = expiresDate ? new Date(`${expiresDate}T23:59:59+08:00`).toISOString() : null;
      const res = await fetch('/api/admin/codes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-secret': adminSecret,
        },
        body: JSON.stringify({
          skuCode,
          targetExamId: selectedSku?.scopeType === 'exam' ? targetExamId : null,
          batchLabel,
          count,
          maxUses,
          expiresAt,
          customCode: count === 1 ? customCode : '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error || '產生兌換碼失敗');
        return;
      }

      const created: RedemptionCodeRow[] = data.codes || [];
      setRecentlyCreated(created);
      setCustomCode('');
      setCodes(prev => [...created, ...prev]);
    } catch {
      setCreateError('網路錯誤，請重試');
    } finally {
      setCreateBusy(false);
    }
  }

  async function handleReplenishStock() {
    if (!adminSecret) return;
    setReplenishBusy(true);
    setReplenishMsg(null);
    setCreateError(null);

    try {
      const res = await fetch('/api/admin/codes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-secret': adminSecret,
        },
        body: JSON.stringify({
          mode: 'replenish',
          skuCode: replenishSku,
          targetExamId: selectedReplenishSku?.scopeType === 'exam' ? replenishExam : null,
          targetStock,
          batchLabel: `fps-stock-${new Date().toISOString().slice(0, 7)}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReplenishMsg({ type: 'err', text: data.error || '補充庫存失敗' });
        return;
      }

      const created: RedemptionCodeRow[] = data.codes || [];
      if (created.length === 0) {
        setReplenishMsg({
          type: 'info',
          text: `庫存已充足（目前可用 ${data.currentAvailable} 組，達目標水位 ${data.targetStock} 組），未新增兌換碼。`,
        });
      } else {
        setRecentlyCreated(created);
        setCodes(prev => [...created, ...prev]);
        setReplenishMsg({
          type: 'ok',
          text: `已自動補足 ${created.length} 組新兌換碼，目前可用庫存達 ${data.currentAvailable} 組！`,
        });
      }
    } catch {
      setReplenishMsg({ type: 'err', text: '網路錯誤，請重試' });
    } finally {
      setReplenishBusy(false);
    }
  }

  async function handleToggleActive(row: RedemptionCodeRow) {
    if (!adminSecret) return;
    setTogglingCode(row.code);
    try {
      const res = await fetch('/api/admin/codes', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-secret': adminSecret,
        },
        body: JSON.stringify({
          code: row.code,
          isActive: !row.is_active,
        }),
      });
      const data = await res.json();
      if (res.ok && data.code) {
        setCodes(prev => prev.map(item => (item.code === row.code ? data.code : item)));
      } else {
        setListError(data.error || '更新狀態失敗');
      }
    } catch {
      setListError('更新狀態時發生連線錯誤');
    } finally {
      setTogglingCode(null);
    }
  }

  async function copyText(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(prev => (prev === key ? null : prev)), 2000);
    } catch {
      // Clipboard not available
    }
  }

  function buildWhatsAppMessage(row: RedemptionCodeRow): string {
    const sku = getProductSku(row.sku_code);
    const exam = row.target_exam_id ? getExamMeta(row.target_exam_id) : null;
    const planText = exam ? `${exam.code}｜${sku?.name['zh-Hant'] || row.sku_code}` : sku?.name['zh-Hant'] || row.sku_code;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://quz.hk';
    return [
      '您好！已收到您的 FPS 轉數快付款，感謝支持 Quz HKSI 題庫。',
      `開通方案：${planText}`,
      `您的專屬兌換碼：${row.code}`,
      `使用方式：請打開 ${origin}，點擊「兌換碼解鎖 / 升級」並輸入上方兌換碼即可即時開通。`,
    ].join('\n');
  }

  const stats = useMemo(() => {
    let available = 0;
    let exhausted = 0;
    let inactive = 0;
    for (const c of codes) {
      const st = getCodeStatus(c);
      if (st === 'available') available++;
      else if (st === 'exhausted') exhausted++;
      else inactive++;
    }
    return { total: codes.length, available, exhausted, inactive };
  }, [codes]);

  const filteredCodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return codes.filter(c => {
      const st = getCodeStatus(c);
      if (statusFilter === 'available' && st !== 'available') return false;
      if (statusFilter === 'exhausted' && st !== 'exhausted') return false;
      if (statusFilter === 'inactive' && st !== 'inactive' && st !== 'expired') return false;
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        c.batch_label.toLowerCase().includes(q) ||
        c.sku_code.toLowerCase().includes(q) ||
        (c.target_exam_id || '').toLowerCase().includes(q)
      );
    });
  }, [codes, searchQuery, statusFilter]);

  if (!adminSecret) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">FPS 兌換碼管理後台</h1>
              <p className="text-xs text-slate-500">請輸入伺服器設定的 ADMIN_API_SECRET 解鎖</p>
            </div>
          </div>

          <form onSubmit={handleUnlock} className="space-y-4">
            <div>
              <label htmlFor="admin-secret" className="block text-sm font-medium text-slate-700 mb-1">
                管理員金鑰
              </label>
              <input
                id="admin-secret"
                type="password"
                autoComplete="current-password"
                value={secretInput}
                onChange={e => setSecretInput(e.target.value)}
                placeholder="輸入 ADMIN_API_SECRET"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            {authError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
            >
              {authBusy ? '驗證中...' : '解鎖管理後台'}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <Link href="/" className="inline-flex items-center gap-1 hover:text-slate-800">
              <ArrowLeft className="h-3.5 w-3.5" />
              返回首頁
            </Link>
            <span>金鑰僅存於本次分頁記憶體</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              返回前台
            </Link>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-indigo-600" />
              <h1 className="text-base font-bold text-slate-900">FPS 兌換碼管理後台</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchCodes(adminSecret)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              重新整理
            </button>
            <button
              type="button"
              onClick={handleLock}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              鎖定
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* KPI Summary */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">總兌換碼</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{stats.total}</div>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
            <div className="text-xs text-emerald-700">可使用</div>
            <div className="mt-1 text-2xl font-bold text-emerald-800">{stats.available}</div>
          </div>
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
            <div className="text-xs text-indigo-700">已核銷</div>
            <div className="mt-1 text-2xl font-bold text-indigo-800">{stats.exhausted}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">已停用／過期</div>
            <div className="mt-1 text-2xl font-bold text-slate-600">{stats.inactive}</div>
          </div>
        </section>

        {/* One-Click Inventory Replenish Card */}
        <section className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 to-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PackagePlus className="h-5 w-5 text-indigo-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">一鍵補充庫存</h2>
                <p className="text-xs text-slate-500">
                  自動檢查目前可用兌換碼數量，不足目標水位時只補足缺口，不會重複超發
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="rounded-full bg-white px-3 py-1 font-medium text-slate-700 border border-slate-200">
                目前可用：<strong className="text-indigo-700">{replenishStockInfo.available}</strong> / {targetStock} 組
              </span>
              {replenishStockInfo.deficit > 0 ? (
                <span className="rounded-full bg-amber-100 px-2.5 py-1 font-semibold text-amber-800">
                  缺口 {replenishStockInfo.deficit} 組
                </span>
              ) : (
                <span className="rounded-full bg-emerald-100 px-2.5 py-1 font-semibold text-emerald-800">
                  庫存充足
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">補充方案</label>
              <select
                value={replenishSku}
                onChange={e => setReplenishSku(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              >
                {PRODUCT_SKUS.map(sku => (
                  <option key={sku.skuCode} value={sku.skuCode}>
                    {sku.name['zh-Hant']}
                  </option>
                ))}
              </select>
            </div>

            {selectedReplenishSku?.scopeType === 'exam' ? (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">指定科目</label>
                <select
                  value={replenishExam}
                  onChange={e => setReplenishExam(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                >
                  {HKSI_EXAMS.map(exam => (
                    <option key={exam.id} value={exam.id}>
                      {exam.code} — {exam.title['zh-Hant']}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">適用範圍</label>
                <div className="rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-sm text-slate-600">
                  {selectedReplenishSku?.scopeType === 'all' ? '全站 8 科' : selectedReplenishSku?.scopeExams.join(', ')}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">目標保持庫存（組）</label>
              <div className="flex items-center gap-1.5">
                {[5, 10, 20].map(preset => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTargetStock(preset)}
                    className={`rounded-lg px-2.5 py-2 text-xs font-semibold transition ${
                      targetStock === preset
                        ? 'bg-indigo-600 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={targetStock}
                  onChange={e => setTargetStock(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                  className="w-full min-w-[60px] rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <button
                type="button"
                disabled={replenishBusy}
                onClick={handleReplenishStock}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
              >
                <PackagePlus className="h-4 w-4" />
                {replenishBusy
                  ? '補充中...'
                  : replenishStockInfo.deficit > 0
                    ? `一鍵補足 ${replenishStockInfo.deficit} 組至 ${targetStock} 組`
                    : `檢查庫存（目前 ${replenishStockInfo.available} 組）`}
              </button>
            </div>
          </div>

          {replenishMsg && (
            <div
              className={`mt-3 rounded-xl px-3.5 py-2 text-xs ${
                replenishMsg.type === 'ok'
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                  : replenishMsg.type === 'info'
                    ? 'border border-indigo-200 bg-indigo-50 text-indigo-800'
                    : 'border border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {replenishMsg.text}
            </div>
          )}
        </section>

        {/* Generate New Code Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <PlusCircle className="h-5 w-5 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">建立 FPS 兌換碼</h2>
          </div>

          <form onSubmit={handleCreateCodes} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">解鎖方案</label>
              <select
                value={skuCode}
                onChange={e => setSkuCode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              >
                {PRODUCT_SKUS.map(sku => (
                  <option key={sku.skuCode} value={sku.skuCode}>
                    {sku.name['zh-Hant']}（HK${sku.priceHkd}）
                  </option>
                ))}
              </select>
            </div>

            {selectedSku?.scopeType === 'exam' ? (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">指定科目</label>
                <select
                  value={targetExamId}
                  onChange={e => setTargetExamId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                >
                  {HKSI_EXAMS.map(exam => (
                    <option key={exam.id} value={exam.id}>
                      {exam.code} — {exam.title['zh-Hant']}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">適用科目範圍</label>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                  {selectedSku?.scopeType === 'all' ? '全站 8 科（All Access）' : selectedSku?.scopeExams.join(', ')}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">備註標籤（客人／FPS 參考）</label>
              <input
                type="text"
                value={batchLabel}
                onChange={e => setBatchLabel(e.target.value)}
                placeholder="例如：fps-陳先生-1228"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">產生組數</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={count}
                  onChange={e => setCount(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">每組可用次數</label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={maxUses}
                  onChange={e => setMaxUses(Math.max(1, Math.min(1000, Number(e.target.value) || 1)))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">兌換截止日（選填）</label>
              <input
                type="date"
                value={expiresDate}
                onChange={e => setExpiresDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {count === 1 && (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">自訂兌換碼（留空自動產生）</label>
                <input
                  type="text"
                  value={customCode}
                  onChange={e => setCustomCode(e.target.value.toUpperCase())}
                  placeholder="留空產生 FPS-XXXX-XXXX"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono uppercase text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}

            <div className="flex items-end sm:col-span-2">
              <button
                type="submit"
                disabled={createBusy}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
              >
                <Ticket className="h-4 w-4" />
                {createBusy ? '產生中...' : `一鍵產生 ${count} 組兌換碼`}
              </button>
            </div>
          </form>

          {createError && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {createError}
            </div>
          )}

          {recentlyCreated.length > 0 && (
            <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-800">
                  已成功建立 {recentlyCreated.length} 組兌換碼
                </span>
                {recentlyCreated.length > 1 && (
                  <button
                    type="button"
                    onClick={() => copyText(recentlyCreated.map(r => r.code).join('\n'), 'batch-all')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-800"
                  >
                    {copiedKey === 'batch-all' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedKey === 'batch-all' ? '已複製全部' : '複製全部兌換碼'}
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {recentlyCreated.map(row => (
                  <div
                    key={row.code}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 border border-emerald-100"
                  >
                    <code className="text-sm font-bold tracking-wider text-slate-900">{row.code}</code>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyText(row.code, `code-${row.code}`)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {copiedKey === `code-${row.code}` ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedKey === `code-${row.code}` ? '已複製' : '複製兌換碼'}
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(buildWhatsAppMessage(row), `wa-${row.code}`)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                      >
                        {copiedKey === `wa-${row.code}` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedKey === `wa-${row.code}` ? '已複製文案' : '複製 WhatsApp 發送文案'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Codes Table */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="搜尋兌換碼、備註標籤或科目..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  ['all', '全部'],
                  ['available', '可使用'],
                  ['exhausted', '已核銷'],
                  ['inactive', '已停用／過期'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    statusFilter === key
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {listError && (
            <div className="border-b border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
              {listError}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-4 py-3">兌換碼</th>
                  <th className="px-4 py-3">方案／科目</th>
                  <th className="px-4 py-3">備註標籤</th>
                  <th className="px-4 py-3">核銷進度</th>
                  <th className="px-4 py-3">狀態</th>
                  <th className="px-4 py-3">建立時間／期限</th>
                  <th className="px-4 py-3 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCodes.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">
                      {loading ? '載入中...' : '尚無符合條件的兌換碼'}
                    </td>
                  </tr>
                ) : (
                  filteredCodes.map(row => {
                    const status = getCodeStatus(row);
                    const sku = getProductSku(row.sku_code);
                    const exam = row.target_exam_id ? getExamMeta(row.target_exam_id) : null;

                    return (
                      <tr key={row.code} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <code className="font-mono text-xs font-bold text-slate-900">{row.code}</code>
                            <button
                              type="button"
                              title="複製兌換碼"
                              onClick={() => copyText(row.code, `row-${row.code}`)}
                              className="text-slate-400 hover:text-indigo-600"
                            >
                              {copiedKey === `row-${row.code}` ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-xs font-medium text-slate-900">
                            {sku?.name['zh-Hant'] || row.sku_code}
                          </div>
                          {exam && <div className="text-[11px] text-slate-500">{exam.code}</div>}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{row.batch_label}</td>
                        <td className="px-4 py-3 text-xs font-mono text-slate-700">
                          {row.used_count} / {row.max_uses}
                        </td>
                        <td className="px-4 py-3">
                          {status === 'available' && (
                            <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                              可使用
                            </span>
                          )}
                          {status === 'exhausted' && (
                            <span className="inline-flex rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-medium text-indigo-800">
                              已核銷
                            </span>
                          )}
                          {status === 'expired' && (
                            <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                              已過期
                            </span>
                          )}
                          {status === 'inactive' && (
                            <span className="inline-flex rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                              已停用
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[11px] text-slate-500">
                          <div>建：{formatDateTime(row.created_at)}</div>
                          <div>限：{formatDateTime(row.expires_at)}</div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => copyText(buildWhatsAppMessage(row), `row-wa-${row.code}`)}
                              className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                            >
                              {copiedKey === `row-wa-${row.code}` ? '已複製' : '文案'}
                            </button>
                            <button
                              type="button"
                              disabled={togglingCode === row.code}
                              onClick={() => handleToggleActive(row)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                                row.is_active
                                  ? 'border border-rose-200 text-rose-600 hover:bg-rose-50'
                                  : 'border border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                              }`}
                            >
                              {row.is_active ? (
                                <>
                                  <ToggleRight className="h-3.5 w-3.5" /> 停用
                                </>
                              ) : (
                                <>
                                  <ToggleLeft className="h-3.5 w-3.5" /> 啟用
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
