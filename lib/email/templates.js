// Branded ABBA emails, built like the website: charcoal header with the gold mark and
// ivory wordmark over the mark pattern, ivory pages, Cormorant Garamond headings and Inter
// text (Georgia/Helvetica where the inbox doesn't load web fonts), gold details, an olive
// pattern band and a charcoal footer. Table layout and inline styles so they render in
// Gmail, Outlook and phone mail apps. Every piece of customer or staff text goes
// through esc(). Images come from public/brand/email (made by scripts/email-assets.mjs).
import { orderNumber } from '../utils/orders.js';
import { BUSINESS_CONTACT } from '../utils/rwanda.js';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://abba-collective.vercel.app').replace(/\/$/, '');
const ASSETS = `${SITE}/brand/email`;

const C = {
  charcoal: '#1C1C1C',
  text: '#4A4A4A',
  olive: '#3B3418',
  ivory: '#F4EEE6',
  ivoryLight: '#FAF7F2',
  ivoryDark: '#E9E0D3',
  border: '#DDD3C4',
  gold: '#BFA355',
  goldDark: '#A38A42',
  muted: '#8A8178',
};
const SERIF = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";
const SANS = "Inter, 'Helvetica Neue', Helvetica, Arial, sans-serif";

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

// ---------------------------------------------------------------- building blocks

const eyebrow = (text) =>
  `<p style="margin:0 0 14px;font:600 11px/1.4 ${SANS};letter-spacing:4px;text-transform:uppercase;color:${C.gold}">&#10022;&nbsp; ${esc(text)} &nbsp;&#10022;</p>`;

const heading = (text) =>
  `<h1 style="margin:0;font:600 32px/1.2 ${SERIF};color:${C.charcoal}">${esc(text)}</h1>`;

const goldRule = (align = 'center') =>
  `<table role="presentation" cellpadding="0" cellspacing="0" align="${align}" style="margin:20px ${align === 'center' ? 'auto' : '0'} 24px"><tr><td width="56" height="1" style="width:56px;height:1px;background:${C.gold};font-size:0;line-height:0">&nbsp;</td></tr></table>`;

// The centred title block at the top of every email
const intro = (label, title) => `<div style="text-align:center">${eyebrow(label)}${heading(title)}${goldRule()}</div>`;

