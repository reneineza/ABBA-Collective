'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/lib/context/AuthContext';
import { useCatalog } from '@/lib/context/CatalogContext';
import {
  listPromotions,
  savePromotion,
  deletePromotion,
  listDiscountCodes,
  saveDiscountCode,
  deleteDiscountCode,
  statusOf,
  toKigaliInput,
  fromKigaliInput,
} from '@/lib/promotions';
import { formatCurrency } from '@/lib/utils/formatCurrency';
import { Plus, Pencil, Trash2, X, Percent, Tag } from 'lucide-react';

const inputClass = 'w-full p-2.5 text-xs bg-charcoal-dark border border-gold/30 text-ivory focus:outline-none focus:border-gold';
const labelClass = 'text-[10px] uppercase tracking-widest text-gold font-semibold';

const STATUS_STYLES = {
  running: ['Running', 'text-green-300 border-green-400/40'],
  scheduled: ['Scheduled', 'text-yellow-300 border-yellow-400/40'],
  ended: ['Ended', 'text-ivory/40 border-ivory/20'],
  off: ['Off', 'text-ivory/40 border-ivory/20'],
};

function StatusBadge({ item }) {
  const [label, style] = STATUS_STYLES[statusOf(item)];
  return <span className={`text-[9px] uppercase tracking-widest font-semibold border px-1.5 py-0.5 rounded-sm ${style}`}>{label}</span>;
}

const shortDate = (iso) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kigali' });

function period(item) {
  const from = statusOf(item) === 'scheduled' ? `From ${shortDate(item.starts_at)}` : `Since ${shortDate(item.starts_at)}`;
  return item.ends_at ? `${from} · until ${shortDate(item.ends_at)}` : `${from} · no end date`;
}

function Modal({ title, onClose, onSubmit, saving, children }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <form onSubmit={onSubmit} className="bg-charcoal border border-gold/30 p-6 rounded-sm space-y-4 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center">
          <h3 className="font-serif-luxury text-xl font-bold text-ivory">{title}</h3>
          <button type="button" onClick={onClose} className="text-ivory/60 hover:text-gold">
            <X size={18} />
          </button>
        </div>
        {children}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="text-xs uppercase text-ivory/60">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 bg-gold text-charcoal text-xs font-bold uppercase disabled:opacity-50">
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}

function Period({ form, setForm }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <label className={labelClass}>
        Starts (Kigali time)
        <input
          type="datetime-local"
          required
          value={form.starts_at}
          onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
          className={`${inputClass} [color-scheme:dark] mt-1`}
        />
      </label>
      <label className={labelClass}>
        Ends (optional)
        <input
          type="datetime-local"
          value={form.ends_at}
          onChange={(e) => setForm({ ...form, ends_at: e.target.value })}
          className={`${inputClass} [color-scheme:dark] mt-1`}
        />
      </label>
    </div>
  );
}

