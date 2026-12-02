'use client';

import { useSyncExternalStore } from 'react';

const PHONE_QUERY = '(max-width: 767px)';

function getPhoneSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function') {
    const mq = window.matchMedia(PHONE_QUERY);
    if (mq.matches) return true;
  }
  return window.innerWidth > 0 && window.innerWidth < 768;
}

function subscribePhone(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const mq = typeof window.matchMedia === 'function' ? window.matchMedia(PHONE_QUERY) : null;
  mq?.addEventListener?.('change', callback);
  window.addEventListener('resize', callback);
  return () => {
    mq?.removeEventListener?.('change', callback);
    window.removeEventListener('resize', callback);
  };
}

/**
 * True below the Tailwind `md` breakpoint (< 768px). Uses CSS `max-md:*` for
 * first-paint geometry so SSR never flashes, while letting responsive mobile
 * footers attach `data-review-footer` only when actually fixed on phones.
 */
export function useIsPhoneViewport(): boolean {
  return useSyncExternalStore(subscribePhone, getPhoneSnapshot, () => false);
}
