import React from 'react';
import Link from 'next/link';
import { BUSINESS_CONTACT } from '@/lib/utils/rwanda';
import { GA_ID } from '@/lib/analytics/consent';

export const metadata = {
  title: 'Cookie Policy | ABBA',
  description: 'The cookies and browser storage the ABBA website uses, why, and how to control them.',
};

// Supabase names its sign-in cookies after the project, e.g. sb-abcd1234-auth-token
const SUPABASE_REF = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').match(/^https:\/\/([^.]+)\./)?.[1] || '<project>';
const AUTH_COOKIE = `sb-${SUPABASE_REF}-auth-token`;

const COOKIES = [
  {
    name: AUTH_COOKIE,
    note: 'May be split into parts ending in .0, .1',
    purpose: 'Keeps you signed in and lets us confirm it is really you on each page, including staff access and two-step verification.',
    type: 'Strictly necessary',
    duration: 'Until you sign out (renewed while you use the site)',
  },
  {
    name: `${AUTH_COOKIE}-code-verifier`,
    purpose: 'Protects the sign-in when you use Google or a link from one of our emails (confirm email, reset password).',
    type: 'Strictly necessary',
    duration: 'A few minutes, during sign-in',
  },
];

const STORAGE = [
  {
    name: 'abba_collective_cart',
    purpose: 'Remembers the items in your shopping bag, so they are still there when you come back.',
    type: 'Functional',
    duration: 'Until you empty your bag or clear your browser data',
  },
  {
    name: 'abba_wishlist',
    purpose: 'Remembers the items you saved to your wishlist before signing in.',
    type: 'Functional',
    duration: 'Until you remove them or clear your browser data',
  },
  {
    name: 'abba_admin_menu',
    purpose: 'Staff only: remembers which sections of the back-office menu are open.',
    type: 'Functional',
    duration: 'Until you clear your browser data',
  },
  {
    name: 'abba_admin_last_active',
    purpose: 'Staff only: the time of your last activity in the back office, to sign you out after 30 minutes without activity.',
    type: 'Strictly necessary',
    duration: 'Until you clear your browser data',
  },
  {
    name: 'abba_profile_retry',
    purpose: 'Staff only: prevents a loading loop if the back office cannot load your account details.',
    type: 'Functional',
    duration: 'Until you close the browser tab',
  },
];

// Google Analytics cookies: only when an Analytics ID is set and the visitor accepts
const ANALYTICS_COOKIES = GA_ID
  ? [
      {
        name: '_ga',
        purpose: 'Google Analytics: tells visits apart using a random number (not your name or email), so we can count visitors and see how the site is used.',
        type: 'Analytics (only if you accept)',
        duration: '2 years',
      },
      {
        name: `_ga_${GA_ID.replace(/^G-/, '')}`,
        purpose: 'Google Analytics: keeps track of the current visit, such as which pages you viewed.',
        type: 'Analytics (only if you accept)',
        duration: '2 years',
      },
    ]
  : [];

const CONSENT_STORAGE = GA_ID
  ? [
      {
        name: 'abba_cookie_consent',
        purpose: 'Remembers whether you accepted or declined analytics cookies, so we don’t ask on every visit.',
        type: 'Strictly necessary',
        duration: '12 months, then we ask again',
      },
    ]
  : [];

