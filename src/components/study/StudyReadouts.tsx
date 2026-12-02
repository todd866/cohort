'use client';

/**
 * Single compact three-readout instrument surface:
 *   1. How am I doing — pass-set secured/total, honest recall range, weakest areas
 *   2. How much more  — minutes/day from StudyPlan, on-pace / behind + reachable subset
 *   3. What work      — next 3–5 topics with one-line reason (read-only topic links)
 *
 * Strictly informational: zero buttons, zero Start/Study actions.
 * Fixed columns, tabular figures, details collapsed behind each readout.
 */

import Link from 'next/link';
import {
  buildStudyReadoutModel,
  plainTopicStatus,
  type ReadoutTone,
  type StudyReadoutInput,
} from '@/lib/study/study-readout';

const TONE_TEXT: Record<ReadoutTone, string> = {
  good: 'text-[var(--md-success)]',
  warn: 'text-[var(--md-warning)]',
  bad: 'text-[var(--md-error)]',
  neutral: 'text-[var(--md-on-surface-variant)]',
};

const TONE_FILL: Record<ReadoutTone, string> = {
  good: 'bg-[var(--md-success)]',
  warn: 'bg-[var(--md-warning)]',
  bad: 'bg-[var(--md-error)]',
  neutral: 'bg-[var(--md-outline)]',
};

/** Shared fixed-column grid for instrument rows: [symbol] [gauge] [value] [short datum] [disclosure]. */
const INSTRUMENT_GRID =
  'grid grid-cols-[0.875rem_3.25rem_4.5rem_minmax(0,1fr)_0.75rem] sm:grid-cols-[1rem_5.25rem_5.25rem_minmax(0,1fr)_0.875rem] items-center gap-x-2';

