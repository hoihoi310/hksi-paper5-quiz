import { NextRequest, NextResponse } from 'next/server';
import { normalizeQuestionReportInput } from '@/lib/question-reports';
import { enforceApiRateLimit } from '@/lib/rate-limit';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function POST(req: NextRequest) {
  const limited = enforceApiRateLimit(req, 'quiz-report', 20, 60_000);
  if (limited) return limited;

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const normalized = normalizeQuestionReportInput(body);
    if (!normalized.ok) {
      return NextResponse.json({ error: normalized.error }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({
        success: true,
        stored: 'local_only',
        questionId: normalized.dbQuestionId,
      });
    }

    const { data, error } = await admin
      .from('question_reports')
      .insert({
        user_id: null,
        question_id: normalized.dbQuestionId,
        reason: normalized.reason,
        detail: normalized.detail,
        status: 'open',
      })
      .select('id, question_id, reason, status, created_at')
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        success: true,
        stored: 'supabase',
        report: data,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Report submission failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
