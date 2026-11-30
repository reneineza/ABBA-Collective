'use client';

import React from 'react';
import { Check, X } from 'lucide-react';
import { passwordChecks, passwordScore, SCORE_LABELS } from '@/lib/passwordPolicy';

const BAR_COLORS = ['bg-charcoal/10', 'bg-red-600', 'bg-amber-500', 'bg-olive', 'bg-gold'];

// Strength meter and checklist shown under a new-password field
export default function PasswordStrength({ password, email, name }) {
  if (!password) return null;
  const checks = passwordChecks(password, { email, name });
  const score = passwordScore(password, { email, name });

  return (
    <div className="space-y-2 pt-1" aria-live="polite">
      <div className="flex items-center gap-2">
        <div className="flex-1 grid grid-cols-4 gap-1">
          {[1, 2, 3, 4].map((i) => (
            <span key={i} className={`h-1 rounded-full ${i <= score ? BAR_COLORS[score] : BAR_COLORS[0]}`} />
          ))}
        </div>
        <span className="text-[10px] uppercase tracking-widest font-semibold text-charcoal/70 w-20 text-right">{SCORE_LABELS[score]}</span>
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1">
        {checks.map((c) => (
          <li key={c.key} className={`flex items-center gap-1.5 text-[11px] ${c.ok ? 'text-olive' : 'text-charcoal/50'}`}>
            {c.ok ? <Check size={12} className="text-gold shrink-0" /> : <X size={12} className="shrink-0" />}
            {c.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
