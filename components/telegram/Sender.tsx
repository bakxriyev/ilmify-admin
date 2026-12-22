'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { BookmarkPlus, Check, CheckCheck, GraduationCap, Heart, Loader2, Megaphone, Search, Send, UserRound, Users, UsersRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Panel, PanelBar, PanelTitle, Chip } from '@/components/kit';
import { tgAdminApi, apiMessage, type Broadcast, type TgChat, type TgTemplate } from '@/services/tgAdminApi';
import { cn } from '@/lib/utils';
import { STARTER_TEMPLATES } from '@/lib/tgStarters';

type Audience = 'all' | 'students' | 'parents' | 'teachers' | 'group' | 'chats';



const VARS = [
  { v: '{ism}', l: 'Ism' },
  { v: '{familiya}', l: 'Familiya' },
  { v: '{markaz}', l: 'Markaz' },
  { v: '{login}', l: 'Login' },
  { v: '{parol}', l: 'Parol' },
  { v: '{havola}', l: 'Sayt manzili' },
];

const AUD_LABEL: Record<string, string> = { all: 'Hammaga', students: 'Oʻquvchilarga', parents: 'Ota-onalarga', teachers: 'Ustozlarga', group: 'Guruhga', chats: 'Tanlanganlarga', student: 'Oʻquvchiga' };

/**
 * The broadcast form: who, what (with or without a template), preview.
 * `embedded` is the same form inside the dialog on the chats page: one column, no history.
 */
