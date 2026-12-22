import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { isStaff, canAccessPage, PROFILE_SELECT } from '@/lib/roles';

// Server-side access control: runs before protected pages render, so signed-out
// visitors and non-admins never receive their content. It also refreshes the
// Supabase session cookie when needed.
export async function middleware(request) {
  let response = NextResponse.next({ request });
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const supabase = supabaseUrl && supabaseKey && createServerClient(
    supabaseUrl,
    supabaseKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  // getUser() verifies the session with Supabase rather than trusting the cookie.
  // Without Supabase configured, everyone is treated as signed out (access denied).
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  const { pathname, search } = request.nextUrl;

  // Private pages: browsers must not keep a copy (e.g. shown again with Back after signing
  // out on a shared shop computer)
  const privatePage = () => {
    response.headers.set('Cache-Control', 'private, no-store, max-age=0');
    return response;
  };

  const redirectTo = (path, params = {}) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = new URLSearchParams(params).toString();
    const redirect = NextResponse.redirect(url);
    // Keep any refreshed session cookies on the redirect
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  };

  // Two-factor authentication: an account with an authenticator app needs its 6-digit
  // code (aal2) before protected pages; the database enforces the same rule.
  const needsCode = async () => {
    const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    return data?.nextLevel === 'aal2' && data?.currentLevel !== 'aal2';
  };

  if (pathname.startsWith('/admin')) {
    if (pathname === '/admin/login') return response;
    if (!user) return redirectTo('/admin/login');
    if (await needsCode()) return redirectTo('/login/verify', { next: pathname + search });

    // Staff may only open the back-office pages their role's permissions allow (see lib/roles.js)
    const { data: profile } = await supabase.from('profiles').select(PROFILE_SELECT).eq('id', user.id).single();
    if (!isStaff(profile)) return redirectTo('/admin/login');
    if (!canAccessPage(profile, pathname)) return redirectTo('/admin');
    return privatePage();
  }

  // Order history needs an account. Single receipts (/orders/<id>) are checked by
  // /api/orders/<id>, which also accepts a guest's private receipt link.
  if (pathname.startsWith('/account') || pathname === '/orders') {
    if (!user) return redirectTo('/login', { next: pathname + search });
    if (await needsCode()) return redirectTo('/login/verify', { next: pathname + search });
    return privatePage();
  }

  // Signed-in customers don't need the sign-in or registration pages
  if ((pathname === '/login' || pathname === '/register') && user) {
    return redirectTo('/auth/landing'); // staff → /admin, customers → /account
  }

  return response;
}

export const config = {
  matcher: ['/admin/:path*', '/account/:path*', '/orders', '/login', '/register'],
};
