'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import AdminSidebar from '@/components/admin/AdminSidebar';
import AdminHeader from '@/components/admin/AdminHeader';
import { useAuth } from '@/lib/context/AuthContext';
import { isStaff, canAccessPage } from '@/lib/roles';
import { ShieldCheck, Loader2 } from 'lucide-react';

// Staff are signed out after this long without activity (shared shop computers).
// Activity in any open back-office tab counts.
const IDLE_LIMIT_MS = 30 * 60 * 1000;
const LAST_ACTIVE_KEY = 'abba_admin_last_active';

export default function AdminLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, profile, loading, signOut } = useAuth();
  const idleSignOut = useRef(false); // set while signing out for inactivity
  const [isAdminAuthorized, setIsAdminAuthorized] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Auto sign-out when idle, and never show a back-office page the browser kept in memory
  // (e.g. pressing Back after signing out): reload it so sign-in is checked again
  useEffect(() => {
    if (!isAdminAuthorized) return;
    const markActive = () => {
      try {
        localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
      } catch {}
    };
    markActive();
    let lastMark = Date.now();
    const onActivity = () => {
      if (Date.now() - lastMark > 15000) {
        lastMark = Date.now();
        markActive();
      }
    };
    const activity = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    activity.forEach((name) => window.addEventListener(name, onActivity, { passive: true }));

    const timer = setInterval(async () => {
      let lastActive = Date.now();
      try {
        lastActive = Number(localStorage.getItem(LAST_ACTIVE_KEY)) || Date.now();
      } catch {}
      if (Date.now() - lastActive > IDLE_LIMIT_MS) {
        clearInterval(timer);
        idleSignOut.current = true;
        await signOut().catch(() => {});
        window.location.href = '/admin/login?reason=idle';
      }
    }, 30000);

    const onPageShow = (e) => {
      if (e.persisted) window.location.reload();
    };
    window.addEventListener('pageshow', onPageShow);

    return () => {
      activity.forEach((name) => window.removeEventListener(name, onActivity));
      clearInterval(timer);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [isAdminAuthorized]);

  // Close the phone menu whenever the page changes
  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    if (pathname?.startsWith('/admin/login')) {
      setCheckingAuth(false);
      return;
    }

    // Wait until the session and profile have loaded; the database's role is the only source of truth
    if (loading || idleSignOut.current) return;

    if (!user) {
      window.location.href = '/admin/login';
    } else if (!profile) {
      // Signed in but the profile didn't load: let the server decide once (staff stay in
      // /admin); if it still fails, say so instead of looping
      let retried = false;
      try {
        retried = sessionStorage.getItem('abba_profile_retry') === '1';
        sessionStorage.setItem('abba_profile_retry', '1');
      } catch {}
      if (!retried) window.location.href = '/auth/landing';
      else setLoadFailed(true);
    } else if (!isStaff(profile)) {
      window.location.href = '/admin/login';
    } else if (!canAccessPage(profile, pathname)) {
      window.location.href = '/admin';
    } else {
      try {
        sessionStorage.removeItem('abba_profile_retry');
      } catch {}
      setIsAdminAuthorized(true);
      setCheckingAuth(false);
    }
  }, [user, profile, loading, pathname]);

  const titles = {
    '/admin': 'Executive Business Analytics',
    '/admin/products': 'Garments & Fashion Inventory Management',
    '/admin/collections': 'Collection & Chapter Management',
    '/admin/categories': 'Product Taxonomies & Categories',
    '/admin/orders': 'Customer Order Fulfillment & Delivery',
    '/admin/customers': 'Client Directory & Lifetime Value Metrics',
    '/admin/blog': 'ABBA Journal & Devotional CMS',
    '/admin/newsletter': 'Email Marketing',
    '/admin/messages': 'Messages & Applications',
    '/admin/reviews': 'Product Review Moderation',
    '/admin/marketing': 'Marketing & Brand Campaign Tools',
    '/admin/promotions': 'Discount Codes & Sales',
    '/admin/staff': 'Staff, Roles & Permissions',
    '/admin/stock': 'Stock Levels & History',
    '/admin/stock/receive': 'Receive a Supplier Delivery',
    '/admin/purchases': 'Supplier Deliveries & Costs',
    '/admin/sales': 'In-Store Sales',
    '/admin/expenses': 'Operating Expenses',
    '/admin/reports': 'Financial Reports',
    '/admin/sales/new': 'Record an In-Store Sale',
  };

  // If the user is on the admin login page, don't show the sidebar or header
  if (pathname === '/admin/login') {
    return (
      <div className="min-h-screen bg-charcoal-dark font-sans selection:bg-gold selection:text-charcoal text-ivory">
        {children}
      </div>
    );
  }

  if (loadFailed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-charcoal-dark text-ivory p-6 text-center">
        <div className="space-y-4 max-w-sm">
          <p className="text-sm">We couldn't load your account details. Please check your connection and try again.</p>
          <button
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 bg-gold text-charcoal text-xs uppercase tracking-widest font-bold"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-charcoal-dark text-ivory">
        <div className="flex flex-col items-center space-y-4">
          <Loader2 size={32} className="animate-spin text-gold" />
          <p className="text-xs uppercase tracking-luxurious text-gold">Verifying Access</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-charcoal-dark flex font-sans selection:bg-gold selection:text-charcoal text-ivory">
      {/* Sidebar */}
      <AdminSidebar open={menuOpen} onClose={() => setMenuOpen(false)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <AdminHeader title={titles[pathname] || 'Atelier Control Console'} onMenu={() => setMenuOpen(true)} />
        <main className="p-4 sm:p-8 flex-1 min-w-0 bg-charcoal-dark">
          {children}
        </main>
      </div>
    </div>
  );
}
