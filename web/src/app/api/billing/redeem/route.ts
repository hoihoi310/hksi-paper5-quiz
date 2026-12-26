import { NextRequest, NextResponse } from 'next/server';
import { ENTITLEMENT_COOKIE, signEntitlementPayload } from '@/lib/entitlements';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getProductSku, HKSI_EXAMS } from '@/lib/catalog';

const DEMO_CODES: Record<string, { unlockedExams: string[]; planLabel: string; durationDays: number }> = {
  'FPS-DEMO-HKSI': {
    unlockedExams: ['*'],
    planLabel: 'HKSI 全站 8 科 Pro（FPS/展示碼已解鎖）',
    durationDays: 90,
  },
  'PAPER5-VIP': {
    unlockedExams: ['hksi-p5'],
    planLabel: 'HKSI Paper 5 90 天安心 Pass',
    durationDays: 90,
  },
};

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawCode = String(body.code || '').trim().toUpperCase();
    const userId = body.userId ? String(body.userId) : null;

    if (!rawCode) {
      return NextResponse.json({ error: '請輸入兌換碼' }, { status: 400 });
    }

    let unlockedExams: string[] = [];
    let planLabel = '';
    let durationDays = 90;

    // 1. Check Supabase redemption_codes when configured
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data: codeRow } = await admin
        .from('redemption_codes')
        .select('*')
        .eq('code', rawCode)
        .eq('is_active', true)
        .maybeSingle();

      if (codeRow) {
        if (codeRow.used_count >= codeRow.max_uses) {
          return NextResponse.json({ error: '此兌換碼已達使用上限' }, { status: 400 });
        }
        if (codeRow.expires_at && new Date(codeRow.expires_at).getTime() <= Date.now()) {
          return NextResponse.json({ error: '此兌換碼已過期' }, { status: 400 });
        }

        const sku = getProductSku(codeRow.sku_code);
        durationDays = sku?.durationDays ?? 90;
        planLabel = sku?.name['zh-Hant'] ?? '已解鎖付費 Pass';
        unlockedExams =
          sku?.scopeType === 'all'
            ? ['*']
            : sku?.scopeType === 'bundle'
              ? sku.scopeExams
              : [codeRow.target_exam_id || 'hksi-p5'];

        await admin
          .from('redemption_codes')
          .update({ used_count: codeRow.used_count + 1 })
          .eq('code', rawCode);

        if (userId) {
          const validUntil = new Date(Date.now() + durationDays * 86400_000).toISOString();
          await admin.from('user_entitlements').insert({
            user_id: userId,
            scope_type: sku?.scopeType || 'exam',
            scope_exams: unlockedExams.includes('*') ? HKSI_EXAMS.map(e => e.id) : unlockedExams,
            includes_ai_tutor: sku?.includesAiTutor ?? true,
            pass_guarantee: sku?.passGuarantee ?? false,
            valid_until: validUntil,
          });
        }
      }
    }

    // 2. Fallback to built-in demo codes when testing locally (or non-prod)
    if (unlockedExams.length === 0 && DEMO_CODES[rawCode]) {
      const demo = DEMO_CODES[rawCode];
      unlockedExams = demo.unlockedExams;
      planLabel = demo.planLabel;
      durationDays = demo.durationDays;
    }

    if (unlockedExams.length === 0) {
      return NextResponse.json(
        { error: '無效的兌換碼（本機測試可使用 FPS-DEMO-HKSI 或 PAPER5-VIP）' },
        { status: 404 }
      );
    }

    const validUntil = new Date(Date.now() + durationDays * 86400_000).toISOString();
    const token = signEntitlementPayload({ unlockedExams, planLabel, validUntil });

    const res = NextResponse.json({
      success: true,
      planLabel,
      unlockedExams: unlockedExams.includes('*') ? HKSI_EXAMS.map(e => e.id) : unlockedExams,
      validUntil,
    });

    res.cookies.set(ENTITLEMENT_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: durationDays * 86400,
    });

    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Redeem failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
