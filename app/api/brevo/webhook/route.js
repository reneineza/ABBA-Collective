import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/admin';

// Brevo → ABBA: when someone unsubscribes from a campaign, marks it as spam or their
// address bounces permanently, mark them unsubscribed here too. Brevo itself already
// stops emailing them; this keeps the subscriber list and audience counts accurate.
// Set up in Brevo → Settings → Webhooks (marketing), using the URL on the Email Marketing
// page (it contains BREVO_WEBHOOK_SECRET).
const STOP_EVENTS = ['unsubscribe', 'unsubscribed', 'spam', 'hard_bounce', 'hardBounce'];

function validToken(token) {
  const secret = process.env.BREVO_WEBHOOK_SECRET;
  if (!secret || !token) return false;
  const a = Buffer.from(String(token));
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request) {
  if (!validToken(new URL(request.url).searchParams.get('token'))) {
    return NextResponse.json({ error: 'Not allowed' }, { status: 401 });
  }
  let payload;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }
  const events = Array.isArray(payload) ? payload : [payload];
  const emails = events
    .filter((e) => STOP_EVENTS.includes(e?.event) && typeof e.email === 'string')
    .map((e) => e.email.trim().toLowerCase());

  if (emails.length) {
    const { error } = await createAdminClient()
      .from('newsletter_subscribers')
      .update({ unsubscribed_at: new Date().toISOString() })
      .in('email', emails.slice(0, 500))
      .is('unsubscribed_at', null);
    if (error) {
      console.error('Brevo webhook update failed:', error.message);
      return NextResponse.json({ error: 'Update failed' }, { status: 500 });
    }
  }
  return NextResponse.json({ ok: true, updated: emails.length });
}
