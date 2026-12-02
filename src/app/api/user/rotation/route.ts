/**
 * User Rotation Preference API
 *
 * GET - Get user's current rotation and track
 * POST - Set user's current rotation (and inferred track)
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { requireAuthOrExistingGuest, requireAuthOrGuest } from '@/lib/api-utils';
import { getCurrentBlockIndex, getRotationForTrack, BLOCKS, TRACKS, type TrackNumber } from '@/lib/rotation-context';
import { ROTATION_TO_MODULES } from '@/lib/study/unified-session-manifold-items';
import { PERSONAL_ROTATION_IDS } from '@/lib/rotations';
import { viewerCanAccessPersonalRotation } from '@/lib/personal-rotation-access';
import { year4ActiveModules } from '@/lib/md4-program';
import { isSupplementaryRotation } from '@/lib/supplementary-rotations';
import {
  STUDY_YEARS,
  USYD_YEAR_INSTITUTIONS,
  institutionForYear,
  modulesForYear,
  yearNeedsRotation,
  type StudyYear,
} from '@/lib/onboarding/study-year';
import { stampOnboardingYear } from '@/lib/onboarding/study-year.server';

const VALID_ROTATIONS = ['critical-care', 'paam', 'cah', 'pwh'] as const;

/**
 * Rebuild activeModules around the rotation the learner is now in, keeping the
 * enrolments that are not part of any rotation.
 *
 * THE KEPT SET IS PERSONAL **AND** SUPPLEMENTARY. It used to be personal only,
 * and that silently un-enrolled learners from the anatomy deck. anatomy is the one supplementary deck that is not also a personal
 * deck, so it was the only casualty — surgical-sciences and neurosurg sat beside
 * it in the same arrays and survived purely because they are personal decks too.
 * The damage looked impossible to attribute for that reason: no write path drops
 * exactly one of three ModuleNode-less slugs, and neither suspected endpoint can
 * produce that result.
 *
 * WHICH CALLER FIRED IS NOT ESTABLISHED, only that this function did — the array
 * order is the fingerprint. Both callers reach it. The GET auto-heal runs on a
 * plain read but only when the block index has moved, and the observed
 * invalidations fell mid-block, so a roll is not a plausible trigger for them.
 * The POST path rebuilds unconditionally whenever a rotation or track is set,
 * which fits it being tripped on an ordinary day. Do not reason from "it
 * happens at block boundaries"; it happens whenever either caller runs.
 *
 * The general shape: this function decides what SURVIVES a rotation change, so
 * every category of non-rotation enrolment has to be named here. A category
 * nobody remembers is silently deleted from every user who has it. Adding a new
 * kind of deck means adding it to this predicate, and the two tests in
 * route.test.ts pin both categories so the next one fails loudly instead.
 */
function preservedModules(currentModules: readonly string[]): string[] {
  return currentModules.filter(
    (moduleId) =>
      PERSONAL_ROTATION_IDS.includes(moduleId as (typeof PERSONAL_ROTATION_IDS)[number]) ||
      isSupplementaryRotation(moduleId),
  );
}

function activeModulesForRotation(
  currentModules: readonly string[],
  rotationModules: readonly string[],
): string[] {
  return [...new Set(['usyd-md3', ...preservedModules(currentModules), ...rotationModules])];
}

/**
 * The enrolment for a year that saves on its first tap (MD1, MD2): that year's
 * modules plus the same non-rotation enrolments a rotation change keeps. The
 * Year 3 marker is not added, and rotation modules from an earlier choice go.
 */
function activeModulesForYear(currentModules: readonly string[], year: StudyYear): string[] {
  if (year === 'md4') return year4ActiveModules(currentModules);
  return [...new Set([...preservedModules(currentModules), ...modulesForYear(year)])];
}

const rotationPostSchema = z.object({
  rotation: z.enum(VALID_ROTATIONS).nullable().optional(),
  track: z.number().int().min(1).max(4).nullable().optional(),
  // The first-run year. MD1 and MD2 save everything themselves; MD3 and MD4
  // arrive with the rotation they then chose.
  year: z.enum(STUDY_YEARS).optional(),
});

