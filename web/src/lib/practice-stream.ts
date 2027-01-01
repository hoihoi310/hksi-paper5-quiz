import type { PersistedSessionState, PracticeFeedback, PracticeStream } from './workspace-storage';

export type Stream = PersistedSessionState & { stream: PracticeStream };
export type Choice = PracticeFeedback['correctDisplayKey'];

export function openStream(saved: PersistedSessionState, passScorePct: number, topic = 'all', difficulty = 'all'): Stream {
  if (saved.stream) return { ...saved, stream: saved.stream };
  const legacy: string[] = [];
  const state: Stream = {
    ...saved, selectedMap: {}, strikethroughMap: {}, flaggedIds: [], pendingQueue: [],
    stream: {
      topic, difficulty, offset: 0, split: 0, feedback: {}, legacy,
      roundIds: saved.questions.map(q => q.questionId),
      summary: { totalQuestions: 0, answeredCount: 0, correctCount: 0, wrongCount: 0,
        skippedCount: 0, accuracyPct: 0, passScorePct, passed: false, topicBreakdown: [], reviews: [] },
    },
  };
  // Older snapshots keyed answers by question ID and did not retain feedback.
  saved.questions.forEach(({ questionId: id }, i) => {
    if (saved.selectedMap[id]) {
      state.selectedMap[i] = saved.selectedMap[id];
      if (!saved.pendingQueue?.some(p => p.questionId === id)) legacy.push(String(i));
    }
    if (saved.strikethroughMap?.[id]) state.strikethroughMap[i] = saved.strikethroughMap[id];
    if (saved.flaggedIds?.includes(id)) state.flaggedIds.push(String(i));
  });
  return state;
}

export function pendingAnswers(state: Stream) {
  const s = state.stream;
  return Object.keys(state.selectedMap).filter(key => !s.feedback[key]).map(key => {
    const index = Number(key) - s.offset;
    return { key, sessionId: index < s.split ? s.previousId! : state.sessionId,
      questionId: state.questions[index].questionId, selectedDisplayKey: state.selectedMap[key] };
  });
}

// Position keys keep repeated questions in separate rounds independent.
export function advance(state: Stream): Stream {
  if (state.idx + 1 < state.questions.length) return { ...state, idx: state.idx + 1 };
  const s = state.stream;
  const next = s.next;
  const offset = s.offset + s.split;
  if (!next || pendingAnswers(state).some(p => Number(p.key) < offset)) return state;
  const retained = state.questions.slice(s.split);
  const keep = (key: string) => Number(key) >= offset;
  const prune = <T>(map: Record<string, T>) => Object.fromEntries(Object.entries(map).filter(([key]) => keep(key)));
  return {
    ...state, sessionId: next.sessionId, questions: retained.concat(next.questions), idx: retained.length,
    selectedMap: prune(state.selectedMap), strikethroughMap: prune(state.strikethroughMap),
    flaggedIds: state.flaggedIds.filter(keep),
    stream: { ...s, offset, split: retained.length, previousId: state.sessionId, next: undefined,
      feedback: prune(s.feedback), legacy: s.legacy.filter(keep),
      roundIds: [...(next.newRound ? [] : s.roundIds), ...next.questions.map(q => q.questionId)] },
  };
}

export function graded(state: Stream, key: string, fb: PracticeFeedback): Stream {
  const s = state.stream;
  const q = state.questions[Number(key) - s.offset];
  const selected = state.selectedMap[key];
  if (!q || !selected || s.feedback[key]) return state;
  const old = s.summary;
  const answeredCount = old.answeredCount + 1;
  const correctCount = old.correctCount + Number(fb.isCorrect);
  const accuracyPct = Math.round(100 * correctCount / answeredCount);
  const row = old.topicBreakdown.find(t => t.topic === q.topic);
  const total = (row?.total ?? 0) + 1;
  const correct = (row?.correct ?? 0) + Number(fb.isCorrect);
  const topicBreakdown = [...old.topicBreakdown.filter(t => t !== row),
    { topic: q.topic, correct, total, accuracyPct: Math.round(100 * correct / total) }];
  // Keep one full review per missed question, even across multiple rounds.
  const reviews = fb.isCorrect ? old.reviews : [
    ...old.reviews.filter(r => r.questionId !== q.questionId),
    { position: Number(key) + 1, questionId: q.questionId, topic: q.topic, question: q.question,
      selectedDisplayKey: selected, selectedLabel: q.options.find(o => o.value === selected)?.label ?? null,
      correctDisplayKey: fb.correctDisplayKey,
      correctLabel: q.options.find(o => o.value === fb.correctDisplayKey)?.label ?? '',
      explanation: fb.explanation, reference: fb.reference },
  ];
  return { ...state, stream: { ...s, feedback: { ...s.feedback, [key]: fb },
    summary: { ...old, totalQuestions: answeredCount, answeredCount, correctCount,
      wrongCount: answeredCount - correctCount, accuracyPct, passed: accuracyPct >= old.passScorePct,
      topicBreakdown, reviews } } };
}
