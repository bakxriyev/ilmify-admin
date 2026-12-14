'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { CalendarOff, CalendarPlus, ChevronLeft, ChevronRight, Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { lmsApi, type DayType, type Lesson, type ScheduleMonth } from '@/services/lmsApi';
import { dayOffApi, todayIso, UZ_MONTHS } from '@/services/intakeApi';
import { apiError } from '@/services/superApi';
import { cn } from '@/lib/utils';

const WEEK = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];
const LABEL: Record<DayType, string> = { lesson: 'Dars', holiday: 'Dam olish', exam: 'Imtihon', revision: 'Takrorlash' };
const SHORT: Record<DayType, string> = { lesson: 'Dars', holiday: 'Dam', exam: 'Imt.', revision: 'Takr.' };
const CELL: Record<DayType, string> = {
  lesson: 'bg-[var(--accent-soft)] text-[var(--accent-ink)]',
  holiday: 'bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[var(--muted-foreground)]',
  exam: 'bg-[color-mix(in_oklab,var(--bad)_13%,transparent)] text-[var(--bad)]',
  revision: 'bg-[color-mix(in_oklab,var(--warn)_16%,transparent)] text-[color-mix(in_oklab,var(--warn)_80%,var(--foreground))]',
};
const shiftMonth = (m: string, by: number) => {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};
const human = (s: string) => {
  const d = new Date(`${s}T00:00:00Z`);
  return `${d.getUTCDate()}-${UZ_MONTHS[d.getUTCMonth()]}`;
};

