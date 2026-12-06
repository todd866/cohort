import NextAuth from 'next-auth';
import { appleClientSecret } from './apple-client-secret';
import { webSignInMethods } from './web-sign-in-methods.server';
import Apple from 'next-auth/providers/apple';
import Google from 'next-auth/providers/google';
import Resend from 'next-auth/providers/resend';
import { PrismaAdapter } from '@auth/prisma-adapter';
import type { Adapter } from 'next-auth/adapters';
import { Resend as ResendClient } from 'resend';
import prisma from './prisma';
import { logger } from './logger';
import { AUTH_PAGES, SESSION_CONFIG } from './auth-session-config';
import { authCookieConfiguration } from './auth-cookie-policy';
import { createAliasAwareAdapter } from './auth-alias';
import { allowOAuthSignIn } from './auth-oauth-linking';
import { createSessionLookupRetryAdapter } from './auth-session-retry';
import { createNewColumnTolerantAdapter } from './auth-new-column-tolerance';
import { Prisma } from '@prisma/client';
import { buildSessionPayload } from './auth-session-payload';
import { viewerCanAccessPersonalRotation } from './personal-rotation-access';
import { currentRotationAudiences } from './clinical/clinical-audience';
import { claimGuestProgressAfterSignIn } from './guest-progress-claim';
import { grantPendingCopyrightAfterSignIn } from './copyright-grant.server';
import { recordAuthErrorBestEffort, recordAuthSuccessBestEffort } from './tracking/auth-funnel';
import {
  buildVerificationEmailContext,
  prepareDualHostAuthEnvironment,
} from './auth-verification-email';
import { getOutboundEmailConfig } from './outbound-email-config';
import type { NextAuthConfig } from 'next-auth';

// next-auth v5's request wrapper canonicalizes every request to AUTH_URL or
// NEXTAUTH_URL. The live deployment serves both md3.info and cohort.md, so a
// first-party canonical value would cross hosts during OAuth/email callbacks
// and strand a host-only session cookie. Clear only that known dual-host
// misconfiguration; custom single-host FOSS deployments retain their URL.
const clearedAuthOrigins = prepareDualHostAuthEnvironment(process.env);
if (clearedAuthOrigins.length > 0) {
  logger.warn('auth-fixed-origin-disabled-for-dual-host', {
    variables: clearedAuthOrigins,
  });
}

// Build providers list dynamically based on configured env vars
const providers: NextAuthConfig['providers'] = [];

