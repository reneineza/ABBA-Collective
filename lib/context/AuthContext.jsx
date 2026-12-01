'use client';

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { getBrowserClient } from '@/lib/supabase';
import { PROFILE_SELECT } from '@/lib/roles';

const AuthContext = createContext(null);

// Supabase error messages mapped to wording for customers.
function friendlyAuthError(error) {
  const message = error?.message || '';
  if (/invalid login credentials/i.test(message)) return 'Incorrect email or password.';
  if (/email not confirmed/i.test(message)) return 'Please confirm your email first. Check your inbox for the confirmation link.';
  if (/already registered|already exists/i.test(message)) return 'An account with this email already exists. Please sign in instead.';
  if (/password should|weak password|weak_password/i.test(message)) return 'Please choose a stronger password: at least 10 characters with upper- and lowercase letters, a number and a symbol.';
  if (/invalid totp|invalid.*code|expired/i.test(message)) return 'That code is not right or has expired. Enter the current 6-digit code from your authenticator app.';
  if (/rate limit|too many/i.test(message)) return 'Too many attempts. Please wait a few minutes and try again.';
  if (/failed to fetch|network/i.test(message)) return 'Could not reach the server. Please check your connection and try again.';
  return message || 'Something went wrong. Please try again.';
}

// Email links (confirmation, password reset) land on /auth/callback, which signs
// the user in and forwards them to `next`.
function callbackUrl(next) {
  return `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const profileUserId = useRef(null);
  // True when this account uses two-factor authentication and the 6-digit code hasn't
  // been entered yet in this session (until then the database hides personal data)
  const [mfaRequired, setMfaRequired] = useState(false);

  const needsMfa = async (supabase) => {
    const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    return data?.nextLevel === 'aal2' && data?.currentLevel !== 'aal2';
  };

  // Retries briefly: right after sign-in the request can race the new session, and a
  // missing profile must never make staff look like customers
  const fetchProfile = async (userId) => {
    const supabase = getBrowserClient();
    for (let attempt = 1; attempt <= 3; attempt++) {
      const { data, error } = await supabase.from('profiles').select(PROFILE_SELECT).eq('id', userId).maybeSingle();
      if (data) return data;
      if (attempt === 3) {
        console.error('Could not load profile:', error?.message || 'not found');
        return null;
      }
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
    return null;
  };

  // Session: INITIAL_SESSION on load, then sign-in/out, token refresh and changes made
  // in other tabs. Loading stays true until the profile for the current user is known.
  useEffect(() => {
    const supabase = getBrowserClient();

    // Remove sessions saved by the old demo login
    try {
      localStorage.removeItem('abba_demo_user');
    } catch {}

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);

      if (!nextUser) {
        profileUserId.current = null;
        setProfile(null);
        setMfaRequired(false);
        setLoading(false);
        return;
      }
      if (profileUserId.current === nextUser.id && event !== 'MFA_CHALLENGE_VERIFIED') {
        setLoading(false);
        return;
      }

      // Supabase calls must not be awaited inside this callback, so defer the fetch
      setLoading(true);
      setTimeout(async () => {
        if (await needsMfa(supabase)) {
          profileUserId.current = null;
          setProfile(null);
          setMfaRequired(true);
          setLoading(false);
          return;
        }
        setMfaRequired(false);
        const data = await fetchProfile(nextUser.id);
        profileUserId.current = nextUser.id;
        setProfile(data);
        setLoading(false);
      }, 0);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email, password, fullName) => {
    const supabase = getBrowserClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: callbackUrl('/account'),
      },
    });

    if (error) return { success: false, error: friendlyAuthError(error) };

    // With email confirmation on, Supabase hides existing accounts by returning a user with no identities
    if (data.user && data.user.identities?.length === 0) {
      return { success: false, error: friendlyAuthError({ message: 'already registered' }) };
    }

    return { success: true, needsConfirmation: !data.session };
  };

  const signIn = async (email, password) => {
    const supabase = getBrowserClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      return {
        success: false,
        error: friendlyAuthError(error),
        needsConfirmation: /email not confirmed/i.test(error.message || ''),
      };
    }

    setUser(data.user);
    if (await needsMfa(supabase)) {
      setMfaRequired(true);
      return { success: true, mfaRequired: true };
    }
    const signedInProfile = await fetchProfile(data.user.id);
    profileUserId.current = data.user.id;
    setProfile(signedInProfile);
    return { success: true, profile: signedInProfile };
  };

  // Second step of sign-in for accounts with two-factor authentication
  const verifyMfa = async (code) => {
    const supabase = getBrowserClient();
    const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
    const factor = factors?.totp?.find((f) => f.status === 'verified');
    if (listError || !factor) return { success: false, error: 'No authenticator app is set up for this account.' };
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: String(code).replace(/\s/g, '') });
    if (error) return { success: false, error: friendlyAuthError(error) };
    const { data: { user: verifiedUser } } = await supabase.auth.getUser();
    const verifiedProfile = await fetchProfile(verifiedUser.id);
    profileUserId.current = verifiedUser.id;
    setMfaRequired(false);
    setProfile(verifiedProfile);
    return { success: true, profile: verifiedProfile };
  };

  // Google sign-in: Google sends the person back to /auth/callback, then to `next`
  const signInWithGoogle = async (next = '/auth/landing') => {
    const supabase = getBrowserClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callbackUrl(next) },
    });
    if (error) return { success: false, error: friendlyAuthError(error) };
    return { success: true };
  };

  const signOut = async () => {
    const supabase = getBrowserClient();
    const { error } = await supabase.auth.signOut();
    if (error) console.error('Sign out error:', error.message);
    profileUserId.current = null;
    setUser(null);
    setProfile(null);
  };

  const resetPassword = async (email) => {
    const supabase = getBrowserClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: callbackUrl('/reset-password'),
    });
    if (error) return { success: false, error: friendlyAuthError(error) };
    return { success: true };
  };

  const resendConfirmation = async (email) => {
    const supabase = getBrowserClient();
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: callbackUrl('/account') },
    });
    if (error) return { success: false, error: friendlyAuthError(error) };
    return { success: true };
  };

  const updatePassword = async (newPassword) => {
    const supabase = getBrowserClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { success: false, error: friendlyAuthError(error) };
    return { success: true };
  };

  // Saves the editable profile fields (name and phone) to the database.
  const updateProfile = async ({ full_name, phone }) => {
    if (!user) return { success: false, error: 'Please sign in again.' };
    const supabase = getBrowserClient();
    const { data, error } = await supabase
      .from('profiles')
      .update({ full_name, phone })
      .eq('id', user.id)
      .select(PROFILE_SELECT)
      .single();
    if (error) return { success: false, error: friendlyAuthError(error) };
    setProfile(data);
    return { success: true };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        signUp,
        signIn,
        signInWithGoogle,
        verifyMfa,
        mfaRequired,
        signOut,
        resetPassword,
        resendConfirmation,
        updatePassword,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
