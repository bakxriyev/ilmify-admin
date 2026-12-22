import api from '@/lib/api';
import type { CenterFeatures } from './superApi';

export type TaskType =
  | 'mcq_single' | 'mcq_multi' | 'tfng' | 'gap_fill' | 'short_answer' | 'drag_words'
  | 'matching' | 'ordering' | 'image_label' | 'writing' | 'speaking';
export type Skill = 'reading' | 'listening' | 'writing' | 'speaking' | 'grammar' | 'vocabulary';
export type Theme = 'green' | 'purple' | 'navy' | 'brown' | 'orange' | 'teal' | 'red' | 'blue';
export type DayType = 'lesson' | 'holiday' | 'exam' | 'revision';

export interface Level { id: number; name: string; sort: number; units: number }
export interface Unit {
  id: number;
  level_id: number | null;
  code: string;
  title: string;
  subtitle: string;
  theme: Theme;
  cover: string | null;
  video_url: string | null;
  video_title: string | null;
  film_url: string | null;
  film_title: string | null;
  sort: number;
  counts?: { words: number; exercises: number; tasks: number; lessons: number };
}
export interface Word { id: number; word: string; translation: string; definition: string; example: string; image: string | null; sort: number }
export interface Task {
  id: number;
  exercise_id: number;
  type: TaskType;
  type_label: string;
  title: string;
  instructions: string;
  content: TaskContent;
  q_count: number;
  sort: number;
}
// Content shapes per type; kept loose here, the server validates.
export type TaskContent = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export interface Exercise {
  id: number;
  unit_id: number;
  title: string;
  instructions: string;
  skill: Skill;
  passage: string;
  audio: string | null;
  image: string | null;
  sort: number;
  tasks: Task[];
}
export interface UnitFull extends Unit {
  words: Word[];
  exercises: Exercise[];
  lessons: { id: number; date: string; group_id: number; group_name: string }[];
}

export interface Lesson {
  id: number;
  date: string;
  start_time: string | null;
  end_time: string | null;
  day_type: DayType;
  note: string | null;
  unit: { id: number; code: string; title: string; theme: Theme } | null;
  attendance: number;
  homework: number;
}
export interface ScheduleMonth {
  group: { id: number; name: string };
  month: string;
  homework_mode: CenterFeatures['homework_mode'];
  counts: Record<DayType, number>;
  lessons: Lesson[];
}

export interface MarksGrid {
  group: { id: number; name: string };
  month: string;
  mode: CenterFeatures['homework_mode'];
  unlock_percent: number;
  lessons: { id: number; date: string; day_type: DayType; unit: { id: number; code: string; title: string } | null; future: boolean }[];
  rows: {
    student: { id: number; first_name: string; last_name: string; photo: string | null };
    cells: { lesson_id: number; present: boolean | null; hw?: number | null }[];
    avg: number | null;
  }[];
}

export interface Review {
  student: { id: number; first_name: string; last_name: string; photo: string | null };
  group: { id: number; name: string };
  unit: { id: number; code: string; title: string };
  exercise_title: string;
  task: { id: number; type: 'writing' | 'speaking'; title: string; prompt: string; min_words: number };
  answer: { text?: string; words?: number; audio?: string; seconds?: number };
  submitted_at: string;
}

const d = <T,>(p: Promise<{ data: T }>) => p.then((r) => r.data);

