import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { fetchProductsByIds, stockFor } from '@/lib/catalog';
import { getDeliveryFee } from '@/lib/utils/delivery';
import { getProvinceForDistrict, isValidRwandaPhone, isPhoneOnNetwork, formatRwandaPhone } from '@/lib/utils/rwanda';
import { createPayment } from '@/lib/payments/paymentService';
import { sendOrderReceived, sendNewOrderAlert, expireUnpaidOrders } from '@/lib/email/emailService';
import { subscribe, clientIp } from '@/lib/email/subscriptions';
import { needsSecondFactor } from '@/lib/supabase/mfa';
import { orderNumber, pointsForPurchase } from '@/lib/utils/orders';

// Payment is arranged by phone for now; add 'Card' back once card payments are set up
const PAYMENT_PROVIDERS = ['MTN MoMo', 'Airtel Money'];
const MAX_QUANTITY = 20;
// Abuse limits: orders per visitor (IP address) and per email address in the last hour
const MAX_ORDERS_PER_IP_PER_HOUR = 5;
const MAX_ORDERS_PER_EMAIL_PER_HOUR = 3;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(message, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

// Escapes LIKE wildcards so an email address is matched exactly (case-insensitively)
const exactIlike = (value) => value.replace(/[\\%_]/g, (c) => '\\' + c);

// Places an order. Prices, delivery fee and totals are recalculated here from the
// catalogue; amounts sent by the browser are ignored so they can't be tampered with.
export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return fail('Invalid request.');
  }
  const { items, contact, shippingAddress, paymentProvider, momoNumber, discountCode, marketingOptIn } = body || {};

  if (!Array.isArray(items) || items.length === 0) return fail('Your bag is empty.');

  let admin;
  try {
    admin = createAdminClient();
  } catch (err) {
    console.error(err.message);
    return fail('Checkout is temporarily unavailable. Please try again shortly.', 503);
  }

  // Validate and price the items from the catalogue in the database
  const productIds = [...new Set(items.map((item) => item.productId))].filter((id) => UUID.test(id || ''));
  let products = [];
  try {
    products = productIds.length ? await fetchProductsByIds(admin, productIds) : [];
  } catch (err) {
    console.error('Catalogue lookup failed:', err.message);
    return fail('Checkout is temporarily unavailable. Please try again shortly.', 503);
  }

  const lineItems = [];
  for (const item of items) {
    const product = products.find((p) => p.id === item.productId && p.active);
    const quantity = Number(item.quantity);
    if (!product) return fail('One of the items in your bag is no longer available. Please remove it and try again.');
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) return fail('Invalid quantity in your bag.');
    if (!product.variants.some((v) => v.color === item.color && v.size === item.size)) {
      return fail(`${product.name} is not available in ${item.color}, size ${item.size}.`);
    }
    if (stockFor(product, item.color, item.size) < quantity) {
      return fail(`Sorry, ${product.name} (${item.color}, ${item.size}) is sold out or has fewer items left than you selected.`, 409);
    }
    lineItems.push({
      product_id: product.id,
      name: product.name,
      slug: product.slug,
      price: Number(product.price),
      quantity,
      size: item.size,
      color: item.color,
      image: product.images?.[0]?.image_url || product.image_url || null,
    });
  }

  // Validate contact and delivery details
  const email = String(contact?.email || '').trim();
  if (!email.includes('@')) return fail('Please enter a valid email address.');
  if (!isValidRwandaPhone(contact?.phone)) return fail('Please enter a valid Rwandan phone number.');
  const district = shippingAddress?.district;
  if (!getProvinceForDistrict(district)) return fail('Please choose your district for delivery.');
  if (!shippingAddress?.address_line) return fail('Please enter your street address.');
  if (!PAYMENT_PROVIDERS.includes(paymentProvider)) return fail('Please choose a payment method.');
  if (!isPhoneOnNetwork(momoNumber, paymentProvider)) {
    return fail(`Please enter a valid ${paymentProvider} number.`);
  }

  // Prices above already include any running sale (worked out by the database)
  const subtotal = lineItems.reduce((sum, line) => sum + line.price * line.quantity, 0);

  // A discount code comes off the goods; delivery is charged on what's left
  let discount = { code: null, amount: 0 };
  if (String(discountCode || '').trim()) {
    const { data: check, error: codeError } = await admin.rpc('check_discount_code', {
      p_code: String(discountCode).slice(0, 40),
      p_subtotal: subtotal,
      p_email: email,
    });
    if (codeError) {
      console.error('Discount code check failed:', codeError.message);
      return fail('Checkout is temporarily unavailable. Please try again shortly.', 503);
    }
    if (!check?.ok) return fail(check?.error || 'This discount code is not valid.', 409);
    discount = { code: check.code, amount: Number(check.discount) };
  }
  const goodsTotal = subtotal - discount.amount;
  const shippingFee = getDeliveryFee(goodsTotal, district);
  const total = goodsTotal + shippingFee;

  // Signed-in customer (optional: guests can check out too)
  const supabase = await createClient();
  const { data: { user: signedIn } } = await supabase.auth.getUser();
  // A session still waiting for its 2FA code checks out as a guest
  const user = signedIn && !(await needsSecondFactor(supabase)) ? signedIn : null;

  // Unpaid orders older than 24 hours give their stock back before new orders reserve it
  const origin = new URL(request.url).origin;
  try {
    await expireUnpaidOrders({ admin, origin });
  } catch (err) {
    console.error('Expiring unpaid orders failed:', err.message);
  }

  // Limit how many orders one visitor or email address can place in an hour
  const ip = clientIp(request);
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const [byIp, byEmail] = await Promise.all([
    ip
      ? admin.from('orders').select('id', { count: 'exact', head: true }).eq('client_ip', ip).gte('created_at', hourAgo)
      : { count: 0 },
    admin.from('orders').select('id', { count: 'exact', head: true }).ilike('customer_email', exactIlike(email)).gte('created_at', hourAgo),
  ]);
  if ((byIp.count ?? 0) >= MAX_ORDERS_PER_IP_PER_HOUR || (byEmail.count ?? 0) >= MAX_ORDERS_PER_EMAIL_PER_HOUR) {
    return fail('Too many orders in a short time. Please wait a while and try again, or contact us.', 429);
  }

  // Reserve stock before payment; the call takes all items or none and records their cost
  const orderId = randomUUID();
  const { error: stockError } = await admin.rpc('reserve_stock', { items: lineItems, ref: orderId });
  if (stockError) {
    if (/OUT_OF_STOCK/.test(stockError.message)) {
      const what = stockError.message.split('OUT_OF_STOCK:')[1] || 'an item in your bag';
      return fail(`Sorry, ${what} just sold out. Please update your bag and try again.`, 409);
    }
    console.error('Stock reservation failed:', stockError.message);
    return fail('Checkout is temporarily unavailable. Please try again shortly.', 503);
  }
  const releaseStock = () =>
    admin.rpc('release_stock', { items: lineItems, ref: orderId, reason: 'checkout_failed' }).then(({ error }) => {
      if (error) console.error('Stock release failed:', error.message);
    });

  const payment = await createPayment({
    orderId,
    provider: paymentProvider,
    amount: total,
    customerEmail: email,
    phoneNumber: formatRwandaPhone(momoNumber),
  });
  if (!payment.success) {
    await releaseStock();
    return fail(payment.message || 'Payment was not completed. Please try again.', 402);
  }

  const receiptToken = randomUUID().replace(/-/g, '');
  const order = {
    id: orderId,
    user_id: user?.id ?? null,
    status: payment.status === 'Completed' ? 'Confirmed' : 'Pending',
    items: lineItems,
    subtotal,
    discount_code: discount.code,
    discount_amount: discount.amount,
    shipping_fee: shippingFee,
    total_amount: total,
    currency: 'RWF',
    shipping_address: {
      first_name: shippingAddress.first_name,
      last_name: shippingAddress.last_name,
      phone: formatRwandaPhone(shippingAddress.phone || contact.phone),
      country: 'Rwanda',
      province: getProvinceForDistrict(district),
      district,
      city: district,
      address_line: shippingAddress.address_line,
      landmark: shippingAddress.landmark || null,
    },
    customer_name: String(contact?.fullName || '').trim() || null,
    customer_email: email,
    customer_phone: formatRwandaPhone(contact.phone),
    payment_provider: paymentProvider,
    transaction_id: payment.transactionId,
    receipt_token: receiptToken,
    client_ip: ip,
  };

  const { error } = await admin.from('orders').insert(order);
  if (error) {
    console.error('Order insert failed:', error.message);
    await releaseStock();
    return fail(
      `Your payment went through but we could not save your order. Please contact us with reference ${orderNumber(orderId)} and we will sort it out.`,
      500
    );
  }

  // Loyalty points for signed-in customers, once the order is paid
  const points = pointsForPurchase(goodsTotal);
  if (user && points > 0 && order.status === 'Confirmed') {
    const { error: pointsError } = await admin.from('loyalty_points').insert({
      user_id: user.id,
      points,
      transaction_type: 'Purchase',
      description: `Earned from order #${orderNumber(orderId)}`,
    });
    if (pointsError) console.error('Points insert failed:', pointsError.message);
  }

  // The customer ticked "email me news and offers" at checkout
  if (marketingOptIn === true) {
    try {
      await subscribe(admin, { email, fullName: order.customer_name, userId: user?.id, source: 'checkout', ip });
    } catch (err) {
      console.error('Newsletter sign-up at checkout failed:', err.message);
    }
  }

  await Promise.all([sendOrderReceived({ order, origin }), sendNewOrderAlert({ admin, order, origin })]);

  return NextResponse.json({ orderId, receiptToken, total, status: order.status });
}
