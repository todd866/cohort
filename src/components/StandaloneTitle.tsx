'use client';

import { useEffect } from 'react';
import { stripBrandSuffix } from '@/lib/brand/standalone-title';
import { isEmbeddedApp } from '@/lib/embedded-app';

/**
 * In the installed or native embedded app, keep the brand out of the page
 * title: the window already prefixes the app's name. Next rewrites <title> on
 * every client navigation, so this watches the head rather than running once.
 */
export function StandaloneTitle({ brand, embeddedApp = false }: { brand: string; embeddedApp?: boolean }) {
  useEffect(() => {
    const matchMedia = typeof window.matchMedia === 'function' ? window.matchMedia.bind(window) : null;
    const standalone = embeddedApp
      || isEmbeddedApp()
      || Boolean(matchMedia?.('(display-mode: standalone)').matches)
      || Boolean(matchMedia?.('(display-mode: window-controls-overlay)').matches)
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!standalone) return;
    const apply = () => {
      const next = stripBrandSuffix(document.title, brand);
      if (next !== document.title) document.title = next;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [brand, embeddedApp]);
  return null;
}
