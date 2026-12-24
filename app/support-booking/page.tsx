'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { CalendarClock, CalendarOff, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import Layout from '@/components/Layout';
import { Avatar, Chip, EmptyState, IconButton, PageHeader, PageShell, Panel, PanelBar, PanelTitle, Pager, SearchField, Segmented, TableSkeleton, type Tone } from '@/components/kit';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { MONTHS, fail, inputCls, onlyDigits } from '@/components/referral/shared';
import { studentPhoto, teacherPhoto } from '@/lib/photos';
import { cn } from '@/lib/utils';
import { todayIso } from '@/services/intakeApi';
import { supportBookingApi, type Booking, type BookingOverview, type BookingRule, type BookingSettings, type BookingStatus, type BookingTeacher } from '@/services/supportBookingApi';

const WEEK = ['Du', 'Se', 'Cho', 'Pa', 'Ju', 'Sha', 'Yak'];
const WEEK_FULL = ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'];
const daysText = (days: number[]) =>
  days.length === 7 ? 'Har kuni' : days.join() === '1,2,3,4,5,6' ? 'Yakshanbadan boshqa' : days.length === 1 ? WEEK_FULL[days[0] - 1] : days.map((d) => WEEK[d - 1]).join(', ');
const dateText = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d}-${MONTHS[m - 1]}, ${WEEK_FULL[(new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7].toLowerCase()}`;
};
const toMin = (v: string) => (/^\d\d:\d\d$/.test(v) ? Number(v.slice(0, 2)) * 60 + Number(v.slice(3)) : NaN);
const toTime = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;

const STATUS: Record<BookingStatus, { label: string; tone: Tone }> = {
  pending: { label: 'Javob kutmoqda', tone: 'warn' },
  accepted: { label: 'Qabul qilindi', tone: 'ok' },
  rejected: { label: 'Ustoz rad etdi', tone: 'bad' },
  cancelled: { label: 'Bekor qilindi', tone: 'neutral' },
  expired: { label: 'Javobsiz qoldi', tone: 'bad' },
  done: { label: 'Bo‘lib o‘tdi', tone: 'ok' },
  missed: { label: 'O‘quvchi kelmadi', tone: 'bad' },
};
const BY: Record<string, string> = { student: 'o‘quvchi', teacher: 'ustoz', admin: 'admin' };

export default function SupportBookingPage() {
  return (
    <Layout>
      <SupportBooking />
    </Layout>
  );
}

type Run = (what: () => Promise<BookingOverview>, done: string) => Promise<boolean>;

function SupportBooking() {
  const [o, setO] = useState<BookingOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => supportBookingApi.overview().then((r) => (setO(r), setFailed(false))).catch(() => setFailed(true)), []);
  useEffect(() => {
    load();
    const id = setInterval(() => document.visibilityState === 'visible' && load(), 30_000);
    return () => clearInterval(id);
  }, [load]);

  const run: Run = async (what, done) => {
    setBusy(true);
    try {
      setO(await what());
      toast.success(done);
      return true;
    } catch (e) {
      fail(e, 'Saqlab bo‘lmadi');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const s = o?.settings;
  const ready = o?.teachers.some((t) => t.rules.length);
  return (
    <PageShell>
      <PageHeader
        title="Support bron"
        subtitle="O‘quvchi support ustozning bo‘sh vaqtini bron qiladi, ustoz qabul qiladi yoki rad etadi."
        actions={
          <label className={cn('lg-chrome flex h-11 cursor-pointer items-center gap-3 rounded-[13px] pl-4 pr-3 text-[14px] font-semibold', (busy || !o) && 'cursor-default opacity-60')}>
            <span className="min-w-[82px]">{!s ? 'Yuklanmoqda' : s.enabled ? 'Yoqilgan' : 'O‘chirilgan'}</span>
            <Switch checked={!!s?.enabled} disabled={busy || !o} onCheckedChange={(on) => run(() => supportBookingApi.save({ enabled: on }), on ? 'Bron qilish yoqildi' : 'Bron qilish o‘chirildi')} aria-label="Bron qilishni yoqish yoki o‘chirish" />
          </label>
        }
      />
      {!o || !s ? (
        <Panel index={1}>{failed ? <EmptyState icon={CalendarClock} title="Ma’lumot yuklanmadi" text="Sahifani yangilab, qayta urinib ko‘ring." /> : <TableSkeleton rows={4} cols={3} />}</Panel>
      ) : (
        <>
          {s.enabled && !ready && <p className="kit-rise rounded-[14px] bg-[color-mix(in_oklab,var(--warn)_12%,transparent)] px-4 py-3 text-[13.5px]">Bron yoqilgan, lekin hali birorta ustozga vaqt kiritilmagan. O‘quvchilarda bo‘lim vaqt qo‘shilgach ochiladi.</p>}
          <Timetables o={o} busy={busy} run={run} />
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Rules key={JSON.stringify(s)} s={s} busy={busy} run={run} />
            <DaysOff o={o} busy={busy} run={run} />
          </div>
          <Bookings o={o} run={run} />
        </>
      )}
    </PageShell>
  );
}

/* ---------------------------------------------------------------- timetables */

function Timetables({ o, busy, run }: { o: BookingOverview; busy: boolean; run: Run }) {
  const [edit, setEdit] = useState<{ teacher: BookingTeacher | null; rule?: BookingRule } | null>(null);
  const [drop, setDrop] = useState<{ teacher: BookingTeacher; rule: BookingRule } | null>(null);
  const shown = o.teachers.filter((t) => t.support || t.rules.length);
  return (
    <Panel index={1}>
      <PanelBar>
        <PanelTitle title="Ustozlarning qabul vaqtlari" />
        <Button size="sm" onClick={() => setEdit({ teacher: null })} disabled={!o.teachers.length}><Plus /> Vaqt qo‘shish</Button>
      </PanelBar>
      {!shown.length ? (
        <EmptyState icon={CalendarClock} title="Support ustoz yo‘q" text="“Vaqt qo‘shish” orqali istalgan ustozga qabul vaqti kiriting: qaysi kunlar, soat nechadan nechagacha, necha daqiqadan va bir vaqtda nechta o‘quvchi." />
      ) : (
        <ul className="divide-y divide-[var(--border)]">
          {shown.map((t) => (
            <li key={t.id} className="grid gap-x-6 gap-y-3 px-4 py-4 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)] md:px-5">
              <div className="flex min-w-0 items-start gap-3">
                <Avatar src={teacherPhoto(t.photo)} first={t.name.split(' ')[0]} last={t.name.split(' ')[1]} seed={t.id} size={40} />
                <div className="min-w-0">
                  <p className="truncate text-[14.5px] font-semibold" title={t.name}>{t.name}</p>
                  <p className="tabular mt-0.5 line-clamp-2 text-[12.5px] text-[var(--faint)]">{t.upcoming ? `${t.upcoming} ta kutilayotgan bron` : t.groups || (t.support ? 'Support ustoz' : 'Asosiy ustoz')}</p>
                </div>
              </div>
              <div className="min-w-0">
                {t.rules.length > 0 && (
                  <ul className="mb-2 grid gap-2">
                    {t.rules.map((r) => (
                      <li key={r.id} className="flex items-center gap-3 rounded-[14px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] py-2 pl-3.5 pr-1.5">
                        <div className="tabular min-w-0 flex-1">
                          <p className="flex flex-wrap items-baseline gap-x-3 text-[14px] font-semibold">
                            {r.start}–{r.end} <span className="text-[13px] font-medium text-[var(--muted-foreground)]">{daysText(r.days)}</span>
                          </p>
                          <p className="mt-0.5 text-[12.5px] text-[var(--muted-foreground)]">
                            {r.slot_minutes} daqiqadan, kuniga {r.slots} ta vaqt. Bir vaqtda {r.capacity} o‘quvchi
                          </p>
                        </div>
                        <IconButton label={`${t.name}, ${r.start}–${r.end}: o‘zgartirish`} disabled={busy} onClick={() => setEdit({ teacher: t, rule: r })}><Pencil /></IconButton>
                        <IconButton label={`${t.name}, ${r.start}–${r.end}: o‘chirish`} tone="bad" disabled={busy} onClick={() => setDrop({ teacher: t, rule: r })}><Trash2 /></IconButton>
                      </li>
                    ))}
                  </ul>
                )}
                <button type="button" disabled={busy} onClick={() => setEdit({ teacher: t })} className="inline-flex h-9 items-center gap-1.5 rounded-[10px] px-2 text-[13px] font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
                  <Plus className="size-4" /> {t.rules.length ? 'Yana vaqt qo‘shish' : 'Vaqt kiritish'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {edit && <RuleDialog o={o} teacher={edit.teacher} rule={edit.rule} onClose={() => setEdit(null)} run={run} />}
      <AlertDialog open={!!drop} onOpenChange={(v) => !v && setDrop(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Bu vaqt jadvaldan olinsinmi?</AlertDialogTitle>
            <AlertDialogDescription>
              {drop?.teacher.name}, {drop && daysText(drop.rule.days)}, {drop?.rule.start}–{drop?.rule.end}. Yangi bron qilib bo‘lmaydi, avval qilingan bronlar saqlanib qoladi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Yopish</AlertDialogCancel>
            <AlertDialogAction onClick={() => drop && run(() => supportBookingApi.removeRule(drop.rule.id), 'Vaqt jadvaldan olindi')}>Jadvaldan olish</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  );
}

function RuleDialog({ o, teacher, rule, onClose, run }: { o: BookingOverview; teacher: BookingTeacher | null; rule?: BookingRule; onClose: () => void; run: Run }) {
  const [who, setWho] = useState(teacher?.id ?? 0);
  const [days, setDays] = useState<number[]>(rule?.days ?? [1, 3, 5]);
  const [start, setStart] = useState(rule?.start ?? '14:00');
  const [end, setEnd] = useState(rule?.end ?? '18:00');
  const [slot, setSlot] = useState(String(rule?.slot_minutes ?? 30));
  const [cap, setCap] = useState(String(rule?.capacity ?? 1));
  const [busy, setBusy] = useState(false);
  const a = toMin(start);
  const z = toMin(end);
  const step = Number(slot);
  const bad = !who
    ? 'Ustozni tanlang'
    : !days.length
      ? 'Kamida bitta kunni tanlang'
      : !(z > a)
        ? 'Tugash vaqti boshlanishidan keyin bo‘lsin'
        : !(step >= 5 && step <= 240)
          ? 'Qabul davomiyligi 5 dan 240 daqiqagacha'
          : z - a < step
            ? `Bu oraliqqa ${step} daqiqalik bitta qabul ham sig‘maydi`
            : !(+cap >= 1 && +cap <= 100)
              ? 'O‘quvchilar soni 1 dan 100 gacha'
              : '';
  const slots = bad && who ? [] : Number.isFinite(a) && z > a && step >= 5 ? Array.from({ length: Math.floor((z - a) / step) }, (_, i) => a + i * step) : [];
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bad || busy) return;
    setBusy(true);
    const v = { days: [...days].sort(), start, end, slot_minutes: step, capacity: Number(cap) };
    const ok = await run(() => (rule ? supportBookingApi.editRule(rule.id, v) : supportBookingApi.addRule({ teacher_id: who, ...v })), 'Qabul vaqti saqlandi');
    setBusy(false);
    if (ok) onClose();
  };
  return (
    <Dialog open onOpenChange={(v) => !v && !busy && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <form onSubmit={save} className="grid min-w-0 gap-5">
          <DialogHeader>
            <DialogTitle>{rule ? 'Qabul vaqtini o‘zgartirish' : 'Qabul vaqti qo‘shish'}</DialogTitle>
            <DialogDescription>{teacher ? teacher.name : 'Shu vaqtlar o‘quvchilarga bron qilish uchun ochiladi.'}{rule ? '. Avval qilingan bronlar o‘z vaqtida qoladi.' : ''}</DialogDescription>
          </DialogHeader>
          {!teacher && (
            <label className="min-w-0 text-[13px] font-medium">
              Ustoz
              <select value={who} aria-label="Ustoz" onChange={(e) => setWho(Number(e.target.value))} className={cn(inputCls, 'mt-1.5')}>
                <option value={0}>Tanlang</option>
                {[true, false].map((sup) => {
                  const list = o.teachers.filter((t) => t.support === sup);
                  return list.length ? <optgroup key={String(sup)} label={sup ? 'Support ustozlar' : 'Asosiy ustozlar'}>{list.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup> : null;
                })}
              </select>
            </label>
          )}
          <fieldset>
            <legend className="mb-1.5 text-[13px] font-medium">Hafta kunlari</legend>
            <div className="grid grid-cols-7 gap-1.5">
              {WEEK.map((d, i) => {
                const on = days.includes(i + 1);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    aria-label={WEEK_FULL[i]}
                    onClick={() => setDays(on ? days.filter((x) => x !== i + 1) : [...days, i + 1])}
                    className={cn(
                      'h-11 min-w-0 rounded-[11px] border text-[13px] font-semibold transition-[background-color,border-color,transform] duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                      on ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]',
                    )}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-4">
            <label className="min-w-0 text-[13px] font-medium">Soat nechadan<input type="time" required value={start} onChange={(e) => setStart(e.target.value)} className={cn(inputCls, 'mt-1.5')} /></label>
            <label className="min-w-0 text-[13px] font-medium">Soat nechagacha<input type="time" required value={end} onChange={(e) => setEnd(e.target.value)} className={cn(inputCls, 'mt-1.5')} /></label>
            <label className="min-w-0 text-[13px] font-medium">Bitta qabul, daqiqa<input inputMode="numeric" maxLength={3} value={slot} onChange={(e) => setSlot(onlyDigits(e.target.value))} className={cn(inputCls, 'mt-1.5')} /></label>
            <label className="min-w-0 text-[13px] font-medium">Bir vaqtda o‘quvchi<input inputMode="numeric" maxLength={3} value={cap} onChange={(e) => setCap(onlyDigits(e.target.value))} className={cn(inputCls, 'mt-1.5')} /></label>
          </div>
          <div className="min-h-[74px] rounded-[14px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-3.5 py-3">
            {bad ? (
              <p className={cn('text-[13px]', who ? 'text-[var(--bad)]' : 'text-[var(--muted-foreground)]')} role={who ? 'alert' : undefined}>{who ? bad : 'Ustozni tanlang. Keyin o‘quvchi ko‘radigan vaqtlar shu yerda chiqadi.'}</p>
            ) : (
              <>
                <p className="text-[12.5px] text-[var(--muted-foreground)]">O‘quvchi ko‘radigan vaqtlar: kuniga {slots.length} ta, jami {slots.length * Number(cap)} o‘rin</p>
                <p className="tabular mt-1.5 flex flex-wrap gap-1.5">
                  {slots.slice(0, 12).map((m) => <span key={m} className="rounded-[7px] bg-[var(--card)] px-2 py-1 text-[12.5px] font-medium ring-1 ring-[var(--border)]">{toTime(m)}</span>)}
                  {slots.length > 12 && <span className="px-1 py-1 text-[12.5px] text-[var(--faint)]">yana {slots.length - 12} ta</span>}
                </p>
                {(z - a) % step > 0 && <p className="mt-1.5 text-[12px] text-[var(--faint)]">Oxirgi {(z - a) % step} daqiqa bo‘sh qoladi.</p>}
              </>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Bekor qilish</Button>
            <Button type="submit" disabled={!!bad || busy}>{busy && <Loader2 className="animate-spin" />} Saqlash</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------ rules, days off */

function Rules({ s, busy, run }: { s: BookingSettings; busy: boolean; run: Run }) {
  const [v, setV] = useState({ days_ahead: String(s.days_ahead), notice_minutes: String(s.notice_minutes), remind_minutes: String(s.remind_minutes), max_active: String(s.max_active) });
  const FIELDS: { k: keyof typeof v; label: string; hint: string; len: number }[] = [
    { k: 'days_ahead', label: 'Necha kun oldinga', hint: 'Bugundan boshlab ochiq kunlar', len: 2 },
    { k: 'max_active', label: 'Bir o‘quvchida faol bron', hint: 'Shuncha brondan keyin kutadi', len: 2 },
    { k: 'notice_minutes', label: 'Kamida necha daqiqa oldin', hint: 'Undan kech bron qilib bo‘lmaydi', len: 4 },
    { k: 'remind_minutes', label: 'Eslatma, daqiqa oldin', hint: '0 bo‘lsa, eslatma bormaydi', len: 4 },
  ];
  const dirty = FIELDS.some((f) => v[f.k] !== String(s[f.k]));
  const empty = FIELDS.some((f) => v[f.k] === '');
  return (
    <Panel index={2}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => supportBookingApi.save(Object.fromEntries(FIELDS.map((f) => [f.k, Number(v[f.k])]))), 'Saqlandi');
        }}
        className="p-5"
      >
        <h2 className="mb-4 text-[15px] font-semibold tracking-[-0.01em]">Bron qoidalari</h2>
        <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <label key={f.k} className="min-w-0 text-[13px] font-medium">
              {f.label}
              <input inputMode="numeric" maxLength={f.len} value={v[f.k]} onChange={(e) => setV({ ...v, [f.k]: onlyDigits(e.target.value) })} className={cn(inputCls, 'mt-1.5')} />
              <span className="mt-1 block text-[12px] font-normal text-[var(--faint)]">{f.hint}</span>
            </label>
          ))}
        </fieldset>
        <Button type="submit" className="mt-5 h-10 px-5" disabled={!dirty || empty || busy}>Saqlash</Button>
      </form>
    </Panel>
  );
}

function DaysOff({ o, busy, run }: { o: BookingOverview; busy: boolean; run: Run }) {
  const [day, setDay] = useState('');
  const [who, setWho] = useState(0);
  const [reason, setReason] = useState('');
  const [ask, setAsk] = useState(false);
  const hit = o.bookings.filter((b) => b.day === day && !b.past && (b.status === 'pending' || b.status === 'accepted') && (!who || b.teacher.id === who)).length;
  const add = async () => {
    if (await run(() => supportBookingApi.addDayOff({ day, teacher_id: who || undefined, reason: reason.trim() || undefined }), 'Kun yopildi')) {
      setDay('');
      setReason('');
    }
  };
  return (
    <Panel index={2}>
      <div className="p-5">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Qabul bo‘lmaydigan kunlar</h2>
        <form onSubmit={(e) => (e.preventDefault(), hit ? setAsk(true) : void add())} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input type="date" required min={todayIso()} value={day} aria-label="Kun" onChange={(e) => setDay(e.target.value)} className={inputCls} />
          <select value={who} aria-label="Kim uchun" onChange={(e) => setWho(Number(e.target.value))} className={inputCls}>
            <option value={0}>Hamma ustozlar</option>
            {o.teachers.filter((t) => t.rules.length).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <input value={reason} maxLength={120} aria-label="Sababi" placeholder="Sababi (ixtiyoriy)" onChange={(e) => setReason(e.target.value)} className={inputCls} />
          <Button type="submit" variant="outline" className="h-11" disabled={!day || busy}><CalendarOff /> Kunni yopish</Button>
        </form>
        {o.days_off.length > 0 && (
          <ul className="mt-4 divide-y divide-[var(--border)] border-t border-[var(--border)]">
            {o.days_off.map((d) => (
              <li key={d.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-medium">{dateText(d.day)}</p>
                  <p className="truncate text-[12.5px] text-[var(--faint)]">{[d.teacher?.name ?? 'Hamma ustozlar', d.reason].filter(Boolean).join(', ')}</p>
                </div>
                <IconButton label={`${dateText(d.day)}: qayta ochish`} disabled={busy} onClick={() => run(() => supportBookingApi.removeDayOff(d.id), 'Kun qayta ochildi')}><X /></IconButton>
              </li>
            ))}
          </ul>
        )}
      </div>
      <AlertDialog open={ask} onOpenChange={setAsk}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{day && dateText(day)}: {hit} ta bron bor</AlertDialogTitle>
            <AlertDialogDescription>Kun yopilsa, ular bekor qilinadi. O‘quvchilarga va ustozga sababi bilan xabar boradi.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Yopish</AlertDialogCancel>
            <AlertDialogAction onClick={add}>Kunni yopish</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  );
}

/* ------------------------------------------------------------------ bookings */

type Tab = 'next' | 'past';
const PER = 30;
const isOpen = (b: Booking) => !b.past && (b.status === 'pending' || b.status === 'accepted');

function Bookings({ o, run }: { o: BookingOverview; run: Run }) {
  const [tab, setTab] = useState<Tab>('next');
  const [q, setQ] = useState('');
  const [who, setWho] = useState(0);
  const [page, setPage] = useState(1);
  const [drop, setDrop] = useState<Booking | null>(null);
  const [reason, setReason] = useState('');
  const next = o.bookings.filter(isOpen).length;
  const rows = useMemo(() => {
    const word = q.trim().toLowerCase();
    return o.bookings
      .filter((b) => isOpen(b) === (tab === 'next') && (!who || b.teacher.id === who) && (!word || `${b.student.name} ${b.teacher.name} ${b.topic ?? ''}`.toLowerCase().includes(word)))
      .sort((x, y) => (tab === 'next' ? x.starts_at.localeCompare(y.starts_at) : y.starts_at.localeCompare(x.starts_at)));
  }, [o.bookings, tab, q, who]);
  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const at = Math.min(page, pages);
  const busy = o.teachers.filter((t) => o.bookings.some((b) => b.teacher.id === t.id));
  return (
    <Panel index={3}>
      <PanelBar>
        <PanelTitle title="Bronlar" meta={o.bookings.length ? `${rows.length} ta` : undefined} />
        {busy.length > 1 && (
          <select value={who} aria-label="Ustoz" onChange={(e) => (setWho(Number(e.target.value)), setPage(1))} className="kit-field h-9 min-w-0 max-w-[200px] rounded-[11px] px-2.5 text-[13px] text-[var(--foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]">
            <option value={0}>Hamma ustozlar</option>
            {busy.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        )}
        <SearchField value={q} onChange={(v) => (setQ(v), setPage(1))} placeholder="Ism yoki mavzu" className="w-full sm:w-52" />
        <Segmented<Tab> id="booking-tab" value={tab} onChange={(v) => (setTab(v), setPage(1))} options={[{ value: 'next', label: 'Kutilayotgan', count: next }, { value: 'past', label: 'Tarix', count: o.bookings.length - next }]} />
      </PanelBar>
      {!rows.length ? (
        <p className="px-5 py-10 text-[13.5px] text-[var(--muted-foreground)]">{q || who ? 'Hech narsa topilmadi.' : tab === 'next' ? 'Hozir kutilayotgan bron yo‘q.' : 'Hali o‘tgan bron yo‘q.'}</p>
      ) : (
        <ul className="divide-y divide-[var(--border)]">
          {rows.slice((at - 1) * PER, at * PER).map((b) => (
            <li key={b.id} className="grid grid-cols-[minmax(0,1fr)_32px] items-center gap-x-4 gap-y-2 px-4 py-3.5 md:px-5 lg:grid-cols-[170px_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_32px]">
              <div className="tabular">
                <p className="text-[14px] font-semibold">{b.start}–{b.end}</p>
                <p className="text-[12.5px] text-[var(--muted-foreground)]">{dateText(b.day)}</p>
              </div>
              <Link href={`/students/${b.student.id}`} className="flex min-w-0 items-center gap-2.5 rounded-[8px] hover:text-[var(--accent-ink)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] max-lg:col-span-2 max-lg:row-start-2">
                <Avatar src={studentPhoto(b.student.photo)} first={b.student.name.split(' ')[0]} last={b.student.name.split(' ')[1]} seed={b.student.id} size={32} />
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-medium">{b.student.name}</span>
                  <span className="block truncate text-[12px] text-[var(--faint)]" title={b.topic ?? undefined}>{b.topic || b.student.groups || 'Mavzu yozilmagan'}</span>
                </span>
              </Link>
              <p className="min-w-0 truncate text-[13.5px] text-[var(--muted-foreground)] max-lg:col-span-2">{b.teacher.name}</p>
              <div className="min-w-0 max-lg:col-span-2">
                <Chip tone={STATUS[b.status].tone} dot>{STATUS[b.status].label}</Chip>
                {(b.reason || (b.status === 'cancelled' && b.closed_by)) && <p className="mt-1 line-clamp-2 text-[12px] text-[var(--faint)]">{[b.status === 'cancelled' && b.closed_by ? `${BY[b.closed_by] ?? b.closed_by} tomonidan` : '', b.reason].filter(Boolean).join(': ')}</p>}
              </div>
              <div className="col-start-2 row-start-1 lg:col-start-5">{isOpen(b) && <IconButton label={`${b.student.name}, ${b.start}: bronni bekor qilish`} tone="bad" onClick={() => (setReason(''), setDrop(b))}><X /></IconButton>}</div>
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && <Pager page={at} totalPages={pages} onPage={setPage} summary={`${rows.length} ta bron`} />}
      <Dialog open={!!drop} onOpenChange={(v) => !v && setDrop(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bron bekor qilinsinmi?</DialogTitle>
            <DialogDescription>{drop && `${drop.student.name}, ${dateText(drop.day)}, ${drop.start}. O‘quvchiga ham, ustozga ham xabar boradi.`}</DialogDescription>
          </DialogHeader>
          <input value={reason} maxLength={200} aria-label="Sababi" placeholder="Sababi (o‘quvchi ko‘radi)" onChange={(e) => setReason(e.target.value)} className={inputCls} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDrop(null)}>Yopish</Button>
            <Button
              className="bg-[var(--bad)] text-white hover:brightness-95"
              onClick={async () => {
                const b = drop!;
                setDrop(null);
                await run(() => supportBookingApi.cancel(b.id, reason.trim()), 'Bron bekor qilindi');
              }}
            >
              Bronni bekor qilish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
