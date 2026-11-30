import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendMessageAlert } from '@/lib/email/emailService';
import { clientIp, EMAIL_PATTERN } from '@/lib/email/subscriptions';

// Contact form and ambassador applications: saved to the Messages inbox in the admin panel
// and emailed to the shop (replying answers the sender). Nothing is emailed to the address
// typed in the form, so the form can't be used to send email to strangers.
const MAX_MESSAGES_PER_IP_PER_HOUR = 5;
const fail = (message, status = 400) => NextResponse.json({ error: message }, { status });
const text = (value, max) => String(value || '').trim().slice(0, max);

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return fail('Invalid request.');
  }
  // Hidden field that people never fill in; bots often do
  if (body?.website) return NextResponse.json({ ok: true });

  const kind = body?.kind === 'ambassador' ? 'ambassador' : 'contact';
  const message = {
    kind,
    name: text(body.name, 120),
    email: text(body.email, 254).toLowerCase(),
    phone: text(body.phone, 40) || null,
    subject: text(body.subject, 200) || null,
    message: text(body.message, 5000) || null,
    social_handle: text(body.socialHandle, 200) || null,
  };
  if (!message.name) return fail('Please enter your name.');
  if (!EMAIL_PATTERN.test(message.email)) return fail('Please enter a valid email address.');
  if (kind === 'contact' && !message.message) return fail('Please write your message.');

  let admin;
  try {
    admin = createAdminClient();
  } catch (err) {
    console.error(err.message);
    return fail('Messages are temporarily unavailable. Please contact us by phone or WhatsApp.', 503);
  }

  const ip = clientIp(request);
  if (ip) {
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count } = await admin.from('contact_messages').select('id', { count: 'exact', head: true }).eq('client_ip', ip).gte('created_at', hourAgo);
    if ((count ?? 0) >= MAX_MESSAGES_PER_IP_PER_HOUR) return fail('Too many messages in a short time. Please try again later or call us.', 429);
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: saved, error } = await admin
    .from('contact_messages')
    .insert({ ...message, user_id: user?.id ?? null, client_ip: ip })
    .select('*')
    .single();
  if (error) {
    console.error('Saving message failed:', error.message);
    return fail('We could not send your message. Please try again or contact us by phone.', 500);
  }

  await sendMessageAlert({ admin, message: saved, origin: new URL(request.url).origin });
  return NextResponse.json({ ok: true });
}