export default function AdminPromotionsPage() {
  const [tab, setTab] = useState('sales');
  const [message, setMessage] = useState({ type: '', text: '' });

  return (
    <div className="space-y-6">
      <div className="border-b border-gold/20 pb-4">
        <h2 className="font-serif-luxury text-2xl font-bold text-ivory">Discounts & Sales</h2>
        <p className="text-xs text-ivory/60 font-light">
          Sales lower prices in the shop and in the store for a period. Discount codes are typed in at checkout.
        </p>
      </div>

      <div className="flex gap-6 border-b border-gold/20 text-xs uppercase tracking-widest font-semibold">
        {[
          ['sales', 'Sales'],
          ['codes', 'Discount Codes'],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => {
              setTab(key);
              setMessage({ type: '', text: '' });
            }}
            className={`pb-3 border-b-2 ${tab === key ? 'border-gold text-gold' : 'border-transparent text-ivory/50 hover:text-ivory'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {message.text && (
        <div
          className={`p-3 text-xs rounded-sm border ${
            message.type === 'error' ? 'bg-red-900/20 border-red-500/30 text-red-300' : 'bg-olive/30 border-gold/30 text-gold'
          }`}
        >
          {message.text}
        </div>
      )}

      {tab === 'sales' ? <SalesTab setMessage={setMessage} /> : <CodesTab setMessage={setMessage} />}
    </div>
  );
}

// ---------------------------------------------------------------- Sales

const emptySale = () => ({
  name: '',
  percent_off: '',
  applies_to: 'all',
  collection_id: '',
  category_id: '',
  product_ids: [],
  starts_at: toKigaliInput(new Date().toISOString()),
  ends_at: '',
  active: true,
});

function SalesTab({ setMessage }) {
  const { user } = useAuth();
  const { allProducts, collections, categories, reload: reloadCatalog } = useCatalog();
  const [sales, setSales] = useState([]);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = () => listPromotions().then(setSales).catch((err) => setMessage({ type: 'error', text: err.message }));
  useEffect(() => {
    load();
  }, []);

  // Shop prices come from the catalogue, so refresh it after any change
  const afterChange = async (text) => {
    setMessage({ type: 'success', text });
    await Promise.all([load(), reloadCatalog()]);
  };

  const target = (sale) => {
    if (sale.applies_to === 'all') return 'Everything';
    if (sale.applies_to === 'collection') return `Collection: ${collections.find((c) => c.id === sale.collection_id)?.name || '—'}`;
    if (sale.applies_to === 'category') return `Category: ${categories.find((c) => c.id === sale.category_id)?.name || '—'}`;
    const names = sale.product_ids.map((id) => allProducts.find((p) => p.id === id)?.name).filter(Boolean);
    return `Products: ${names.join(', ') || '—'}`;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (form.applies_to === 'products' && form.product_ids.length === 0) {
      setMessage({ type: 'error', text: 'Choose at least one product.' });
      return;
    }
    setSaving(true);
    setMessage({ type: '', text: '' });
    const values = {
      name: form.name.trim(),
      percent_off: Number(form.percent_off),
      applies_to: form.applies_to,
      collection_id: form.applies_to === 'collection' ? form.collection_id : null,
      category_id: form.applies_to === 'category' ? form.category_id : null,
      product_ids: form.applies_to === 'products' ? form.product_ids : [],
      starts_at: fromKigaliInput(form.starts_at),
      ends_at: fromKigaliInput(form.ends_at),
      active: form.active,
    };
    try {
      if (form.id) await savePromotion(values, form.id);
      else await savePromotion({ ...values, created_by: user.id });
      setForm(null);
      await afterChange(`Sale "${values.name}" saved.`);
    } catch (err) {
      setMessage({ type: 'error', text: 'Could not save the sale: ' + err.message });
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (sale) => {
    try {
      await savePromotion({ active: !sale.active }, sale.id);
      await afterChange(`Sale "${sale.name}" switched ${sale.active ? 'off' : 'on'}.`);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const remove = async (sale) => {
    if (!confirm(`Delete the sale "${sale.name}"? Past orders keep the prices they were sold at.`)) return;
    try {
      await deletePromotion(sale.id);
      await afterChange(`Sale "${sale.name}" deleted.`);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const onSaleNow = allProducts.filter((p) => p.sale);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <p className="text-xs text-ivory/60 max-w-2xl">
          {onSaleNow.length > 0
            ? `${onSaleNow.length} product${onSaleNow.length === 1 ? ' is' : 's are'} on sale right now. If several sales cover a product, the biggest discount applies.`
            : 'Nothing is on sale right now.'}
        </p>
        <button
          onClick={() => setForm(emptySale())}
          className="px-5 py-2.5 bg-gold text-charcoal text-xs uppercase tracking-widest font-bold flex items-center gap-1.5 w-fit shrink-0"
        >
          <Plus size={16} /> New Sale
        </button>
      </div>

      {sales.length === 0 ? (
        <p className="text-xs text-ivory/50 border border-dashed border-gold/20 p-8 text-center">No sales yet.</p>
      ) : (
        <div className="space-y-3">
          {sales.map((sale) => (
            <div key={sale.id} className="bg-charcoal border border-gold/20 p-4 rounded-sm flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 shrink-0 border border-gold/40 text-gold flex items-center justify-center font-bold text-sm">
                  -{sale.percent_off}%
                </div>
                <div className="space-y-0.5">
                  <p className="font-bold text-ivory text-sm flex items-center gap-2">
                    {sale.name} <StatusBadge item={sale} />
                  </p>
                  <p className="text-[11px] text-ivory/70">{target(sale)}</p>
                  <p className="text-[10px] text-ivory/40">{period(sale)}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={() => toggle(sale)} className="text-[10px] uppercase tracking-widest font-semibold text-gold hover:text-ivory">
                  {sale.active ? 'Switch off' : 'Switch on'}
                </button>
                <button
                  onClick={() =>
                    setForm({
                      ...sale,
                      percent_off: String(sale.percent_off),
                      collection_id: sale.collection_id || '',
                      category_id: sale.category_id || '',
                      starts_at: toKigaliInput(sale.starts_at),
                      ends_at: toKigaliInput(sale.ends_at),
                    })
                  }
                  className="p-1.5 text-ivory/60 hover:text-gold"
                  title="Edit"
                >
                  <Pencil size={14} />
                </button>
                <button onClick={() => remove(sale)} className="p-1.5 text-red-400 hover:text-red-300" title="Delete">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {form && (
        <Modal title={form.id ? 'Edit Sale' : 'New Sale'} onClose={() => setForm(null)} onSubmit={handleSave} saving={saving}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className={`${labelClass} sm:col-span-2`}>
              Name (shown to customers)
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Christmas Sale"
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className={labelClass}>
              Percent off
              <div className="relative mt-1">
                <input
                  type="number"
                  min="1"
                  max="90"
                  required
                  value={form.percent_off}
                  onChange={(e) => setForm({ ...form, percent_off: e.target.value })}
                  className={inputClass}
                />
                <Percent size={12} className="absolute right-3 top-3 text-ivory/40" />
              </div>
            </label>
          </div>

          <label className={`${labelClass} block`}>
            Applies to
            <select value={form.applies_to} onChange={(e) => setForm({ ...form, applies_to: e.target.value })} className={`${inputClass} mt-1`}>
              <option value="all">Everything in the shop</option>
              <option value="collection">One collection</option>
              <option value="category">One category</option>
              <option value="products">Chosen products</option>
            </select>
          </label>

          {form.applies_to === 'collection' && (
            <select required value={form.collection_id} onChange={(e) => setForm({ ...form, collection_id: e.target.value })} className={inputClass}>
              <option value="">Choose a collection…</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          {form.applies_to === 'category' && (
            <select required value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className={inputClass}>
              <option value="">Choose a category…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          {form.applies_to === 'products' && (
            <div className="border border-gold/15 p-3 rounded-sm max-h-48 overflow-y-auto space-y-1.5">
              {allProducts.map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-xs text-ivory/80 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.product_ids.includes(p.id)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        product_ids: e.target.checked ? [...form.product_ids, p.id] : form.product_ids.filter((id) => id !== p.id),
                      })
                    }
                    className="accent-[#BFA355]"
                  />
                  {p.name} <span className="text-ivory/40">· {formatCurrency(p.list_price)}</span>
                </label>
              ))}
            </div>
          )}

          <Period form={form} setForm={setForm} />

          <label className="flex items-center gap-2 text-xs text-ivory/80 cursor-pointer">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="accent-[#BFA355]" />
            Switched on
          </label>
          <p className="text-[10px] text-ivory/40">
            Sale prices apply on the website and to in-store sales. Prices are rounded to the nearest franc.
          </p>
        </Modal>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Discount codes

const emptyCode = () => ({
  code: '',
  description: '',
  kind: 'percent',
  value: '',
  min_subtotal: '',
  starts_at: toKigaliInput(new Date().toISOString()),
  ends_at: '',
  max_uses: '',
  once_per_customer: false,
  active: true,
});

function CodesTab({ setMessage }) {
  const { user } = useAuth();
  const [codes, setCodes] = useState([]);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = () => listDiscountCodes().then(setCodes).catch((err) => setMessage({ type: 'error', text: err.message }));
  useEffect(() => {
    load();
  }, []);

  const describe = (c) => (c.kind === 'percent' ? `${Number(c.value)}% off` : `${formatCurrency(c.value)} off`);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage({ type: '', text: '' });
    const values = {
      code: form.code,
      description: form.description.trim() || null,
      kind: form.kind,
      value: Number(form.value),
      min_subtotal: Number(form.min_subtotal || 0),
      starts_at: fromKigaliInput(form.starts_at),
      ends_at: fromKigaliInput(form.ends_at),
      max_uses: form.max_uses ? Number(form.max_uses) : null,
      once_per_customer: form.once_per_customer,
      active: form.active,
    };
    try {
      if (form.id) await saveDiscountCode(values, form.id);
      else await saveDiscountCode({ ...values, created_by: user.id });
      setForm(null);
      setMessage({ type: 'success', text: `Code ${values.code.trim().toUpperCase()} saved.` });
      await load();
    } catch (err) {
      const text = /duplicate|unique/i.test(err.message)
        ? 'That code already exists.'
        : /code_check|violates check constraint "discount_codes_code_check"/.test(err.message)
          ? 'Codes are 3–30 letters, numbers, - or _ (no spaces).'
          : 'Could not save the code: ' + err.message;
      setMessage({ type: 'error', text });
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (c) => {
    try {
      await saveDiscountCode({ active: !c.active }, c.id);
      await load();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const remove = async (c) => {
    const note = c.uses > 0 ? ` It was used ${c.uses} time(s); switching it off keeps its history easier to read.` : '';
    if (!confirm(`Delete the code ${c.code}?${note}`)) return;
    try {
      await deleteDiscountCode(c.id);
      await load();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <p className="text-xs text-ivory/60 max-w-2xl">
          A code takes money off the goods (not delivery), on top of any sale prices. Uses count website orders that weren't
          cancelled. For in-store sales, use the discount field when recording the sale.
        </p>
        <button
          onClick={() => setForm(emptyCode())}
          className="px-5 py-2.5 bg-gold text-charcoal text-xs uppercase tracking-widest font-bold flex items-center gap-1.5 w-fit shrink-0"
        >
          <Plus size={16} /> New Code
        </button>
      </div>

      {codes.length === 0 ? (
        <p className="text-xs text-ivory/50 border border-dashed border-gold/20 p-8 text-center">No discount codes yet.</p>
      ) : (
        <div className="space-y-3">
          {codes.map((c) => (
            <div key={c.id} className="bg-charcoal border border-gold/20 p-4 rounded-sm flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
              <div className="space-y-0.5">
                <p className="font-bold text-ivory text-sm flex items-center gap-2">
                  <Tag size={14} className="text-gold" />
                  <span className="font-mono tracking-wider">{c.code}</span>
                  <StatusBadge item={c} />
                </p>
                <p className="text-[11px] text-ivory/70">
                  {describe(c)}
                  {Number(c.min_subtotal) > 0 && ` · orders from ${formatCurrency(c.min_subtotal)}`}
                  {c.once_per_customer && ' · once per customer'}
                  {c.description && ` · ${c.description}`}
                </p>
                <p className="text-[10px] text-ivory/40">{period(c)}</p>
                <p className="text-[10px] text-gold">
                  Used {c.uses}
                  {c.max_uses ? ` of ${c.max_uses}` : ''} time{c.uses === 1 ? '' : 's'}
                  {c.given > 0 && ` · ${formatCurrency(c.given)} given in discounts`}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={() => toggle(c)} className="text-[10px] uppercase tracking-widest font-semibold text-gold hover:text-ivory">
                  {c.active ? 'Switch off' : 'Switch on'}
                </button>
                <button
                  onClick={() =>
                    setForm({
                      ...c,
                      value: String(Number(c.value)),
                      description: c.description || '',
                      min_subtotal: Number(c.min_subtotal) ? String(Number(c.min_subtotal)) : '',
                      max_uses: c.max_uses ? String(c.max_uses) : '',
                      starts_at: toKigaliInput(c.starts_at),
                      ends_at: toKigaliInput(c.ends_at),
                    })
                  }
                  className="p-1.5 text-ivory/60 hover:text-gold"
                  title="Edit"
                >
                  <Pencil size={14} />
                </button>
                <button onClick={() => remove(c)} className="p-1.5 text-red-400 hover:text-red-300" title="Delete">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {form && (
        <Modal title={form.id ? `Edit Code ${form.code}` : 'New Discount Code'} onClose={() => setForm(null)} onSubmit={handleSave} saving={saving}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className={labelClass}>
              Code
              <input
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/\s/g, '') })}
                placeholder="e.g. NOEL10"
                maxLength={30}
                className={`${inputClass} mt-1 font-mono tracking-wider`}
              />
            </label>
            <label className={labelClass}>
              Note (shown at checkout, optional)
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="e.g. Christmas offer"
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className={labelClass}>
              Discount type
              <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })} className={`${inputClass} mt-1`}>
                <option value="percent">Percentage off</option>
                <option value="amount">Fixed amount off (RWF)</option>
              </select>
            </label>
            <label className={labelClass}>
              {form.kind === 'percent' ? 'Percent off (1–90)' : 'Amount off (RWF)'}
              <input
                type="number"
                min="1"
                max={form.kind === 'percent' ? 90 : undefined}
                required
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className={labelClass}>
              Minimum order (RWF, optional)
              <input
                type="number"
                min="0"
                value={form.min_subtotal}
                onChange={(e) => setForm({ ...form, min_subtotal: e.target.value })}
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className={labelClass}>
              Total uses allowed (optional)
              <input
                type="number"
                min="1"
                value={form.max_uses}
                onChange={(e) => setForm({ ...form, max_uses: e.target.value })}
                placeholder="Unlimited"
                className={`${inputClass} mt-1`}
              />
            </label>
          </div>

          <Period form={form} setForm={setForm} />

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs text-ivory/80 cursor-pointer">
              <input
                type="checkbox"
                checked={form.once_per_customer}
                onChange={(e) => setForm({ ...form, once_per_customer: e.target.checked })}
                className="accent-[#BFA355]"
              />
              Once per customer (by email address)
            </label>
            <label className="flex items-center gap-2 text-xs text-ivory/80 cursor-pointer">
              <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="accent-[#BFA355]" />
              Switched on
            </label>
          </div>
        </Modal>
      )}
    </div>
  );
}
