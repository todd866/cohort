import { getOutboundEmailConfig } from './outbound-email-config';

/** Only these capability flags are shared with the sign-in UI. */
export function webSignInMethods() {
  return {
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    apple: Boolean(process.env.APPLE_ID && process.env.APPLE_SECRET),
    email: Boolean(getOutboundEmailConfig()),
  };
}
