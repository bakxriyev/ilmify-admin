import api from '../lib/api';

export interface CallAccount { connected: boolean; phone?: string; name?: string; username?: string }
export interface CallSettings {
  enabled: boolean;
  run_time: string;
  min_days: number;
  repeat_days: number;
  to_student: boolean;
  to_parents: boolean;
  parallel: number;
  daily_limit: number;
  voice: 'female' | 'male';
  template: string;
}
export interface CallTarget { student_id: number; student_name: string; kind: 'student' | 'parent'; person_name: string; phone: string; message: string }
export interface CallJob { id: number; status: 'running' | 'done' | 'stopped'; source: 'manual' | 'auto'; note: string | null; created_at: string; total: number; answered: number; waiting: number; missed: number }
export interface CallItem { id: number; student_name: string; kind: 'student' | 'parent'; person_name: string; phone: string; status: string; detail: string | null; seconds: number | null; message: string; started_at: string | null }

export interface CallPerson { key: string; kind: 'student' | 'parent'; name: string; phone: string; message: string }
export interface CallChoice { student_id: number; student_name: string; connected: boolean; people: CallPerson[] }

const get = <T>(url: string) => api.get<T>(`/auto-call/${url}`).then((r) => r.data);
const post = <T>(url: string, body: unknown = {}) => api.post<T>(`/auto-call/${url}`, body, { timeout: 120000 }).then((r) => r.data);

export const autoCallApi = {
  account: () => get<CallAccount>('account'),
  sendCode: (body: { api_id: string; api_hash: string; phone: string }) => post<{ sent: boolean }>('account/code', body),
  signIn: (body: { code?: string; password?: string }) => post<CallAccount & { need_password?: boolean }>('account/sign-in', body),
  disconnect: () => api.delete<CallAccount>('/auto-call/account').then((r) => r.data),
  settings: () => get<CallSettings>('settings'),
  save: (body: Partial<CallSettings>) => api.put<CallSettings>('/auto-call/settings', body).then((r) => r.data),
  preview: () => get<{ total: number; targets: CallTarget[] }>('preview'),
  start: () => post<{ job_id: number; total: number }>('start'),
  stop: () => post<{ ok: boolean }>('stop'),
  jobs: () => get<CallJob[]>('jobs'),
  person: (studentId: number) => api.get<CallChoice>(`/auto-call/person/${studentId}`, { timeout: 60000 }).then((r) => r.data),
  callOne: (body: { student_id: number; key: string; message: string }) => post<{ job_id: number }>('call', body),
  items: (id: number) => get<CallItem[]>(`jobs/${id}`),
};
