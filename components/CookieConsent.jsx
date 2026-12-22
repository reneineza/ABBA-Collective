'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { GA_ID, SETTINGS_EVENT, getConsent, setConsent } from '@/lib/analytics/consent';

// Asks before Google Analytics cookies are used. Shown on the shop (not the back office)
// when no choice has been made yet, or again from the footer's "Cookie settings".
export default function CookieConsent() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!GA_ID) return;
    if (getConsent() === null) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener(SETTINGS_EVENT, reopen);
    return () => window.removeEventListener(SETTINGS_EVENT, reopen);
  }, []);

  if (!GA_ID || !open || pathname?.startsWith('/admin')) return null;

  const choose = (analytics) => {
    setConsent(analytics);
    setOpen(false);
  };

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie choices"
      className="fixed inset-x-3 bottom-3 sm:left-auto sm:right-6 sm:bottom-6 sm:max-w-md z-[60] bg-charcoal text-ivory border border-gold/40 shadow-2xl rounded-sm p-5 space-y-4"
    >
      <div className="space-y-2">
        <p className="text-[10px] uppercase tracking-luxurious text-gold font-semibold">✦ Your Privacy ✦</p>
        <p className="text-xs leading-relaxed text-ivory/85">
          We use essential cookies to keep you signed in and remember your bag. With your permission, we&apos;d also like to
          use Google Analytics cookies to understand how visitors use our site, so we can improve it.{' '}
          <Link href="/cookie-policy" className="text-gold underline hover:text-ivory">
            Cookie Policy
          </Link>
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => choose(false)}
          className="py-2.5 border border-ivory/30 text-ivory hover:bg-ivory/10 text-[11px] uppercase tracking-widest font-bold transition-colors"
        >
          Decline
        </button>
        <button
          onClick={() => choose(true)}
          className="py-2.5 bg-gold text-charcoal hover:bg-ivory text-[11px] uppercase tracking-widest font-bold transition-colors"
        >
          Accept
        </button>
      </div>
    </div>
  );
}
