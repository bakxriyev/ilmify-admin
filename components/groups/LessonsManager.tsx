'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { CalendarPlus, CalendarRange, ChevronLeft, ChevronRight, Loader2, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import GenerateLessonsModal from '@/components/generateLessonsModal';
import { lessonsApi, type Lesson } from '@/services/lessonsApi';
import { apiError } from '@/services/superApi';
import { cn } from '@/lib/utils';

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const WEEK = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];

/** Lesson days are stored as UTC calendar days, so they are read from the text, not the local clock. */
const ymd = (l: Lesson) => String(l.date).slice(0, 10);
const startOf = (l?: Lesson) => (l?.start_time || l?.time || '').slice(0, 5);
const endOf = (l?: Lesson) => (l?.end_time || '').slice(0, 5);
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' });
const human = (day: string) => `${Number(day.slice(8))}-${MONTHS[Number(day.slice(5, 7)) - 1].toLowerCase()}`;
const shiftMonth = (m: string, by: number) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1 + by, 1)).toISOString().slice(0, 7);

/** The month as whole weeks starting on Monday; null = a cell outside the month. */
function monthCells(month: string): (string | null)[] {
  const [y, m] = month.split('-').map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= count; d++) cells.push(`${month}-${String(d).padStart(2, '0')}`);
  while (cells.length % 7) cells.push(null);
  return cells;
}