export const lmsApi = {
  features: () => d<CenterFeatures>(api.get('/features/me')),
  tuning: (p: Partial<Pick<CenterFeatures, 'unit_coins' | 'unlock_percent'>>) => d<CenterFeatures>(api.patch('/features/me/tuning', p)),

  levels: () => d<{ levels: Level[]; unassigned: number }>(api.get('/lms/levels')),
  createLevel: (name: string) => d<Level>(api.post('/lms/levels', { name })),
  updateLevel: (id: number, name: string) => d<Level>(api.patch(`/lms/levels/${id}`, { name })),
  deleteLevel: (id: number) => d(api.delete(`/lms/levels/${id}`)),

  units: (levelId?: number | 'none') => d<Unit[]>(api.get('/lms/units', { params: levelId ? { level_id: levelId } : {} })),
  unit: (id: number) => d<UnitFull>(api.get(`/lms/units/${id}/full`)),
  createUnit: (b: Partial<Unit>) => d<Unit>(api.post('/lms/units', b)),
  updateUnit: (id: number, b: Partial<Unit>) => d<Unit>(api.patch(`/lms/units/${id}`, b)),
  deleteUnit: (id: number, force = false) => d(api.delete(`/lms/units/${id}`, { params: force ? { force: 1 } : {} })),
  duplicateUnit: (id: number) => d<Unit>(api.post(`/lms/units/${id}/duplicate`)),
  reorder: (kind: 'units' | 'words' | 'exercises' | 'tasks', ids: number[]) => d(api.post(`/lms/reorder/${kind}`, { ids })),

  addWords: (unitId: number, b: Partial<Word> | { bulk: string }) => d<Word[]>(api.post(`/lms/units/${unitId}/words`, b)),
  updateWord: (id: number, b: Partial<Word>) => d<Word>(api.patch(`/lms/words/${id}`, b)),
  deleteWord: (id: number) => d(api.delete(`/lms/words/${id}`)),

  createExercise: (unitId: number, b: Partial<Exercise>) => d<Exercise>(api.post(`/lms/units/${unitId}/exercises`, b)),
  updateExercise: (id: number, b: Partial<Exercise>) => d<Exercise>(api.patch(`/lms/exercises/${id}`, b)),
  deleteExercise: (id: number, force = false) => d(api.delete(`/lms/exercises/${id}`, { params: force ? { force: 1 } : {} })),

  createTask: (exerciseId: number, b: { type: TaskType; title?: string; instructions?: string; content: TaskContent }) => d<Task>(api.post(`/lms/exercises/${exerciseId}/tasks`, b)),
  updateTask: (id: number, b: { type?: TaskType; title?: string; instructions?: string; content?: TaskContent }) => d<Task>(api.patch(`/lms/tasks/${id}`, b)),
  deleteTask: (id: number, force = false) => d(api.delete(`/lms/tasks/${id}`, { params: force ? { force: 1 } : {} })),

  upload: (file: File) => {
    const f = new FormData();
    f.append('file', file);
    return d<{ url: string; type: string; size: number; name: string }>(api.post('/lms/media', f, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120_000 }));
  },

  schedule: (groupId: number, month: string) => d<ScheduleMonth>(api.get(`/lms/schedule/groups/${groupId}`, { params: { month } })),
  updateLesson: (id: number, b: { day_type?: DayType; lms_unit_id?: number | null; note?: string; date?: string; start_time?: string; end_time?: string }) => d<Lesson>(api.patch(`/lms/schedule/lessons/${id}`, b)),
  bulkLessons: (ids: number[], b: { day_type?: DayType; note?: string; lms_unit_id?: number | null }) => d<Lesson[]>(api.post('/lms/schedule/bulk', { ids, ...b })),
  addLesson: (groupId: number, b: { date: string; day_type?: DayType; lms_unit_id?: number | null; note?: string; start_time?: string; end_time?: string }) => d<Lesson>(api.post(`/lms/schedule/groups/${groupId}/lessons`, b)),
  removeLesson: (id: number) => d(api.delete(`/lms/schedule/lessons/${id}`)),
  autoUnits: (groupId: number, b: { level_id?: number; unit_ids?: number[]; from: string; overwrite?: boolean }) => d<{ assigned: number; units: number }>(api.post(`/lms/schedule/groups/${groupId}/auto-units`, b)),

  marks: (groupId: number, month: string) => d<MarksGrid>(api.get(`/lms/marks/groups/${groupId}`, { params: { month } })),
  reviews: (groupId?: number) => d<Review[]>(api.get('/lms/reviews', { params: groupId ? { group_id: groupId } : {} })),
  review: (b: { task_id: number; student_id: number; score: number; feedback?: string }) => d(api.post('/lms/reviews', b)),
};

