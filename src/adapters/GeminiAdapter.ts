import type { Article } from '../domain/index';
import { AI_BUSY_MESSAGE, AI_LIMIT_MESSAGE, AI_UNAVAILABLE_MESSAGE, isProviderLimitMessage } from '../utils/userFacingError';

/**
 * Custom error thrown when Gemini returns a malformed response.
 */
/**
 * Custom error thrown when Gemini has spent its request quota.
 */
export class GeminiLimitError extends Error {
  constructor() {
    super(AI_LIMIT_MESSAGE);
    this.name = 'GeminiLimitError';
  }
}

export class GeminiParseError extends Error {
  public rawResponse?: string;
  constructor(message = 'Failed to parse Gemini response as valid JSON.', rawResponse?: string) {
    super(message);
    this.name = 'GeminiParseError';
    this.rawResponse = rawResponse;
  }
}

export interface DigestSummaryItem {
  articleId: string;
  relevanceScore: number;
  aiReason: string;
}

export interface DigestSummary {
  executiveSummary: string;
  items: DigestSummaryItem[];
}

export type DeepDiveQuestionType = 'eli5' | 'counter' | 'impact';

/**
 * Uses the secure server-side API endpoint to summarise and rank articles with Gemini.
 * 
 * @param articles - The articles to analyze.
 * @param topicLabels - The labels of the active topics.
 * @param signal - Cancels the request when a newer compile starts.
 * @returns A promise that resolves to the generated digest summary.
 * @throws {GeminiParseError} If the AI response cannot be parsed or is missing fields.
 * @throws {Error} If the server API returns an error status.
 */
export async function summarise(
  articles: Article[],
  topicLabels: string[],
  signal?: AbortSignal,
): Promise<DigestSummary> {
  const response = await fetch('/api/summarise', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ articles, topicLabels }),
    signal,
  });

  if (!response.ok) {
    const errorData = (await response.json().catch(() => ({}))) as { message?: string; rawResponse?: string };
    const message = errorData.message || response.statusText;
    throwGeminiFailure(response.status, message, errorData.rawResponse);
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new GeminiParseError('Failed to parse API response as JSON');
  }

  if (
    !data ||
    typeof data !== 'object' ||
    !('executiveSummary' in data) ||
    typeof (data as { executiveSummary: unknown }).executiveSummary !== 'string' ||
    !('items' in data) ||
    !Array.isArray((data as { items: unknown }).items)
  ) {
    throw new GeminiParseError('Response missing required fields');
  }

  return data as DigestSummary;
}

/**
 * Requests an on-demand AI deep dive on a specific article.
 * 
 * @param article - The article to analyze.
 * @param questionType - The perspective requested ('eli5', 'counter', or 'impact').
 * @returns A promise resolving to the AI generated explanation string.
 * @throws {Error} If the server request fails.
 */
export async function askDeepDive(
  article: Article,
  questionType: DeepDiveQuestionType
): Promise<string> {
  const response = await fetch('/api/deep-dive', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      article: {
        title: article.title,
        description: article.description,
        sourceName: article.sourceName,
      },
      questionType,
    }),
  });

  if (!response.ok) {
    const errorData = (await response.json().catch(() => ({}))) as { message?: string };
    const message = errorData.message || response.statusText;
    if (response.status === 429 || isProviderLimitMessage(message)) {
      throw new GeminiLimitError();
    }
    throw new Error(`Failed to generate deep dive: ${message}`);
  }

  const data = (await response.json()) as { answer?: string };
  return data.answer || 'No explanation generated.';
}

function throwGeminiFailure(status: number, message: string, rawResponse?: string): never {
  if (status === 429 || isProviderLimitMessage(message)) {
    throw new GeminiLimitError();
  }

  if (status === 422 || rawResponse) {
    throw new GeminiParseError(message || 'Malformed AI response', rawResponse);
  }

  if (message.includes('busy') || message.includes('try again') || status === 503) {
    throw new Error(AI_BUSY_MESSAGE);
  }

  throw new Error(AI_UNAVAILABLE_MESSAGE);
}
