import api from '@/lib/api';

/* CD IELTS mock exams: question bank, exam days, bookings, the exam computers, speaking, grading, results. */

export type MockType = 'mcq_single' | 'mcq_multi' | 'tfng' | 'ynng' | 'gap' | 'gap_bank' | 'matching' | 'map' | 'short';
export type MockSkill = 'listening' | 'reading' | 'writing';
export type MockContent = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export interface MockTestRow {
  id: number;
  title: string;
  description: string;
  shared: boolean;
  sessions: number;
  listening_questions: number;
  reading_questions: number;
  writing_tasks: number;
  ready: boolean;
  updated_at: string;
}
export interface MockGroup { id: number; type: MockType; instructions: string; content: MockContent; count: number; from: number; sort: number }
export interface MockPart {
  id: number;
  skill: MockSkill;
  part: number;
  title: string;
  instructions: string;
  passage: string;
  audio: string | null;
  image: string | null;
  min_words: number;
  groups: MockGroup[];
}
export interface MockTest {
  id: number;
  title: string;
  description: string;
  listening_minutes: number;
  review_minutes: number;
  reading_minutes: number;
  writing_minutes: number;
  parts: MockPart[];
  totals: { listening: number; reading: number };
  shared: boolean;
  locked: boolean;
}

export type SessionStatus = 'scheduled' | 'live' | 'finished' | 'cancelled';
export interface MockSession {
  id: number;
  test_id: number | null;
  test_title: string | null;
  title: string;
  starts_at: string;
  seats: number;
  price: number;
  outsiders: boolean;
  is_active: boolean;
  status: SessionStatus;
  started_at: string | null;
  ends_at: string | null;
  results_at: string | null;
  booked?: number;
  waiting?: number;
  admitted?: number;
}
export interface Bands {
  listening_raw: number | null;
  reading_raw: number | null;
  listening: number | null;
  reading: number | null;
  writing: number | null;
  writing_task1: number | null;
  writing_task2: number | null;
  speaking: number | null;
  overall: number | null;
}
export interface MockBooking {
  id: number;
  student_id: number | null;
  name: string;
  phone: string;
  guest: boolean;
  status: 'booked' | 'cancelled';
  paid: boolean;
  seat: number | null;
  test_id: number | null;
  test_title: string | null;
  waiting: boolean;
  admitted: boolean;
  saved_at: string | null;
  answered: number;
  violations: number;
  submitted: boolean;
  writing_checker_id: number | null;
  writing_checker: string | null;
  writing_scored: number;
  speaking_id: number | null;
  speaking_at: string | null;
  result: Bands | null;
}
export interface SessionDetail extends MockSession {
  server_now: string;
  section: 'countdown' | 'listening' | 'reading' | 'writing' | 'finished' | null;
  /** Epoch ms: start and the end of each section (listening includes its review minutes). */
  timeline: { start: number; lEnd: number; rEnd: number; wEnd: number } | null;
  bookings: MockBooking[];
}
export interface SpeakingSlot {
  id: number;
  starts_at: string;
  minutes: number;
  room: string;
  is_active: boolean;
  examiner_id: number | null;
  examiner: string | null;
  speaking_id: number | null;
  booking_id: number | null;
  candidate: string | null;
  session_title: string | null;
  band: number | null;
}
export interface ReviewQueue {
  writing: { booking_id: number; name: string; session: string; date: string; scored: number; done: boolean; checker_id: number | null }[];
  speaking: { id: number; booking_id: number; name: string; session: string; at: string; room: string; band: number | null; done: boolean }[];
}
export interface ResultRow extends Partial<Bands> {
  booking_id: number;
  student_id: number | null;
  name: string;
  phone: string;
  session_id: number;
  session: string;
  date: string;
  results_at: string | null;
  published: boolean;
}
export interface Criteria4 { band: number; feedback: string; [k: string]: number | string }
export interface ExamDetail {
  booking_id: number;
  name: string;
  title: string;
  starts_at: string;
  results_at: string | null;
  published: boolean;
  result: Bands;
  questions: { skill: MockSkill; part: number; n: number; given: string; correct: string; ok: boolean; g: number; text: string; options?: { key: string; text: string }[] }[];
  groups: { skill: MockSkill; part: number; from: number; to: number; type: string; instructions: string; options: { key: string; text: string }[]; image: string | null; word_limit: string }[];
  writing: { task: number; prompt: string; image: string | null; min_words: number; answer: string; words: number; score: { ta: number; cc: number; lr: number; gra: number; band: number; feedback: string } | null }[];
  speaking: { id: number; at: string; score: { fc: number; lr: number; gra: number; p: number; band: number; feedback: string } | null } | null;
  violations?: number;
}
export interface People { students: { id: number; name: string; phone: string }[]; teachers: { id: number; name: string }[] }

