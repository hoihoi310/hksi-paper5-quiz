import { NextResponse } from 'next/server';
import { studyAccess } from '@/lib/entitlements';
import { getRequestUser } from '@/lib/supabase-admin';

export async function GET(req: Request) {
  return NextResponse.json(await studyAccess(await getRequestUser(req)), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
