import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createHistoryEntryFromFinish,
  getCumulativeAnsweredCount,
  getMistakeBookEntries,
  getMistakeTopicCounts,
  historyEntryToSummary,
  mergeHistoryLists,
  mergeQuestionStatsMaps,
  splitFinishReviews,
  updateQuestionStatInMap,
  type FinishSummary,
  type QuestionLocalStat,
  type ReviewItem,
} from '../src/lib/workspace-storage';

const SAMPLE_WRONG: ReviewItem = {
  position: 1,
  questionId: 'P1-T1-001',
  topic: 'Topic 1',
  question: '題目一',
  selectedDisplayKey: 'B',
  selectedLabel: '錯選',
  correctDisplayKey: 'A',
  correctLabel: '正解',
  explanation: '法條解析一',
  reference: 'SFO s.4',
};

const SAMPLE_SKIPPED: ReviewItem = {
  position: 2,
  questionId: 'P1-T4-002',
  topic: 'Topic 4',
  question: '題目二（未答）',
  selectedDisplayKey: null,
  selectedLabel: null,
  correctDisplayKey: 'C',
  correctLabel: '正解二',
  explanation: '法條解析二',
  reference: 'SFO s.114',
};

test('WORKSPACE-STORAGE: splitFinishReviews cleanly isolates answered wrong vs skipped items', () => {
  const { wrongReviews, skippedReviews } = splitFinishReviews([SAMPLE_WRONG, SAMPLE_SKIPPED]);
  assert.equal(wrongReviews.length, 1);
  assert.equal(wrongReviews[0].questionId, 'P1-T1-001');
  assert.equal(skippedReviews.length, 1);
  assert.equal(skippedReviews[0].questionId, 'P1-T4-002');
  assert.equal(skippedReviews[0].selectedDisplayKey, null);
});

test('WORKSPACE-STORAGE: history entry round-trip & newest-first deduped merge', () => {
  const summary: FinishSummary = {
    totalQuestions: 2,
    answeredCount: 1,
    correctCount: 0,
    wrongCount: 1,
    skippedCount: 1,
    accuracyPct: 0,
    passScorePct: 70,
    passed: false,
    bundleVersion: 'p1-v3.6',
    topicBreakdown: [
      { topic: 'Topic 1', correct: 0, total: 1, accuracyPct: 0 },
      { topic: 'Topic 4', correct: 0, total: 1, accuracyPct: 0 },
    ],
    reviews: [SAMPLE_WRONG, SAMPLE_SKIPPED],
  };

  const older = createHistoryEntryFromFinish({
    id: 'h-1',
    examId: 'hksi-p1',
    mode: 'practice',
    subMode: 'topic_practice',
    label: '日常主題刷題',
    summary,
    completedAt: '2026-12-28T08:00:00.000Z',
  });
  const newer = createHistoryEntryFromFinish({
    id: 'h-2',
    examId: 'hksi-p1',
    mode: 'exam_sim',
    subMode: 'exam_sim',
    label: '1:1 仿真機考 · MOCK_1',
    summary,
    completedAt: '2026-12-28T09:00:00.000Z',
  });

  const merged = mergeHistoryLists([older], [newer, older]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'h-2');
  assert.equal(merged[1].id, 'h-1');

  const restoredSummary = historyEntryToSummary(older);
  assert.equal(restoredSummary.reviews.length, 2);
  assert.equal(restoredSummary.reviews[0].position, 1);
  assert.equal(restoredSummary.reviews[1].position, 2);
});

test('WORKSPACE-STORAGE: mistake book graduation after 2 consecutive correct answers & cloud merge', () => {
  let map: Record<string, QuestionLocalStat> = {};

  // Wrong once -> enters mistake book
  map = updateQuestionStatInMap(map, {
    questionId: 'P1-T1-001',
    isCorrect: false,
    topic: 'Topic 1',
    questionPreview: '證監會法定目標',
    nowIso: '2026-12-28T08:00:00.000Z',
  }).nextMap;
  assert.equal(getMistakeBookEntries(map).length, 1);
  assert.deepEqual(getMistakeTopicCounts(getMistakeBookEntries(map)), [{ topic: 'Topic 1', count: 1 }]);

  // Correct once -> still in mistake book (streak 1/2)
  map = updateQuestionStatInMap(map, {
    questionId: 'P1-T1-001',
    isCorrect: true,
    nowIso: '2026-12-28T08:05:00.000Z',
  }).nextMap;
  assert.equal(getMistakeBookEntries(map).length, 1);
  assert.equal(map['P1-T1-001'].streakCorrect, 1);

  // Correct twice -> graduates out of mistake book
  map = updateQuestionStatInMap(map, {
    questionId: 'P1-T1-001',
    isCorrect: true,
    nowIso: '2026-12-28T08:10:00.000Z',
  }).nextMap;
  assert.equal(getMistakeBookEntries(map).length, 0);
  assert.equal(getCumulativeAnsweredCount(map), 3);

  // Merge with remote map containing another active mistake
  const remote: Record<string, QuestionLocalStat> = {
    'P1-T5-010': {
      attempts: 1,
      wrong: 1,
      streakCorrect: 0,
      inMistakeBook: true,
      topic: 'Topic 5',
      questionPreview: '客戶款項規則',
      updatedAt: '2026-12-28T08:15:00.000Z',
    },
  };
  const merged = mergeQuestionStatsMaps(map, remote);
  assert.equal(getMistakeBookEntries(merged).length, 1);
  assert.equal(getMistakeBookEntries(merged)[0].questionId, 'P1-T5-010');
  assert.equal(getCumulativeAnsweredCount(merged), 4);
});
