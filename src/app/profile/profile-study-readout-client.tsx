'use client';

/**
 * Profile top readout wrapper: renders immediately with server-loaded topic
 * heat + pass-set counts and any warm memoized StudyPlan. Only when the server
 * memo is cold does it lazily fetch the shared /api/study/daily-target endpoint
 * so the study plan always comes from the single shared computeStudyPlan path.
 */

import { useEffect, useState } from 'react';
import { StudyReadouts } from '@/components/study/StudyReadouts';
import type { StudyPlan } from '@/lib/study/study-plan';
import type { TopicReadinessSummary } from '@/lib/knowledge/topic-heat';
import type { TopicSignal } from '@/lib/study/study-readout';
import {
  CLIENT_FETCH_DEADLINE_MS,
  fetchWithDeadline,
} from '@/lib/fetch-with-deadline';

interface DailyTargetPlanPayload {
  plan?: StudyPlan | null;
  todayReviewed?: number;
  daysToExam?: number | null;
  examDate?: string | null;
}

export interface ProfileStudyReadoutClientProps {
  rotation: string | null;
  rotationLabel: string;
  daysToExam: number | null;
  examDate?: string | null;
  passSet?: { size: number; secured: number; coverage?: number } | null;
  readiness?: TopicReadinessSummary | null;
  squares?: readonly TopicSignal[] | null;
  initialPlan: StudyPlan | null;
  initialTodayReviewed: number;
  isGuest?: boolean;
}

export function ProfileStudyReadoutClient({
  rotation,
  rotationLabel,
  daysToExam: initialDaysToExam,
  examDate: initialExamDate = null,
  passSet = null,
  readiness = null,
  squares = null,
  initialPlan,
  initialTodayReviewed,
  isGuest = false,
}: ProfileStudyReadoutClientProps) {
  const shouldFetchPlan = !isGuest && Boolean(rotation) && initialPlan == null;
  const [fetched, setFetched] = useState<DailyTargetPlanPayload | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(shouldFetchPlan);

  useEffect(() => {
    if (!shouldFetchPlan || !rotation) return;
    let cancelled = false;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const url = `/api/study/daily-target?rotation=${encodeURIComponent(rotation)}&tz=${encodeURIComponent(tz)}`;
    fetchWithDeadline(url, {}, CLIENT_FETCH_DEADLINE_MS)
      .then((res) => (res.ok ? (res.json() as Promise<DailyTargetPlanPayload>) : null))
      .then((payload) => {
        if (cancelled) return;
        if (payload) setFetched(payload);
        setLoadingPlan(false);
      })
      .catch(() => {
        if (!cancelled) setLoadingPlan(false);
      });
    return () => {
      cancelled = true;
    };
  }, [shouldFetchPlan, rotation]);

  const plan = initialPlan ?? fetched?.plan ?? null;
  const todayReviewed = fetched?.todayReviewed ?? initialTodayReviewed;
  const daysToExam = fetched?.daysToExam ?? initialDaysToExam;
  const examDate = fetched?.examDate ?? initialExamDate;

  return (
    <div className="mb-4">
      <StudyReadouts
        rotation={rotation}
        rotationLabel={rotationLabel}
        isGuest={isGuest}
        daysToExam={daysToExam}
        examDate={examDate}
        todayReviewed={todayReviewed}
        plan={plan}
        planLoading={loadingPlan}
        passSet={passSet}
        readiness={readiness}
        squares={squares}
      />
    </div>
  );
}
