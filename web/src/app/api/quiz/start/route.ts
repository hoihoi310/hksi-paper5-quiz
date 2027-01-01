import { getRequestUser } from '@/lib/supabase-admin';
import { NextRequest, NextResponse } from 'next/server';
import { createQuizSession } from '@/lib/quiz-engine';
import { studyAccess } from '@/lib/entitlements';
import { enforceApiRateLimit } from '@/lib/rate-limit';
import { Lang } from '@/lib/catalog';

export async function POST(req: NextRequest) {
  // Sliding-window anti-scraping rate limit (max 30 session starts / minute / IP)
  const limited = enforceApiRateLimit(req, 'quiz-start', 30, 60_000);
  if (limited) return limited;

  try {
    const body = await req.json();
    const examId = String(body.examId || 'hksi-p1');
    const mode = body.mode === 'exam_sim' ? 'exam_sim' : 'practice';
    const mockPool = body.mockPool ? String(body.mockPool) : undefined;
    const onlyQuestionIds = Array.isArray(body.onlyQuestionIds)
      ? body.onlyQuestionIds.map((x: unknown) => String(x)).slice(0, 200)
      : undefined;
    const count = Number(body.count || 20);
    const topic = body.topic ? String(body.topic) : 'all';
    const difficulty = body.difficulty ? String(body.difficulty) : 'all';
    const lang: Lang = body.lang === 'zh-Hans' || body.lang === 'en' ? body.lang : 'zh-Hant';

    const user = await getRequestUser(req);
    const access = await studyAccess(user);
    const entitled = access.hasAllAccess || access.unlockedExams.includes(examId);
    const payload = createQuizSession({
      examId,
      mode,
      mockPool,
      onlyQuestionIds,
      roundIds: mode === 'practice' && !onlyQuestionIds && body.continuous === true
        ? (Array.isArray(body.roundIds) ? body.roundIds.slice(0, 2000)
          .filter((id: unknown) => typeof id === 'string' && id.length <= 128) : [])
        : undefined,
      reviewOrder: mode === 'practice' && !onlyQuestionIds && Array.isArray(body.reviewOrder)
        ? body.reviewOrder.slice(0, 2000).filter((id: unknown) => typeof id === 'string' && id.length <= 128)
        : undefined,
      count,
      topic,
      difficulty,
      lang,
      isEntitled: entitled,
    });

    return NextResponse.json(mode === 'practice' && body.continuous === true
      ? { ...payload, accessUntil: access.freeUntil }
      : payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to start quiz session';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
