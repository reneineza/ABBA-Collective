'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/context/AuthContext';
import { Lock, Mail, Loader2, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import BrandLogo from '@/components/BrandLogo';
import { isStaff } from '@/lib/roles';
import MfaPrompt from '@/components/MfaPrompt';
import GoogleButton from '@/components/GoogleButton';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [canResend, setCanResend] = useState(false);
  const [mfaStep, setMfaStep] = useState(false); // password accepted, 6-digit code still needed

  // Explain an automatic sign-out
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('reason') === 'idle') {
      setNotice('You were signed out after 30 minutes without activity. Please sign in again.');
    }
  }, []);
  const { signIn, signOut, resendConfirmation } = useAuth();

  const handleResend = async () => {
    setError(null);
    const res = await resendConfirmation(email);
    if (!res.success) {
      setError(res.error);
      return;
    }
    setCanResend(false);
    setNotice(`A new confirmation link has been sent to ${email}.`);
  };

  const enterBackOffice = async (profile) => {
    // Profile couldn't be loaded in the browser: let the server decide from the database
    if (!profile) {
      window.location.href = '/auth/landing';
      return;
    }
    if (isStaff(profile)) {
      // Use hard redirect to force full page reload with new auth state
      window.location.href = '/admin';
      return;
    }
    // Don't leave a customer signed in from the admin login page
    await signOut();
    setMfaStep(false);
    setError('Access denied. This account does not have staff access. Ask the owner to add you on the Staff page.');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);
    setCanResend(false);

    try {
      const result = await signIn(email, password);

      if (!result.success) {
        setError(result.error);
        setCanResend(Boolean(result.needsConfirmation));
      } else if (result.mfaRequired) {
        setMfaStep(true);
      } else {
        await enterBackOffice(result.profile);
      }
    } catch (err) {
      setError(err.message || 'Failed to authenticate. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-charcoal-dark relative overflow-hidden">
      {/* Decorative Background Elements */}
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-olive via-gold to-charcoal-muted"></div>
      <div aria-hidden="true" className="brand-pattern-mark text-gold absolute inset-0 opacity-[0.04]"></div>
      <div className="absolute -top-40 -right-40 w-96 h-96 bg-olive/5 rounded-full blur-3xl"></div>
      <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-gold/5 rounded-full blur-3xl"></div>

      <div className="relative z-10 w-full max-w-md p-8 sm:p-12 bg-charcoal border border-charcoal-light shadow-2xl rounded-sm">
        <div className="text-center space-y-4 mb-10">
          <Link href="/" aria-label="ABBA home" className="inline-block hover:opacity-80 transition-opacity">
            <BrandLogo variant="mark" className="h-14 w-auto mx-auto text-gold" />
            <h1 className="sr-only">ABBA Admin</h1>
          </Link>
          <div className="h-px w-12 bg-gold/50 mx-auto"></div>
          <p className="text-xs uppercase tracking-luxurious text-gold font-medium">
            Atelier Control Console
          </p>
        </div>

        {mfaStep ? (
          <MfaPrompt dark onVerified={enterBackOffice} />
        ) : (
        <>
        <form onSubmit={handleLogin} className="space-y-6">
          {error && (
            <div className="p-4 bg-red-900/20 border border-red-500/30 text-red-400 text-xs rounded-sm">
              {error}
              {canResend && (
                <button
                  type="button"
                  onClick={handleResend}
                  className="block mt-2 text-gold font-semibold uppercase tracking-wider hover:underline"
                >
                  Resend confirmation email
                </button>
              )}
            </div>
          )}

          {notice && (
            <div className="p-4 bg-olive/30 border border-gold/30 text-gold text-xs rounded-sm">
              {notice}
            </div>
          )}

          <div className="space-y-4">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Mail size={16} className="text-charcoal-muted" />
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Admin Email Address"
                className="w-full py-4 pl-12 pr-4 text-sm bg-charcoal-light border border-charcoal-muted/30 focus:border-gold text-ivory placeholder:text-charcoal-muted focus:outline-none transition-colors rounded-sm"
                disabled={loading}
              />
            </div>

            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Lock size={16} className="text-charcoal-muted" />
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Secure Password"
                className="w-full py-4 pl-12 pr-4 text-sm bg-charcoal-light border border-charcoal-muted/30 focus:border-gold text-ivory placeholder:text-charcoal-muted focus:outline-none transition-colors rounded-sm"
                disabled={loading}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 bg-gold hover:bg-gold-light text-charcoal-dark text-xs uppercase tracking-widest font-bold transition-colors flex items-center justify-center space-x-2 rounded-sm disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {loading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <>
                <span>Authenticate</span>
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>
        <div className="mt-6 space-y-4">
          <div className="flex items-center gap-3 text-[10px] uppercase tracking-widest text-ivory/30">
            <span className="flex-1 h-px bg-gold/15" /> or <span className="flex-1 h-px bg-gold/15" />
          </div>
          <GoogleButton dark next="/admin" onError={setError} />
        </div>
        </>
        )}

        <div className="mt-8 text-center">
          <Link href="/" className="text-xs text-charcoal-muted hover:text-ivory transition-colors">
            &larr; Return to Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