export async function GET() {
  // Guests too — this is where the track a guest chose comes back after the
  // chooser reloads the page. Read-only, so the existing-guest variant never
  // mints a row for an anonymous caller.
  const auth = await requireAuthOrExistingGuest();
  if (auth.response) return auth.response;
  const userId = auth.userId;

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { track: true, activeModules: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // If user has a track, derive current rotation from it
    let currentRotation: string | null = null;
    if (user.track) {
      const blockIndex = getCurrentBlockIndex();
      currentRotation = getRotationForTrack(user.track as TrackNumber, blockIndex);
    }

    // Auto-heal stale modules: if modules don't include the current rotation's
    // modules, update them. Prevents "all cards reviewed" when blocks change.
    if (currentRotation) {
      const expected = ROTATION_TO_MODULES[currentRotation] || [];
      const current = (user.activeModules as string[]) || [];
      const hasExpected = expected.length === 0 ||
        expected.some(m => current.includes(m));
      if (!hasExpected && expected.length > 0) {
        const nextModules = activeModulesForRotation(current, expected);
        await prisma.user.update({
          where: { id: userId },
          data: { activeModules: nextModules },
        });
        logger.info('Auto-healed stale modules', { userId, from: current, to: nextModules });
      }
    }

    return NextResponse.json({
      track: user.track,
      currentRotation,
    });
  } catch (error) {
    logger.error('Error fetching rotation', { userId, error: String(error) });
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  // Guests too. They are the ones deciding whether to register, and until they
  // do they were served a hardcoded default rotation, so a guest could study
  // the wrong rotation for a whole session before anything asked what they
  // study. requireAuthOrGuest rather than the
  // existing-guest variant because the chooser must work on a first visit,
  // before any read endpoint has minted a cookie; row creation stays behind
  // that helper's per-IP rate limit, and a deliberate tap is exactly the
  // moment a visitor is worth a row.
  const auth = await requireAuthOrGuest(request);
  if (auth.response) return auth.response;
  const userId = auth.userId;

  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON body' },
        { status: 400 }
      );
    }

    const parseResult = rotationPostSchema.safeParse(rawBody);
    if (!parseResult.success) {
      const hasRotationIssue = parseResult.error.issues.some(
        (issue) => issue.path[0] === 'rotation'
      );
      if (hasRotationIssue) {
        return NextResponse.json(
          { error: 'Invalid rotation' },
          { status: 400 }
        );
      }

      if (parseResult.error.issues.some((issue) => issue.path[0] === 'year')) {
        return NextResponse.json(
          { error: 'Invalid year' },
          { status: 400 }
        );
      }

      const hasTrackIssue = parseResult.error.issues.some(
        (issue) => issue.path[0] === 'track'
      );
      if (hasTrackIssue) {
        return NextResponse.json(
          { error: 'Invalid track (must be 1-4)' },
          { status: 400 }
        );
      }

      return NextResponse.json(
        { error: 'Invalid request', details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    const { rotation, track: requestedTrack, year } = parseResult.data;

    // MD1 / MD2: one tap saves the whole year. Guests too — the institution is
    // what makes the review feed read the year's rotations, and the guest's
    // answer is carried onto the account by claimGuestProgressRecords.
    if (year && !yearNeedsRotation(year)) {
      const current = await prisma.user.findUnique({
        where: { id: userId },
        select: { institution: true, activeModules: true, email: true },
      });
      const institution = institutionForYear(year);
      // Replace only a missing institution or one inside the USyd family; never
      // an explicit usmle / other choice.
      const mayRecordInstitution = !current?.institution || USYD_YEAR_INSTITUTIONS.has(current.institution);
      await prisma.user.update({
        where: { id: userId },
        data: {
          track: null,
          activeModules: activeModulesForYear((current?.activeModules as string[]) ?? [], year),
          ...(institution && mayRecordInstitution ? { institution } : {}),
        },
      });
      await stampOnboardingYear(prisma, userId, year);
      // A signed-in learner with an email is granted the first-year deck, so
      // the picker goes straight to review. A guest has no email: report the
      // missing deck so the picker can offer sign-in. Restricted figures stay
      // on the copyright image tier in the figure-delivery path.
      const missing = modulesForYear(year).find((slug) =>
        !viewerCanAccessPersonalRotation(slug, { emails: [current?.email], imageTier: null }));
      return NextResponse.json({
        year,
        track: null,
        currentRotation: null,
        ...(missing ? { missingDeck: { slug: missing, canRequest: !auth.isGuest } } : {}),
      });
    }

    // A bare rotation choice (the onboarding chooser sends only {rotation})
    // still deserves a track: infer the track whose CURRENT block is that
    // rotation, so modules auto-heal at the next block change instead of the
    // user silently falling back to the default rotation again.
    let track = requestedTrack;
    if ((track === undefined || track === null) && rotation) {
      const blockIndex = getCurrentBlockIndex();
      const inferred = (Object.keys(TRACKS) as unknown as TrackNumber[]).find(
        (t) => TRACKS[t][blockIndex] === rotation,
      );
      if (inferred !== undefined) track = Number(inferred) as TrackNumber;
    }

    // Update user's track
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { track: track === undefined ? undefined : track },
      select: { track: true, activeModules: true },
    });

    // A registered learner choosing a Year 3 stream is a USyd student: record
    // it where nothing is recorded, never over an existing institution, never
    // for a guest. over half of active learners had a stream and no institution on
    // 2026-10-22, and every USyd gate failed closed on them.
    if (!auth.isGuest && track !== undefined && track !== null) {
      await prisma.user.updateMany({
        where: { id: userId, institution: null },
        data: { institution: 'usyd' },
      });
    }

    // Auto-create UserRotation records from block calendar when track is set
    if (track !== undefined && track !== null) {
      const trackRotations = TRACKS[track as TrackNumber];
      await Promise.all(
        BLOCKS.map(async (block, blockIndex) => {
          const rotationId = trackRotations[blockIndex];
          // Rows written under a previous stream hold that stream's calendar
          // for this rotation, which the upsert below preserves as if the
          // learner had chosen it. A date on another block's exam day is a
          // calendar default, never a choice: re-date it. Typed dates stay.
          await prisma.userRotation.updateMany({
            where: {
              userId,
              rotation: rotationId,
              examDate: { in: BLOCKS.map((b) => b.exam).filter((d) => d.getTime() !== block.exam.getTime()) },
            },
            data: { examDate: block.exam },
          });
          return prisma.userRotation.upsert({
            where: { userId_rotation: { userId, rotation: rotationId } },
            create: {
              userId,
              rotation: rotationId,
              startDate: block.start,
              examDate: block.exam,
            },
            // Don't overwrite user-customised exam dates
            update: {},
          });
        })
      );
    }

    // Derive current rotation from the newly-set track
    const blockIndex = getCurrentBlockIndex();
    const currentRotation = track
      ? getRotationForTrack(track as TrackNumber, blockIndex)
      : rotation ?? null;

    // Auto-sync active modules to match the current rotation so the session
    // filter doesn't blank out cards. Without this, modules stay stale from
    // the previous rotation and block all content.
    if (currentRotation) {
      const rotationModules = ROTATION_TO_MODULES[currentRotation] || [];
      if (rotationModules.length > 0) {
        await prisma.user.update({
          where: { id: userId },
          data: {
            activeModules: activeModulesForRotation(
              (updatedUser.activeModules as string[]) || [],
              rotationModules,
            ),
          },
        });
      }
    }

    if (year) await stampOnboardingYear(prisma, userId, year);

    return NextResponse.json({
      track: updatedUser.track,
      currentRotation,
    });
  } catch (error) {
    logger.error('Error updating rotation', { userId, error: String(error) });
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
