'use client';

import React, { useState, useEffect } from 'react';
import { orderNumber } from '@/lib/utils/orders';
import Link from 'next/link';
import Button from '@/components/Button';
import { CheckCircle2, ArrowRight, ShieldCheck, Mail, Package } from 'lucide-react';

export default function CheckoutSuccessPage() {
  const [order, setOrder] = useState({ id: null, token: null, pending: false });

  // ?order=<id>&token=<receipt token> (token only for guest checkouts)&pending=1 (not paid yet)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setOrder({ id: params.get('order'), token: params.get('token'), pending: params.get('pending') === '1' });
  }, []);

  const receiptHref = order.id
    ? `/orders/${order.id}${order.token ? `?token=${order.token}` : ''}`
    : '/orders';

  return (
    <div className="bg-ivory text-charcoal py-20 sm:py-28">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-8">
        
        {/* Checkmark Badge */}
        <div className="w-20 h-20 rounded-full bg-olive/10 text-olive border border-olive/30 flex items-center justify-center mx-auto shadow-gold">
          <CheckCircle2 size={40} className="text-gold" />
        </div>

        <div className="space-y-3">
          <span className="text-gold text-xs uppercase tracking-luxurious font-semibold block">
            {order.pending ? '✦ Order Received ✦' : '✦ Order Confirmed ✦'}
          </span>
          <h1 className="font-serif-luxury text-4xl sm:text-5xl font-bold text-charcoal">
            Thank You for Your Order
          </h1>
          <p className="text-sm sm:text-base text-charcoal/80 font-light max-w-xl mx-auto leading-relaxed">
            {order.pending
              ? 'Your items are reserved. We will call you to complete payment by Mobile Money. We never ask for your PIN. Unpaid orders are released after 24 hours.'
              : 'Your purchase has been received. A digital order receipt and confirmation has been dispatched to your email address.'}
          </p>
          {order.id && (
            <p className="text-sm text-charcoal">
              Order reference: <strong className="tracking-wider">#{orderNumber(order.id)}</strong>
            </p>
          )}
          {order.token && (
            <p className="text-xs text-charcoal/60 max-w-md mx-auto">
              Bookmark your receipt page: it's your private link to this order, since you checked out without an account.
            </p>
          )}
        </div>

        {/* Callout Box */}
        <div className="bg-ivory-light border border-charcoal/10 p-8 rounded-sm space-y-4 max-w-lg mx-auto text-left shadow-subtle">
          <div className="flex items-center space-x-3 text-olive border-b border-charcoal/10 pb-3">
            <ShieldCheck size={18} className="text-gold" />
            <h4 className="font-serif-luxury text-lg font-bold text-charcoal">What Happens Next?</h4>
          </div>
          <ul className="space-y-2 text-xs text-charcoal/80 font-light">
            <li className="flex items-center gap-2">
              <span className="text-gold font-bold">1.</span>{' '}
              {order.pending ? 'We call you to arrange payment, then prepare your garments.' : 'Atelier garment inspection & precision packaging.'}
            </li>
            <li className="flex items-center gap-2">
              <span className="text-gold font-bold">2.</span> Our delivery rider calls you before arriving at your address.
            </li>
            <li className="flex items-center gap-2">
              <span className="text-gold font-bold">3.</span> Delivered in signature ABBA gift box.
            </li>
          </ul>
        </div>

        {/* Buttons */}
        <div className="pt-4 flex justify-center gap-4">
          <Button href={receiptHref} variant="primary" size="lg">
            View Order Receipt <ArrowRight size={15} className="ml-2" />
          </Button>
          <Button href="/shop" variant="secondary" size="lg">
            Continue Browsing
          </Button>
        </div>

        <p className="text-xs italic font-serif text-charcoal/60 pt-4">
          "Identity Received. Grace Revealed."
        </p>

      </div>
    </div>
  );
}
