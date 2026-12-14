'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { CheckSquare, ChevronLeft, ChevronRight, Loader2, Plus, Trash2, Wand2, X } from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DAY_LABEL, lmsApi, THEME_BG, type DayType, type Lesson, type Level, type ScheduleMonth, type Unit } from '@/services/lmsApi';
import { apiError } from '@/services/superApi';
import { PageHead } from '@/components/super/kit';
import { GroupPicker, lastGroup, rememberGroup, useGroups } from '@/components/lms/GroupPicker';
import { cn } from '@/lib/utils';

const TYPES: DayType[] = ['lesson', 'holiday', 'exam', 'revision'];
const TYPE_STYLE: Record<DayType, string> = {
  lesson: 'bg-[var(--accent-soft)] text-[var(--accent-ink)]',
  holiday: 'bg-[color-mix(in_oklab,var(--foreground)_7%,transparent)] text-[var(--muted-foreground)] line-through decoration-1',
  exam: 'bg-[color-mix(in_oklab,var(--bad)_13%,transparent)] text-[var(--bad)]',
  revision: 'bg-[color-mix(in_oklab,var(--warn)_16%,transparent)] text-[color-mix(in_oklab,var(--warn)_80%,var(--foreground))]',
};
const DOT: Record<DayType, string> = { lesson: 'var(--accent)', holiday: 'var(--faint)', exam: 'var(--bad)', revision: 'var(--warn)' };
const WEEK = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];
const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];

