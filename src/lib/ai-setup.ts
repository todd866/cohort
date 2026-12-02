import { isCohortHostname } from '@/lib/institution';
import { publicRequestHostname, publicRequestUrl } from '@/lib/request-url';

export const AI_SETUP_COPY =
  'md3 works best with the ChatGPT app on your computer (dictation and authoring), or Google AI Pro, ideally both.';

export const CHATGPT_CONNECTORS_URL = 'https://chatgpt.com/#settings/Connectors';
export const GEMINI_APP_URL = 'https://gemini.google.com/app';

export interface AiSetupLinks {
  origin: string;
  mcpUrl: string;
  chatgptConnectUrl: string;
  geminiPrompt: string;
  geminiConnectUrl: string;
  shareUrl: string;
}

export interface AiSetupData {
  origin: string;
  chatgpt: {
    connected: boolean;
    mcpUrl: string;
    connectUrl: string;
    tokenPrefix: string | null;
    expiresAt: string | null;
  };
  gemini: {
    connected: boolean;
    connectUrl: string;
    prompt: string;
  };
  shareUrl: string;
}

type HostEnv = Record<string, string | undefined>;

export function buildGeminiStudyPrompt(origin: string): string {
  return `Help me study on md3 (${origin}). Quiz me one question at a time, ask for my reasoning before revealing the answer, and help me draft concise clinical cards.`;
}

/**
 * Build AI setup and share URLs from the public request origin resolved via
 * `src/lib/request-url.ts` (never from `request.url` directly or a hardcoded host).
 */
export function buildAiSetupLinks(
  request: Pick<Request, 'url' | 'headers'>,
  env: HostEnv = process.env,
): AiSetupLinks {
  const origin = publicRequestUrl(request, env).origin;
  const mcpUrl = `${origin}/api/mcp`;
  const geminiPrompt = buildGeminiStudyPrompt(origin);
  const geminiConnectUrl = `${GEMINI_APP_URL}?prompt=${encodeURIComponent(geminiPrompt)}`;
  const shareUrl = `${origin}/?utm_source=share&utm_medium=invite`;

  return {
    origin,
    mcpUrl,
    chatgptConnectUrl: CHATGPT_CONNECTORS_URL,
    geminiPrompt,
    geminiConnectUrl,
    shareUrl,
  };
}

export function isAiSetupAllowedOnHost(
  request: Pick<Request, 'url' | 'headers'>,
  env: HostEnv = process.env,
): boolean {
  return !isCohortHostname(publicRequestHostname(request, env));
}
