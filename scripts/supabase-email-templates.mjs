// Writes the branded Supabase account emails (same design as the site's other emails) to
// supabase/email-templates. Paste each file into Supabase → Authentication → Emails →
// Templates. Run: node scripts/supabase-email-templates.mjs
// Set NEXT_PUBLIC_SITE_URL first if the site address changed (images load from there).
import { writeFileSync, mkdirSync } from 'node:fs';
import { authEmail } from '../lib/email/templates.js';

const dir = 'supabase/email-templates';
mkdirSync(dir, { recursive: true });

const templates = {
  'confirm-signup.html': {
    label: 'Welcome to ABBA',
    title: 'Confirm your email',
    text: 'Thank you for joining ABBA. Please confirm your email address to activate your account.',
    buttonLabel: 'Confirm my email',
    link: '{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email&next=/account',
    note: "If you didn't create an ABBA account, you can safely ignore this email.",
  },
  'reset-password.html': {
    label: 'Your account',
    title: 'Reset your password',
    text: 'We received a request to reset the password for your ABBA account.',
    buttonLabel: 'Choose a new password',
    link: '{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password',
    note: "If you didn't ask for this, you can ignore this email; your password stays the same.",
  },
  'change-email.html': {
    label: 'Your account',
    title: 'Confirm your new email',
    text: 'Please confirm that you want to use {{ .NewEmail }} for your ABBA account.',
    buttonLabel: 'Confirm new email',
    link: '{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email_change&next=/account',
    note: "If you didn't ask for this change, please contact us.",
  },
};

for (const [file, t] of Object.entries(templates)) {
  writeFileSync(`${dir}/${file}`, authEmail(t));
  console.log(`${dir}/${file}`);
}
