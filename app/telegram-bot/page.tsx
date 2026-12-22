'use client';

import { Suspense, memo, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowLeft, AtSign, Ban, Check, CheckCheck, CheckSquare, Download, FileText, Image as ImageIcon, LayoutTemplate, Loader2, Megaphone, Mic, Phone, RefreshCw, Search, SendHorizonal, UserRound, Users, Video, X } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import Sender from '@/components/telegram/Sender';
import { STARTER_TEMPLATES } from '@/lib/tgStarters';
import { tgAdminApi, apiMessage, type TgChat, type TgMessage, type TgTemplate } from '@/services/tgAdminApi';
import { cn } from '@/lib/utils';

/* Telegram's own palette for avatars and the chat surface. */
const AVATAR = ['#e17076', '#7bc862', '#65aadd', '#a695e7', '#ee7aae', '#6ec9cb', '#faa774'];
const hue = (id: string) => AVATAR[Math.abs([...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)) % AVATAR.length];
const initials = (s: string) => s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';

const dayKey = (iso: string) => new Date(iso).toDateString();
const time = (iso: string) => new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
const listTime = (iso: string) => {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return time(iso);
  const diff = (now.getTime() - d.getTime()) / 86400000;
  if (diff < 6) return ['Yak', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'][d.getDay()];
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
};
const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return 'Bugun';
  if (d.toDateString() === new Date(now.getTime() - 86400000).toDateString()) return 'Kecha';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
};

const TYPE_LABEL: Record<string, string> = { event: '⚙️ Sozlama', photo: '🖼 Rasm', document: '📄 Fayl', voice: '🎤 Ovozli xabar', video: '🎬 Video', audio: '🎵 Audio', sticker: 'Stiker', contact: '📱 Kontakt' };

