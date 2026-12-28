import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { activateKillSwitch, getKilledQuestionIdsSync } from '@/lib/kill-switch';

function verifyAdminSecret(req: NextRequest): boolean {
  const expected = process.env.ADMIN_API_SECRET;
  if (!expected || expected.trim().length < 12) return false;
  const provided = req.headers.get('x-admin-secret') || '';
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected.trim(), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function GET(req: NextRequest) {
  if (!verifyAdminSecret(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.json({
    killedQuestionIds: [...getKilledQuestionIdsSync()],
  });
}

export async function POST(req: NextRequest) {
  if (!verifyAdminSecret(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const questionId = String(body.questionId || '').trim();
    const examId = body.examId ? String(body.examId).trim() : undefined;
    const reason = String(body.reason || 'Regulatory dispute freeze').trim();

    if (!questionId) {
      return NextResponse.json({ error: 'Missing questionId' }, { status: 400 });
    }

    const record = await activateKillSwitch({ questionId, examId, reason });
    return NextResponse.json({ success: true, record });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Kill-Switch failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
