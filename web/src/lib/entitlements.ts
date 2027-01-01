import { passExpiry, startedAt } from './campaign';
import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { getSupabaseAdmin } from './supabase-admin';
import { HKSI_EXAMS } from './catalog';

export const ENTITLEMENT_COOKIE = 'quz_entitlement_token';

interface CookieEntitlementPayload {
  ownerId?: string | null; // null = explicit guest redemption, missing = legacy cookie
  unlockedExams: string[]; // ['*'] for all exams, or ['hksi-p5', ...]
  planLabel: string;
  validUntil: string;
}

export function getServerSigningSecret(): string {
  const configured = process.env.ENTITLEMENT_SIGNING_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (configured && configured.trim().length >= 16) {
    return configured.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'CRITICAL: Missing ENTITLEMENT_SIGNING_SECRET (minimum 16 chars) in production environment.'
    );
  }
  return 'quz-local-dev-only-signing-secret-do-not-use-in-prod';
}

export function signEntitlementPayload(payload: CookieEntitlementPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getServerSigningSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyEntitlementToken(token: string | undefined): CookieEntitlementPayload | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expected = crypto.createHmac('sha256', getServerSigningSecret()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as CookieEntitlementPayload;
    if (new Date(parsed.validUntil).getTime() <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function canUseRedemption(pass: CookieEntitlementPayload, userId: string | null | undefined, signedOut: boolean) {
  if (pass.ownerId === undefined) return Boolean(userId);
  if (pass.ownerId === null) return !signedOut || Boolean(userId);
  return pass.ownerId === userId;
}

export async function getActiveEntitlements(userId?: string | null): Promise<{
  unlockedExams: string[];
  hasAllAccess: boolean;
  planLabel: string;
  validUntil: string | null;
}> {
  const unlocked = new Set<string>();
  let planLabel = '免費體驗版';
  let validUntil: string | null = null;

  // 1. Check Supabase user_entitlements if user is authenticated & Supabase is active
  const admin = getSupabaseAdmin();
  if (admin && userId) {
    const { data } = await admin
      .from('user_entitlements')
      .select('scope_type, scope_exams, valid_until')
      .eq('user_id', userId)
      .gt('valid_until', new Date().toISOString())
      .order('valid_until', { ascending: false });

    if (data && data.length > 0) {
      validUntil = data[0].valid_until;
      for (const row of data) {
        if (row.scope_type === 'all') {
          HKSI_EXAMS.forEach(e => unlocked.add(e.id));
          planLabel = 'HKSI 全站 8 科年費 Pro';
        } else if (Array.isArray(row.scope_exams)) {
          row.scope_exams.forEach((id: string) => unlocked.add(id));
          planLabel = '已解鎖付費 Pass';
        }
      }
    }
  }

  // 2. Also check signed HttpOnly redemption/demo cookie (supports FPS redemption & local demo)
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ENTITLEMENT_COOKIE)?.value;
    const parsed = verifyEntitlementToken(token);
    if (parsed && canUseRedemption(parsed, userId, cookieStore.has('quz_signed_out'))) {
      if (parsed.unlockedExams.includes('*')) {
        HKSI_EXAMS.forEach(e => unlocked.add(e.id));
      } else {
        parsed.unlockedExams.forEach(id => unlocked.add(id));
      }
      planLabel = parsed.planLabel;
      validUntil = parsed.validUntil;
    }
  } catch {
    // Outside Next.js request AsyncLocalStorage (e.g. direct route handler test harness)
  }

  const list = [...unlocked];
  const hasAllAccess = HKSI_EXAMS.every(e => unlocked.has(e.id));
  return { unlockedExams: list, hasAllAccess, planLabel, validUntil };
}

export async function isExamEntitled(examId: string, userId?: string | null): Promise<boolean> {
  const ent = await getActiveEntitlements(userId);
  return ent.hasAllAccess || ent.unlockedExams.includes(examId);
}

export async function studyAccess(user: { id: string; created_at: string; is_anonymous?: boolean } | null, now = Date.now()) {
  const paid = await getActiveEntitlements(user?.id);
  const freeUntil = user && !user.is_anonymous ? passExpiry(user.created_at, now) : null;
  return {
    ...paid,
    freeUntil,
    passExpired: !!user && !freeUntil && now >= startedAt,
    hasAllAccess: paid.hasAllAccess || !!freeUntil,
    unlockedExams: freeUntil ? HKSI_EXAMS.map(e => e.id) : paid.unlockedExams,
    hasPaid: paid.unlockedExams.length > 0,
  };
}
