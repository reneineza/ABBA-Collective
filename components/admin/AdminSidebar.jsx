'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Package, Layers, Tag, ShoppingBag, Users, FileText, Mail, Star, Megaphone, ExternalLink, LogOut,
  UserCog, Boxes, Truck, Store, Wallet, BarChart3, Percent, Inbox, ChevronDown,
} from 'lucide-react';
import { canAccessPage, isOwner, roleName } from '@/lib/roles';
import { useAuth } from '@/lib/context/AuthContext';
import BrandLogo from '@/components/BrandLogo';

// Menu sections. Each person only sees the pages their role allows; empty sections are hidden.
const SECTIONS = [
  {
    key: 'sales',
    title: 'Sales',
    items: [
      { name: 'Orders', href: '/admin/orders', icon: ShoppingBag },
      { name: 'In-Store Sales', href: '/admin/sales', icon: Store },
    ],
  },
  {
    key: 'catalogue',
    title: 'Products & Stock',
    items: [
      { name: 'Products', href: '/admin/products', icon: Package },
      { name: 'Collections', href: '/admin/collections', icon: Layers },
      { name: 'Categories', href: '/admin/categories', icon: Tag },
      { name: 'Stock', href: '/admin/stock', icon: Boxes },
      { name: 'Deliveries & Costs', href: '/admin/purchases', icon: Truck },
    ],
  },
  {
    key: 'money',
    title: 'Money',
    items: [
      { name: 'Expenses', href: '/admin/expenses', icon: Wallet },
      { name: 'Reports', href: '/admin/reports', icon: BarChart3 },
    ],
  },
  {
    key: 'customers',
    title: 'Customers',
    items: [
      { name: 'Customers', href: '/admin/customers', icon: Users },
      { name: 'Messages', href: '/admin/messages', icon: Inbox },
      { name: 'Reviews', href: '/admin/reviews', icon: Star },
    ],
  },
  {
    key: 'marketing',
    title: 'Marketing',
    items: [
      { name: 'Discounts & Sales', href: '/admin/promotions', icon: Percent },
      { name: 'Email Marketing', href: '/admin/newsletter', icon: Mail },
      { name: 'Banner & Homepage', href: '/admin/marketing', icon: Megaphone },
      { name: 'Journal', href: '/admin/blog', icon: FileText },
    ],
  },
  {
    key: 'team',
    title: 'Team',
    items: [{ name: 'Staff & Roles', href: '/admin/staff', icon: UserCog }],
  },
];

const STORAGE_KEY = 'abba_admin_menu';
const isActivePath = (pathname, href) => pathname === href || (href !== '/admin' && pathname.startsWith(href + '/'));

function NavLink({ item, active, onClick, nested = false }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-3 ${nested ? 'pl-6 pr-3 py-2' : 'px-4 py-2.5'} text-[11px] uppercase tracking-widest font-semibold rounded-sm transition-all ${
        active ? 'bg-gold text-charcoal shadow-sm' : 'text-ivory/70 hover:text-ivory hover:bg-ivory/10'
      }`}
    >
      <Icon size={15} className={active ? 'text-charcoal' : 'text-gold'} />
      <span>{item.name}</span>
    </Link>
  );
}

// On large screens the sidebar is always shown; on phones and tablets it slides in
// from the left when `open` (menu button in the header) and closes on navigation.
export default function AdminSidebar({ open = false, onClose = () => {} }) {
  const pathname = usePathname();
  const { signOut, profile } = useAuth();

  const sections = SECTIONS.map((s) => ({ ...s, items: s.items.filter((item) => canAccessPage(profile, item.href)) })).filter(
    (s) => s.items.length > 0
  );
  const activeSection = sections.find((s) => s.items.some((item) => isActivePath(pathname, item.href)))?.key;

  // Which sections are open: remembered per browser; the current page's section always opens
  const [openSections, setOpenSections] = useState({});
  useEffect(() => {
    try {
      setOpenSections(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'));
    } catch {}
  }, []);
  useEffect(() => {
    if (activeSection) setOpenSections((current) => (current[activeSection] ? current : { ...current, [activeSection]: true }));
  }, [activeSection]);

  const toggle = (key) =>
    setOpenSections((current) => {
      const next = { ...current, [key]: !current[key] };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });

  const handleSignOut = async (e) => {
    if (e) e.preventDefault();
    await signOut().catch(console.error);
    window.location.href = '/admin/login';
  };

  return (
    <>
    {open && <div className="no-print fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={onClose} aria-hidden="true" />}
    <aside
      className={`no-print fixed inset-y-0 left-0 z-50 w-64 max-w-[85vw] overflow-y-auto transform transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:z-auto lg:translate-x-0 ${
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
          {canAccessPage(profile, '/admin') && (
            <NavLink item={{ name: 'Overview', href: '/admin', icon: LayoutDashboard }} active={pathname === '/admin'} onClick={onClose} />
          )}
          {sections.map((section) => {
            const expanded = Boolean(openSections[section.key]);
            const hasActive = section.key === activeSection;
            return (
              <div key={section.key} className="pt-2">
                <button
                  type="button"
                  onClick={() => toggle(section.key)}
                  aria-expanded={expanded}
                  className={`w-full flex items-center justify-between px-4 py-2 text-[10px] uppercase tracking-[0.25em] font-semibold rounded-sm transition-colors ${
                    hasActive ? 'text-gold' : 'text-ivory/45 hover:text-ivory/80'
                  }`}
                >
                  <span>{section.title}</span>
                  <ChevronDown size={14} className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />
                </button>
                {expanded && (
                  <div className="mt-1 space-y-0.5 border-l border-gold/15 ml-4">
                    {section.items.map((item) => (
                      <NavLink key={item.href} item={item} active={isActivePath(pathname, item.href)} onClick={onClose} nested />
                    ))}
                  </div>
                )}
              </div>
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
