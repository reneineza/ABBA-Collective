// Branded HTML emails (inline styles, table layout, so they render in Gmail/Outlook/phones).
// Every piece of customer or staff text goes through esc().
import { orderNumber } from '@/lib/utils/orders';

const C = { charcoal: '#1C1C1C', olive: '#3B3418', ivory: '#F4EEE6', gold: '#BFA355', muted: '#6B6560' };
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "Helvetica, Arial, sans-serif";

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const rwf = (n) => `${Math.round(Number(n) || 0).toLocaleString('en-US')} RWF`;
const safeUrl = (url) => (/^https:\/\//i.test(String(url || '')) ? String(url) : null);

// Plain text → paragraphs (blank line = new paragraph, single line break kept)
function paragraphs(text) {
  return String(text || '')
    .trim()
    .split(/\n\s*\n/)
    .map((p) => `<p style="margin:0 0 16px;font:15px/1.7 ${SANS};color:${C.charcoal}">${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

function button(label, url) {
  const href = safeUrl(url);
  if (!href || !label) return '';
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0"><tr><td style="background:${C.charcoal}">
    <a href="${esc(href)}" style="display:inline-block;padding:14px 28px;font:bold 12px ${SANS};letter-spacing:3px;text-transform:uppercase;color:${C.ivory};text-decoration:none">${esc(label)}</a>
  </td></tr></table>`;
}

function layout({ preheader = '', body, footer = '' }) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:${C.ivory}">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.ivory}"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border:1px solid #E5DDD1">
    <tr><td style="background:${C.charcoal};padding:22px 32px;text-align:center">
      <span style="font:bold 26px ${SERIF};letter-spacing:6px;color:${C.ivory}">ABBA</span><br>
      <span style="font:10px ${SANS};letter-spacing:4px;text-transform:uppercase;color:${C.gold}">Identity Received. Grace Revealed.</span>
    </td></tr>
    <tr><td style="padding:32px">${body}</td></tr>
    <tr><td style="padding:20px 32px;border-top:1px solid #E5DDD1;font:11px/1.6 ${SANS};color:${C.muted};text-align:center">
      ABBA · Kigali, Rwanda${footer ? `<br>${footer}` : ''}
    </td></tr>
  </table>
</td></tr></table></body></html>`;
}

const heading = (text) => `<h1 style="margin:0 0 16px;font:bold 26px/1.3 ${SERIF};color:${C.charcoal}">${esc(text)}</h1>`;
const eyebrow = (text) => `<p style="margin:0 0 8px;font:bold 11px ${SANS};letter-spacing:3px;text-transform:uppercase;color:${C.gold}">${esc(text)}</p>`;

function orderTable(order) {
  const rows = (order.items || [])
    .map(
      (i) => `<tr>
      <td style="padding:10px 0;border-bottom:1px solid #EFE8DE;font:14px ${SANS};color:${C.charcoal}">${esc(i.name)}<br>
        <span style="font-size:12px;color:${C.muted}">${esc(i.color)} · ${esc(i.size)} · × ${esc(i.quantity)}</span></td>
      <td style="padding:10px 0;border-bottom:1px solid #EFE8DE;font:14px ${SANS};color:${C.charcoal};text-align:right;white-space:nowrap">${rwf(i.price * i.quantity)}</td>
    </tr>`
    )
    .join('');
  const line = (label, value, strong = false) =>
    `<tr><td style="padding:6px 0;font:${strong ? 'bold 15px' : '13px'} ${SANS};color:${C.charcoal}">${label}</td>
     <td style="padding:6px 0;font:${strong ? 'bold 15px' : '13px'} ${SANS};color:${C.charcoal};text-align:right">${value}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0">${rows}
    ${line('Subtotal', rwf(order.subtotal))}
    ${Number(order.discount_amount) > 0 ? line(`Discount (${esc(order.discount_code)})`, `−${rwf(order.discount_amount)}`) : ''}
    ${line('Delivery', Number(order.shipping_fee) === 0 ? 'Complimentary' : rwf(order.shipping_fee))}
    ${line('Total', rwf(order.total_amount), true)}
  </table>`;
}

function deliveryBlock(order) {
  const a = order.shipping_address || {};
  return `<p style="margin:16px 0 0;font:13px/1.6 ${SANS};color:${C.muted}"><strong style="color:${C.charcoal}">Delivery to</strong><br>
    ${esc([a.first_name, a.last_name].filter(Boolean).join(' '))}<br>${esc(a.address_line)}${a.landmark ? `<br>${esc(a.landmark)}` : ''}<br>
    ${esc([a.district, a.province].filter(Boolean).join(', '))}<br>${esc(a.phone)}</p>`;
}

// ---- Order emails ----

export function orderReceivedEmail(order, receiptUrl) {
  const number = orderNumber(order.id);
  const paid = order.status !== 'Pending';
  const intro = paid
    ? 'Thank you for your order. We have received your payment and are preparing your garments.'
    : 'Thank you for your order. Your items are reserved for 24 hours while we arrange payment with you: we will contact you by phone to complete it by Mobile Money or card.';
  const body = `${eyebrow(`Order #${number}`)}${heading(paid ? 'Thank you for your order' : 'We have received your order')}
    ${paragraphs(`Hello ${order.customer_name || ''},`.replace(' ,', ','))}${paragraphs(intro)}
    ${orderTable(order)}${deliveryBlock(order)}${button('View your order', receiptUrl)}`;
  return {
    subject: `${paid ? 'Order confirmed' : 'Order received'} — #${number}`,
    html: layout({ preheader: `Order #${number}: ${rwf(order.total_amount)}`, body }),
    text: `Order #${number}\n\n${intro}\n\nTotal: ${rwf(order.total_amount)}\nView your order: ${receiptUrl}`,
  };
}

