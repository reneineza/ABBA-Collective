import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  brevoConfigured,
  sender,
  getAccount,
  setUpAccount,
  importContacts,
  createList,
  createCampaign,
  sendCampaignNow,
  campaignStats,
  sendEmail,
  sendingAllowance,
} from '@/lib/email/brevo';
import { buildAudience, loadAudienceData, EMPTY_FILTERS } from '@/lib/email/audience';
import { campaignEmail } from '@/lib/email/templates';
import { EMAIL_PATTERN } from '@/lib/email/subscriptions';

// Email marketing for the admin panel. Viewing needs newsletter.manage; setting up Brevo,
// test emails and sending campaigns need campaigns.send. Every action re-checks the
// signed-in user's permission in the database.
export const maxDuration = 60; // contact imports can take a few seconds

const fail = (message, status = 400) => NextResponse.json({ error: message }, { status });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SEND_ACTIONS = ['setup', 'test', 'send'];
// Emails kept back from campaigns for order and account emails (same Brevo allowance)
const RESERVED_FOR_ORDERS = 50;

async function campaignAllowance() {
  try {
    const left = await sendingAllowance();
    return left === null ? null : Math.max(0, left - RESERVED_FOR_ORDERS);
  } catch {
    return null; // unknown: don't block, Brevo will refuse if over its limit
  }
}

function cleanFilters(input = {}) {
  const f = { ...EMPTY_FILTERS };
  if (['all', 'customers', 'non_customers'].includes(input.who)) f.who = input.who;
  if (Array.isArray(input.districts)) f.districts = input.districts.filter((d) => typeof d === 'string').slice(0, 30).map((d) => d.slice(0, 40));
  for (const key of ['collectionId', 'categoryId', 'productId']) if (UUID.test(input[key] || '')) f[key] = input[key];
  for (const key of ['minSpent', 'orderedWithinDays', 'notOrderedForDays']) {
    const n = Number(input[key]);
    if (input[key] !== '' && input[key] != null && Number.isFinite(n) && n > 0) f[key] = n;
  }
  return f;
}

