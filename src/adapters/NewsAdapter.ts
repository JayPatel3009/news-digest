import type { Article, BriefingCountry, BriefingLanguage, SearchWindowDays, Topic } from '../domain/index';
import { hashUrl } from '../utils/hashUrl';
import { INVALID_REQUEST_MESSAGE, NEWS_LIMIT_MESSAGE, NEWS_UNAVAILABLE_MESSAGE, isProviderLimitMessage } from '../utils/userFacingError';

/**
 * Custom error thrown when the news provider returns a 429 rate limit.
 */
export class RateLimitError extends Error {
  constructor() {
    super(NEWS_LIMIT_MESSAGE);
    this.name = 'RateLimitError';
  }
}

/**
 * Optional filters and cancellation for one news request.
 */
export interface NewsQueryOptions {
  /** Cancels the request when a newer compile starts. */
  signal?: AbortSignal;
  /** Lookback of 1, 3, or 7 days. */
  windowDays?: SearchWindowDays;
  /** News language. */
  language?: BriefingLanguage;
  /** Country filter. */
  country?: BriefingCountry;
}

interface NewsApiArticle {
  url: string;
  title: string;
  description: string | null;
  source: {
    name: string;
  };
  publishedAt: string;
}

/**
 * Fetches one page of articles from the backend API for a given topic.
 * An empty page is an empty array so other topics can still fill the briefing.
 *
 * @param topic - The topic to fetch articles for.
 * @param page - 1-based page to request. Defaults to the first page.
 * @param pageSize - How many stories to ask for from this topic.
 * @param options - Window, language, country, and an abort signal.
 * @returns A promise that resolves to an array of Article objects.
 * @throws {RateLimitError} If the API rate limit is hit.
 * @throws {Error} For other network or API errors. The message is a fixed sentence.
 */
export async function fetchArticles(
  topic: Topic,
  page = 1,
  pageSize = 10,
  options?: NewsQueryOptions,
): Promise<Article[]> {
  const params = new URLSearchParams({
    query: topic.query,
    page: String(page),
    pageSize: String(pageSize),
  });
  if (options?.windowDays) {
    params.set('window', String(options.windowDays));
  }
  if (options?.language) {
    params.set('language', options.language);
  }
  if (options?.country) {
    params.set('country', options.country);
  }
  const url = `/api/news?${params.toString()}`;
  const response = options?.signal
    ? await fetch(url, { signal: options.signal })
    : await fetch(url);

  if (response.status === 429) {
    throw new RateLimitError();
  }

  if (!response.ok) {
    const errorData = (await response.json().catch(() => ({ message: 'Unknown error' }))) as { message?: string };
    const message = errorData.message || response.statusText;
    if (isProviderLimitMessage(message)) {
      throw new RateLimitError();
    }
    if (response.status === 400) {
      throw new Error(INVALID_REQUEST_MESSAGE);
    }
    throw new Error(NEWS_UNAVAILABLE_MESSAGE);
  }

  const data = (await response.json()) as { articles?: NewsApiArticle[] };

  if (!data.articles || data.articles.length === 0) {
    return [];
  }

  return data.articles.map((apiArticle: NewsApiArticle): Article => ({
    id: hashUrl(apiArticle.url),
    title: apiArticle.title,
    description: apiArticle.description || null,
    url: apiArticle.url,
    sourceName: apiArticle.source.name,
    publishedAt: apiArticle.publishedAt,
    topicId: topic.id,
  }));
}
