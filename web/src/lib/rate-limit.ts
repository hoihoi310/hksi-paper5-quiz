import { NextRequest, NextResponse } from 'next/server';

interface SlidingWindowEntry {
  timestamps: number[];
}

const globalForRateLimit = globalThis as unknown as {
  __quzRateLimitStore?: Map<string, SlidingWindowEntry>;
};

function getStore(): Map<string, SlidingWindowEntry> {
  if (!globalForRateLimit.__quzRateLimitStore) {
    globalForRateLimit.__quzRateLimitStore = new Map();
  }
  return globalForRateLimit.__quzRateLimitStore;
}

export function getClientIdentifier(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const firstIp = forwarded.split(',')[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'local-anon';
}

export function checkSlidingWindowRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
  now?: number;
}): {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
} {
  const now = params.now ?? Date.now();
  const cutoff = now - params.windowMs;
  const store = getStore();

  // Periodic lightweight cleanup when map grows large
  if (store.size > 5000) {
    for (const [k, entry] of store.entries()) {
      if (entry.timestamps.every(ts => ts <= cutoff)) {
        store.delete(k);
      }
    }
  }

  const existing = store.get(params.key) || { timestamps: [] };
  const recent = existing.timestamps.filter(ts => ts > cutoff);

  if (recent.length >= params.limit) {
    const oldestInWindow = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldestInWindow + params.windowMs - now) / 1000));
    store.set(params.key, { timestamps: recent });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec,
    };
  }

  recent.push(now);
  store.set(params.key, { timestamps: recent });

  return {
    allowed: true,
    remaining: Math.max(0, params.limit - recent.length),
    retryAfterSec: 0,
  };
}

export function enforceApiRateLimit(
  req: NextRequest,
  bucket: string,
  limit: number,
  windowMs: number
): NextResponse | null {
  const clientId = getClientIdentifier(req);
  const result = checkSlidingWindowRateLimit({
    key: `${bucket}:${clientId}`,
    limit,
    windowMs,
  });

  if (!result.allowed) {
    return NextResponse.json(
      {
        error: '請求過於頻繁，請稍後再試（Rate limit exceeded）',
        retryAfterSec: result.retryAfterSec,
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(result.retryAfterSec),
          'X-RateLimit-Limit': String(limit),
          'X-RateLimit-Remaining': '0',
        },
      }
    );
  }

  return null;
}

export function resetRateLimitStoreForTests(): void {
  getStore().clear();
}
