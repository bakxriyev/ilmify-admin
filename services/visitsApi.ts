import api from '@/lib/api';

export type VisitRole = 'student' | 'parent' | 'teacher';
export type VisitPlatform = 'all' | 'app' | 'web';

export interface Totals { people: number; app: number; web: number; visits: number; logins: number }
export interface VisitPoint { day: string; people: number; app: number; web: number; visits: number }
export interface VisitSummary {
  from: string; to: string; role: VisitRole; total: number;
  period: Totals; today: Totals; online: number; series: VisitPoint[];
  roles: { role: VisitRole; people: number }[];
}
export interface VisitGroup {
  id: string; name: string; branch: string | null; teacher: string | null;
  total: number; came: number; app: number; web: number; visits: number; last_at: string | null;
}
export interface VisitPerson {
  id: string; first_name: string; last_name: string; phone_number: string | null; photo: string | null;
  visits: number; logins: number; days: number; app: number; web: number;
  last_at: string | null; ever_at: string | null; os: string | null; app_version: string | null; dates: string[];
  groups: { id: number; name: string; branch: string | null }[];
}
export interface VisitPeople {
  data: VisitPerson[]; counts: { all: number; came: number; absent: number }; total: number; page: number; pages: number;
}

type Range = { from: string; to: string; platform: VisitPlatform };
const clean = (o: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== 'all' && v !== null));

export const visitsApi = {
  summary: (p: Range & { role: VisitRole; bucket?: 'day' | 'month' }) =>
    api.get<VisitSummary>('/visits/summary', { params: clean(p) }).then((r) => r.data),
  groups: (p: Range) => api.get<VisitGroup[]>('/visits/groups', { params: clean(p) }).then((r) => r.data),
  people: (p: Range & { role: VisitRole; group_id?: number; status?: 'all' | 'came' | 'absent'; search?: string; page?: number; limit?: number }) =>
    api.get<VisitPeople>('/visits/people', { params: clean(p) }).then((r) => r.data),
};
