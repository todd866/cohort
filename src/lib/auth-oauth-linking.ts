/**
 * Google and Apple sign-in link to an existing md3 account that has the same email,
 * including a verified email alias (owner, 21 Nov 2026: standard "sign in with
 * Google/Apple"; most learners started with the email link, and an unlinked OAuth
 * sign-in would otherwise fail with OAuthAccountNotLinked).
 *
 * Email linking is only safe when the provider vouches that the person controls
 * the address, so a sign-in without a verified email is refused.
 * Apple encodes `email_verified` as either boolean `true` or string `'true'`.
 * Alias verification itself requires the alias owner's session
 * (api/user/email-aliases/verify), so an alias cannot be squatted to capture a
 * provider sign-in.
 */
export function allowOAuthSignIn({
  provider,
  profile,
}: {
  provider: string | undefined;
  profile: { email?: unknown; email_verified?: unknown } | undefined;
}): boolean {
  // The email link proves control of the address itself. Unverified-email
  // providers plus email linking are account pre-hijacking (security review, 21 Nov 2026).
  if (provider === 'email' || provider === undefined) return true;
  if (provider === 'google') {
    return typeof profile?.email === 'string' && profile.email.length > 0 && profile?.email_verified === true;
  }
  if (provider !== 'apple') return false;
  const emailVerified = profile?.email_verified === true || profile?.email_verified === 'true';
  return typeof profile?.email === 'string' && profile.email.length > 0 && emailVerified;
}
