'use client';

import { createClient, SupabaseClient } from '@supabase/supabase-js';

let browserClient: SupabaseClient | null = null;

export function isBrowserSupabaseEnabled(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  return url.startsWith('https://') && key.length > 10;
}

export function getSupabaseBrowser(): SupabaseClient | null {
  if (!isBrowserSupabaseEnabled()) return null;
  if (!browserClient) {
    browserClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }
  return browserClient;
}

export async function getBrowserAuthHeaders(): Promise<Record<string, string>> {
  const { data } = await getSupabaseBrowser()?.auth.getSession() ?? {};
  const token = data?.session?.access_token;
  return token ? { Authorization: 'Bearer ' + token } : {};
}

export function watchAccess(onChange: (access: Awaited<ReturnType<typeof import('./entitlements').studyAccess>> & {
  practicePreviews?: Record<string, string>;
}) => void, onUser?: (id: string | null, email: string | null) => void) {
  let version = 0;
  let timer: number | undefined;
  const refresh = async () => {
    const request = ++version;
    try {
      const headers = await getBrowserAuthHeaders();
      const response = await fetch('/api/entitlements', { cache: 'no-store', headers });
      if (!response.ok) return;
      const data = await response.json();
      if (request !== version) return;
      onChange(data);
      window.clearTimeout(timer);
      if (data.freeUntil) timer = window.setTimeout(refresh,
        Math.min(2147483647, Math.max(1000, Date.parse(data.freeUntil) - Date.now())));
    } catch { /* Retry on focus or the next auth event. */ }
  };
  const storage = (event: StorageEvent) => {
    if (event.key === 'quz_entitlement_sync') void refresh();
  };
  const subscription = getSupabaseBrowser()?.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
      // Pause device redemptions for guests without destroying an existing pass.
      document.cookie = 'quz_signed_out=1; Path=/; SameSite=Lax; Max-Age=34560000';
    }
    if (!session) onChange({
      unlockedExams: [], hasAllAccess: false, hasPaid: false, validUntil: null,
      planLabel: '免費體驗版', freeUntil: null, passExpired: false,
    });
    onUser?.(session?.user.id ?? null, session?.user.email ?? null);
    ++version;
    window.clearTimeout(timer);
    timer = window.setTimeout(refresh, 0);
  });
  if (!subscription) void refresh();
  window.addEventListener('pageshow', refresh);
  window.addEventListener('focus', refresh);
  window.addEventListener('storage', storage);
  return () => {
    ++version;
    window.clearTimeout(timer);
    subscription?.data.subscription.unsubscribe();
    window.removeEventListener('pageshow', refresh);
    window.removeEventListener('focus', refresh);
    window.removeEventListener('storage', storage);
  };
}
