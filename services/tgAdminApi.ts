import api from '@/lib/api';

/** The center's Telegram bot, as the admin panel sees it (center comes from the admin's token). */
export interface BotStatus {
  configured: boolean;
  active: boolean;
  token_ok: boolean | null;
  token_hint: string | null;
  username: string | null;
  name: string | null;
  link: string | null;
  web_app_url: string;
  server_mode: 'webhook' | 'polling' | 'local';
  webhook: { url: string; set: boolean; pending: number; last_error: string | null; last_error_at: string | null } | null;
  last_update_at: string | null;
  last_error: string | null;
  counts: { students: number; parents: number; teachers: number; chats: number; classes: number; families: number; unread: number };
}

export interface TgChat {
  chat_id: string;
  type: 'private' | 'group';
  title: string;
  username: string | null;
  linked: 'student' | 'parent' | 'teacher' | null;
  person: { id: number; name: string; phone: string | null; photo: string | null } | null;
  group_kind: 'class' | 'family' | 'pending' | null;
  class_group: string | null;
  unread: number;
  /** Messages sent through "Admin bilan yozishish" that no admin has opened yet. */
  support?: number;
  active: boolean;
  last: { text: string; type: string; from_bot: boolean; at: string } | null;
}

export interface TgMessage {
  id: number;
  from_bot: boolean;
  text: string;
  type: string;
  file_name: string | null;
  has_file: boolean;
  sender: string | null;
  at: string;
}

export interface ClassLink {
  chat_id: string;
  title: string;
  kind: 'class' | 'family' | 'pending';
  group_id: number | null;
  group_name: string | null;
  family_kids: number;
  since: string;
}

export interface TgTemplate {
  id: number;
  name: string;
  content: string;
}

export interface Broadcast {
  id: number;
  audience: string;
  group_name: string | null;
  text: string;
  total: number;
  sent: number;
  failed: number;
  status: string;
  at: string;
  done_at: string | null;
}

const d = <T,>(p: Promise<{ data: T }>) => p.then((r) => r.data);

export const tgAdminApi = {
  status: () => d<BotStatus>(api.get('/telegram-bot/me/bot')),
  save: (body: { bot_token?: string; is_active?: boolean }) => d<BotStatus>(api.put('/telegram-bot/me/bot', body)),
  chats: (params: { search?: string; type?: 'private' | 'group' } = {}) => d<TgChat[]>(api.get('/telegram-bot/me/chats', { params })),
  refreshUsernames: () => d<{ checked: number; found: number }>(api.post('/telegram-bot/me/usernames', {}, { timeout: 90_000 })),
  studentChats: (studentId: number | string) =>
    d<Array<{ chat_id: string; kind: 'student' | 'parent'; name: string; username: string | null; active: boolean }>>(api.get(`/telegram-bot/me/students/${studentId}/chats`)),
  messages: (chatId: string, before?: number) =>
    d<TgMessage[]>(api.get(`/telegram-bot/me/chats/${chatId}/messages`, { params: before ? { before } : {} })),
  send: (chatId: string, text: string) => d<TgMessage>(api.post(`/telegram-bot/me/chats/${chatId}/messages`, { text })),
  read: (chatId: string) => d<{ ok: boolean }>(api.post(`/telegram-bot/me/chats/${chatId}/read`)),
  file: (messageId: number) => api.get(`/telegram-bot/me/messages/${messageId}/file`, { responseType: 'blob', timeout: 60_000 }).then((r) => r.data as Blob),
  unread: (after?: number) =>
    d<{ unread: number; last_id: number; fresh: Array<{ id: number; chat_id: string; name: string; kind: string | null; text: string; at: string }> }>(
      api.get('/telegram-bot/me/unread', { params: after ? { after } : {} }),
    ),
  audience: () =>
    d<{ all: number; students: number; parents: number; teachers: number; groups: Array<{ id: number; name: string; students: number; reach: number }> }>(
      api.get('/telegram-bot/me/audience'),
    ),
  broadcast: (body: { audience: string; group_id?: number; chat_ids?: string[]; include_parents?: boolean; text: string; template_id?: number }) =>
    d<{ id: number; total: number }>(api.post('/telegram-bot/me/broadcasts', body)),
  broadcasts: () => d<Broadcast[]>(api.get('/telegram-bot/me/broadcasts')),
  templates: () => d<TgTemplate[]>(api.get('/telegram-bot/me/templates')),
  saveTemplate: (t: { id?: number; name: string; content: string }) =>
    d<TgTemplate[]>(t.id ? api.put(`/telegram-bot/me/templates/${t.id}`, t) : api.post('/telegram-bot/me/templates', t)),
  deleteTemplate: (id: number) => d<TgTemplate[]>(api.delete(`/telegram-bot/me/templates/${id}`)),
  classes: () => d<{ links: ClassLink[]; groups: Array<{ id: number; name: string }> }>(api.get('/telegram-bot/me/classes')),
  linkClass: (chatId: string, groupId: number | null) =>
    d<{ links: ClassLink[]; groups: Array<{ id: number; name: string }> }>(api.put(`/telegram-bot/me/classes/${chatId}`, { group_id: groupId })),
  mockPdf: (bookingId: number) => api.get(`/telegram-bot/me/mock/${bookingId}/pdf`, { responseType: 'blob', timeout: 60_000 }).then((r) => r.data as Blob),
  sendMock: (bookingId: number) => d<{ sent: number }>(api.post(`/telegram-bot/me/mock/${bookingId}/send`)),
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const apiMessage = (e: any, fallback = 'Xatolik yuz berdi') => {
  const m = e?.response?.data?.message ?? e?.message;
  return (Array.isArray(m) ? m[0] : m) || fallback;
};
