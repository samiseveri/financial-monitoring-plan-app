const BASE = '/api/v1';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });

  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = await res.json();
      message = body.message ?? body.error ?? message;
      if (Array.isArray(message)) message = message.join(', ');
    } catch {
      // ignore
    }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export type SearchHit = {
  providerSymbol: string;
  name: string;
  isin: string | null;
  type: string;
  currency: string;
  exchangeCode: string;
  country: string | null;
  label: string;
};

export const api = {
  register: (email: string, password: string) =>
    request<{ user: { id: string; email: string } }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  login: (email: string, password: string) =>
    request<{ user: { id: string; email: string } }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logout: () => request<{ ok: boolean }>('/auth/logout', { method: 'POST' }),

  me: () =>
    request<{
      id: string;
      email: string;
      preferences: {
        baseCurrency: string;
        timezone: string;
        theme: string;
        notificationEmail?: string;
        emailEnabled?: boolean;
      };
    }>('/users/me'),

  updatePreferences: (data: Record<string, unknown>) =>
    request('/users/me/preferences', { method: 'PATCH', body: JSON.stringify(data) }),

  searchInstruments: (q: string) =>
    request<SearchHit[]>(`/instruments/search?q=${encodeURIComponent(q)}`),

  resolveInstrument: (hit: SearchHit) =>
    request<{ id: string }>('/instruments/resolve', {
      method: 'POST',
      body: JSON.stringify({
        providerSymbol: hit.providerSymbol,
        name: hit.name,
        type: hit.type,
        currency: hit.currency,
        exchangeCode: hit.exchangeCode,
        isin: hit.isin ?? undefined,
        country: hit.country ?? undefined,
      }),
    }),

  getInstrument: (id: string) => request<Record<string, unknown>>(`/instruments/${id}`),

  getBars: (id: string, range: string) =>
    request<Array<{ date: string; close: string }>>(`/instruments/${id}/bars?range=${range}`),

  getPeriods: (id: string) =>
    request<Record<string, { pct: string; abs: string } | null>>(`/instruments/${id}/periods`),

  getComposition: (id: string) =>
    request<{
      status: string;
      asOf: string | null;
      holdings: Array<{ name: string; ticker: string | null; weightPct: string | null }>;
      message: string | null;
    }>(`/instruments/${id}/composition`),

  watchlist: () => request<Array<Record<string, unknown>>>('/watchlist'),
  addWatchlist: (body: Record<string, unknown> | SearchHit) => {
    const payload =
      'providerSymbol' in body && 'label' in body
        ? {
            providerSymbol: body.providerSymbol,
            name: body.name,
            type: body.type,
            currency: body.currency,
            exchangeCode: body.exchangeCode,
            isin: body.isin,
            country: body.country,
          }
        : body;
    return request('/watchlist', { method: 'POST', body: JSON.stringify(payload) });
  },
  removeWatchlist: (instrumentId: string) =>
    request(`/watchlist/${instrumentId}`, { method: 'DELETE' }),

  holdings: () =>
    request<{
      holdings: Array<Record<string, unknown>>;
      summary: Record<string, string>;
    }>('/portfolio/holdings'),
  transactions: () => request<Array<Record<string, unknown>>>('/portfolio/transactions'),
  addTransaction: (body: Record<string, unknown>) =>
    request('/portfolio/transactions', { method: 'POST', body: JSON.stringify(body) }),
  deleteTransaction: (id: string) =>
    request(`/portfolio/transactions/${id}`, { method: 'DELETE' }),

  dashboard: () => request<Record<string, unknown>>('/dashboard'),

  alerts: () => request<Array<Record<string, unknown>>>('/alerts'),
  createAlert: (body: Record<string, unknown>) =>
    request('/alerts', { method: 'POST', body: JSON.stringify(body) }),
  updateAlert: (id: string, body: Record<string, unknown>) =>
    request(`/alerts/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteAlert: (id: string) => request(`/alerts/${id}`, { method: 'DELETE' }),

  notifications: () => request<Array<Record<string, unknown>>>('/notifications'),
  unreadCount: () => request<{ count: number }>('/notifications/unread-count'),
  markNotificationsRead: () => request('/notifications/read', { method: 'POST' }),

  reportsTree: (year: string) => request<Record<string, unknown>>(`/reports/tree?year=${year}`),
  reportsList: (type?: string) =>
    request<Array<Record<string, unknown>>>(`/reports${type ? `?type=${type}` : ''}`),
  getReport: (id: string) => request<Record<string, unknown>>(`/reports/${id}`),
  generateReport: (type: string) =>
    request(`/reports/generate?type=${type}`, { method: 'POST' }),
};
