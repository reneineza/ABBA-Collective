import React from 'react';
import Link from 'next/link';
import { BUSINESS_CONTACT } from '@/lib/utils/rwanda';
import { GA_ID } from '@/lib/analytics/consent';

export const metadata = {
  title: 'Privacy Policy | ABBA',
  description: 'Learn how ABBA collects, uses, and safeguards client personal information.',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="bg-ivory text-charcoal py-16 sm:py-24">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="border-b border-charcoal/10 pb-6 space-y-2">
          <span className="text-gold text-xs uppercase tracking-luxurious font-semibold block">
            ✦ Legal Governance ✦
          </span>
          <h1 className="font-serif-luxury text-4xl font-bold text-charcoal">
            Privacy Policy
          </h1>
          <p className="text-xs text-charcoal/60">Effective Date: 20 November 2026</p>
        </div>

        <div className="space-y-6 text-xs sm:text-sm text-charcoal/80 font-light leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-serif-luxury text-2xl font-bold text-charcoal">1. Information We Collect</h2>
            <p>
              When you visit or place an order with ABBA, we collect information necessary to process your purchase, including your full name, delivery address, email address, and phone number. Mobile Money and card payments are processed directly by MTN, Airtel, and our card payment provider; we do not store your Mobile Money PIN or full card details.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif-luxury text-2xl font-bold text-charcoal">2. How We Use Your Information</h2>
            <p>
              Your data is exclusively used for order fulfillment, client communication, identity verification, and optional editorial newsletter notifications. We never sell, rent, or trade client information to third parties.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif-luxury text-2xl font-bold text-charcoal">3. Data Security & Storage</h2>
            <p>
              We implement Row Level Security (RLS), SSL transport encryption, and Supabase security infrastructure to protect your personal identity and transaction history. Some of our service providers (such as our hosting and database providers) may store data on servers located outside Rwanda.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif-luxury text-2xl font-bold text-charcoal">4. Your Rights</h2>
            <p>
              We process personal data in accordance with Law Nº 058/2021 of 13/10/2021 relating to the protection of personal data and privacy in Rwanda. You have the right to access the personal data we hold about you, to request its correction or deletion, and to object to its use for marketing, including unsubscribing from our newsletter at any time.
            </p>
            <p>
              To exercise these rights, contact us at <strong>{BUSINESS_CONTACT.email}</strong> or <strong>{BUSINESS_CONTACT.phone}</strong>.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif-luxury text-2xl font-bold text-charcoal">5. Cookies</h2>
            <p>
              We use cookies and browser storage that keep you signed in and remember your shopping bag and wishlist.
              {GA_ID
                ? ' With your permission only, we also use Google Analytics to understand how visitors use the site; you can change your choice anytime with Cookie Settings at the bottom of the page.'
                : ' We do not use analytics or tracking cookies.'}{' '}
              We do not use advertising cookies. See our <Link href="/cookie-policy" className="text-gold underline hover:text-charcoal">Cookie Policy</Link> for the full list.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
