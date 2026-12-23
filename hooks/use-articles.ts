import { useCallback, useMemo, useState } from 'react';

import { useArticleDetail } from '@/hooks/use-article-detail';
import type { Article, ArticleDetail } from '@/types/article';
import {
  fetchArticlesPage,
  fetchTodayArticles,
} from '@/services/articles';
import {
  clearPaginationState,
  getCachedArticlesByDate,
  getTodayDateString,
  pruneArticleCache,
  setCachedArticlesByDate,
  setPaginationState,
} from '@/storage/article-storage';

type UseArticlesState = {
  articles: Article[];
  isLoading: boolean;
  isRefreshing: boolean;
  isLoadingMore: boolean;
  activeArticle: Article | null;
  activeDetail: ArticleDetail | null;
  sheetVisible: boolean;
  readIds: Record<number, boolean>;
  nextBeforeDate: string | null;
  nextBeforeId: number | null;
  hasMore: boolean;
};

export function useArticles(token?: string | null) {
  const [articles, setArticles] = useState<Article[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const { activeArticle, activeDetail, sheetVisible, openArticle: showDetail, closeArticle } = useArticleDetail(token);
  const [readIds, setReadIds] = useState<Record<number, boolean>>({});
  const [nextBeforeDate, setNextBeforeDate] = useState<string | null>(null);
  const [nextBeforeId, setNextBeforeId] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(false);

  const loadArticles = useCallback(async () => {
    setIsLoading(true);
    try {
      await pruneArticleCache();

      const dateStr = getTodayDateString();
      const cached = await getCachedArticlesByDate(dateStr);

      if (cached) {
        setArticles(cached);
      }

      const response = await fetchTodayArticles(token);

      // NEW Fallback: today empty, auto-load latest data
      if (response.articles.length === 0 && response.has_more && response.next_before_date && response.next_before_id) {
        const fallback = await fetchArticlesPage(
          response.next_before_date,
          response.next_before_id,
          token,
          20
        );
        setArticles(fallback.articles);
        setNextBeforeDate(fallback.next_before_date);
        setNextBeforeId(fallback.next_before_id);
        setHasMore(fallback.has_more);

        await setPaginationState({
          next_before_date: fallback.next_before_date,
          next_before_id: fallback.next_before_id,
          has_more: fallback.has_more,
          updated_at: Date.now(),
        });
        // Cache fallback data under today's key for offline availability
        await setCachedArticlesByDate(dateStr, fallback.articles);
        return;
      }

      // Normal path
      setArticles(response.articles);
      setNextBeforeDate(response.next_before_date);
      setNextBeforeId(response.next_before_id);
      setHasMore(response.has_more);

      await setPaginationState({
        next_before_date: response.next_before_date,
        next_before_id: response.next_before_id,
        has_more: response.has_more,
        updated_at: Date.now(),
      });

      await setCachedArticlesByDate(dateStr, response.articles);
    } catch {
      const cached = await getCachedArticlesByDate(getTodayDateString());
      if (cached) {
        setArticles(cached);
      } else {
        setArticles([]);
      }
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  const loadMoreArticles = useCallback(async () => {
    if (isLoadingMore || !nextBeforeId || !nextBeforeDate || !hasMore) {
      return;
    }

    setIsLoadingMore(true);
    try {
      const response = await fetchArticlesPage(nextBeforeDate, nextBeforeId, token, 20);

      if (response.articles.length === 0) {
        setNextBeforeDate(null);
        setNextBeforeId(null);
        setHasMore(false);
        await setPaginationState({
          next_before_date: null,
          next_before_id: null,
          has_more: false,
          updated_at: Date.now(),
        });
        return;
      }

      setArticles((prev) => [...prev, ...response.articles]);
      setNextBeforeDate(response.next_before_date);
      setNextBeforeId(response.next_before_id);
      setHasMore(response.has_more);

      await setPaginationState({
        next_before_date: response.next_before_date,
        next_before_id: response.next_before_id,
        has_more: response.has_more,
        updated_at: Date.now(),
      });
    } catch {
      // Keep existing list when loading older pages fails.
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, nextBeforeId, nextBeforeDate, hasMore, token]);

  const refreshArticles = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await pruneArticleCache();

      const response = await fetchTodayArticles(token);
      setArticles(response.articles);
      setNextBeforeDate(response.next_before_date);
      setNextBeforeId(response.next_before_id);
      setHasMore(response.has_more);

      await clearPaginationState();
      await setPaginationState({
        next_before_date: response.next_before_date,
        next_before_id: response.next_before_id,
        has_more: response.has_more,
        updated_at: Date.now(),
      });

      await setCachedArticlesByDate(getTodayDateString(), response.articles);
    } catch {
      // Keep existing list when refresh fails.
    } finally {
      setIsRefreshing(false);
    }
  }, [token]);

  const openArticle = useCallback(
    async (article: Article) => {
      setReadIds((prev) => ({ ...prev, [article.id]: true }));
      await showDetail(article);
    },
    [showDetail]
  );

  const markAllRead = useCallback(() => {
    setReadIds((prev) => {
      const next: Record<number, boolean> = { ...prev };
      articles.forEach((article) => {
        next[article.id] = true;
      });
      return next;
    });
  }, [articles]);

  const hasUnread = useMemo(
    () => articles.some((article) => !readIds[article.id]),
    [articles, readIds]
  );

  const state: UseArticlesState = {
    articles,
    isLoading,
    isRefreshing,
    isLoadingMore,
    activeArticle,
    activeDetail,
    sheetVisible,
    readIds,
    nextBeforeDate,
    nextBeforeId,
    hasMore,
  };

  return {
    ...state,
    loadArticles,
    loadMoreArticles,
    refreshArticles,
    openArticle,
    closeArticle,
    markAllRead,
    hasUnread,
    setArticles,
    setReadIds,
  };
}
