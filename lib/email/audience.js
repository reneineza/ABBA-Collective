// Campaign audiences: newsletter subscribers (who agreed to marketing) narrowed down by what
// they bought on the website. Only subscribers who haven't unsubscribed are ever included.

const PAID_STATUSES = ['Confirmed', 'Processing', 'Shipped', 'Delivered'];
const DAY = 24 * 60 * 60 * 1000;

export const EMPTY_FILTERS = {
  who: 'all', // all | customers | non_customers
  districts: [],
  collectionId: '',
  categoryId: '',
  productId: '',
  minSpent: '',
  orderedWithinDays: '',
  notOrderedForDays: '',
};

// Per customer email: orders, money spent, last order, district and products bought
function customerStats(orders) {
  const stats = new Map();
  for (const o of orders) {
    if (!PAID_STATUSES.includes(o.status) || !o.customer_email) continue;
    const key = o.customer_email.trim().toLowerCase();
    const s = stats.get(key) || { orders: 0, spent: 0, last: null, district: null, name: null, productIds: new Set() };
    s.orders += 1;
    s.spent += Number(o.total_amount) || 0;
    if (!s.last || o.created_at > s.last) {
      s.last = o.created_at;
      s.district = o.shipping_address?.district || s.district;
      s.name = o.customer_name || s.name;
    }
    for (const item of o.items || []) if (item.product_id) s.productIds.add(item.product_id);
    stats.set(key, s);
  }
  return stats;
}

function toContact(sub, s) {
  const [first, ...rest] = String(sub.full_name || s?.name || '').trim().split(/\s+/);
  const attributes = {
    FIRSTNAME: first || undefined,
    LASTNAME: rest.join(' ') || undefined,
    DISTRICT: s?.district || undefined,
    ORDERS: s?.orders || 0,
    TOTAL_SPENT: Math.round(s?.spent || 0),
    LAST_ORDER: s?.last ? s.last.slice(0, 10) : undefined,
    SOURCE: sub.source || undefined,
  };
  for (const k of Object.keys(attributes)) if (attributes[k] === undefined) delete attributes[k];
  return { email: sub.email.trim().toLowerCase(), attributes };
}

// Pure: { subscribers, orders, products } + filters → Brevo contacts ({ email, attributes })
export function buildAudience({ subscribers, orders, products }, filters = EMPTY_FILTERS, now = Date.now()) {
  const f = { ...EMPTY_FILTERS, ...filters };
  const product = new Map(products.map((p) => [p.id, p]));
  const stats = customerStats(orders);
  const bought = (s, test) => s && [...s.productIds].some((id) => product.has(id) && test(product.get(id)));

  return subscribers
    .filter((sub) => !sub.unsubscribed_at)
    .filter((sub) => {
      const s = stats.get(sub.email.trim().toLowerCase());
      if (f.who === 'customers' && !s) return false;
      if (f.who === 'non_customers' && s) return false;
      if (f.districts.length && !(s && f.districts.includes(s.district))) return false;
      if (f.collectionId && !bought(s, (p) => p.collection_id === f.collectionId)) return false;
      if (f.categoryId && !bought(s, (p) => p.category_id === f.categoryId)) return false;
      if (f.productId && !(s && s.productIds.has(f.productId))) return false;
      if (f.minSpent && (s?.spent || 0) < Number(f.minSpent)) return false;
      if (f.orderedWithinDays && !(s && now - Date.parse(s.last) <= Number(f.orderedWithinDays) * DAY)) return false;
      if (f.notOrderedForDays && !(s && now - Date.parse(s.last) > Number(f.notOrderedForDays) * DAY)) return false;
      return true;
    })
    .map((sub) => toContact(sub, stats.get(sub.email.trim().toLowerCase())));
}

// Reads everything buildAudience needs, page by page (PostgREST returns 1,000 rows at most)
async function all(query) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await query().range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

export async function loadAudienceData(admin) {
  const [subscribers, orders, products] = await Promise.all([
    all(() => admin.from('newsletter_subscribers').select('id, email, full_name, source, unsubscribed_at').order('created_at')),
    all(() => admin.from('orders').select('customer_email, customer_name, total_amount, status, items, shipping_address, created_at').order('created_at')),
    all(() => admin.from('products').select('id, collection_id, category_id').order('id')),
  ]);
  return { subscribers, orders, products };
}
