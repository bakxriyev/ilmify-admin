import api from '@/lib/api';

/* New students: trial lessons the admin books and the group's teacher decides. */

export type TrialStatus = 'pending' | 'accepted' | 'rejected';

export interface Trial {
  id: number;
  status: TrialStatus;
  date: string; // YYYY-MM-DD, the trial lesson day
  time: string | null;
  note: string; // teacher's reason when rejected
  admin_note: string;
  decided_at: string | null;
  decided_by: string;
  student: { id: number; first_name: string; last_name: string; phone_number: string; photo: string | null };
  group: { id: number; name: string; level: string | null; closed: boolean; teacher: string };
  redirect: { id: number; group: string } | null;
  /** The student who brought them. */
  referrer?: { id: number; name: string } | null;
  /** Set when the trial was booked but who brought them could not be written down. */
  referral_error?: string;
  password?: string | null; // only right after a new student was created
  created?: boolean;
}

/** A lead marked "trial lesson" before a group was chosen for it. */
export interface WaitingLead {
  id: number;
  first_name: string;
  last_name: string;
  phone_number: string;
  courses: string | null;
  created_at: string;
  referrer: { id: number; name: string } | null;
}

export interface TrialList {
  status: TrialStatus;
  counts: { pending: number; accepted: number; rejected: number; to_redirect: number; no_group?: number };
  items: Trial[];
  no_group?: WaitingLead[];
}

/** Who goes into the group: a lead, a student, or a new person by name and phone. */
export interface PersonForm { lead_id?: number; student_id?: number; first_name?: string; last_name?: string; phone_number?: string }

const d = <T,>(p: Promise<{ data: T }>) => p.then((r) => r.data);

export const intakeApi = {
  list: (status: TrialStatus, q?: string) => d<TrialList>(api.get('/intake', { params: { status, q: q || undefined } })),
  create: (b: PersonForm & { group_id: number; date: string; note?: string; referrer_id?: number }) => d<Trial>(api.post('/intake', b)),
  /** Into a group: without a trial, or closing the one that waits. */
  enroll: (b: PersonForm & { group_id: number; date?: string }) => d<Trial>(api.post('/intake/enroll', b)),
  redirect: (id: number, b: { group_id: number; date: string; note?: string }) => d<Trial>(api.post(`/intake/${id}/redirect`, b)),
  accept: (id: number, b: { group_id?: number; date?: string } = {}) => d<Trial>(api.post(`/intake/${id}/accept`, b)),
  reject: (id: number, note: string) => d<Trial>(api.post(`/intake/${id}/reject`, { note })),
  cancel: (id: number) => d<{ ok: boolean }>(api.delete(`/intake/${id}`)),
};

/* Center-wide days off and a group's day off with its lesson moved to the end. */
export const dayOffApi = {
  center: (b: { dates: string[]; note?: string; makeup?: boolean; undo?: boolean; group_ids?: number[] }) =>
    d<{ changed: number; groups: { id: number; name: string; days: number; makeup: string[] }[] }>(api.post('/lms/schedule/day-off', b)),
  lesson: (id: number, note?: string) => d<{ makeup: string | null }>(api.post(`/lms/schedule/lessons/${id}/day-off`, { note })),
};

/* Parents' Telegram family groups linked to the center's bot. */
export interface FamilyChat {
  chat_id: string;
  title: string;
  since: string;
  children: { id: number; name: string }[];
}
export const familyApi = {
  list: () => d<FamilyChat[]>(api.get('/telegram-bot/family/list')),
  sendMonthly: () => d<{ reached: number; month: string }>(api.post('/telegram-bot/family/send-monthly')),
};

export const UZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
export const WEEKDAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
export const dayText = (iso: string) => {
  const [y, m, dd] = iso.split('-').map(Number);
  const wd = WEEKDAYS[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()];
  return `${dd}-${UZ_MONTHS[m - 1]}, ${wd.toLowerCase()}`;
};
export const todayIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(new Date());
