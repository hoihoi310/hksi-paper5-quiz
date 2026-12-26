import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { loadExamBank, localizeText } from '@/lib/quiz-engine';
import { isExamEntitled } from '@/lib/entitlements';
import { Lang } from '@/lib/catalog';

const AI_QUOTA_COOKIE = 'quz_ai_daily_usage';
const FREE_DAILY_LIMIT = 2;
const PRO_DAILY_LIMIT = 50;

const globalForAiCache = globalThis as unknown as {
  __quzAiCache?: Map<string, string>;
};

function getCache(): Map<string, string> {
  if (!globalForAiCache.__quzAiCache) {
    globalForAiCache.__quzAiCache = new Map();
  }
  return globalForAiCache.__quzAiCache;
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const examId = String(body.examId || 'hksi-p5');
    const questionId = String(body.questionId || '');
    const followUp = String(body.followUp || '請用白話舉個香港實務例子，解釋這題的核心考點與常見陷阱').trim().slice(0, 300);
    const lang: Lang = body.lang === 'zh-Hans' || body.lang === 'en' ? body.lang : 'zh-Hant';

    if (!questionId) {
      return NextResponse.json({ error: 'Missing questionId' }, { status: 400 });
    }

    const entitled = await isExamEntitled(examId);
    const limit = entitled ? PRO_DAILY_LIMIT : FREE_DAILY_LIMIT;
    const today = getTodayKey();

    const cookieStore = await cookies();
    const rawUsage = cookieStore.get(AI_QUOTA_COOKIE)?.value || '';
    const [savedDate, savedCountStr] = rawUsage.split(':');
    const usedToday = savedDate === today ? Number(savedCountStr || 0) : 0;

    if (usedToday >= limit) {
      return NextResponse.json(
        {
          error: entitled
            ? `今日 AI 助教額度（${PRO_DAILY_LIMIT} 次）已達上限，明天自動重置。`
            : `免費體驗版每日可使用 ${FREE_DAILY_LIMIT} 次 AI 助教追問。升級 90 天安心 Pass 即可享有每日 ${PRO_DAILY_LIMIT} 次無限追問！`,
          quotaExceeded: true,
          remaining: 0,
        },
        { status: 429 }
      );
    }

    const bank = loadExamBank(examId);
    const q = bank.find(item => item.id === questionId);
    if (!q) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }

    const cacheKey = `${examId}:${questionId}:${lang}:${followUp}`;
    const cache = getCache();
    let reply = cache.get(cacheKey);
    let source: 'cache' | 'gemini' | 'structured_fallback' = 'cache';

    if (!reply) {
      const apiKey = process.env.GEMINI_API_KEY;
      const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

      if (apiKey) {
        const langInstruction =
          lang === 'en'
            ? 'Reply in clear, concise Hong Kong financial English.'
            : lang === 'zh-Hans'
              ? '请使用专业、清晰易懂的简体中文回复（保留香港金融监管术语）。'
              : '請使用香港金融專業人士習慣的繁體中文回覆，語氣清晰精簡。';

        const prompt = `You are a licensed Hong Kong SFC Responsible Officer and HKSI exam tutor.
Ground your explanation STRICTLY in the official question, explanation, and Hong Kong regulatory reference provided below. Do not invent non-existent statute sections.
${langInstruction}

Question (${q.topic} - ${q.subtopic}):
${q.question}

Options:
${q.options.map(o => `${o.value}. ${o.label}`).join('\n')}

Official Answer Key: ${q.answer}
Official Explanation: ${q.explanation}
Legal Reference: ${q.reference}

Student's Follow-up Question:
${followUp}

Structure your reply in 3 short parts (under 220 words):
1. 核心法理白話拆解
2. 香港實務記憶例子 / 考場陷阱提醒
3. 一句必背口訣`;

        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.3, maxOutputTokens: 512 },
            }),
          }
        );

        if (geminiRes.ok) {
          const data = await geminiRes.json();
          reply = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          source = 'gemini';
        }
      }

      if (!reply) {
        const correctOpt = q.options.find(o => o.value === q.answer);
        const fallbackHant = [
          `【核心考點拆解｜${q.subtopic}】`,
          `這題的關鍵依據是「${q.reference || q.topic}」。${q.explanation}`,
          '',
          `【考場記憶法與陷阱提醒】`,
          `作答此類題目時，請直接鎖定正確要件：「${correctOpt?.label || ''}」，並特別留意題幹中的時間限制、持股/百分比門檻或豁免前提（若選項出現「完全免除」「一律豁免」「絕對禁止」等極端字眼，通常為干擾項）。`,
          '',
          `（提示：於 web/.env.local 填入 GEMINI_API_KEY 後，AI 助教將即時針對你的個人提問「${followUp}」生成客製化港股實例解析。）`,
        ].join('\n');
        reply = localizeText(fallbackHant, lang);
        source = 'structured_fallback';
      }

      cache.set(cacheKey, reply);
    }

    const nextUsed = usedToday + 1;
    const res = NextResponse.json({
      reply,
      source,
      remaining: Math.max(0, limit - nextUsed),
      limit,
      isEntitled: entitled,
    });

    res.cookies.set(AI_QUOTA_COOKIE, `${today}:${nextUsed}`, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 86400,
    });

    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI Tutor unavailable';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
