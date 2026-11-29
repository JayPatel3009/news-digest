import type { Article, Topic } from '../domain/index';
import { hashUrl } from '../utils/hashUrl';
import { NEWS_LIMIT_MESSAGE, isProviderLimitMessage } from '../utils/userFacingError';

/**
 * Custom error thrown when the news provider returns a 429 rate limit.
 */
export class RateLimitError extends Error {
  constructor() {
    super(NEWS_LIMIT_MESSAGE);
    this.name = 'RateLimitError';
  }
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
 * @returns A promise that resolves to an array of Article objects.
 * @throws {RateLimitError} If the API rate limit is hit.
 * @throws {Error} For other network or API errors.
 */
export async function fetchArticles(topic: Topic, page = 1, pageSize = 10): Promise<Article[]> {
  const params = new URLSearchParams({
    query: topic.query,
    page: String(page),
    pageSize: String(pageSize),
  });
  const url = `/api/news?${params.toString()}`;

  const response = await fetch(url);

  if (response.status === 429) {
    throw new RateLimitError();
  }

  if (!response.ok) {
    const errorData = (await response.json().catch(() => ({ message: 'Unknown error' }))) as { message?: string };
    const message = errorData.message || response.statusText;
    if (isProviderLimitMessage(message)) {
      throw new RateLimitError();
    }
    throw new Error(`News request failed: ${message}`);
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
