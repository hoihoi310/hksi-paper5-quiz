export const ALLOWED_REPORT_REASONS = [
  'wrong_answer',
  'outdated_law',
  'ambiguous',
  'typo',
  'other',
] as const;

export type QuestionReportReason = (typeof ALLOWED_REPORT_REASONS)[number];

export function normalizeQuestionReportInput(body: Record<string, unknown>):
  | {
      ok: true;
      dbQuestionId: string;
      reason: QuestionReportReason;
      detail: string;
    }
  | {
      ok: false;
      error: string;
    } {
  const rawQuestionId = String(body.questionId || '').trim();
  if (!rawQuestionId || rawQuestionId.length > 120) {
    return { ok: false, error: '缺少有效的題目編號' };
  }

  const rawExamId = String(body.examId || '').trim();
  const dbQuestionId =
    rawQuestionId.includes(':') || !rawExamId
      ? rawQuestionId
      : `${rawExamId}:${rawQuestionId}`;

  const rawReason = String(body.reason || '').trim();
  const reason: QuestionReportReason = (ALLOWED_REPORT_REASONS as readonly string[]).includes(rawReason)
    ? (rawReason as QuestionReportReason)
    : 'other';

  const detail = String(body.detail || '').trim().slice(0, 1000);

  return { ok: true, dbQuestionId, reason, detail };
}
