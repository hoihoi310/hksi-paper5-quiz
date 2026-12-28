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
