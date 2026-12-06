'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ComponentType, KeyboardEvent, MouseEvent as ReactMouseEvent, ReactNode } from 'react';
import { useTheme } from '@/components/ThemeProvider';
import { MD3_MARK_DIGITS, MD3_MARK_LETTERS } from '@/lib/brand/md3-mark';
import { COHORT_MARK_DOT, COHORT_MARK_LETTER } from '@/lib/brand/cohort-mark';
import { useDismissLayer } from '@/components/shared/reviewDismissStack';

export interface CommandPaletteAction {
  id: string;
  label: string;
  keywords?: string;
  shortcut?: string;
  onSelect: () => void;
}

interface ReviewCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  actions: readonly CommandPaletteAction[];
}

export function ReviewCommandPalette({ open, onClose, actions }: ReviewCommandPaletteProps) {
  if (!open) return null;

  return <ReviewCommandPaletteDialog onClose={onClose} actions={actions} />;
}

function ReviewCommandPaletteDialog({
  onClose,
  actions,
}: {
  onClose: () => void;
  actions: readonly CommandPaletteAction[];
}) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useDismissLayer(true, onClose);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    return () => {
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return actions;
    return actions.filter((action) => {
      const haystack = `${action.label} ${action.keywords ?? ''} ${action.shortcut ?? ''}`.toLowerCase();
      return haystack.includes(trimmed);
    });
  }, [actions, query]);

  const safeIndex = filtered.length > 0 ? Math.min(activeIndex, filtered.length - 1) : -1;

  const runAction = (action: CommandPaletteAction) => {
    onClose();
    action.onSelect();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && !event.altKey && !event.ctrlKey && !event.metaKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key === 'ArrowDown') {
      if (filtered.length === 0) return;
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filtered.length);
      return;
    }
    if (event.key === 'ArrowUp') {
      if (filtered.length === 0) return;
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey && safeIndex >= 0) {
      event.preventDefault();
      event.stopPropagation();
      runAction(filtered[safeIndex]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center bg-[var(--md-scrim)]/60 px-4 pt-[12vh]"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        data-review-overlay="open"
        onKeyDown={handleKeyDown}
        className="w-[min(28rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-on-surface)] shadow-xl"
      >
        <div className="flex items-center gap-2 border-b border-[var(--md-outline-soft)] px-3 py-2">
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="review-command-palette-list"
            aria-activedescendant={safeIndex >= 0 ? `palette-item-${filtered[safeIndex].id}` : undefined}
            aria-label="Search commands"
            placeholder="Jump to view or run command…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-variant)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded border border-[var(--md-outline-variant)] px-1.5 py-0.5 font-mono text-xs text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)]"
          >
            Esc
          </button>
        </div>

        <ul
          id="review-command-palette-list"
          role="listbox"
          aria-label="Commands"
          className="max-h-72 overflow-y-auto py-1"
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-4 text-center text-sm text-[var(--md-on-surface-variant)]">
              No matching commands
            </li>
          ) : (
            filtered.map((action, index) => {
              const selected = index === safeIndex;
              return (
                <li key={action.id} id={`palette-item-${action.id}`} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => runAction(action)}
                    className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm transition-colors ${
                      selected
                        ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                        : 'text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)]'
                    }`}
                  >
                    <span className="truncate font-medium">{action.label}</span>
                    {action.shortcut ? (
                      <kbd className="shrink-0 rounded border border-[var(--md-outline-variant)] px-1.5 py-0.5 font-mono text-xs opacity-85">
                        {action.shortcut}
                      </kbd>
                    ) : null}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}

const NAV_RAIL_COLLAPSED_KEY = 'md3.navRailCollapsed';
const NAV_RAIL_COLLAPSED_EVENT = 'md3:nav-rail-collapsed';

function subscribeNavRailCollapsed(callback: () => void) {
  window.addEventListener(NAV_RAIL_COLLAPSED_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(NAV_RAIL_COLLAPSED_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

function getNavRailCollapsedSnapshot(): boolean {
  try {
    return window.localStorage.getItem(NAV_RAIL_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}

function getNavRailCollapsedServerSnapshot(): boolean {
  return false;
}

type Icon = ComponentType<{ className?: string }>;

function BrandMark({ text }: { text: string }) {
  const year = /^M([123])$/.exec(text)?.[1] as keyof typeof MD3_MARK_DIGITS | undefined;
  if (text === 'C') {
    return <div aria-hidden="true" className="w-10 h-10 rounded-xl bg-[var(--md-cohort-tile)] flex items-center justify-center">
      <svg viewBox="0 0 48 48" className="h-10 w-10" focusable="false">
        <path d={COHORT_MARK_LETTER} fill="var(--md-cohort-on-tile)" />
        <path d={COHORT_MARK_DOT} fill="var(--md-cohort-accent)" />
      </svg>
    </div>;
  }
  return <div aria-hidden="true" className="w-10 h-10 rounded-xl bg-[var(--md-brand-tile)] text-[var(--md-brand-on-tile)] flex items-center justify-center">
    {year ? <svg viewBox="0 0 48 48" className="h-10 w-10" fill="currentColor" focusable="false">
      <path d={MD3_MARK_LETTERS} />
      <path d={MD3_MARK_DIGITS[year]} fill="var(--md-brand-accent)" />
    </svg> : <span className="font-bold text-lg">{text}</span>}
  </div>;
}
export type ReviewNavigationItem = { href: string; label: string; shortLabel?: string; icon: Icon };
export interface ReviewNavigationProps {
  items: readonly ReviewNavigationItem[];
  mobileItems: readonly ReviewNavigationItem[];
  profile: { href: string; label: string; active: boolean; image?: string | null; icon?: Icon };
  logo: { href: string; label: string; text: string };
  isActive: (href: string) => boolean;
  prefetch: (href: string) => boolean | undefined;
  onNavigate: (event: ReactMouseEvent<HTMLAnchorElement>, href: string) => void;
  onHover?: (href: string) => void;
  /** The connection indicator's slot; absent (zero width) while connected. */
  status?: (placement: 'above' | 'right') => ReactNode;
}

function ItemLink({ item, active, compact, title, prefetch, onNavigate, onHover }: { item: ReviewNavigationItem; active: boolean; compact?: boolean; title?: string; prefetch: boolean | undefined; onNavigate: ReviewNavigationProps['onNavigate']; onHover?: (href: string) => void }) {
  return <Link key={item.href} href={item.href} data-nav-href={item.href} title={title} prefetch={prefetch} aria-current={active ? 'page' : undefined} onClick={(event) => onNavigate(event, item.href)} onMouseEnter={() => onHover?.(item.href)} onTouchStart={() => onHover?.(item.href)} aria-label={item.label} className={compact ? `relative flex min-w-max flex-[1_1_auto] flex-col items-center gap-1 px-0 py-1 rounded-lg transition-colors ${active ? 'text-[var(--md-on-primary-container)]' : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'}` : `relative flex min-h-[44px] shrink-0 flex-col items-center gap-0 p-0 rounded-xl w-16 overflow-hidden transition-colors duration-200 ${active ? 'bg-[var(--md-primary-container)]/65 text-[var(--md-on-primary-container)]' : 'text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)]'}`}>
    {compact ? <div className={`p-1.5 rounded-full ${active ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]' : ''}`}><item.icon className="w-6 h-6" /></div> : <><item.icon className="w-6 h-6" /><span className="text-center text-xs font-medium">{item.label}</span></>}
    {compact && <span className="max-w-full break-words whitespace-normal text-center text-xs font-medium leading-tight tracking-tight">{item.shortLabel || item.label}</span>}
  </Link>;
}

function ThemeButton({ mobile = false }: { mobile?: boolean }) {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const nextTheme = isDark ? 'light' : 'dark';

  return (
    <button
      type="button"
      aria-label="Dark theme"
      aria-pressed={isDark}
      title={`Switch to ${nextTheme} mode (⇧⌘D)`}
      onClick={() => setTheme(nextTheme)}
      className={`flex w-16 shrink-0 cursor-pointer flex-col items-center justify-center rounded-lg text-xs font-medium text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)] hover:text-[var(--md-on-surface)] ${mobile ? 'min-h-14 gap-1 leading-tight' : 'mb-1 min-h-11'}`}
    >
      <span className={mobile ? 'rounded-full p-1.5' : undefined}>
        <svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {isDark ? (
            <path d="M20.9 13.35A9 9 0 0 1 10.65 3.1 9 9 0 1 0 20.9 13.35Z" />
          ) : (
            <>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
            </>
          )}
        </svg>
      </span>
      Theme
    </button>
  );
}

export function ReviewNavigation({ items, mobileItems, profile, logo, isActive, prefetch, onNavigate, onHover, status }: ReviewNavigationProps) {
  const mobileNavRef = useRef<HTMLElement>(null);
  const desktopNavRef = useRef<HTMLElement>(null);
  const { resolvedTheme, setTheme } = useTheme();
  const collapsed = useSyncExternalStore(
    subscribeNavRailCollapsed,
    getNavRailCollapsedSnapshot,
    getNavRailCollapsedServerSnapshot,
  );
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (collapsed) {
      root.dataset.navRailCollapsed = 'true';
    } else {
      delete root.dataset.navRailCollapsed;
    }
    return () => {
      delete root.dataset.navRailCollapsed;
    };
  }, [collapsed]);

  const toggleCollapsed = useCallback(() => {
    const next = !getNavRailCollapsedSnapshot();
    try {
      window.localStorage.setItem(NAV_RAIL_COLLAPSED_KEY, String(next));
    } catch {
      // Storage unavailable
    }
    window.dispatchEvent(new Event(NAV_RAIL_COLLAPSED_EVENT));
  }, []);

  const navigateTo = useCallback((href: string) => {
    const links = desktopNavRef.current?.querySelectorAll<HTMLAnchorElement>('a[data-nav-href]');
    const match = links ? Array.from(links).find((el) => el.getAttribute('data-nav-href') === href) : undefined;
    if (match) {
      match.click();
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      const lower = event.key.toLowerCase();
      if (!event.shiftKey && lower === 'k') {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }
      if (!event.shiftKey && event.key === '\\') {
        event.preventDefault();
        toggleCollapsed();
        return;
      }
      if (!event.shiftKey && event.key === ',') {
        event.preventDefault();
        navigateTo(profile.href);
        return;
      }
      if (event.shiftKey && lower === 'd') {
        event.preventDefault();
        setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigateTo, profile.href, resolvedTheme, setTheme, toggleCollapsed]);

  const paletteActions = useMemo<CommandPaletteAction[]>(() => [
    ...items.map((item) => ({
      id: `nav:${item.href}`,
      label: item.label,
      keywords: item.shortLabel,
      onSelect: () => navigateTo(item.href),
    })),
    {
      id: 'settings',
      label: profile.label,
      keywords: 'settings preferences account',
      shortcut: '⌘,',
      onSelect: () => navigateTo(profile.href),
    },
    {
      id: 'theme',
      label: `Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`,
      keywords: 'theme dark light appearance',
      shortcut: '⇧⌘D',
      onSelect: () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark'),
    },
    {
      id: 'sidebar',
      label: collapsed ? 'Expand sidebar' : 'Collapse sidebar',
      keywords: 'sidebar rail navigation toggle',
      shortcut: '⌘\\',
      onSelect: toggleCollapsed,
    },
    {
      id: 'shortcuts',
      label: 'Keyboard shortcuts',
      keywords: 'help keys keycaps',
      shortcut: '?',
      onSelect: () => window.dispatchEvent(new CustomEvent('md3:open-shortcuts')),
    },
  ], [collapsed, items, navigateTo, profile.href, profile.label, resolvedTheme, setTheme, toggleCollapsed]);

  useEffect(() => {
    const nav = mobileNavRef.current;
    const root = document.documentElement;
    const previousHeight = root.style.getPropertyValue('--md-mobile-nav-height');
    if (!nav) return;
    const updateHeight = () => root.style.setProperty('--md-mobile-nav-height', `${nav.getBoundingClientRect().height}px`);
    updateHeight();
    if (typeof ResizeObserver === 'undefined') return () => {
      if (previousHeight) root.style.setProperty('--md-mobile-nav-height', previousHeight);
      else root.style.removeProperty('--md-mobile-nav-height');
    };
    const observer = new ResizeObserver(updateHeight);
    observer.observe(nav);
    return () => {
      observer.disconnect();
      if (previousHeight) root.style.setProperty('--md-mobile-nav-height', previousHeight);
      else root.style.removeProperty('--md-mobile-nav-height');
    };
  }, []);

  return <>
    <nav ref={desktopNavRef} aria-label="Main navigation" className={`${collapsed ? 'hidden' : 'hidden md:flex'} fixed left-0 top-0 h-full w-20 flex-col items-center py-1 border-r border-[var(--md-outline-soft)] bg-[var(--md-surface-container-low)] z-50 overflow-hidden`}>
      <Link href={logo.href} prefetch={prefetch(logo.href)} aria-label={logo.label} onClick={(event) => onNavigate(event, logo.href)} className="mb-2 shrink-0 p-2 rounded-lg hover:bg-[var(--md-surface-container-high)] transition-colors"><BrandMark text={logo.text} /></Link>
      <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-1 overflow-x-hidden overflow-y-auto">{items.map(item => <ItemLink key={item.href} item={item} active={isActive(item.href)} prefetch={prefetch(item.href)} onNavigate={onNavigate} onHover={onHover} />)}</div>
      {status ? <div className="mb-2 shrink-0 flex justify-center empty:hidden">{status('right')}</div> : null}
      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        aria-label="Command palette"
        title="Command palette (⌘K)"
        className="mb-1 flex h-9 w-16 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--md-outline-soft)] font-mono text-xs text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)] hover:text-[var(--md-on-surface)]"
      >
        ⌘K
      </button>
      <ThemeButton />
      <ItemLink item={{ href: profile.href, label: profile.label, icon: profile.icon ?? (({ className }) => profile.image ? <img src={profile.image} alt="" className={`${className} rounded-full border border-[var(--md-outline-variant)]`} /> : <UserIcon className={className} />) }} active={profile.active} title={`${profile.label} (⌘,)`} prefetch={prefetch(profile.href)} onNavigate={onNavigate} />
    </nav>
    {collapsed ? (
      <button
        type="button"
        onClick={toggleCollapsed}
        aria-label="Expand sidebar"
        title="Expand sidebar (⌘\)"
        className="hidden md:inline-flex fixed left-2 top-2 z-50 h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)]/95 text-[var(--md-on-surface-variant)] shadow-sm hover:bg-[var(--md-surface-container-high)] hover:text-[var(--md-on-surface)]"
      >
        <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M9 3v18" />
        </svg>
      </button>
    ) : null}
    <nav ref={mobileNavRef} aria-label="Main navigation" className="md:hidden fixed bottom-0 left-0 right-0 min-h-20 h-auto flex-wrap border-t border-[var(--md-outline-soft)] bg-[var(--md-surface)]/95 backdrop-blur z-50 flex items-center justify-around px-0 safe-area-pb">
      {mobileItems.map(item => <ItemLink key={item.href} item={item} active={isActive(item.href)} compact prefetch={prefetch(item.href)} onNavigate={onNavigate} onHover={onHover} />)}
      <ThemeButton mobile />
      {status?.('above')}
    </nav>
    <ReviewCommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} actions={paletteActions} />
  </>;
}
function UserIcon({ className }: { className?: string }) { return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>; }
