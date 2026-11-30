import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { expireUnpaidOrders } from '@/lib/email/emailService';

// Daily housekeeping, run by Vercel Cron (vercel.json): cancels orders left unpaid for
// 24 hours, returns their stock and emails those customers. Checkout also does this, but
// in a quiet week nobody checks out. Vercel calls it with "Authorization: Bearer CRON_SECRET".
export const maxDuration = 60;

function authorized(request) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get('authorization') || '';
  if (!secret) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request) {
  if (!authorized(request)) return NextResponse.json({ error: 'Not allowed' }, { status: 401 });
  const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
  try {
    const orders = await expireUnpaidOrders({ admin: createAdminClient(), origin });
    return NextResponse.json({ ok: true, orders });
  } catch (err) {
    console.error('Daily job failed:', err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