/** Bot messages are Telegram HTML: keep b/i/u/s/code/pre, escape every other tag. User text is plain. */
function toHtml(m: { text: string; from_bot: boolean }) {
  const t = m.text || '';
  if (m.from_bot) return t.replace(/<(?!\/?(?:b|i|u|s|code|pre)>)/g, '&lt;');
  return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
const preview = (c: TgChat) => {
  if (!c.last) return 'Xabar yoʻq';
  const body = c.last.type === 'event' ? c.last.text : c.last.type !== 'text' ? TYPE_LABEL[c.last.type] || 'Fayl' : c.last.text.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  return body.replace(/\s+/g, ' ');
};

type Filter = 'all' | 'student' | 'parent' | 'teacher' | 'guest' | 'group' | 'unread' | 'blocked';

const FILTERS: Array<[Filter, string]> = [
  ['all', 'Hammasi'],
  ['student', 'Oʻquvchilar'],
  ['parent', 'Ota-onalar'],
  ['teacher', 'Ustozlar'],
  ['guest', 'Kirmagan'],
  ['group', 'Guruhlar'],
  ['unread', 'Oʻqilmagan'],
  ['blocked', 'Bloklagan'],
];
const ROLE: Record<string, [string, string]> = {
  student: ['Oʻquvchi', 'bg-[#2aabee1a] text-[#1c8fc4]'],
  parent: ['Ota-ona', 'bg-[#a855f71a] text-[#9333ea]'],
  teacher: ['Ustoz', 'bg-[#f59e0b1f] text-[#b45309]'],
  guest: ['Kirmagan', 'bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)] text-[var(--muted-foreground)]'],
};
const roleOf = (c: TgChat) => c.linked || 'guest';
const matches = (c: TgChat, f: Filter) =>
  f === 'all' ? true
  : f === 'group' ? c.type === 'group'
  : f === 'unread' ? c.unread > 0
  : f === 'blocked' ? !c.active
  : c.type === 'private' && roleOf(c) === f;
const PAGE = 80;

export default function TelegramChatsPage() {
  return (
    <Suspense>
      <Chats />
    </Suspense>
  );
}

function Chats() {
  const params = useSearchParams();
  const [chats, setChats] = useState<TgChat[] | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [openId, setOpenId] = useState<string | null>(() => params.get('chat'));
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [compose, setCompose] = useState<{ ids?: string[] } | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [refreshing, setRefreshing] = useState(false);
  const seenJson = useRef('');

  const loadChats = useCallback(async () => {
    try {
      const list = await tgAdminApi.chats();
      // Re-render only when something changed: the list is polled.
      const json = JSON.stringify(list);
      if (json !== seenJson.current) {
        seenJson.current = json;
        setChats(list);
      }
    } catch (e) {
      setChats((c) => c ?? []);
      toast.error(apiMessage(e, 'Chatlarni yuklab boʻlmadi'), { id: 'tg-chats' });
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(() => void loadChats(), 0);
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') void loadChats();
    }, 6000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [loadChats]);

  const query = useDeferredValue(search);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^@/, '');
    return (chats || []).filter(
      (c) => matches(c, filter) && (!q || [c.title, c.username, c.person?.name, c.person?.phone, c.class_group].filter(Boolean).join(' ').toLowerCase().includes(q)),
    );
  }, [chats, query, filter]);

  const counts = useMemo(() => {
    const n = Object.fromEntries(FILTERS.map(([f]) => [f, 0])) as Record<Filter, number>;
    let users = 0;
    let active = 0;
    let named = 0;
    for (const c of chats || []) {
      for (const [f] of FILTERS) if (matches(c, f)) n[f]++;
      if (c.type === 'private') {
        users++;
        if (c.active) active++;
        if (c.username) named++;
      }
    }
    return { ...n, users, active, named };
  }, [chats]);

  const pickFilter = (f: Filter) => {
    setFilter(f);
    setLimit(PAGE);
  };
  const toggle = useCallback((id: string) => {
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }, []);
  const endSelecting = () => {
    setSelecting(false);
    setPicked(new Set());
  };
  // Broadcasts go to private chats; a group is written to from its own conversation.
  const selectable = shown.filter((c) => c.type === 'private' && c.active);
  const allPicked = selectable.length > 0 && selectable.every((c) => picked.has(c.chat_id));

  const usernames = async () => {
    setRefreshing(true);
    try {
      const r = await tgAdminApi.refreshUsernames();
      toast.success(r.found ? `${r.found} ta username topildi` : 'Yangi username topilmadi');
      void loadChats();
    } catch (e) {
      toast.error(apiMessage(e, 'Yangilab boʻlmadi'));
    } finally {
      setRefreshing(false);
    }
  };

  // A link from the bell or a toast while this page is already open.
  const linked = params.get('chat');
  const [followed, setFollowed] = useState(linked);
  if (linked !== followed) {
    setFollowed(linked);
    if (linked) setOpenId(linked);
  }

  const open = chats?.find((c) => c.chat_id === openId) || null;

  const markRead = useCallback((chatId: string) => {
    setChats((list) => (list || []).map((c) => (c.chat_id === chatId ? { ...c, unread: 0, support: 0 } : c)));
    void tgAdminApi.read(chatId).catch(() => undefined);
  }, []);

  const stats: Array<[string, number, Filter | null, string]> = [
    ['Jami', counts.users, 'all', ''],
    ['Aktiv', counts.active, null, 'text-[#16a34a]'],
    ['Bloklagan', counts.blocked, 'blocked', counts.blocked ? 'text-[var(--bad)]' : ''],
    ['Oʻquvchi', counts.student, 'student', ''],
    ['Ota-ona', counts.parent, 'parent', ''],
    ['Ustoz', counts.teacher, 'teacher', ''],
    ['Kirmagan', counts.guest, 'guest', ''],
  ];

  return (
    <div className="space-y-3">
      <div className={cn('kit-rise flex flex-col gap-2 xl:flex-row xl:items-stretch', open && 'max-md:hidden')} style={{ ['--i' as string]: 2 }}>
        <div className="grid min-w-0 flex-1 grid-cols-4 gap-2 md:grid-cols-7">
          {stats.map(([label, n, f, color]) => (
            <button
              key={label}
              type="button"
              disabled={!f}
              onClick={() => f && pickFilter(f)}
              className={cn('lg-surface min-w-0 rounded-[14px] px-3 py-2 text-left', f && filter === f && 'ring-2 ring-[#2aabee]')}
            >
              <span className={cn('tabular block text-[19px] font-semibold leading-tight', color)}>{chats ? n : '–'}</span>
              <span className="block truncate text-[12px] text-[var(--muted-foreground)]">{label}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setCompose({})} className="flex min-h-[54px] items-center gap-2 rounded-[14px] bg-[#2aabee] px-4 text-[14px] font-semibold text-white hover:bg-[#229ed9] max-xl:min-h-[42px] justify-center">
          <Megaphone className="size-[18px]" /> Xabar yuborish
        </button>
      </div>

    <div className="kit-rise lg-surface flex h-[calc(100dvh-305px)] min-h-[560px] max-xl:h-[calc(100dvh-355px)] overflow-hidden rounded-[22px] max-md:h-[calc(100dvh-330px)] max-md:min-h-[520px]" style={{ ['--i' as string]: 2 }}>
      {/* Chat list */}
      <aside className={cn('flex w-full flex-col border-r border-[var(--border)] md:w-[370px] md:shrink-0', open && 'max-md:hidden')}>
        <div className="space-y-2 border-b border-[var(--border)] p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--faint)]" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setLimit(PAGE);
              }}
              placeholder="Ism, telefon yoki @username"
              className="h-10 w-full rounded-full bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] pl-9 pr-3 text-[14px] outline-none placeholder:text-[var(--faint)] focus:bg-[var(--card)] focus:ring-2 focus:ring-[#2aabee55]"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {FILTERS.map(([v, l]) => (
              <button
                key={v}
                type="button"
                onClick={() => pickFilter(v)}
                className={cn(
                  'h-7 shrink-0 rounded-full px-3 text-[12.5px] font-medium transition-colors',
                  filter === v ? 'bg-[#2aabee] text-white' : 'text-[var(--muted-foreground)] hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]',
                )}
              >
                {l} {!!counts[v] && <span className="tabular opacity-70">{counts[v]}</span>}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 text-[12.5px] font-medium">
            <button type="button" onClick={() => (selecting ? endSelecting() : setSelecting(true))} className="flex h-7 items-center gap-1.5 rounded-full px-2 text-[#1c8fc4] hover:bg-[#2aabee14]">
              {selecting ? <X className="size-3.5" /> : <CheckSquare className="size-3.5" />} {selecting ? 'Bekor qilish' : 'Tanlash'}
            </button>
            {selecting ? (
              <button type="button" onClick={() => setPicked(allPicked ? new Set() : new Set(selectable.map((c) => c.chat_id)))} className="flex h-7 items-center gap-1.5 rounded-full px-2 text-[#1c8fc4] hover:bg-[#2aabee14]">
                <CheckCheck className="size-3.5" /> {allPicked ? 'Belgini olib tashlash' : `Hammasini (${selectable.length})`}
              </button>
            ) : (
              <button type="button" onClick={usernames} disabled={refreshing || !chats} title="Telegramdan yoʻq usernamelarni soʻrash" className="ml-auto flex h-7 items-center gap-1.5 rounded-full px-2 text-[var(--muted-foreground)] hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]">
                <RefreshCw className={cn('size-3.5', refreshing && 'animate-spin')} /> Username: {counts.named}/{counts.users}
              </button>
            )}
          </div>
        </div>
        <ul
          className="min-h-0 flex-1 overflow-y-auto"
          onScroll={(e) => {
            const el = e.currentTarget;
            if (el.scrollHeight - el.scrollTop - el.clientHeight < 400 && limit < shown.length) setLimit((n) => n + PAGE);
          }}
        >
          {chats === null &&
            [0, 1, 2, 3, 4].map((i) => (
              <li key={i} className="flex items-center gap-3 px-3 py-2.5">
                <span className="skeleton size-[50px] rounded-full" />
                <span className="flex-1 space-y-2"><span className="skeleton block h-3.5 w-2/3 rounded" /><span className="skeleton block h-3 w-1/2 rounded" /></span>
              </li>
            ))}
          {chats && shown.length === 0 && (
            <li className="px-6 py-16 text-center text-[13.5px] text-[var(--muted-foreground)]">
              {chats.length ? 'Hech narsa topilmadi' : 'Hali hech kim botga yozmagan. Oʻquvchilarga bot havolasini yuboring.'}
            </li>
          )}
          {shown.slice(0, limit).map((c) => (
            <ChatRow
              key={c.chat_id}
              chat={c}
              open={openId === c.chat_id}
              selecting={selecting}
              picked={picked.has(c.chat_id)}
              onPick={toggle}
              onOpen={setOpenId}
              onRead={markRead}
            />
          ))}
        </ul>
        {selecting && (
          <div className="border-t border-[var(--border)] p-2.5">
            <button type="button" disabled={!picked.size} onClick={() => setCompose({ ids: [...picked] })} className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#2aabee] text-[14px] font-semibold text-white disabled:opacity-40">
              <SendHorizonal className="size-4" /> Tanlanganlarga yozish{picked.size ? ` · ${picked.size}` : ''}
            </button>
          </div>
        )}
      </aside>

      {/* Conversation */}
      <section className={cn('min-w-0 flex-1 flex-col', open ? 'flex' : 'hidden md:flex')}>
        {open ? (
          <Conversation key={open.chat_id} chat={open} onBack={() => setOpenId(null)} onSent={loadChats} onSeen={markRead} />
        ) : (
          <div className="tg-wall grid flex-1 place-items-center">
            <span className="rounded-full bg-black/25 px-4 py-1.5 text-[13.5px] font-medium text-white">Suhbatni tanlang</span>
          </div>
        )}
      </section>

      <style>{`
        .tg-wall {
          background-color: #c9d8b8;
          background-image:
            radial-gradient(circle at 20% 20%, rgba(255,255,255,.35) 0 2px, transparent 3px),
            radial-gradient(circle at 70% 60%, rgba(255,255,255,.28) 0 2px, transparent 3px),
            linear-gradient(160deg, #d4e3b5 0%, #b8d2a8 45%, #9fc3b0 100%);
          background-size: 46px 46px, 64px 64px, 100% 100%;
        }
        :is(.dark, [data-theme='dark']) .tg-wall {
          background-color: #0f1b25;
          background-image: radial-gradient(circle at 20% 20%, rgba(255,255,255,.05) 0 2px, transparent 3px), linear-gradient(160deg, #17212b, #0e1621);
        }
        .tg-msg b { font-weight: 600 }
        .tg-msg code { font-family: ui-monospace, monospace; font-size: .92em; background: rgba(0,0,0,.06); padding: 0 3px; border-radius: 4px }
        @keyframes tg-in { from { opacity: 0; transform: translateY(6px) scale(.98) } to { opacity: 1; transform: none } }
        .tg-new { animation: tg-in .22s cubic-bezier(.2,.8,.2,1) both }
        @media (prefers-reduced-motion: reduce) { .tg-new { animation: none } }
      `}</style>
    </div>

      <Dialog open={!!compose} onOpenChange={(v) => !v && setCompose(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Xabar yuborish</DialogTitle>
          </DialogHeader>
          {compose && (
            <Sender
              embedded
              preset={compose.ids}
              onSent={() => {
                setCompose(null);
                endSelecting();
                setTimeout(() => void loadChats(), 1500);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

const ChatRow = memo(function ChatRow({ chat: c, open, selecting, picked, onPick, onOpen, onRead }: {
  chat: TgChat;
  open: boolean;
  selecting: boolean;
  picked: boolean;
  onPick: (id: string) => void;
  onOpen: (id: string) => void;
  onRead: (id: string) => void;
}) {
  const can = c.type === 'private' && c.active;
  const role = c.type === 'private' ? ROLE[roleOf(c)] : null;
  return (
    <li className="[content-visibility:auto] [contain-intrinsic-size:auto_76px]">
      <button
        type="button"
        onClick={() => {
          if (selecting) {
            if (can) onPick(c.chat_id);
            return;
          }
          onOpen(c.chat_id);
          if (c.unread) onRead(c.chat_id);
        }}
        className={cn(
          'flex w-full items-center gap-3 px-3 py-2 text-left transition-colors',
          open && !selecting ? 'bg-[#2aabee] text-white' : 'hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]',
          selecting && !can && 'opacity-40',
        )}
      >
        {selecting && (
          <span className={cn('grid size-5 shrink-0 place-items-center rounded-[6px] border', picked ? 'border-[#2aabee] bg-[#2aabee] text-white' : 'border-[var(--border)]')}>
            {picked && <Check className="size-3.5" strokeWidth={3} />}
          </span>
        )}
        <ChatAvatar chat={c} size={48} selected={open && !selecting} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="flex min-w-0 flex-1 items-center gap-1 text-[15px] font-semibold">
              {c.type === 'group' && <Users className="size-3.5 shrink-0 opacity-70" />}
              <span className="truncate">{c.person?.name || c.title}</span>
              {!c.active && <Ban className="size-3.5 shrink-0 text-[var(--bad)]" />}
            </span>
            {c.last && <span className={cn('shrink-0 text-[12px]', open && !selecting ? 'text-white/80' : 'text-[var(--faint)]')}>{listTime(c.last.at)}</span>}
          </span>
          {c.type === 'private' && (
            <span className="flex items-center gap-1.5 text-[12.5px] leading-5">
              {role && <span className={cn('shrink-0 rounded-full px-1.5 text-[11px] font-semibold leading-4', open && !selecting ? 'bg-white/20 text-white' : role[1])}>{role[0]}</span>}
              <span className={cn('truncate', open && !selecting ? 'text-white' : c.username ? 'font-medium text-[#1c8fc4]' : 'text-[var(--faint)]')}>
                {c.username ? `@${c.username}` : 'username yoʻq'}
              </span>
            </span>
          )}
          <span className="flex items-center gap-2">
            <span className={cn('min-w-0 flex-1 truncate text-[13px]', open && !selecting ? 'text-white/85' : 'text-[var(--muted-foreground)]')}>
              {c.last?.from_bot && <span className={open && !selecting ? 'text-white' : 'text-[#2aabee]'}>Bot: </span>}
              {preview(c)}
            </span>
            {!!c.support && !open && <span className="shrink-0 rounded-full bg-[#2aabee1f] px-1.5 py-px text-[11px] font-semibold text-[#1c8fc4]">Murojaat</span>}
            {c.unread > 0 && (
              <span className={cn('tabular grid h-[22px] min-w-[22px] shrink-0 place-items-center rounded-full px-1.5 text-[12px] font-semibold', open ? 'bg-white text-[#2aabee]' : c.support ? 'bg-[#2aabee] text-white' : 'bg-[color-mix(in_oklab,var(--foreground)_14%,transparent)] text-[var(--muted-foreground)]')}>
                {c.unread}
              </span>
            )}
          </span>
        </span>
      </button>
    </li>
  );
});

/** Messages already read once, so switching back to a chat shows it at once. */
const cache = new Map<string, TgMessage[]>();

function ChatAvatar({ chat, size, selected }: { chat: TgChat; size: number; selected?: boolean }) {
  const name = chat.person?.name || chat.title;
  return (
    <span
      className={cn('grid shrink-0 place-items-center rounded-full font-semibold text-white', selected && 'ring-2 ring-white/60')}
      style={{ width: size, height: size, fontSize: size * 0.36, background: `linear-gradient(160deg, ${hue(chat.chat_id)}, color-mix(in oklab, ${hue(chat.chat_id)} 75%, black))` }}
    >
      {chat.type === 'group' && !name ? <Users className="size-1/2" /> : initials(name)}
    </span>
  );
}

function Conversation({ chat, onBack, onSent, onSeen }: { chat: TgChat; onBack: () => void; onSent: () => void; onSeen: (id: string) => void }) {
  const [msgs, setMsgs] = useState<TgMessage[] | null>(() => cache.get(chat.chat_id) || null);
  const [templates, setTemplates] = useState<TgTemplate[] | null>(null);
  const [older, setOlder] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true);
  const fresh = useRef<Set<number>>(new Set());
  const lastId = useRef(0);

  const load = useCallback(async () => {
    try {
      const list = await tgAdminApi.messages(chat.chat_id);
      setMsgs((prev) => {
        // Keep older pages already loaded; replace the newest window.
        const keep = (prev || []).filter((m) => list.length && m.id < list[0].id);
        const next = [...keep, ...list];
        for (const m of next) if (m.id > lastId.current && lastId.current) fresh.current.add(m.id);
        const top = next[next.length - 1]?.id || 0;
        if (top > lastId.current && lastId.current && !next[next.length - 1].from_bot) onSeen(chat.chat_id);
        lastId.current = Math.max(lastId.current, top);
        return next;
      });
    } catch (e) {
      setMsgs((m) => m ?? []);
      toast.error(apiMessage(e, 'Xabarlarni yuklab boʻlmadi'), { id: 'tg-msgs' });
    }
  }, [chat.chat_id, onSeen]);

  useEffect(() => {
    if (msgs) cache.set(chat.chat_id, msgs.slice(-60));
  }, [msgs, chat.chat_id]);

  const openTemplates = () => {
    if (templates) return setTemplates(null);
    tgAdminApi
      .templates()
      .then((list) => setTemplates([...list, ...STARTER_TEMPLATES.filter((s) => !list.some((t) => t.name === s.name)).map((s, i) => ({ ...s, id: -1 - i }))]))
      .catch((e) => toast.error(apiMessage(e, 'Shablonlarni yuklab boʻlmadi')));
  };

  useEffect(() => {
    void load();
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 3500);
    return () => clearInterval(id);
  }, [load]);

  // Stay at the bottom while the admin is there; leave the scroll alone while reading history.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [msgs]);

  const loadOlder = async () => {
    if (!msgs?.length) return;
    const el = scroller.current;
    const before = el ? el.scrollHeight - el.scrollTop : 0;
    const page = await tgAdminApi.messages(chat.chat_id, msgs[0].id).catch(() => []);
    if (page.length < 60) setOlder(false);
    stick.current = false;
    setMsgs((m) => [...page, ...(m || [])]);
    requestAnimationFrame(() => {
      if (el) el.scrollTop = el.scrollHeight - before;
    });
  };

  const send = async () => {
    const t = text.trim();
    if (!t || sending) return;
    setSending(true);
    stick.current = true;
    try {
      const m = await tgAdminApi.send(chat.chat_id, t);
      fresh.current.add(m.id);
      lastId.current = Math.max(lastId.current, m.id);
      setMsgs((list) => [...(list || []), m]);
      setText('');
      requestAnimationFrame(() => {
        if (area.current) area.current.style.height = '';
        area.current?.focus();
      });
      onSent();
    } catch (e) {
      toast.error(apiMessage(e, 'Yuborib boʻlmadi'));
    } finally {
      setSending(false);
    }
  };

  const subtitle =
    chat.type === 'group'
      ? chat.group_kind === 'class'
        ? `Sinf guruhi${chat.class_group ? ` · ${chat.class_group}` : ''}`
        : chat.group_kind === 'family'
          ? 'Oila guruhi'
          : 'Guruh · oʻquv guruhiga ulanmagan'
      : chat.linked ? ROLE[chat.linked][0] : 'Tizimga kirmagan';

  return (
    <>
      <header className="flex h-[60px] shrink-0 items-center gap-3 border-b border-[var(--border)] bg-[var(--card)] px-3">
        <button type="button" onClick={onBack} aria-label="Orqaga" className="grid size-9 place-items-center rounded-full text-[var(--muted-foreground)] hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] md:hidden">
          <ArrowLeft className="size-5" />
        </button>
        <ChatAvatar chat={chat} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold leading-tight">{chat.person?.name || chat.title}</p>
          <p className="flex items-center gap-2.5 overflow-hidden whitespace-nowrap text-[13px] leading-tight text-[var(--muted-foreground)]">
            <span className={cn('truncate', (chat.linked || chat.group_kind === 'class') && 'text-[#2aabee]')}>{subtitle}</span>
            {chat.username && (
              <a href={`https://t.me/${chat.username}`} target="_blank" rel="noreferrer" className="flex items-center font-medium text-[#1c8fc4] hover:underline">
                <AtSign className="size-3.5" />{chat.username}
              </a>
            )}
            {chat.person?.phone && (
              <a href={`tel:${chat.person.phone}`} className="flex items-center gap-1 hover:underline max-sm:hidden">
                <Phone className="size-3.5" />{chat.person.phone}
              </a>
            )}
          </p>
        </div>
        {chat.linked === 'student' && chat.person && (
          <Link href={`/students/${chat.person.id}`} className="flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-[#2aabee] hover:bg-[#2aabee14]">
            <UserRound className="size-4" /> <span className="hidden sm:inline">Profil</span>
          </Link>
        )}
      </header>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="tg-wall min-h-0 flex-1 overflow-y-auto px-3 py-3 md:px-[8%]"
      >
        {msgs === null ? (
          <div className="grid h-full place-items-center"><Loader2 className="size-6 animate-spin text-white" /></div>
        ) : msgs.length === 0 ? (
          <div className="grid h-full place-items-center">
            <span className="rounded-[14px] bg-black/25 px-4 py-2 text-center text-[13.5px] text-white">Hali xabar yoʻq</span>
          </div>
        ) : (
          <>
            {older && msgs.length >= 60 && (
              <div className="mb-2 flex justify-center">
                <button type="button" onClick={loadOlder} className="rounded-full bg-black/25 px-3 py-1 text-[12.5px] font-medium text-white hover:bg-black/35">Oldingi xabarlar</button>
              </div>
            )}
            {msgs.map((m, i) => {
              const prev = msgs[i - 1];
              const newDay = !prev || dayKey(prev.at) !== dayKey(m.at);
              const groupStart = newDay || !prev || prev.from_bot !== m.from_bot;
              const next = msgs[i + 1];
              const tail = !next || next.from_bot !== m.from_bot || dayKey(next.at) !== dayKey(m.at);
              return (
                <div key={m.id}>
                  {newDay && (
                    <div className="sticky top-0 z-[1] my-2 flex justify-center">
                      <span className="rounded-full bg-black/25 px-3 py-0.5 text-[12.5px] font-medium text-white backdrop-blur-sm">{dayLabel(m.at)}</span>
                    </div>
                  )}
                  {m.type === 'event' ? (
                    <div className={cn('my-2 flex justify-center', fresh.current.has(m.id) && 'tg-new')}>
                      <span className="max-w-[85%] rounded-[14px] bg-black/30 px-3 py-1.5 text-center text-[12.5px] font-medium leading-snug text-white backdrop-blur-sm">
                        {m.text} · {time(m.at)}
                      </span>
                    </div>
                  ) : (
                    <Bubble m={m} groupStart={groupStart} tail={tail} isNew={fresh.current.has(m.id)} showSender={chat.type === 'group' || (m.from_bot && !!m.sender)} />
                  )}
                </div>
              );
            })}
          </>
        )}
      </div>

      {templates && (
        <div className="max-h-48 shrink-0 overflow-y-auto border-t border-[var(--border)] bg-[var(--card)] p-2">
          {templates.length === 0 && <p className="p-3 text-center text-[13px] text-[var(--muted-foreground)]">Shablon yoʻq</p>}
          {templates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setText(t.content);
                setTemplates(null);
                requestAnimationFrame(() => {
                  const el = area.current;
                  if (!el) return;
                  el.focus();
                  el.style.height = 'auto';
                  el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
                });
              }}
              className="block w-full rounded-[10px] px-3 py-1.5 text-left hover:bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)]"
            >
              <span className="block text-[13.5px] font-semibold">{t.name}</span>
              <span className="block truncate text-[12.5px] text-[var(--muted-foreground)]">{t.content}</span>
            </button>
          ))}
        </div>
      )}

      <footer className="flex shrink-0 items-end gap-2 border-t border-[var(--border)] bg-[var(--card)] px-3 py-2.5">
        <button type="button" onClick={openTemplates} aria-label="Shablonlar" title="Shablon tanlash" className={cn('grid size-[42px] shrink-0 place-items-center rounded-full hover:bg-[#2aabee14]', templates ? 'text-[#2aabee]' : 'text-[var(--muted-foreground)]')}>
          <LayoutTemplate className="size-5" />
        </button>
        <textarea
          ref={area}
          rows={1}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const el = e.currentTarget;
            el.style.height = 'auto';
            el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send();
            }
          }}
          placeholder={chat.active ? 'Xabar yozing…' : 'Foydalanuvchi botni toʻxtatgan — xabar yetmasligi mumkin'}
          className="max-h-40 min-h-[42px] flex-1 resize-none rounded-[20px] bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] px-4 py-2.5 text-[14.5px] leading-[1.4] outline-none placeholder:text-[var(--faint)] focus:ring-2 focus:ring-[#2aabee55]"
        />
        <button
          type="button"
          onClick={() => void send()}
          disabled={!text.trim() || sending}
          aria-label="Yuborish"
          className="grid size-[42px] shrink-0 place-items-center rounded-full bg-[#2aabee] text-white transition-[transform,opacity] duration-150 hover:bg-[#229ed9] active:scale-90 disabled:opacity-40"
        >
          {sending ? <Loader2 className="size-5 animate-spin" /> : <SendHorizonal className="size-5" />}
        </button>
      </footer>
    </>
  );
}

const Bubble = memo(function Bubble({ m, groupStart, tail, isNew, showSender }: { m: TgMessage; groupStart: boolean; tail: boolean; isNew: boolean; showSender: boolean }) {
  const out = m.from_bot;
  return (
    <div className={cn('flex', out ? 'justify-end' : 'justify-start', groupStart ? 'mt-2' : 'mt-0.5')}>
      <div
        className={cn(
          'tg-msg relative max-w-[min(78%,520px)] px-2.5 pb-1.5 pt-1.5 text-[14.5px] leading-[1.38] shadow-[0_1px_1px_rgba(0,0,0,.12)]',
          out ? 'bg-[#effdde] text-[#0f1419] dark:bg-[#2b5278] dark:text-white' : 'bg-white text-[#0f1419] dark:bg-[#182533] dark:text-white',
          'rounded-[16px]',
          tail && (out ? 'rounded-br-[5px]' : 'rounded-bl-[5px]'),
          isNew && 'tg-new',
        )}
      >
        {showSender && groupStart && m.sender && (
          <p className={cn('mb-0.5 text-[13px] font-semibold', out ? 'text-[#4fae4e]' : 'text-[#2aabee]')}>{out ? m.sender : m.sender}</p>
        )}
        {m.type !== 'text' && m.type !== 'contact' && <Attachment m={m} />}
        {m.text && <span className="whitespace-pre-wrap break-words" dangerouslySetInnerHTML={{ __html: toHtml(m) }} />}
        <span className={cn('float-right ml-2 mt-1.5 flex select-none items-center gap-0.5 text-[11.5px] leading-none', out ? 'text-[#5fb35d] dark:text-[#7da8d3]' : 'text-[#8a9aa9]')}>
          {time(m.at)}
          {out && <CheckCheck className="size-[15px]" />}
        </span>
      </div>
    </div>
  );
});

function Attachment({ m }: { m: TgMessage }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const isImage = m.type === 'photo' || m.type === 'sticker';

  useEffect(() => {
    if (!isImage || !m.has_file) return;
    let live = true;
    let made: string | null = null;
    tgAdminApi
      .file(m.id)
      .then((b) => {
        made = URL.createObjectURL(b);
        if (live) setUrl(made);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [m.id, m.has_file, isImage]);

  const download = async () => {
    try {
      const b = await tgAdminApi.file(m.id);
      const u = URL.createObjectURL(b);
      const a = document.createElement('a');
      a.href = u;
      a.download = m.file_name || 'file';
      a.click();
      setTimeout(() => URL.revokeObjectURL(u), 2000);
    } catch (e) {
      toast.error(apiMessage(e, 'Faylni yuklab boʻlmadi'));
    }
  };

  if (isImage) {
    return url ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt="" className={cn('mb-1 block max-h-[320px] rounded-[12px] object-cover', m.type === 'sticker' ? 'max-w-[160px] bg-transparent' : 'max-w-full')} />
    ) : (
      <span className="mb-1 grid h-40 w-56 place-items-center rounded-[12px] bg-black/5 text-[12.5px] text-[#8a9aa9]">
        {failed ? <><ImageIcon className="size-6" /> Rasm ochilmadi</> : <Loader2 className="size-5 animate-spin" />}
      </span>
    );
  }
  const Icon = m.type === 'voice' || m.type === 'audio' ? Mic : m.type === 'video' ? Video : FileText;
  return (
    <button type="button" onClick={download} disabled={!m.has_file} className="mb-1 flex w-full min-w-[220px] items-center gap-3 rounded-[12px] p-1 text-left hover:bg-black/5">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#2aabee] text-white">
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium">{m.file_name || TYPE_LABEL[m.type] || 'Fayl'}</span>
        <span className="flex items-center gap-1 text-[12.5px] text-[#2aabee]"><Download className="size-3.5" /> Yuklab olish</span>
      </span>
    </button>
  );
}
