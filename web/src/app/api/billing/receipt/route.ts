import { NextRequest, NextResponse } from 'next/server';
import { getActiveEntitlements } from '@/lib/entitlements';
import { enforceApiRateLimit } from '@/lib/rate-limit';
import {
  createOrGetReceipt,
  getReceiptForOwner,
  listReceiptsForOwner,
  RECEIPT_OWNER_COOKIE,
  resolveCurrentOwnerId,
  updateReceiptTitleOnce,
} from '@/lib/receipts';

export async function GET(req: NextRequest) {
  const limited = enforceApiRateLimit(req, 'receipt-read', 30, 60_000);
  if (limited) return limited;

  const receiptId = req.nextUrl.searchParams.get('id');
  const { ownerId } = await resolveCurrentOwnerId();

  if (receiptId) {
    try {
      const receipt = getReceiptForOwner(receiptId, ownerId);
      return NextResponse.json({ receipt });
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'FORBIDDEN_RECEIPT_ACCESS') {
        return NextResponse.json({ error: '無權存取他人報銷收據' }, { status: 403 });
      }
      return NextResponse.json({ error: '找不到該筆收據' }, { status: 404 });
    }
  }

  return NextResponse.json({ receipts: listReceiptsForOwner(ownerId) });
}

export async function POST(req: NextRequest) {
  const limited = enforceApiRateLimit(req, 'receipt-write', 15, 60_000);
  if (limited) return limited;

  try {
    const ent = await getActiveEntitlements();
    if (!ent.hasAllAccess && ent.unlockedExams.length === 0) {
      return NextResponse.json(
        { error: '請先開通付費 Pass 或兌換碼後方可開立正式報銷收據' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const companyTitle = String(body.companyTitle || '').trim();
    const candidateName = String(body.candidateName || '').trim();
    const orderRef = String(body.orderRef || `PASS-${ent.validUntil?.slice(0, 10) || 'ACTIVE'}`).trim();
    const amountHkd = Number(body.amountHkd || (ent.hasAllAccess ? 788 : 298));

    if (!candidateName) {
      return NextResponse.json({ error: '請填寫考生姓名（Candidate Name）' }, { status: 400 });
    }

    const { ownerId, setCookieToken } = await resolveCurrentOwnerId();
    const receipt = await createOrGetReceipt({
      ownerId,
      orderRef,
      companyTitle,
      candidateName,
      itemDescription: `${ent.planLabel} — HKSI Licensing Exam Preparation Access Pass`,
      amountHkd,
    });

    const res = NextResponse.json({ receipt });
    if (setCookieToken) {
      res.cookies.set(RECEIPT_OWNER_COOKIE, setCookieToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 365 * 86400,
      });
    }
    return res;
  } catch (err) {
    const code = err instanceof Error ? err.message : 'Receipt creation failed';
    if (code === 'FORBIDDEN_RECEIPT_ACCESS') {
      return NextResponse.json({ error: '無權存取他人訂單收據' }, { status: 403 });
    }
    return NextResponse.json({ error: code }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const limited = enforceApiRateLimit(req, 'receipt-write', 15, 60_000);
  if (limited) return limited;

  try {
    const body = await req.json();
    const receiptId = String(body.receiptId || '').trim();
    const companyTitle = String(body.companyTitle || '').trim();
    const candidateName = String(body.candidateName || '').trim();

    if (!receiptId || !candidateName) {
      return NextResponse.json({ error: '缺少收據編號或考生姓名' }, { status: 400 });
    }

    const { ownerId } = await resolveCurrentOwnerId();
    const updated = updateReceiptTitleOnce({
      receiptId,
      ownerId,
      companyTitle,
      candidateName,
    });

    return NextResponse.json({ receipt: updated });
  } catch (err) {
    const code = err instanceof Error ? err.message : 'Update failed';
    if (code === 'FORBIDDEN_RECEIPT_ACCESS') {
      return NextResponse.json({ error: '無權修改他人報銷收據' }, { status: 403 });
    }
    if (code === 'RECEIPT_EDIT_LIMIT_REACHED') {
      return NextResponse.json({ error: '報銷收據抬頭僅限修訂 1 次，目前已鎖定' }, { status: 409 });
    }
    return NextResponse.json({ error: '找不到收據' }, { status: 404 });
  }
}
