import { NextRequest, NextResponse } from 'next/server';
import { createQuizSession } from '@/lib/quiz-engine';
import { isExamEntitled } from '@/lib/entitlements';
import { Lang } from '@/lib/catalog';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const examId = String(body.examId || 'hksi-p5');
    const mode = body.mode === 'exam_sim' ? 'exam_sim' : 'practice';
    const count = Number(body.count || 20);
    const topic = body.topic ? String(body.topic) : 'all';
    const difficulty = body.difficulty ? String(body.difficulty) : 'all';
    const lang: Lang = body.lang === 'zh-Hans' || body.lang === 'en' ? body.lang : 'zh-Hant';

    const entitled = await isExamEntitled(examId);
    const payload = createQuizSession({
      examId,
      mode,
      count,
      topic,
      difficulty,
      lang,
      isEntitled: entitled,
    });

    return NextResponse.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to start quiz session';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
