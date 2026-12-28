import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getProductSku, HKSI_EXAMS } from '@/lib/catalog';

function verifyStripeSignature(rawBody: string, header: string, secret: string): boolean {
  const parts = Object.fromEntries(header.split(',').map(p => p.split('=')));
  const timestamp = parts.t;
  const sig = parts.v1;
  if (!timestamp || !sig) return false;
  const signedPayload = `${timestamp}.${rawBody}`;
  const expected = crypto.createHmac('sha256', secret).update(signedPayload).digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
}

export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: 'STRIPE_WEBHOOK_SECRET not configured' }, { status: 503 });
  }

  const rawBody = await req.text();
  const sigHeader = req.headers.get('stripe-signature') || '';
  if (!verifyStripeSignature(rawBody, sigHeader, secret)) {
    return NextResponse.json({ error: 'Invalid Stripe signature' }, { status: 401 });
  }

  const event = JSON.parse(rawBody);
  if (event.type !== 'checkout.session.completed') {
    return NextResponse.json({ received: true, ignored: event.type });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Supabase admin not configured' }, { status: 503 });
  }

  const session = event.data?.object || {};
  const meta = session.metadata || {};
  const userId = meta.user_id as string | undefined;
  const skuCode = String(meta.sku_code || 'single-90d');
  const targetExamId = String(meta.target_exam_id || 'hksi-p1');
  const sku = getProductSku(skuCode);

  if (!userId || !sku) {
    return NextResponse.json({ error: 'Missing metadata.user_id or sku_code' }, { status: 400 });
  }

  const { data: orderRow, error: orderErr } = await admin
    .from('orders')
    .upsert(
      {
        user_id: userId,
        provider: 'stripe',
        provider_order_id: `st_${session.id}`,
        sku_code: sku.skuCode,
        target_exam_id: sku.scopeType === 'exam' ? targetExamId : null,
        amount_cents: Number(session.amount_total || 0),
        currency: String(session.currency || 'hkd').toUpperCase(),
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
