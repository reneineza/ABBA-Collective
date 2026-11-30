// Brevo (email) API client. Server only: it uses BREVO_API_KEY, which must never reach
// the browser. Without the key nothing is sent and callers get { skipped: true }, so the
// site keeps working before Brevo is set up.
//
// Environment (Vercel + .env.local):
//   BREVO_API_KEY         API key from Brevo → SMTP & API → API keys
//   BREVO_SENDER_EMAIL    a sender verified in Brevo (e.g. hello@yourdomain)
//   BREVO_SENDER_NAME     shown as the sender name (default "ABBA")
//   BREVO_WEBHOOK_SECRET  random text used in the unsubscribe webhook URL

import { BUSINESS_CONTACT } from '@/lib/utils/rwanda';

const API = 'https://api.brevo.com/v3';

// Contact attributes kept in Brevo for targeting (FIRSTNAME and LASTNAME exist by default)
export const CONTACT_ATTRIBUTES = [
  ['DISTRICT', 'text'],
  ['ORDERS', 'float'],
  ['TOTAL_SPENT', 'float'],
  ['LAST_ORDER', 'date'],
  ['SOURCE', 'text'],
];

export const NEWSLETTER_LIST_NAME = 'ABBA Newsletter';

export function brevoConfigured() {
  return Boolean(process.env.BREVO_API_KEY && process.env.BREVO_SENDER_EMAIL);
}

export function sender() {
  return { email: process.env.BREVO_SENDER_EMAIL, name: process.env.BREVO_SENDER_NAME || 'ABBA' };
}

// Customers' replies go to the shop's contact address
const replyTo = () => ({ email: BUSINESS_CONTACT.email, name: process.env.BREVO_SENDER_NAME || 'ABBA' });

// Emails that can still be sent today (or this period) on the Brevo plan; null if unlimited.
// Campaigns, order emails and account emails all draw on the same allowance.
export async function sendingAllowance() {
  const account = await getAccount();
  const plan = (account.plan || []).find((p) => p.creditsType === 'sendLimit');
  return plan ? Number(plan.credits) : null;
}

async function brevo(path, { method = 'GET', body } = {}) {
  if (typeof window !== 'undefined') throw new Error('Brevo must only be called from the server');
  const res = await fetch(API + path, {
    method,
    headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }
  if (!res.ok) {
    const err = new Error(`Brevo: ${data?.message || res.statusText} (${res.status})`);
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data;
}

export const getAccount = () => brevo('/account');

// ---- Transactional email ----

export async function sendEmail({ to, subject, html, text, tags = [], replyTo: replyToOverride }) {
  if (!brevoConfigured()) {
    console.log(`[Brevo not configured] would send "${subject}"`);
    return { skipped: true };
  }
  return brevo('/smtp/email', {
    method: 'POST',
    body: { sender: sender(), to: Array.isArray(to) ? to : [to], replyTo: replyToOverride || replyTo(), subject, htmlContent: html, textContent: text, tags },
  });
}

// ---- Contacts ----

// Creates or updates one contact and adds it to the given lists
export async function upsertContact({ email, attributes = {}, listIds = [] }) {
  if (!brevoConfigured()) return { skipped: true };
  return brevo('/contacts', {
    method: 'POST',
    body: { email, attributes, listIds, updateEnabled: true, emailBlacklisted: false },
  });
}

// Stops marketing email to a contact (transactional emails such as receipts still go out)
export async function unsubscribeContact(email, listIds = []) {
  if (!brevoConfigured()) return { skipped: true };
  try {
    return await brevo(`/contacts/${encodeURIComponent(email)}`, {
      method: 'PUT',
      body: { emailBlacklisted: true, unlinkListIds: listIds },
    });
  } catch (err) {
    if (err.status === 404) return { missing: true };
    throw err;
  }
}

// Bulk create/update contacts and add them to lists. Brevo imports in the background;
// returns once the import has finished, or { finished: false } after `waitMs`.
export async function importContacts(contacts, listIds, waitMs = 40000) {
  const { processId } = await brevo('/contacts/import', {
    method: 'POST',
    body: { jsonBody: contacts, listIds, updateExistingContacts: true, emptyContactsAttributes: false },
  });
  const deadline = Date.now() + waitMs;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 2000));
    const process = await brevo(`/processes/${processId}`);
    if (process.status === 'completed') return { finished: true, processId };
  }
  return { finished: false, processId };
}

export async function createList(name, folderId) {
  const { id } = await brevo('/contacts/lists', { method: 'POST', body: { name, folderId } });
  return id;
}

// One-time setup: contact fields, a folder and the newsletter list. Safe to repeat.
export async function setUpAccount() {
  for (const [name, type] of CONTACT_ATTRIBUTES) {
    try {
      await brevo(`/contacts/attributes/normal/${name}`, { method: 'POST', body: { type } });
    } catch (err) {
      if (err.status !== 400) throw err; // 400 = the field already exists
    }
  }
  const folders = await brevo('/contacts/folders?limit=50&offset=0');
  let folderId = folders.folders?.find((f) => f.name === 'ABBA')?.id;
  if (!folderId) folderId = (await brevo('/contacts/folders', { method: 'POST', body: { name: 'ABBA' } })).id;
  const lists = await brevo(`/contacts/folders/${folderId}/lists?limit=50&offset=0`);
  let listId = lists.lists?.find((l) => l.name === NEWSLETTER_LIST_NAME)?.id;
  if (!listId) listId = await createList(NEWSLETTER_LIST_NAME, folderId);
  return { folderId, listId };
}

// ---- Campaigns ----

export async function createCampaign({ name, subject, previewText, html, listIds, scheduledAt }) {
  const { id } = await brevo('/emailCampaigns', {
    method: 'POST',
    body: {
      name,
      subject,
      previewText: previewText || undefined,
      sender: sender(),
      replyTo: replyTo().email,
      htmlContent: html,
      recipients: { listIds },
      scheduledAt: scheduledAt || undefined,
    },
  });
  return id;
}

export const sendCampaignNow = (id) => brevo(`/emailCampaigns/${id}/sendNow`, { method: 'POST' });

// Statistics for recent campaigns, keyed by Brevo campaign id
export async function campaignStats() {
  const data = await brevo('/emailCampaigns?type=classic&statistics=globalStats&limit=100&offset=0&sort=desc');
  const stats = {};
  for (const c of data.campaigns || []) {
    stats[c.id] = { status: c.status, sentDate: c.sentDate, ...(c.statistics?.globalStats || {}) };
  }
  return stats;
}
