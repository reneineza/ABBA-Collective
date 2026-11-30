'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '@/lib/context/CartContext';
import { useAuth } from '@/lib/context/AuthContext';
import { trackCheckoutStarted, trackPurchase } from '@/lib/analytics/analyticsService';
import { formatCurrency } from '@/lib/utils/formatCurrency';
import { getDeliveryFee, getDeliveryZone } from '@/lib/utils/delivery';
import { isValidRwandaPhone, isPhoneOnNetwork } from '@/lib/utils/rwanda';
import { Lock, ArrowRight, ArrowLeft, CreditCard, Smartphone, Loader2, Tag, X } from 'lucide-react';
import AddressForm from './AddressForm';
import { listAddresses, saveAddress } from '@/lib/addresses';
import { getBrowserClient } from '@/lib/supabase';

const PAYMENT_METHODS = [
  { id: 'MTN MoMo', label: 'MTN MoMo', hint: '078 / 079', icon: Smartphone },
  { id: 'Airtel Money', label: 'Airtel Money', hint: '072 / 073', icon: Smartphone },
  { id: 'Card', label: 'Visa / Mastercard', hint: 'Debit or credit', icon: CreditCard },
];

export default function CheckoutForm() {
  const router = useRouter();
  const { cart, cartTotal, clearCart } = useCart();
  const { user, profile } = useAuth();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  const [email, setEmail] = useState(user?.email || profile?.email || '');
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [newsOptIn, setNewsOptIn] = useState(false); // marketing consent, unticked by default

  const [shippingAddress, setShippingAddress] = useState({
    first_name: profile?.full_name ? profile.full_name.split(' ')[0] : '',
    last_name: profile?.full_name ? profile.full_name.split(' ')[1] || '' : '',
    phone: profile?.phone || '',
    country: 'Rwanda',
    province: '',
    district: '',
    city: '',
    address_line: '',
    landmark: '',
  });

  const [savedAddresses, setSavedAddresses] = useState([]);
  const [useNewAddress, setUseNewAddress] = useState(false);
  const [saveToAddressBook, setSaveToAddressBook] = useState(true);

  // Signed-in customers: prefill contact details and load saved addresses
  useEffect(() => {
    if (!user) return;
    setEmail((current) => current || user.email || '');
    setFullName((current) => current || profile?.full_name || '');
    setPhone((current) => current || profile?.phone || '');
    listAddresses()
      .then(setSavedAddresses)
      .catch((err) => console.error('Could not load addresses:', err.message));
  }, [user?.id, profile?.id]);

  const [paymentProvider, setPaymentProvider] = useState('MTN MoMo');
  const [momoNumber, setMomoNumber] = useState(profile?.phone || '');
  const [paymentError, setPaymentError] = useState('');

  // Discount code: previewed here, checked again by the server when the order is placed
  const [codeInput, setCodeInput] = useState('');
  const [discount, setDiscount] = useState(null); // { code, amount, description }
  const [codeError, setCodeError] = useState('');
  const [checkingCode, setCheckingCode] = useState(false);

  const applyCode = async (code) => {
    if (!code.trim()) return;
    setCheckingCode(true);
    setCodeError('');
    const { data, error } = await getBrowserClient().rpc('check_discount_code', { p_code: code, p_subtotal: cartTotal, p_email: email || null });
    setCheckingCode(false);
    if (error || !data?.ok) {
      setDiscount(null);
      setCodeError(data?.error || 'Could not check the code. Please try again.');
      return;
    }
    setDiscount({ code: data.code, amount: Number(data.discount), description: data.description });
    setCodeInput('');
  };

  // The discount depends on the bag total, so check the code again when the bag changes
  useEffect(() => {
    if (discount) applyCode(discount.code);
  }, [cartTotal]);

  const discountAmount = discount?.amount || 0;
  const goodsTotal = cartTotal - discountAmount;
  const hasDistrict = Boolean(shippingAddress.district);
  const shippingCost = getDeliveryFee(goodsTotal, shippingAddress.district);
  const grandTotal = goodsTotal + (hasDistrict ? shippingCost : 0);
  const isMobileMoney = paymentProvider !== 'Card';

  const handleProceedToPayment = () => {
    trackCheckoutStarted(cartTotal, cart.length);
    setStep(4);
  };

  const handleCompleteOrder = async () => {
    if (isMobileMoney && !isPhoneOnNetwork(momoNumber, paymentProvider)) {
      setPaymentError(
        `Enter a valid ${paymentProvider} number (${PAYMENT_METHODS.find((m) => m.id === paymentProvider).hint}).`
      );
      return;
    }
    setPaymentError('');
    setLoading(true);

    try {
      // The server re-prices the items and calculates delivery; only choices are sent
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart.map((item) => ({
            productId: item.productId,
            size: item.size,
            color: item.color,
            quantity: item.quantity,
          })),
          contact: { email, fullName, phone },
          shippingAddress,
          paymentProvider,
          momoNumber: isMobileMoney ? momoNumber : undefined,
          discountCode: discount?.code,
          marketingOptIn: newsOptIn,
        }),
      });
      const result = await res.json().catch(() => ({}));

      if (!res.ok) {
        // A declined payment goes to the failure page; other problems are shown here
        if (res.status === 402) {
          router.push('/checkout/failed');
          return;
        }
        setPaymentError(result.error || 'Something went wrong placing your order. Please try again.');
        return;
      }

      trackPurchase(result.orderId, result.total);
      clearCart();
      const params = new URLSearchParams({ order: result.orderId });
      if (!user) params.set('token', result.receiptToken);
      if (result.status === 'Pending') params.set('pending', '1');
      router.push(`/checkout/success?${params}`);
    } catch (err) {
      console.error('Order creation error:', err);
      setPaymentError('Could not reach the server. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
      
      {/* LEFT: Checkout Wizard Steps (Col 1-7) */}
      <div className="lg:col-span-7 space-y-8">
        
        {/* Step Indicator */}
        <div className="flex items-center justify-between border-b border-charcoal/10 pb-4 text-xs font-semibold uppercase tracking-widest">
          <span className={`pb-2 border-b-2 transition-all ${step >= 1 ? 'border-gold text-olive' : 'border-transparent text-charcoal/40'}`}>
            1. Info
          </span>
          <span className={`pb-2 border-b-2 transition-all ${step >= 2 ? 'border-gold text-olive' : 'border-transparent text-charcoal/40'}`}>
            2. Address
          </span>
          <span className={`pb-2 border-b-2 transition-all ${step >= 3 ? 'border-gold text-olive' : 'border-transparent text-charcoal/40'}`}>
            3. Review
          </span>
          <span className={`pb-2 border-b-2 transition-all ${step >= 4 ? 'border-gold text-olive' : 'border-transparent text-charcoal/40'}`}>
            4. Payment
          </span>
        </div>

        {/* STEP 1: CUSTOMER INFORMATION */}
        {step === 1 && (
          <div className="bg-ivory-light border border-charcoal/10 p-6 sm:p-8 space-y-6 rounded-sm">
            <h3 className="font-serif-luxury text-2xl font-bold text-charcoal">
              Step 1: Client Information
            </h3>
            <div className="space-y-4">
              <div>
                <label className="text-[10px] uppercase tracking-widest font-semibold block mb-1 text-charcoal">
                  Email Address for Order Confirmation
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full p-3.5 text-xs bg-ivory border border-charcoal/20 focus:border-olive focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] uppercase tracking-widest font-semibold block mb-1 text-charcoal">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Grace Heirs"
                    className="w-full p-3.5 text-xs bg-ivory border border-charcoal/20 focus:border-olive focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-widest font-semibold block mb-1 text-charcoal">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="078 812 3456"
                    className="w-full p-3.5 text-xs bg-ivory border border-charcoal/20 focus:border-olive focus:outline-none"
                  />
                  {phone && !isValidRwandaPhone(phone) && (
                    <p className="text-[11px] text-red-600 mt-1">Enter a Rwandan mobile number, e.g. 078 812 3456</p>
                  )}
                </div>
              </div>
              <label className="flex items-start gap-2 text-[11px] text-charcoal/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newsOptIn}
                  onChange={(e) => setNewsOptIn(e.target.checked)}
                  className="mt-0.5 accent-[#3B3418]"
                />
                <span>Email me about new collections and offers. You can unsubscribe anytime.</span>
              </label>
            </div>
            <div className="flex justify-end pt-2">
              <button
                onClick={() => {
                  if (!momoNumber) setMomoNumber(phone);
                  setStep(2);
                }}
                disabled={!email || !isValidRwandaPhone(phone)}
                className="px-8 py-3.5 bg-charcoal text-ivory hover:bg-olive transition-colors text-xs uppercase tracking-widest font-bold flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Continue to Shipping <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: SHIPPING ADDRESS */}
        {step === 2 && (
          <div className="space-y-6">
            {savedAddresses.length > 0 && !useNewAddress ? (
              <div className="bg-ivory-light border border-charcoal/10 p-6 sm:p-8 space-y-4 rounded-sm">
                <h3 className="font-serif-luxury text-2xl font-bold text-charcoal">Step 2: Deliver To</h3>
                <div className="space-y-3">
                  {savedAddresses.map((address) => (
                    <button
                      key={address.id}
                      type="button"
                      onClick={() => {
                        setShippingAddress(address);
                        setStep(3);
                      }}
                      className="w-full text-left p-4 bg-ivory border border-charcoal/15 hover:border-gold rounded-sm transition-colors flex justify-between items-center gap-4"
                    >
                      <span className="text-xs text-charcoal/80 leading-relaxed">
                        <strong className="text-charcoal">
                          {address.first_name} {address.last_name}
                        </strong>
                        {address.is_default && <span className="ml-2 text-[10px] uppercase tracking-widest text-gold font-bold">Default</span>}
                        <br />
                        {address.address_line}, {address.district || address.city}, {address.province}
                        <br />
                        {address.phone}
                      </span>
                      <span className="text-[10px] uppercase tracking-widest font-bold text-olive whitespace-nowrap">Deliver Here →</span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setUseNewAddress(true)}
                  className="text-xs uppercase tracking-widest font-semibold text-gold hover:text-charcoal"
                >
                  + Use a New Address
                </button>
              </div>
            ) : (
              <AddressForm
                initialAddress={{ ...shippingAddress, phone: shippingAddress.phone || phone }}
                onSave={async (updatedAddress) => {
                  if (user && saveToAddressBook) {
                    try {
                      await saveAddress(user.id, updatedAddress);
                    } catch (err) {
                      console.error('Could not save address:', err.message);
                    }
                  }
                  setShippingAddress(updatedAddress);
                  setStep(3);
                }}
                onCancel={savedAddresses.length > 0 ? () => setUseNewAddress(false) : undefined}
              >
                {user && (
                  <label className="flex items-center gap-2 text-xs text-charcoal/80">
                    <input
                      type="checkbox"
                      checked={saveToAddressBook}
                      onChange={(e) => setSaveToAddressBook(e.target.checked)}
                      className="accent-olive"
                    />
                    Save this address to my account
                  </label>
                )}
              </AddressForm>
            )}
            <button
              onClick={() => setStep(1)}
              className="text-xs uppercase tracking-widest font-semibold text-charcoal/60 hover:text-gold flex items-center gap-1"
            >
              <ArrowLeft size={14} /> Back to Information
            </button>
          </div>
        )}

        {/* STEP 3: ORDER REVIEW */}
        {step === 3 && (
          <div className="bg-ivory-light border border-charcoal/10 p-6 sm:p-8 space-y-6 rounded-sm">
            <h3 className="font-serif-luxury text-2xl font-bold text-charcoal">
              Step 3: Review Order & Delivery
            </h3>
            
            <div className="bg-ivory p-4 border border-charcoal/10 rounded-sm space-y-2 text-xs">
              <div className="flex justify-between border-b border-charcoal/10 pb-2">
                <span className="font-semibold text-gold uppercase tracking-wider">Recipient</span>
                <span>{fullName} ({email})</span>
              </div>
              <div className="flex justify-between border-b border-charcoal/10 pb-2 pt-1 gap-4">
                <span className="font-semibold text-gold uppercase tracking-wider">Destination</span>
                <span className="text-right">
                  {shippingAddress.address_line}, {shippingAddress.district}, {shippingAddress.province}
                  {shippingAddress.landmark && <><br /><span className="text-charcoal/60">{shippingAddress.landmark}</span></>}
                </span>
              </div>
              <div className="flex justify-between pt-1">
                <span className="font-semibold text-gold uppercase tracking-wider">Delivery</span>
                <span className="text-right">
                  {getDeliveryZone(shippingAddress.district).label} · {getDeliveryZone(shippingAddress.district).timeline}
                </span>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2">
              <button
                onClick={() => setStep(2)}
                className="text-xs uppercase tracking-widest font-semibold text-charcoal/60 hover:text-gold flex items-center gap-1"
              >
                <ArrowLeft size={14} /> Edit Address
              </button>
              <button
                onClick={handleProceedToPayment}
                className="px-8 py-3.5 bg-charcoal text-ivory hover:bg-olive transition-colors text-xs uppercase tracking-widest font-bold flex items-center gap-2"
              >
                Proceed to Payment <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: PAYMENT PREPARATION & SUBMISSION */}
        {step === 4 && (
          <div className="bg-ivory-light border border-charcoal/10 p-6 sm:p-8 space-y-6 rounded-sm">
            <div className="space-y-1">
              <h3 className="font-serif-luxury text-2xl font-bold text-charcoal">
                Step 4: Select Payment Method
              </h3>
              <p className="text-xs text-charcoal/60 font-light">
                Pay securely with Mobile Money or card. All amounts are charged in Rwandan Francs (RWF).
              </p>
            </div>

            {/* Provider Selection Cards */}
            <div className="grid grid-cols-3 gap-3">
              {PAYMENT_METHODS.map(({ id, label, hint, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setPaymentProvider(id);
                    setPaymentError('');
                  }}
                  className={`p-4 border text-center rounded-sm space-y-2 transition-all ${
                    paymentProvider === id
                      ? 'border-gold bg-gold/10 text-charcoal font-semibold shadow-sm'
                      : 'border-charcoal/20 bg-ivory text-charcoal/70 hover:border-gold'
                  }`}
                >
                  <Icon size={20} className="mx-auto text-gold" />
                  <span className="text-xs tracking-wider uppercase block">{label}</span>
                  <span className="text-[10px] text-charcoal/50 block font-normal">{hint}</span>
                </button>
              ))}
            </div>

            {isMobileMoney ? (
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase tracking-widest font-semibold block text-charcoal">
                  {paymentProvider} Number
                </label>
                <input
                  type="tel"
                  value={momoNumber}
                  onChange={(e) => {
                    setMomoNumber(e.target.value);
                    setPaymentError('');
                  }}
                  placeholder={paymentProvider === 'MTN MoMo' ? '078 812 3456' : '073 812 3456'}
                  className="w-full p-3.5 text-xs bg-ivory border border-charcoal/20 focus:border-olive focus:outline-none"
                />
                <p className="text-[11px] text-charcoal/60">
                  You'll receive a prompt on this phone. Enter your PIN to approve {formatCurrency(grandTotal)}.
                </p>
              </div>
            ) : (
              <p className="text-[11px] text-charcoal/60">
                You'll be taken to our secure card payment page to complete your Visa or Mastercard payment.
              </p>
            )}

            {paymentError && <p className="text-xs text-red-600">{paymentError}</p>}

            {/* Submit Button */}
            <div className="pt-4 border-t border-charcoal/10 flex justify-between items-center">
              <button
                onClick={() => setStep(3)}
                className="text-xs uppercase tracking-widest font-semibold text-charcoal/60 hover:text-gold flex items-center gap-1"
              >
                <ArrowLeft size={14} /> Back to Review
              </button>

              <button
                onClick={handleCompleteOrder}
                disabled={loading}
                className="px-10 py-4 bg-olive text-ivory hover:bg-olive-dark transition-colors text-xs uppercase tracking-widest font-bold flex items-center gap-2 shadow-xl"
              >
                {loading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <>
                    <Lock size={15} /> Complete & Place Order ({formatCurrency(grandTotal)})
                  </>
                )}
              </button>
            </div>
          </div>
        )}

      </div>

      {/* RIGHT: Order Summary Sidebar (Col 8-12) */}
      <div className="lg:col-span-5 bg-charcoal text-ivory p-6 sm:p-8 rounded-sm space-y-6 shadow-xl border border-gold/30">
        <div className="border-b border-ivory/10 pb-4">
          <span className="text-gold text-[10px] uppercase tracking-luxurious block font-semibold">
            Order Breakdown
          </span>
          <h3 className="font-serif-luxury text-2xl font-bold text-ivory">
            Summary ({cart.length} Items)
          </h3>
        </div>

        {/* Item Rows */}
        <div className="space-y-4 max-h-72 overflow-y-auto pr-2">
          {cart.map((item) => (
            <div key={item.itemKey} className="flex gap-3 items-center justify-between text-xs border-b border-ivory/10 pb-3">
              <div className="flex items-center space-x-3">
                <div className="relative w-12 h-14 bg-ivory rounded-sm overflow-hidden flex-shrink-0">
                  <img src={item.image} alt={item.name} className="object-cover w-full h-full" />
                </div>
                <div>
                  <p className="font-semibold text-ivory">{item.name}</p>
                  <p className="text-[10px] text-ivory/60">
                    Qty: {item.quantity} | {item.color} / {item.size}
                  </p>
                </div>
              </div>
              <p className="font-semibold text-gold">{formatCurrency(item.price * item.quantity)}</p>
            </div>
          ))}
        </div>

        {/* Discount code */}
        <div className="space-y-2 border-t border-ivory/10 pt-4">
          {discount ? (
            <div className="flex justify-between items-center text-xs text-gold">
              <span className="flex items-center gap-1.5">
                <Tag size={13} /> <strong>{discount.code}</strong>
                {discount.description && <span className="text-ivory/60">· {discount.description}</span>}
              </span>
              <button type="button" onClick={() => setDiscount(null)} className="text-ivory/50 hover:text-ivory" title="Remove code">
                <X size={14} />
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                applyCode(codeInput);
              }}
              className="flex gap-2"
            >
              <input
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Discount code"
                className="flex-1 p-2.5 text-xs uppercase bg-charcoal-light border border-ivory/20 text-ivory placeholder:normal-case placeholder:text-ivory/40 focus:outline-none focus:border-gold rounded-sm"
              />
              <button
                type="submit"
                disabled={checkingCode || !codeInput.trim()}
                className="px-4 text-[10px] uppercase tracking-widest font-bold border border-gold text-gold hover:bg-gold hover:text-charcoal disabled:opacity-40 rounded-sm"
              >
                {checkingCode ? '…' : 'Apply'}
              </button>
            </form>
          )}
          {codeError && <p className="text-[11px] text-red-300">{codeError}</p>}
        </div>

        {/* Pricing Subtotal */}
        <div className="space-y-2 text-xs border-t border-ivory/10 pt-4">
          <div className="flex justify-between text-ivory/80">
            <span>Subtotal</span>
            <span>{formatCurrency(cartTotal)}</span>
          </div>
          {discountAmount > 0 && (
            <div className="flex justify-between text-gold">
              <span>Discount ({discount.code})</span>
              <span>-{formatCurrency(discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-ivory/80">
            <span>Delivery</span>
            <span>
              {shippingCost === 0 ? 'Complimentary' : !hasDistrict ? 'Calculated after address' : formatCurrency(shippingCost)}
            </span>
          </div>
          <div className="flex justify-between text-base font-bold text-gold border-t border-ivory/10 pt-3">
            <span>Total</span>
            <span>{formatCurrency(grandTotal)}</span>
          </div>
        </div>

        <div className="pt-2 text-[11px] text-center text-ivory/60 italic font-serif border-t border-ivory/10">
          "Identity Received. Grace Revealed."
        </div>
      </div>

    </div>
  );
}
