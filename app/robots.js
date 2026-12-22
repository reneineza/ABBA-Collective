import { SITE_URL } from '@/lib/config/site';

// robots.txt: search engines may index the shop, never the back office, accounts,
// sign-in steps or the API. (Private pages are also sign-in protected and send
// "X-Robots-Tag: noindex"; robots.txt only keeps well-behaved crawlers away.)
export default function robots() {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/account', '/orders', '/checkout', '/api/', '/auth/', '/login/verify', '/reset-password'],
    },
    host: SITE_URL,
  };
}