// Plain text → paragraphs (blank line = new paragraph, single line break kept)
function paragraphs(text, { align = 'left', size = 15 } = {}) {
  return String(text || '')
    .trim()
    .split(/\n\s*\n/)
    .filter(Boolean)
    .map((p) => `<p style="margin:0 0 16px;font:${size}px/1.75 ${SANS};color:${C.text};text-align:${align}">${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

function button(label, url, { style = 'solid' } = {}) {
  const href = safeUrl(url) || (String(url || '').startsWith('{{') ? String(url) : null); // {{ }} = Supabase template link
  if (!href || !label) return '';
  const solid = style === 'solid';
  return `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:28px auto 8px"><tr>
    <td style="background:${solid ? C.charcoal : 'transparent'};border:1px solid ${solid ? C.charcoal : C.gold}">
      <a href="${esc(href)}" style="display:inline-block;padding:16px 36px;font:600 11px/1 ${SANS};letter-spacing:4px;text-transform:uppercase;color:${solid ? C.ivory : C.goldDark};text-decoration:none">${esc(label)}</a>
    </td></tr></table>`;
}

const sectionLabel = (text) =>
  `<p style="margin:32px 0 12px;font:600 10px/1.4 ${SANS};letter-spacing:3px;text-transform:uppercase;color:${C.gold}">${esc(text)}</p>`;

// Highlighted note (gold edge), e.g. "payment pending"
const notice = (title, text) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 8px">
  <tr><td style="background:${C.ivoryDark};border-left:3px solid ${C.gold};padding:16px 20px">
    <p style="margin:0 0 4px;font:600 15px/1.4 ${SERIF};color:${C.charcoal}">${esc(title)}</p>
    <p style="margin:0;font:13px/1.6 ${SANS};color:${C.text}">${esc(text)}</p>
  </td></tr></table>`;

const helpLine = () =>
  `<p style="margin:28px 0 0;font:12px/1.7 ${SANS};color:${C.muted};text-align:center">Questions? Reply to this email or WhatsApp us on <a href="${esc(BUSINESS_CONTACT.whatsappHref)}" style="color:${C.goldDark};text-decoration:none">${esc(BUSINESS_CONTACT.phone)}</a>.</p>`;

function layout({ preheader = '', body, footerNote = '' }) {
  const link = (label, path) =>
    `<a href="${SITE}${path}" style="color:${C.ivory};text-decoration:none;font:600 10px ${SANS};letter-spacing:3px;text-transform:uppercase">${label}</a>`;
  const dot = `<span style="color:${C.gold};padding:0 8px">&middot;</span>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Inter:wght@400;600&display=swap" rel="stylesheet">
<style>
  @media (max-width:620px){
    .page{padding:32px 24px !important}
    .stack{display:block !important;width:100% !important;padding:0 0 20px !important}
    .footer{padding:28px 24px !important}
  }
</style></head>
<body style="margin:0;padding:0;background:${C.ivory};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.ivory}">${esc(preheader)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.ivory}"><tr><td align="center" style="padding:28px 12px">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;border-collapse:collapse">
    <tr><td style="background:${C.charcoal};text-align:center;font-size:0;line-height:0">
      <a href="${SITE}" style="text-decoration:none"><img src="${ASSETS}/header.png" width="600" alt="ABBA" style="display:block;width:100%;max-width:600px;height:auto;border:0;color:${C.ivory};font:600 28px ${SERIF};letter-spacing:6px;line-height:150px;text-align:center"></a>
    </td></tr>
    <tr><td style="background:${C.charcoal};border-top:1px solid #3A3528;padding:12px 24px;text-align:center;font:600 10px/1.4 ${SANS};letter-spacing:4px;text-transform:uppercase;color:${C.gold}">Identity Received. Grace Revealed.</td></tr>
    <tr><td class="page" style="background:${C.ivoryLight};border-left:1px solid ${C.border};border-right:1px solid ${C.border};padding:48px 48px 44px">${body}</td></tr>
    <tr><td style="font-size:0;line-height:0;background:${C.olive}"><img src="${ASSETS}/band.png" width="600" alt="" style="display:block;width:100%;max-width:600px;height:auto;border:0"></td></tr>
    <tr><td class="footer" style="background:${C.charcoal};padding:36px 48px;text-align:center">
      <img src="${ASSETS}/mark-gold.png" width="28" height="37" alt="" style="display:inline-block;border:0">
      <p style="margin:14px 0 18px;font:italic 500 18px/1.4 ${SERIF};color:${C.gold}">&ldquo;Identity Received. Grace Revealed.&rdquo;</p>
      <p style="margin:0 0 18px">${link('Shop', '/shop')}${dot}${link('Collections', '/collections')}${dot}${link('Journal', '/journal')}${dot}${link('Contact', '/contact')}</p>
      <p style="margin:0;font:12px/1.8 ${SANS};color:#A39C93">
        <a href="${esc(BUSINESS_CONTACT.phoneHref)}" style="color:#A39C93;text-decoration:none">${esc(BUSINESS_CONTACT.phone)}</a>${dot}
        <a href="mailto:${esc(BUSINESS_CONTACT.email)}" style="color:#A39C93;text-decoration:none">${esc(BUSINESS_CONTACT.email)}</a><br>
        ABBA &middot; ${esc(BUSINESS_CONTACT.city)}, ${esc(BUSINESS_CONTACT.country)}
      </p>
      ${footerNote ? `<p style="margin:18px 0 0;padding-top:18px;border-top:1px solid #33302A;font:11px/1.7 ${SANS};color:#8A8178">${footerNote}</p>` : ''}
    </td></tr>
  </table>
</td></tr></table></body></html>`;
}

// ---------------------------------------------------------------- order pieces

function itemRows(order) {
  return (order.items || [])
    .map((i) => {
      const image = safeUrl(i.image);
      const meta = [i.color, i.size, `Qty ${i.quantity}`].filter(Boolean).map(esc).join(' &middot; ');
      return `<tr>
        ${image ? `<td width="76" valign="top" style="padding:16px 16px 16px 0;border-bottom:1px solid ${C.ivoryDark}"><img src="${esc(image)}" width="60" height="75" alt="" style="display:block;width:60px;height:75px;object-fit:cover;border:1px solid ${C.border};background:${C.ivoryDark}"></td>` : ''}
        <td valign="middle" style="padding:16px 0;border-bottom:1px solid ${C.ivoryDark}">
          <p style="margin:0 0 4px;font:600 18px/1.3 ${SERIF};color:${C.charcoal}">${esc(i.name)}</p>
          <p style="margin:0;font:12px/1.5 ${SANS};color:${C.muted}">${meta}</p>
        </td>
        <td valign="middle" align="right" style="padding:16px 0 16px 12px;border-bottom:1px solid ${C.ivoryDark};font:600 14px ${SANS};color:${C.charcoal};white-space:nowrap">${rwf(i.price * i.quantity)}</td>
      </tr>`;
    })
    .join('');
}

function totals(order) {
  const line = (label, value, { strong = false, gold = false } = {}) => `<tr>
    <td style="padding:${strong ? '14px 0 0' : '4px 0'};${strong ? `border-top:1px solid ${C.gold};` : ''}font:${strong ? `600 20px ${SERIF}` : `13px ${SANS}`};color:${gold ? C.goldDark : C.charcoal}">${label}</td>
    <td align="right" style="padding:${strong ? '14px 0 0' : '4px 0'};${strong ? `border-top:1px solid ${C.gold};` : ''}font:${strong ? `600 17px ${SANS}` : `13px ${SANS}`};color:${gold ? C.goldDark : C.charcoal};white-space:nowrap">${value}</td>
  </tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0 0;background:${C.ivory}"><tr><td style="padding:18px 20px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${line('Subtotal', rwf(order.subtotal))}
      ${Number(order.discount_amount) > 0 ? line(`Discount (${esc(order.discount_code)})`, `&minus;${rwf(order.discount_amount)}`, { gold: true }) : ''}
      ${line('Delivery', Number(order.shipping_fee) === 0 ? 'Complimentary' : rwf(order.shipping_fee))}
      ${line('Total', rwf(order.total_amount), { strong: true })}
    </table></td></tr></table>`;
}

function orderDetails(order) {
  const a = order.shipping_address || {};
  const label = (t) => `<p style="margin:0 0 8px;font:600 10px/1.4 ${SANS};letter-spacing:3px;text-transform:uppercase;color:${C.gold}">${t}</p>`;
  const text = (lines) => `<p style="margin:0;font:13px/1.7 ${SANS};color:${C.text}">${lines.filter(Boolean).map(esc).join('<br>')}</p>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:28px 0 0"><tr>
    <td class="stack" width="50%" valign="top" style="padding-right:16px">${label('Delivery to')}${text([
      [a.first_name, a.last_name].filter(Boolean).join(' '),
      a.address_line,
      a.landmark,
      [a.district, a.province].filter(Boolean).join(', '),
      a.phone,
    ])}</td>
    <td class="stack" width="50%" valign="top">${label('Payment')}${text([
      order.payment_provider,
      order.status === 'Pending' ? 'Awaiting payment' : 'Paid',
      order.customer_email,
    ])}</td>
  </tr></table>`;
}

function orderSummary(order) {
  return `${sectionLabel('Your order')}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${C.ivoryDark}">${itemRows(order)}</table>${totals(order)}${orderDetails(order)}`;
}

// Order progress like the receipt page: Received → Confirmed → Shipped → Delivered
const STEPS = ['Received', 'Confirmed', 'Shipped', 'Delivered'];
const STEP_OF = { Pending: 0, Confirmed: 1, Processing: 1, Shipped: 2, Delivered: 3 };

function tracker(status) {
  const reached = STEP_OF[status] ?? 0;
  const cells = STEPS.map((step, i) => {
    const done = i <= reached;
    return `<td align="center" width="25%" valign="top" style="padding:0 4px">
      <table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr><td width="14" height="14" style="width:14px;height:14px;border-radius:7px;${done ? `background:${C.gold};` : `border:1px solid ${C.border};background:${C.ivoryLight};`}font-size:0;line-height:0">&nbsp;</td></tr></table>
      <p style="margin:8px 0 0;font:${done ? 600 : 400} 10px/1.3 ${SANS};letter-spacing:2px;text-transform:uppercase;color:${done ? C.charcoal : C.muted}">${step}</p>
    </td>`;
  }).join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0 8px"><tr>${cells}</tr></table>`;
}

// ---------------------------------------------------------------- order emails

export function orderReceivedEmail(order, receiptUrl) {
  const number = orderNumber(order.id);
  const paid = order.status !== 'Pending';
  const name = String(order.customer_name || '').trim().split(/\s+/)[0];
  const body = `${intro(`Order #${number}`, paid ? 'Thank you for your order' : 'Your order is reserved')}
    ${paragraphs(`${name ? `Dear ${name},` : 'Hello,'}\n\n${paid ? 'Your payment has been received and our atelier is preparing your garments with care.' : 'Thank you for choosing ABBA. Your garments are set aside for you while we complete payment together.'}`, { align: 'center' })}
    ${paid ? '' : notice('Payment pending', `We will call you shortly on ${order.customer_phone || 'your phone'} to complete payment by ${order.payment_provider || 'Mobile Money'}. We never ask for your PIN. Your items are reserved for 24 hours.`)}
    ${tracker(order.status)}
    ${orderSummary(order)}
    ${button('View your order', receiptUrl)}
    ${helpLine()}`;
  return {
    subject: `${paid ? 'Order confirmed' : 'Order received'} — #${number}`,
    html: layout({ preheader: paid ? `Thank you — order #${number} is confirmed.` : `Order #${number} is reserved for 24 hours while we arrange payment.`, body }),
    text: `Order #${number}\n\n${paid ? 'Your payment has been received.' : 'Your items are reserved for 24 hours; we will call you to complete payment.'}\n\nTotal: ${rwf(order.total_amount)}\nView your order: ${receiptUrl}`,
  };
}

const STATUS_MESSAGES = {
  Confirmed: ['Payment received', 'Thank you. Your payment has been received and your order is confirmed. Our atelier is now preparing it with care.'],
  Shipped: ['Your order is on its way', 'Your order has left our atelier. Our delivery rider will call you before arriving.'],
  Delivered: ['Delivered with gratitude', 'Your order has been delivered. We pray you wear it as a reminder of who you are. If anything is not right, simply reply to this email.'],
  Cancelled: ['Your order has been cancelled', 'Your order has been cancelled. If you have already paid, we will contact you about your refund. Reply to this email with any questions.'],
};
export const STATUSES_WITH_EMAIL = Object.keys(STATUS_MESSAGES);

export function orderStatusEmail(order, status, receiptUrl) {
  const [title, message] = STATUS_MESSAGES[status];
  const number = orderNumber(order.id);
  const body = `${intro(`Order #${number}`, title)}
    ${paragraphs(message, { align: 'center' })}
    ${status === 'Cancelled' ? '' : tracker(status)}
    ${orderSummary(order)}
    ${button('View your order', receiptUrl)}
    ${helpLine()}`;
  return {
    subject: `${title} — order #${number}`,
    html: layout({ preheader: message, body }),
    text: `${title}\n\n${message}\n\nView your order: ${receiptUrl}`,
  };
}

