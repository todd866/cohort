import { appleClientSecret } from './apple-client-secret';
import { getOutboundEmailConfig } from './outbound-email-config';

/** Only these capability flags are shared with the sign-in UI. */
export function webSignInMethods(env: Record<string, string | undefined> = process.env) {
  return {
    google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    apple: Boolean(env.APPLE_ID && appleClientSecret(env)),
    email: Boolean(
      getOutboundEmailConfig({
        RESEND_API_KEY: env.RESEND_API_KEY,
        EMAIL_FROM: env.EMAIL_FROM,
      }),
    ),
  };
}
