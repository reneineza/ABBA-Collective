'use client';

import React, { useEffect, useState } from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { GA_ID, CONSENT_EVENT, getConsent, deleteAnalyticsCookies } from '@/lib/analytics/consent';

// Google Analytics 4, loaded only after the visitor accepts analytics cookies, and never
// for the back office (/admin), so staff work doesn't mix with customer data. Page views,
// including moves between pages inside the site, are recorded by GA itself.
export default function GoogleAnalytics({ nonce }) {
  const pathname = usePathname();
  const [consent, setConsentState] = useState(null);

  useEffect(() => {
    setConsentState(getConsent());
    const onChange = (e) => {
      setConsentState(e.detail);
      if (!e.detail) {
        window[`ga-disable-${GA_ID}`] = true;
        deleteAnalyticsCookies();
      }
    };
    window.addEventListener(CONSENT_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_EVENT, onChange);
  }, []);

  // Pause recording while in the back office (GA may already be loaded from the shop)
  const inAdmin = pathname?.startsWith('/admin');
  useEffect(() => {
    if (GA_ID) window[`ga-disable-${GA_ID}`] = inAdmin || consent !== true;
  }, [inAdmin, consent]);

  if (!GA_ID || consent !== true || inAdmin) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" nonce={nonce} />
      <Script id="ga-init" strategy="afterInteractive" nonce={nonce}>
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = gtag;
gtag('js', new Date());
gtag('config', '${GA_ID}');`}
      </Script>
    </>
  );
}
