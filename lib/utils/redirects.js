// Where to go after signing in. A specific page (e.g. /wishlist or an order) is kept;
// no destination, or the general account page, goes to /auth/landing, which sends staff
// to their portal (/admin) and customers to /account.
//
// Only paths on this site are accepted. Anything a browser could read as another site
// ("//evil.com", "/\evil.com", encoded or with control characters) is refused.
export function afterSignInPath(next) {
  if (typeof next !== 'string' || !next.startsWith('/') || /[\\\u0000-\u001f]/.test(next)) return '/auth/landing';
  let url;
  try {
    url = new URL(next, 'https://abba.invalid');
  } catch {
    return '/auth/landing';
  }
  if (url.origin !== 'https://abba.invalid') return '/auth/landing';
  const path = url.pathname + url.search + url.hash;
  return path === '/account' ? '/auth/landing' : path;
}
