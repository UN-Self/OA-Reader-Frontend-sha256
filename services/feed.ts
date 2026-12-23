import type { Article } from '@/types/article';
import { authenticatedFetch, buildAuthHeaders, getApiBaseUrl, parseApiErrorMessage } from '@/services/api';

export type FeedItem = Article & {
  topic_tags?: string[] | null;
  deadline_at?: string | null;
  event_start_at?: string | null;
  score: number;
  reason: string;
};

export type FeedResponse = {
  items: FeedItem[];
  has_more: boolean;
};

export type FeedReaction =
  | { action: 'dislike'; polarity: 'negative' }
  | { action: 'like' | 'open' | 'calendar'; polarity: 'positive' };

export const FEED_PAGE_SIZE = 30;
export async function fetchFeed(token: string, offset: number, signal?: AbortSignal): Promise<FeedResponse> {
  if (!token) throw new Error('请先登录');
  const response = await authenticatedFetch(`${getApiBaseUrl()}/feed?limit=${FEED_PAGE_SIZE}&offset=${offset}`, {
    headers: buildAuthHeaders(token),
    signal,
  });
  if (!response.ok) {
    throw new Error(await parseApiErrorMessage(response, '推荐加载'));
  }
  const data = (await response.json()) as FeedResponse;
  if (!Array.isArray(data?.items) || typeof data.has_more !== 'boolean') {
    throw new Error('推荐响应格式不正确');
  }
  return data;
}

export async function reactToFeedItem(token: string, id: number, reaction: FeedReaction, signal?: AbortSignal) {
  if (!token) throw new Error('请先登录');
  const response = await authenticatedFetch(`${getApiBaseUrl()}/feed/${id}/react`, {
    method: 'POST',
    headers: { ...buildAuthHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify(reaction),
    signal,
  });
  if (!response.ok) {
    throw new Error(await parseApiErrorMessage(response, '反馈提交'));
  }
}
