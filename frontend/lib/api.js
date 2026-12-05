// Cliente HTTP del API. La URL base viene de NEXT_PUBLIC_API_URL (configurada en Vercel).
const BASE = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error ?? `Error ${status}`);
    this.status = status;
    this.details = body?.details;
  }
}

async function request(path, { method = 'GET', body, params } = {}) {
  const url = new URL(`${BASE}/api${path}`);
  for (const [k, v] of Object.entries(params ?? {})) {
    const value = Array.isArray(v) ? v.join(',') : v;
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(k, value);
  }
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export const api = {
  supermarkets: {
    list: () => request('/supermarkets'),
    get: (id) => request(`/supermarkets/${id}`),
    create: (body) => request('/supermarkets', { method: 'POST', body }),
    update: (id, body) => request(`/supermarkets/${id}`, { method: 'PUT', body }),
    remove: (id) => request(`/supermarkets/${id}`, { method: 'DELETE' }),
    catalog: (id, params) => request(`/supermarkets/${id}/catalog`, { params }),
  },
  categories: {
    list: () => request('/categories'),
    create: (body) => request('/categories', { method: 'POST', body }),
    update: (id, body) => request(`/categories/${id}`, { method: 'PUT', body }),
    remove: (id) => request(`/categories/${id}`, { method: 'DELETE' }),
  },
  products: {
    list: (params) => request('/products', { params }),
    get: (id) => request(`/products/${id}`),
    create: (body) => request('/products', { method: 'POST', body }),
    update: (id, body) => request(`/products/${id}`, { method: 'PUT', body }),
    remove: (id) => request(`/products/${id}`, { method: 'DELETE' }),
  },
  priceEntries: {
    list: (params) => request('/price-entries', { params }),
    create: (body) => request('/price-entries', { method: 'POST', body }),
    remove: (id) => request(`/price-entries/${id}`, { method: 'DELETE' }),
  },
  comparisons: {
    compare: (params) => request('/comparisons', { params }),
    recommendations: (params) => request('/comparisons/recommendations', { params }),
  },
  favorites: {
    list: () => request('/favorites'),
    create: (body) => request('/favorites', { method: 'POST', body }),
    remove: (id) => request(`/favorites/${id}`, { method: 'DELETE' }),
  },
};
