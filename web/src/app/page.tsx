import CatalogClient from '@/components/CatalogClient';
import { HKSI_EXAMS, PRODUCT_SKUS } from '@/lib/catalog';
import { getActiveEntitlements } from '@/lib/entitlements';
import { getExamBankSummary } from '@/lib/quiz-engine';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const entitlements = await getActiveEntitlements();

  const exams = HKSI_EXAMS.map(meta => {
    const summary = getExamBankSummary(meta.id);
    return {
      meta,
      totalQuestions: summary.totalQuestions,
      freeQuestions: summary.freeQuestions,
      isEntitled: entitlements.hasAllAccess || entitlements.unlockedExams.includes(meta.id),
    };
  });

  return (
    <CatalogClient
      exams={exams}
      products={PRODUCT_SKUS}
      initialPlanLabel={entitlements.planLabel}
      initialHasAllAccess={entitlements.hasAllAccess}
    />
  );
}