export function orderExpiredEmail(order, shopUrl) {
  const number = orderNumber(order.id);
  const message = 'We did not receive payment for this order within 24 hours, so it has been released and the garments are back on sale. If you would still like them, you are warmly welcome to order again, or reply to this email and we will help.';
  const body = `${intro(`Order #${number}`, 'Your order has been released')}
    ${paragraphs(message, { align: 'center' })}
    ${orderSummary(order)}
    ${button('Visit the shop', shopUrl)}
    ${helpLine()}`;
  return {
    subject: `Order #${number} released (not paid)`,
    html: layout({ preheader: 'Payment was not completed within 24 hours', body }),
    text: `${message}\n\nShop: ${shopUrl}`,
  };
}

// ---------------------------------------------------------------- staff & shop

export function staffInviteEmail({ name, roleName, link }) {
  const body = `${intro('Staff access', `Welcome to the team${name ? `, ${String(name).split(/\s+/)[0]}` : ''}`)}
    ${paragraphs(`You have been given the ${roleName} role in the ABBA back office.\n\nChoose your password with the button below. The link works once and expires after about an hour; ask the owner for a new one if it has expired.`, { align: 'center' })}
    ${button('Choose my password', link)}
    ${paragraphs('Afterwards, sign in to the back office with your email and password.', { align: 'center', size: 12 })}`;
  return {
    subject: 'Your ABBA staff access',
    html: layout({ preheader: 'Choose your password to get started', body }),
    text: `You have been given the ${roleName} role in the ABBA back office. Choose your password: ${link}`,
  };
}

