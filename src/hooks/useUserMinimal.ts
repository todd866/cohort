'use client';

import useSWR from 'swr';
import { useSession } from 'next-auth/react';
import {
  fetchWithDeadline,
  REVIEW_CONTEXT_FETCH_DEADLINE_MS,
} from '@/lib/fetch-with-deadline';

export interface MinimalUserData {
  institution: string | null;
  track: number | null;
  enabledModules: string[];
  activeModules: string[];
  /** Server-filtered rotations this account may choose for focused review. */
  studyableRotations?: string[];
  reviewTopicRotations?: Record<string, string>;
  /** True once the learner has described a course md3 does not cover. */
  curriculumRequested?: boolean;
  /** The first-run year answer (md1..md4), null until given. */
  onboardingYear?: string | null;
  /** True once Tap Onboarding has been saved or dismissed (including non-year courses). */
  tapOnboardingDone?: boolean;
  /** True once a Year 4 learner has answered or dismissed the first-block check-in. */
  year4SetupDone?: boolean;
}

const fetcher = async ([url]: readonly [string, string]): Promise<MinimalUserData> => {
  const res = await fetchWithDeadline(url, {}, REVIEW_CONTEXT_FETCH_DEADLINE_MS);
  if (!res.ok) throw new Error(`Failed to load user context (${res.status})`);
  return res.json();
};

/**
 * Shared hook for minimal user data with SWR caching.
 * Both useInstitution and useUserTrack use this to avoid duplicate fetches.
 */
export function useUserMinimal(enabled = true) {
  const { status, data: session } = useSession();

  // Fetch for guests too, not just authenticated users. A guest can choose a
  // rotation before signing up, and this is the read that tells the review page
  // the choice was saved — gating on 'authenticated' meant the answer never came
  // back and the chooser re-opened on every load (2026-08-23). The route returns
  // an empty context rather than a 401 when there is no identity at all, so an
  // anonymous first paint costs one small request and no error.
  const shouldFetch = enabled && status !== 'loading';
  const ownerKey = status === 'authenticated' ? session?.user?.id : 'guest';

  const { data, error, isLoading, mutate } = useSWR<MinimalUserData>(
    shouldFetch && ownerKey ? ['/api/user/minimal', ownerKey] as const : null,
    fetcher,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 60000, // 1 minute deduplication
      // The review can keep its server-confirmed preferences while a short
      // refresh times out. Retry in the background so later course changes
      // also receive those preferences without requiring a reload.
      shouldRetryOnError: true,
      errorRetryCount: 2,
      errorRetryInterval: 1000,
    }
  );

  return {
    data,
    error,
    isLoading: status === 'loading' || (shouldFetch && isLoading),
    isAuthenticated: status === 'authenticated',
    mutate,
  };
}
