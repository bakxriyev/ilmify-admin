import api from '@/lib/api';
import type { Branch, BranchContext } from '@/lib/branch';

export interface BranchInput {
  name?: string;
  location?: string | null;
  phone?: string | null;
  is_main?: boolean;
}

export interface BranchSummaryRow {
  id: number;
  name: string;
  is_main: boolean;
  active_students: number;
  students: number;
  teachers: number;
  groups: number;
  revenue: number;
  expenses: number;
}

/** The switcher and summary always ask about the whole center, whatever branch is selected. */
const whole = { headers: { 'x-branch-id': '' } };

export const branchesApi = {
  context: () => api.get<BranchContext>('/branches/context', whole).then((r) => r.data),
  list: () => api.get<Branch[]>('/branches', whole).then((r) => r.data.map((b) => ({ ...b, id: Number(b.id) }))),
  summary: (month?: number, year?: number) =>
    api
      .get<{ month: number; year: number; branches: BranchSummaryRow[] }>('/branches/summary', { ...whole, params: { month, year } })
      .then((r) => r.data),
  create: (dto: BranchInput) => api.post<Branch>('/branches', dto, whole).then((r) => r.data),
  update: (id: number, dto: BranchInput) => api.patch<Branch>(`/branches/${id}`, dto, whole).then((r) => r.data),
  remove: (id: number, moveTo?: number) =>
    api.delete(`/branches/${id}`, { ...whole, params: moveTo ? { move_to: moveTo } : undefined }).then((r) => r.data),
};
