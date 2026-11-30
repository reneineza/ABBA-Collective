'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import AdminSidebar from '@/components/admin/AdminSidebar';
import AdminHeader from '@/components/admin/AdminHeader';
import { useAuth } from '@/lib/context/AuthContext';
import { isStaff, canAccessPage } from '@/lib/roles';
import { ShieldCheck, Loader2 } from 'lucide-react';

export default function AdminLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, profile, loading } = useAuth();
  const [isAdminAuthorized, setIsAdminAuthorized] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);

  // Close the phone menu whenever the page changes
  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    if (pathname?.startsWith('/admin/login')) {
      setCheckingAuth(false);
      return;
    }

    // Wait until the session and profile have loaded; the database's role is the only source of truth
    if (loading) return;

    if (!user || !isStaff(profile)) {
      window.location.href = '/admin/login';
    } else if (!canAccessPage(profile, pathname)) {
      window.location.href = '/admin';
    } else {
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
