import { NextRequest, NextResponse } from 'next/server';
import { ENTITLEMENT_COOKIE, signEntitlementPayload } from '@/lib/entitlements';
import { enforceApiRateLimit } from '@/lib/rate-limit';
import { getRequestUser, getSupabaseAdmin } from '@/lib/supabase-admin';
import { getProductSku, HKSI_EXAMS } from '@/lib/catalog';

const DEMO_CODES: Record<string, { unlockedExams: string[]; planLabel: string; durationDays: number }> = {
  'FPS-DEMO-HKSI': {
    unlockedExams: ['*'],
    planLabel: 'HKSI 全站 8 科 Pro（本機展示碼）',
    durationDays: 90,
  },
  'PAPER1-VIP': {
    unlockedExams: ['hksi-p1'],
    planLabel: 'HKSI Paper 1 90 天安心 Pass（本機展示碼）',
    durationDays: 90,
  },
};

export async function POST(req: NextRequest) {
  // Brute-force & scraping protection on redemption code endpoint (max 10 tries / minute / IP)
  const limited = enforceApiRateLimit(req, 'billing-redeem', 10, 60_000);
  if (limited) return limited;

  try {
    const body = await req.json();
    const rawCode = String(body.code || '').trim().toUpperCase();
    const userId = (await getRequestUser(req))?.id ?? null;
    if (body.userId && body.userId !== userId) {
      return NextResponse.json({ error: '請重新登入後再兌換' }, { status: 401 });
    }

    if (!rawCode) {
      return NextResponse.json({ error: '請輸入兌換碼' }, { status: 400 });
    }

    let unlockedExams: string[] = [];
    let planLabel = '';
    let durationDays = 90;

    // 1. Check Supabase redemption_codes with optimistic concurrency guard (INV-03)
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

        // Atomic Compare-And-Swap increment so two concurrent requests cannot double-redeem a 1-use code
        const { data: updatedRows, error: casErr } = await admin
          .from('redemption_codes')
          .update({ used_count: codeRow.used_count + 1 })
          .eq('code', rawCode)
          .eq('used_count', codeRow.used_count)
          .lt('used_count', codeRow.max_uses)
          .select('code');

        if (casErr || !updatedRows || updatedRows.length === 0) {
          return NextResponse.json({ error: '此兌換碼已被使用，請勿重複提交' }, { status: 409 });
        }

        const sku = getProductSku(codeRow.sku_code);
        durationDays = sku?.durationDays ?? 90;
        planLabel = sku?.name['zh-Hant'] ?? '已解鎖付費 Pass';
        unlockedExams =
          sku?.scopeType === 'all'
            ? ['*']
            : sku?.scopeType === 'bundle'
              ? sku.scopeExams
              : [codeRow.target_exam_id || 'hksi-p1'];

        if (userId) {
          const validUntil = new Date(Date.now() + durationDays * 86400_000).toISOString();
          const { data: orderRow } = await admin
            .from('orders')
            .upsert(
              {
                user_id: userId,
                provider: 'fps_manual',
                provider_order_id: `code_${rawCode}_${userId}`,
                sku_code: codeRow.sku_code,
                target_exam_id: codeRow.target_exam_id || 'hksi-p1',
                amount_cents: (sku?.priceHkd ?? 298) * 100,
                currency: 'HKD',
                status: 'paid',
                paid_at: new Date().toISOString(),
              },
              { onConflict: 'provider_order_id' }
            )
            .select('id')
            .maybeSingle();

          await admin.from('user_entitlements').upsert(
            {
              user_id: userId,
              scope_type: sku?.scopeType || 'exam',
              scope_exams: unlockedExams.includes('*') ? HKSI_EXAMS.map(e => e.id) : unlockedExams,
              includes_ai_tutor: false,
              pass_guarantee: sku?.passGuarantee ?? false,
              valid_until: validUntil,
              source_order_id: orderRow?.id ?? null,
            },
            { onConflict: 'source_order_id' }
          );
        }
      }
    }

    // 2. Demo codes are STRICTLY blocked in production unless explicitly overridden
    const allowDemoCodes =
      process.env.NODE_ENV !== 'production' || process.env.ALLOW_DEMO_CODES === 'true';

    if (unlockedExams.length === 0 && allowDemoCodes && DEMO_CODES[rawCode]) {
      const demo = DEMO_CODES[rawCode];
      unlockedExams = demo.unlockedExams;
      planLabel = demo.planLabel;
      durationDays = demo.durationDays;
    }

    if (unlockedExams.length === 0) {
      return NextResponse.json(
        { error: '無效或已失效的兌換碼' },
        { status: 404 }
      );
    }

    const validUntil = new Date(Date.now() + durationDays * 86400_000).toISOString();
    const token = signEntitlementPayload({ ownerId: userId, unlockedExams, planLabel, validUntil });

    const res = NextResponse.json({
      success: true,
      planLabel,
      unlockedExams: unlockedExams.includes('*') ? HKSI_EXAMS.map(e => e.id) : unlockedExams,
      validUntil,
    });

    if (!userId) res.cookies.delete('quz_signed_out');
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