/** A group's lessons on a calendar: tap days, then add or delete them together. */
export function LessonsManager({ groupId, parity, weekdays }: { groupId: number; parity?: Lesson['parity']; weekdays?: Lesson['weekdays'] }) {
  const [lessons, setLessons] = useState<Lesson[] | null>(null);
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [time, setTime] = useState<{ start: string; end: string } | null>(null);
  const [one, setOne] = useState(false);
  const [many, setMany] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState<'add' | 'delete' | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await lessonsApi.getByGroup(String(groupId));
      data.sort((a, b) => ymd(a).localeCompare(ymd(b)) || startOf(a).localeCompare(startOf(b)));
      setLessons(data);
    } catch (e) {
      toast.error(apiError(e, 'Darslarni yuklashda xatolik'));
      setLessons((x) => x || []);
    }
  }, [groupId]);

  useEffect(() => {
    void load();
  }, [load]);

  const byDay = useMemo(() => {
    const map = new Map<string, Lesson[]>();
    for (const l of lessons || []) map.set(ymd(l), [...(map.get(ymd(l)) || []), l]);
    return map;
  }, [lessons]);

  const total = lessons?.length || 0;
  const last = lessons?.[total - 1];
  const start = time?.start ?? startOf(last);
  const end = time?.end ?? endOf(last);
  const useParity = parity || last?.parity || 'everyday';
  const useWeekdays = weekdays || last?.weekdays || 'mon-sat';

  const now = today();
  const cells = monthCells(month);
  const monthLessons = (lessons || []).filter((l) => ymd(l).startsWith(month));
  const freeDays = [...picked].filter((d) => !byDay.has(d)).sort();
  const delDays = [...picked].filter((d) => byDay.has(d));
  const delIds = delDays.flatMap((d) => byDay.get(d)!.map((l) => Number(l.id)));
  const upcoming = (lessons || []).filter((l) => ymd(l) >= now).length;

  const toggle = (days: string[], on?: boolean) =>
    setPicked((p) => {
      const n = new Set(p);
      const add = on ?? !days.every((d) => n.has(d));
      for (const d of days) {
        if (add) n.add(d);
        else n.delete(d);
      }
      return n;
    });

  const addPicked = async () => {
    if (!start) return void toast.error('Boshlanish vaqtini kiriting');
    if (end && end <= start) return void toast.error('Tugash vaqti boshlanishidan keyin bo‘lsin');
    setBusy('add');
    let made = 0;
    try {
      for (const date of freeDays) {
        await lessonsApi.create({ group_id: groupId, date, time: start, start_time: start, end_time: end || undefined, parity: useParity, weekdays: useParity === 'everyday' ? useWeekdays : undefined });
        made++;
        toggle([date], false);
      }
      toast.success(`${made} ta dars qo‘shildi`);
    } catch (err) {
      toast.error(`${made} ta qo‘shildi. ${apiError(err, 'Darsni qo‘shishda xatolik')}`);
    } finally {
      await load();
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy('delete');
    try {
      const done = await lessonsApi.deleteMany(delIds);
      if (done === delIds.length) {
        toast.success(`${done} ta dars o‘chirildi`);
        toggle(delDays, false);
      } else toast.error(`${delIds.length} ta darsdan ${done} tasi o‘chirildi. Qolganini qayta urinib ko‘ring.`);
      setConfirm(false);
      await load();
    } finally {
      setBusy(null);
    }
  };

  const link = 'rounded-full border border-[var(--border)] px-3 py-1.5 text-[12.5px] font-medium transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-ink)] disabled:pointer-events-none disabled:opacity-40';

  return (
    <section className="lg-surface min-w-0 rounded-[22px]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-4 md:px-5">
        <div>
          <h2 className="text-[16px] font-semibold tracking-[-0.01em]">Dars kunlari</h2>
          <p className="tabular mt-0.5 text-[12.5px] text-[var(--faint)]">{lessons ? `Jami ${total} ta · oldinda ${upcoming} ta` : 'Yuklanmoqda…'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setOne(true)}><Plus /> Bitta dars</Button>
          <Button type="button" size="sm" onClick={() => setMany(true)}><CalendarRange /> Jadval bo‘yicha qo‘shish</Button>
        </div>
      </header>

      <div className="space-y-3 px-3 py-4 md:px-5">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setMonth((m) => shiftMonth(m, -1))} aria-label="Oldingi oy" className="grid size-9 place-items-center rounded-full border border-[var(--border)] hover:bg-[var(--accent-soft)]"><ChevronLeft className="size-4" /></button>
          <p className="min-w-[150px] text-center text-[15px] font-semibold">{MONTHS[Number(month.slice(5)) - 1]} {month.slice(0, 4)}</p>
          <button type="button" onClick={() => setMonth((m) => shiftMonth(m, 1))} aria-label="Keyingi oy" className="grid size-9 place-items-center rounded-full border border-[var(--border)] hover:bg-[var(--accent-soft)]"><ChevronRight className="size-4" /></button>
          {month !== now.slice(0, 7) && (
            <button type="button" onClick={() => setMonth(now.slice(0, 7))} className={link}>Bugun</button>
          )}
          <span className="tabular ml-auto text-[12.5px] text-[var(--faint)]">{monthLessons.length} ta dars</span>
        </div>

        {lessons === null ? (
          <Skeleton className="h-[330px] rounded-2xl" />
        ) : (
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {WEEK.map((w, i) => (
              <button
                key={w}
                type="button"
                title="Shu ustundagi kunlarni tanlash"
                onClick={() => toggle(cells.filter((c, n): c is string => !!c && n % 7 === i))}
                className={cn('rounded-lg py-1 text-[11.5px] font-semibold uppercase tracking-wide text-[var(--faint)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-ink)]', i === 6 && 'text-[var(--bad)]')}
              >
                {w}
              </button>
            ))}
            {cells.map((day, i) => {
              if (!day) return <span key={i} />;
              const list = byDay.get(day);
              const on = picked.has(day);
              const holiday = list?.some((l) => l.day_type === 'holiday');
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${human(day)}${list ? `, ${list.length} ta dars` : ', dars yo‘q'}`}
                  onClick={() => toggle([day])}
                  className={cn(
                    'flex h-[52px] flex-col items-center justify-center rounded-[12px] border text-[14px] font-semibold tabular-nums transition-all active:scale-95 sm:h-[62px]',
                    list
                      ? 'border-transparent bg-[var(--accent)] text-white shadow-sm hover:bg-[var(--accent-hover)]'
                      : 'border-dashed border-[var(--border)] text-[var(--foreground)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]',
                    holiday && 'bg-[var(--bad)] hover:bg-[var(--bad)]',
                    day < now && list && 'opacity-55',
                    on && !list && 'border-solid border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)] ring-2 ring-[var(--accent)]',
                    on && list && 'bg-[var(--bad)] opacity-100 ring-2 ring-[var(--bad)] ring-offset-2 ring-offset-[var(--card)] hover:bg-[var(--bad)]',
                  )}
                >
                  <span className={cn('leading-none', day === now && 'underline decoration-2 underline-offset-4')}>{Number(day.slice(8))}</span>
                  <span className="mt-1 h-3 text-[10.5px] font-medium leading-none opacity-90">
                    {list ? (list.length > 1 ? `${list.length} dars` : startOf(list[0])) : on ? '+' : ''}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={link} disabled={!monthLessons.length} onClick={() => toggle([...new Set(monthLessons.map(ymd))], true)}>Shu oydagi darslarni tanlash</button>
          <button type="button" className={link} disabled={!total} onClick={() => toggle([...byDay.keys()], true)}>Barcha darslarni tanlash</button>
        </div>

        {picked.size === 0 ? (
          <p className="rounded-2xl bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-4 py-3 text-[13px] text-[var(--muted-foreground)]">
            Bo‘sh kunni bosing — dars <b>qo‘shiladi</b>. Ko‘k (darsli) kunni bosing — <b>o‘chiriladi</b>. Bir nechta kunni birga tanlash mumkin.
          </p>
        ) : (
          <div className="sticky bottom-3 z-10 space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13.5px] font-semibold">{picked.size} kun tanlandi</p>
              <button type="button" onClick={() => setPicked(new Set())} className="flex items-center gap-1 text-[12.5px] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"><X className="size-3.5" /> Bekor qilish</button>
            </div>
            {freeDays.length > 0 && (
              <div className="flex flex-wrap items-end gap-2">
                <div className="space-y-1"><Label htmlFor="pick-start" className="text-[12px]">Boshlanish</Label><Input id="pick-start" type="time" value={start} onChange={(e) => setTime({ start: e.target.value, end })} className="h-9 w-[118px]" /></div>
                <div className="space-y-1"><Label htmlFor="pick-end" className="text-[12px]">Tugash</Label><Input id="pick-end" type="time" value={end} onChange={(e) => setTime({ start, end: e.target.value })} className="h-9 w-[118px]" /></div>
                <Button type="button" className="ml-auto" disabled={!!busy} onClick={() => void addPicked()}>
                  {busy === 'add' ? <Loader2 className="animate-spin" /> : <CalendarPlus />} {freeDays.length} ta dars qo‘shish
                </Button>
              </div>
            )}
            {delIds.length > 0 && (
              <Button type="button" variant="destructive" className="w-full" disabled={!!busy} onClick={() => setConfirm(true)}>
                <Trash2 /> {delIds.length} ta darsni o‘chirish
              </Button>
            )}
          </div>
        )}
      </div>

      {one && (
        <OneLesson
          groupId={groupId}
          parity={useParity}
          weekdays={useWeekdays}
          start={start}
          end={end}
          taken={(lessons || []).map((l) => `${ymd(l)} ${startOf(l)}`)}
          onClose={() => setOne(false)}
          onDone={load}
        />
      )}
      {many && (
        <GenerateLessonsModal
          open
          onOpenChange={setMany}
          groupId={groupId}
          takenDays={(lessons || []).map(ymd)}
          defaults={{ parity: parity || last?.parity || undefined, weekdays: weekdays || last?.weekdays || undefined, start, end }}
          onSuccess={load}
        />
      )}

      <Dialog open={confirm} onOpenChange={(v) => !v && !busy && setConfirm(false)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{delIds.length === 1 ? 'Dars o‘chirilsinmi?' : `${delIds.length} ta dars o‘chirilsinmi?`}</DialogTitle>
            <DialogDescription>
              {delDays.sort().slice(0, 6).map(human).join(', ')}{delDays.length > 6 ? ` va yana ${delDays.length - 6} kun` : ''}. Darsdagi davomat yozuvlari ham o‘chadi. Bu amalni ortga qaytarib bo‘lmaydi.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={!!busy} onClick={() => setConfirm(false)}>Bekor qilish</Button>
            <Button type="button" variant="destructive" disabled={!!busy} onClick={() => void remove()}>
              {busy === 'delete' ? <Loader2 className="animate-spin" /> : <Trash2 />} Ha, o‘chirish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function OneLesson({ groupId, parity, weekdays, start: s, end: e, taken, onClose, onDone }: {
  groupId: number; parity: NonNullable<Lesson['parity']>; weekdays: Lesson['weekdays']; start: string; end: string; taken: string[];
  onClose: () => void; onDone: () => Promise<void>;
}) {
  const [date, setDate] = useState('');
  const [start, setStart] = useState(s);
  const [end, setEnd] = useState(e);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!date || !start) return void toast.error('Sana va boshlanish vaqtini kiriting');
    if (end && end <= start) return void toast.error('Tugash vaqti boshlanishidan keyin bo‘lsin');
    if (taken.includes(`${date} ${start}`)) return void toast.error('Shu kuni shu vaqtda dars allaqachon bor');
    setBusy(true);
    try {
      await lessonsApi.create({ group_id: groupId, date, time: start, start_time: start, end_time: end || undefined, parity, weekdays: parity === 'everyday' ? weekdays || 'mon-sat' : undefined });
      toast.success('Dars qo‘shildi');
      await onDone();
      onClose();
    } catch (err) {
      toast.error(apiError(err, 'Darsni qo‘shishda xatolik'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><CalendarPlus className="size-4" /> Bitta dars qo‘shish</DialogTitle>
          <DialogDescription>Qo‘shimcha yoki qoldirilgan dars uchun.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="space-y-1.5"><Label htmlFor="one-date">Sana</Label><Input id="one-date" type="date" value={date} onChange={(ev) => setDate(ev.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label htmlFor="one-start">Boshlanish</Label><Input id="one-start" type="time" value={start} onChange={(ev) => setStart(ev.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="one-end">Tugash</Label><Input id="one-end" type="time" value={end} onChange={(ev) => setEnd(ev.target.value)} /></div>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button type="button" disabled={busy} onClick={() => void save()}>{busy && <Loader2 className="animate-spin" />} Qo‘shish</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
