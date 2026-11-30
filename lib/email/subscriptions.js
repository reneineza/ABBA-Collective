// Newsletter consent, kept in public.newsletter_subscribers and mirrored to Brevo.
// Server only: called with the secret-key Supabase client.
import { brevoConfigured, upsertContact, unsubscribeContact } from '@/lib/email/brevo';

export const SUBSCRIBE_SOURCES = ['footer', 'signup', 'checkout', 'account'];
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Brevo list for the newsletter, created by "Set up Brevo" on the Email Marketing page
export async function newsletterListId(admin) {
  const { data } = await admin.from('site_settings').select('value').eq('key', 'brevo').maybeSingle();
  return data?.value?.list_id || null;
}

async function syncToBrevo(admin, { email, fullName, source }) {
  if (!brevoConfigured()) return;
  const listId = await newsletterListId(admin);
  if (!listId) return;
  const [first, ...rest] = String(fullName || '').trim().split(/\s+/);
  const attributes = { SOURCE: source };
  if (first) attributes.FIRSTNAME = first;
  if (rest.length) attributes.LASTNAME = rest.join(' ');
  try {
    await upsertContact({ email, attributes, listIds: [listId] });
    await admin.from('newsletter_subscribers').update({ brevo_synced_at: new Date().toISOString() }).eq('email', email);
  } catch (err) {
    console.error('Brevo contact sync failed:', err.message);
  }
}

// Records consent (or renews it after an unsubscribe) and adds the contact in Brevo
export async function subscribe(admin, { email, fullName, userId, source, ip }) {
  const address = String(email).trim().toLowerCase();
  const { data: existing } = await admin
    .from('newsletter_subscribers')
    .select('id, full_name, user_id, unsubscribed_at')
    .eq('email', address)
    .maybeSingle();

  if (existing) {
    const changes = {};
    if (existing.unsubscribed_at) Object.assign(changes, { unsubscribed_at: null, created_at: new Date().toISOString(), source, consent_ip: ip });
    if (!existing.full_name && fullName) changes.full_name = fullName;
    if (!existing.user_id && userId) changes.user_id = userId;
    if (Object.keys(changes).length) {
      const { error } = await admin.from('newsletter_subscribers').update(changes).eq('id', existing.id);
      if (error) throw new Error(error.message);
    }
  } else {
    const { error } = await admin
      .from('newsletter_subscribers')
      .insert({ email: address, full_name: fullName || null, user_id: userId || null, source, consent_ip: ip });
    if (error && error.code !== '23505') throw new Error(error.message);
  }
  await syncToBrevo(admin, { email: address, fullName: fullName || existing?.full_name, source });
}

export async function unsubscribe(admin, email) {
  const address = String(email).trim().toLowerCase();
  const { error } = await admin
    .from('newsletter_subscribers')
    .update({ unsubscribed_at: new Date().toISOString() })
    .eq('email', address)
    .is('unsubscribed_at', null);
  if (error) throw new Error(error.message);
  if (brevoConfigured()) {
    try {
      const listId = await newsletterListId(admin);
      await unsubscribeContact(address, listId ? [listId] : []);
    } catch (err) {
      console.error('Brevo unsubscribe failed:', err.message);
    }
  }
}

export async function isSubscribed(admin, email) {
  const { data } = await admin
    .from('newsletter_subscribers')
    .select('unsubscribed_at')
    .eq('email', String(email).trim().toLowerCase())
    .maybeSingle();
  return Boolean(data && !data.unsubscribed_at);
}

// Vercel puts the visitor's address first in x-forwarded-for
export function clientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for');
  return (forwarded ? forwarded.split(',')[0] : request.headers.get('x-real-ip') || '').trim().slice(0, 64) || null;
}
