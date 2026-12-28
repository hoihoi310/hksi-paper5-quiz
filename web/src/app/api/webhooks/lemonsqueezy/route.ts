import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getProductSku, HKSI_EXAMS } from '@/lib/catalog';

export async function POST(req: NextRequest) {
  const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: 'LEMONSQUEEZY_WEBHOOK_SECRET not configured' }, { status: 503 });
  }

  const rawBody = await req.text();
  const signature = req.headers.get('x-signature') || '';
  const digest = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

  const sigBuf = Buffer.from(signature, 'utf8');
  const digBuf = Buffer.from(digest, 'utf8');
  if (sigBuf.length !== digBuf.length || !crypto.timingSafeEqual(sigBuf, digBuf)) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
  }

  const event = JSON.parse(rawBody);
  const eventName = event?.meta?.event_name;
  if (eventName !== 'order_created') {
    return NextResponse.json({ received: true, ignored: eventName });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Supabase admin not configured' }, { status: 503 });
  }

  const custom = event?.meta?.custom_data || {};
  const userId = custom.user_id as string | undefined;
  const skuCode = String(custom.sku_code || 'single-90d');
  const targetExamId = String(custom.target_exam_id || 'hksi-p1');
  const orderId = String(event?.data?.id || '');
  const totalCents = Number(event?.data?.attributes?.total || 0);
  const currency = String(event?.data?.attributes?.currency || 'HKD');
  const sku = getProductSku(skuCode);

  if (!userId || !sku) {
    return NextResponse.json({ error: 'Missing user_id or unknown sku_code in custom_data' }, { status: 400 });
  }

  // Idempotent order insert
  const { data: orderRow, error: orderErr } = await admin
    .from('orders')
    .upsert(
      {
        user_id: userId,
        provider: 'lemonsqueezy',
        provider_order_id: `ls_${orderId}`,
        sku_code: sku.skuCode,
        target_exam_id: sku.scopeType === 'exam' ? targetExamId : null,
        amount_cents: totalCents,
        currency,
        status: 'paid',
        paid_at: new Date().toISOString(),
      },
      { onConflict: 'provider_order_id' }
    )
    .select('id')
    .single();

  if (orderErr) {
    return NextResponse.json({ error: orderErr.message }, { status: 500 });
  }

  const scopeExams =
    sku.scopeType === 'all'
      ? HKSI_EXAMS.map(e => e.id)
      : sku.scopeType === 'bundle'
        ? sku.scopeExams
        : [targetExamId];

  // Idempotent entitlement grant keyed by source_order_id (INV-03: webhook replay must not duplicate)
  const { data: existingEnt } = await admin
    .from('user_entitlements')
    .select('id, valid_until')
    .eq('source_order_id', orderRow.id)
    .maybeSingle();

  if (existingEnt) {
    return NextResponse.json({
      received: true,
      idempotentReplay: true,
      granted: scopeExams,
      validUntil: existingEnt.valid_until,
    });
  }

  const validUntil = new Date(Date.now() + sku.durationDays * 86400_000).toISOString();
  await admin.from('user_entitlements').insert({
    user_id: userId,
    scope_type: sku.scopeType,
    scope_exams: scopeExams,
    includes_ai_tutor: false,
    pass_guarantee: sku.passGuarantee,
    valid_until: validUntil,
    source_order_id: orderRow.id,
  });

  return NextResponse.json({ received: true, granted: scopeExams, validUntil });
}
