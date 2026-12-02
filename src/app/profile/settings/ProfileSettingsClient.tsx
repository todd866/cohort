'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { Accordion } from '@/components/ui/Accordion';
import { AiSetupCard } from '@/components/profile/AiSetupCard';
import type { AiSetupData } from '@/lib/ai-setup';
import { ExamDatesEditor } from '../profile-exam-dates';
import { PersonalDocumentsDestination } from './PersonalDocumentsDestination';
import { McpTokenRow } from './McpTokenRow';
import {
  AppearanceSection,
  EmailAliasesSection,
  InstitutionModulesSection,
} from '../profile-settings-sections';

export interface SettingsRotation {
  id: string;
  shortName: string;
  examDate: string;
}

export default function ProfileSettingsClient({
  primaryEmail,
  initialJurisdiction,
  rotations,
  aiSetup = null,
}: {
  primaryEmail: string | null;
  initialJurisdiction: string | null;
  rotations: SettingsRotation[];
  aiSetup?: AiSetupData | null;
}) {
  const [chatgptConnectedOverride, setChatgptConnectedOverride] = useState<boolean | null>(null);
  const handleMcpStatusChange = useCallback((connected: boolean) => {
    setChatgptConnectedOverride(connected);
  }, []);

  const liveAiSetup = useMemo(() => {
    if (!aiSetup) return null;
    if (chatgptConnectedOverride === null) return aiSetup;
    return {
      ...aiSetup,
      chatgpt: {
        ...aiSetup.chatgpt,
        connected: chatgptConnectedOverride,
      },
    };
  }, [aiSetup, chatgptConnectedOverride]);

  return (
    <>
      <AiSetupCard data={liveAiSetup} className="mb-3" />

      <Accordion title="Exam dates" subtitle="Personal deadlines">
        <ExamDatesEditor rotations={rotations} />
      </Accordion>

      <Accordion title="Appearance" subtitle="Theme">
        <AppearanceSection />
      </Accordion>

      <Accordion title="Institution & content" subtitle="Modules and guidelines">
        <InstitutionModulesSection initialJurisdiction={initialJurisdiction} />
      </Accordion>

      <Accordion title="Email addresses" subtitle="Sign-in aliases">
        <EmailAliasesSection primaryEmail={primaryEmail} />
      </Accordion>

      <McpTokenRow onStatusChange={handleMcpStatusChange} />

      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <PersonalDocumentsDestination />
        <SecondaryDestination
          href="/profile#request"
          title="Feedback"
          description="Send a problem or suggestion"
        />
      </div>
    </>
  );
}

function SecondaryDestination({
  href,
  title,
  description,
}: {
  href: string;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-12 flex-col justify-center rounded-xl border border-[var(--md-outline-variant)] px-3 py-2.5 text-[var(--md-on-surface)] transition-colors hover:bg-[var(--md-surface-container-high)]"
    >
      <span className="block truncate text-sm font-semibold">{title}</span>
      <span className="mt-0.5 block truncate text-xs text-[var(--md-on-surface-variant)]">
        {description}
      </span>
    </Link>
  );
}
