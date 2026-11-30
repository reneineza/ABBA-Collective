'use client';

import React, { useState } from 'react';
import Button from '@/components/Button';
import { useAuth } from '@/lib/context/AuthContext';
import { Users, Award, Check, Share2, ArrowRight, Loader2 } from 'lucide-react';

export default function AmbassadorPage() {
  const { profile } = useAuth();
  const [applicantName, setApplicantName] = useState(profile?.full_name || '');
  const [applicantEmail, setApplicantEmail] = useState(profile?.email || '');
  const [socialHandle, setSocialHandle] = useState('');
  const [motivation, setMotivation] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  // Saved to the shop's Messages inbox and emailed to the team
  const handleApply = async (e) => {
    e.preventDefault();
    setSending(true);
    setError('');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'ambassador', name: applicantName, email: applicantEmail, socialHandle, message: motivation }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'We could not send your application. Please try again.');
      setSubmitted(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-ivory text-charcoal py-16 sm:py-24">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        
        {/* Header Hero */}
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <span className="text-gold text-xs uppercase tracking-luxurious font-semibold block">
            ✦ Community & Ambassador Program ✦
          </span>
          <h1 className="font-serif-luxury text-4xl sm:text-5xl font-bold text-charcoal">
            ABBA Ambassador Roster
          </h1>
          <p className="text-xs sm:text-sm text-charcoal/70 font-light leading-relaxed">
            Gather around a shared identity and mission. Represent divine sonship, quiet luxury tailoring, and kingdom purpose.
          </p>
        </div>

        {/* How the programme works (personal referral links come once you are approved) */}
        <div className="bg-charcoal text-ivory p-8 sm:p-12 rounded-sm border border-gold/30 space-y-4 shadow-xl">
          <span className="text-gold text-xs uppercase tracking-luxurious font-semibold block">How It Works</span>
          <h3 className="font-serif-luxury text-2xl font-bold text-ivory">Represent ABBA in your community</h3>
          <ol className="text-xs text-ivory/80 font-light space-y-2 list-decimal list-inside">
            <li>Apply below with your name, email and social or ministry profile.</li>
            <li>Our team reviews every application personally and replies by email.</li>
            <li>Approved ambassadors receive their own referral code, early access to drops and gift packages.</li>
          </ol>
        </div>

        {/* Ambassador Application Form */}
        <div className="bg-ivory-light border border-charcoal/10 p-8 sm:p-12 rounded-sm space-y-6">
          <div className="space-y-1 border-b border-charcoal/10 pb-4">
            <h3 className="font-serif-luxury text-2xl font-bold text-charcoal">
              Apply to Become an Official Brand Ambassador
            </h3>
            <p className="text-xs text-charcoal/60">
              Official ambassadors receive early access to collection drops and bespoke gift packages.
            </p>
          </div>

          {submitted ? (
            <div className="bg-olive/10 border border-olive/30 p-6 rounded-sm text-olive space-y-2 text-center">
              <Check size={32} className="mx-auto text-gold" />
              <h4 className="font-serif-luxury text-xl font-bold text-charcoal">Application Received</h4>
              <p className="text-xs font-light">Thank you. Our team will review your application and reply by email.</p>
            </div>
          ) : (
            <form onSubmit={handleApply} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] uppercase tracking-widest font-semibold block mb-1 text-charcoal">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                    placeholder="Grace Heirs"
                    className="w-full p-3.5 text-xs bg-ivory border border-charcoal/20 focus:border-olive focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-widest font-semibold block mb-1 text-charcoal">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={applicantEmail}
                    onChange={(e) => setApplicantEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full p-3.5 text-xs bg-ivory border border-charcoal/20 focus:border-olive focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] uppercase tracking-widest font-semibold block mb-1 text-charcoal">
                  Social Media Handle / Ministry Profile
                </label>
                <input
                  type="text"
                  required
                  value={socialHandle}
                  onChange={(e) => setSocialHandle(e.target.value)}
                  placeholder="@graceheirs or instagram.com/grace"
                  className="w-full p-3.5 text-xs bg-ivory border border-charcoal/20 focus:border-olive focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] uppercase tracking-widest font-semibold block mb-1 text-charcoal">
                  Why would you like to be an ambassador? (optional)
                </label>
                <textarea
                  value={motivation}
                  onChange={(e) => setMotivation(e.target.value)}
                  rows={3}
                  maxLength={2000}
                  className="w-full p-3.5 text-xs bg-ivory border border-charcoal/20 focus:border-olive focus:outline-none resize-none"
                />
              </div>

              {error && <p className="text-xs text-red-700">{error}</p>}

              <button
                type="submit"
                disabled={sending}
                className="px-8 py-4 bg-charcoal text-ivory hover:bg-olive transition-colors text-xs uppercase tracking-widest font-bold flex items-center gap-2 disabled:opacity-60"
              >
                {sending ? <Loader2 size={16} className="animate-spin" /> : null}
                Submit Ambassador Application <ArrowRight size={16} />
              </button>
            </form>
          )}
        </div>

      </div>
    </div>
  );
}
