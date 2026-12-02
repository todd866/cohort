'use client';

import { useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { CLIENT_FETCH_DEADLINE_MS, fetchWithDeadline } from '@/lib/fetch-with-deadline';
import {
  MD4_FIRST_BLOCKS,
  MD4_FIRST_BLOCK_LABELS,
  type Year4FirstBlock,
} from '@/lib/md4-program';

interface IntakeSpecialty {
  slug: string;
  label: string;
  reason: string;
}

interface IntakeResponse {
  reply: string;
  readyToApply: boolean;
  proposal: {
    firstBlock: Year4FirstBlock | null;
    specialties: IntakeSpecialty[];
    requestedSpecialties: string[];
  };
  source: 'ai' | 'rules';
}

interface Year4CheckInProps {
  onDone: () => void;
  onDismiss: () => void;
}

/**
 * Compact post-rollover Year 4 check-in band.
 * Captures the learner's first MD4 block (GP, Medicine, or Surgery) plus any
 * specific specialty focus via optional AI intake before saving their Year 4
 * feed mix and review menu.
 */
export function Year4CheckIn({ onDone, onDismiss }: Year4CheckInProps) {
  const [expanded, setExpanded] = useState(false);
  const [firstBlock, setFirstBlock] = useState<Year4FirstBlock | null>(null);
  const [goalInput, setGoalInput] = useState('');
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([]);
  const [specialties, setSpecialties] = useState<IntakeSpecialty[]>([]);
  const [selectedSlugs, setSelectedSlugs] = useState<Set<string>>(() => new Set());
  const [requestedSpecialties, setRequestedSpecialties] = useState<string[]>([]);
  const [aiReply, setAiReply] = useState<string | null>(null);
  const [busy, setBusy] = useState<'chat' | 'save' | 'dismiss' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectBlock = (block: Year4FirstBlock) => {
    setError(null);
    setFirstBlock(block);
    setExpanded(true);
  };

  const askAi = async () => {
    const trimmed = goalInput.trim();
    if (!trimmed || busy) return;
    const nextMessages = [
      ...messages.slice(-5),
      { role: 'user' as const, text: trimmed },
    ];
    setBusy('chat');
    setError(null);
    setExpanded(true);
    try {
      const res = await fetchWithDeadline('/api/user/year4-intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'chat',
          firstBlock,
          messages: nextMessages,
        }),
      }, CLIENT_FETCH_DEADLINE_MS);
      const body = await res.json().catch(() => null) as IntakeResponse | { error?: string } | null;
      if (!res.ok || !body || !('proposal' in body)) {
        throw new Error((body && 'error' in body && body.error) || `HTTP ${res.status}`);
      }
      setMessages([...nextMessages, { role: 'assistant', text: body.reply }]);
      setAiReply(body.reply);
      if (body.proposal.firstBlock) setFirstBlock(body.proposal.firstBlock);
      setSpecialties(body.proposal.specialties);
      setSelectedSlugs(new Set(body.proposal.specialties.map((s) => s.slug)));
      setRequestedSpecialties(body.proposal.requestedSpecialties);
      setGoalInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reach intake helper.');
    } finally {
      setBusy(null);
    }
  };

  const toggleSlug = (slug: string) => {
    setSelectedSlugs((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  };

  const saveSetup = async () => {
    if (!firstBlock || busy) return;
    setBusy('save');
    setError(null);
    try {
      const note = goalInput.trim();
      const res = await fetchWithDeadline('/api/user/year4-intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'apply',
          firstBlock,
          specialties: [...selectedSlugs],
          ...(requestedSpecialties.length > 0 ? { requestedSpecialties } : {}),
          ...(note ? { note } : {}),
        }),
      }, CLIENT_FETCH_DEADLINE_MS);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      onDone();
    } catch {
      setError('Could not save Year 4 setup — tap again.');
      setBusy(null);
    }
  };

  const dismiss = async () => {
    if (busy) return;
    setBusy('dismiss');
    try {
      await fetchWithDeadline('/api/user/year4-intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'dismiss' }),
      }, CLIENT_FETCH_DEADLINE_MS);
    } catch {
      // Dismiss locally even if the background write fails.
    }
    onDismiss();
  };

  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      void askAi();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      void dismiss();
    }
  };

  return (
    <section
      aria-label="Year 4 starting block"
      className="mx-auto w-full max-w-5xl border-b border-[var(--md-outline-variant)] px-4 py-2"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-sm font-medium text-[var(--md-on-surface)]">
          Year 4 first block
        </span>
        <div role="group" aria-label="First rotation block" className="grid grid-cols-3 gap-1.5">
          {MD4_FIRST_BLOCKS.map((block) => {
            const active = firstBlock === block;
            return (
              <button
                key={block}
                type="button"
                aria-pressed={active}
                disabled={busy !== null}
                onClick={() => selectBlock(block)}
                className={`min-h-10 rounded-lg border px-3 text-sm font-medium transition-colors disabled:opacity-60 ${
                  active
                    ? 'border-[var(--md-primary)] bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                    : 'border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)]'
                }`}
              >
                {MD4_FIRST_BLOCK_LABELS[block]}
              </button>
            );
          })}
        </div>
        <div className="ml-auto flex items-center gap-2">
          {!expanded && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => setExpanded(true)}
              className="min-h-10 px-2 text-sm font-medium text-[var(--md-primary)] hover:underline disabled:opacity-60"
            >
              Add specialties
            </button>
          )}
          <Link
            href="/onboarding?step=placement"
            className="inline-flex min-h-10 items-center px-2 text-sm text-[var(--md-on-surface-variant)] hover:text-[var(--md-primary)] hover:underline"
          >
            Guided setup
          </Link>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void dismiss()}
            className="min-h-10 px-2 text-sm text-[var(--md-on-surface-variant)] hover:underline disabled:opacity-60"
          >
            Skip
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-2 flex flex-col gap-2 border-t border-[var(--md-outline-soft)] pt-2">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              onKeyDown={onInputKeyDown}
              maxLength={400}
              disabled={busy !== null}
              aria-label="Specialties or rotations you want included"
              placeholder="Other specialties or rotations? e.g. O&G, trauma, neurology, ophthalmology"
              className="min-h-10 min-w-0 flex-1 rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3 text-sm text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-variant)]"
            />
            <button
              type="button"
              disabled={busy !== null || !goalInput.trim()}
              onClick={() => void askAi()}
              className="min-h-10 rounded-lg border border-[var(--md-outline-variant)] px-3 text-sm font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] disabled:opacity-50"
            >
              {busy === 'chat' ? 'Matching…' : 'Match AI'}
            </button>
            <button
              type="button"
              disabled={!firstBlock || busy !== null}
              onClick={() => void saveSetup()}
              className="min-h-10 rounded-lg bg-[var(--md-primary)] px-4 text-sm font-medium text-[var(--md-on-primary)] disabled:opacity-50"
            >
              {busy === 'save' ? 'Saving…' : 'Save'}
            </button>
          </div>

          {aiReply && (
            <p className="text-xs text-[var(--md-on-surface-variant)]" role="status">
              {aiReply}
            </p>
          )}

          {specialties.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Matched Year 4 specialties">
              {specialties.map((spec) => {
                const selected = selectedSlugs.has(spec.slug);
                return (
                  <button
                    key={spec.slug}
                    type="button"
                    aria-pressed={selected}
                    title={spec.reason}
                    disabled={busy !== null}
                    onClick={() => toggleSlug(spec.slug)}
                    className={`min-h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                        : 'border-[var(--md-outline-variant)] text-[var(--md-on-surface-variant)]'
                    }`}
                  >
                    {spec.label}
                  </button>
                );
              })}
            </div>
          )}

          {requestedSpecialties.length > 0 && (
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              Content request queued: {requestedSpecialties.join(', ')}
            </p>
          )}
        </div>
      )}

      {error && (
        <p className="mt-1.5 text-xs text-[var(--md-error)]" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