// Cards on phones, a table from tablet size up
function Table({ rows }) {
  return (
    <>
    <div className="sm:hidden space-y-3">
      {rows.map((row) => (
        <div key={row.name} className="border border-charcoal/10 rounded-sm bg-ivory-light p-4 space-y-2 text-xs">
          <p className="font-mono text-[11px] text-charcoal break-all">{row.name}</p>
          {row.note && <p className="text-[10px] text-charcoal/50">{row.note}</p>}
          <p>{row.purpose}</p>
          <p className="text-[11px] text-charcoal/60">
            <strong className="text-charcoal font-semibold">{row.type}</strong> · {row.duration}
          </p>
        </div>
      ))}
    </div>
    <div className="hidden sm:block overflow-x-auto border border-charcoal/10 rounded-sm">
      <table className="w-full text-left text-xs">
        <thead className="bg-ivory-dark/60 text-[10px] uppercase tracking-widest text-charcoal font-semibold">
          <tr>
            <th className="p-3">Name</th>
            <th className="p-3">What it does</th>
            <th className="p-3">Type</th>
            <th className="p-3">How long</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-charcoal/10 bg-ivory-light">
          {rows.map((row) => (
            <tr key={row.name} className="align-top">
              <td className="p-3 font-mono text-[11px] text-charcoal break-all min-w-[160px]">
                {row.name}
                {row.note && <span className="block font-sans text-[10px] text-charcoal/50 mt-1">{row.note}</span>}
              </td>
              <td className="p-3 min-w-[220px]">{row.purpose}</td>
              <td className="p-3 whitespace-nowrap">{row.type}</td>
              <td className="p-3 min-w-[140px]">{row.duration}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}

export default function CookiePolicyPage() {
  let n = 0;
  const title = (text) => `${++n}. ${text}`;
  const h2 = 'font-serif-luxury text-2xl font-bold text-charcoal';

  return (
    <div className="bg-ivory text-charcoal py-16 sm:py-24">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="border-b border-charcoal/10 pb-6 space-y-2">
          <span className="text-gold text-xs uppercase tracking-luxurious font-semibold block">
            ✦ Your Privacy ✦
          </span>
          <h1 className="font-serif-luxury text-4xl font-bold text-charcoal">
            Cookie Policy
          </h1>
          <p className="text-xs text-charcoal/50">Last updated: 22 December 2026</p>
        </div>

        <div className="space-y-8 text-xs sm:text-sm text-charcoal/80 font-light leading-relaxed">
          <section className="space-y-2">
            <h2 className={h2}>{title('What Cookies Are')}</h2>
            <p>
              Cookies are small text files that a website saves in your browser. Websites can also keep small pieces of
              information in your browser&apos;s own storage (called &ldquo;local storage&rdquo;). Both help a site remember things
              between pages and visits, such as whether you are signed in or what is in your shopping bag.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className={h2}>{title('Our Approach')}</h2>
            {GA_ID ? (
              <>
                <p>
                  ABBA uses cookies and browser storage that the website needs to work, and, <strong>only if you agree</strong>,
                  Google Analytics cookies that help us understand how visitors use the site. <strong>We do not use advertising
                  cookies or social media pixels</strong>, and we do not use Analytics for advertising.
                </p>
                <p>
                  On your first visit, a banner asks whether you accept analytics cookies. Google Analytics does not load at all
                  unless you click <strong>Accept</strong>. You can change your choice at any time with <strong>Cookie
                  Settings</strong> at the bottom of every page.
                </p>
              </>
            ) : (
              <>
                <p>
                  ABBA only uses cookies and browser storage that the website needs to work or that you would expect it to
                  remember for you. <strong>We do not use advertising cookies, analytics or tracking cookies, or social media
                  pixels</strong>, and we do not let other companies track you on our website.
                </p>
                <p>
                  Because everything we use is either strictly necessary or a simple convenience for you, we do not show a
                  cookie banner. If we ever want to add analytics or marketing cookies, we will ask for your permission first
                  and update this policy.
                </p>
              </>
            )}
          </section>

          <section className="space-y-3">
            <h2 className={h2}>{title('Cookies Needed for the Site to Work')}</h2>
            <p>These are set by our account system (provided by Supabase) only when you sign in or create an account.</p>
            <Table rows={COOKIES} />
          </section>

          {GA_ID && (
            <section className="space-y-3">
              <h2 className={h2}>{title('Analytics Cookies (Only If You Accept)')}</h2>
              <p>
                Google Analytics is provided by Google. It shows us, in total and without names, how many people visit, which
                pages and products they look at, and where visits end, so we can improve the shop. It does not store your IP
                address. The information is processed by Google, which may store it outside Rwanda. We have not turned on
                Google&apos;s advertising features, and Analytics never runs in the staff back office.
              </p>
              <Table rows={ANALYTICS_COOKIES} />
            </section>
          )}

          <section className="space-y-3">
            <h2 className={h2}>{title('Information Kept in Your Browser')}</h2>
            <p>
              This information stays on your device. It is not sent to us with each visit and is never used to identify or
              track you.
            </p>
            <Table rows={[...STORAGE, ...CONSENT_STORAGE]} />
          </section>

          <section className="space-y-2">
            <h2 className={h2}>{title('Services From Other Companies')}</h2>
            <p>
              • <strong>Google Fonts:</strong> our typefaces are loaded from Google&apos;s servers, which receive your IP address
              and browser details to deliver them. Google does not set cookies for this.
              <br />• <strong>Google sign-in:</strong> if you choose &ldquo;Continue with Google&rdquo;, Google uses its own cookies on
              its own website, under Google&apos;s privacy policy. We only receive your name and email address.
              <br />• <strong>Images:</strong> some product and journal photos are loaded from our storage provider (Supabase) and
              from Unsplash. These do not set cookies.
              <br />• <strong>Hosting:</strong> the website is hosted by Vercel, which may process your IP address to deliver pages
              and protect the site from attacks.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className={h2}>{title('Our Emails')}</h2>
            <p>
              Order emails and newsletter campaigns are sent through our email provider, Brevo. Newsletter campaigns contain a
              tiny image and tracked links that tell us whether an email was opened and which links were clicked, so we can
              improve what we send. You can unsubscribe at any time with the link in every newsletter, or under Email
              Preferences on your account page. Turning off images in your email app also stops open tracking.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className={h2}>{title('Managing Cookies')}</h2>
            <p>
              {GA_ID && (
                <>
                  To accept or decline analytics cookies, use <strong>Cookie Settings</strong> at the bottom of any page. If you
                  decline after accepting, we stop Google Analytics and remove its cookies.{' '}
                </>
              )}
              You can also delete or block cookies and browser storage in your browser settings, usually under
              &ldquo;Privacy&rdquo; or &ldquo;Site data&rdquo;. If you block the sign-in cookies, you will not be able to sign in, and
              clearing browser storage will empty your shopping bag and any wishlist saved without an account. Signing out
              removes the sign-in cookies from your browser.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className={h2}>{title('More Information')}</h2>
            <p>
              This policy explains one part of how we handle your information, in line with Law Nº 058/2021 of 13/10/2021
              relating to the protection of personal data and privacy in Rwanda. Read our{' '}
              <Link href="/privacy-policy" className="text-gold underline hover:text-charcoal">Privacy Policy</Link> for the full
              picture. For any question, contact us at <strong>{BUSINESS_CONTACT.email}</strong> or{' '}
              <strong>{BUSINESS_CONTACT.phone}</strong>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
