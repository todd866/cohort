/**
 * Fact Extraction
 *
 * Extract atomic facts from raw content using LLM.
 */

import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import type { ExtractedFact } from './types';
import { logger } from '@/lib/logger';

const ExtractedFactSchema = z.object({
  statement: z.string(),
  topics: z.array(z.string()),
  concepts: z.array(z.string()),
  confidence: z.number(),
});

let anthropicClient: Anthropic | null = null;
function getAnthropicClient(): Anthropic {
  anthropicClient ??= new Anthropic();
  return anthropicClient;
}

const WELLBEING_EXTRACT_RE =
  /\b(?:suicid\w*|self[- ]harm\w*|harming\s+(?:herself|himself|themselves|yourself|the\s+baby|her\s+baby)|infanticid\w*|postnatal\s+psychosis|puerperal\s+psychosis|edinburgh\s+postnatal|epds\b|heeadsss\b|intentional\s+overdose|paracetamol\s+overdose|domestic\s+violence|intimate\s+partner\s+violence|sexual\s+assault|non[- ]accidental\s+injur\w*)\b/i;

async function extractFactsViaGemini(promptText: string, apiKey: string): Promise<string> {
  const response = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
    {
      method: 'POST',
      signal: AbortSignal.timeout(30_000),
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: promptText }] }],
        generationConfig: { maxOutputTokens: 4096 },
      }),
    },
  );
  if (!response.ok) {
    throw new Error(`Gemini fact extraction failed (${response.status})`);
  }
  const payload = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return payload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
}

const EXTRACTION_PROMPT = `You are a medical education expert extracting atomic facts from source material.

For each fact:
1. Make it a single, testable statement
2. Make it self-contained (understandable without surrounding context)
3. Focus on clinically relevant information
4. Include specific numbers, doses, criteria when present

Return a JSON array of facts:
[
  {
    "statement": "The first-line treatment for anaphylaxis is adrenaline 0.5mg IM",
    "topics": ["anaphylaxis", "emergency", "pharmacology"],
    "concepts": ["Anaphylaxis", "Adrenaline"],
    "confidence": 0.95
  }
]

Guidelines:
- Extract 5-15 facts per chunk of content
- Prefer specific over vague ("0.5mg IM" not "adrenaline")
- Include diagnostic criteria, treatment protocols, key numbers
- Skip filler text, introductions, transitions
- confidence: 0.9+ if explicitly stated, 0.7-0.9 if implied, <0.7 if uncertain

Content to extract from:
`;

export async function extractFacts(content: string): Promise<ExtractedFact[]> {
  const promptText = EXTRACTION_PROMPT + content;
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  let text = '';

  if (WELLBEING_EXTRACT_RE.test(content) && geminiKey) {
    text = await extractFactsViaGemini(promptText, geminiKey);
  } else {
    const response = await getAnthropicClient().messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: promptText,
        },
      ],
    });
    text = response.content[0]?.type === 'text' ? response.content[0].text : '';
  }

  // Parse JSON from response
  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    logger.error('Failed to extract JSON from response', { responseText: text.slice(0, 200) });
    return [];
  }

  try {
    const raw = JSON.parse(jsonMatch[0]);
    const facts = z.array(ExtractedFactSchema).parse(raw);
    return facts.filter(
      (f) =>
        f.statement &&
        f.statement.length > 10 &&
        f.topics &&
        f.topics.length > 0
    );
  } catch (error) {
    logger.error('Failed to parse extracted facts', { error: String(error) });
    return [];
  }
}

/**
 * Chunk large content into smaller pieces for extraction.
 * Tries to split on paragraph boundaries.
 */
export function chunkContent(
  content: string,
  maxChunkSize: number = 3000
): string[] {
  if (content.length <= maxChunkSize) {
    return [content];
  }

  const chunks: string[] = [];
  const paragraphs = content.split(/\n\n+/);

  let currentChunk = '';
  for (const para of paragraphs) {
    if (currentChunk.length + para.length > maxChunkSize && currentChunk) {
      chunks.push(currentChunk.trim());
      currentChunk = para;
    } else {
      currentChunk += (currentChunk ? '\n\n' : '') + para;
    }
  }

  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  return chunks;
}