/** One group's lesson calendar: turn a lesson day into a day off (with a make-up lesson), move, add or remove lessons. */
export function GroupCalendarSheet({ group, onOpenChange }: { group: { id: number; name: string } | null; onOpenChange: (o: boolean) => void }) {
  const [month, setMonth] = useState(todayIso().slice(0, 7));
  const [data, setData] = useState<ScheduleMonth | null>(null);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (group) {
      setMonth(todayIso().slice(0, 7));
      setPicked(null);
    }
  }, [group?.id]);

  useEffect(() => {
    if (!group) return;
    let live = true;
    setLoading(true);
    lmsApi
      .schedule(group.id, month)
      .then((d) => live && setData(d))
      .catch((e) => live && toast.error(apiError(e)))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [group?.id, month, tick]);

  const shown = data && group && data.group.id === group.id && data.month === month ? data : null;
  const byDay = useMemo(() => {
    const m: Record<string, Lesson[]> = {};
    for (const l of shown?.lessons ?? []) (m[l.date.slice(0, 10)] ||= []).push(l);
    return m;
  }, [shown]);
  const [y, mo] = month.split('-').map(Number);
  const lead = (new Date(Date.UTC(y, mo - 1, 1)).getUTCDay() + 6) % 7;
  const total = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, k) => `${month}-${String(k + 1).padStart(2, '0')}`)] as (string | null)[];
  const today = todayIso();
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const c = shown?.counts;

  return (
    <Sheet open={!!group} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-[560px]">
        <SheetHeader className="border-b border-[var(--border)] px-5 py-4 text-left">
          <SheetTitle className="text-[17px]">{group?.name ?? ''}</SheetTitle>
          <SheetDescription>Kunni bosing: dam kuniga aylantiring, ko‘chiring yoki yangi dars qo‘shing.</SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="text-[15px] font-semibold">{UZ_MONTHS[mo - 1][0].toUpperCase() + UZ_MONTHS[mo - 1].slice(1)} {y}</p>
              <p className="text-[12px] tabular-nums text-[var(--muted-foreground)]">
                {c ? `${c.lesson} dars · ${c.holiday} dam olish${c.exam ? ` · ${c.exam} imtihon` : ''}` : '…'}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {loading && <Loader2 className="mr-1 size-4 animate-spin text-[var(--muted-foreground)]" />}
              <button type="button" aria-label="Oldingi oy" onClick={() => { setMonth(shiftMonth(month, -1)); setPicked(null); }} className="grid size-8 place-items-center rounded-full border border-[var(--border)]">
                <ChevronLeft className="size-4" />
              </button>
              <button type="button" onClick={() => { setMonth(today.slice(0, 7)); setPicked(null); }} className="h-8 rounded-full border border-[var(--border)] px-3 text-[12.5px] font-medium">Bugun</button>
              <button type="button" aria-label="Keyingi oy" onClick={() => { setMonth(shiftMonth(month, 1)); setPicked(null); }} className="grid size-8 place-items-center rounded-full border border-[var(--border)]">
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>

          <div className={cn('grid grid-cols-7 gap-1 transition-opacity duration-150', loading && !shown && 'opacity-40')}>
            {WEEK.map((w) => <span key={w} className="pb-1 text-center text-[11px] font-medium text-[var(--muted-foreground)]">{w}</span>)}
            {cells.map((d, k) => {
              if (!d) return <span key={`e${k}`} />;
              const ls = byDay[d] ?? [];
              const l = ls[0];
              const on = picked === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setPicked(on ? null : d)}
                  aria-pressed={on}
                  aria-label={`${human(d)}${l ? `, ${LABEL[l.day_type]}` : ', dars yo‘q'}`}
                  className={cn(
                    'relative flex h-[58px] flex-col items-start rounded-[10px] p-1.5 text-left transition-[box-shadow,transform] duration-150 active:scale-[0.96]',
                    l ? CELL[l.day_type] : 'hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]',
                    on && 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--background)]',
                  )}
                >
                  <span className={cn('text-[12px] font-semibold tabular-nums', d === today && 'grid size-5 place-items-center rounded-full bg-[var(--foreground)] text-[var(--background)]', !l && d !== today && 'text-[var(--muted-foreground)]')}>{Number(d.slice(8))}</span>
                  {l && (
                    <span className={cn('mt-auto block w-full truncate text-[10.5px] font-medium', l.day_type === 'holiday' && 'line-through decoration-1')}>
                      {l.day_type === 'lesson' ? l.start_time?.slice(0, 5) || 'Dars' : <><span className="sm:hidden">{SHORT[l.day_type]}</span><span className="hidden sm:inline">{LABEL[l.day_type]}</span></>}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap gap-3 text-[11.5px] text-[var(--muted-foreground)]">
            {(['lesson', 'holiday', 'exam', 'revision'] as DayType[]).map((t) => (
              <span key={t} className="flex items-center gap-1.5"><span className={cn('size-2.5 rounded-[3px]', CELL[t])} />{LABEL[t]}</span>
            ))}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {picked && group && (
              <motion.div
                key={picked}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
              >
                <DayPanel
                  groupId={group.id}
                  day={picked}
                  lesson={byDay[picked]?.[0] ?? null}
                  onChanged={(next) => {
                    reload();
                    if (next !== undefined) setPicked(next);
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function DayPanel({ groupId, day, lesson, onChanged }: { groupId: number; day: string; lesson: Lesson | null; onChanged: (picked?: string | null) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState(lesson?.note ?? '');
  const [moveTo, setMoveTo] = useState('');
  const [t1, setT1] = useState(lesson?.start_time?.slice(0, 5) ?? '');
  const [t2, setT2] = useState(lesson?.end_time?.slice(0, 5) ?? '');
  useEffect(() => {
    setNote(lesson?.note ?? '');
    setT1(lesson?.start_time?.slice(0, 5) ?? '');
    setT2(lesson?.end_time?.slice(0, 5) ?? '');
    setMoveTo('');
  }, [lesson?.id, lesson?.note, lesson?.start_time, lesson?.end_time]);

  const run = async (key: string, fn: () => Promise<unknown>, ok: string, picked?: string | null) => {
    setBusy(key);
    try {
      await fn();
      toast.success(ok);
      onChanged(picked);
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(null);
    }
  };
  const spin = (k: string) => busy === k && <Loader2 className="size-4 animate-spin" />;

  return (
    <div className="mt-4 rounded-[16px] border border-[var(--border)] p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <p className="text-[15px] font-semibold">{human(day)}</p>
        {lesson && (
          <span className="text-[12px] text-[var(--muted-foreground)]">
            {LABEL[lesson.day_type]}{lesson.attendance ? ` · davomat ${lesson.attendance}` : ''}{lesson.unit ? ` · ${lesson.unit.code}` : ''}
          </span>
        )}
      </div>

      {!lesson ? (
        <div className="space-y-3">
          <p className="text-[13px] text-[var(--muted-foreground)]">Bu kunda dars yo‘q. Qo‘shimcha dars qo‘shish mumkin.</p>
          <div className="grid grid-cols-2 gap-2">
            <Input type="time" value={t1} onChange={(e) => setT1(e.target.value)} aria-label="Boshlanish vaqti" />
            <Input type="time" value={t2} onChange={(e) => setT2(e.target.value)} aria-label="Tugash vaqti" />
          </div>
          <Button
            className="w-full gap-1.5"
            disabled={!!busy}
            onClick={() => run('add', () => lmsApi.addLesson(groupId, { date: day, ...(t1 ? { start_time: t1 } : {}), ...(t2 ? { end_time: t2 } : {}) }), 'Dars qo‘shildi')}
          >
            {spin('add') || <CalendarPlus className="size-4" />} Dars qo‘shish
          </Button>
        </div>
      ) : lesson.day_type === 'holiday' ? (
        <div className="space-y-3">
          {lesson.note && <p className="rounded-[10px] bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] px-3 py-2 text-[13px]">{lesson.note}</p>}
          <Button variant="outline" className="w-full gap-1.5" disabled={!!busy} onClick={() => run('undo', () => lmsApi.updateLesson(lesson.id, { day_type: 'lesson', note: '' }), 'Yana dars kuni')}>
            {spin('undo') || <RotateCcw className="size-4" />} Dars kuniga qaytarish
          </Button>
          <p className="text-[11.5px] text-[var(--muted-foreground)]">Avval qo‘shilgan o‘rniga darsi bo‘lsa, uni o‘sha kunni bosib alohida o‘chiring.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-2 rounded-[12px] bg-[color-mix(in_oklab,var(--foreground)_3.5%,transparent)] p-3">
            <p className="text-[13px] font-semibold">Dam kuniga aylantirish</p>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Sababi: masalan, Mustaqillik kuni" aria-label="Dam olish sababi" />
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                disabled={!!busy}
                className="gap-1.5"
                onClick={() =>
                  run(
                    'off',
                    async () => {
                      const r: any = await dayOffApi.lesson(lesson.id, note.trim() || undefined);
                      if (r?.makeup) toast(`O‘rniga dars: ${human(r.makeup)}`, { icon: '📅' });
                    },
                    'Dam kuni qilindi',
                  )
                }
              >
                {spin('off') || <CalendarOff className="size-4" />} O‘rniga dars qo‘shib
              </Button>
              <Button variant="outline" disabled={!!busy} onClick={() => run('off2', () => lmsApi.updateLesson(lesson.id, { day_type: 'holiday', note: note.trim() || 'Dam olish kuni' }), 'Dam kuni qilindi')}>
                {spin('off2')} Faqat dam kuni
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[13px] font-semibold">Kun turi</p>
            <div className="flex flex-wrap gap-1.5">
              {(['lesson', 'exam', 'revision'] as DayType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={!!busy || lesson.day_type === t}
                  onClick={() => run(`t-${t}`, () => lmsApi.updateLesson(lesson.id, { day_type: t }), `${LABEL[t]} deb belgilandi`)}
                  className={cn('h-8 rounded-full border px-3 text-[12.5px] font-medium', lesson.day_type === t ? 'border-transparent ' + CELL[t] : 'border-[var(--border)]')}
                >
                  {LABEL[t]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[13px] font-semibold">Vaqt va sana</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_1.3fr]">
              <Input type="time" value={t1} onChange={(e) => setT1(e.target.value)} aria-label="Boshlanish vaqti" />
              <Input type="time" value={t2} onChange={(e) => setT2(e.target.value)} aria-label="Tugash vaqti" />
              <Input type="date" value={moveTo} onChange={(e) => setMoveTo(e.target.value)} aria-label="Boshqa kunga ko‘chirish" className="col-span-2 sm:col-span-1" />
            </div>
            <Button
              variant="outline"
              className="w-full"
              disabled={!!busy || (!moveTo && t1 === (lesson.start_time?.slice(0, 5) ?? '') && t2 === (lesson.end_time?.slice(0, 5) ?? ''))}
              onClick={() =>
                run(
                  'move',
                  () => lmsApi.updateLesson(lesson.id, { ...(moveTo ? { date: moveTo } : {}), ...(t1 ? { start_time: t1 } : {}), ...(t2 ? { end_time: t2 } : {}) }),
                  moveTo ? `${human(moveTo)} ga ko‘chirildi` : 'Vaqt saqlandi',
                  moveTo ? null : undefined,
                )
              }
            >
              {spin('move')} {moveTo ? `${human(moveTo)} ga ko‘chirish` : 'Saqlash'}
            </Button>
          </div>

          <button
            type="button"
            disabled={!!busy}
            onClick={() => run('rm', () => lmsApi.removeLesson(lesson.id), 'Dars o‘chirildi')}
            className="flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--bad)] hover:underline disabled:opacity-50"
          >
            {spin('rm') || <Trash2 className="size-3.5" />} Darsni o‘chirish
          </button>
        </div>
      )}
    </div>
  );
}
