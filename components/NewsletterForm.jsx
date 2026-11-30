'use client';

import React, { useState } from 'react';
import { ArrowRight, Check, Loader2 } from 'lucide-react';

export default function NewsletterForm({ darkTheme = false }) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // 'idle' | 'loading' | 'success' | 'error'
  const [message, setMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      setStatus('error');
      setMessage('Please enter a valid email address.');
      return;
    }

    setStatus('loading');
    setMessage('');

    try {
      // The server records consent and adds the address to the Brevo list
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'subscribe', email: email.trim(), source: 'footer' }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Subscription failed');
      }

      setStatus('success');
      setMessage('Welcome to ABBA. You are subscribed.');
      setEmail('');
    } catch (err) {
      console.error('Newsletter subscription failed:', err.message);
      setStatus('error');
      setMessage(err.message && err.message !== 'Subscription failed' ? err.message : 'We could not subscribe you right now. Please try again in a moment.');
    }
  };

  return (
    <div className="w-full">
      {status === 'success' ? (
        <div className={`p-4 rounded-sm border flex items-center gap-3 ${
          darkTheme ? 'bg-olive/30 border-gold/40 text-ivory' : 'bg-olive/10 border-olive text-olive'
        }`}>
          <Check size={18} className="text-gold flex-shrink-0" />
          <p className="text-xs font-medium tracking-wide">{message}</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="relative flex items-center">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              className={`w-full py-3.5 pl-4 pr-12 text-xs tracking-wide focus:outline-none transition-all ${
                darkTheme
                  ? 'bg-ivory/10 text-ivory placeholder-ivory/40 border border-ivory/20 focus:border-gold'
                  : 'bg-ivory-light text-charcoal placeholder-charcoal/40 border border-charcoal/20 focus:border-olive'
              }`}
              disabled={status === 'loading'}
            />
            <button
              type="submit"
              disabled={status === 'loading'}
              className={`absolute right-1 p-2.5 transition-colors ${
                darkTheme
                  ? 'text-gold hover:text-ivory'
                  : 'text-olive hover:text-charcoal'
              }`}
              aria-label="Subscribe to newsletter"
            >
              {status === 'loading' ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <ArrowRight size={16} />
              )}
            </button>
          </div>
          {status === 'error' && (
            <p className="text-[11px] text-red-400 font-light pt-1">{message}</p>
          )}
        </form>
      )}
    </div>
  );
}
