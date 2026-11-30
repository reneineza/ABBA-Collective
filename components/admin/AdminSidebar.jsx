'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Package, Layers, Tag, ShoppingBag, Users, FileText, Mail, Star, Megaphone, ExternalLink, LogOut, UserCog, Boxes, Truck, Store, Wallet, BarChart3, Percent, Inbox } from 'lucide-react';
import { canAccessPage, isOwner, roleName } from '@/lib/roles';
import { useAuth } from '@/lib/context/AuthContext';
import BrandLogo from '@/components/BrandLogo';

// On large screens the sidebar is always shown; on phones and tablets it slides in
// from the left when `open` (menu button in the header) and closes on navigation.
export default function AdminSidebar({ open = false, onClose = () => {} }) {
  const pathname = usePathname();
  const { signOut, profile } = useAuth();

  const handleSignOut = async (e) => {
    if (e) e.preventDefault();
    await signOut().catch(console.error);
    window.location.href = '/admin/login';
  };

  const navItems = [
    { name: 'Overview', href: '/admin', icon: LayoutDashboard },
    { name: 'Products', href: '/admin/products', icon: Package },
    { name: 'Collections', href: '/admin/collections', icon: Layers },
    { name: 'Categories', href: '/admin/categories', icon: Tag },
    { name: 'Orders', href: '/admin/orders', icon: ShoppingBag },
    { name: 'In-Store Sales', href: '/admin/sales', icon: Store },
    { name: 'Stock', href: '/admin/stock', icon: Boxes },
    { name: 'Deliveries & Costs', href: '/admin/purchases', icon: Truck },
    { name: 'Expenses', href: '/admin/expenses', icon: Wallet },
    { name: 'Reports', href: '/admin/reports', icon: BarChart3 },
    { name: 'Customers', href: '/admin/customers', icon: Users },
    { name: 'Messages', href: '/admin/messages', icon: Inbox },
    { name: 'Reviews', href: '/admin/reviews', icon: Star },
    { name: 'Discounts & Sales', href: '/admin/promotions', icon: Percent },
    { name: 'Marketing', href: '/admin/marketing', icon: Megaphone },
    { name: 'Journal CMS', href: '/admin/blog', icon: FileText },
    { name: 'Email Marketing', href: '/admin/newsletter', icon: Mail },
    { name: 'Staff & Roles', href: '/admin/staff', icon: UserCog },
  ].filter((item) => canAccessPage(profile, item.href));

  return (
    <>
    {open && <div className="no-print fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={onClose} aria-hidden="true" />}
    <aside
      className={`no-print fixed inset-y-0 left-0 z-50 w-64 max-w-[85vw] overflow-y-auto transform transition-transform duration-200 lg:static lg:z-auto lg:translate-x-0 lg:min-h-screen lg:overflow-visible ${
        open ? 'translate-x-0' : '-translate-x-full'
      } bg-charcoal-dark border-r border-gold/20 flex flex-col justify-between text-ivory flex-shrink-0`}
    >
      <div>
        {/* Admin Brand Header */}
        <div className="p-6 border-b border-gold/20">
          <Link href="/admin" onClick={onClose} className="block">
            <BrandLogo className="h-9 w-auto" markClassName="text-gold" wordmarkClassName="text-ivory" />
            <span className="text-[9px] tracking-[0.35em] text-gold uppercase block mt-3 font-semibold">
              {isOwner(profile) ? 'Atelier Admin' : `${roleName(profile)} Portal`}
            </span>
          </Link>
        </div>

        {/* Nav Links */}
        <nav className="p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={`flex items-center space-x-3 px-4 py-3 text-xs uppercase tracking-widest font-semibold rounded-sm transition-all ${
                  isActive
                    ? 'bg-gold text-charcoal shadow-sm'
                    : 'text-ivory/70 hover:text-ivory hover:bg-ivory/10'
                }`}
              >
                <Icon size={16} className={isActive ? 'text-charcoal' : 'text-gold'} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Return to Client Store Link & Logout */}
      <div className="p-4 border-t border-gold/20 space-y-3">
        <Link
          href="/"
          target="_blank"
          className="flex items-center justify-between px-4 py-3 text-xs uppercase tracking-widest font-semibold text-gold hover:text-ivory transition-colors bg-gold/10 border border-gold/30 rounded-sm"
        >
          <span>View Public Store</span>
          <ExternalLink size={14} />
        </Link>
        <button
          onClick={handleSignOut}
          className="w-full flex items-center justify-between px-4 py-3 text-xs uppercase tracking-widest font-semibold text-red-300 hover:text-ivory hover:bg-red-900 transition-colors bg-red-950/40 border border-red-800/40 rounded-sm"
        >
          <span>Sign Out</span>
          <LogOut size={14} />
        </button>
      </div>
    </aside>
    </>
  );
}
