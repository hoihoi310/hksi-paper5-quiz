import { NextRequest, NextResponse } from 'next/server';
import {
  computeReplenishDeficit,
  generateRedemptionCode,
  verifyAdminSecret,
} from '@/lib/admin-auth';
import { getExamMeta, getProductSku } from '@/lib/catalog';
import { enforceApiRateLimit } from '@/lib/rate-limit';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export interface RedemptionCodeRow {
  code: string;
  sku_code: string;
  target_exam_id: string | null;
  batch_label: string;
  max_uses: number;
  used_count: number;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

function unauthorizedResponse(): NextResponse {
  const configured = Boolean(
    process.env.ADMIN_API_SECRET && process.env.ADMIN_API_SECRET.trim().length >= 12
  );
  return NextResponse.json(
    {
      error: configured
        ? '管理員金鑰錯誤或未授權'
        : '伺服器尚未設定 ADMIN_API_SECRET（至少 12 字元）',
    },
    { status: 401 }
  );
}

export async function GET(req: NextRequest) {
  const limited = enforceApiRateLimit(req, 'admin-codes', 60, 60_000);
  if (limited) return limited;

  if (!verifyAdminSecret(req)) {
    return unauthorizedResponse();
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: 'Supabase 尚未設定（缺少 NEXT_PUBLIC_SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY）' },
      { status: 503 }
    );
  }

  const q = (req.nextUrl.searchParams.get('q') || '').trim();
  const limitParam = Number(req.nextUrl.searchParams.get('limit') || '200');
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 500) : 200;

  let query = admin
    .from('redemption_codes')
    .select('code, sku_code, target_exam_id, batch_label, max_uses, used_count, expires_at, is_active, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (q) {
    const safeQ = q.replace(/[%_,()]/g, '');
    if (safeQ) {
      query = query.or(`code.ilike.%${safeQ}%,batch_label.ilike.%${safeQ}%`);
    }
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    codes: (data || []) as RedemptionCodeRow[],
  });
}

