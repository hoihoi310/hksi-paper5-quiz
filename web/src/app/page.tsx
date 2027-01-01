import CatalogClient from '@/components/CatalogClient';
import { HKSI_EXAMS, PRODUCT_SKUS } from '@/lib/catalog';
import { getActiveEntitlements } from '@/lib/entitlements';
import { catalogSample, loadExamBank, getExamBankSummary } from '@/lib/quiz-engine';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const entitlements = await getActiveEntitlements();

  const exams = HKSI_EXAMS.map(meta => {
    const bank = loadExamBank(meta.id);
    const summary = getExamBankSummary(meta.id, bank);
    return {
      meta,
      sample: summary.freeQuestions ? catalogSample(meta.id, bank) : null,
      totalQuestions: summary.totalQuestions,
      freeQuestions: summary.freeQuestions,
      isEntitled: entitlements.hasAllAccess || entitlements.unlockedExams.includes(meta.id),
    };
  });

  return (
    <CatalogClient
      exams={exams}
      products={PRODUCT_SKUS}
      initialValidUntil={entitlements.validUntil}
      initialPlanLabel={entitlements.planLabel}
      initialHasAllAccess={entitlements.hasAllAccess}
    />
  );
}
