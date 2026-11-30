// Password rules for new passwords (sign-up, reset, change, staff set-up). Supabase
// enforces the same minimum on its side (Authentication → Providers → Email):
// at least 10 characters with lowercase, uppercase, a number and a symbol.
export const PASSWORD_MIN_LENGTH = 10;

const COMMON = [
  'password', 'passw0rd', '123456', 'qwerty', 'azerty', 'letmein', 'welcome', 'iloveyou', 'admin',
  'abba', 'jesus', 'kigali', 'rwanda', 'monkey', 'dragon', 'football', 'sunshine', 'princess',
];

const lower = (v) => String(v || '').toLowerCase();

// Each rule: { key, label, ok }
export function passwordChecks(password, { email, name } = {}) {
  const pw = String(password || '');
  const low = lower(pw);
  const personal = [lower(email).split('@')[0], ...lower(name).split(/\s+/)].filter((part) => part.length >= 3);
  return [
    { key: 'length', label: `At least ${PASSWORD_MIN_LENGTH} characters`, ok: pw.length >= PASSWORD_MIN_LENGTH },
    { key: 'lower', label: 'A lowercase letter', ok: /[a-z]/.test(pw) },
    { key: 'upper', label: 'An uppercase letter', ok: /[A-Z]/.test(pw) },
    { key: 'number', label: 'A number', ok: /\d/.test(pw) },
    { key: 'symbol', label: 'A symbol, e.g. ! ? # @', ok: /[^A-Za-z0-9]/.test(pw) },
    {
      key: 'personal',
      label: 'Not your name, email or a common word',
      ok: pw.length > 0 && !personal.some((part) => low.includes(part)) && !COMMON.some((word) => low.includes(word)),
    },
  ];
}

export const isStrongPassword = (password, context) => passwordChecks(password, context).every((c) => c.ok);

// 0–4 for the strength meter: rules met, plus a bonus for longer passwords
export function passwordScore(password, context) {
  const pw = String(password || '');
  if (!pw) return 0;
  const met = passwordChecks(pw, context).filter((c) => c.ok).length;
  if (met < 4) return 1;
  if (met < 6) return 2;
  return pw.length >= 14 ? 4 : 3;
}

export const SCORE_LABELS = ['', 'Weak', 'Fair', 'Strong', 'Very strong'];
