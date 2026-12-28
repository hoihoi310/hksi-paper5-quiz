import { NextRequest, NextResponse } from 'next/server';
import { getActiveEntitlements } from '@/lib/entitlements';
import { enforceApiRateLimit } from '@/lib/rate-limit';

export async function POST(req: NextRequest) {
  const limited = enforceApiRateLimit(req, 'extension-request', 5, 60_000);
  if (limited) return limited;

  try {
    const ent = await getActiveEntitlements();
    if (!ent.hasAllAccess && ent.unlockedExams.length === 0) {
      return NextResponse.json(
        { error: '目前帳號無有效付費方案可申請 90 天免費續期' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const examId = String(body.examId || 'hksi-p1').trim();
    const examDate = String(body.examDate || '').trim();
    const contactEmail = String(body.contactEmail || '').trim();
    const scoreRef = String(body.scoreRef || '').trim().slice(0, 200);

    if (!contactEmail || !contactEmail.includes('@')) {
      return NextResponse.json(
        { error: '請填寫有效聯絡電郵以接收核驗與續期通知' },
        { status: 400 }
      );
    }

    if (!examDate || !/^\d{4}-\d{2}-\d{2}$/.test(examDate)) {
      return NextResponse.json(
        { error: '請選擇有效之 HKSI 實際應考日期' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      submitted: true,
      examId,
      examDate,
      scoreRef: scoreRef || null,
      message:
        '已收到你的 90 天未過免費續期申請！我們將於 1–2 個工作天內透過電郵聯絡核對 HKSI 成績單截圖並為你延長 90 天權益；依 HK PDPO 承諾，成績單截圖將於核驗後 7 天內自動永久刪除。',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Extension request failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
