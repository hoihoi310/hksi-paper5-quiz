import { NextRequest, NextResponse } from 'next/server';
import { getProductSku } from '@/lib/catalog';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const skuCode = String(body.skuCode || 'single-90d');
    const targetExamId = body.targetExamId ? String(body.targetExamId) : 'hksi-p5';
    const provider = String(body.provider || 'lemonsqueezy');
    const userEmail = body.email ? String(body.email) : undefined;

    const product = getProductSku(skuCode);
    if (!product) {
      return NextResponse.json({ error: 'Unknown product SKU' }, { status: 400 });
    }

    // Channel 1: Hong Kong Individual-Friendly Manual FPS / PayMe (0% fee, redemption code unlock)
    if (provider === 'fps') {
      return NextResponse.json({
        mode: 'fps_manual',
        skuCode: product.skuCode,
        amountHkd: product.priceHkd,
        fpsId: process.env.NEXT_PUBLIC_FPS_ID || '168888888 (請於 .env 設定)',
        receiverName: process.env.NEXT_PUBLIC_FPS_RECEIVER || 'Quz HKSI Prep',
        whatsappUrl: process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || 'https://wa.me/85200000000',
        referenceNote: `QUZ-${skuCode.toUpperCase()}-${targetExamId.toUpperCase()}`,
        demoCodeHint: '本機測試可輸入兌換碼 FPS-DEMO-HKSI 立即體驗完整解鎖',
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

    // Fallback instructions when payment env keys are not yet populated in local dev
    return NextResponse.json({
      mode: 'setup_required',
      provider,
      skuCode: product.skuCode,
      amountHkd: product.priceHkd,
      message:
        '尚未填入 LEMONSQUEEZY_API_KEY 或 STRIPE_SECRET_KEY。你可以立即使用 FPS 兌換碼通道（測試碼：FPS-DEMO-HKSI）驗證完整解鎖流程，或在 .env.local 填入 Lemon Squeezy 個人帳戶密鑰啟用線上刷卡收款。',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Checkout error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
