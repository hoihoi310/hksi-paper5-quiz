'use client';

import { useEffect, useState } from 'react';
import { LogIn, Mail, X } from 'lucide-react';
import type { Lang } from '@/lib/catalog';
import { UI_COPY } from '@/lib/i18n';
import { enrolmentOpen, passCopy } from '@/lib/campaign';
import { getSupabaseBrowser, isBrowserSupabaseEnabled } from '@/lib/supabase-browser';

interface Props {
  open: boolean;
  lang?: Lang;
  onClose: () => void;
  onSignedIn: (email: string) => void;
}

export default function AuthModal({ open, lang = 'zh-Hant', onClose, onSignedIn }: Props) {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  const copy = UI_COPY[lang];
  const t = copy.auth;
  const enabled = isBrowserSupabaseEnabled();

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    const sb = getSupabaseBrowser();
    if (!sb) {
      setStatus({ type: 'err', text: t.guestUnavailable });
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
        setStatus({ type: 'err', text: t.sendFailed(error.message) });
      } else {
        setStep('otp');
        setStatus({ type: 'ok', text: t.otpSentOk });
      }
    } catch {
      setStatus({ type: 'err', text: copy.common.networkError });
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
        setStatus({ type: 'err', text: t.verifyFailed(error.message) });
      } else {
        onSignedIn(data.user?.email || email.trim());
        onClose();
      }
    } catch {
      setStatus({ type: 'err', text: copy.common.networkError });
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogleLogin() {
    const sb = getSupabaseBrowser();
    if (!sb) {
      setStatus({ type: 'err', text: t.guestUnavailable });
      return;
    }
    setBusy(true);
    try {
      const { error } = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.href },
      });
      if (error) {
        setStatus({ type: 'err', text: error.message });
        setBusy(false);
      }
    } catch {
      setStatus({ type: 'err', text: copy.common.networkError });
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-shell-deep/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={e => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="ledger-modal w-full max-w-md rounded-xl p-6">
        <div className="flex items-center justify-between border-b border-hairline pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-pine-tint text-pine">
              <LogIn className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 id="auth-modal-title" className="text-base font-bold text-ink">
              {t.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.common.close}
            className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-subtle hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-3.5 text-xs leading-relaxed text-ink-secondary">{enrolmentOpen ? passCopy[lang].terms : t.desc}</p>

        {!enabled && (
          <div className="mt-3 rounded-lg border border-seal-border bg-seal-bg p-3 text-xs leading-relaxed text-seal">
            {t.guestNotice}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={busy}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-rule bg-surface py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-subtle disabled:opacity-50"
        >
          {t.googleBtn}
        </button>

        <div className="my-4 flex items-center gap-3 text-xs text-ink-muted">
          <div className="h-px flex-1 bg-hairline" />
          <span>{t.divider}</span>
          <div className="h-px flex-1 bg-hairline" />
        </div>

        {step === 'email' ? (
          <form onSubmit={handleSendOtp} className="space-y-3">
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="email"
                required
                aria-label="Email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder={t.emailPlaceholder}
                className="w-full rounded-lg border border-rule bg-surface py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-pine"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-pine py-2.5 text-sm font-semibold text-on-shell transition-colors hover:bg-pine-hover disabled:opacity-50"
            >
              {busy ? t.sendOtpBusy : t.sendOtpBtn}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-3">
            <input
              type="text"
              inputMode="numeric"
              required
              aria-label="OTP"
              value={otp}
              onChange={e => setOtp(e.target.value)}
              placeholder={t.otpPlaceholder}
              className="w-full rounded-lg border border-rule bg-surface px-3 py-2.5 text-center font-mono text-base tabular-nums tracking-widest text-ink placeholder:text-ink-muted focus:border-pine"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep('email')}
                className="rounded-lg border border-rule bg-subtle px-4 py-2.5 text-xs font-semibold text-ink-secondary transition-colors hover:bg-hairline"
              >
                {t.changeEmailBtn}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 rounded-lg bg-pine py-2.5 text-sm font-semibold text-on-shell transition-colors hover:bg-pine-hover disabled:opacity-50"
              >
                {busy ? t.verifyBusy : t.verifyBtn}
              </button>
            </div>
          </form>
        )}

        {status && (
          <div
            role={status.type === 'err' ? 'alert' : 'status'}
            aria-live="polite"
            className={`mt-3 rounded-lg border p-3 text-xs font-medium ${
              status.type === 'ok'
                ? 'border-jade-border bg-jade-bg text-jade'
                : 'border-crimson-border bg-crimson-bg text-crimson'
            }`}
          >
            {status.text}
          </div>
        )}
      </div>
    </div>
  );
}
