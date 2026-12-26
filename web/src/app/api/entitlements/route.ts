import { NextResponse } from 'next/server';
import { getActiveEntitlements } from '@/lib/entitlements';

export async function GET() {
  const entitlements = await getActiveEntitlements();
  return NextResponse.json(entitlements);
}
