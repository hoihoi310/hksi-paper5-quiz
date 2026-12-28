import type { ExamMeta, Lang } from './catalog';
import type { FinishSummary } from './workspace-storage';

/**
 * Generates and downloads a diagnostic score report PNG.
 * - Dynamically sizes canvas height so ALL syllabus topics render (no 6-topic truncation).
 * - Explicitly separates Answered / Correct / Wrong / Skipped counts.
 * - Never includes unanswered question answers in the exported poster.
 */
export function downloadDiagnosticScorePoster(params: {
  exam: ExamMeta;
  lang: Lang;
  summary: FinishSummary;
  completedAt?: string;
  sessionLabel?: string;
}): void {
  const { exam, lang, summary, completedAt, sessionLabel } = params;
  const topics = summary.topicBreakdown || [];

  const headerHeight = 620;
  const rowHeight = 68;
  const footerHeight = 140;
  const canvasWidth = 900;
  const canvasHeight = Math.max(1080, headerHeight + topics.length * rowHeight + footerHeight);

  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, canvasWidth, canvasHeight);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Top badge
  ctx.fillStyle = 'rgba(59,130,246,0.22)';
  ctx.fillRect(60, 56, 390, 44);
  ctx.fillStyle = '#93c5fd';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('QUZ LEARNING · 診斷成績單', 80, 85);

  if (completedAt) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px sans-serif';
    const formattedDate = new Date(completedAt).toLocaleString('zh-HK', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    ctx.fillText(formattedDate, 620, 85);
  }

  // Exam title
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(`HKSI ${exam.code}`, 60, 168);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '24px sans-serif';
  ctx.fillText(exam.title[lang], 60, 208);
  if (sessionLabel) {
    ctx.fillStyle = '#93c5fd';
    ctx.font = '20px sans-serif';
    ctx.fillText(sessionLabel, 60, 242);
  }

  // Main Score Card
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(60, 268, 780, 250);

  ctx.fillStyle = summary.passed ? '#34d399' : '#f87171';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(
    summary.passed
      ? `✓ 達平台模擬目標（${summary.passScorePct}% 及格線）`
      : `✕ 距離 ${summary.passScorePct}% 目標線尚需加強`,
    96,
    322
  );

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 104px sans-serif';
  ctx.fillText(`${summary.accuracyPct}%`, 96, 444);

  // Explicit 4-part stats breakdown (Correct / Wrong / Skipped / Total)
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(`已作答 ${summary.answeredCount} / ${summary.totalQuestions} 題`, 410, 392);

  ctx.fillStyle = '#34d399';
  ctx.font = '22px sans-serif';
  ctx.fillText(`答對 ${summary.correctCount} 題`, 410, 434);

  ctx.fillStyle = '#f87171';
  ctx.fillText(`答錯 ${summary.wrongCount} 題`, 550, 434);

  ctx.fillStyle = '#fbbf24';
  ctx.fillText(`未作答 ${summary.skippedCount} 題`, 685, 434);

  if (summary.skippedCount > 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px sans-serif';
    ctx.fillText('※ 未作答題目不計分，詳解預設隱藏以避免劇透', 410, 476);
  }

  // Topic Breakdown Section (ALL topics rendered)
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 25px sans-serif';
  ctx.fillText(`各考綱章節觀察得分（共 ${topics.length} 章）`, 60, 578);

  topics.forEach((t, i) => {
    const y = 626 + i * rowHeight;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '21px sans-serif';
    ctx.fillText(`${t.topic}`, 60, y);

    ctx.fillStyle = t.accuracyPct >= 70 ? '#34d399' : '#f87171';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText(`${t.accuracyPct}% (${t.correct}/${t.total})`, 695, y);

    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(60, y + 14, 780, 13);
    ctx.fillStyle = t.accuracyPct >= 70 ? '#10b981' : '#ef4444';
    ctx.fillRect(60, y + 14, Math.max(10, (780 * t.accuracyPct) / 100), 13);
  });

  // Footer
  const footerY = canvasHeight - 104;
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(60, footerY, 780, 66);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '19px sans-serif';
  ctx.fillText('Quz Learning 獨立考牌練習平台（非 HKSI 官方成績預測）', 92, footerY + 41);

  const link = document.createElement('a');
  link.download = `quz-${exam.id}-score-${summary.accuracyPct}pct.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
