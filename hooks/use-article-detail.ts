import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchArticleDetail } from '@/services/articles';
import { getCachedArticleDetail, setCachedArticleDetail } from '@/storage/article-storage';
import type { Article, ArticleDetail } from '@/types/article';

export function useArticleDetail(token?: string | null) {
  const [activeArticle, setActiveArticle] = useState<Article | null>(null);
  const [activeDetail, setActiveDetail] = useState<ArticleDetail | null>(null);
  const detailRequest = useRef<AbortController | null>(null);

  const cancelDetailRequest = useCallback(() => {
    detailRequest.current?.abort();
    detailRequest.current = null;
  }, []);

  const closeArticle = useCallback(() => {
    cancelDetailRequest();
    setActiveArticle(null);
    setActiveDetail(null);
  }, [cancelDetailRequest]);

  useEffect(() => {
    return cancelDetailRequest;
  }, [token, cancelDetailRequest]);

  const openArticle = useCallback(async (article: Article) => {
    cancelDetailRequest();
    setActiveArticle(article);
    setActiveDetail(null);
    const request = new AbortController();
    detailRequest.current = request;
    try {
      const cached = await getCachedArticleDetail(article.id);
      if (detailRequest.current !== request) return;
      if (cached) {
        setActiveDetail(cached);
        return;
      }
      const detail = await fetchArticleDetail(article.id, token, request.signal);
      if (detailRequest.current !== request) return;
      setActiveDetail(detail);
      await setCachedArticleDetail(detail);
    } catch {
      if (detailRequest.current === request) setActiveDetail(null);
    } finally {
      if (detailRequest.current === request) detailRequest.current = null;
    }
  }, [token, cancelDetailRequest]);

  return { activeArticle, activeDetail, sheetVisible: activeArticle !== null, openArticle, closeArticle };
}