export async function POST(req: NextRequest) {
  const limited = enforceApiRateLimit(req, 'admin-codes', 30, 60_000);
  if (limited) return limited;

  if (!verifyAdminSecret(req)) {
    return unauthorizedResponse();
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: 'Supabase 尚未設定（缺少 NEXT_PUBLIC_SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY）' },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const mode = body.mode === 'replenish' ? 'replenish' : 'create';
    const skuCode = String(body.skuCode || '').trim();
    const sku = getProductSku(skuCode);
    if (!sku) {
      return NextResponse.json({ error: `無效的方案代碼：${skuCode || '(空)'}` }, { status: 400 });
    }

    let targetExamId: string | null = null;
    if (sku.scopeType === 'exam') {
      const requestedExam = String(body.targetExamId || '').trim();
      if (!requestedExam || !getExamMeta(requestedExam)) {
        return NextResponse.json({ error: '單科方案必須指定有效的科目（例如 hksi-p1）' }, { status: 400 });
      }
      targetExamId = requestedExam;
    }

    const defaultBatch = `${mode === 'replenish' ? 'fps-stock' : 'fps'}-${new Date().toISOString().slice(0, 7)}`;
    const batchLabel = String(body.batchLabel || defaultBatch).trim().slice(0, 80) || defaultBatch;

    let expiresAt: string | null = null;
    if (body.expiresAt) {
      const parsed = new Date(String(body.expiresAt));
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json({ error: '無效的過期日期格式' }, { status: 400 });
      }
      expiresAt = parsed.toISOString();
    }

    if (mode === 'replenish') {
      const targetStock = Math.trunc(Number(body.targetStock ?? 10));
      if (!Number.isFinite(targetStock) || targetStock < 1 || targetStock > 50) {
        return NextResponse.json({ error: '目標庫存數量須介於 1 至 50 之間' }, { status: 400 });
      }

      let stockQuery = admin
        .from('redemption_codes')
        .select('is_active, used_count, max_uses, expires_at')
        .eq('sku_code', sku.skuCode)
        .eq('is_active', true);

      if (targetExamId) {
        stockQuery = stockQuery.eq('target_exam_id', targetExamId);
      } else {
        stockQuery = stockQuery.is('target_exam_id', null);
      }

      const { data: existingRows, error: stockErr } = await stockQuery;
      if (stockErr) {
        return NextResponse.json({ error: stockErr.message }, { status: 500 });
      }

      const { currentAvailable, deficit } = computeReplenishDeficit(existingRows || [], targetStock);
      if (deficit === 0) {
        return NextResponse.json(
          {
            success: true,
            replenished: 0,
            currentAvailable,
            targetStock,
            codes: [] as RedemptionCodeRow[],
          },
          { status: 200 }
        );
      }

      const prefix = body.prefix ? String(body.prefix).trim() : 'FPS';
      const generated = new Set<string>();
      while (generated.size < deficit) {
        generated.add(generateRedemptionCode(prefix));
      }

      const rows = [...generated].map(code => ({
        code,
        sku_code: sku.skuCode,
        target_exam_id: targetExamId,
        batch_label: batchLabel,
        max_uses: 1,
        used_count: 0,
        expires_at: expiresAt,
        is_active: true,
      }));

      const { data: inserted, error: insertErr } = await admin
        .from('redemption_codes')
        .insert(rows)
        .select('code, sku_code, target_exam_id, batch_label, max_uses, used_count, expires_at, is_active, created_at');

      if (insertErr) {
        return NextResponse.json({ error: insertErr.message }, { status: 500 });
      }

      const createdRows = (inserted || []) as RedemptionCodeRow[];
      return NextResponse.json(
        {
          success: true,
          replenished: createdRows.length,
          currentAvailable: currentAvailable + createdRows.length,
          targetStock,
          codes: createdRows,
        },
        { status: 201 }
      );
    }

    const count = Math.trunc(Number(body.count ?? 1));
    if (!Number.isFinite(count) || count < 1 || count > 50) {
      return NextResponse.json({ error: '一次產生數量須介於 1 至 50 之間' }, { status: 400 });
    }

    const maxUses = Math.trunc(Number(body.maxUses ?? 1));
    if (!Number.isFinite(maxUses) || maxUses < 1 || maxUses > 1000) {
      return NextResponse.json({ error: '可用次數須介於 1 至 1000 之間' }, { status: 400 });
    }

    const customCodeRaw = body.customCode ? String(body.customCode).trim().toUpperCase() : '';
    if (customCodeRaw && count > 1) {
      return NextResponse.json({ error: '自訂兌換碼僅適用於單次產生 1 組' }, { status: 400 });
    }
    if (customCodeRaw && !/^[A-Z0-9-]{4,40}$/.test(customCodeRaw)) {
      return NextResponse.json(
        { error: '自訂兌換碼僅限 4-40 位英數字與連字號（-）' },
        { status: 400 }
      );
    }

    const prefix = body.prefix ? String(body.prefix).trim() : 'FPS';
    const generated = new Set<string>();
    if (customCodeRaw) {
      generated.add(customCodeRaw);
    } else {
      while (generated.size < count) {
        generated.add(generateRedemptionCode(prefix));
      }
    }

    const rows = [...generated].map(code => ({
      code,
      sku_code: sku.skuCode,
      target_exam_id: targetExamId,
      batch_label: batchLabel,
      max_uses: maxUses,
      used_count: 0,
      expires_at: expiresAt,
      is_active: true,
    }));

    const { data, error } = await admin
      .from('redemption_codes')
      .insert(rows)
      .select('code, sku_code, target_exam_id, batch_label, max_uses, used_count, expires_at, is_active, created_at');

    if (error) {
      const status = error.code === '23505' ? 409 : 500;
      const msg = error.code === '23505' ? '此兌換碼已存在，請更換或留空自動產生' : error.message;
      return NextResponse.json({ error: msg }, { status });
    }

    return NextResponse.json(
      { success: true, codes: (data || []) as RedemptionCodeRow[] },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Create redemption codes failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const limited = enforceApiRateLimit(req, 'admin-codes', 30, 60_000);
  if (limited) return limited;

  if (!verifyAdminSecret(req)) {
    return unauthorizedResponse();
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: 'Supabase 尚未設定（缺少 NEXT_PUBLIC_SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY）' },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const code = String(body.code || '').trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: '缺少兌換碼 code' }, { status: 400 });
    }

    const updates: Partial<Pick<RedemptionCodeRow, 'is_active' | 'batch_label' | 'max_uses'>> = {};
    if (typeof body.isActive === 'boolean') {
      updates.is_active = body.isActive;
    }
    if (typeof body.batchLabel === 'string') {
      updates.batch_label = body.batchLabel.trim().slice(0, 80);
    }
    if (body.maxUses !== undefined) {
      const maxUses = Math.trunc(Number(body.maxUses));
      if (!Number.isFinite(maxUses) || maxUses < 1 || maxUses > 1000) {
        return NextResponse.json({ error: '可用次數須介於 1 至 1000 之間' }, { status: 400 });
      }
      updates.max_uses = maxUses;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: '未提供要更新的欄位' }, { status: 400 });
    }

    const { data, error } = await admin
      .from('redemption_codes')
      .update(updates)
      .eq('code', code)
      .select('code, sku_code, target_exam_id, batch_label, max_uses, used_count, expires_at, is_active, created_at')
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: '找不到此兌換碼' }, { status: 404 });
    }

    return NextResponse.json({ success: true, code: data as RedemptionCodeRow });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Update redemption code failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
