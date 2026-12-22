/** @type {import('next').NextConfig} */

// Sent with every page: no framing by other sites (clickjacking), no MIME-type guessing,
// only the site's address (not full URLs) shared with other sites, no camera/mic/location.
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
];

const nextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
    ],
  },
  async headers() {
    // Private areas: never indexed by search engines
    const noIndex = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }];
    return [
      { source: '/:path*', headers: securityHeaders },
      ...['/admin', '/admin/:path*', '/account', '/account/:path*', '/orders/:path*', '/login/verify', '/reset-password'].map(
        (source) => ({ source, headers: noIndex })
      ),
    ];
  },
};

module.exports = nextConfig;
