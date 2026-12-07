import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { parseYear4Setup } from '@/lib/md4-program';
import { prisma } from '@/lib/prisma';
import { loadAiSetupState } from './ai-setup-loader.server';
import { examDateRows } from './exam-date-rows';
import ProfileSettingsClient, { type SettingsRotation } from './ProfileSettingsClient';

export const metadata: Metadata = {
  title: 'Settings - md3',
  description: 'Manage study dates, appearance and account preferences.',
};

export default async function ProfileSettingsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/auth/signin');

  const [headerList, user] = await Promise.all([
    headers(),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        email: true,
        jurisdiction: true,
        institution: true,
        track: true,
        feedProfile: true,
        rotations: {
          select: {
            rotation: true,
            examDate: true,
          },
        },
      },
    }),
  ]);
  if (!user) redirect('/auth/signin');

  const aiSetup = await loadAiSetupState(session.user.id, {
    url: 'http://127.0.0.1/profile/settings',
    headers: headerList,
  });

  const examDates = new Map(user.rotations.map((rotation) => [
    rotation.rotation,
    rotation.examDate,
  ]));
  const year4FirstBlock = parseYear4Setup(user.feedProfile)?.firstBlock ?? null;
  const rotations: SettingsRotation[] = examDateRows(user.institution, examDates, user.track, year4FirstBlock);

  return (
    <div className="bg-[var(--md-surface)] py-3 sm:py-6">
      <main className="mx-auto max-w-2xl px-3 sm:px-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold text-[var(--md-on-surface)] sm:text-2xl">
            Settings
          </h1>
          <Link
            href="/profile"
            className="whitespace-nowrap text-sm text-[var(--md-on-surface-variant)] hover:underline"
          >
            ← Profile
          </Link>
        </div>

        <ProfileSettingsClient
          primaryEmail={user.email}
          initialJurisdiction={user.jurisdiction}
          rotations={rotations}
          aiSetup={aiSetup}
        />
      </main>
    </div>
  );
}
