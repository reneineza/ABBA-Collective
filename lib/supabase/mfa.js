// True when the signed-in account uses two-factor authentication but this session hasn't
// entered its 6-digit code yet. Server routes that read data with the secret key (which
// skips the database's own 2FA rule) treat such a session as signed out.
export async function needsSecondFactor(supabase) {
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return data?.nextLevel === 'aal2' && data?.currentLevel !== 'aal2';
}