const d = <T,>(p: Promise<{ data: T }>) => p.then((r) => r.data);

export const mockApi = {
  tests: () => d<MockTestRow[]>(api.get('/mock/tests')),
  test: (id: number) => d<MockTest>(api.get(`/mock/tests/${id}`)),
  createTest: (b: { title: string; description?: string; shared?: boolean }) => d<MockTest>(api.post('/mock/tests', b)),
  updateTest: (id: number, b: Partial<Pick<MockTest, 'title' | 'description' | 'listening_minutes' | 'review_minutes' | 'reading_minutes' | 'writing_minutes'>>) => d<MockTest>(api.patch(`/mock/tests/${id}`, b)),
  deleteTest: (id: number) => d(api.delete(`/mock/tests/${id}`)),
  copyTest: (id: number) => d<{ id: number }>(api.post(`/mock/tests/${id}/copy`)),
  updatePart: (id: number, b: Partial<Pick<MockPart, 'title' | 'instructions' | 'passage' | 'audio' | 'image' | 'min_words'>>) => d(api.patch(`/mock/parts/${id}`, b)),
  createGroup: (partId: number, b: { type: MockType; instructions: string; content: MockContent }) => d<{ id: number; count: number }>(api.post(`/mock/parts/${partId}/groups`, b)),
  updateGroup: (id: number, b: { type?: MockType; instructions?: string; content?: MockContent }) => d<{ id: number; count: number }>(api.patch(`/mock/groups/${id}`, b)),
  moveGroup: (id: number, dir: -1 | 1) => d(api.post(`/mock/groups/${id}/move`, { dir })),
  deleteGroup: (id: number) => d(api.delete(`/mock/groups/${id}`)),
  upload: (file: File) => {
    const f = new FormData();
    f.append('file', file);
    return d<{ url: string }>(api.post('/mock/media', f, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 300_000 }));
  },

  sessions: (from?: string, to?: string) => d<MockSession[]>(api.get('/mock/sessions', { params: { from, to } })),
  session: (id: number) => d<SessionDetail>(api.get(`/mock/sessions/${id}`)),
  createSession: (b: Partial<MockSession>) => d<SessionDetail>(api.post('/mock/sessions', b)),
  updateSession: (id: number, b: Partial<MockSession>) => d<SessionDetail>(api.patch(`/mock/sessions/${id}`, b)),
  deleteSession: (id: number) => d<{ ok: boolean; cancelled?: boolean }>(api.delete(`/mock/sessions/${id}`)),
  start: (id: number, delay = 15) => d<SessionDetail>(api.post(`/mock/sessions/${id}/start`, { delay })),
  finish: (id: number) => d<SessionDetail>(api.post(`/mock/sessions/${id}/finish`)),
  admit: (id: number, bookingIds?: number[]) => d<{ admitted: number; unpaid: number }>(api.post(`/mock/sessions/${id}/admit`, { booking_ids: bookingIds })),
  addBooking: (id: number, b: { student_id?: number; guest_name?: string; guest_phone?: string; paid?: boolean }) => d<{ id: number }>(api.post(`/mock/sessions/${id}/bookings`, b)),
  assignCheckers: (id: number, teacherIds: number[], all = false) => d<{ assigned: number }>(api.post(`/mock/sessions/${id}/checkers`, { teacher_ids: teacherIds, all })),
  updateBooking: (id: number, b: { paid?: boolean; seat?: number | null; writing_checker_id?: number | null; status?: 'cancelled' }) => d(api.patch(`/mock/bookings/${id}`, b)),
  revoke: (id: number) => d(api.post(`/mock/bookings/${id}/revoke`)),

  slots: (from?: string, to?: string) => d<SpeakingSlot[]>(api.get('/mock/speaking/slots', { params: { from, to } })),
  createSlots: (b: { date: string; from: string; to: string; minutes: number; examiner_id?: number | null; room?: string }) => d<{ created: number }>(api.post('/mock/speaking/slots', b)),
  updateSlot: (id: number, b: { examiner_id?: number | null; is_active?: boolean; room?: string }) => d(api.patch(`/mock/speaking/slots/${id}`, b)),
  deleteSlot: (id: number) => d(api.delete(`/mock/speaking/slots/${id}`)),
  bookSpeaking: (slotId: number, bookingId: number) => d(api.post(`/mock/speaking/slots/${slotId}/book`, { booking_id: bookingId })),
  cancelSpeaking: (id: number) => d(api.delete(`/mock/speaking/${id}`)),

  review: () => d<ReviewQueue>(api.get('/mock/review')),
  scoreWriting: (bookingId: number, b: { task: number; ta: number; cc: number; lr: number; gra: number; feedback?: string }) => d<{ band: number }>(api.post(`/mock/bookings/${bookingId}/writing`, b)),
  scoreSpeaking: (id: number, b: { fc: number; lr: number; gra: number; p: number; feedback?: string }) => d<{ band: number }>(api.post(`/mock/speaking/${id}/score`, b)),
  results: (sessionId?: number, minBand?: number | '') => d<ResultRow[]>(api.get('/mock/results', { params: { session_id: sessionId || undefined, min_band: minBand === '' ? undefined : minBand } })),
  exam: (bookingId: number) => d<ExamDetail>(api.get(`/mock/exam/${bookingId}`)),
  people: (q?: string) => d<People>(api.get('/mock/people', { params: { q } })),
};

