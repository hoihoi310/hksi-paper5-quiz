import { getRequestUser } from '@/lib/supabase-admin';
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { loadExamBank, localizeText } from '@/lib/quiz-engine';
import { studyAccess } from '@/lib/entitlements';
import { enforceApiRateLimit } from '@/lib/rate-limit';
import type { Lang } from '@/lib/catalog';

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

function buildPrecompiledExplanation(
  q: ReturnType<typeof loadExamBank>[number],
  lang: Lang
): string {
  const correctOpt = q.options.find(o => o.value === q.answer);
  const textHant = [
    `【1. 核心法理與條文依據｜${q.subtopic}】`,
    `法規出處：${q.reference || q.topic}`,
    `${q.explanation}`,
    '',
    `【2. 考場陷阱與排除要點】`,
    `本題正確要件為：「${correctOpt?.label || ''}」。作答香港金融法規卷時，請優先核對主體身分（持牌法團 vs 註冊機構、RO vs 持牌代表）、時間單位（營業日 vs 公曆日）及金額／持股百分比門檻；凡選項出現「一律豁免」「無須申報」「絕對禁止」等極端字眼，須確認是否存在法定除外條款。`,
    '',
    `【3. 應試速記重點】`,
    `鎖定「${q.reference || q.subtopic}」之法定責任歸屬與期限門檻，切勿將內部合規指引與法定刑事條文混淆。`,
  ].join('\n');

  return localizeText(textHant, lang);
}

export async function POST(req: NextRequest) {
  // Server-side IP sliding-window rate limit (cannot be bypassed by clearing cookies!)
  const limited = enforceApiRateLimit(req, 'ai-explain', 20, 60_000);
  if (limited) return limited;

  try {
    const body = await req.json();
    const examId = String(body.examId || 'hksi-p1');
    const questionId = String(body.questionId || '');
    const followUp = String(body.followUp || '請拆解這題的核心考點與常見考場陷阱').trim().slice(0, 300);
    const lang: Lang = body.lang === 'zh-Hans' || body.lang === 'en' ? body.lang : 'zh-Hant';

    if (!questionId) {
      return NextResponse.json({ error: 'Missing questionId' }, { status: 400 });
    }

    const bank = loadExamBank(examId);
    const q = bank.find(item => item.id === questionId);
    if (!q) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }

    // V1.5 D09 Hard Cost & Hallucination Gate:
    // Live LLM calls are STRICTLY OFF by default (ENABLE_LIVE_AI_TUTOR !== 'true').
    // Always serve deterministic, zero-token-cost precompiled regulatory breakdowns.
    const liveTutorEnabled = process.env.ENABLE_LIVE_AI_TUTOR === 'true';
    const user = await getRequestUser(req);
    const access = await studyAccess(user);
    const entitled = access.hasAllAccess || access.unlockedExams.includes(examId);

    if (!liveTutorEnabled) {
      const reply = buildPrecompiledExplanation(q, lang);
      return NextResponse.json({
        reply,
        source: 'precompiled_verified',
        remaining: entitled ? PRO_DAILY_LIMIT : FREE_DAILY_LIMIT,
        limit: entitled ? PRO_DAILY_LIMIT : FREE_DAILY_LIMIT,
        isEntitled: entitled,
      });
    }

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
            ? `今日重點追問額度（${PRO_DAILY_LIMIT} 次）已達上限，明天自動重置。`
            : `免費體驗版每日可使用 ${FREE_DAILY_LIMIT} 次追問。`,
          quotaExceeded: true,
          remaining: 0,
        },
        { status: 429 }
      );
    }

    const cacheKey = `${examId}:${questionId}:${lang}:${followUp}`;
    const cache = getCache();
    let reply = cache.get(cacheKey);
    let source: 'cache' | 'gemini' | 'precompiled_verified' = 'cache';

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
${followUp}`;

        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.2, maxOutputTokens: 512 },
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
        reply = buildPrecompiledExplanation(q, lang);
        source = 'precompiled_verified';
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
    const message = err instanceof Error ? err.message : 'Explanation unavailable';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