function formatDays(days: number): string {
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

function GaugeTrack({ ratio, tone }: { ratio: number | null; tone: ReadoutTone }) {
  const pct = ratio == null ? 0 : Math.round(Math.max(0, Math.min(1, ratio)) * 100);
  return (
    <span
      aria-hidden="true"
      className="relative block h-1.5 w-full overflow-hidden rounded-full bg-[var(--md-surface-container-highest)]"
    >
      {ratio != null && (
        <span
          className={`block h-full rounded-full ${TONE_FILL[tone]}`}
          style={{ width: `${pct}%` }}
        />
      )}
    </span>
  );
}

export interface StudyReadoutsProps extends StudyReadoutInput {
  /** Optional link to the full topic map on Profile (shown inside details when provided). */
  topicMapHref?: string;
  /** Compact variant omits outer card border when embedded inside an existing drawer panel. */
  embedded?: boolean;
}

export function StudyReadouts({
  topicMapHref,
  embedded = false,
  ...input
}: StudyReadoutsProps) {
  const model = buildStudyReadoutModel(input);
  const { doing, pace, work } = model;

  const wrapperClass = embedded
    ? 'space-y-2 text-[var(--md-on-surface)]'
    : 'rounded-xl border border-[var(--md-outline-soft)] bg-[var(--md-surface-container-low)] px-3 py-2.5 space-y-2 text-[var(--md-on-surface)]';

  return (
    <section
      aria-label="Study status"
      data-testid="study-readouts"
      className={wrapperClass}
    >
      {/* Rotation + exam countdown header (single line, no prose). */}
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate text-sm font-semibold text-[var(--md-on-surface)]">
          {model.scoped ? `${model.rotationLabel} · whole course` : model.rotationLabel}
        </span>
        {model.daysToExam != null && model.daysToExam > 0 && (
          <span className="shrink-0 whitespace-nowrap text-xs tabular-nums text-[var(--md-on-surface-variant)]">
            {formatDays(model.daysToExam)}
          </span>
        )}
      </div>

      {/* Readouts 1 & 2: aligned instrument rows, details behind native <details>. */}
      <div className="divide-y divide-[var(--md-outline-soft)] border-t border-[var(--md-outline-soft)]">
        {/* Readout 1: How am I doing */}
        <details className="group py-1.5" data-testid="readout-doing">
          <summary
            aria-label={doing.ariaLabel}
            className={`${INSTRUMENT_GRID} min-h-7 cursor-pointer list-none select-none [&::-webkit-details-marker]:hidden`}
          >
            <span aria-hidden="true" className={`text-xs leading-none ${TONE_TEXT[doing.tone]}`}>
              {doing.symbol}
            </span>
            <GaugeTrack ratio={doing.gaugeRatio} tone={doing.tone} />
            <span className="whitespace-nowrap text-right text-xs font-semibold tabular-nums text-[var(--md-on-surface)]">
              {doing.value}
            </span>
            <span
              className="min-w-0 truncate text-xs tabular-nums text-[var(--md-on-surface-variant)]"
              title={doing.datum}
            >
              {doing.datum}
            </span>
            <span
              aria-hidden="true"
              className="justify-self-end text-[11px] leading-none text-[var(--md-on-surface-variant)] transition-transform duration-150 group-open:rotate-90"
            >
              ▸
            </span>
          </summary>

          <div className="mt-1.5 space-y-1 pl-6 text-xs tabular-nums text-[var(--md-on-surface-variant)]">
            {doing.detailLines.map((line) => (
              <p key={line}>{line}</p>
            ))}
            {topicMapHref && !model.isGuest && (
              <p className="pt-0.5">
                <Link
                  href={topicMapHref}
                  className="font-semibold text-[var(--md-primary)] hover:underline"
                >
                  Topic map →
                </Link>
              </p>
            )}
          </div>
        </details>

        {/* Readout 2: How much more */}
        <details className="group py-1.5" data-testid="readout-pace">
          <summary
            aria-label={pace.ariaLabel}
            className={`${INSTRUMENT_GRID} min-h-7 cursor-pointer list-none select-none [&::-webkit-details-marker]:hidden`}
          >
            <span aria-hidden="true" className={`text-xs leading-none ${TONE_TEXT[pace.tone]}`}>
              {pace.symbol}
            </span>
            <GaugeTrack ratio={pace.gaugeRatio} tone={pace.tone} />
            <span
              className={`whitespace-nowrap text-right text-xs font-semibold tabular-nums ${
                pace.tone === 'warn' ? 'text-[var(--md-warning)]' : 'text-[var(--md-on-surface)]'
              }`}
            >
              {pace.value}
            </span>
            <span
              className={`min-w-0 truncate text-xs tabular-nums ${
                pace.tone === 'warn'
                  ? 'text-[var(--md-warning)]'
                  : 'text-[var(--md-on-surface-variant)]'
              }`}
              title={pace.unreachableNotice ?? pace.datum}
            >
              {pace.datum}
            </span>
            <span
              aria-hidden="true"
              className="justify-self-end text-[11px] leading-none text-[var(--md-on-surface-variant)] transition-transform duration-150 group-open:rotate-90"
            >
              ▸
            </span>
          </summary>

          <div className="mt-1.5 space-y-1 pl-6 text-xs tabular-nums text-[var(--md-on-surface-variant)]">
            {pace.detailLines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </details>
      </div>

      {/* Plain unreachable notice stays directly visible when behind, never hidden in a click. */}
      {pace.unreachableNotice && (
        <p
          data-testid="readout-unreachable"
          className="text-xs leading-snug tabular-nums text-[var(--md-warning)]"
        >
          {pace.unreachableNotice}
        </p>
      )}

      {/* Readout 3: What work (next 3–5 topics, read-only links, zero Start/Study buttons). */}
      <div
        aria-label="What work comes next"
        data-testid="readout-work"
        className="border-t border-[var(--md-outline-soft)] pt-1.5"
      >
        {work.items.length > 0 ? (
          <ol className="divide-y divide-[var(--md-outline-soft)]">
            {work.items.map((item, index) => {
              const rowContent = (
                <>
                  <span
                    aria-hidden="true"
                    className="text-right text-[11px] tabular-nums text-[var(--md-on-surface-variant)]"
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0 truncate text-xs font-medium text-[var(--md-on-surface)]">
                    {item.label}
                  </span>
                  <span
                    className="shrink-0 whitespace-nowrap text-right text-xs tabular-nums text-[var(--md-on-surface-variant)]"
                  >
                    {plainTopicStatus(item)}
                  </span>
                </>
              );

              return (
                <li key={item.clusterId}>
                  {item.href ? (
                    <Link
                      href={item.href}
                      title={`${item.label} — ${item.reasonDetail}`}
                      aria-label={`${item.label}, ${item.reasonDetail}. Open read-only topic view`}
                      className="grid min-h-8 grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-x-2 rounded px-1 -mx-1 hover:bg-[var(--md-surface-container-high)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--md-primary)]"
                    >
                      {rowContent}
                    </Link>
                  ) : (
                    <div
                      title={`${item.label} — ${item.reasonDetail}`}
                      className="grid min-h-8 grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-x-2"
                    >
                      {rowContent}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        ) : work.loading ? (
          <p className="py-1 text-xs tabular-nums text-[var(--md-on-surface-variant)]">
            – · – · –
          </p>
        ) : (
          <p className="py-1 text-xs text-[var(--md-on-surface-variant)]">
            {work.emptyMessage}
          </p>
        )}
      </div>
    </section>
  );
}
