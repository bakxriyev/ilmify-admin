'use client';

import { Suspense, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowLeft, CheckCheck, Download, FileText, Image as ImageIcon, Loader2, Mic, Search, SendHorizonal, UserRound, Users, Video } from 'lucide-react';
import { tgAdminApi, apiMessage, type TgChat, type TgMessage } from '@/services/tgAdminApi';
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

type Filter = 'all' | 'private' | 'group';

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

  const loadChats = useCallback(async () => {
    try {
      setChats(await tgAdminApi.chats());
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

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (chats || []).filter(
      (c) =>
        (filter === 'all' || c.type === filter) &&
        (!q || [c.title, c.username, c.person?.name, c.person?.phone, c.class_group].filter(Boolean).join(' ').toLowerCase().includes(q)),
    );
  }, [chats, search, filter]);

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

  return (
    <div className="kit-rise lg-surface flex h-[calc(100dvh-230px)] min-h-[520px] overflow-hidden rounded-[22px] max-md:h-[calc(100dvh-330px)] max-md:min-h-[440px]" style={{ ['--i' as string]: 2 }}>
      {/* Chat list */}
      <aside className={cn('flex w-full flex-col border-r border-[var(--border)] md:w-[340px] md:shrink-0', open && 'max-md:hidden')}>
        <div className="space-y-2 border-b border-[var(--border)] p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--faint)]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Qidirish"
              className="h-10 w-full rounded-full bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] pl-9 pr-3 text-[14px] outline-none placeholder:text-[var(--faint)] focus:bg-[var(--card)] focus:ring-2 focus:ring-[#2aabee55]"
            />
          </div>
          <div className="flex gap-1">
            {([['all', 'Hammasi'], ['private', 'Shaxsiy'], ['group', 'Guruhlar']] as const).map(([v, l]) => (
              <button
                key={v}
                type="button"
                onClick={() => setFilter(v)}
                className={cn(
                  'h-7 rounded-full px-3 text-[12.5px] font-medium transition-colors',
                  filter === v ? 'bg-[#2aabee] text-white' : 'text-[var(--muted-foreground)] hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]',
                )}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto">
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
          {shown.map((c) => (
            <li key={c.chat_id}>
              <button
                type="button"
                onClick={() => {
                  setOpenId(c.chat_id);
                  if (c.unread) markRead(c.chat_id);
                }}
                className={cn(
                  'flex w-full items-center gap-3 px-3 py-2 text-left transition-colors',
                  openId === c.chat_id ? 'bg-[#2aabee] text-white' : 'hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]',
                )}
              >
                <ChatAvatar chat={c} size={50} selected={openId === c.chat_id} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="flex min-w-0 flex-1 items-center gap-1 truncate text-[15px] font-semibold">
                      {c.type === 'group' && <Users className="size-3.5 shrink-0 opacity-70" />}
                      <span className="truncate">{c.person?.name || c.title}</span>
                    </span>
                    {c.last && <span className={cn('shrink-0 text-[12px]', openId === c.chat_id ? 'text-white/80' : 'text-[var(--faint)]')}>{listTime(c.last.at)}</span>}
                  </span>
                  <span className="mt-0.5 flex items-center gap-2">
                    <span className={cn('min-w-0 flex-1 truncate text-[13.5px]', openId === c.chat_id ? 'text-white/85' : 'text-[var(--muted-foreground)]')}>
                      {c.last?.from_bot && <span className={openId === c.chat_id ? 'text-white' : 'text-[#2aabee]'}>Bot: </span>}
                      {preview(c)}
                    </span>
                    {!!c.support && openId !== c.chat_id && (
                      <span className="shrink-0 rounded-full bg-[#2aabee1f] px-1.5 py-px text-[11px] font-semibold text-[#1c8fc4]">Murojaat</span>
                    )}
                    {c.unread > 0 && (
                      <span className={cn('tabular grid h-[22px] min-w-[22px] shrink-0 place-items-center rounded-full px-1.5 text-[12px] font-semibold', openId === c.chat_id ? 'bg-white text-[#2aabee]' : c.support ? 'bg-[#2aabee] text-white' : 'bg-[color-mix(in_oklab,var(--foreground)_14%,transparent)] text-[var(--muted-foreground)]')}>
                        {c.unread}
                      </span>
                    )}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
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
  );
}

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
  const [msgs, setMsgs] = useState<TgMessage[] | null>(null);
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
      : chat.linked === 'student'
        ? `Oʻquvchi${chat.person?.phone ? ` · ${chat.person.phone}` : ''}`
        : chat.linked === 'teacher'
          ? `Ustoz${chat.person?.phone ? ` · ${chat.person.phone}` : ''}`
        : chat.linked === 'parent'
          ? `Ota-ona${chat.person?.phone ? ` · ${chat.person.phone}` : ''}`
          : `${chat.username ? `@${chat.username} · ` : ''}tizimga kirmagan`;

  return (
    <>
      <header className="flex h-[60px] shrink-0 items-center gap-3 border-b border-[var(--border)] bg-[var(--card)] px-3">
        <button type="button" onClick={onBack} aria-label="Orqaga" className="grid size-9 place-items-center rounded-full text-[var(--muted-foreground)] hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] md:hidden">
          <ArrowLeft className="size-5" />
        </button>
        <ChatAvatar chat={chat} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold leading-tight">{chat.person?.name || chat.title}</p>
          <p className={cn('truncate text-[13px] leading-tight', chat.linked || chat.group_kind === 'class' ? 'text-[#2aabee]' : 'text-[var(--muted-foreground)]')}>{subtitle}</p>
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

      <footer className="flex shrink-0 items-end gap-2 border-t border-[var(--border)] bg-[var(--card)] px-3 py-2.5">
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