function cleanCampaign(input = {}) {
  const text = (v, max) => String(v || '').trim().slice(0, max);
  const c = {
    name: text(input.name, 100),
    subject: text(input.subject, 150),
    previewText: text(input.previewText, 150),
    heading: text(input.heading, 150),
    body: text(input.body, 10000),
    imageUrl: text(input.imageUrl, 1000),
    buttonText: text(input.buttonText, 40),
    buttonUrl: text(input.buttonUrl, 1000),
  };
  if (!c.subject) return { error: 'Add a subject line.' };
  if (!c.body) return { error: 'Write the message.' };
  if (c.imageUrl && !/^https:\/\//i.test(c.imageUrl)) return { error: 'The image link must start with https://' };
  if (c.buttonUrl && !/^https:\/\//i.test(c.buttonUrl)) return { error: 'The button link must start with https://' };
  if (c.buttonText && !c.buttonUrl) return { error: 'Add a link for the button, or remove the button text.' };
  c.name ||= c.subject;
  return { campaign: c };
}

async function saveBrevoSettings(admin, value) {
  const { error } = await admin.from('site_settings').upsert({ key: 'brevo', value, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

async function brevoSettings(admin) {
  const { data } = await admin.from('site_settings').select('value').eq('key', 'brevo').maybeSingle();
  return data?.value || {};
}

// Marks contacts as synced to Brevo, in chunks to keep URLs short
async function markSynced(admin, emails) {
  const now = new Date().toISOString();
  for (let i = 0; i < emails.length; i += 100) {
    await admin.from('newsletter_subscribers').update({ brevo_synced_at: now }).in('email', emails.slice(i, i + 100));
  }
}

export async function POST(request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail('Please sign in again.', 401);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail('Invalid request.');
  }
  const action = body?.action;
  const permission = SEND_ACTIONS.includes(action) ? 'campaigns.send' : 'newsletter.manage';
  const { data: allowed } = await supabase.rpc('has_permission', { perm: permission });
  if (!allowed) return fail('You do not have permission to do this.', 403);

  let admin;
  try {
    admin = createAdminClient();
  } catch (err) {
    return fail(err.message, 500);
  }
  const configured = brevoConfigured();
  const settings = await brevoSettings(admin);

  try {
    if (action === 'status') {
      const [active, unsubscribed, notSynced] = await Promise.all([
        admin.from('newsletter_subscribers').select('id', { count: 'exact', head: true }).is('unsubscribed_at', null),
        admin.from('newsletter_subscribers').select('id', { count: 'exact', head: true }).not('unsubscribed_at', 'is', null),
        admin.from('newsletter_subscribers').select('id', { count: 'exact', head: true }).is('unsubscribed_at', null).is('brevo_synced_at', null),
      ]);
      let account = null;
      let accountError = null;
      if (configured) {
        try {
          const a = await getAccount();
          account = { email: a.email, company: a.companyName, plan: a.plan?.map((p) => p.type).join(', ') };
        } catch (err) {
          accountError = err.message;
        }
      }
      const { data: isOwner } = await supabase.rpc('is_admin');
      const origin = new URL(request.url).origin;
      return NextResponse.json({
        configured,
        missing: ['BREVO_API_KEY', 'BREVO_SENDER_EMAIL', 'BREVO_WEBHOOK_SECRET'].filter((k) => !process.env[k]),
        account,
        accountError,
        sender: configured ? sender() : null,
        listId: settings.list_id || null,
        counts: { active: active.count ?? 0, unsubscribed: unsubscribed.count ?? 0, notSynced: notSynced.count ?? 0 },
        // The webhook link contains the secret, so only the owner sees it
        webhookUrl: isOwner && process.env.BREVO_WEBHOOK_SECRET
          ? `${origin}/api/brevo/webhook?token=${encodeURIComponent(process.env.BREVO_WEBHOOK_SECRET)}`
          : null,
      });
    }

    if (action === 'campaigns') {
      const { data: rows, error } = await admin
        .from('email_campaigns')
        .select('*, sent_by:profiles (full_name, email)')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw new Error(error.message);
      let stats = {};
      if (configured && rows.some((r) => r.brevo_campaign_id)) {
        try {
          stats = await campaignStats();
        } catch (err) {
          console.error('Brevo statistics failed:', err.message);
        }
      }
      return NextResponse.json({ campaigns: rows.map((r) => ({ ...r, stats: stats[r.brevo_campaign_id] || null })) });
    }

    if (action === 'audience') {
      const contacts = buildAudience(await loadAudienceData(admin), cleanFilters(body.filters));
      const allowance = configured ? await campaignAllowance() : null;
      return NextResponse.json({ count: contacts.length, sample: contacts.slice(0, 5).map((c) => c.email), allowance, reserved: RESERVED_FOR_ORDERS });
    }

    if (!configured) return fail('Brevo is not connected yet. See the Brevo Setup tab.', 409);

    if (action === 'setup') {
      const { folderId, listId } = await setUpAccount();
      await saveBrevoSettings(admin, { ...settings, folder_id: folderId, list_id: listId });
      return NextResponse.json({ listId });
    }

    if (action === 'sync') {
      if (!settings.list_id) return fail('Set up Brevo first (Brevo Setup tab).', 409);
      const contacts = buildAudience(await loadAudienceData(admin), EMPTY_FILTERS);
      if (contacts.length === 0) return NextResponse.json({ synced: 0, finished: true });
      const result = await importContacts(contacts, [settings.list_id]);
      await markSynced(admin, contacts.map((c) => c.email));
      return NextResponse.json({ synced: contacts.length, finished: result.finished });
    }

    if (action === 'test') {
      const { campaign, error } = cleanCampaign(body.campaign);
      if (error) return fail(error);
      const to = String(body.testEmail || user.email).trim().toLowerCase();
      if (!EMAIL_PATTERN.test(to)) return fail('Enter a valid email address for the test.');
      await sendEmail({
        to: { email: to },
        subject: `[Test] ${campaign.subject}`,
        html: campaignEmail(campaign, { test: true }),
        text: campaign.body,
        tags: ['campaign-test'],
      });
      return NextResponse.json({ sentTo: to });
    }

    if (action === 'send') {
      const { campaign, error } = cleanCampaign(body.campaign);
      if (error) return fail(error);
      if (!settings.list_id || !settings.folder_id) return fail('Set up Brevo first (Brevo Setup tab).', 409);
      let scheduledAt = null;
      if (body.scheduledAt) {
        const when = new Date(body.scheduledAt);
        if (Number.isNaN(when.getTime()) || when.getTime() < Date.now() + 5 * 60 * 1000) {
          return fail('Choose a time at least 5 minutes from now.');
        }
        scheduledAt = when.toISOString();
      }

      const filters = cleanFilters(body.filters);
      const contacts = buildAudience(await loadAudienceData(admin), filters);
      if (contacts.length === 0) return fail('No subscribers match this audience.');
      const allowance = await campaignAllowance();
      if (!scheduledAt && allowance !== null && contacts.length > allowance) {
        return fail(
          `Brevo can send ${allowance} more campaign emails today (${RESERVED_FOR_ORDERS} are kept for order emails). ` +
            'Narrow the audience, schedule it for tomorrow, or upgrade your Brevo plan.'
        );
      }

      // A list just for this campaign (also keeps the main list and contact details current)
      const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const campaignList = await createList(`Campaign: ${campaign.name} (${stamp})`, settings.folder_id);
      const imported = await importContacts(contacts, [campaignList, settings.list_id]);
      await markSynced(admin, contacts.map((c) => c.email));
      // If Brevo is still importing, send in 15 minutes so nobody is missed
      if (!scheduledAt && !imported.finished) scheduledAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

      const brevoId = await createCampaign({
        name: campaign.name,
        subject: campaign.subject,
        previewText: campaign.previewText,
        html: campaignEmail(campaign),
        listIds: [campaignList],
        scheduledAt,
      });
      if (!scheduledAt) await sendCampaignNow(brevoId);

      await admin.from('email_campaigns').insert({
        brevo_campaign_id: brevoId,
        name: campaign.name,
        subject: campaign.subject,
        audience: filters,
        recipients: contacts.length,
        status: scheduledAt ? 'scheduled' : 'sent',
        scheduled_at: scheduledAt,
        sent_by: user.id,
      });
      return NextResponse.json({ recipients: contacts.length, scheduledAt });
    }

    return fail('Unknown action.');
  } catch (err) {
    console.error(`Marketing action "${action}" failed:`, err.message);
    return fail(err.message, 502);
  }
}
