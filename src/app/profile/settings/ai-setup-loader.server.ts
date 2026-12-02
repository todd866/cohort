import type { AiSetupData } from '@/lib/ai-setup';

/** Public builds have no private MCP connector API. */
export async function loadAiSetupState(
  _userId: string | null | undefined,
  _request: Pick<Request, 'url' | 'headers'>,
  _env?: Record<string, string | undefined>,
): Promise<AiSetupData | null> {
  return null;
}