export default function Sender({ embedded = false, preset, onSent }: { embedded?: boolean; preset?: string[]; onSent?: () => void }) {
  const params = useSearchParams();
  const [aud, setAud] = useState<Audience>(preset?.length ? 'chats' : 'all');
  const [counts, setCounts] = useState<Awaited<ReturnType<typeof tgAdminApi.audience>> | null>(null);
  const [groupId, setGroupId] = useState<string>('');
  const [withParents, setWithParents] = useState(true);
  const [chats, setChats] = useState<TgChat[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(preset || []));
  const [q, setQ] = useState('');
  const [text, setText] = useState('');
  const [templates, setTemplates] = useState<TgTemplate[]>([]);
  const [tplId, setTplId] = useState<number | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [sending, setSending] = useState(false);
  const [history, setHistory] = useState<Broadcast[] | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [tplName, setTplName] = useState('');
  const area = useRef<HTMLTextAreaElement>(null);

  const loadHistory = useCallback(() => tgAdminApi.broadcasts().then(setHistory).catch(() => setHistory((h) => h ?? [])), []);

  useEffect(() => {
    tgAdminApi.audience().then(setCounts).catch((e) => toast.error(apiMessage(e)));
    tgAdminApi
      .templates()
      .then((list) => {
        setTemplates(list);
        const want = Number(params.get('tpl'));
        const t = list.find((x) => x.id === want);
        if (t) {
          setText(t.content);
          setTplId(t.id);
        }
      })
      .catch(() => undefined);
    void loadHistory();
  }, [params, loadHistory]);

  useEffect(() => {
    if (aud !== 'chats' || chats) return;
    tgAdminApi.chats({ type: 'private' }).then(setChats).catch(() => setChats([]));
  }, [aud, chats]);

  // While a broadcast is going out, follow its progress.
  const running = history?.some((h) => h.status === 'sending');
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => void loadHistory(), 2000);
    return () => clearInterval(id);
  }, [running, loadHistory]);

  const group = counts?.groups.find((g) => String(g.id) === groupId);
  const reach =
    aud === 'all' ? counts?.all : aud === 'students' ? counts?.students : aud === 'parents' ? counts?.parents : aud === 'teachers' ? counts?.teachers : aud === 'group' ? group?.reach : picked.size;

  const shownChats = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (chats || []).filter((c) => !s || [c.person?.name, c.title, c.person?.phone, c.username].filter(Boolean).join(' ').toLowerCase().includes(s));
  }, [chats, q]);

  const insert = (v: string) => {
    const el = area.current;
    if (!el) return setText((t) => t + v);
    const a = el.selectionStart ?? text.length;
    const b = el.selectionEnd ?? text.length;
    const next = text.slice(0, a) + v + text.slice(b);
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + v.length, a + v.length);
    });
  };

  const preview = text
    .replace(/\{ism\}/gi, 'Zilola')
    .replace(/\{familiya\}/gi, 'Tursunova')
    .replace(/\{markaz\}/gi, 'Markazingiz')
    .replace(/\{login\}/gi, '+998901234567')
    .replace(/\{parol\}/gi, '••••••')
    .replace(/\{havola\}/gi, 'https://www.ilmify-edu.uz');
  const personalData = /\{(login|parol)\}/i.test(text);

  const canSend = !!text.trim() && !!reach && (aud !== 'group' || !!groupId);

  const send = async () => {
    setSending(true);
    try {
      const r = await tgAdminApi.broadcast({
        audience: aud,
        text: text.trim(),
        template_id: tplId || undefined,
        group_id: aud === 'group' ? Number(groupId) : undefined,
        include_parents: withParents,
        chat_ids: aud === 'chats' ? [...picked] : undefined,
      });
      toast.success(`${r.total} kishiga yuborilmoqda`);
      setConfirm(false);
      setText('');
      setTplId(null);
      setPicked(new Set());
      void loadHistory();
      onSent?.();
    } catch (e) {
      toast.error(apiMessage(e, 'Yuborib boʻlmadi'));
    } finally {
      setSending(false);
    }
  };

  const saveTpl = async () => {
    if (!tplName.trim()) return toast.error('Shablon nomini yozing');
    try {
      setTemplates(await tgAdminApi.saveTemplate({ name: tplName.trim(), content: text.trim() }));
      setSaveOpen(false);
      setTplName('');
      toast.success('Shablon saqlandi');
    } catch (e) {
      toast.error(apiMessage(e));
    }
  };

  const AUD: Array<{ v: Audience; l: string; n?: number; icon: typeof Users }> = [
    { v: 'all', l: 'Hammaga', n: counts?.all, icon: Megaphone },
    { v: 'students', l: 'Oʻquvchilar', n: counts?.students, icon: GraduationCap },
    { v: 'parents', l: 'Ota-onalar', n: counts?.parents, icon: Heart },
    { v: 'teachers', l: 'Ustozlar', n: counts?.teachers, icon: UserRound },
    { v: 'group', l: 'Guruh boʻyicha', icon: UsersRound },
    { v: 'chats', l: 'Tanlab', n: picked.size || undefined, icon: Users },
  ];

  return (
    <div className={cn('grid min-w-0 items-start gap-4', !embedded && 'xl:grid-cols-[minmax(0,1fr)_380px]')}>
      <div className="min-w-0 space-y-4">
        {/* 1. Who */}
        <Panel index={2}>
          <PanelBar><PanelTitle title="1. Kimga" meta={reach !== undefined ? `${reach} kishi` : undefined} /></PanelBar>
          <div className="space-y-4 p-4">
            <div role="radiogroup" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {AUD.map((a) => (
                <button
                  key={a.v}
                  type="button"
                  role="radio"
                  aria-checked={aud === a.v}
                  onClick={() => setAud(a.v)}
                  className={cn(
                    'flex items-center gap-2.5 rounded-[14px] border p-3 text-left transition-[border-color,background-color,box-shadow] active:scale-[0.99]',
                    aud === a.v
                      ? 'border-[#2aabee] bg-[#2aabee12] shadow-[0_0_0_3px_#2aabee22]'
                      : 'border-[var(--border)] hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)]',
                  )}
                >
                  <span className={cn('grid size-8 shrink-0 place-items-center rounded-[10px]', aud === a.v ? 'bg-[#2aabee] text-white' : 'bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[var(--muted-foreground)]')}>
                    <a.icon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-semibold">{a.l}</span>
                    {a.n !== undefined && <span className="tabular block text-[12px] text-[var(--muted-foreground)]">{a.n} kishi</span>}
                  </span>
                </button>
              ))}
            </div>

            {aud === 'group' && (
              <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
                <Select value={groupId} onValueChange={setGroupId}>
                  <SelectTrigger><SelectValue placeholder="Guruhni tanlang" /></SelectTrigger>
                  <SelectContent className="max-h-[320px]">
                    {counts?.groups.map((g) => (
                      <SelectItem key={g.id} value={String(g.id)}>
                        {g.name} · {g.reach}/{g.students} botda
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <label className="flex cursor-pointer items-center gap-2.5 text-[13.5px] font-medium">
                  <Switch checked={withParents} onCheckedChange={setWithParents} aria-label="Ota-onalariga ham" /> Ota-onalariga ham
                </label>
              </div>
            )}

            {aud === 'chats' && (
              <div className="overflow-hidden rounded-[14px] border border-[var(--border)]">
                <div className="flex items-center gap-2 border-b border-[var(--border)] p-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-[var(--faint)]" />
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ism yoki telefon" className="h-9 w-full rounded-[10px] bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] pl-8 pr-2 text-[13.5px] outline-none" />
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setPicked((p) => (shownChats.every((c) => p.has(c.chat_id)) ? new Set([...p].filter((id) => !shownChats.some((c) => c.chat_id === id))) : new Set([...p, ...shownChats.map((c) => c.chat_id)])))}
                  >
                    <CheckCheck /> Hammasi
                  </Button>
                </div>
                <ul className="max-h-[300px] overflow-y-auto">
                  {chats === null && <li className="p-4 text-center"><Loader2 className="mx-auto size-5 animate-spin text-[var(--faint)]" /></li>}
                  {chats && shownChats.length === 0 && <li className="p-6 text-center text-[13.5px] text-[var(--muted-foreground)]">Hech kim topilmadi</li>}
                  {shownChats.map((c) => {
                    const on = picked.has(c.chat_id);
                    return (
                      <li key={c.chat_id}>
                        <button
                          type="button"
                          onClick={() => setPicked((p) => {
                            const n = new Set(p);
                            if (on) n.delete(c.chat_id);
                            else n.add(c.chat_id);
                            return n;
                          })}
                          className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)]"
                        >
                          <span className={cn('grid size-5 shrink-0 place-items-center rounded-[6px] border transition-colors', on ? 'border-[#2aabee] bg-[#2aabee] text-white' : 'border-[var(--border-strong,var(--border))]')}>
                            {on && <Check className="size-3.5" strokeWidth={3} />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14px] font-medium">{c.person?.name || c.title}</span>
                            <span className="block truncate text-[12px] text-[var(--muted-foreground)]">
                              {c.linked === 'student' ? 'Oʻquvchi' : c.linked === 'parent' ? 'Ota-ona' : c.linked === 'teacher' ? 'Ustoz' : 'Kirmagan'}
                              {c.username ? ` · @${c.username}` : ''}
                              {c.person?.phone ? ` · ${c.person.phone}` : ''}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </Panel>

        {/* 2. What */}
        <Panel index={3}>
          <PanelBar>
            <PanelTitle title="2. Xabar" meta={`${text.length}/3500`} />
            <Button variant="ghost" size="sm" disabled={!text.trim()} onClick={() => setSaveOpen(true)}>
              <BookmarkPlus /> Shablon qilish
            </Button>
          </PanelBar>
          <div className="space-y-3 p-4">
            <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:thin]">
              {[...templates.map((t) => ({ ...t, saved: true })), ...STARTER_TEMPLATES.filter((s) => !templates.some((t) => t.name === s.name)).map((s, i) => ({ ...s, id: -1 - i, saved: false }))].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setText(t.content);
                    setTplId(t.saved ? t.id : null);
                  }}
                  className={cn(
                    'h-8 shrink-0 rounded-full border px-3 text-[12.5px] font-medium transition-colors',
                    tplId === t.id ? 'border-[#2aabee] bg-[#2aabee] text-white' : 'border-[var(--border)] hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]',
                  )}
                >
                  {t.saved ? '★ ' : ''}{t.name}
                </button>
              ))}
              <Link href="/telegram-bot/templates" className="flex h-8 shrink-0 items-center rounded-full px-3 text-[12.5px] font-medium text-[#2aabee] hover:bg-[#2aabee12]">
                Shablonlar →
              </Link>
            </div>
            <textarea
              ref={area}
              value={text}
              onChange={(e) => {
                setText(e.target.value.slice(0, 3500));
                setTplId(null);
              }}
              rows={7}
              placeholder="Xabar matnini yozing yoki yuqoridan shablon tanlang…"
              className="w-full resize-y rounded-[14px] border border-[var(--border)] bg-[var(--card)] px-4 py-3 text-[14.5px] leading-relaxed outline-none focus:border-[#2aabee] focus:ring-[3px] focus:ring-[#2aabee22]"
            />
            <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-[var(--muted-foreground)]">
              Har kimga oʻz ismi bilan:
              {VARS.map((v) => (
                <button key={v.v} type="button" onClick={() => insert(v.v)} className="rounded-[8px] bg-[color-mix(in_oklab,#2aabee_12%,transparent)] px-2 py-1 font-mono text-[12px] text-[#1e96c8] hover:bg-[color-mix(in_oklab,#2aabee_20%,transparent)]">
                  {v.v}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--border)] px-4 py-3">
            {!reach && counts && <span className="mr-auto text-[13px] text-[var(--warn)]">Bu tanlovda botga ulangan hech kim yoʻq</span>}
            <Button disabled={!canSend} onClick={() => setConfirm(true)} className="bg-[#2aabee] hover:bg-[#229ed9]">
              <Send /> Yuborish{reach ? ` · ${reach} kishiga` : ''}
            </Button>
          </div>
        </Panel>
      </div>

      {/* Preview + history */}
      <div className={cn('min-w-0 space-y-4', !embedded && 'xl:sticky xl:top-4')}>
        <Panel index={4}>
          <PanelBar><PanelTitle title="Telegram’da koʻrinishi" /></PanelBar>
          <div className="bg-[linear-gradient(160deg,#d4e3b5,#b8d2a8_45%,#9fc3b0)] p-4">
            {preview.trim() ? (
              <div className="max-w-[92%] whitespace-pre-wrap break-words rounded-[16px] rounded-bl-[5px] bg-white px-3 py-2 text-[14px] leading-[1.4] text-[#0f1419] shadow-[0_1px_1px_rgba(0,0,0,.12)]">
                {preview}
                <span className="float-right ml-2 mt-1.5 text-[11px] text-[#8a9aa9]">{new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            ) : (
              <p className="py-6 text-center text-[13px] text-white/90">Xabar shu yerda koʻrinadi</p>
            )}
          </div>
        </Panel>

        {!embedded && <Panel index={5}>
          <PanelBar><PanelTitle title="Oxirgi yuborilganlar" /></PanelBar>
          <ul className="max-h-[420px] divide-y divide-[var(--border)] overflow-y-auto">
            {history === null && <li className="p-4 text-center"><Loader2 className="mx-auto size-5 animate-spin text-[var(--faint)]" /></li>}
            {history?.length === 0 && <li className="p-6 text-center text-[13px] text-[var(--muted-foreground)]">Hali yuborilmagan</li>}
            {history?.slice(0, 12).map((h) => {
              const pct = h.total ? Math.round(((h.sent + h.failed) / h.total) * 100) : 0;
              return (
                <li key={h.id} className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{AUD_LABEL[h.audience] || h.audience}{h.group_name ? ` · ${h.group_name}` : ''}</span>
                    {h.status === 'sending' ? <Chip tone="accent" dot>{pct}%</Chip> : <Chip tone={h.failed && !h.sent ? 'bad' : 'ok'}>{h.sent}/{h.total}</Chip>}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[12.5px] text-[var(--muted-foreground)]">{h.text}</p>
                  {h.status === 'sending' && (
                    <span className="mt-2 block h-1 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]">
                      <span className="block h-full rounded-full bg-[#2aabee] transition-[width] duration-500" style={{ width: `${pct}%` }} />
                    </span>
                  )}
                  <p className="mt-1 text-[11.5px] text-[var(--faint)]">
                    {new Date(h.at).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                    {h.failed ? ` · ${h.failed} ta yetmadi` : ''}
                  </p>
                </li>
              );
            })}
          </ul>
        </Panel>}
      </div>

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Yuborilsinmi?</DialogTitle>
            <DialogDescription>
              {AUD_LABEL[aud]}{aud === 'group' && group ? ` (${group.name}${withParents ? ', ota-onalari bilan' : ''})` : ''} — <b>{reach}</b> kishiga Telegram orqali yuboriladi. Yuborilgan xabarni qaytarib boʻlmaydi.
              {personalData && ' Har kimga faqat oʻz login-paroli boradi; tizimga kirmaganlarga yuborilmaydi.'}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-[12px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] p-3 text-[13.5px]">{preview}</div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>Bekor qilish</Button>
            <Button onClick={send} disabled={sending} className="bg-[#2aabee] hover:bg-[#229ed9]">
              {sending ? <Loader2 className="animate-spin" /> : <Send />} Ha, yuborish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Shablon sifatida saqlash</DialogTitle>
            <DialogDescription>Keyingi safar bir bosishda shu matnni tanlaysiz.</DialogDescription>
          </DialogHeader>
          <Input autoFocus value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="Masalan, Toʻlov eslatmasi" onKeyDown={(e) => e.key === 'Enter' && saveTpl()} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setSaveOpen(false)}>Bekor qilish</Button>
            <Button onClick={saveTpl}>Saqlash</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