// To the shop: a new order to follow up (payment is arranged by phone until a gateway is connected)
export function newOrderAlertEmail(order, adminUrl) {
  const number = orderNumber(order.id);
  const paid = order.status !== 'Pending';
  const contact = [order.customer_name, order.customer_phone, order.customer_email].filter(Boolean).join(' · ');
  const body = `${intro(`New order #${number}`, paid ? 'New paid order' : 'New order — arrange payment')}
    ${paragraphs(`${contact}\nPayment method chosen: ${order.payment_provider || '—'}`, { align: 'center' })}
    ${paid ? '' : notice('Call the customer', 'This order is reserved for 24 hours. Once they have paid, mark it Confirmed in Orders; unpaid orders are cancelled automatically.')}
    ${orderSummary(order)}
    ${button('Open in Orders', adminUrl)}`;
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
  const body = `${intro(ambassador ? 'Ambassador application' : 'Contact form', ambassador ? 'New ambassador application' : 'New message from the website')}
    ${paragraphs(details)}
    ${message.message ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 0"><tr><td style="background:${C.ivory};border-left:3px solid ${C.gold};padding:18px 20px">${paragraphs(message.message)}</td></tr></table>` : ''}
    ${paragraphs(`Reply to this email to answer ${message.name} directly.`, { align: 'center', size: 12 })}
    ${button('Open in Messages', adminUrl, { style: 'outline' })}`;
  return {
    subject: ambassador ? `Ambassador application: ${message.name}` : `Message: ${message.subject || message.name}`,
    html: layout({ preheader: details.split('\n')[0], body }),
    text: `${details}\n\n${message.message || ''}\n\n${adminUrl}`,
  };
}

// ---------------------------------------------------------------- campaigns

// {{ unsubscribe }} and {{ mirror }} are filled in by Brevo for each recipient
export function campaignEmail({ heading: title, body, imageUrl, buttonText, buttonUrl, previewText }, { test = false } = {}) {
  const image = safeUrl(imageUrl)
    ? `<img src="${esc(imageUrl)}" width="504" alt="" style="display:block;width:100%;max-width:504px;height:auto;margin:0 0 32px;border:0">`
    : '';
  const footerNote = test
    ? 'This is a test. Subscribers will see an unsubscribe link here.'
    : `You receive this because you joined the ABBA newsletter. <a href="{{ unsubscribe }}" style="color:#A39C93">Unsubscribe</a> &middot; <a href="{{ mirror }}" style="color:#A39C93">View in browser</a>`;
  return layout({
    preheader: previewText,
    body: `${image}${title ? `<div style="text-align:center">${heading(title)}${goldRule()}</div>` : ''}${paragraphs(body)}${button(buttonText, buttonUrl)}`,
    footerNote,
  });
}

// ---------------------------------------------------------------- Supabase account emails

// Static templates for Supabase (Authentication → Emails); {{ .X }} placeholders are
// filled in by Supabase. Generated into supabase/email-templates by
// scripts/supabase-email-templates.mjs.
export function authEmail({ label, title, text, buttonLabel, link, note }) {
  return layout({
    preheader: text,
    body: `${intro(label, title)}${paragraphs(text, { align: 'center' })}${button(buttonLabel, link)}${paragraphs(note, { align: 'center', size: 12 })}`,
  });
}
