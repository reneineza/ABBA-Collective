'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/context/AuthContext';
import { Mail, Lock, User, ArrowRight, Loader2, AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import PasswordStrength from './PasswordStrength';
import MfaPrompt from './MfaPrompt';
import GoogleButton from './GoogleButton';
import { isStrongPassword } from '@/lib/passwordPolicy';
import Button from './Button';

export default function AuthForm({ mode = 'login' }) {
  const { user, profile, loading: authLoading, mfaRequired, signIn, signUp, resetPassword, resendConfirmation, updatePassword } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [mfaStep, setMfaStep] = useState(false); // signed in with password; 6-digit code still needed
  const [canResend, setCanResend] = useState(false);
  const [resending, setResending] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [newsOptIn, setNewsOptIn] = useState(false); // marketing consent, unticked by default
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Messages passed in the URL, e.g. from an expired email link
  useEffect(() => {
    const reason = new URLSearchParams(window.location.search).get('error');
    if (reason === 'confirm-link') {
      setErrorMsg('That confirmation link is invalid or has expired. Please sign in, or register again to get a new link.');
    } else if (reason === 'reset-link') {
      setErrorMsg('That password reset link is invalid or has expired. Please request a new one.');
    }
  }, []);

  // Where to go after signing in: ?next=/path on this site, otherwise /auth/landing, which
  // sends staff to their portal (/admin) and customers to their account
  const redirectTarget = () => {
    const next = new URLSearchParams(window.location.search).get('next');
    return next && next.startsWith('/') && !next.startsWith('//') ? next : '/auth/landing';
  };

  // Full page load so the server (middleware, landing) sees the new session cookies
  const goAfterSignIn = () => {
    window.location.href = redirectTarget();
  };

  const handleResend = async () => {
    setResending(true);
    setErrorMsg('');
    const res = await resendConfirmation(email);
    setResending(false);
    if (!res.success) {
      setErrorMsg(res.error);
      return;
    }
    setCanResend(false);
    setSuccessMsg(`We've sent a new confirmation link to ${email}. Please check your inbox and spam folder.`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setCanResend(false);

    if (mode !== 'reset-password' && (!email || !email.includes('@'))) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (mode === 'login' && !password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    // New passwords must meet the password rules (shown under the field)
    if ((mode === 'register' || mode === 'reset-password') && !isStrongPassword(password, { email: email || user?.email, name: fullName || profile?.full_name })) {
      setErrorMsg('Please choose a stronger password that meets all the rules below.');
      return;
    }

    if (mode === 'register' && !fullName) {
      setErrorMsg('Please enter your full name.');
      return;
    }

    if (mode === 'reset-password' && password !== confirmPassword) {
      setErrorMsg('The two passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      if (mode === 'login') {
        const res = await signIn(email, password);
        if (!res.success) {
          setErrorMsg(res.error);
          setCanResend(Boolean(res.needsConfirmation));
          return;
        }
        if (res.mfaRequired) {
          setMfaStep(true);
          return;
        }
        goAfterSignIn();
      } else if (mode === 'register') {
        const res = await signUp(email, password, fullName);
        if (!res.success) {
          setErrorMsg(res.error);
          return;
        }
        if (newsOptIn) {
          // Consent is recorded even if this fails to reach Brevo; never block the sign-up on it
          fetch('/api/newsletter', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'subscribe', email, name: fullName, source: 'signup' }),
          }).catch(() => {});
        }
        setPassword('');
        if (res.needsConfirmation) {
          setSuccessMsg(`Almost there! We've sent a confirmation link to ${email}. Open it to activate your account.`);
          setCanResend(true);
        } else {
          setSuccessMsg('Account created successfully. Welcome to ABBA.');
          setTimeout(() => (window.location.href = '/auth/landing'), 1000);
        }
      } else if (mode === 'forgot-password') {
        const res = await resetPassword(email);
        if (!res.success) {
          setErrorMsg(res.error);
          return;
        }
        setSuccessMsg(`If an account exists for ${email}, we've sent a link to reset your password.`);
      } else if (mode === 'reset-password') {
        const res = await updatePassword(password);
        if (!res.success) {
          setErrorMsg(res.error);
          return;
        }
        setPassword('');
        setConfirmPassword('');
        setSuccessMsg('Your password has been updated.');
        // New staff set their first password here, then go to their portal
        setTimeout(() => (window.location.href = '/auth/landing'), 1500);
      }
    } catch (err) {
      setErrorMsg(err.message || 'An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // The reset link signs the user in; without a session the link was invalid or expired
  const resetLinkMissing = mode === 'reset-password' && !authLoading && !user && !successMsg;

  // Accounts with two-factor authentication: the 6-digit code comes before anything else
  // (also before choosing a new password from a reset link)
  if (mfaStep || (mode === 'reset-password' && user && mfaRequired)) {
    return (
      <div className="w-full max-w-md mx-auto bg-ivory-light border border-charcoal/10 rounded-sm p-8 shadow-card">
        <MfaPrompt onVerified={() => (mode === 'login' ? goAfterSignIn() : setMfaStep(false))} />
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto bg-ivory-light border border-charcoal/10 rounded-sm p-8 shadow-card space-y-6">
      
      {/* Title Header */}
      <div className="text-center space-y-2">
        <span className="text-gold text-xs uppercase tracking-luxurious font-semibold block">
          ✦ Client Access ✦
        </span>
        <h2 className="font-serif-luxury text-3xl font-bold text-charcoal">
          {mode === 'login' && 'Sign In to ABBA'}
          {mode === 'register' && 'Join ABBA'}
          {mode === 'forgot-password' && 'Reset Password'}
          {mode === 'reset-password' && 'Choose a New Password'}
        </h2>
        <p className="text-xs text-charcoal/60 font-light">
          {mode === 'login' && 'Access your account, order history, and saved items.'}
          {mode === 'register' && 'Receive an identity-driven shopping experience.'}
          {mode === 'forgot-password' && 'Enter your email to receive recovery instructions.'}
          {mode === 'reset-password' && 'Enter a new password for your account.'}
        </p>
      </div>

      {/* Alerts */}
      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-sm flex items-center gap-2">
          <AlertCircle size={16} className="flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3 bg-olive/10 border border-olive/30 text-olive text-xs rounded-sm flex items-center gap-2">
          <CheckCircle2 size={16} className="flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {canResend && (
        <p className="text-xs text-charcoal/70 text-center">
          {mode === 'register' ? "Didn't get the email?" : 'Need a new confirmation link?'}{' '}
          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="text-gold font-semibold uppercase tracking-wider hover:underline disabled:opacity-50"
          >
            {resending ? 'Sending…' : 'Resend confirmation email'}
          </button>
        </p>
      )}

      {resetLinkMissing && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-sm flex items-center gap-2">
          <AlertCircle size={16} className="flex-shrink-0" />
          <span>
            This reset link is invalid or has expired.{' '}
            <Link href="/forgot-password" className="underline font-semibold">Request a new one</Link>.
          </span>
        </div>
      )}

      {(mode === 'login' || mode === 'register') && (
        <div className="space-y-4">
          <GoogleButton next={mode === 'login' ? redirectTarget : '/auth/landing'} onError={setErrorMsg} />
          <div className="flex items-center gap-3 text-[10px] uppercase tracking-widest text-charcoal/40">
            <span className="flex-1 h-px bg-charcoal/10" /> or with email <span className="flex-1 h-px bg-charcoal/10" />
          </div>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'register' && (
          <div className="space-y-1">
            <label className="text-[11px] uppercase tracking-widest text-charcoal font-semibold block">
              Full Name
            </label>
            <div className="relative flex items-center">
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="John Doe"
                className="w-full py-3 pl-10 pr-4 text-xs bg-ivory border border-charcoal/20 focus:border-olive focus:outline-none"
                disabled={loading}
              />
              <User size={16} className="absolute left-3 text-charcoal/40" />
            </div>
          </div>
        )}

        {mode !== 'reset-password' && (
        <div className="space-y-1">
          <label className="text-[11px] uppercase tracking-widest text-charcoal font-semibold block">
            Email Address
          </label>
          <div className="relative flex items-center">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full py-3 pl-10 pr-4 text-xs bg-ivory border border-charcoal/20 focus:border-olive focus:outline-none"
              disabled={loading}
            />
            <Mail size={16} className="absolute left-3 text-charcoal/40" />
          </div>
        </div>
        )}

        {mode !== 'forgot-password' && (
          <div className="space-y-1">
            <div className="flex justify-between items-center">
              <label className="text-[11px] uppercase tracking-widest text-charcoal font-semibold">
                {mode === 'reset-password' ? 'New Password' : 'Password'}
              </label>
              {mode === 'login' && (
                <Link href="/forgot-password" className="text-[10px] uppercase tracking-widest text-gold hover:text-charcoal font-medium">
                  Forgot?
                </Link>
              )}
            </div>
            <div className="relative flex items-center">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="w-full py-3 pl-10 pr-10 text-xs bg-ivory border border-charcoal/20 focus:border-olive focus:outline-none"
                disabled={loading}
              />
              <Lock size={16} className="absolute left-3 text-charcoal/40" />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 text-charcoal/40 hover:text-charcoal"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {(mode === 'register' || mode === 'reset-password') && (
              <PasswordStrength password={password} email={email || user?.email} name={fullName || profile?.full_name} />
            )}
          </div>
        )}

        {mode === 'reset-password' && (
          <div className="space-y-1">
            <label className="text-[11px] uppercase tracking-widest text-charcoal font-semibold block">
              Confirm New Password
            </label>
            <div className="relative flex items-center">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full py-3 pl-10 pr-4 text-xs bg-ivory border border-charcoal/20 focus:border-olive focus:outline-none"
                disabled={loading}
              />
              <Lock size={16} className="absolute left-3 text-charcoal/40" />
            </div>
          </div>
        )}

        {mode === 'register' && (
          <label className="flex items-start gap-2 text-[11px] text-charcoal/70 cursor-pointer">
            <input
              type="checkbox"
              checked={newsOptIn}
              onChange={(e) => setNewsOptIn(e.target.checked)}
              className="mt-0.5 accent-[#3B3418]"
              disabled={loading}
            />
            <span>Email me about new collections, journal entries and offers. You can unsubscribe anytime.</span>
          </label>
        )}

        <button
          type="submit"
          disabled={loading || resetLinkMissing}
          className="w-full py-3.5 bg-charcoal text-ivory hover:bg-olive transition-colors text-xs uppercase tracking-widest font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 mt-2"
        >
          {loading ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <>
              {mode === 'login' && 'Sign In'}
              {mode === 'register' && 'Create Account'}
              {mode === 'forgot-password' && 'Send Reset Link'}
              {mode === 'reset-password' && 'Update Password'}
              <ArrowRight size={16} />
            </>
          )}
        </button>
      </form>

      {/* Footer Switch */}
      <div className="pt-4 border-t border-charcoal/10 text-center text-xs text-charcoal/70">
        {mode === 'login' && (
          <p>
            Don't have an account?{' '}
            <Link href="/register" className="text-gold font-semibold uppercase tracking-wider hover:underline">
              Create Account
            </Link>
          </p>
        )}

        {mode === 'register' && (
          <p>
            Already a member?{' '}
            <Link href="/login" className="text-gold font-semibold uppercase tracking-wider hover:underline">
              Sign In
            </Link>
          </p>
        )}

        {(mode === 'forgot-password' || mode === 'reset-password') && (
          <p>
            Remember your password?{' '}
            <Link href="/login" className="text-gold font-semibold uppercase tracking-wider hover:underline">
              Return to Login
            </Link>
          </p>
        )}
      </div>

    </div>
  );
}
