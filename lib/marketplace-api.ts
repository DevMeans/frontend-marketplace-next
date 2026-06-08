import type {
  MarketplaceAuthResponse,
  MarketplaceAuthUser,
  MarketplaceCatalogProduct,
  MarketplaceCatalogResponse,
  MarketplaceCheckoutPayload,
  MarketplaceCheckoutPaymentConfig,
  MarketplaceMyOrderSummary,
  MarketplaceOrderSummary,
  MarketplacePublicStore,
  MarketplaceTrackResponse,
  PublicProductFilters,
} from './types';

const DEFAULT_PUBLIC_API = 'https://backend-modular-production.up.railway.app/api/public';
const PUBLIC_API_BASE = String(process.env.NEXT_PUBLIC_MARKETPLACE_API_URL || DEFAULT_PUBLIC_API)
  .trim()
  .replace(/\/+$/, '');

type RequestConfig = {
  revalidateSeconds?: number;
  cache?: RequestCache;
};

export class ApiRequestError extends Error {
  status: number;
  payload?: unknown;

  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.payload = payload;
  }
}

function toQuery(filters: PublicProductFilters): string {
  const params = new URLSearchParams();
  params.set('skip', String(filters.skip ?? 1));
  params.set('take', String(filters.take ?? 60));

  if (filters.search) params.set('search', filters.search);
  if (filters.categoryId) params.set('categoryId', String(filters.categoryId));
  if (filters.colorId) params.set('colorId', String(filters.colorId));
  if (filters.sizeId) params.set('sizeId', String(filters.sizeId));
  if (filters.inStock !== undefined) params.set('inStock', String(filters.inStock));
  if (filters.allowBackorder !== undefined) params.set('allowBackorder', String(filters.allowBackorder));

  return params.toString();
}

function buildUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${PUBLIC_API_BASE}${normalizedPath}`;
}

async function readResponsePayload(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function messageFromPayload(payload: unknown, fallback: string): string {
  if (typeof payload === 'string' && payload.trim()) {
    return payload.trim();
  }

  if (payload && typeof payload === 'object') {
    const candidate = (payload as { message?: unknown }).message;
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  }

  return fallback;
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
  config: RequestConfig = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }

  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(buildUrl(path), {
    ...init,
    headers,
    cache: config.cache ?? init.cache,
    next: config.revalidateSeconds !== undefined ? { revalidate: config.revalidateSeconds } : (init as { next?: { revalidate?: number } }).next,
  });

  const payload = await readResponsePayload(response);
  if (!response.ok) {
    const fallback = `HTTP ${response.status} en ${path}`;
    const message = messageFromPayload(payload, fallback);
    throw new ApiRequestError(message, response.status, payload);
  }

  return payload as T;
}

function authHeaders(token?: string | null): HeadersInit {
  if (!token) {
    return {};
  }

  return {
    Authorization: `Bearer ${token}`,
  };
}

export async function getProducts(filters: PublicProductFilters = {}): Promise<MarketplaceCatalogResponse> {
  const query = toQuery(filters);
  return requestJson<MarketplaceCatalogResponse>(`/products?${query}`, {}, { revalidateSeconds: 120 });
}

export async function getProductById(id: number): Promise<MarketplaceCatalogProduct> {
  return requestJson<MarketplaceCatalogProduct>(`/products/${id}`, {}, { revalidateSeconds: 120 });
}

export async function getStores(): Promise<MarketplacePublicStore[]> {
  const response = await requestJson<{ data: MarketplacePublicStore[] }>('/stores', {}, { cache: 'no-store' });
  return Array.isArray(response?.data) ? response.data : [];
}

export async function getCheckoutPaymentMethods(): Promise<MarketplaceCheckoutPaymentConfig> {
  const response = await requestJson<{ data: MarketplaceCheckoutPaymentConfig }>(
    '/checkout-payment-methods',
    {},
    { cache: 'no-store' },
  );
  return response?.data ?? {
    enabled: false,
    includeIgv: true,
    igvRate: 0.18,
    methods: [],
  };
}

export async function createMarketplaceOrder(payload: MarketplaceCheckoutPayload): Promise<{
  success: boolean;
  data: { code: string };
  message: string;
}> {
  return requestJson('/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, { cache: 'no-store' });
}

export async function getOrderByCode(code: string): Promise<MarketplaceOrderSummary> {
  const response = await requestJson<{ success: boolean; data: MarketplaceOrderSummary }>(
    `/orders/${encodeURIComponent(code)}`,
    {},
    { cache: 'no-store' },
  );
  return response.data;
}

export async function trackOrder(code: string, phone: string): Promise<MarketplaceTrackResponse> {
  const params = new URLSearchParams({
    code,
    phone,
  });
  const response = await requestJson<{ success: boolean; data: MarketplaceTrackResponse }>(
    `/orders/track?${params.toString()}`,
    {},
    { cache: 'no-store' },
  );
  return response.data;
}

export async function listMyOrders(phone: string, email?: string, take = 20): Promise<MarketplaceMyOrderSummary[]> {
  const params = new URLSearchParams({
    phone,
    take: String(take),
  });
  if (email?.trim()) {
    params.set('email', email.trim());
  }

  const response = await requestJson<{ success: boolean; data: MarketplaceMyOrderSummary[] }>(
    `/orders/my?${params.toString()}`,
    {},
    { cache: 'no-store' },
  );
  return Array.isArray(response?.data) ? response.data : [];
}

export async function listMyOrdersAuthenticated(token: string): Promise<MarketplaceMyOrderSummary[]> {
  const response = await requestJson<{ success: boolean; data: MarketplaceMyOrderSummary[] }>(
    '/orders/my-auth',
    {
      headers: authHeaders(token),
    },
    { cache: 'no-store' },
  );
  return Array.isArray(response?.data) ? response.data : [];
}

export async function loginMarketplaceCustomer(email: string, password: string): Promise<MarketplaceAuthResponse> {
  return requestJson<MarketplaceAuthResponse>(
    '/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    },
    { cache: 'no-store' },
  );
}

export async function registerMarketplaceCustomer(payload: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address?: string;
  password: string;
}): Promise<MarketplaceAuthResponse> {
  return requestJson<MarketplaceAuthResponse>(
    '/auth/register',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    { cache: 'no-store' },
  );
}

export async function getMarketplaceAuthMe(token: string): Promise<MarketplaceAuthUser> {
  const response = await requestJson<{ user: MarketplaceAuthUser }>(
    '/auth/me',
    {
      headers: authHeaders(token),
    },
    { cache: 'no-store' },
  );
  return response.user;
}

export async function updateMarketplaceAuthProfile(
  token: string,
  payload: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    address?: string | null;
  },
): Promise<MarketplaceAuthUser> {
  const response = await requestJson<{ user: MarketplaceAuthUser }>(
    '/auth/profile',
    {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    },
    { cache: 'no-store' },
  );
  return response.user;
}
