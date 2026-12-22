import api from '../lib/api';
import type { Stage } from '@/lib/reminderTemplates';

export interface ReminderConfig {
  enabled: boolean;
  send_telegram: boolean;
  send_sms: boolean;
  sms_template_category: string | null;
  send_times: string;
  due_day: number;
  days_before: number;
  repeat_days: number;
  message_template: string;
  template_before: string;
  template_due: string;
  to_student: boolean;
  to_parents: boolean;
  to_family: boolean;
  to_class: boolean;
  contact_phones: string | null;
}

export interface ReminderDebtor {
  student_id: number;
  first_name: string;
  last_name: string;
  phone: string;
  amount: number;
  days: number;
  stage: Stage;
  vars: Record<string, string>;
  recipients: { student: number; parent: number; family: number };
}

export interface ReminderPreview {
  contacts: string;
  center: string;
  class_chats: number;
  debtors: ReminderDebtor[];
}

export interface ReminderLog {
  id: number;
  student_id: number;
  student_name: string | null;
  telegram_chat_id: string | null;
  telegram_sent: boolean;
  telegram_error: string | null;
  sms_sent: boolean;
  message_text: string;
  createdAt: string;
}

export const autoNotificationApi = {
  getConfig: (centerId: number) => api.get<ReminderConfig>(`/auto-notification/${centerId}/config`).then((r) => r.data),

  updateConfig: (centerId: number, data: Record<string, unknown>) =>
    api.put<ReminderConfig>(`/auto-notification/${centerId}/config`, data).then((r) => r.data),

  preview: (centerId: number) => api.get<ReminderPreview>(`/auto-notification/${centerId}/preview`).then((r) => r.data),

  getLogs: (centerId: number, page = 1, limit = 30) =>
    api.get<{ data: ReminderLog[]; total: number }>(`/auto-notification/${centerId}/logs`, { params: { page, limit } }).then((r) => r.data),

  getStats: (centerId: number) =>
    api.get<{ todayLogs: number; totalSent: number; totalFailed: number; noTelegram: number }>(`/auto-notification/${centerId}/stats`).then((r) => r.data),

  triggerManual: (centerId: number) => api.post<{ message: string }>(`/auto-notification/${centerId}/trigger`, {}, { timeout: 600000 }).then((r) => r.data),
};
