import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { getServerSigningSecret } from './entitlements';
import { getSupabaseAdmin } from './supabase-admin';

export const RECEIPT_OWNER_COOKIE = 'quz_receipt_owner';

export interface ReceiptRecord {
  id: string;
  receiptNumber: string;
  orderRef: string;
  ownerId: string; // Authenticated Supabase user_id OR cryptographic guest owner ID
  sellerName: string;
  companyTitle: string;
  candidateName: string;
  itemDescription: string;
  amountHkd: number;
  currency: 'HKD';
  editCount: number; // Max 1 edit allowed per V1.5 spec
  verificationCode: string;
  issuedAt: string;
  updatedAt: string;
}

const globalForReceipts = globalThis as unknown as {
  __quzReceiptsStore?: Map<string, ReceiptRecord>;
  __quzReceiptSeq?: number;
};

function getMemoryReceipts(): Map<string, ReceiptRecord> {
  if (!globalForReceipts.__quzReceiptsStore) {
    globalForReceipts.__quzReceiptsStore = new Map();
  }
  return globalForReceipts.__quzReceiptsStore;
}

function nextReceiptSequence(): number {
  globalForReceipts.__quzReceiptSeq = (globalForReceipts.__quzReceiptSeq ?? 1000) + 1;
  return globalForReceipts.__quzReceiptSeq;
}

export function getSellerBrandName(): string {
  return (process.env.RECEIPT_SELLER_NAME || 'Quz Learning').trim();
}

export function signOwnerId(ownerId: string): string {
  const sig = crypto
    .createHmac('sha256', getServerSigningSecret())
    .update(`receipt-owner:${ownerId}`)
    .digest('base64url');
  return `${ownerId}.${sig}`;
}

export function verifyOwnerToken(token: string | undefined): string | null {
  if (!token || !token.includes('.')) return null;
  const [ownerId, sig] = token.split('.');
  if (!ownerId || !sig) return null;
  const expected = crypto
    .createHmac('sha256', getServerSigningSecret())
    .update(`receipt-owner:${ownerId}`)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return ownerId;
}

export async function resolveCurrentOwnerId(explicitUserId?: string | null): Promise<{
  ownerId: string;
  setCookieToken?: string;
}> {
  if (explicitUserId && explicitUserId.trim()) {
    return { ownerId: `user:${explicitUserId.trim()}` };
  }
  const cookieStore = await cookies();
  const raw = cookieStore.get(RECEIPT_OWNER_COOKIE)?.value;
  const verified = verifyOwnerToken(raw);
  if (verified) {
    return { ownerId: verified };
  }
  const freshOwner = `guest:${crypto.randomUUID()}`;
  return {
    ownerId: freshOwner,
    setCookieToken: signOwnerId(freshOwner),
  };
}

function buildReceiptNumber(): string {
  const hkDate = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10).replace(/-/g, '');
  return `INV-HK-${hkDate}-${nextReceiptSequence()}`;
}

export async function createOrGetReceipt(params: {
  ownerId: string;
  orderRef: string;
  companyTitle: string;
  candidateName: string;
  itemDescription: string;
  amountHkd: number;
}): Promise<ReceiptRecord> {
  const store = getMemoryReceipts();

  // Check if owner already generated a receipt for this orderRef
  for (const rec of store.values()) {
    if (rec.orderRef === params.orderRef) {
      if (rec.ownerId !== params.ownerId) {
        throw new Error('FORBIDDEN_RECEIPT_ACCESS');
      }
      return rec;
    }
  }

  const now = new Date().toISOString();
  const id = `rcpt_${crypto.randomUUID()}`;
  const verificationCode = crypto
    .createHmac('sha256', getServerSigningSecret())
    .update(`${id}:${params.orderRef}:${now}`)
    .digest('hex')
    .slice(0, 12)
    .toUpperCase();

  const record: ReceiptRecord = {
    id,
    receiptNumber: buildReceiptNumber(),
    orderRef: params.orderRef,
    ownerId: params.ownerId,
    sellerName: getSellerBrandName(),
    companyTitle: params.companyTitle.trim().slice(0, 120),
    candidateName: params.candidateName.trim().slice(0, 80),
    itemDescription: params.itemDescription.trim().slice(0, 160),
    amountHkd: params.amountHkd,
    currency: 'HKD',
    editCount: 0,
    verificationCode,
    issuedAt: now,
    updatedAt: now,
  };

  store.set(id, record);

  // Best-effort sync to Supabase `receipts` when UUID user & order exist
  const admin = getSupabaseAdmin();
  if (admin && params.ownerId.startsWith('user:') && /^[0-9a-f-]{36}$/i.test(params.orderRef)) {
    const userId = params.ownerId.slice(5);
    await admin.from('receipts').upsert(
      {
        order_id: params.orderRef,
        user_id: userId,
        receipt_number: record.receiptNumber,
        seller_name: record.sellerName,
        company_title: record.companyTitle,
        candidate_name: record.candidateName,
        item_description: record.itemDescription,
        amount_cents: Math.round(record.amountHkd * 100),
        currency: 'HKD',
        edit_count: 0,
        verification_code: record.verificationCode,
      },
      { onConflict: 'order_id' }
    );
  }

  return record;
}

export function getReceiptForOwner(receiptId: string, ownerId: string): ReceiptRecord {
  const rec = getMemoryReceipts().get(receiptId);
  if (!rec) {
    throw new Error('RECEIPT_NOT_FOUND');
  }
  if (rec.ownerId !== ownerId) {
    throw new Error('FORBIDDEN_RECEIPT_ACCESS');
  }
  return rec;
}

export function listReceiptsForOwner(ownerId: string): ReceiptRecord[] {
  const list: ReceiptRecord[] = [];
  for (const rec of getMemoryReceipts().values()) {
    if (rec.ownerId === ownerId) list.push(rec);
  }
  return list.sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
}

export function updateReceiptTitleOnce(params: {
  receiptId: string;
  ownerId: string;
  companyTitle: string;
  candidateName: string;
}): ReceiptRecord {
  const rec = getReceiptForOwner(params.receiptId, params.ownerId);
  if (rec.editCount >= 1) {
    throw new Error('RECEIPT_EDIT_LIMIT_REACHED');
  }

  rec.companyTitle = params.companyTitle.trim().slice(0, 120);
  rec.candidateName = params.candidateName.trim().slice(0, 80);
  rec.editCount += 1;
  rec.updatedAt = new Date().toISOString();
  getMemoryReceipts().set(rec.id, rec);
  return rec;
}

export function clearReceiptsForTests(): void {
  getMemoryReceipts().clear();
}
