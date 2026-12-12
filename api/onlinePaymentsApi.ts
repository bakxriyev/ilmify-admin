import api from '../lib/api';

/** Payment providers a center can connect. Each center uses its own merchant account. */
export type Provider = 'payme' | 'click' | 'uzum' | 'paynet' | 'card';

export interface PaymentMethod {
  id: number;
  provider: Provider;
  title: string;
  enabled: boolean;
  test_mode: boolean;
  config: Record<string, string>;
  /** Which secrets are stored. The values themselves never leave the server. */
  secret_set: Record<string, boolean>;
  /** Webhook URLs to paste into the provider's merchant cabinet. */
  hooks: Record<string, string>;
  sort: number;
}

export interface MethodInput {
  provider?: Provider;
  title?: string;
  enabled?: boolean;
  test_mode?: boolean;
  config?: Record<string, string>;
  /** Only non-empty values replace the stored ones. */
  secret?: Record<string, string>;
}

export type ProofStatus = 'pending' | 'approved' | 'rejected';

export interface PaymentProof {
  id: number;
  student_id: number;
  method_id: number;
  amount: number;
  image: string;
  note: string | null;
  status: ProofStatus;
  reject_reason: string | null;
  created_at: string;
  reviewed_at: string | null;
  student?: { id: number; first_name: string | null; last_name: string | null; phone_number: string | null };
  method?: { title: string; card_number: string | null };
}

export interface OnlineTransaction {
  id: number;
  provider: Provider;
  ext_id: string;
  order_id: number | null;
  amount: number;
  state: number;
  status: 'paid' | 'pending' | 'cancelled' | 'reversed';
  created_at: string;
  performed_at: string | null;
  cancelled_at: string | null;
  student: { id: number; first_name: string | null; last_name: string | null };
}

const base = '/online-payments/admin';

export const onlinePaymentsApi = {
  methods: () => api.get<PaymentMethod[]>(`${base}/methods`).then((r) => r.data),
  createMethod: (body: MethodInput) => api.post<PaymentMethod>(`${base}/methods`, body).then((r) => r.data),
  updateMethod: (id: number, body: MethodInput) => api.patch<PaymentMethod>(`${base}/methods/${id}`, body).then((r) => r.data),
  deleteMethod: (id: number) => api.delete(`${base}/methods/${id}`).then((r) => r.data),

  proofs: (status?: ProofStatus) =>
    api.get<PaymentProof[]>(`${base}/proofs`, { params: status ? { status } : {} }).then((r) => r.data),
  approveProof: (id: number, amount?: number) =>
    api.post<PaymentProof>(`${base}/proofs/${id}/approve`, amount ? { amount } : {}).then((r) => r.data),
  rejectProof: (id: number, reason: string) =>
    api.post<PaymentProof>(`${base}/proofs/${id}/reject`, { reason }).then((r) => r.data),

  transactions: (provider?: Provider) =>
    api.get<OnlineTransaction[]>(`${base}/transactions`, { params: provider ? { provider } : {} }).then((r) => r.data),

  /** Full URL of a stored screenshot. */
  imageUrl: (path: string) => `${String(api.defaults.baseURL || '').replace(/\/$/, '')}/${path.replace(/^\//, '')}`,
};

/** The server's own message, so the admin sees what to fix. */
export function apiError(e: unknown, fallback = 'Xatolik yuz berdi'): string {
  const m = (e as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  if (Array.isArray(m)) return m.join(', ');
  return typeof m === 'string' && m ? m : fallback;
}
