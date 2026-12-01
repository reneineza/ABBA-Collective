'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import MfaPrompt from '@/components/MfaPrompt';
import { useAuth } from '@/lib/context/AuthContext';

// Two-step verification for a session that has signed in (password or Google) but not yet
// entered its 6-digit code. The middleware and /auth/callback send people here.
function nextPath() {
  const next = new URLSearchParams(window.location.search).get('next');
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/auth/landing';
}

export default function VerifyPage() {
  const router = useRouter();
  const { user, loading, mfaRequired } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace('/login');
    else if (!mfaRequired) router.replace(nextPath());
  }, [user, loading, mfaRequired]);

  return (
    <div className="bg-ivory text-charcoal py-16 sm:py-24">
      <div className="w-full max-w-md mx-auto bg-ivory-light border border-charcoal/10 rounded-sm p-8 shadow-card">
        {user && mfaRequired ? <MfaPrompt onVerified={() => (window.location.href = nextPath())} /> : <p className="text-center text-xs text-charcoal/50">Loading…</p>}
      </div>
    </div>
  );
}
