import api from '@/lib/api';

export type HomeworkMode = 'off' | 'simple' | 'units';

export interface CenterFeatures {
  coins: boolean;
  online_payments: boolean;
  cd_mock: boolean;
  english_ui: boolean;
  /** Speaking rooms are open for this center; `speaking_on` is the center's own switch. */
  speaking: boolean;
  speaking_on: boolean;
  homework_mode: HomeworkMode;
  unit_coins: number;
  unlock_percent: number;
  /** The center's public Instagram name (set on the stories page). */
  instagram?: string | null;
}

export const FEATURE_DEFAULTS: CenterFeatures = {
  coins: false,
  online_payments: true,
  cd_mock: false,
  english_ui: false,
  speaking: false,
  speaking_on: true,
  homework_mode: 'off',
  unit_coins: 100,
  unlock_percent: 60,
};

export interface MarketProduct {
  id: number;
  name: string;
  category: string | null;
  description: string | null;
  image: string | null;
  price: number;
  stock: number;
  active: boolean;
  sort: number;
}

export interface ProductInput {
  name: string;
  category?: string;
  description?: string;
  price: number;
  stock: number;
  active?: boolean;
  image?: File | null;
  remove_image?: boolean;
}

const form = (p: Partial<ProductInput>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(p)) {
    if (v === undefined || v === null) continue;
    if (k === 'image') f.append('image', v as File);
    else f.append(k, String(v));
  }
  return f;
};

export const superApi = {
  features: (centerId: number) => api.get<CenterFeatures>(`/features/centers/${centerId}`).then((r) => r.data),
  setFeatures: (centerId: number, patch: Partial<CenterFeatures>) =>
    api.patch<CenterFeatures>(`/features/centers/${centerId}`, patch).then((r) => r.data),

  products: (centerId: number) => api.get<MarketProduct[]>(`/coins/super/centers/${centerId}/products`).then((r) => r.data),
  createProduct: (centerId: number, p: ProductInput) =>
    api
      .post<MarketProduct>(`/coins/super/centers/${centerId}/products`, form(p), { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data),
  updateProduct: (centerId: number, id: number, p: Partial<ProductInput>) =>
    api
      .patch<MarketProduct>(`/coins/super/centers/${centerId}/products/${id}`, form(p), { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data),
  deleteProduct: (centerId: number, id: number) =>
    api.delete<{ deleted: boolean; hidden?: boolean }>(`/coins/super/centers/${centerId}/products/${id}`).then((r) => r.data),
};

export function apiError(e: unknown, fallback = 'Xatolik yuz berdi'): string {
  const m = (e as { response?: { data?: { message?: unknown } }; message?: string })?.response?.data?.message;
  if (Array.isArray(m)) return m.join(', ');
  if (typeof m === 'string' && m) return m;
  return fallback;
}

export const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'https://api.ilmify-edu.uz';
export const fileUrl = (p?: string | null) => (p ? (/^https?:/.test(p) ? p : `${API_BASE.replace(/\/$/, '')}/${p.replace(/^\//, '')}`) : null);

export const som = (n: number | null | undefined) => `${Math.round(Number(n) || 0).toLocaleString('ru-RU').replace(/,/g, ' ')} so‘m`;
