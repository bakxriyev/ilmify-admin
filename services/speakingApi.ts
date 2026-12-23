import api from '@/lib/api';

export type SpeakingGender = 'male' | 'female';
export interface SpeakingSeat { id: number; name: string; photo: string | null; branch: string | null; seconds?: number }
export interface SpeakingRoom { id: string; size: number; live: boolean; endsIn: number | null; people: SpeakingSeat[] }
export interface SpeakingOverview {
  allowed: boolean; on: boolean; online: number; talking: number; waiting: Record<string, number>; reports: number;
  stats: { today: number; month: number; people: number; minutes: number }; rooms: SpeakingRoom[];
}
export interface SpeakingTalk { id: number; size: number; started_at: string; ended_at: string | null; people: SpeakingSeat[] }
export interface SpeakingReport {
  id: number; reason: 'rude' | 'indecent' | 'fake' | 'other'; note: string | null; created_at: string; done_at: string | null;
  student_id: number; student: string; student_photo: string | null; student_phone: string | null; blocked: boolean; total: number; reporter: string;
}
export interface SpeakingPerson {
  id: number; name: string; phone_number: string | null; photo: string | null; branch: string | null; gender: SpeakingGender | null; blocked: boolean;
  talks: number; minutes: number; last_at: string | null; reports: number;
}
export interface Paged<T> { data: T[]; total: number; page: number; pages: number }

export const speakingApi = {
  overview: () => api.get<SpeakingOverview>('/speaking/admin').then((r) => r.data),
  toggle: (on: boolean) => api.patch<SpeakingOverview>('/speaking/admin', { on }).then((r) => r.data),
  closeRoom: (id: string) => api.delete(`/speaking/admin/rooms/${id}`),
  sessions: (page: number) => api.get<Paged<SpeakingTalk>>('/speaking/admin/sessions', { params: { page } }).then((r) => r.data),
  reports: (all: boolean) => api.get<SpeakingReport[]>('/speaking/admin/reports', { params: all ? { all: 1 } : {} }).then((r) => r.data),
  closeReport: (id: number) => api.patch(`/speaking/admin/reports/${id}`),
  people: (p: { page: number; search?: string; blocked?: 1 }) => api.get<Paged<SpeakingPerson>>('/speaking/admin/people', { params: p }).then((r) => r.data),
  edit: (id: number, v: { gender?: SpeakingGender; blocked?: boolean }) =>
    api.patch<{ gender: SpeakingGender | null; blocked: boolean }>(`/speaking/admin/people/${id}`, v).then((r) => r.data),
};
