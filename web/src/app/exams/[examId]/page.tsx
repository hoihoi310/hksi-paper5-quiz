import { notFound, redirect } from 'next/navigation';
import ExamWorkspaceClient from '@/components/ExamWorkspaceClient';
import { getExamMeta, Lang } from '@/lib/catalog';
import { getExamBankSummary, loadExamBank } from '@/lib/quiz-engine';

export const dynamic = 'force-dynamic';

export default async function ExamPage({
  params,
  searchParams,
}: {
  params: Promise<{ examId: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const { examId } = await params;
  const sp = await searchParams;
  const exam = getExamMeta(examId);
  if (!exam) notFound();

  const lang: Lang = sp.lang === 'zh-Hans' || sp.lang === 'en' ? sp.lang : 'zh-Hant';
  const bank = loadExamBank(examId);
  const summary = getExamBankSummary(examId, bank);
  if (summary.totalQuestions === 0) redirect('/');

  return (
    <ExamWorkspaceClient
      exam={exam}
      initialLang={lang}
      totalQuestions={summary.totalQuestions}
      freeQuestions={summary.freeQuestions}
      mockPools={summary.mockPools}
      topics={summary.topics}
      difficulties={summary.difficulties}
      freeIds={bank.filter(q => q.isFreeSample || q.poolType === 'free_trial').map(q => q.id)}
    />
  );
}
