import crypto from 'node:crypto';
import { NextRequest } from 'next/server';

const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/**
 * Verifies the `x-admin-secret` header against `process.env.ADMIN_API_SECRET`
 * using constant-time comparison. Requires a secret of at least 12 characters.
 */
export function verifyAdminSecret(req: NextRequest): boolean {
  return verifyAdminSecretValue(req.headers.get('x-admin-secret') || '');
}

export function verifyAdminSecretValue(provided: string, expectedOverride?: string): boolean {
  const expected = expectedOverride ?? process.env.ADMIN_API_SECRET;
  if (!expected || expected.trim().length < 12) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected.trim(), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Generates an unambiguous uppercase redemption code (excludes 0/O/1/I/L)
 * suitable for sending over WhatsApp / FPS manual fulfilment.
 * Example: FPS-7K9M-2Q8X
 */
export function generateRedemptionCode(prefix = 'FPS'): string {
  const cleanPrefix = prefix
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8) || 'FPS';

  const bytes = crypto.randomBytes(8);
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 4; i++) {
    part1 += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    part2 += CODE_ALPHABET[bytes[i + 4] % CODE_ALPHABET.length];
  }
  return `${cleanPrefix}-${part1}-${part2}`;
}

export interface StockCodeCandidate {
  is_active: boolean;
  used_count: number;
  max_uses: number;
  expires_at: string | null;
}

/**
 * Counts currently usable redemption codes and returns how many new codes
 * are needed to reach `targetStock`.
 */
export function computeReplenishDeficit(
  rows: StockCodeCandidate[],
  targetStock: number,
  nowMs = Date.now()
): { currentAvailable: number; deficit: number } {
  const safeTarget = Math.max(0, Math.trunc(targetStock));
  let currentAvailable = 0;
  for (const row of rows) {
    if (!row.is_active) continue;
    if (row.used_count >= row.max_uses) continue;
    if (row.expires_at) {
      const expMs = new Date(row.expires_at).getTime();
      if (!Number.isNaN(expMs) && expMs <= nowMs) continue;
    }
    currentAvailable += 1;
  }
  return {
    currentAvailable,
    deficit: Math.max(0, safeTarget - currentAvailable),
  };
}