// Email (Magic Link) via Resend is operator-owned and stays disabled until
// both the credential and sender identity are explicitly configured.
const outboundEmail = getOutboundEmailConfig();
if (outboundEmail) {
  const resend = new ResendClient(outboundEmail.apiKey);

  providers.push(
    Resend({
      id: 'email', // Keep v4 provider id for backwards compat with signIn('email') calls
      from: outboundEmail.from,
      sendVerificationRequest: async ({ identifier: email, url }) => {
        // Route through the same-host intermediate page to handle in-app
        // browsers. The helper rejects callback origins outside the explicit
        // first-party/configured allowlist before any email is sent.
        const verification = buildVerificationEmailContext(url);

        let result: Awaited<ReturnType<typeof resend.emails.send>>;
        try {
          result = await resend.emails.send({
            from: outboundEmail.from,
            to: email,
            subject: verification.subject,
            html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 20px;">
              <h1 style="color: #1a1a1a; font-size: 24px; margin-bottom: 24px;">Sign in to ${verification.productName}</h1>
              <p style="color: #4a4a4a; font-size: 16px; line-height: 1.5; margin-bottom: 24px;">
                Click the button below to sign in to your account. This link will expire in 24 hours.
              </p>
              <a href="${verification.verifyUrl}" style="display: inline-block; background: #2563eb; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 500;">
                ${verification.actionLabel}
              </a>
              <p style="color: #888; font-size: 14px; margin-top: 24px;">
                If the button doesn't work, copy and paste this link into your browser:
              </p>
              <p style="color: #2563eb; font-size: 13px; word-break: break-all;">
                ${verification.verifyUrl}
              </p>
              <p style="color: #888; font-size: 14px; margin-top: 16px;">
                If you didn't request this email, you can safely ignore it.
              </p>
            </div>
          `,
          });
        } catch (err) {
          logger.error('Failed to send verification email', {
            provider: 'resend',
            reason: 'send_exception',
          });
          await recordAuthErrorBestEffort({
            error: 'EmailSendFailed',
            provider: 'email',
            stage: 'magic_link_send',
          });
          throw err;
        }

        if (result.error) {
          logger.error('Failed to send verification email', {
            provider: 'resend',
            reason: 'delivery_failed',
          });
          await recordAuthErrorBestEffort({
            error: 'EmailSendFailed',
            provider: 'email',
            stage: 'magic_link_send',
          });
          throw new Error('Failed to send verification email');
        }
      },
    })
  );
}

// Google OAuth - enabled if credentials are set
const webMethods = webSignInMethods();
if (webMethods.google) {
  providers.push(
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      // Link to the existing account with this email; safe only because
      // callbacks.signIn admits Google sign-ins with a verified email
      // (see auth-oauth-linking.ts).
      allowDangerousEmailAccountLinking: true,
    })
  );
}

// Sign in with Apple - enabled if credentials are set (required for App Store Guideline 4.8)
if (webMethods.apple) {
  providers.push(
    Apple({
      clientId: process.env.APPLE_ID,
      clientSecret: appleClientSecret(),
      // Safe because allowOAuthSignIn enforces verified email for Apple.
      allowDangerousEmailAccountLinking: true,
    })
  );
}

// No GitHub provider (security review, 21 Nov 2026): GitHub does not vouch for
// the email it returns, so with email linking on it could pre-create an account
// under someone else's address for their later Google sign-in to link into.

export const { auth, handlers, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  trustHost: true,
  adapter: createSessionLookupRetryAdapter(
    createAliasAwareAdapter(createNewColumnTolerantAdapter(
      PrismaAdapter(prisma) as Adapter,
      prisma as never,
      Object.keys(Prisma.UserScalarFieldEnum),
    )),
  ),
  providers,
  session: SESSION_CONFIG,
  // Preserve v4 cookie names so existing sessions survive the migration
  cookies: authCookieConfiguration(),
  callbacks: {
    async signIn({ account, profile }) {
      const allowed = allowOAuthSignIn({ provider: account?.provider, profile: profile ?? undefined });
      if (!allowed) {
        await recordAuthErrorBestEffort({
          error: 'AccessDenied',
          provider: account?.provider ?? null,
          stage: 'oauth_policy_denied',
        });
      }
      return allowed;
    },
    async session({ session, user }) {
      // Attribute the pre-sign-in funnel using the HttpOnly guest cookie.
      // Fail open for authentication, but never accept a client-provided id;
      // linkSessionToUser also refuses cross-account reassignment and is a
      // no-op once the cookie's session is already this account's.
      try {
        const { readAnonymousSessionCookie, linkSessionToUser } = await import(
          './tracking/anonymous-session'
        );
        const anonymousSessionId = await readAnonymousSessionCookie();
        if (anonymousSessionId) {
          await linkSessionToUser(anonymousSessionId, user.id);
        }
      } catch (error) {
        logger.warn('anonymous-session-link-failed', { userId: user.id, error: String(error) });
      }
      // Access flags — avoids exposing email lists to client
      const { isAdminEmail } = await import('./admin-shared');
      const { hasVideoAccess } = await import('./video-access');
      const { hasAiAccess } = await import('./ai-access');
      // A whitelisted object, never the mutated row: see auth-session-payload.ts.
      const payload = buildSessionPayload({
        session, user, isAdminEmail, hasVideoAccess, hasAiAccess,
        canAccessPersonalRotation: viewerCanAccessPersonalRotation,
        currentRotationAudiences: (viewer) => currentRotationAudiences(viewer),
      });
      // The effective learner: this device may have chosen one of the account's
      // linked profiles (a signed per-device cookie). While it has, every failure
      // refuses the session (fails closed): it never falls back to the account.
      try {
        const { applySwitchedProfile } = await import('./profiles/session-profile.server');
        return await applySwitchedProfile(payload, { id: user.id, email: user.email });
      } catch (error) {
        if ((error as { name?: string } | null)?.name === 'LinkedProfileLockedError') throw error;
        const { headers } = await import('next/headers');
        const cookieHeader = await headers().then((h) => h.get('cookie') ?? '').catch(() => '');
        if (cookieHeader.includes('md3-active-profile=')) throw error;
        logger.warn('active-profile-resolve-failed', { error: String(error) });
        return payload;
      }
    },
  },
  events: {
    async signOut() {
      // A device switched to a linked profile returns to no profile on sign-out.
      try {
        const { clearSwitchedProfile } = await import('./profiles/session-profile.server');
        await clearSwitchedProfile();
      } catch (error) {
        logger.warn('active-profile-clear-failed', { error: String(error) });
      }
    },
    async signIn({ user, account, isNewUser, profile }) {
      if (!user.id) {
        logger.warn('auth-success-missing-user-id', { provider: account?.provider ?? null });
        return;
      }
      await grantPendingCopyrightAfterSignIn({ userId: user.id, account, profile });
      // Claim the trusted cookie-backed guest review history before recording
      // funnel success. The claim is internally fail-open for authentication,
      // serializable, and clears the guest cookie only after commit.
      await claimGuestProgressAfterSignIn(user.id);
      await recordAuthSuccessBestEffort({
        userId: user.id,
        provider: account?.provider ?? null,
        isNewUser: isNewUser === true,
      });
    },
  },
  pages: AUTH_PAGES,
});

// Extend the session type to include custom fields
declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      betaAccess?: boolean;
      institution?: string | null;
      track?: number | null;
      isAdmin?: boolean;
      hasVideoAccess?: boolean;
      aiAccess?: boolean;
      imageTier?: 'standard' | 'copyright';
      clinicalAudiences?: string[];
      activeProfile?: { kind: string; accountId: string; label: string; talkElsewhere?: string };
    };
  }
}