const STATUS_MESSAGES = {
  Confirmed: ['Payment received', 'We have received your payment. Your order is confirmed and we are preparing it with care.'],
  Shipped: ['Your order is on its way', 'Your order has left our atelier. Our delivery rider will call you before arriving.'],
  Delivered: ['Your order has been delivered', 'Your order has been delivered. We hope you wear it with joy. If anything is not right, reply to this email.'],
  Cancelled: ['Your order has been cancelled', 'Your order has been cancelled. If you have already paid, we will contact you about your refund. Reply to this email with any questions.'],
};
export const STATUSES_WITH_EMAIL = Object.keys(STATUS_MESSAGES);

export function orderStatusEmail(order, status, receiptUrl) {
  const [title, message] = STATUS_MESSAGES[status];
  const number = orderNumber(order.id);
  const body = `${eyebrow(`Order #${number}`)}${heading(title)}${paragraphs(message)}${orderTable(order)}${button('View your order', receiptUrl)}`;
  return {
    subject: `${title} — order #${number}`,
    html: layout({ preheader: message, body }),
    text: `${title}\n\n${message}\n\nView your order: ${receiptUrl}`,
  };
}

// ---- Staff ----

export function staffInviteEmail({ name, roleName, link }) {
  const body = `${eyebrow('Staff access')}${heading(`Welcome to the ABBA team${name ? `, ${name}` : ''}`)}
    ${paragraphs(`You have been given the ${roleName} role in the ABBA back office.\n\nUse the button below to choose your password. The link works once and expires after about an hour; ask the owner for a new one if it has expired.`)}
    ${button('Choose my password', link)}
    <p style="margin:0;font:12px/1.6 ${SANS};color:${C.muted}">After that, sign in at the ABBA back office with your email and password.</p>`;
  return {
    subject: 'Your ABBA staff access',
    html: layout({ preheader: 'Choose your password to get started', body }),
    text: `You have been given the ${roleName} role in the ABBA back office. Choose your password: ${link}`,
  };
}

// ---- Campaigns ----

