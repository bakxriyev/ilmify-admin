import api from '@/lib/api';

export type BookingStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'expired' | 'done' | 'missed';
export interface BookingSettings { enabled: boolean; days_ahead: number; notice_minutes: number; remind_minutes: number; max_active: number }
export interface BookingRule { id: number; days: number[]; start: string; end: string; slot_minutes: number; capacity: number; slots: number }
export interface BookingTeacher { id: number; name: string; photo: string | null; support: boolean; groups: string | null; rules: BookingRule[]; upcoming: number }
export interface Booking {
  id: number; day: string; start: string; end: string; starts_at: string; ends_at: string; past: boolean; topic: string | null; status: BookingStatus;
  reason: string | null; closed_by: string | null; created_at: string;
  student: { id: number; name: string; photo: string | null; groups: string | null };
  teacher: { id: number; name: string; photo: string | null };
}
export interface BookingOverview {
  settings: BookingSettings;
  teachers: BookingTeacher[];
  days_off: { id: number; day: string; reason: string | null; teacher: { id: number; name: string } | null }[];
  bookings: Booking[];
}
export type RuleForm = { teacher_id: number; days: number[]; start: string; end: string; slot_minutes: number; capacity: number };

const d = <T,>(p: Promise<{ data: T }>) => p.then((r) => r.data);

export const supportBookingApi = {
  overview: () => d<BookingOverview>(api.get('/support-booking/admin')),
  save: (v: Partial<BookingSettings>) => d<BookingOverview>(api.patch('/support-booking/admin', v)),
  addRule: (v: RuleForm) => d<BookingOverview>(api.post('/support-booking/admin/rules', v)),
  editRule: (id: number, v: Omit<RuleForm, 'teacher_id'>) => d<BookingOverview>(api.patch(`/support-booking/admin/rules/${id}`, v)),
  removeRule: (id: number) => d<BookingOverview>(api.delete(`/support-booking/admin/rules/${id}`)),
  addDayOff: (v: { day: string; teacher_id?: number; reason?: string }) => d<BookingOverview>(api.post('/support-booking/admin/days-off', v)),
  removeDayOff: (id: number) => d<BookingOverview>(api.delete(`/support-booking/admin/days-off/${id}`)),
  cancel: (id: number, reason: string) => d<BookingOverview>(api.post(`/support-booking/admin/bookings/${id}/cancel`, { reason })),
};
