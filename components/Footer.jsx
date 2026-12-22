'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import NewsletterForm from './NewsletterForm';
import BrandLogo from './BrandLogo';
import { GA_ID, openCookieSettings } from '@/lib/analytics/consent';

export default function Footer() {
  const pathname = usePathname();

  if (pathname?.startsWith('/admin')) {
    return null;
  }

  return (
    <footer className="relative bg-charcoal text-ivory pt-16 pb-12 border-t border-gold/20 overflow-hidden">
      {/* Brand Mark Pattern, fading out below the scripture */}
      <div aria-hidden="true" className="brand-pattern-mark text-gold absolute inset-x-0 top-0 h-80 opacity-[0.07]" />
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-charcoal/40 to-charcoal pointer-events-none" />

      {/* Scripture Anchor Section */}
      <div className="relative max-w-4xl mx-auto text-center px-4 mb-16 border-b border-ivory/10 pb-12">
        <span className="text-gold text-xs tracking-luxurious uppercase block mb-3">
          ✦ Sacred Foundation ✦
        </span>
        <blockquote className="font-serif-luxury text-xl sm:text-2xl italic leading-relaxed text-ivory/90 font-light mb-4">
          "For you did not receive the spirit of slavery to fall back into fear, but you have received the Spirit of adoption by whom we cry, 'Abba! Father!'"
        </blockquote>
        <cite className="text-xs uppercase tracking-widest text-gold not-italic font-medium">
          — Romans 8:15
        </cite>
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-12 mb-16">
          {/* Brand Identity & Mission (Col 1-5) */}
          <div className="md:col-span-5 space-y-4">
            <Link href="/" aria-label="ABBA home" className="inline-block">
              <BrandLogo
                title="ABBA"
                className="h-12 w-auto"
                markClassName="text-gold"
                wordmarkClassName="text-ivory"
              />
            </Link>
            <p className="text-sm text-ivory/70 leading-relaxed max-w-md font-light">
              ABBA is a luxury faith-driven apparel house creating meaningful garments inspired by biblical identity. Designed with uncompromising craftsmanship and quiet elegance.
            </p>
            <div className="pt-2">
              <p className="text-xs tracking-widest uppercase text-gold font-medium">
                Motto: "Identity Received. Grace Revealed."
              </p>
            </div>
          </div>

          {/* Navigation Links (Col 6-7) */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs tracking-luxurious uppercase font-semibold text-gold mb-4">
              Explore ABBA
            </h3>
            <ul className="space-y-2.5 text-xs tracking-widest uppercase text-ivory/75 font-light">
              <li>
                <Link href="/shop" className="hover:text-gold transition-colors">
                  Shop Collection
                </Link>
              </li>
              <li>
                <Link href="/collections" className="hover:text-gold transition-colors">
                  Featured Collections
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-gold transition-colors">
                  Our Brand Story
                </Link>
              </li>
              <li>
                <Link href="/faith" className="hover:text-gold transition-colors">
                  Statement of Faith
                </Link>
              </li>
              <li>
                <Link href="/journal" className="hover:text-gold transition-colors">
                  The Journal
                </Link>
              </li>
              <li>
                <Link href="/size-guide" className="hover:text-gold transition-colors">
                  Size & Fit Guide
                </Link>
              </li>
            </ul>
          </div>

          {/* Newsletter Subscription (Col 8-12) */}
          <div className="md:col-span-4 space-y-4">
            <h3 className="text-xs tracking-luxurious uppercase font-semibold text-gold mb-2">
              Join ABBA
            </h3>
            <p className="text-xs text-ivory/70 leading-relaxed font-light">
              Receive quiet reflections on identity, early access to limited collection releases, and exclusive editorial drops.
            </p>
            <NewsletterForm darkTheme={true} />
          </div>
        </div>

        {/* Legal Policies Strip */}
        <div className="pt-8 border-t border-ivory/10 flex flex-wrap items-center justify-between text-xs text-ivory/50 font-light gap-4">
          <p>© {new Date().getFullYear()} ABBA. All rights reserved.</p>
          <div className="flex flex-wrap items-center space-x-6">
            <Link href="/size-guide" className="hover:text-gold transition-colors">
              Size Guide
            </Link>
            <Link href="/privacy-policy" className="hover:text-gold transition-colors">
              Privacy Policy
            </Link>
            <Link href="/cookie-policy" className="hover:text-gold transition-colors">
              Cookies
            </Link>
            {GA_ID && (
              <button type="button" onClick={openCookieSettings} className="hover:text-gold transition-colors">
                Cookie Settings
              </button>
            )}
            <Link href="/terms" className="hover:text-gold transition-colors">
              Terms
            </Link>
            <Link href="/shipping-policy" className="hover:text-gold transition-colors">
              Shipping
            </Link>
            <Link href="/returns-policy" className="hover:text-gold transition-colors">
              Returns
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
