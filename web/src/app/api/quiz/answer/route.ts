import { NextRequest, NextResponse } from 'next/server';
import { gradeSessionAnswer } from '@/lib/quiz-engine';
import { enforceApiRateLimit } from '@/lib/rate-limit';
import { Lang } from '@/lib/catalog';

export async function POST(req: NextRequest) {
  // Sliding-window anti-scraping rate limit (max 120 answers / minute / IP)
  const limited = enforceApiRateLimit(req, 'quiz-answer', 120, 60_000);
  if (limited) return limited;

  try {
    const body = await req.json();
    const sessionId = String(body.sessionId || '');
    const questionId = String(body.questionId || '');
    const selectedDisplayKey = String(body.selectedDisplayKey || '').toUpperCase();
    const lang: Lang | undefined =
      body.lang === 'zh-Hans' || body.lang === 'en' || body.lang === 'zh-Hant' ? body.lang : undefined;

    if (!sessionId || !questionId || !['A', 'B', 'C', 'D'].includes(selectedDisplayKey)) {
      return NextResponse.json({ error: 'Invalid answer payload' }, { status: 400 });
    }

    const result = gradeSessionAnswer({
      sessionId,
      questionId,
      selectedDisplayKey: selectedDisplayKey as 'A' | 'B' | 'C' | 'D',
      lang,
    });

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to grade answer';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
