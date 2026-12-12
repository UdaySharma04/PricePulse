import type {
  CompetitorComparison,
  DashboardData,
  Product,
  Recommendation,
  SimulationResult,
} from './types';

const API_ROOT = (import.meta as any).env?.VITE_API_URL
  ? String((import.meta as any).env.VITE_API_URL).replace(/\/$/, '')
  : '';
const BASE = `${API_ROOT}/api`;

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'API request failed');
  }
  return res.json();
}

export const api = {
  getDashboard: () => request<DashboardData>('/dashboard'),

  getProducts: (search?: string, category?: string) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (category && category !== 'All') params.set('category', category);
    const qs = params.toString();
    return request<{ products: Product[] }>(`/products${qs ? `?${qs}` : ''}`);
  },

  getProductDetail: (sku: string) =>
    request<{
      product: Product;
      sales_history: { month: string; units_sold: number; price_inr: number }[];
      competitors: any[];
      recommendation: Recommendation;
    }>(`/products/${encodeURIComponent(sku)}`),

  createProduct: (data: Partial<Product>) =>
    request<{ status: string; sku: string }>('/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),

  updateProduct: (sku: string, data: Partial<Product>) =>
    request<{ status: string; sku: string }>(`/products/${encodeURIComponent(sku)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),

  deleteProduct: (sku: string) =>
    request<{ status: string; sku: string }>(`/products/${encodeURIComponent(sku)}`, {
      method: 'DELETE',
    }),

  importProductsCsv: async (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<{ status: string; imported_count: number; matched_count: number }>(
      '/products/import-csv',
      { method: 'POST', body: form }
    );
  },

  getCompetitors: () => request<{ comparisons: CompetitorComparison[] }>('/competitors'),

  importCompetitorsCsv: async (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<{ status: string; imported_count: number; matched_count: number }>(
      '/competitors/import-csv',
      { method: 'POST', body: form }
    );
  },

  updateMatchStatus: (matchId: number, status: 'confirmed' | 'rejected' | 'auto_matched') =>
    request<{ status: string }>(`/competitors/match/${matchId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }),

  rematchAll: () => request<{ status: string; matched_count: number }>('/competitors/rematch', { method: 'POST' }),

  getRecommendations: (action?: string) =>
    request<{ recommendations: Recommendation[] }>(
      `/recommendations${action && action !== 'ALL' ? `?action=${action}` : ''}`
    ),

  decideRecommendation: (sku: string, status: 'accepted' | 'rejected' | 'pending') =>
    request<{ status: string; sku: string; applied_price: number }>(
      `/recommendations/${encodeURIComponent(sku)}/decide`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      }
    ),

  simulatePrice: (sku: string, test_price_inr: number, demand_change_pct?: number) =>
    request<SimulationResult>('/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sku, test_price_inr, demand_change_pct }),
    }),

  resetDemo: () => request<{ status: string }>('/demo/reset', { method: 'POST' }),
};

