'use client';

import { useState } from 'react';
import { LogIn, Mail, X } from 'lucide-react';
import { getSupabaseBrowser, isBrowserSupabaseEnabled } from '@/lib/supabase-browser';

interface Props {
  open: boolean;
  onClose: () => void;
  onSignedIn: (email: string) => void;
}

export default function AuthModal({ open, onClose, onSignedIn }: Props) {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const enabled = isBrowserSupabaseEnabled();

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    const sb = getSupabaseBrowser();
    if (!sb) {
      setStatus({
        type: 'err',
        text: '目前為本機展示模式（尚未填入 NEXT_PUBLIC_SUPABASE_URL / ANON_KEY）。填入後即可啟用 Email OTP 與 Google 登入。',
      });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const { error } = await sb.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: true },
      });
      if (error) {
        setStatus({ type: 'err', text: `發送失敗：${error.message}` });
      } else {
        setStep('otp');
        setStatus({ type: 'ok', text: '一次性驗證碼已寄出，請查看你的 Email 並輸入驗證碼。' });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    const sb = getSupabaseBrowser();
    if (!sb) return;
    setBusy(true);
    setStatus(null);
    try {
      const { data, error } = await sb.auth.verifyOtp({
        email: email.trim(),
        token: otp.trim(),
        type: 'email',
      });
      if (error) {
        setStatus({ type: 'err', text: `驗證失敗：${error.message}` });
      } else {
        onSignedIn(data.user?.email || email.trim());
        onClose();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogleLogin() {
    const sb = getSupabaseBrowser();
    if (!sb) {
      setStatus({ type: 'err', text: '請先在 web/.env.local 設定 Supabase 金鑰以啟用 Google 一鍵登入。' });
      return;
    }
    setBusy(true);
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.href },
    });
    if (error) {
      setStatus({ type: 'err', text: error.message });
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <LogIn className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">登入 / 建立學習帳戶</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          登入後可跨手機與電腦同步你的錯題本、模考歷史成績、弱點雷達圖與付費 Pass 權益。
        </p>

        {!enabled && (
          <div className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 ring-1 ring-amber-200">
            本機展示模式：尚未配置 Supabase 環境變數，無須登入即可直接體驗防盜題刷題與 FPS 測試碼解鎖。
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={busy}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
        >
          使用 Google 一鍵登入
        </button>

        <div className="my-4 flex items-center gap-3 text-xs text-slate-400">
          <div className="h-px flex-1 bg-slate-200" />
          <span>或使用 Email 驗證碼（免密碼）</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        {step === 'email' ? (
          <form onSubmit={handleSendOtp} className="space-y-3">
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {busy ? '發送中...' : '發送一次性驗證碼'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-3">
            <input
              type="text"
              inputMode="numeric"
              required
              value={otp}
              onChange={e => setOtp(e.target.value)}
              placeholder="輸入 Email 收到的驗證碼"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-center font-mono text-base tracking-widest outline-none focus:border-blue-500"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep('email')}
                className="rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              >
                更換 Email
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {busy ? '驗證中...' : '確認並登入'}
              </button>
            </div>
          </form>
        )}

        {status && (
          <div
            className={`mt-3 rounded-xl p-3 text-xs font-medium ${
              status.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
            }`}
          >
            {status.text}
          </div>
        )}
      </div>
    </div>
  );
}