// {{ unsubscribe }} and {{ mirror }} are filled in by Brevo for each recipient
export function campaignEmail({ heading: title, body, imageUrl, buttonText, buttonUrl, previewText }, { test = false } = {}) {
  const image = safeUrl(imageUrl)
    ? `<img src="${esc(imageUrl)}" alt="" width="536" style="display:block;width:100%;max-width:536px;height:auto;margin:0 0 24px">`
    : '';
  const footer = test
    ? 'This is a test. Subscribers will see an unsubscribe link here.'
    : `You receive this because you subscribed to ABBA news. <a href="{{ unsubscribe }}" style="color:${C.muted}">Unsubscribe</a> · <a href="{{ mirror }}" style="color:${C.muted}">View in browser</a>`;
  return layout({
    preheader: previewText,
    body: `${image}${title ? heading(title) : ''}${paragraphs(body)}${button(buttonText, buttonUrl)}`,
    footer,
  });
}

// ---- Shop notifications ----

export function orderExpiredEmail(order, shopUrl) {
  const number = orderNumber(order.id);
  const message = 'We did not receive payment for this order within 24 hours, so it has been released and the items are back on sale. If you still want them, you are welcome to order again, or reply to this email and we will help.';
  const body = `${eyebrow(`Order #${number}`)}${heading('Your order has been released')}${paragraphs(message)}${orderTable(order)}${button('Visit the shop', shopUrl)}`;
  return {
    subject: `Order #${number} released (not paid)`,
    html: layout({ preheader: 'Payment was not completed within 24 hours', body }),
    text: `${message}\n\nShop: ${shopUrl}`,
  };
}

// To the shop: a new order to follow up (payment is arranged by phone until a gateway is connected)
export function newOrderAlertEmail(order, adminUrl) {
  const number = orderNumber(order.id);
  const paid = order.status !== 'Pending';
  const contact = [order.customer_name, order.customer_phone, order.customer_email].filter(Boolean).join(' · ');
  const body = `${eyebrow(`New order #${number}`)}${heading(paid ? 'New paid order' : 'New order: call to arrange payment')}
    ${paragraphs(`${contact}\nPayment method chosen: ${order.payment_provider || '—'}`)}
    ${paid ? '' : paragraphs('This order is reserved for 24 hours. Once the customer has paid, mark it Confirmed in Orders; unpaid orders are cancelled automatically.')}
    ${orderTable(order)}${deliveryBlock(order)}${button('Open in Orders', adminUrl)}`;
  return {
    subject: `${paid ? 'New order' : 'New order (awaiting payment)'} #${number} — ${rwf(order.total_amount)}`,
    html: layout({ preheader: contact, body }),
    text: `New order #${number}: ${rwf(order.total_amount)}\n${contact}\n${adminUrl}`,
  };
}

export function messageAlertEmail(message, adminUrl) {
  const ambassador = message.kind === 'ambassador';
  const details = [
    `From: ${message.name} <${message.email}>`,
    message.phone && `Phone: ${message.phone}`,
    message.social_handle && `Social / ministry: ${message.social_handle}`,
    message.subject && `Subject: ${message.subject}`,
  ].filter(Boolean).join('\n');
  const body = `${eyebrow(ambassador ? 'Ambassador application' : 'Contact form')}${heading(ambassador ? 'New ambassador application' : 'New message from the website')}
    ${paragraphs(details)}${message.message ? paragraphs(message.message) : ''}
    <p style="margin:0 0 8px;font:12px/1.6 ${SANS};color:${C.muted}">Reply to this email to answer ${esc(message.name)} directly.</p>
    ${button('Open in Messages', adminUrl)}`;
  return {
    subject: ambassador ? `Ambassador application: ${message.name}` : `Message: ${message.subject || message.name}`,
    html: layout({ preheader: details.split('\n')[0], body }),
    text: `${details}\n\n${message.message || ''}\n\n${adminUrl}`,
  };
}
