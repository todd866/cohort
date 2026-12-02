'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSWRConfig } from 'swr';
import { CLIENT_FETCH_DEADLINE_MS, fetchWithDeadline } from '@/lib/fetch-with-deadline';
import {
  CAREER_HAT_NOTE_MAX_LEN,
  resolveDirectionOverride,
  YEAR4_CAREER_DIRECTIONS,
  YEAR4_MAX_TAPS,
  type CareerDirectionId,
  type CareerEvidence,
  type EstimateField,
  type EstimateFieldKey,
  type OfferReason,
  type SelectedCaseSet,
} from '@/lib/stats/year4-career-hat';

export interface CareerHatPayload {
  authenticated: boolean;
  isGuest?: boolean;
  isYear4: boolean;
  tapsUsed: number;
  maxTaps: number;
  nextCaseSet: SelectedCaseSet | null;
  evidence: CareerEvidence;
  estimate: {
    fields: EstimateField[];
    uncertainty: number;
  };
  offerReason: OfferReason | null;
  menu: string[];
  addedSlugs?: string[];
}

export type CareerHatTab = 'cases' | 'evidence' | 'estimate';

export interface Year4CareerHatProps {
  initialData: CareerHatPayload;
  initialTab?: CareerHatTab;
  variant?: 'profile' | 'onboarding' | 'standalone';
  onSkip?: () => void;
  onComplete?: (data: CareerHatPayload) => void;
}

const TABS: readonly { id: CareerHatTab; label: string }[] = [
  { id: 'cases', label: 'Cases' },
  { id: 'evidence', label: 'Evidence' },
  { id: 'estimate', label: 'What md3 thinks' },
];

