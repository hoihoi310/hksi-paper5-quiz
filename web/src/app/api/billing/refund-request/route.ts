import { NextRequest, NextResponse } from 'next/server';
import { getActiveEntitlements } from '@/lib/entitlements';
import { enforceApiRateLimit } from '@/lib/rate-limit';

export async function POST(req: NextRequest) {
  const limited = enforceApiRateLimit(req, 'refund-request', 5, 60_000);
  if (limited) return limited;

  try {
    const ent = await getActiveEntitlements();
    if (!ent.hasAllAccess && ent.unlockedExams.length === 0) {
      return NextResponse.json({ error: '目前帳號無有效付費方案可申請退款' }, { status: 403 });
    }

    const body = await req.json();
    const answeredCount = Math.max(0, Number(body.answeredCount || 0));
    const startedMocksCount = Math.max(0, Number(body.startedMocksCount || 0));
    const daysSincePurchase = Math.max(0, Number(body.daysSincePurchase || 0));
    const contactEmail = String(body.contactEmail || '').trim();
    const reason = String(body.reason || '').trim().slice(0, 500);

    if (!contactEmail || !contactEmail.includes('@')) {
      return NextResponse.json({ error: '請填寫有效聯絡電郵以接收退款通知' }, { status: 400 });
    }

    // V1.5 Refund Policy Check: <= 7 days, < 20 answered questions, 0 mock exams started
    const within7Days = daysSincePurchase <= 7;
    const autoEligible = within7Days && answeredCount < 20 && startedMocksCount === 0;

    return NextResponse.json({
      submitted: true,
      autoEligible,
      policyCheck: {
        within7Days,
        answeredUnder20: answeredCount < 20,
        zeroMocksStarted: startedMocksCount === 0,
      },
      message: autoEligible
        ? '已通過退款資格初審（購買 7 天內、作答少於 20 題且未開啟模考）。我們將於 1–2 個工作天內由後台確認原路退回款項並撤銷通行證。'
        : '已收到你的人工申訴申請（系統顯示作答數／模考或購買天數超出標準自助退款門檻），我們將於 2 個工作天內以電郵回覆審核結果。',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Refund request failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
