import React from 'react';

export const metadata = {
  title: 'Terms of Service | ABBA',
  description: 'Review the terms and conditions governing the use of ABBA website and garment orders.',
};

export default function TermsPage() {
  return (
    <div className="bg-ivory text-charcoal py-16 sm:py-24">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="border-b border-charcoal/10 pb-6 space-y-2">
          <span className="text-gold text-xs uppercase tracking-luxurious font-semibold block">
            ✦ Legal Governance ✦
          </span>
          <h1 className="font-serif-luxury text-4xl font-bold text-charcoal">
            Terms of Service
          </h1>
          <p className="text-xs text-charcoal/60">Effective Date: 20 November 2026</p>
        </div>

        <div className="space-y-6 text-xs sm:text-sm text-charcoal/80 font-light leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-serif-luxury text-2xl font-bold text-charcoal">1. Brand Identity & Intellectual Property</h2>
            <p>
              All designs, photography, scripture reflections, logo marks, and narrative copy on ABBA remain the sole intellectual property of ABBA. Unauthorized replication is strictly prohibited.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif-luxury text-2xl font-bold text-charcoal">2. Garment Purchasing & Pricing</h2>
            <p>
              Prices listed across our store are denominated in Rwandan Francs (RWF). We reserve the right to update product pricing, variant stock levels, or collection drops at any time.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif-luxury text-2xl font-bold text-charcoal">3. Payments</h2>
            <p>
              We accept MTN MoMo and Airtel Money. All payments are in Rwandan Francs (RWF). After you place an order, we call you to arrange payment; nothing is charged on this website. An order is confirmed once we have received your payment, and orders left unpaid for 24 hours are cancelled.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif-luxury text-2xl font-bold text-charcoal">4. Delivery</h2>
            <p>
              We currently deliver within Rwanda only. Delivery fees and timelines are set out in our <a href="/shipping-policy" className="underline hover:text-olive">Delivery Policy</a>.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif-luxury text-2xl font-bold text-charcoal">5. Governing Law</h2>
            <p>
              These terms are governed by the laws of the Republic of Rwanda. Any dispute arising from the use of this website or from an order shall be subject to the jurisdiction of the competent courts of Rwanda.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