const SOURCE_LABEL: Record<EstimateField['source'], string> = {
  learner: 'yours',
  profile: 'profile',
  'check-in': 'check-in',
  modules: 'modules',
  'study-record': 'study',
  'career-hat': 'hat',
  unknown: 'open',
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

/**
 * Year 4 Career Sorting Hat — compact instrument UI, fits one screen at 390×844 and 1440×900.
 * Reuses `/api/user/career-hat` and `/api/user/check-in`. Composable for onboarding or Profile.
 */
export function Year4CareerHat({
  initialData,
  initialTab,
  variant = 'standalone',
  onSkip,
  onComplete,
}: Year4CareerHatProps) {
  const { mutate } = useSWRConfig();
  const [data, setData] = useState<CareerHatPayload>(initialData);
  const [tab, setTab] = useState<CareerHatTab>(
    initialTab ?? (initialData.nextCaseSet ? 'cases' : 'evidence'),
  );
  const [otherOpen, setOtherOpen] = useState(false);
  const [otherText, setOtherText] = useState('');
  const [editingField, setEditingField] = useState<EstimateFieldKey | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [showKeys, setShowKeys] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [claimId, setClaimId] = useState<string | null>(null);

  const pending = useRef<AbortController | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const otherInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => () => { pending.current?.abort(); }, []);
  useEffect(() => {
    if (otherOpen) otherInputRef.current?.focus();
  }, [otherOpen]);

  const postAction = useCallback(async (body: Record<string, unknown>) => {
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const response = await fetchWithDeadline('/api/user/career-hat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      }, CLIENT_FETCH_DEADLINE_MS);
      if (!response.ok) {
        const errBody = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(errBody.error || 'Could not save that change.');
      }
      const next = await response.json() as CareerHatPayload;
      if (controller.signal.aborted) return null;
      setData(next);
      return next;
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : 'Could not save that change.');
      }
      return null;
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }, []);

  const canSave = data.authenticated || Boolean(data.isGuest);

  const ensureSharedCheckInClaim = useCallback(async () => {
    if (claimId || !canSave) return claimId;
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const res = await fetchWithDeadline('/api/user/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'claim', surface: 'year4-career-hat', timeZone }),
      }, CLIENT_FETCH_DEADLINE_MS);
      if (!res.ok) return null;
      const body = await res.json() as { question?: { claimId: string } | null };
      const id = body.question?.claimId ?? null;
      if (id) setClaimId(id);
      return id;
    } catch {
      return null;
    }
  }, [canSave, claimId]);

  const handlePick = useCallback(async (caseId: string, note?: string) => {
    if (busy || !data.nextCaseSet) return;
    await ensureSharedCheckInClaim();
    const next = await postAction({
      action: 'pick',
      setId: data.nextCaseSet.set.id,
      caseId,
      ...(note ? { note } : {}),
    });
    if (!next) return;
    setOtherOpen(false);
    setOtherText('');
    if (!next.nextCaseSet) {
      setTab('evidence');
      onComplete?.(next);
    }
  }, [busy, data.nextCaseSet, ensureSharedCheckInClaim, onComplete, postAction]);

  const handleSkip = useCallback(async () => {
    if (busy) return;
    if (canSave) {
      await postAction({ action: 'dismiss' });
    }
    setTab('evidence');
    onSkip?.();
  }, [busy, canSave, onSkip, postAction]);

  const handleAddTopics = useCallback(async (directionId: CareerDirectionId) => {
    if (busy) return;
    const next = await postAction({ action: 'add-topics', directionId });
    if (!next) return;
    const added = next.addedSlugs ?? [];
    if (added.length > 0) {
      try {
        await mutate(
          (key) => Array.isArray(key) && key[0] === '/api/user/minimal',
          undefined,
          { revalidate: true },
        );
      } catch {
        // Menu is already saved; never mask the status notice on a background cache refresh.
      }
    }
    setStatus(
      added.length > 0
        ? `Added ${added.length} optional topic${added.length === 1 ? '' : 's'} to today’s menu.`
        : 'No new optional topics were added.',
    );
  }, [busy, mutate, postAction]);

  const handleSaveEdit = useCallback(async (field: EstimateFieldKey) => {
    const trimmed = editDraft.trim();
    if (busy || !trimmed) return;
    const next = await postAction({ action: 'edit-estimate', field, value: trimmed });
    if (!next) return;
    if (field === 'direction' && claimId) {
      const canonical = resolveDirectionOverride(trimmed);
      if (canonical) {
        void fetchWithDeadline('/api/user/check-in', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'answer', claimId, choice: canonical }),
        }, CLIENT_FETCH_DEADLINE_MS).catch(() => undefined);
      }
    }
    setEditingField(null);
    setEditDraft('');
    setStatus('Saved. Your edit overrides inferred values.');
  }, [busy, claimId, editDraft, postAction]);

  const handleClearField = useCallback(async (field: EstimateFieldKey) => {
    if (busy) return;
    const next = await postAction({ action: 'clear-estimate', field });
    if (!next) return;
    if (editingField === field) {
      setEditingField(null);
      setEditDraft('');
    }
    setStatus('Cleared. md3 will not re-infer that field.');
  }, [busy, editingField, postAction]);

  const handleResetPicks = useCallback(async () => {
    if (busy) return;
    const next = await postAction({ action: 'reset-picks' });
    if (!next) return;
    setTab('cases');
    setStatus('Picks cleared for a fresh run.');
  }, [busy, postAction]);

  // Keyboard-first navigation (strictly guarded when hidden in a closed disclosure,
  // unfocused on Profile, or when focus is in an input/select).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const section = sectionRef.current;
      if (!section) return;
      if (section.closest('details:not([open])')) return;
      if (variant === 'profile') {
        const targetNode = event.target instanceof Node ? event.target : null;
        const activeNode = document.activeElement;
        const inside = (targetNode !== null && section.contains(targetNode))
          || (activeNode !== null && section.contains(activeNode));
        if (!inside) return;
      }
      if (event.key === 'Escape') {
        if (showKeys) { setShowKeys(false); return; }
        if (editingField) { setEditingField(null); setEditDraft(''); return; }
        if (otherOpen) { setOtherOpen(false); setOtherText(''); return; }
        if (variant === 'onboarding' && onSkip) { void handleSkip(); }
        return;
      }
      if (isEditableTarget(event.target)) return;

      if (event.key === '?') {
        event.preventDefault();
        setShowKeys((v) => !v);
        return;
      }
      if (event.key === '[' || event.key === 'ArrowLeft') {
        event.preventDefault();
        setTab((cur) => TABS[(TABS.findIndex((t) => t.id === cur) + TABS.length - 1) % TABS.length].id);
        return;
      }
      if (event.key === ']' || event.key === 'ArrowRight') {
        event.preventDefault();
        setTab((cur) => TABS[(TABS.findIndex((t) => t.id === cur) + 1) % TABS.length].id);
        return;
      }
      if (tab === 'cases' && data.nextCaseSet && !busy) {
        const idx = Number(event.key) - 1;
        if (idx >= 0 && idx < data.nextCaseSet.cases.length) {
          event.preventDefault();
          void handlePick(data.nextCaseSet.cases[idx].id);
          return;
        }
        if (event.key === '5') {
          event.preventDefault();
          setOtherOpen(true);
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, data.nextCaseSet, editingField, handlePick, handleSkip, onSkip, otherOpen, showKeys, tab, variant]);

  const tapsLabel = `${data.tapsUsed}/${data.maxTaps || YEAR4_MAX_TAPS}`;
  const containerClass = variant === 'profile'
    ? 'relative rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] p-3 text-sm text-[var(--md-on-surface)]'
    : 'relative mx-auto w-full max-w-2xl rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] p-3.5 text-sm text-[var(--md-on-surface)]';

  return (
    <section ref={sectionRef} aria-label="Year 4 Career Hat" className={containerClass}>
      {/* Row 1: Top instrument bar — tabs, tabular tap gauge, keycap help */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--md-outline-soft)] pb-2">
        <div role="tablist" aria-label="Career hat views" className="flex items-center gap-1">
          {TABS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`min-h-9 rounded-md px-2.5 py-1 text-xs font-medium ${
                  active
                    ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                    : 'text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)]'
                } focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--md-primary)]`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2">
          <span
            className="font-mono text-xs tabular-nums text-[var(--md-on-surface-variant)]"
            title="Taps used in this round"
          >
            {tapsLabel}
          </span>
          <button
            type="button"
            aria-label="Keyboard shortcuts"
            aria-expanded={showKeys}
            title="Shortcuts (?)"
            onClick={() => setShowKeys((v) => !v)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--md-outline-variant)] font-mono text-xs text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)] focus-visible:outline-2 focus-visible:outline-[var(--md-primary)]"
          >
            ?
          </button>
        </div>
      </div>

      {/* View 1: Cases — at most 5 taps, 4 code-sourced moments + Something else */}
      {tab === 'cases' && (
        <div role="tabpanel" aria-label="Cases" className="pt-2.5">
          {data.nextCaseSet ? (
            <>
              <p className="mb-2.5 text-sm font-medium text-[var(--md-on-surface)]">
                {data.nextCaseSet.set.prompt}
              </p>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {data.nextCaseSet.cases.map((scenario, idx) => (
                  <button
                    key={scenario.id}
                    type="button"
                    disabled={busy}
                    title={`Press ${idx + 1} · ${scenario.setting}`}
                    onClick={() => void handlePick(scenario.id)}
                    className="flex min-h-11 items-center gap-2.5 rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-2 text-left hover:bg-[var(--md-surface-container)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--md-primary)]"
                  >
                    <kbd className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] font-mono text-[11px] tabular-nums text-[var(--md-on-surface-variant)]">
                      {idx + 1}
                    </kbd>
                    <span className="min-w-0 flex-1 leading-snug font-medium text-[var(--md-on-surface)]">
                      {scenario.label}
                    </span>
                  </button>
                ))}
              </div>

              {/* Row 7: Something else + Skip */}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 pt-1">
                {!otherOpen ? (
                  <button
                    type="button"
                    disabled={busy}
                    title="Press 5 to enter another clinical moment"
                    onClick={() => setOtherOpen(true)}
                    className="inline-flex min-h-9 items-center gap-2 rounded-md border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-2.5 py-1 text-xs font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container)] disabled:opacity-50"
                  >
                    <kbd className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">5</kbd>
                    <span>Something else</span>
                  </button>
                ) : (
                  <form
                    className="flex min-w-0 flex-1 items-center gap-1.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (otherText.trim()) void handlePick('something-else', otherText.trim());
                    }}
                  >
                    <input
                      ref={otherInputRef}
                      type="text"
                      maxLength={CAREER_HAT_NOTE_MAX_LEN}
                      value={otherText}
                      onChange={(e) => setOtherText(e.target.value)}
                      placeholder="e.g. sports medicine clinic, ophthalmology"
                      aria-label="Describe another clinical moment"
                      className="min-h-9 min-w-0 flex-1 rounded-md border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-2.5 text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={busy || !otherText.trim()}
                      className="min-h-9 rounded-md bg-[var(--md-primary)] px-3 text-xs font-medium text-[var(--md-on-primary)] disabled:opacity-50"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => { setOtherOpen(false); setOtherText(''); }}
                      className="min-h-9 px-2 text-xs text-[var(--md-on-surface-variant)]"
                    >
                      Cancel
                    </button>
                  </form>
                )}

                <div className="flex items-center gap-3">
                  {data.tapsUsed > 0 && (
                    <button
                      type="button"
                      onClick={() => setTab('evidence')}
                      className="min-h-9 text-xs font-medium text-[var(--md-primary)] underline"
                    >
                      Evidence →
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSkip()}
                    className="min-h-9 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                  >
                    Skip
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 py-2">
              <p className="text-sm text-[var(--md-on-surface)]">
                Enough signal for now — review the evidence or adjust what md3 thinks.
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setTab('evidence')}
                  className="min-h-9 text-xs font-medium text-[var(--md-primary)] underline"
                >
                  Open evidence
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleResetPicks()}
                  className="min-h-9 text-xs text-[var(--md-on-surface-variant)] underline"
                >
                  New round
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* View 2: Evidence — exploratory observation, 3 aligned college rows, picks & study record */}
      {tab === 'evidence' && (
        <div role="tabpanel" aria-label="Evidence" className="pt-2.5">
          <p className="mb-2 text-xs text-[var(--md-on-surface-variant)]">
            {data.evidence.observation}
          </p>

          {/* 3 aligned instrument rows: [symbol] [gauge] [direction] [pathway · college ↗] [+ Menu] */}
          {data.evidence.candidates.length > 0 && (
          <div className="divide-y divide-[var(--md-outline-soft)] border-y border-[var(--md-outline-soft)]">
            {data.evidence.candidates.map((cand) => {
              const hasOptionalTopics = cand.optionalTopics.length > 0;
              const allInMenu = hasOptionalTopics && cand.optionalTopics.every((t) => t.alreadyInMenu);
              const missingTopics = cand.optionalTopics.filter((t) => !t.alreadyInMenu);
              return (
                <div
                  key={cand.id}
                  title={`${cand.label}: ${cand.typicalWork}`}
                  className="grid grid-cols-[1.1rem_2.25rem_minmax(0,1fr)_2.25rem_auto] items-center gap-2 py-2 sm:grid-cols-[1.25rem_4.5rem_minmax(0,1fr)_2.75rem_auto]"
                >
                  <span aria-hidden="true" className="text-center text-xs text-[var(--md-primary)]">
                    {cand.symbol}
                  </span>
                  <div className="flex items-center" aria-label={`${cand.affinity}% match weight`}>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--md-surface-container-high)]">
                      <div
                        className="h-full bg-[var(--md-primary)]"
                        style={{ width: `${Math.max(6, Math.min(100, cand.affinity))}%` }}
                      />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-medium text-[var(--md-on-surface)]">
                      {cand.shortLabel}
                    </div>
                    <div className="flex items-baseline gap-1.5 truncate text-[11px] text-[var(--md-on-surface-variant)]">
                      <a
                        href={cand.collegeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 text-[var(--md-primary)] underline"
                        title={`${cand.college} (${cand.pathway})`}
                      >
                        {cand.college} ↗
                      </a>
                      <span className="truncate">
                        {cand.pathway}
                        <span className="hidden sm:inline"> · {cand.typicalWork}</span>
                      </span>
                    </div>
                  </div>
                  <span className="text-right font-mono text-xs tabular-nums text-[var(--md-on-surface-variant)]">
                    {cand.affinity}%
                  </span>
                  {hasOptionalTopics ? (
                    <button
                      type="button"
                      disabled={busy || allInMenu || !canSave}
                      title={
                        allInMenu
                          ? 'Optional topics already in today’s menu'
                          : `Add ${missingTopics.map((t) => t.label).join(', ')} to today’s menu`
                      }
                      onClick={() => void handleAddTopics(cand.id)}
                      className={`min-h-8 shrink-0 rounded-md border px-2 text-xs font-medium ${
                        allInMenu
                          ? 'border-[var(--md-outline-soft)] text-[var(--md-on-surface-variant)]'
                          : 'border-[var(--md-primary)] bg-[var(--md-surface)] text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]'
                      } disabled:opacity-60`}
                    >
                      {allInMenu ? 'In menu' : '+ Menu'}
                    </button>
                  ) : (
                    <span
                      className="inline-flex min-h-8 shrink-0 items-center justify-end px-2 font-mono text-xs text-[var(--md-on-surface-variant)]"
                      title="No additional optional decks available for this pathway"
                    >
                      —
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          )}

          {/* Compact evidence strips: Picked moments + Background study record */}
          <div className="mt-2 space-y-1 text-xs text-[var(--md-on-surface-variant)]">
            <div className="flex items-baseline gap-2">
              <span className="w-12 shrink-0 font-medium text-[var(--md-on-surface)]">Picked</span>
              <span className="min-w-0 truncate">
                {data.evidence.pickedMoments.length > 0
                  ? data.evidence.pickedMoments.map((p) => (p.note ? `${p.setting}: ${p.note}` : p.setting)).join(' · ')
                  : 'No moments picked yet'}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="w-12 shrink-0 font-medium text-[var(--md-on-surface)]">Study</span>
              <span className="min-w-0 truncate tabular-nums">
                {data.evidence.studyRecord.topTopics.length > 0
                  ? data.evidence.studyRecord.topTopics
                    .slice(0, 4)
                    .map((t) => `${t.label} ${t.minutes}m`)
                    .join(' · ')
                  : 'Background study summary updates automatically'}
              </span>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[var(--md-on-surface-variant)]">
            <span>{data.evidence.examNotice}</span>
            {data.tapsUsed > 0 && canSave && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleResetPicks()}
                className="text-xs text-[var(--md-primary)] underline"
              >
                Reset picks
              </button>
            )}
          </div>
        </div>
      )}

      {/* View 3: "What md3 thinks about you" — 5 aligned editable/deletable instrument rows */}
      {tab === 'estimate' && (
        <div role="tabpanel" aria-label="What md3 thinks about you" className="pt-2">
          <div className="divide-y divide-[var(--md-outline-soft)]">
            {data.estimate.fields.map((field) => {
              const certainty = Math.round((1 - field.uncertainty) * 100);
              const isEditing = editingField === field.key;
              return (
                <div
                  key={field.key}
                  className="grid grid-cols-[4.75rem_2rem_minmax(0,1fr)_auto] items-center gap-2 py-1.5 sm:grid-cols-[5.5rem_3rem_minmax(0,1fr)_auto]"
                >
                  <span className="truncate text-xs font-medium text-[var(--md-on-surface)]">
                    {field.label}
                  </span>
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--md-surface-container-high)]"
                    title={`Certainty ${certainty}% (${SOURCE_LABEL[field.source]})`}
                  >
                    <div
                      className={field.locked ? 'h-full bg-[var(--md-success)]' : 'h-full bg-[var(--md-primary)]'}
                      style={{ width: `${Math.max(4, certainty)}%` }}
                    />
                  </div>
                  {isEditing ? (
                    <form
                      className="col-span-2 flex items-center gap-1.5"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleSaveEdit(field.key);
                      }}
                    >
                      {field.key === 'direction' ? (
                        <select
                          aria-label={`Edit ${field.label}`}
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          className="min-h-8 min-w-0 flex-1 rounded border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-2 text-xs text-[var(--md-on-surface)]"
                        >
                          <option value="">Choose direction…</option>
                          {YEAR4_CAREER_DIRECTIONS.map((d) => (
                            <option key={d.id} value={d.id}>{d.label}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          maxLength={CAREER_HAT_NOTE_MAX_LEN}
                          aria-label={`Edit ${field.label}`}
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          className="min-h-8 min-w-0 flex-1 rounded border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-2 text-xs text-[var(--md-on-surface)]"
                        />
                      )}
                      <button
                        type="submit"
                        disabled={busy || !editDraft.trim()}
                        className="min-h-8 rounded bg-[var(--md-primary)] px-2 text-xs font-medium text-[var(--md-on-primary)] disabled:opacity-50"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => { setEditingField(null); setEditDraft(''); }}
                        className="min-h-8 px-1.5 text-xs text-[var(--md-on-surface-variant)]"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <>
                      <div
                        className="flex min-w-0 items-baseline justify-between gap-2"
                        title={`${field.displayValue} · source: ${SOURCE_LABEL[field.source]}`}
                      >
                        <span className="truncate text-xs text-[var(--md-on-surface)]">
                          {field.displayValue}
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                          {SOURCE_LABEL[field.source]}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busy || !canSave}
                          aria-label={`Edit ${field.label}`}
                          onClick={() => {
                            setEditingField(field.key);
                            setEditDraft(
                              field.key === 'direction'
                                ? (resolveDirectionOverride(field.value) ?? '')
                                : (field.value ?? ''),
                            );
                          }}
                          className="min-h-8 rounded px-1.5 text-xs text-[var(--md-primary)] hover:bg-[var(--md-surface-container)] disabled:opacity-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={busy || !canSave || field.deleted}
                          aria-label={`Delete ${field.label}`}
                          title={`Clear ${field.label}`}
                          onClick={() => void handleClearField(field.key)}
                          className="inline-flex h-8 w-7 items-center justify-center rounded text-xs text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)] hover:text-[var(--md-error)] disabled:opacity-40"
                        >
                          ×
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-1.5 text-[11px] text-[var(--md-on-surface-variant)]">
            Private to your account. Your edits always outrank inferred values.
          </p>
        </div>
      )}

      {/* Spatially stable status / error line */}
      {status && <p role="status" className="mt-2 text-xs text-[var(--md-success)]">{status}</p>}
      {error && <p role="alert" className="mt-2 text-xs text-[var(--md-error)]">{error}</p>}

      {/* Compact single-screen Keycap HUD (? toggle) */}
      {showKeys && (
        <div
          role="dialog"
          aria-label="Keyboard shortcuts"
          className="absolute inset-x-3 top-12 z-10 rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-3 text-xs shadow-sm"
        >
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-medium text-[var(--md-on-surface)]">Shortcuts</span>
            <button
              type="button"
              onClick={() => setShowKeys(false)}
              className="px-1.5 text-[var(--md-on-surface-variant)]"
              aria-label="Close shortcuts"
            >
              Esc
            </button>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[var(--md-on-surface-variant)]">
            <div className="flex justify-between"><span>Pick case</span><kbd className="font-mono">1–4</kbd></div>
            <div className="flex justify-between"><span>Switch view</span><kbd className="font-mono">[ / ]</kbd></div>
            <div className="flex justify-between"><span>Something else</span><kbd className="font-mono">5</kbd></div>
            <div className="flex justify-between"><span>Dismiss</span><kbd className="font-mono">Esc</kbd></div>
          </div>
        </div>
      )}
    </section>
  );
}