export const SKILL_NAME: Record<MockSkill, string> = { listening: 'Listening', reading: 'Reading', writing: 'Writing' };
export const STATUS_NAME: Record<SessionStatus, string> = { scheduled: 'Rejalashtirilgan', live: 'Ketmoqda', finished: 'Tugagan', cancelled: 'Bekor qilingan' };
export const band = (v: number | null | undefined) => (v === null || v === undefined ? '—' : Number(v).toFixed(1));
export const BANDS = [0, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9];

// Browsers ship no Uzbek month names (Chrome prints "M12"), so they are spelled out here.
export const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
export const MONTHS_SHORT = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
export const WEEKDAYS = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];

/** Parts of a moment on the Tashkent wall clock (UTC+5, no DST). */
export function tashkent(iso: string | Date) {
  const t = new Date(new Date(iso).getTime() + 5 * 3600_000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate(), wd: t.getUTCDay(), hh: String(t.getUTCHours()).padStart(2, '0'), mm: String(t.getUTCMinutes()).padStart(2, '0') };
}

/** "2026-12-11T10:00:00Z" -> "11-dek, 15:00" in Tashkent time. */
export function when(iso?: string | null, withDay = true) {
  if (!iso) return '—';
  const t = tashkent(iso);
  const time = `${t.hh}:${t.mm}`;
  return withDay ? `${t.d}-${MONTHS_SHORT[t.m]}, ${time}` : time;
}
/** ISO -> value for <input type="datetime-local"> in Tashkent time. */
export function toLocalInput(iso?: string | null) {
  if (!iso) return '';
  const dt = new Date(new Date(iso).getTime() + 5 * 3600_000);
  return dt.toISOString().slice(0, 16);
}
/** <input type="datetime-local"> value (Tashkent) -> ISO. */
export function fromLocalInput(v: string) {
  return v ? new Date(`${v}:00+05:00`).toISOString() : null;
}
