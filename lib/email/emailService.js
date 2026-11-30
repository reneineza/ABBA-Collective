// ABBA transactional emails, sent through Brevo. Server only (route handlers).
// Sending never breaks the action that triggered it: failures are logged and reported.
import { sendEmail } from '@/lib/email/brevo';
import {
  orderReceivedEmail,
  orderStatusEmail,
  staffInviteEmail,
  orderExpiredEmail,
  newOrderAlertEmail,
  messageAlertEmail,
  STATUSES_WITH_EMAIL,
} from '@/lib/email/templates';

// Link to the order page; guests get their private receipt link
export function receiptUrl(origin, order) {
  return `${origin}/orders/${order.id}${order.user_id ? '' : `?token=${order.receipt_token}`}`;
}

async function deliver(to, email, tags) {
  try {
    const result = await sendEmail({ to, ...email, tags });
    return { sent: !result?.skipped, skipped: Boolean(result?.skipped) };
  } catch (err) {
    console.error(`Email "${email.subject}" failed:`, err.message);
    return { sent: false, error: err.message };
  }
}

export function sendOrderReceived({ order, origin }) {
  if (!order.customer_email) return { sent: false };
  return deliver(
    { email: order.customer_email, name: order.customer_name || undefined },
    orderReceivedEmail(order, receiptUrl(origin, order)),
    ['order-received']
  );
}

export function sendOrderStatus({ order, status, origin }) {
  if (!order.customer_email || !STATUSES_WITH_EMAIL.includes(status)) return { sent: false };
  return deliver(
    { email: order.customer_email, name: order.customer_name || undefined },
    orderStatusEmail(order, status, receiptUrl(origin, order)),
    ['order-status', status.toLowerCase()]
  );
}

export function sendStaffInvite({ email, name, roleName, link }) {
  return deliver({ email, name: name || undefined }, staffInviteEmail({ name, roleName, link }), ['staff-invite']);
}

// ---- To the shop ----

// Owners' sign-in emails, plus any extra addresses in SHOP_NOTIFY_EMAILS (comma separated)
export async function shopRecipients(admin) {
  const { data } = await admin.from('profiles').select('email').eq('role', 'admin');
  const extra = String(process.env.SHOP_NOTIFY_EMAILS || '').split(',');
  const emails = [...(data || []).map((p) => p.email), ...extra].map((e) => String(e || '').trim().toLowerCase()).filter(Boolean);
  return [...new Set(emails)].map((email) => ({ email }));
}

export async function sendNewOrderAlert({ admin, order, origin }) {
  const to = await shopRecipients(admin);
  if (!to.length) return { sent: false };
  return deliver(to, newOrderAlertEmail(order, `${origin}/admin/orders`), ['shop-new-order']);
}

// Replies go straight to the person who wrote
export async function sendMessageAlert({ admin, message, origin }) {
  const to = await shopRecipients(admin);
  if (!to.length) return { sent: false };
  const email = messageAlertEmail(message, `${origin}/admin/messages`);
  try {
    const result = await sendEmail({ to, ...email, tags: ['shop-message'], replyTo: { email: message.email, name: message.name } });
    return { sent: !result?.skipped };
  } catch (err) {
    console.error('Message alert failed:', err.message);
    return { sent: false, error: err.message };
  }
}

// Cancels orders unpaid for 24 hours (their stock returns) and tells each customer
export async function expireUnpaidOrders({ admin, origin }) {
  const { data, error } = await admin.rpc('expire_unpaid_orders');
  if (error) throw new Error(error.message);
  const ids = (data || []).map((row) => row.order_id);
  if (!ids.length) return { expired: 0, emailed: 0 };
  const { data: orders } = await admin.from('orders').select('*').in('id', ids);
  let emailed = 0;
  for (const order of orders || []) {
    if (!order.customer_email) continue;
    const result = await deliver(
      { email: order.customer_email, name: order.customer_name || undefined },
      orderExpiredEmail(order, `${origin}/shop`),
      ['order-expired']
    );
    if (result.sent) emailed += 1;
  }
  return { expired: ids.length, emailed };
}
