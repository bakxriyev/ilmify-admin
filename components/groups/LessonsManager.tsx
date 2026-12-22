'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { CalendarPlus, CalendarRange, Loader2, Plus, Trash2 } from 'lucide-react';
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
const WEEKDAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];

/** Lesson days are stored as UTC calendar days, so they are read from the text, not the local clock. */
const ymd = (l: Lesson) => String(l.date).slice(0, 10);
const weekday = (day: string) => WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()];
const startOf = (l?: Lesson) => (l?.start_time || l?.time || '').slice(0, 5);
const endOf = (l?: Lesson) => (l?.end_time || '').slice(0, 5);

/** A group's lessons: add one or many, delete one, several or all. */
export function LessonsManager({ groupId, parity, weekdays }: { groupId: number; parity?: Lesson['parity']; weekdays?: Lesson['weekdays'] }) {
  const [lessons, setLessons] = useState<Lesson[] | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [one, setOne] = useState(false);
  const [many, setMany] = useState(false);
  const [confirm, setConfirm] = useState<{ ids: number[] } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await lessonsApi.getByGroup(String(groupId));
      data.sort((a, b) => ymd(a).localeCompare(ymd(b)) || startOf(a).localeCompare(startOf(b)));
      setLessons(data);
      // Keep only the ticks of lessons that still exist.
      setPicked((p) => new Set(data.map((l) => Number(l.id)).filter((id) => p.has(id))));
    } catch (e) {
      toast.error(apiError(e, 'Darslarni yuklashda xatolik'));
      setLessons((x) => x || []);
    }
  }, [groupId]);

  useEffect(() => {
    void load();
  }, [load]);

  const months = useMemo(() => {
    const map = new Map<string, Lesson[]>();
    for (const l of lessons || []) map.set(ymd(l).slice(0, 7), [...(map.get(ymd(l).slice(0, 7)) || []), l]);
    return [...map.entries()];
  }, [lessons]);

  const total = lessons?.length || 0;
  const last = lessons?.[total - 1];

  const toggle = (ids: number[], on: boolean) =>
    setPicked((p) => {
      const n = new Set(p);
      for (const id of ids) {
        if (on) n.add(id);
        else n.delete(id);
      }
      return n;
    });

  const remove = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      const done = await lessonsApi.deleteMany(confirm.ids);
      if (done === confirm.ids.length) toast.success(`${done} ta dars o‘chirildi`);
      else toast.error(`${confirm.ids.length} ta darsdan ${done} tasi o‘chirildi. Qolganini qayta urinib ko‘ring.`);
      setConfirm(null);
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="lg-surface space-y-4 rounded-2xl p-5 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold">
          Darslar <span className="text-sm font-normal tabular-nums text-[var(--muted-foreground)]">{lessons ? `${total} ta` : ''}</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setOne(true)}><Plus /> Bitta dars</Button>
          <Button type="button" size="sm" onClick={() => setMany(true)}><CalendarRange /> Ko‘p dars qo‘shish</Button>
        </div>
      </header>

      {lessons === null ? (
        <div className="space-y-2"><Skeleton className="h-11 rounded-lg" /><Skeleton className="h-11 rounded-lg" /></div>
      ) : total === 0 ? (
        <p className="py-6 text-center text-sm text-[var(--muted-foreground)]">Hali dars yo‘q. «Ko‘p dars qo‘shish» bilan bir necha oylik jadvalni birdan yarating.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-3 py-2">
            <label className="flex cursor-pointer items-center gap-2 text-[13.5px] font-medium">
              <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={picked.size === total} onChange={(e) => toggle(lessons.map((l) => Number(l.id)), e.target.checked)} />
              Hammasini tanlash
            </label>
            <Button type="button" variant="destructive" size="sm" disabled={!picked.size} onClick={() => setConfirm({ ids: [...picked] })}>
              <Trash2 /> Tanlanganlarni o‘chirish{picked.size ? ` (${picked.size})` : ''}
            </Button>
          </div>

          <div className="max-h-[520px] space-y-4 overflow-y-auto pr-1">
            {months.map(([month, list]) => {
              const ids = list.map((l) => Number(l.id));
              return (
                <div key={month}>
                  <label className="sticky top-0 z-10 flex cursor-pointer items-center gap-2 bg-[var(--card)] px-3 py-1.5 text-[13px] font-semibold">
                    <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={ids.every((id) => picked.has(id))} onChange={(e) => toggle(ids, e.target.checked)} />
                    {MONTHS[Number(month.slice(5)) - 1]} {month.slice(0, 4)}
                    <span className="font-normal tabular-nums text-[var(--muted-foreground)]">{list.length} ta</span>
                  </label>
                  <ul className="divide-y divide-[var(--border)]">
                    {list.map((l) => {
                      const id = Number(l.id);
                      const day = ymd(l);
                      return (
                        <li key={id} className={cn('flex items-center gap-3 px-3 py-2', picked.has(id) && 'bg-[var(--accent-soft)]')}>
                          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                            <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={picked.has(id)} onChange={(e) => toggle([id], e.target.checked)} />
                            <span className="w-7 text-right text-[15px] font-semibold tabular-nums">{Number(day.slice(8))}</span>
                            <span className="min-w-0 flex-1 truncate text-[13.5px]">
                              {weekday(day)}
                              <span className="ml-2 tabular-nums text-[var(--muted-foreground)]">{startOf(l)}{endOf(l) && `–${endOf(l)}`}</span>
                              {l.day_type === 'holiday' && <span className="ml-2 text-[var(--bad)]">Dam kuni</span>}
                            </span>
                          </label>
                          <button type="button" onClick={() => setConfirm({ ids: [id] })} aria-label={`${day} darsini o‘chirish`} className="grid size-8 shrink-0 place-items-center rounded-lg text-[var(--faint)] hover:bg-[color-mix(in_oklab,var(--bad)_10%,transparent)] hover:text-[var(--bad)]">
                            <Trash2 className="size-4" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </>
      )}

      {one && (
        <OneLesson
          groupId={groupId}
          parity={parity || last?.parity || 'everyday'}
          weekdays={weekdays || last?.weekdays || null}
          start={startOf(last)}
          end={endOf(last)}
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
          defaults={{ parity: parity || last?.parity || undefined, weekdays: weekdays || last?.weekdays || undefined, start: startOf(last), end: endOf(last) }}
          onSuccess={load}
        />
      )}

      <Dialog open={!!confirm} onOpenChange={(v) => !v && !busy && setConfirm(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{confirm?.ids.length === 1 ? 'Dars o‘chirilsinmi?' : `${confirm?.ids.length} ta dars o‘chirilsinmi?`}</DialogTitle>
            <DialogDescription>Darsdagi davomat yozuvlari ham o‘chadi. Bu amalni ortga qaytarib bo‘lmaydi.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirm(null)}>Bekor qilish</Button>
            <Button type="button" variant="destructive" disabled={busy} onClick={() => void remove()}>
              {busy ? <Loader2 className="animate-spin" /> : <Trash2 />} Ha, o‘chirish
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
