import api from '@/lib/api';

export type RewardType = 'discount' | 'coins' | 'gift';
export type ReferralStage = 'new' | 'contacted' | 'trial' | 'studying' | 'left' | 'declined';

export interface ReferralSettings {
  enabled: boolean;
  type: RewardType;
  percent: number;
  months: number;
  /** The most a month's fee may go down by when several friends came. */
  max_percent: number;
  coins: number;
  gift: string | null;
  note: string | null;
}
export interface ReferralReward {
  type: RewardType;
  state: 'given' | 'pending' | 'cancelled';
  percent: number | null;
  months: number | null;
  coins: number | null;
  gift: string | null;
  at: string | null;
  when: { year: number; month: number }[];
}
export interface ReferralItem {
  id: number;
  name: string;
  stage: ReferralStage;
  group: string | null;
  created_at: string;
  stage_at: string;
  trial_at: string | null;
  started_at: string | null;
  reward: ReferralReward | null;
  phone: string | null;
  reason: string | null;
  via: 'link' | 'admin';
  lead_id: number | null;
  student_id: number | null;
}
export interface Referrer { id: number; name: string; photo: string | null; phone: string | null }
export interface ReferralOverview {
  settings: ReferralSettings;
  coins_on: boolean;
  counts: Record<ReferralStage, number> & { total: number; gifts: number };
  top: { id: number; name: string; photo: string | null; total: number; started: number }[];
  items: (ReferralItem & { referrer: Referrer })[];
}
export interface StudentReferral {
  enabled: boolean;
  invited_by: (ReferralItem & { referrer: Referrer }) | null;
  code: string | null;
  link: string | null;
  items: ReferralItem[];
  discounts: { year: number; month: number; percent: number }[];
  stats: { total: number; waiting: number; trial: number; started: number; declined: number; coins: number };
}
export type RewardForm = { type: RewardType; percent?: number; months?: number; coins?: number; gift?: string };

const d = <T,>(p: Promise<{ data: T }>) => p.then((r) => r.data);

export const referralsApi = {
  overview: () => d<ReferralOverview>(api.get('/referrals/admin')),
  save: (v: Partial<ReferralSettings>) => d<ReferralOverview>(api.patch('/referrals/admin', v)),
  student: (id: number) => d<StudentReferral>(api.get(`/referrals/admin/student/${id}`)),
  attach: (b: { lead_id?: number; student_id?: number; referrer_id: number; /** Corrects this earlier record. */ instead_of?: number }) => d<unknown>(api.post('/referrals/admin/attach', b)),
  detach: (id: number) => d<unknown>(api.delete(`/referrals/admin/${id}`)),
  setReward: (id: number, b: RewardForm) => d<unknown>(api.post(`/referrals/admin/${id}/reward`, b)),
  cancelReward: (id: number) => d<unknown>(api.delete(`/referrals/admin/${id}/reward`)),
  handOver: (id: number) => d<unknown>(api.post(`/referrals/admin/${id}/hand-over`)),
};
