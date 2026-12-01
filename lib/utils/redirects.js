// Where to go after signing in. A specific page (e.g. /wishlist or an order) is kept;
// no destination, or the general account page, goes to /auth/landing, which sends staff
// to their portal (/admin) and customers to /account.
export function afterSignInPath(next) {
  const safe = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : null;
  if (!safe || safe === '/account') return '/auth/landing';
  return safe;
}
