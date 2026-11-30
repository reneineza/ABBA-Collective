import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { subscribe, unsubscribe, isSubscribed, clientIp, EMAIL_PATTERN, SUBSCRIBE_SOURCES } from '@/lib/email/subscriptions';
import { needsSecondFactor } from '@/lib/supabase/mfa';

// Newsletter consent.
//   { action: 'subscribe', email, name?, source }  anyone (rate limited per visitor)
//   { action: 'status' | 'unsubscribe' }          the signed-in customer's own address
const MAX_SIGNUPS_PER_IP_PER_HOUR = 10;
const fail = (message, status = 400) => NextResponse.json({ error: message }, { status });

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return fail('Invalid request.');
  }
  const action = body?.action || 'subscribe';

  let admin;
  try {
    admin = createAdminClient();
  } catch (err) {
    console.error(err.message);
    return fail('The newsletter is temporarily unavailable.', 503);
  }

  if (action === 'status' || action === 'unsubscribe' || (action === 'subscribe' && body.source === 'account')) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user?.email || (await needsSecondFactor(supabase))) return fail('Please sign in again.', 401);
    try {
      if (action === 'status') return NextResponse.json({ subscribed: await isSubscribed(admin, user.email) });
      if (action === 'unsubscribe') await unsubscribe(admin, user.email);
      else {
        const { data: profile } = await admin.from('profiles').select('full_name').eq('id', user.id).maybeSingle();
        await subscribe(admin, { email: user.email, fullName: profile?.full_name, userId: user.id, source: 'account', ip: clientIp(request) });
      }
      return NextResponse.json({ subscribed: action !== 'unsubscribe' });
    } catch (err) {
      console.error('Newsletter update failed:', err.message);
      return fail('Could not update your email preferences. Please try again.', 500);
    }
  }

  if (action !== 'subscribe') return fail('Unknown action.');
  const email = String(body.email || '').trim().toLowerCase().slice(0, 254);
  if (!EMAIL_PATTERN.test(email)) return fail('Please enter a valid email address.');
  const source = SUBSCRIBE_SOURCES.includes(body.source) ? body.source : 'footer';
  const fullName = String(body.name || '').trim().slice(0, 120) || null;

  const ip = clientIp(request);
  if (ip) {
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count } = await admin
      .from('newsletter_subscribers')
      .select('id', { count: 'exact', head: true })
      .eq('consent_ip', ip)
      .gte('created_at', hourAgo);
    if ((count ?? 0) >= MAX_SIGNUPS_PER_IP_PER_HOUR) return fail('Too many sign-ups from your connection. Please try again later.', 429);
  }

  try {
    await subscribe(admin, { email, fullName, source, ip });
  } catch (err) {
    console.error('Newsletter sign-up failed:', err.message);
    return fail('We could not subscribe you right now. Please try again in a moment.', 500);
  }
  // Same answer whether or not the address was already on the list
  return NextResponse.json({ subscribed: true });
}
