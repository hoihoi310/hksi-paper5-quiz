import { NextRequest, NextResponse } from 'next/server';
import { finishQuizSession } from '@/lib/quiz-engine';
import { Lang } from '@/lib/catalog';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const sessionId = String(body.sessionId || '');
    const lang: Lang | undefined =
      body.lang === 'zh-Hans' || body.lang === 'en' || body.lang === 'zh-Hant' ? body.lang : undefined;

    if (!sessionId) {
      return NextResponse.json({ error: 'Missing sessionId' }, { status: 400 });
    }

    const summary = finishQuizSession({ sessionId, lang });
    return NextResponse.json(summary);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to finish session';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
