'use client';
import { useState, useRef, useEffect } from 'react';
import { ChipSelect } from '@/components/shared/Chip';
import { useDismissLayer } from '@/components/shared/reviewDismissStack';
export interface ReviewModulePickerProps {
  disabled?: boolean;
  options: readonly {id: string; label: string}[];
  value: string | null;
  onChange: (value: string | null) => void;
  defaultLabel?: string;
  triggerDefaultLabel?: string;
  /**
   * The option the null (default) state resolves to. When it is listed, its own
   * row stands for the default: no separate "Default (X)" row repeating it
   * (owner, 2026-10-07), and picking it returns to the default rather than
   * pinning that rotation.
   */
  defaultId?: string | null;
  preferredId?: string | null;
  ariaPrefix?: string;
  onChangeEnrollment?: () => void;
  enrollmentLabel?: string;
}
export function ReviewModulePicker({disabled = false, options, value, onChange, defaultLabel = 'All', triggerDefaultLabel = defaultLabel, defaultId = null, preferredId = null, ariaPrefix = 'Review module', onChangeEnrollment, enrollmentLabel = 'Change modules…'}: ReviewModulePickerProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const canShowMenu = options.length > 0;
  if (open && !canShowMenu) setOpen(false);
  const menuOpen = open && canShowMenu;

  useDismissLayer(menuOpen, () => setOpen(false));

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => {
      document.removeEventListener('mousedown', onDoc);
    };
  }, [menuOpen]);

  if (!canShowMenu) return null;

  const label = (id: string) => options.find(option => option.id === id)?.label ?? id;
  const ordered = options.map(option => option.id);
  const mergedDefault = defaultId && ordered.includes(defaultId) ? defaultId : null;
  const triggerLabel = value ? label(value) : mergedDefault ? label(mergedDefault) : triggerDefaultLabel;
  const isChecked = (id: string) => value === id || (value === null && id === mergedDefault);
  const pickOption = (id: string) => pick(id === mergedDefault ? null : id);
  const examFirst = preferredId && ordered.includes(preferredId) ? preferredId : null;
  const rest = examFirst ? ordered.filter(id => id !== examFirst) : ordered;
  const pick = (next: string | null) => {
    onChange(next);
    setOpen(false);
  };

  const itemClass = (active: boolean) =>
    `block w-full text-left px-3 py-1.5 transition-colors hover:bg-[var(--md-surface-container-high)] ${
      active ? 'text-[var(--md-primary)] font-medium' : 'text-[var(--md-on-surface)]'
    }`;

  return (
    <div ref={ref} className="relative shrink-0">
      <ChipSelect
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={`${ariaPrefix}: ${triggerLabel}`}
        className="max-w-full @max-[26rem]/review-toolbar:px-[8px]"
        value={triggerLabel}
      />

      {menuOpen && (
        <div
          role="menu"
          data-review-overlay="open"
          className="absolute left-0 top-full z-20 mt-1 min-w-[8rem] max-h-[min(70dvh,28rem)] overflow-y-auto rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] py-1 text-xs shadow-lg"
        >
          {examFirst && (
            <button
              key={examFirst}
              type="button"
              role="menuitemradio"
              aria-checked={isChecked(examFirst)}
              onClick={() => pickOption(examFirst)}
              className={itemClass(isChecked(examFirst))}
            >
              {label(examFirst)}
            </button>
          )}
          {!mergedDefault && (
            <button
              type="button"
              role="menuitemradio"
              aria-checked={value === null}
              onClick={() => pick(null)}
              className={itemClass(value === null)}
            >
              {defaultLabel}
            </button>
          )}
          {rest.map((slug) => (
            <button
              key={slug}
              type="button"
              role="menuitemradio"
              aria-checked={isChecked(slug)}
              onClick={() => pickOption(slug)}
              className={itemClass(isChecked(slug))}
            >
              {label(slug)}
            </button>
          ))}
          {onChangeEnrollment && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onChangeEnrollment();
              }}
              className={`${itemClass(false)} border-t border-[var(--md-outline-variant)] text-[var(--md-primary)]`}
            >
              {enrollmentLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