/* ---------------------------------------------------------------- coins */
export interface CoinOrder {
  id: number;
  student_id: number;
  product_id: number;
  product_name: string;
  price: number;
  status: 'pending' | 'delivered' | 'cancelled';
  note: string | null;
  created_at: string;
  handled_at: string | null;
  image?: string | null;
  student?: { id: number; first_name: string; last_name: string; phone_number: string };
}
/** A product as multipart form data (the picture goes as a file). */
function productForm(p: Partial<import('./superApi').ProductInput>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(p)) {
    if (v === undefined || v === null) continue;
    if (k === 'image') f.append('image', v as File);
    else f.append(k, String(v));
  }
  return f;
}
export const coinsApi = {
  orders: (status?: CoinOrder['status']) => d<CoinOrder[]>(api.get('/coins/admin/orders', { params: status ? { status } : {} })),
  deliver: (id: number) => d<CoinOrder>(api.post(`/coins/admin/orders/${id}/deliver`)),
  cancel: (id: number, reason: string) => d<CoinOrder>(api.post(`/coins/admin/orders/${id}/cancel`, { reason })),
  products: () => d<import('./superApi').MarketProduct[]>(api.get('/coins/admin/products')),
  createProduct: (p: import('./superApi').ProductInput) =>
    d<import('./superApi').MarketProduct>(api.post('/coins/admin/products', productForm(p), { headers: { 'Content-Type': 'multipart/form-data' } })),
  updateProduct: (id: number, p: Partial<import('./superApi').ProductInput>) =>
    d<import('./superApi').MarketProduct>(api.patch(`/coins/admin/products/${id}`, productForm(p), { headers: { 'Content-Type': 'multipart/form-data' } })),
  deleteProduct: (id: number) => d<{ deleted: boolean; hidden?: boolean }>(api.delete(`/coins/admin/products/${id}`)),
  grant: (student_id: number, amount: number, reason: string) => d<{ balance: number }>(api.post('/coins/grant', { student_id, amount, reason })),
  leaderboard: (scope: 'branch' | 'group', groupId?: number) =>
    d<{ rank: number; student_id: number; name: string; image: string | null; coins: number }[]>(api.get('/coins/leaderboard', { params: { scope, group_id: groupId } })),
};

/* ------------------------------------------------------ homework (simple) */
export interface Attachment { name: string; url: string; type: string; size: number }
export interface HwSubmission {
  id: number;
  assignment_id: number;
  student_id: number;
  text: string;
  attachments: Attachment[];
  status: 'submitted' | 'reviewed' | 'returned';
  grade: number | null;
  feedback: string | null;
  submitted_at: string;
  reviewed_at: string | null;
}
export interface HwAssignment {
  id: number;
  group_id: number;
  lesson_id: number | null;
  title: string;
  body: string;
  attachments: Attachment[];
  due_at: string | null;
  created_at: string;
  lesson_date?: string;
  group_name?: string;
  teacher?: string | null;
  stats?: { submitted: number; reviewed: number; students: number };
  students?: { student: { id: number; first_name: string; last_name: string; photo: string | null }; submission: HwSubmission | null }[];
}
export const homeworkApi = {
  byGroup: (groupId: number) => d<HwAssignment[]>(api.get(`/homework/groups/${groupId}`)),
  detail: (id: number) => d<HwAssignment>(api.get(`/homework/${id}`)),
  inbox: () => d<(HwSubmission & { assignment_title: string; group_name: string; student: { id: number; first_name: string; last_name: string } })[]>(api.get('/homework/inbox')),
  create: (b: { lesson_id: number; title: string; body?: string; due_at?: string; files?: File[] }) => {
    const f = new FormData();
    f.append('lesson_id', String(b.lesson_id));
    f.append('title', b.title);
    if (b.body) f.append('body', b.body);
    if (b.due_at) f.append('due_at', b.due_at);
    for (const file of b.files || []) f.append('files', file);
    return d<HwAssignment>(api.post('/homework', f, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120_000 }));
  },
  update: (id: number, b: { title?: string; body?: string; due_at?: string | null; files?: File[]; remove_files?: string[] }) => {
    const f = new FormData();
    if (b.title !== undefined) f.append('title', b.title);
    if (b.body !== undefined) f.append('body', b.body);
    if (b.due_at !== undefined) f.append('due_at', b.due_at || '');
    if (b.remove_files?.length) f.append('remove_files', JSON.stringify(b.remove_files));
    for (const file of b.files || []) f.append('files', file);
    return d<HwAssignment>(api.patch(`/homework/${id}`, f, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120_000 }));
  },
  remove: (id: number, force = false) => d(api.delete(`/homework/${id}`, { params: force ? { force: 1 } : {} })),
  review: (sid: number, b: { status: 'reviewed' | 'returned'; grade?: number; feedback?: string }) => d<HwSubmission>(api.post(`/homework/submissions/${sid}/review`, b)),
};

export const SKILL_LABEL: Record<Skill, string> = {
  reading: 'Reading',
  listening: 'Listening',
  writing: 'Writing',
  speaking: 'Speaking',
  grammar: 'Grammar',
  vocabulary: 'Vocabulary',
};

export const DAY_LABEL: Record<DayType, string> = {
  lesson: 'Dars',
  holiday: 'Dam olish',
  exam: 'Imtihon',
  revision: 'Takrorlash',
};

/** Unit colours, as in the student app. */
export const THEME_BG: Record<Theme, string> = {
  green: '#1f9d6b',
  purple: '#7a4fd6',
  navy: '#22346b',
  brown: '#8a5a3c',
  orange: '#e07a1f',
  teal: '#138a8a',
  red: '#d6453d',
  blue: '#2f6fe0',
};
