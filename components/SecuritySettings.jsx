'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck, ShieldOff, KeyRound, Loader2, Smartphone, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import { getBrowserClient } from '@/lib/supabase';
import { useAuth } from '@/lib/context/AuthContext';
import PasswordStrength from './PasswordStrength';
import { isStrongPassword } from '@/lib/passwordPolicy';

const card = 'bg-ivory-light border border-charcoal/10 rounded-sm p-6 space-y-4';
const inputClass = 'w-full py-3 px-4 text-xs bg-ivory border border-charcoal/20 focus:border-olive focus:outline-none';
const darkButton = 'px-6 py-3 bg-charcoal text-ivory hover:bg-olive transition-colors text-xs uppercase tracking-widest font-bold flex items-center gap-2 disabled:opacity-50';

function Message({ message }) {
  if (!message?.text) return null;
  return <p className={`text-xs ${message.type === 'error' ? 'text-red-700' : 'text-olive'}`}>{message.text}</p>;
}

// ---------------------------------------------------------------- two-step verification

function TwoStep() {
  const supabase = getBrowserClient();
  const [factor, setFactor] = useState(undefined); // undefined loading, null none, else the verified factor
  const [setup, setSetup] = useState(null); // { id, qr, secret } while adding an app
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  const load = async () => {
    const { data } = await supabase.auth.mfa.listFactors();
    setFactor(data?.totp?.find((f) => f.status === 'verified') || null);
  };
  useEffect(() => {
    load();
  }, []);

  const start = async () => {
    setBusy(true);
    setMessage(null);
    // Clear any setup that was started and never finished
    const { data: all } = await supabase.auth.mfa.listFactors();
    for (const f of all?.all || []) if (f.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Authenticator ${new Date().toISOString().slice(0, 10)}` });
    setBusy(false);
    if (error) return setMessage({ type: 'error', text: error.message });
    setSetup({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  };

  const verifySetup = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: setup.id, code });
    setBusy(false);
    if (error) {
      setCode('');
      return setMessage({ type: 'error', text: 'That code is not right. Enter the current 6-digit code shown in your app.' });
    }
    setSetup(null);
    setCode('');
    setMessage({ type: 'success', text: 'Two-step verification is on. You will be asked for a code each time you sign in.' });
    await load();
  };

  const cancel = async () => {
    if (setup) await supabase.auth.mfa.unenroll({ factorId: setup.id });
    setSetup(null);
    setCode('');
  };

  const turnOff = async () => {
    if (!window.confirm('Turn off two-step verification? Your account will then only be protected by your password.')) return;
    setBusy(true);
    const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
    setBusy(false);
    if (error) return setMessage({ type: 'error', text: error.message });
    setMessage({ type: 'success', text: 'Two-step verification is off.' });
    await load();
  };

  return (
    <div className={card}>
      <h3 className="font-serif-luxury text-xl font-bold text-charcoal flex items-center gap-2">
        {factor ? <ShieldCheck size={18} className="text-gold" /> : <ShieldOff size={18} className="text-charcoal/40" />} Two-Step Verification
      </h3>
      <p className="text-xs text-charcoal/70 leading-relaxed">
        Protect your account with a 6-digit code from an authenticator app (Google Authenticator, Microsoft Authenticator or
        Authy) in addition to your password. Even if someone learns your password, they can't sign in without your phone.
      </p>

      {factor === undefined ? (
        <Loader2 size={16} className="animate-spin text-charcoal/40" />
      ) : factor ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-olive font-semibold flex items-center gap-1.5">
            <CheckCircle2 size={14} className="text-gold" /> On · added {new Date(factor.created_at).toLocaleDateString('en-GB')}
          </p>
          <button onClick={turnOff} disabled={busy} className="text-[11px] uppercase tracking-widest font-semibold text-red-700 hover:underline disabled:opacity-50">
            Turn off
          </button>
        </div>
      ) : setup ? (
        <form onSubmit={verifySetup} className="space-y-4">
          <ol className="text-xs text-charcoal/80 space-y-1 list-decimal list-inside">
            <li>Open your authenticator app and add an account (usually the + button).</li>
            <li>Scan this QR code, or type the key below.</li>
            <li>Enter the 6-digit code the app shows.</li>
          </ol>
          <div className="flex flex-col sm:flex-row items-center gap-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={setup.qr} alt="QR code for your authenticator app" width={168} height={168} className="bg-white p-2 border border-charcoal/10" />
            <div className="space-y-2 text-center sm:text-left">
              <p className="text-[10px] uppercase tracking-widest text-charcoal/50 font-semibold">Key (if you can't scan)</p>
              <p className="font-mono text-xs break-all bg-ivory px-3 py-2 border border-charcoal/10 select-all">{setup.secret}</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="6-digit code"
              className={`${inputClass} sm:w-40 tracking-[0.3em] text-center`}
            />
            <button type="submit" disabled={busy || code.length !== 6} className={darkButton}>
              {busy && <Loader2 size={14} className="animate-spin" />} Turn on
            </button>
            <button type="button" onClick={cancel} className="text-[11px] uppercase tracking-widest text-charcoal/60 hover:text-charcoal">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button onClick={start} disabled={busy} className={darkButton}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Smartphone size={14} />} Set up two-step verification
        </button>
      )}
      <Message message={message} />
      {factor && (
        <p className="text-[11px] text-charcoal/50">
          Keep your phone safe. If you lose it, contact us so we can verify you and remove the old app from your account.
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- password

function ChangePassword() {
  const { user, profile, updatePassword } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmValue, setConfirmValue] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const hasPassword = (user?.identities || []).some((i) => i.provider === 'email');
  const context = { email: user?.email, name: profile?.full_name };

  const submit = async (e) => {
    e.preventDefault();
    setMessage(null);
    if (!isStrongPassword(password, context)) return setMessage({ type: 'error', text: 'Please meet all the password rules.' });
    if (password !== confirmValue) return setMessage({ type: 'error', text: 'The two passwords do not match.' });
    setBusy(true);
    const result = await updatePassword(password);
    setBusy(false);
    if (!result.success) return setMessage({ type: 'error', text: result.error });
    setPassword('');
    setConfirmValue('');
    setMessage({ type: 'success', text: 'Your password has been changed.' });
  };

  return (
    <form onSubmit={submit} className={card}>
      <h3 className="font-serif-luxury text-xl font-bold text-charcoal flex items-center gap-2">
        <KeyRound size={18} className="text-gold" /> {hasPassword ? 'Change Password' : 'Set a Password'}
      </h3>
      {!hasPassword && (
        <p className="text-xs text-charcoal/70">You sign in with Google. You can also set a password to sign in with your email.</p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="relative">
          <input
            type={show ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            placeholder="New password"
            className={`${inputClass} pr-10`}
          />
          <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-3 text-charcoal/40 hover:text-charcoal" aria-label={show ? 'Hide password' : 'Show password'}>
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        <input
          type={show ? 'text' : 'password'}
          value={confirmValue}
          onChange={(e) => setConfirmValue(e.target.value)}
          autoComplete="new-password"
          placeholder="Repeat new password"
          className={inputClass}
        />
      </div>
      <PasswordStrength password={password} {...context} />
      <Message message={message} />
      <button type="submit" disabled={busy || !password} className={darkButton}>
        {busy && <Loader2 size={14} className="animate-spin" />} Save password
      </button>
    </form>
  );
}

// ---------------------------------------------------------------- sign-in methods

function SignInMethods() {
  const { user } = useAuth();
  const providers = new Set((user?.identities || []).map((i) => i.provider));
  return (
    <div className={card}>
      <h3 className="font-serif-luxury text-xl font-bold text-charcoal">Sign-In Methods</h3>
      <ul className="text-xs text-charcoal/80 space-y-2">
        <li className="flex justify-between">
          <span>Email and password</span>
          <span className={providers.has('email') ? 'text-olive font-semibold' : 'text-charcoal/40'}>{providers.has('email') ? 'Connected' : 'Not set'}</span>
        </li>
        <li className="flex justify-between">
          <span>Google</span>
          <span className={providers.has('google') ? 'text-olive font-semibold' : 'text-charcoal/40'}>{providers.has('google') ? 'Connected' : 'Not connected'}</span>
        </li>
      </ul>
      {!providers.has('google') && (
        <p className="text-[11px] text-charcoal/50">
          To connect Google, sign out and use “Continue with Google” with the same email address ({user?.email}).
        </p>
      )}
    </div>
  );
}

export default function SecuritySettings() {
  return (
    <div className="space-y-6">
      <TwoStep />
      <ChangePassword />
      <SignInMethods />
    </div>
  );
}
