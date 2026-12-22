// The visitor's cookie choice for Google Analytics, kept in their browser for 12 months.
// null = not asked yet (or the choice expired), true = accepted, false = declined.
// Without a Google Analytics ID (NEXT_PUBLIC_GA_MEASUREMENT_ID) nobody is asked.
// Only a real GA4 ID (G-XXXXXXX) is used; anything else switches analytics off
const RAW_GA_ID = String(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || '').trim();
export const GA_ID = /^G-[A-Z0-9]{4,20}$/.test(RAW_GA_ID) ? RAW_GA_ID : '';

const KEY = 'abba_cookie_consent';
const MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;
export const CONSENT_EVENT = 'abba:consent-change';
export const SETTINGS_EVENT = 'abba:cookie-settings';

export function getConsent() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!saved || Date.now() - Date.parse(saved.date) > MAX_AGE_MS) return null;
    return Boolean(saved.analytics);
  } catch {
    return null;
  }
}

export function setConsent(analytics) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ analytics, date: new Date().toISOString() }));
  } catch {}
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: analytics }));
}

// Opens the cookie banner again (footer "Cookie settings")
export function openCookieSettings() {
  window.dispatchEvent(new CustomEvent(SETTINGS_EVENT));
}

// Removes Google Analytics cookies after someone withdraws consent
export function deleteAnalyticsCookies() {
  const host = window.location.hostname;
  const domains = ['', host, `.${host}`, `.${host.split('.').slice(-2).join('.')}`];
  for (const name of document.cookie.split(';').map((c) => c.split('=')[0].trim())) {
    if (!name.startsWith('_ga')) continue;
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=${domain}` : ''}`;
    }
  }
}
