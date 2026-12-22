'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  AlertTriangle, CheckCircle2, Copy, ExternalLink, Eye, EyeOff, GraduationCap, Heart, KeyRound, Loader2, MessagesSquare,
  Power, RefreshCw, Smartphone, Users, UsersRound,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Panel, PanelBar, PanelTitle, Stats, Chip, PageLoader } from '@/components/kit';
import { tgAdminApi, apiMessage, type BotStatus, type ClassLink } from '@/services/tgAdminApi';
import { cn } from '@/lib/utils';

const ago = (iso?: string | null) => {
  if (!iso) return null;
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'hozirgina';
  if (s < 3600) return `${Math.floor(s / 60)} daqiqa oldin`;
  if (s < 86400) return `${Math.floor(s / 3600)} soat oldin`;
  return new Date(iso).toLocaleDateString('ru-RU');
};

export default function TelegramBotPage() {
  const [st, setSt] = useState<BotStatus | null>(null);
  const [token, setToken] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cls, setCls] = useState<{ links: ClassLink[]; groups: Array<{ id: number; name: string }> } | null>(null);
  const [linking, setLinking] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [s, c] = await Promise.allSettled([tgAdminApi.status(), tgAdminApi.classes()]);
    if (s.status === 'fulfilled') setSt(s.value);
    else toast.error(apiMessage(s.reason, 'Bot holatini olib boʻlmadi'));
    if (c.status === 'fulfilled') setCls(c.value);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (body: { bot_token?: string; is_active?: boolean }, ok: string) => {
    setBusy(true);
    try {
      setSt(await tgAdminApi.save(body));
      setToken('');
      toast.success(ok);
    } catch (e) {
      toast.error(apiMessage(e, 'Saqlab boʻlmadi'));
    } finally {
      setBusy(false);
    }
  };

  const link = async (chatId: string, groupId: number | null) => {
    setLinking(chatId);
    try {
      setCls(await tgAdminApi.linkClass(chatId, groupId));
      toast.success(groupId ? 'Guruh ulandi — Telegram guruhiga xabar yuborildi' : 'Ulanish olib tashlandi');
    } catch (e) {
      toast.error(apiMessage(e));
    } finally {
      setLinking(null);
    }
  };

  if (!st) return <Panel><PageLoader inline /></Panel>;

  const state: { tone: 'ok' | 'warn' | 'bad' | 'neutral'; label: string; text: string } = !st.configured
    ? { tone: 'neutral', label: 'Ulanmagan', text: 'Bot tokenini kiriting — bot shu zahoti ishga tushadi.' }
    : st.token_ok === false
      ? { tone: 'bad', label: 'Token yaroqsiz', text: 'Telegram bu tokenni tanimayapti. BotFather’dan yangi token olib qayta kiriting.' }
      : !st.active
        ? { tone: 'warn', label: 'Oʻchirilgan', text: 'Bot toʻxtatilgan: xabarlarga javob bermaydi va bildirishnoma yubormaydi.' }
        : st.server_mode === 'polling'
          ? { tone: 'ok', label: 'Ishlayapti (test)', text: 'Lokal test rejimi: bot xabarlarni shu kompyuterdagi server orqali qabul qilyapti.' }
        : st.server_mode === 'local'
          ? { tone: 'warn', label: 'Lokal rejim', text: 'Bu kompyuterdagi server Telegram’ga koʻrinmaydi: webhook faqat asosiy serverda oʻrnatiladi.' }
          : st.webhook?.last_error
            ? { tone: 'warn', label: 'Ogohlantirish', text: `Telegram oxirgi marta xato qaytardi: ${st.webhook.last_error}` }
            : { tone: 'ok', label: 'Ishlayapti', text: 'Bot xabarlarni qabul qiladi va bildirishnomalarni yuboradi.' };

  return (
    <div className="space-y-4">
      {/* Bot card */}
      <section className="kit-rise lg-surface relative overflow-hidden rounded-[24px] p-5 md:p-6" style={{ ['--i' as string]: 2 }}>
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full opacity-50 blur-3xl" style={{ background: 'radial-gradient(closest-side, #2aabee55, transparent)' }} />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            <span className="grid size-16 shrink-0 place-items-center rounded-[18px] bg-[linear-gradient(160deg,#37aee2,#1e96c8)] text-[26px] font-semibold text-white shadow-[0_10px_24px_-12px_#1e96c8]">
              {(st.name || st.username || 'B').slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-[20px] font-semibold tracking-[-0.015em]">{st.name || 'Markaz boti'}</h2>
                <Chip tone={state.tone} dot>{state.label}</Chip>
              </div>
              {st.username ? (
                <a href={st.link || '#'} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-[14px] font-medium text-[#1e96c8] hover:underline">
                  @{st.username} <ExternalLink className="size-3.5" />
                </a>
              ) : (
                <p className="mt-0.5 text-[13.5px] text-[var(--muted-foreground)]">Bot hali ulanmagan</p>
              )}
              <p className="mt-2 max-w-xl text-[13.5px] text-[var(--muted-foreground)]">{state.text}</p>
              {st.configured && (
                <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-[var(--faint)]">
                  <span>Token {st.token_hint}</span>
                  {st.last_update_at && <span>Oxirgi xabar: {ago(st.last_update_at)}</span>}
                  {st.webhook && st.webhook.pending > 0 && <span className="text-[var(--warn)]">Navbatda: {st.webhook.pending}</span>}
                </p>
              )}
            </div>
          </div>
          {st.configured && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <label className="flex h-10 cursor-pointer items-center gap-2.5 rounded-[12px] border border-[var(--border)] bg-[var(--card)] px-3.5 text-[13.5px] font-medium">
                <Power className={cn('size-4', st.active ? 'text-[var(--ok)]' : 'text-[var(--faint)]')} />
                {st.active ? 'Yoqilgan' : 'Oʻchirilgan'}
                <Switch checked={st.active} disabled={busy} onCheckedChange={(v) => save({ is_active: v }, v ? 'Bot yoqildi' : 'Bot oʻchirildi')} aria-label="Botni yoqish" />
              </label>
              <Button variant="outline" size="icon" aria-label="Yangilash" onClick={() => void load()}><RefreshCw /></Button>
              {st.link && (
                <Button asChild>
                  <a href={st.link} target="_blank" rel="noreferrer"><ExternalLink /> Botni ochish</a>
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Token */}
        <form
          className="relative mt-5 grid gap-3 border-t border-[var(--border)] pt-5 md:grid-cols-[1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            if (!token.trim()) return toast.error('Tokenni kiriting');
            void save({ bot_token: token.trim(), is_active: true }, 'Bot ulandi va ishga tushdi');
          }}
        >
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--faint)]" />
            <Input
              type={show ? 'text' : 'password'}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder={st.configured ? 'Yangi token (almashtirish uchun)' : '123456789:AAH… (BotFather bergan token)'}
              autoComplete="off"
              className="pl-9 pr-10 font-mono text-[13.5px]"
            />
            <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Yashirish' : 'Koʻrsatish'} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--faint)] hover:text-[var(--foreground)]">
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          <Button type="submit" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} {st.configured ? 'Tokenni almashtirish' : 'Ulash va ishga tushirish'}
          </Button>
          {!st.configured && (
            <ol className="grid gap-1.5 text-[13px] text-[var(--muted-foreground)] md:col-span-2 md:grid-cols-3">
              {['Telegram’da @BotFather’ni oching va /newbot yuboring', 'Botga nom va username bering', 'BotFather bergan tokenni shu yerga qoʻying'].map((t, i) => (
                <li key={t} className="flex items-start gap-2 rounded-[12px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-3 py-2.5">
                  <span className="tabular grid size-5 shrink-0 place-items-center rounded-full bg-[#2aabee] text-[11px] font-semibold text-white">{i + 1}</span>
                  {t}
                </li>
              ))}
            </ol>
          )}
        </form>
      </section>

      {st.configured && (
        <Stats
          items={[
            { label: 'Oʻquvchilar ulangan', value: st.counts.students, icon: GraduationCap, tone: 'accent' },
            { label: 'Ota-onalar ulangan', value: st.counts.parents, icon: Heart, tone: 'violet' },
            { label: 'Ustozlar ulangan', value: st.counts.teachers ?? 0, icon: Users, tone: 'warn' },
            { label: 'Sinf guruhlari', value: st.counts.classes, icon: UsersRound, tone: 'teal' },
            { label: 'Oila guruhlari', value: st.counts.families, icon: Users, tone: 'ok' },
          ]}
        />
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Class groups */}
        <Panel index={4}>
          <PanelBar>
            <PanelTitle title="Telegram guruhlari" meta={cls ? `${cls.links.length} ta` : undefined} />
          </PanelBar>
          {!cls || cls.links.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <UsersRound className="mx-auto size-8 text-[var(--faint)]" strokeWidth={1.6} />
              <p className="mt-3 font-semibold">Hali guruh yoʻq</p>
              <p className="mx-auto mt-1 max-w-md text-[13.5px] text-[var(--muted-foreground)]">
                Botni Telegram guruhiga qoʻshing va u yerda «🎓 Oʻquv guruhi» tugmasini bosing. Guruh shu roʻyxatda chiqadi — keyin qaysi oʻquv guruhi ekanini tanlaysiz.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {cls.links.map((l) => (
                <li key={l.chat_id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[linear-gradient(160deg,#7dd3fc,#2aabee)] text-[14px] font-semibold text-white">
                    {l.title.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{l.title}</p>
                    <p className="text-[12.5px] text-[var(--muted-foreground)]">
                      {l.kind === 'family' ? `Oila guruhi · ${l.family_kids} ta farzand` : l.group_name ? `Davomat va toʻlovlar → ${l.group_name}` : 'Oʻquv guruhi tanlanmagan'}
                    </p>
                  </div>
                  {l.kind === 'family' ? (
                    <Chip tone="ok" icon={Heart}>Oila</Chip>
                  ) : (
                    <Select value={l.group_id ? String(l.group_id) : 'none'} onValueChange={(v) => void link(l.chat_id, v === 'none' ? null : Number(v))} disabled={linking === l.chat_id}>
                      <SelectTrigger className="h-9 w-full sm:w-[220px]">
                        <SelectValue placeholder="Oʻquv guruhini tanlang" />
                      </SelectTrigger>
                      <SelectContent className="max-h-[320px]">
                        <SelectItem value="none">— Ulanmagan —</SelectItem>
                        {cls.groups.map((g) => (
                          <SelectItem key={g.id} value={String(g.id)}>{g.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* What the bot does */}
        <Panel index={5}>
          <PanelBar><PanelTitle title="Bot nimalar qiladi" /></PanelBar>
          <ul className="space-y-3 px-4 py-4 text-[13.5px]">
            {[
              ['🔐', 'Kirish', 'Oʻquvchi, ota-ona yoki ustoz raqamini tugma bilan yuboradi — parolsiz kiradi.'],
              ['📱', 'Ilova Telegram ichida', 'Menyudagi «Ilmify» tugmasi ilovani ochadi va oʻzi kiritadi.'],
              ['💳', 'Toʻlov cheklari', 'Har toʻlovdan keyin oʻquvchi va ota-onaga chek; sinf guruhiga «toʻladi» xabari.'],
              ['📋', 'Davomat', 'Dars belgilangach sinf guruhiga kelgan/kelmaganlar, oila guruhiga farzand holati.'],
              ['🏆', 'Mock natijalari', 'Natija eʼlon qilinganda PDF karta oʻquvchi va ota-onaga.'],
              ['💬', 'Chat', 'Botga yozilgan har xabar «Chatlar»da; javobingiz Telegram’ga boradi.'],
            ].map(([e, t, d]) => (
              <li key={t} className="flex gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-[color-mix(in_oklab,#2aabee_12%,transparent)] text-[15px]">{e}</span>
                <span className="min-w-0">
                  <span className="block font-medium">{t}</span>
                  <span className="block text-[12.5px] text-[var(--muted-foreground)]">{d}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] px-4 py-3">
            <Smartphone className="size-4 text-[var(--faint)]" />
            <code className="min-w-0 flex-1 truncate text-[12px] text-[var(--muted-foreground)]">{st.web_app_url}</code>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                void navigator.clipboard?.writeText(st.web_app_url);
                toast.success('Havola nusxalandi');
              }}
            >
              <Copy /> Nusxa
            </Button>
          </div>
          <div className="border-t border-[var(--border)] px-4 py-3">
            <Button asChild variant="outline" className="w-full">
              <Link href="/telegram-bot"><MessagesSquare /> Chatlarni ochish{st.counts.unread ? ` · ${st.counts.unread} ta yangi` : ''}</Link>
            </Button>
          </div>
        </Panel>
      </div>

      {st.last_error && st.active && (
        <p className="flex items-start gap-2 rounded-[14px] bg-[color-mix(in_oklab,var(--warn)_10%,transparent)] px-4 py-3 text-[13px]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[var(--warn)]" /> Oxirgi xato: {st.last_error}
        </p>
      )}
    </div>
  );
}
