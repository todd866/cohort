/**
 * Minimal User API - Fast endpoint for essential user data
 *
 * Returns only what's needed for page routing/display:
 * - institution
 * - track
 * - enabledModules
 * - activeModules
 *
 * Use this instead of /api/user when you don't need full stats.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { requireAuthOrExistingGuest } from '@/lib/api-utils';
import { viewerCanAccessPersonalRotation } from '@/lib/personal-rotation-access';
import { authorizedReviewTopicRotations } from '@/lib/review/review-topic-registry.server';
import { buildReviewMenu } from '@/lib/study/review-menu.server';
import { effectiveInstitution } from '@/lib/effective-institution';
import { hasCompletedTapOnboarding, readOnboardingYear } from '@/lib/onboarding/study-year';
import { hasCompletedYear4Setup } from '@/lib/md4-program';
import { publicRequestHostname } from '@/lib/request-url';

function isMd3Hostname(hostname: string): boolean {
  const host = hostname.toLowerCase().split(':')[0];
  return host === 'md3.info' || host === 'www.md3.info';
}

// Guests included. This is the read behind useUserMinimal, which feeds
// useActiveModules and useUserTrack — i.e. what the review page uses to decide
// whether the rotation chooser is still needed. Guests can answer that chooser
// now, so refusing them here means the saved answer never comes back and the
// chooser re-opens on every load. Read-only, so the existing-guest variant
// never mints a User row for an anonymous caller.
export async function GET(request: NextRequest) {
  const auth = await requireAuthOrExistingGuest();
  // No session and no guest cookie is the ordinary state of a first-time
  // visitor, not an error. Returning an empty context (like
  // /api/modules/active does) keeps the client on its localStorage fallback
  // without throwing on every anonymous first paint.
  if (auth.response) {
    return NextResponse.json({
      institution: null,
      track: null,
      enabledModules: [],
      activeModules: [],
      studyableRotations: [],
      reviewTopicRotations: {},
      curriculumRequested: false,
      onboardingYear: null,
      tapOnboardingDone: false,
      year4SetupDone: false,
    });
  }
  const userId = auth.userId;

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        email: true,
        institution: true,
        track: true,
        enabledModules: true,
        activeModules: true,
        imageTier: true,
        reviewMenuCustomized: true,
        reviewMenuModules: true,
        reviewMenuKnownDecks: true,
        curriculumRequestedAt: true,
        feedProfile: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // A registered learner with a Year 3 stream and no institution recorded is
    // read as usyd (effective-institution.ts); a guest never is.
    const institution = effectiveInstitution({
      institution: user.institution, track: user.track, registered: !auth.isGuest,
    });
    const activeModules = user.activeModules.filter((rotation) =>
      viewerCanAccessPersonalRotation(rotation, {
        emails: [user.email],
        imageTier: user.imageTier ?? null,
      })
    );
    // The menu is a shortlist, not the catalogue. An uncustomised account gets
    // the shared default (current block + main subject decks, one Step 1).
    // Authorization is unchanged: a personal deck still has to pass the owner
    // registry before it can appear.
    const { menu: studyableRotations } = buildReviewMenu({
      email: user.email,
      imageTier: user.imageTier,
      activeModules,
      track: user.track,
      institution,
      reviewMenuCustomized: user.reviewMenuCustomized ?? false,
      reviewMenuModules: user.reviewMenuModules ?? [],
      reviewMenuKnownDecks: user.reviewMenuKnownDecks ?? [],
    });

    return NextResponse.json({
      institution,
      track: user.track,
      enabledModules: user.enabledModules,
      activeModules,
      studyableRotations,
      reviewTopicRotations: isMd3Hostname(publicRequestHostname(request))
        ? authorizedReviewTopicRotations(activeModules)
        : {},
      // A boolean, not the timestamp: the client only needs to know whether the
      // rotation chooser has already been answered, and when they answered is
      // nobody's business on the wire.
      curriculumRequested: user.curriculumRequestedAt !== null,
      // The first-run year answer, so the picker is not offered twice.
      onboardingYear: readOnboardingYear(user.feedProfile),
      tapOnboardingDone: hasCompletedTapOnboarding(user.feedProfile),
      year4SetupDone: hasCompletedYear4Setup(user.feedProfile),
    });
  } catch (error) {
    logger.error('Minimal user fetch error', { userId, error: String(error) });
    return NextResponse.json({ error: 'Failed to get user' }, { status: 500 });
  }
}
