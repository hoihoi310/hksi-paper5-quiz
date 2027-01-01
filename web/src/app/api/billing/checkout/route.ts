import { enrolmentOpen } from '@/lib/campaign';
import { NextRequest, NextResponse } from 'next/server';
import { getProductSku } from '@/lib/catalog';

export async function POST(req: NextRequest) {
  if (enrolmentOpen) return NextResponse.json({ error: 'Checkout is paused' }, { status: 403 });
  try {
    const body = await req.json();
    const skuCode = String(body.skuCode || 'single-90d');
    const targetExamId = body.targetExamId ? String(body.targetExamId) : 'hksi-p1';
    const provider = String(body.provider || 'lemonsqueezy');
    const userEmail = body.email ? String(body.email) : undefined;
    const isProd = process.env.NODE_ENV === 'production';
    const allowDemo = !isProd || process.env.ALLOW_DEMO_CODES === 'true';

    const product = getProductSku(skuCode);
    if (!product) {
      return NextResponse.json({ error: 'Unknown product SKU' }, { status: 400 });
    }

    // Channel 1: Hong Kong Individual-Friendly Manual FPS / PayMe (0% fee, redemption code unlock)
    if (provider === 'fps') {
      const fpsId = process.env.NEXT_PUBLIC_FPS_ID || '';
      const whatsappUrl = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || '';
      return NextResponse.json({
        mode: 'fps_manual',
        skuCode: product.skuCode,
        planName: product.name['zh-Hant'],
        amountHkd: product.priceHkd,
        fpsId: fpsId || null,
        receiverName: process.env.NEXT_PUBLIC_FPS_RECEIVER || 'Quz Learning',
        whatsappUrl: whatsappUrl || null,
        referenceNote: `QUZ-${skuCode.toUpperCase()}-${targetExamId.toUpperCase()}`,
        demoCodeHint: allowDemo ? '本機測試可輸入兌換碼 FPS-DEMO-HKSI 立即體驗完整解鎖' : null,
      });
    }

    // Channel 2: Lemon Squeezy (Recommended for Individual Hong Kong Founders - Merchant of Record)
    if (provider === 'lemonsqueezy' && process.env.LEMONSQUEEZY_API_KEY && process.env.LEMONSQUEEZY_STORE_ID) {
      const variantMap: Record<string, string | undefined> = {
        'single-30d': process.env.LEMONSQUEEZY_VARIANT_SINGLE_30D,
        'single-90d': process.env.LEMONSQUEEZY_VARIANT_SINGLE_90D,
        'bundle-type6-90d': process.env.LEMONSQUEEZY_VARIANT_BUNDLE_90D,
        'all-access-365d': process.env.LEMONSQUEEZY_VARIANT_ANNUAL_PRO,
      };
      const variantId = variantMap[skuCode];
      if (!variantId) {
        return NextResponse.json({ error: `Missing Lemon Squeezy variant env for ${skuCode}` }, { status: 400 });
      }

      const lsRes = await fetch('https://api.lemonsqueezy.com/v1/checkouts', {
        method: 'POST',
        headers: {
          Accept: 'application/vnd.api+json',
          'Content-Type': 'application/vnd.api+json',
          Authorization: `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
        },
        body: JSON.stringify({
          data: {
            type: 'checkouts',
            attributes: {
              checkout_data: {
                email: userEmail,
                custom: {
                  sku_code: skuCode,
                  target_exam_id: targetExamId,
                },
              },
              product_options: {
                redirect_url: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/exams/${targetExamId}?checkout=success`,
              },
            },
            relationships: {
              store: { data: { type: 'stores', id: String(process.env.LEMONSQUEEZY_STORE_ID) } },
              variant: { data: { type: 'variants', id: String(variantId) } },
            },
          },
        }),
      });

      if (!lsRes.ok) {
        return NextResponse.json({ error: `Lemon Squeezy error: ${await lsRes.text()}` }, { status: 502 });
      }
      const lsData = await lsRes.json();
      return NextResponse.json({ mode: 'redirect', checkoutUrl: lsData?.data?.attributes?.url });
    }

    // Fallback instructions when card payment env keys are not yet configured
    return NextResponse.json({
      mode: 'setup_required',
      provider,
      skuCode: product.skuCode,
      planName: product.name['zh-Hant'],
      amountHkd: product.priceHkd,
      message: isProd
        ? '信用卡 / Apple Pay 線上收款正在開通中，現階段請使用 0% 手續費「FPS 轉數快 / PayMe 兌換」通道即時解鎖。'
        : '尚未填入 LEMONSQUEEZY_API_KEY。本機開發可改用 FPS 轉數快通道（測試碼：FPS-DEMO-HKSI）驗證完整解鎖流程。',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Checkout error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
