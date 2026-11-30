'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/context/AuthContext';
import { roleName } from '@/lib/roles';
import { ShieldCheck, Menu } from 'lucide-react';

export default function AdminHeader({ title = 'Dashboard Overview', onMenu }) {
  const { profile, user } = useAuth();

  return (
    <header className="no-print sticky top-0 z-30 bg-charcoal border-b border-gold/20 py-3 sm:py-4 px-4 sm:px-8 flex items-center justify-between gap-3 text-ivory">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onMenu}
          className="lg:hidden p-2 -ml-2 text-gold hover:text-ivory shrink-0"
          aria-label="Open menu"
        >
          <Menu size={22} />
        </button>
        <div className="min-w-0">
          <span className="hidden sm:block text-[10px] uppercase tracking-luxurious text-gold font-semibold">
            ✦ Administrative Control ✦
          </span>
          <h1 className="font-serif-luxury text-lg sm:text-2xl font-bold text-ivory leading-tight truncate">
            {title}
          </h1>
        </div>
      </div>

      <div className="flex items-center space-x-6 shrink-0">
        {/* Role Badge */}
        <div className="hidden sm:flex items-center space-x-2 bg-olive/20 text-olive border border-olive/40 px-3 py-1 rounded-sm text-[10px] uppercase tracking-widest font-bold">
          <ShieldCheck size={14} className="text-gold" />
          <span className="text-gold uppercase">{roleName(profile)}</span>
        </div>

        {/* User Info */}
        <div className="flex items-center space-x-3 sm:border-l border-gold/20 sm:pl-6">
          <div className="w-8 h-8 rounded-full bg-gold text-charcoal font-bold flex items-center justify-center text-xs">
            {profile?.full_name ? profile.full_name.charAt(0) : 'A'}
          </div>
          <div className="hidden md:block text-left text-xs">
            <p className="font-semibold text-ivory leading-snug">{profile?.full_name || 'Admin User'}</p>
            <p className="text-[10px] text-gold/80">{profile?.email}</p>
            <Link href="/account?tab=security" className="text-[10px] text-ivory/50 hover:text-gold underline">
              Password &amp; two-step verification
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
