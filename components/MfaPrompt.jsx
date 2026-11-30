'use client';

import React, { useState } from 'react';
import { ShieldCheck, Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/context/AuthContext';

// Second sign-in step for accounts with two-factor authentication.
// `dark` matches the admin login page; the default matches the shop.
export default function MfaPrompt({ onVerified, dark = false }) {
  const { verifyMfa, signOut } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const result = await verifyMfa(code);
    setLoading(false);
    if (!result.success) {
      setError(result.error);
      setCode('');
      return;
    }
    onVerified?.(result.profile);
  };

  const cancel = async () => {
    await signOut();
    window.location.href = '/login';
  };

  const text = dark ? 'text-ivory' : 'text-charcoal';
  const muted = dark ? 'text-ivory/60' : 'text-charcoal/60';
  return (
    <form onSubmit={submit} className="space-y-5 text-center">
      <ShieldCheck size={36} className="mx-auto text-gold" />
      <div className="space-y-1">
        <h2 className={`font-serif-luxury text-2xl font-bold ${text}`}>Two-Step Verification</h2>
        <p className={`text-xs ${muted}`}>Enter the 6-digit code from your authenticator app.</p>
      </div>
      <input
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        placeholder="000000"
        aria-label="6-digit code"
        className={`w-48 mx-auto block text-center text-2xl tracking-[0.5em] font-semibold py-3 border focus:outline-none ${
          dark ? 'bg-charcoal-dark border-gold/30 text-ivory focus:border-gold' : 'bg-ivory border-charcoal/20 text-charcoal focus:border-olive'
        }`}
      />
      {error && <p className="text-xs text-red-500">{error}</p>}
      <button
        type="submit"
        disabled={loading || code.length !== 6}
        className="w-full py-3.5 bg-gold text-charcoal hover:bg-gold-light transition-colors text-xs uppercase tracking-widest font-bold flex items-center justify-center gap-2 disabled:opacity-50"
      >
        {loading && <Loader2 size={14} className="animate-spin" />} Verify
      </button>
      <button type="button" onClick={cancel} className={`text-[11px] underline ${muted}`}>
        Sign in with a different account
      </button>
    </form>
  );
}
