'use client';

import React, { useEffect, useState } from 'react';
import { Mail, Loader2 } from 'lucide-react';

// Account page: the customer's own newsletter consent (order emails always still arrive)
export default function EmailPreferences() {
  const [subscribed, setSubscribed] = useState(null); // null while loading
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const call = async (action) => {
    const res = await fetch('/api/newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(action === 'subscribe' ? { action, source: 'account' } : { action }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Could not update your email preferences.');
    return data.subscribed;
  };

  useEffect(() => {
    call('status').then(setSubscribed).catch(() => setSubscribed(false));
  }, []);

  const toggle = async () => {
    setSaving(true);
    setError('');
    try {
      setSubscribed(await call(subscribed ? 'unsubscribe' : 'subscribe'));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-ivory-light border border-charcoal/10 rounded-sm p-6 space-y-3">
      <h3 className="font-serif-luxury text-xl font-bold text-charcoal flex items-center gap-2">
        <Mail size={18} className="text-gold" /> Email Preferences
      </h3>
      <label className="flex items-start gap-3 text-xs text-charcoal/80 cursor-pointer">
        <input
          type="checkbox"
          checked={Boolean(subscribed)}
          onChange={toggle}
          disabled={subscribed === null || saving}
          className="mt-0.5 accent-[#3B3418]"
        />
        <span>
          Email me about new collections, journal entries and offers.
          <span className="block text-[11px] text-charcoal/50 mt-1">
            Order confirmations and delivery updates are always sent, whatever you choose here.
          </span>
        </span>
        {(subscribed === null || saving) && <Loader2 size={14} className="animate-spin text-charcoal/40" />}
      </label>
      {error && <p className="text-[11px] text-red-600">{error}</p>}
    </div>
  );
}
