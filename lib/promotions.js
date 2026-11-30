// Sales (price promotions) and discount codes, managed on the admin Discounts & Sales page.
// The database works out sale prices (public.current_sale) and checks codes
// (public.check_discount_code); this file only reads and saves the settings.
import { getBrowserClient } from '@/lib/supabase';

function check({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

// Kigali is UTC+2 all year. <input type="datetime-local"> values are Kigali times.
export const toKigaliInput = (iso) =>
  iso ? new Date(iso).toLocaleString('sv-SE', { timeZone: 'Africa/Kigali' }).replace(' ', 'T').slice(0, 16) : '';
export const fromKigaliInput = (value) => (value ? `${value}:00+02:00` : null);

// 'scheduled' | 'running' | 'ended' | 'off'
export function statusOf(item, now = Date.now()) {
  if (!item.active) return 'off';
  if (new Date(item.starts_at).getTime() > now) return 'scheduled';
  if (item.ends_at && new Date(item.ends_at).getTime() <= now) return 'ended';
  return 'running';
}

// ---- Sales ----

export async function listPromotions() {
  return check(await getBrowserClient().from('promotions').select('*').order('created_at', { ascending: false }));
}

export async function savePromotion(values, id) {
  const supabase = getBrowserClient();
  if (id) return check(await supabase.from('promotions').update(values).eq('id', id));
  return check(await supabase.from('promotions').insert(values));
}

export async function deletePromotion(id) {
  check(await getBrowserClient().from('promotions').delete().eq('id', id));
}

// ---- Discount codes ----

export async function listDiscountCodes() {
  const supabase = getBrowserClient();
  const [codes, stats] = await Promise.all([
    supabase.from('discount_codes').select('*').order('created_at', { ascending: false }),
    supabase.rpc('discount_code_stats'),
  ]);
  const usage = Object.fromEntries((check(stats) || []).map((s) => [s.code, s]));
  return check(codes).map((c) => ({ ...c, uses: Number(usage[c.code]?.uses || 0), given: Number(usage[c.code]?.discount_total || 0) }));
}

export async function saveDiscountCode(values, id) {
  const supabase = getBrowserClient();
  if (id) return check(await supabase.from('discount_codes').update(values).eq('id', id));
  return check(await supabase.from('discount_codes').insert(values));
}

export async function deleteDiscountCode(id) {
  check(await getBrowserClient().from('discount_codes').delete().eq('id', id));
}