const pad = (n: number) => String(n).padStart(2, '0');
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const shiftMonth = (m: string, by: number) => {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(y, mo - 1 + by, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
const monthTitle = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return `${MONTHS[mo - 1]} ${y}`;
};

export default function SchedulePage() {
  return (
    <Layout>
      <Suspense fallback={<div className="p-6"><Skeleton className="h-96 rounded-[22px]" /></div>}>
        <Schedule />
      </Suspense>
    </Layout>
  );
}

function Schedule() {
  const router = useRouter();
  const sp = useSearchParams();
  const groups = useGroups();
  const group = Number(sp.get('group')) || lastGroup() || groups?.[0]?.id || 0;
  const month = /^\d{4}-\d{2}$/.test(sp.get('month') || '') ? sp.get('month')! : todayStr().slice(0, 7);
  const go = (g: number, m: string) => router.replace(`/lms/schedule?group=${g}&month=${m}`, { scroll: false });

  const [data, setData] = useState<ScheduleMonth | null>(null);
  const [units, setUnits] = useState<Unit[]>([]);
  const [levels, setLevels] = useState<Level[]>([]);
  const [open, setOpen] = useState<{ lesson: Lesson | null; date: string } | null>(null);
  const [select, setSelect] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [auto, setAuto] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    Promise.all([lmsApi.units(), lmsApi.levels()])
      .then(([u, l]) => {
        if (!live) return;
        setUnits(u);
        setLevels(l.levels);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!group) return;
    let live = true;
    lmsApi
      .schedule(group, month)
      .then((d) => live && setData(d))
      .catch((e) => {
        if (!live) return;
        toast.error(apiError(e, 'Jadvalni yuklab bo‘lmadi'));
        setData(null);
      });
    return () => {
      live = false;
    };
  }, [group, month, tick]);

  const shown = data && data.group.id === group && data.month === month ? data : null;
  const unitsMode = shown?.homework_mode === 'units';
  const byDate = useMemo(() => {
    const m = new Map<string, Lesson[]>();
    for (const l of shown?.lessons || []) m.set(l.date, [...(m.get(l.date) || []), l]);
    return m;
  }, [shown]);

  const cells = useMemo(() => {
    const [y, mo] = month.split('-').map(Number);
    const first = new Date(y, mo - 1, 1);
    const lead = (first.getDay() + 6) % 7;
    const days = new Date(y, mo, 0).getDate();
    const out: (string | null)[] = Array(lead).fill(null);
    for (let d = 1; d <= days; d++) out.push(`${month}-${pad(d)}`);
    while (out.length % 7) out.push(null);
    return out;
  }, [month]);

  const patch = (l: Lesson) => setData((d) => (d ? { ...d, lessons: d.lessons.map((x) => (x.id === l.id ? l : x)) } : d));
  const today = todayStr();

  const bulk = async (b: { day_type?: DayType; lms_unit_id?: number | null }) => {
    try {
      const rows = await lmsApi.bulkLessons(picked, b);
      setData((d) => (d ? { ...d, lessons: d.lessons.map((x) => rows.find((r) => r.id === x.id) || x) } : d));
      toast.success(`${rows.length} ta kun yangilandi`);
      setPicked([]);
      setSelect(false);
      setTick((t) => t + 1);
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 p-4 pb-28 md:p-6">
      <PageHead
        title="Dars jadvali"
        sub="Kunni bosing: dam olish, imtihon yoki takrorlash qiling, unit biriktiring. Dam olish kunlari to‘lov va davomatda hisoblanmaydi."
        action={
          unitsMode ? (
            <Button variant="outline" onClick={() => setAuto(true)} disabled={!group}><Wand2 /> Unitlarni avtomatik</Button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <GroupPicker groups={groups} value={group} onChange={(g) => go(g, month)} />
        <div className="lg-chrome flex h-10 items-center rounded-[12px] p-0.5">
          <button type="button" aria-label="Oldingi oy" onClick={() => go(group, shiftMonth(month, -1))} className="grid size-9 place-items-center rounded-[10px] hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]"><ChevronLeft className="size-4" /></button>
          <span className="w-[132px] text-center text-[14px] font-semibold tabular-nums">{monthTitle(month)}</span>
          <button type="button" aria-label="Keyingi oy" onClick={() => go(group, shiftMonth(month, 1))} className="grid size-9 place-items-center rounded-[10px] hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]"><ChevronRight className="size-4" /></button>
        </div>
        {month !== today.slice(0, 7) && <Button variant="ghost" size="sm" onClick={() => go(group, today.slice(0, 7))}>Bugun</Button>}
        <Button variant={select ? 'default' : 'outline'} className="ml-auto" onClick={() => { setSelect((s) => !s); setPicked([]); }} disabled={!shown?.lessons.length}>
          <CheckSquare /> {select ? 'Tanlash yoqilgan' : 'Bir nechta kun'}
        </Button>
      </div>

      {shown && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-[var(--muted-foreground)]">
          {TYPES.map((t) => (
            <span key={t} className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: DOT[t] }} /> {DAY_LABEL[t]} <b className="font-semibold tabular-nums text-[var(--foreground)]">{shown.counts[t] || 0}</b>
            </span>
          ))}
        </div>
      )}

      {!group ? (
        <p className="lg-surface rounded-[22px] px-6 py-12 text-center text-sm text-[var(--muted-foreground)]">Guruhni tanlang</p>
      ) : !shown ? (
        <Skeleton className="h-[520px] rounded-[22px]" />
      ) : (
        <div className="lg-surface overflow-hidden rounded-[22px]">
          <div className="grid grid-cols-7 border-b border-[var(--border)] text-center text-[12px] font-semibold text-[var(--faint)]">
            {WEEK.map((w) => <div key={w} className="py-2">{w}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((d, i) => {
              const ls = d ? byDate.get(d) || [] : [];
              const isToday = d === today;
              return (
                <div key={i} className={cn('relative min-h-[76px] border-b border-r border-[var(--border)] p-1 sm:min-h-[104px] sm:p-1.5 [&:nth-child(7n)]:border-r-0', !d && 'bg-[color-mix(in_oklab,var(--foreground)_2%,transparent)]')}>
                  {d && (
                    <>
                      <button
                        type="button"
                        onClick={() => !select && setOpen({ lesson: null, date: d })}
                        aria-label={`${d} kuniga dars qo‘shish`}
                        className={cn('group/day mb-1 flex w-full items-center justify-between rounded-[8px] px-1 text-[12px] tabular-nums', select ? 'cursor-default' : 'hover:bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)]')}
                      >
                        <span className={cn('grid size-6 place-items-center rounded-full font-semibold', isToday ? 'bg-[var(--accent)] text-white' : ls.length ? 'text-[var(--foreground)]' : 'text-[var(--faint)]')}>{Number(d.slice(8))}</span>
                        {!select && <Plus className="size-3.5 text-[var(--faint)] opacity-0 transition-opacity group-hover/day:opacity-100" />}
                      </button>
                      <div className="space-y-1">
                        {ls.map((l) => {
                          const on = picked.includes(l.id);
                          return (
                            <button
                              key={l.id}
                              type="button"
                              onClick={() => (select ? setPicked((p) => (on ? p.filter((x) => x !== l.id) : [...p, l.id])) : setOpen({ lesson: l, date: d }))}
                              className={cn(
                                'block w-full rounded-[8px] px-1.5 py-1 text-left text-[11.5px] font-medium leading-tight transition-[box-shadow,transform] duration-150 active:scale-[0.97] sm:text-[12px]',
                                TYPE_STYLE[l.day_type],
                                on && 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--card)]',
                              )}
                            >
                              <span className="block truncate">{l.day_type === 'lesson' ? (l.start_time ? <><span className="sm:hidden">{l.start_time.slice(0, 2)}</span><span className="hidden sm:inline">{l.start_time}</span></> : 'Dars') : DAY_LABEL[l.day_type]}</span>
                              {l.unit && l.day_type !== 'holiday' && (
                                <span className="mt-0.5 flex items-center gap-1 truncate text-[10.5px] font-semibold">
                                  <span className="size-1.5 shrink-0 rounded-full" style={{ background: THEME_BG[l.unit.theme] }} />
                                  <span className="truncate">{l.unit.code || l.unit.title}</span>
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {select && (
        <div className="lg-panel lg-materialize fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+76px)] z-40 mx-auto flex max-w-3xl flex-wrap items-center gap-2 rounded-[20px] p-2.5 md:bottom-6">
          <span className="px-2 text-[13.5px] font-semibold tabular-nums">{picked.length} kun</span>
          {TYPES.map((t) => (
            <Button key={t} size="sm" variant="outline" disabled={!picked.length} onClick={() => bulk({ day_type: t })}>{DAY_LABEL[t]}</Button>
          ))}
          {unitsMode && (
            <select
              aria-label="Tanlangan kunlarga unit"
              disabled={!picked.length}
              value=""
              onChange={(e) => bulk({ lms_unit_id: e.target.value === 'none' ? null : Number(e.target.value) })}
              className="h-8 rounded-[10px] border border-[var(--border-strong)] bg-[var(--card)] px-2 text-[13px]"
            >
              <option value="">Unit…</option>
              <option value="none">Unitsiz</option>
              {units.map((u) => <option key={u.id} value={u.id}>{u.code} {u.title}</option>)}
            </select>
          )}
          <button type="button" aria-label="Tanlashni yopish" onClick={() => { setSelect(false); setPicked([]); }} className="ml-auto grid size-8 place-items-center rounded-full hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]"><X className="size-4" /></button>
        </div>
      )}

      {open && (
        <DayDialog
          key={`${open.lesson?.id || 'n'}-${open.date}`}
          group={group}
          date={open.date}
          lesson={open.lesson}
          units={units}
          unitsMode={unitsMode}
          onClose={() => setOpen(null)}
          onSaved={(l, added) => {
            if (added) setTick((t) => t + 1);
            else patch(l);
          }}
          onDeleted={(id) => setData((d) => (d ? { ...d, lessons: d.lessons.filter((x) => x.id !== id) } : d))}
        />
      )}

      {auto && (
        <AutoDialog
          group={group}
          month={month}
          levels={levels}
          units={units}
          onClose={() => setAuto(false)}
          onDone={() => setTick((t) => t + 1)}
        />
      )}
    </div>
  );
}

function DayDialog({ group, date, lesson, units, unitsMode, onClose, onSaved, onDeleted }: {
  group: number;
  date: string;
  lesson: Lesson | null;
  units: Unit[];
  unitsMode: boolean;
  onClose: () => void;
  onSaved: (l: Lesson, added: boolean) => void;
  onDeleted: (id: number) => void;
}) {
  const [f, setF] = useState({
    day_type: lesson?.day_type || ('lesson' as DayType),
    unit: lesson?.unit?.id ?? (null as number | null),
    note: lesson?.note || '',
    date,
    start_time: lesson?.start_time || '',
    end_time: lesson?.end_time || '',
  });
  const [busy, setBusy] = useState(false);
  const pretty = new Date(`${date}T00:00:00`).toLocaleDateString('uz-UZ', { weekday: 'long', day: 'numeric', month: 'long' });

  const save = async () => {
    setBusy(true);
    try {
      const body = {
        day_type: f.day_type,
        note: f.note,
        ...(unitsMode ? { lms_unit_id: f.day_type === 'holiday' ? null : f.unit } : {}),
        ...(f.start_time ? { start_time: f.start_time } : {}),
        ...(f.end_time ? { end_time: f.end_time } : {}),
      };
      if (lesson) {
        const l = await lmsApi.updateLesson(lesson.id, { ...body, ...(f.date !== date ? { date: f.date } : {}) });
        onSaved(l, f.date !== date);
      } else {
        onSaved(await lmsApi.addLesson(group, { ...body, date: f.date }), true);
      }
      toast.success('Saqlandi');
      onClose();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="first-letter:uppercase">{pretty}</DialogTitle>
          <DialogDescription>{lesson ? 'Kunni o‘zgartiring' : 'Bu kunga qo‘shimcha dars qo‘shiladi'}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div role="radiogroup" aria-label="Kun turi" className="grid grid-cols-4 gap-1 rounded-[12px] bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] p-1">
            {TYPES.map((t) => (
              <button key={t} type="button" role="radio" aria-checked={f.day_type === t} onClick={() => setF({ ...f, day_type: t })} className={cn('h-9 rounded-[9px] text-[12.5px] font-semibold transition-colors', f.day_type === t ? 'bg-[var(--card)] shadow-[0_1px_3px_rgb(15_23_42/0.14)]' : 'text-[var(--muted-foreground)]')}>
                <span className="mr-1 inline-block size-1.5 rounded-full align-middle" style={{ background: DOT[t] }} />
                {DAY_LABEL[t]}
              </button>
            ))}
          </div>
          {f.day_type === 'holiday' && <p className="-mt-2 text-[12.5px] text-[var(--muted-foreground)]">Dam olish kuni: dars bo‘lmaydi, to‘lov va davomatda hisoblanmaydi, unit ochilmaydi.</p>}

          {unitsMode && f.day_type !== 'holiday' && (
            <div className="space-y-1.5">
              <Label htmlFor="d-unit">Unit</Label>
              <select id="d-unit" value={f.unit ?? ''} onChange={(e) => setF({ ...f, unit: Number(e.target.value) || null })} className="h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--card)] px-3 text-[14px]">
                <option value="">Unitsiz</option>
                {units.map((u) => <option key={u.id} value={u.id}>{u.code ? `${u.code} · ` : ''}{u.title}</option>)}
              </select>
              <p className="text-[12px] text-[var(--faint)]">O‘quvchi shu kuni unitni ko‘radi. Oldingi kunlar ochiq qoladi, keyingilari yashirin.</p>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1.5"><Label htmlFor="d-date">Sana</Label><Input id="d-date" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} className="px-2" /></div>
            <div className="space-y-1.5"><Label htmlFor="d-st">Boshlanadi</Label><Input id="d-st" type="time" value={f.start_time} onChange={(e) => setF({ ...f, start_time: e.target.value })} className="px-2" /></div>
            <div className="space-y-1.5"><Label htmlFor="d-et">Tugaydi</Label><Input id="d-et" type="time" value={f.end_time} onChange={(e) => setF({ ...f, end_time: e.target.value })} className="px-2" /></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="d-note">Izoh</Label><Input id="d-note" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder={f.day_type === 'holiday' ? 'Navro‘z bayrami' : f.day_type === 'exam' ? 'Mock test, 1–3 unitlar' : 'Ixtiyoriy'} /></div>
          {lesson && (lesson.attendance > 0 || lesson.homework > 0) && (
            <p className="text-[12.5px] text-[var(--muted-foreground)]">Bu kunda {lesson.attendance > 0 && `${lesson.attendance} ta davomat`}{lesson.attendance > 0 && lesson.homework > 0 && ' va '}{lesson.homework > 0 && 'uy vazifasi'} bor — kunni o‘chirib bo‘lmaydi, faqat turini o‘zgartirasiz.</p>
          )}
        </div>
        <DialogFooter className="flex-row gap-2">
          {lesson && !lesson.attendance && !lesson.homework && (
            <Button
              variant="ghost"
              className="mr-auto text-[var(--bad)] hover:text-[var(--bad)]"
              onClick={async () => {
                try {
                  await lmsApi.removeLesson(lesson.id);
                  onDeleted(lesson.id);
                  toast.success('Kun o‘chirildi');
                  onClose();
                } catch (e) {
                  toast.error(apiError(e));
                }
              }}
            >
              <Trash2 /> O‘chirish
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button onClick={save} disabled={busy}>{busy && <Loader2 className="animate-spin" />} {lesson ? 'Saqlash' : 'Qo‘shish'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AutoDialog({ group, month, levels, units, onClose, onDone }: { group: number; month: string; levels: Level[]; units: Unit[]; onClose: () => void; onDone: () => void }) {
  const [level, setLevel] = useState<number>(levels[0]?.id || 0);
  const [from, setFrom] = useState(`${month}-01`);
  const [overwrite, setOverwrite] = useState(false);
  const [busy, setBusy] = useState(false);
  const count = level ? units.filter((u) => u.level_id === level).length : units.length;
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Unitlarni avtomatik biriktirish</DialogTitle>
          <DialogDescription>Tanlangan sanadan boshlab har bir dars kuniga navbatdagi unit qo‘yiladi. Dam olish kunlari o‘tkazib yuboriladi.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="a-lv">Daraja</Label>
            <select id="a-lv" value={level} onChange={(e) => setLevel(Number(e.target.value))} className="h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--card)] px-3 text-[14px]">
              <option value={0}>Barcha unitlar</option>
              {levels.map((l) => <option key={l.id} value={l.id}>{l.name} · {l.units} unit</option>)}
            </select>
          </div>
          <div className="space-y-1.5"><Label htmlFor="a-from">Qaysi kundan</Label><Input id="a-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <label className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--border)] px-3.5 py-2.5 text-[13.5px]">
            Unit qo‘yilgan kunlarni ham qayta yozish
            <Switch checked={overwrite} onCheckedChange={setOverwrite} aria-label="Qayta yozish" />
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button
            disabled={!count || busy}
            onClick={async () => {
              setBusy(true);
              try {
                const r = await lmsApi.autoUnits(group, { ...(level ? { level_id: level } : { unit_ids: units.map((u) => u.id) }), from, overwrite });
                toast.success(`${r.assigned} ta kunga unit qo‘yildi`);
                rememberGroup(group);
                onDone();
                onClose();
              } catch (e) {
                toast.error(apiError(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <Loader2 className="animate-spin" />} {count} ta unitni joylash
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
