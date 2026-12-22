import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { isStaff, canAccessPage, PROFILE_SELECT } from '@/lib/roles';

// Runs before every page:
// 1. Content Security Policy (XSS protection): only scripts carrying this request's random
//    nonce may run (Next.js adds it to its own scripts; scripts they load are allowed via
//    'strict-dynamic'), and the page may only talk to this site, Supabase and Google
//    Analytics. An injected <script> or a script from another site is refused.
// 2. Access control for the back office, accounts and order history: signed-out
//    visitors and non-staff never receive their content. It also refreshes the
//    Supabase session cookie when needed.
const DEV = process.env.NODE_ENV !== 'production';

function contentSecurityPolicy(nonce, https) {
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : '';
  const supabaseSocket = supabase.replace(/^https:/, 'wss:');
  const google = 'https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com';
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${DEV ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    // Images may come from any secure address (campaign images, email previews); images
    // can't run code, and scripts stay limited above
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https://fonts.gstatic.com",
    `connect-src 'self' ${supabase} ${supabaseSocket} ${google}${DEV ? ' ws: wss:' : ''}`,
    "frame-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    // On https only (local http testing would otherwise be redirected to https)
    ...(https ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}

const needsSession = (pathname) =>
  pathname.startsWith('/admin') || pathname.startsWith('/account') || pathname === '/orders' || pathname === '/login' || pathname === '/register';

export async function middleware(request) {
  const nonce = btoa(crypto.randomUUID());
  const csp = contentSecurityPolicy(nonce, request.nextUrl.protocol === 'https:');

  // The nonce travels to the page renderer in the request headers (read in app/layout.jsx)
  const forwardHeaders = () => {
    const headers = new Headers(request.headers);
    headers.set('x-nonce', nonce);
    headers.set('Content-Security-Policy', csp);
    return headers;
  };
  const withCsp = (res) => {
    res.headers.set('Content-Security-Policy', csp);
    return res;
  };
  let response = NextResponse.next({ request: { headers: forwardHeaders() } });

  const { pathname, search } = request.nextUrl;
  if (!needsSession(pathname)) return withCsp(response);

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
          response = NextResponse.next({ request: { headers: forwardHeaders() } });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  // getUser() verifies the session with Supabase rather than trusting the cookie.
  // Without Supabase configured, everyone is treated as signed out (access denied).
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;

  // Private pages: browsers must not keep a copy (e.g. shown again with Back after signing
  // out on a shared shop computer)
  const privatePage = () => {
    response.headers.set('Cache-Control', 'private, no-store, max-age=0');
    return withCsp(response);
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
    if (pathname === '/admin/login') return withCsp(response);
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

  return withCsp(response);
}

export const config = {
  // Every page; not the API, build files, images or other static files
  matcher: ['/((?!api/|_next/static|_next/image|favicon.ico|icon|apple-icon|opengraph-image|brand/|robots.txt).*)'],
};
