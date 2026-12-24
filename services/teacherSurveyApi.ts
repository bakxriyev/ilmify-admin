import api from '@/lib/api';

export type TeacherRole = 'main' | 'support';
export interface SurveyOverview {
  enabled: boolean;
  coins: number;
  coins_on: boolean;
  can_edit: boolean;
  min_votes: number;
  /** The questionnaire now running or the next one. Dates are local: YYYY-MM-DDTHH:mm. */
  round: { id: number; year: number; month: number; starts_at: string; ends_at: string; started: boolean; in_window: boolean; people: number; bot: number; expected: number };
  next: { starts_at: string; ends_at: string };
  /** The running questionnaire (live) and every closed one, newest first. */
  rounds: { id: number; year: number; month: number; live: boolean; people: number }[];
}
export interface SurveyComment { id: string; text: string; hidden: boolean }
export interface SurveyTeacher {
  teacher_id: number; role: TeacherRole; first_name: string; last_name: string; photo: string | null; votes: number;
  enough: boolean; avg: number | null; place: number | null; dist: number[] | null; comments: SurveyComment[];
}
export interface SurveySave { enabled?: boolean; coins?: number; starts_at?: string; ends_at?: string; repeat?: boolean }

export const teacherSurveyApi = {
  overview: () => api.get<SurveyOverview>('/teacher-survey/admin').then((r) => r.data),
  save: (v: SurveySave) => api.patch<SurveyOverview>('/teacher-survey/admin', v).then((r) => r.data),
  start: () => api.post<SurveyOverview>('/teacher-survey/admin/start').then((r) => r.data),
  finish: () => api.post<SurveyOverview>('/teacher-survey/admin/finish').then((r) => r.data),
  results: (id: number) => api.get<{ teachers: SurveyTeacher[] }>(`/teacher-survey/admin/rounds/${id}`).then((r) => r.data.teachers),
  hide: (id: string, hidden: boolean) => api.patch(`/teacher-survey/admin/comments/${id}`, { hidden }),
};
