// Shop events for Google Analytics 4 (standard e-commerce events, in RWF). They are only
// sent when Analytics is running, i.e. the visitor accepted analytics cookies; otherwise
// nothing happens. Page views are recorded by Google Analytics itself.
const CURRENCY = 'RWF';

function send(name, params) {
  if (typeof window !== 'undefined' && typeof window.gtag === 'function') window.gtag('event', name, params);
}

// Product or bag line → GA item
function gaItem({ id, productId, name, category, collection, color, size, price }, quantity = 1) {
  return {
    item_id: id || productId,
    item_name: name,
    item_category: category || collection || undefined,
    item_variant: [color, size].filter(Boolean).join(' / ') || undefined,
    price: Number(price) || 0,
    quantity,
  };
}

const bagItems = (cart) => cart.map((line) => gaItem(line, line.quantity));
const bagValue = (cart) => cart.reduce((sum, line) => sum + Number(line.price) * line.quantity, 0);

export function trackProductView(product) {
  send('view_item', { currency: CURRENCY, value: Number(product.price) || 0, items: [gaItem(product)] });
}

export function trackAddToCart(product, quantity = 1, { size, color } = {}) {
  send('add_to_cart', {
    currency: CURRENCY,
    value: (Number(product.price) || 0) * quantity,
    items: [gaItem({ ...product, size, color }, quantity)],
  });
}

export function trackCheckoutStarted(cart) {
  send('begin_checkout', { currency: CURRENCY, value: bagValue(cart), items: bagItems(cart) });
}

// Sent when the order is placed (payment is arranged afterwards while payments are manual)
export function trackPurchase(orderId, total, cart) {
  send('purchase', { transaction_id: orderId, currency: CURRENCY, value: Number(total) || 0, items: bagItems(cart) });
}
