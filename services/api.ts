const PROD_API_BASE_URL = 'https://oa-reader-backend.unself.cn/api';

export function getApiBaseUrl() {
  return process.env.EXPO_PUBLIC_API_BASE_URL || PROD_API_BASE_URL;
}

export function buildAuthHeaders(token?: string | null) {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function parseApiErrorMessage(response: Response, fallbackLabel: string): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.error === 'string' && data.error) {
      return data.error;
    }
  } catch {
    // 非 JSON 错误响应只显示状态码。
  }
  return `${fallbackLabel} request failed with status ${response.status}`;
}

export async function authenticatedFetch(url: string, options?: RequestInit): Promise<Response> {
  const response = await fetch(url, options);
  if (response.status === 401) {
    const { clearAuthToken } = await import('@/hooks/use-auth-token');
    await clearAuthToken();
    throw new Error('登录已过期，请重新登录');
  }
  return response;
}
