'use client';

import { useEffect, useRef, useState } from 'react';
import { AI_SETUP_COPY, type AiSetupData } from '@/lib/ai-setup';

type CopiedTarget = 'chatgpt' | 'gemini' | 'share' | null;

const primaryControl =
  'inline-flex min-h-8 min-w-[6.75rem] shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-[var(--md-primary-container)] px-2.5 text-xs font-medium text-[var(--md-on-primary-container)] transition-colors hover:opacity-90';
const quietControl =
  'inline-flex min-h-8 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-[var(--md-outline)] px-2.5 text-xs font-medium text-[var(--md-on-surface)] transition-colors hover:bg-[var(--md-surface-container-high)]';

function StatusIndicator({ connected, tooltip }: { connected: boolean; tooltip: string }) {
  return (
    <span
      data-ai-status={connected ? 'connected' : 'not-connected'}
      title={tooltip}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium ${
        connected ? 'text-[var(--md-success)]' : 'text-[var(--md-on-surface-variant)]'
      }`}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-2 w-2 shrink-0 rounded-full ${
          connected
            ? 'bg-[var(--md-success)]'
            : 'border-[1.5px] border-[var(--md-on-surface-variant)]'
        }`}
      />
      <span>{connected ? 'Connected' : 'Not connected'}</span>
    </span>
  );
}

export function AiSetupCard({
  data,
  onClose,
  className = '',
}: {
  data: AiSetupData | null;
  onClose?: () => void;
  className?: string;
}) {
  const [copied, setCopied] = useState<CopiedTarget>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (!data) return null;

  async function copyText(target: Exclude<CopiedTarget, null>, value: string) {
    try {
      await navigator.clipboard?.writeText(value);
      setCopied(target);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(null), 2000);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  }

  const chatgptTooltip = data.chatgpt.connected
    ? `Active MCP token${data.chatgpt.tokenPrefix ? ` (${data.chatgpt.tokenPrefix})` : ''} for ${data.chatgpt.mcpUrl}`
    : `No active MCP token yet. Add ${data.chatgpt.mcpUrl} in ChatGPT Connectors.`;
  const geminiTooltip = data.gemini.connected
    ? 'Connected to Gemini.'
    : 'Gemini web app custom MCP connectors require OAuth 2.1; open Gemini with your md3 study prompt instead.';

  return (
    <section
      id="ai-setup"
      aria-label="Set up your AI"
      data-ai-setup-card
      className={`rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-3 py-2.5 text-[var(--md-on-surface)] sm:px-4 sm:py-3 ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="whitespace-nowrap text-sm font-semibold text-[var(--md-on-surface)]">
          Set up your AI
        </h2>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => void copyText('share', data.shareUrl)}
            title={`Copy invite link (${data.shareUrl})`}
            aria-label="Share md3"
            className={quietControl}
          >
            {copied === 'share' ? 'Copied' : 'Share md3'}
          </button>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI setup"
              className="inline-flex min-h-8 shrink-0 items-center rounded-lg px-2 text-xs text-[var(--md-on-surface-variant)] transition-colors hover:bg-[var(--md-surface-container-high)]"
            >
              Esc
            </button>
          ) : null}
        </div>
      </div>

      <p className="mt-1.5 text-xs leading-snug text-[var(--md-on-surface-variant)]">
        {AI_SETUP_COPY}
      </p>

      <div className="mt-2 divide-y divide-[var(--md-outline-soft)] border-t border-[var(--md-outline-soft)]">
        <div
          data-ai-row="chatgpt"
          className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-1.5 sm:grid-cols-[5.5rem_7.5rem_minmax(0,1fr)]"
        >
          <span className="flex min-w-0 flex-col leading-tight sm:contents">
            <span className="whitespace-nowrap text-sm font-semibold text-[var(--md-on-surface)]">
              ChatGPT
            </span>
            <StatusIndicator connected={data.chatgpt.connected} tooltip={chatgptTooltip} />
          </span>
          <div className="flex shrink-0 items-center justify-end gap-1.5">
            <a
              href={data.chatgpt.connectUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-connector-url={data.chatgpt.mcpUrl}
              title={`Open ChatGPT Connectors and copy ${data.chatgpt.mcpUrl}`}
              onClick={() => void copyText('chatgpt', data.chatgpt.mcpUrl)}
              className={primaryControl}
            >
              {data.chatgpt.connected ? 'Open' : 'Connect'}
            </a>
            <button
              type="button"
              onClick={() => void copyText('chatgpt', data.chatgpt.mcpUrl)}
              title={`Copy connector URL (${data.chatgpt.mcpUrl})`}
              aria-label="Copy ChatGPT connector link"
              className={`${quietControl} min-w-[4.75rem]`}
            >
              {copied === 'chatgpt' ? 'Copied' : 'Copy link'}
            </button>
          </div>
        </div>

        <div
          data-ai-row="gemini"
          className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-1.5 sm:grid-cols-[5.5rem_7.5rem_minmax(0,1fr)]"
        >
          <span className="flex min-w-0 flex-col leading-tight sm:contents">
            <span className="whitespace-nowrap text-sm font-semibold text-[var(--md-on-surface)]">
              Gemini
            </span>
            <StatusIndicator connected={data.gemini.connected} tooltip={geminiTooltip} />
          </span>
          <div className="flex shrink-0 items-center justify-end gap-1.5">
            <a
              href={data.gemini.connectUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open Gemini chat and copy your md3 study prompt"
              onClick={() => void copyText('gemini', data.gemini.prompt)}
              className={primaryControl}
            >
              Open in Gemini
            </a>
            <button
              type="button"
              onClick={() => void copyText('gemini', data.gemini.connectUrl)}
              title={`Copy Gemini study link (${data.gemini.connectUrl})`}
              aria-label="Copy Gemini link"
              className={`${quietControl} min-w-[4.75rem]`}
            >
              {copied === 'gemini' ? 'Copied' : 'Copy link'}
            </button>
          </div>
        </div>
      </div>

      <span role="status" aria-live="polite" className="sr-only">
        {copied === 'chatgpt'
          ? 'ChatGPT connector link copied.'
          : copied === 'gemini'
            ? 'Gemini link copied.'
            : copied === 'share'
              ? 'md3 invite link copied.'
              : ''}
      </span>
    </section>
  );
}
