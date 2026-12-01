import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isStaff, PROFILE_SELECT } from '@/lib/roles';
import { needsSecondFactor } from '@/lib/supabase/mfa';

// Where a signed-in person belongs, decided on the server from their role in the database:
// staff (owner, accountant, sales, any staff role) → /admin, customers → /account.
// Every sign-in without a specific destination ends here (password, Google, 2FA code,
// password reset), so staff always land in their portal.
export async function GET(request) {
  const origin = new URL(request.url).origin;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(`${origin}/login`);
  if (await needsSecondFactor(supabase)) return NextResponse.redirect(`${origin}/login/verify?next=/auth/landing`);

  const { data: profile } = await supabase.from('profiles').select(PROFILE_SELECT).eq('id', user.id).maybeSingle();
  return NextResponse.redirect(`${origin}${isStaff(profile) ? '/admin' : '/account'}`);
}
