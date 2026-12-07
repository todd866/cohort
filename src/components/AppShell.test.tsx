/** @vitest-environment jsdom */
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from './AppShell';

const mockPathname = vi.hoisted(() => vi.fn(() => '/'));

vi.mock('next/navigation', () => ({
  usePathname: mockPathname,
}));

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    prefetch,
    ...props
  }: {
    children: React.ReactNode;
    href: string;
    prefetch?: boolean;
    className?: string;
  }) => (
    <a
      href={href}
      data-prefetch={prefetch === false ? 'false' : undefined}
      {...props}
    >
      {children}
    </a>
  ),
}));

vi.mock('@/components/Navigation', () => ({
  Navigation: () => <nav aria-label="Main navigation" />,
}));

vi.mock('@/components/ConnectionBanner', () => ({
  ConnectionBanner: () => null,
}));

describe('AppShell accessibility landmarks', () => {
  beforeEach(() => {
    mockPathname.mockReturnValue('/');
  });

  it('provides a focusable skip target for the main landmark', () => {
    mockPathname.mockReturnValue('/profile');
    render(<AppShell><p>Review content</p></AppShell>);

    expect(screen.getByRole('link', { name: 'Skip to main content' }))
      .toHaveAttribute('href', '#main-content');
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main-content');
    expect(main).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy');
    expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute('data-prefetch', 'false');
    expect(screen.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms');
    expect(screen.getByRole('link', { name: 'Terms' })).toHaveAttribute('data-prefetch', 'false');
  });

  it.each(['/', '/review', '/anatomy', '/cah', '/pwh', '/gsse', '/neurosurgery', '/study/example', '/x/cockpit'])('keeps %s focused on study with a skip target', (pathname) => {
    mockPathname.mockReturnValue(pathname);
    render(<AppShell><p>Special layout</p></AppShell>);

    expect(screen.getByRole('link', { name: 'Skip to main content' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(screen.queryByRole('link', { name: 'Privacy' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Terms' })).not.toBeInTheDocument();
  });

  it.each([false, true])('keeps legal links exclusively on Profile (Cohort=%s)', (isCohortHost) => {
    mockPathname.mockReturnValue('/anatomy');
    const { rerender } = render(<AppShell isCohortHost={isCohortHost}><p>Anatomy review</p></AppShell>);
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
    mockPathname.mockReturnValue('/profile');
    rerender(<AppShell isCohortHost={isCohortHost}><p>Profile</p></AppShell>);
    expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy');
    expect(screen.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms');
  });

  // 2026-10-01 phone sweep: the Exam tab's hub and paper lists dropped the
  // bottom nav. The timed sitting (on the paper's own URL) stays immersive.
  it.each(['/practice-exams', '/practice-exam/cah'])('keeps the main navigation on the exam hub %s', (pathname) => {
    mockPathname.mockReturnValue(pathname);
    render(<AppShell><p>Exam hub</p></AppShell>);
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
  });

  it.each(['/practice-exam/cah/paper-a', '/practice-exam'])('keeps the sitting surface %s immersive', (pathname) => {
    mockPathname.mockReturnValue(pathname);
    render(<AppShell><p>Paper</p></AppShell>);
    expect(screen.queryByRole('navigation', { name: 'Main navigation' })).not.toBeInTheDocument();
  });

  it('keeps an immersive route immersive and removes global navigation', () => {
    mockPathname.mockReturnValue('/videos');
    render(<AppShell><p>Immersive stage</p></AppShell>);

    expect(screen.queryByRole('navigation', { name: 'Main navigation' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Privacy' })).not.toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveClass('h-[100svh]', 'overflow-hidden');
  });
  it('reserves an inline connection notice above the bounded textbook workspace', () => {
    mockPathname.mockReturnValue('/textbook/stream');
    render(<AppShell><p>Reader</p></AppShell>);
    expect(screen.queryByRole('navigation', { name: 'Main navigation' })).not.toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveClass('flex-1', 'min-h-0', 'overflow-auto');
    expect(screen.queryByRole('link', { name: 'Privacy' })).not.toBeInTheDocument();
  });

  it('bounds /calendar to a single viewport height with navigation', () => {
    mockPathname.mockReturnValue('/calendar');
    render(<AppShell><p>Academic calendar</p></AppShell>);
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveClass('flex-1', 'min-h-0');
  });
});
