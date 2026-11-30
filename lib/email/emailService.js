// ABBA transactional emails, sent through Brevo. Server only (route handlers).
// Sending never breaks the action that triggered it: failures are logged and reported.
import { sendEmail } from '@/lib/email/brevo';
import { orderReceivedEmail, orderStatusEmail, staffInviteEmail, STATUSES_WITH_EMAIL } from '@/lib/email/templates';

// Link to the order page; guests get their private receipt link
export function receiptUrl(origin, order) {
  return `${origin}/orders/${order.id}${order.user_id ? '' : `?token=${order.receipt_token}`}`;
}

async function deliver(to, email, tags) {
  try {
    const result = await sendEmail({ to, ...email, tags });
    return { sent: !result?.skipped, skipped: Boolean(result?.skipped) };
  } catch (err) {
    console.error(`Email "${email.subject}" to ${to.email} failed:`, err.message);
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
