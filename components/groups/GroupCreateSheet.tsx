'use client';

import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { BookOpen, Check, ChevronLeft, ChevronRight, Languages, Loader2 } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import api from '@/lib/api';
import { apiError } from '@/services/superApi';
import { teachersApi, type Teacher } from '@/services/teachersApi';
import { roomsApi, type Room } from '@/services/roomsApi';
import { todayIso, UZ_MONTHS } from '@/services/intakeApi';
import { cn } from '@/lib/utils';
import { BranchField } from '@/components/shell/BranchField';

type Parity = 'odd' | 'even' | 'everyday';
interface GLevel { id: string; name: string; title: string }

const WEEK = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];
const PARITY: { key: Parity; label: string; days: string }[] = [
  { key: 'odd', label: 'Toq kunlar', days: 'Du · Ch · Ju' },
  { key: 'even', label: 'Juft kunlar', days: 'Se · Pa · Sh' },
  { key: 'everyday', label: 'Har kuni', days: 'Du – Ju / Sh' },
];
const DURATIONS = [1, 3, 6, 9, 12];

/** JS weekdays (0 = Sun) a group meets on; mirrors the backend's lesson generator. */
export function lessonDays(parity: Parity, weekdays: 'mon-fri' | 'mon-sat'): number[] {
  if (parity === 'odd') return [1, 3, 5];
  if (parity === 'even') return [2, 4, 6];
  return weekdays === 'mon-fri' ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6];
}
const iso = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
const utc = (s: string) => new Date(`${s}T00:00:00Z`);
const human = (s: string) => {
  const d = utc(s);
  return `${d.getUTCDate()}-${UZ_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

/** Every lesson date between start and start + months (end exclusive), like the backend. */
function planDates(start: string, months: number, days: number[]): string[] {
  if (!start || !months) return [];
  const s = utc(start);
  const end = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + months, s.getUTCDate()));
  const out: string[] = [];
  for (let d = new Date(s); d < end; d.setUTCDate(d.getUTCDate() + 1)) if (days.includes(d.getUTCDay())) out.push(iso(d));
  return out;
}

export function GroupCreateSheet({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: () => void }) {
  const [levels, setLevels] = useState<GLevel[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [busy, setBusy] = useState(false);
  const blank = {
    subject: 'english' as 'english' | 'other',
    level_id: '',
    name: '',
    nameTouched: false,
    teacher_id: '',
    support_teacher_id: '',
    room_id: '',
    price: '',
    start_date: todayIso(),
    parity: 'odd' as Parity,
    weekdays: 'mon-sat' as 'mon-fri' | 'mon-sat',
    start_time: '14:00',
    end_time: '15:30',
    months: 3,
    branch_id: null as number | null,
  };
  const [f, setF] = useState(blank);
  const set = (p: Partial<typeof blank>) => setF((x) => ({ ...x, ...p }));

  useEffect(() => {
    if (!open) return;
    setF(blank);
    Promise.all([
      api.get('/levels', { params: { limit: 100 } }).then((r) => (r.data?.data ?? r.data ?? []) as GLevel[]),
      teachersApi.getAll({ limit: 1000 }).then((r) => r.data),
      roomsApi.getAll().then((r: any) => (Array.isArray(r) ? r : r?.data ?? [])),
    ])
      .then(([l, t, rm]) => {
        const order = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'IELTS', 'Kids'];
        setLevels([...l].sort((a, b) => (order.indexOf(a.title) + 99) % 99 - (order.indexOf(b.title) + 99) % 99));
        setTeachers(t);
        setRooms(rm);
      })
      .catch((e) => toast.error(apiError(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const level = levels.find((l) => l.id === f.level_id);
  const days = lessonDays(f.parity, f.weekdays);
  const dates = useMemo(() => planDates(f.start_date, f.months, days), [f.start_date, f.months, days.join()]);
  const startsOff = !!f.start_date && !days.includes(utc(f.start_date).getUTCDay());
  // A group lives in one branch: its teachers and room come from that branch.
  const inBranch = <T extends { branch_id?: number | string | null }>(x: T) =>
    !f.branch_id || x.branch_id == null || Number(x.branch_id) === f.branch_id;
  const mains = teachers.filter((t) => t.teacher_type === 'MAIN_TEACHER' && inBranch(t as any));
  const supports = teachers.filter((t) => t.teacher_type === 'SUPPORT' && inBranch(t as any));
  const branchRooms = rooms.filter((r) => inBranch(r as any));
  const pickBranch = (id: number) =>
    setF((x) => {
      if (x.branch_id === id) return x;
      const okT = (tid: string) => !tid || teachers.some((t) => String(t.id) === tid && Number((t as any).branch_id) === id);
      const okR = !x.room_id || rooms.some((r) => String(r.id) === x.room_id && Number((r as any).branch_id) === id);
      return {
        ...x,
        branch_id: id,
        teacher_id: okT(x.teacher_id) ? x.teacher_id : '',
        support_teacher_id: okT(x.support_teacher_id) ? x.support_teacher_id : '',
        room_id: okR ? x.room_id : '',
      };
    });
  const timeOk = !!f.start_time && (!f.end_time || f.end_time > f.start_time);

  const problems = [
    f.subject === 'english' && !f.level_id && 'Levelni tanlang',
    !f.name.trim() && 'Guruh nomini yozing',
    !f.teacher_id && 'O‘qituvchini tanlang',
    !f.start_date && 'Boshlanish sanasini tanlang',
    !timeOk && 'Tugash vaqti boshlanishdan keyin bo‘lsin',
  ].filter(Boolean) as string[];

  const pickLevel = (l: GLevel) => {
    const auto = `${l.name}${l.title && l.title !== l.name ? ` ${l.title}` : ''}`;
    set({ level_id: l.id, ...(f.nameTouched ? {} : { name: auto }) });
  };

  const submit = async () => {
    if (problems.length || busy) {
      if (problems[0]) toast.error(problems[0]);
      return;
    }
    setBusy(true);
    try {
      await api.post('/groups', {
        name: f.name.trim(),
        subject: f.subject,
        ...(f.subject === 'english' ? { level_id: Number(f.level_id) } : {}),
        teacher_id: Number(f.teacher_id),
        ...(f.support_teacher_id ? { support_teacher_id: Number(f.support_teacher_id) } : {}),
        ...(f.room_id ? { room_id: Number(f.room_id) } : {}),
        ...(f.price ? { monthly_price: Number(f.price) } : {}),
        start_date: f.start_date,
        duration_months: f.months,
        parity: f.parity,
        ...(f.parity === 'everyday' ? { weekdays: f.weekdays } : {}),
        time: f.start_time,
        start_time: f.start_time,
        ...(f.end_time ? { end_time: f.end_time } : {}),
        ...(f.branch_id ? { branch_id: f.branch_id } : {}),
      });
      toast.success(`“${f.name.trim()}” yaratildi: ${dates.length} ta dars jadvalga qo‘yildi`);
      onCreated();
      onOpenChange(false);
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-[600px]">
        <SheetHeader className="border-b border-[var(--border)] px-5 py-4 text-left">
          <SheetTitle className="text-[17px]">Yangi guruh</SheetTitle>
          <SheetDescription>Jadval shu yerda tuziladi: darslar boshlanish sanasidan avtomatik qo‘yiladi.</SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {/* subject */}
          <section className="space-y-2.5">
            <Label>Fan</Label>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Fan">
              {([
                ['english', 'Ingliz tili', Languages],
                ['other', 'Boshqa fan', BookOpen],
              ] as const).map(([key, label, Ico]) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={f.subject === key}
                  onClick={() => set({ subject: key, ...(key === 'other' ? { level_id: '' } : {}) })}
                  className={cn(
                    'flex h-11 items-center justify-center gap-2 rounded-[12px] border text-[14px] font-medium transition-[background-color,border-color,color] duration-150 active:scale-[0.98]',
                    f.subject === key ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]' : 'border-[var(--border)] hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]',
                  )}
                >
                  <Ico className="size-4" /> {label}
                </button>
              ))}
            </div>
            {f.subject === 'english' && (
              <div className="space-y-2 pt-1">
                <p className="text-[12.5px] text-[var(--muted-foreground)]">Level</p>
                <div className="flex flex-wrap gap-1.5">
                  {levels.length === 0 && <span className="text-[13px] text-[var(--muted-foreground)]">Yuklanmoqda…</span>}
                  {levels.map((l) => {
                    const on = l.id === f.level_id;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => pickLevel(l)}
                        className={cn(
                          'flex h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-[background-color,border-color,color] duration-150 active:scale-[0.97]',
                          on ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[var(--border)] hover:border-[color-mix(in_oklab,var(--accent)_45%,var(--border))]',
                        )}
                      >
                        <span className="font-medium">{l.name}</span>
                        {l.title && l.title !== l.name && <span className={cn('tabular-nums', on ? 'text-white/75' : 'text-[var(--muted-foreground)]')}>{l.title}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* basics */}
          <section className="grid gap-3 sm:grid-cols-2">
            <BranchField value={f.branch_id} onChange={pickBranch} className="sm:col-span-2" />
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="g-name">Guruh nomi</Label>
              <Input id="g-name" value={f.name} onChange={(e) => set({ name: e.target.value, nameTouched: true })} placeholder={level ? `${level.name} ${level.title}` : 'masalan: Matematika 7-sinf'} />
            </div>
            <Field label="O‘qituvchi" id="g-teacher">
              <NativeSelect id="g-teacher" value={f.teacher_id} onChange={(v) => set({ teacher_id: v })} placeholder="Tanlang">
                {mains.map((t) => <option key={t.id} value={t.id}>{t.first_name} {t.last_name}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Yordamchi (ixtiyoriy)" id="g-support">
              <NativeSelect id="g-support" value={f.support_teacher_id} onChange={(v) => set({ support_teacher_id: v })} placeholder="Yo‘q">
                {supports.map((t) => <option key={t.id} value={t.id}>{t.first_name} {t.last_name}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Xona (ixtiyoriy)" id="g-room">
              <NativeSelect id="g-room" value={f.room_id} onChange={(v) => set({ room_id: v })} placeholder="Tanlanmagan">
                {branchRooms.map((r) => <option key={r.id} value={r.id}>{r.name}{r.capacity ? ` · ${r.capacity} o‘rin` : ''}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Oylik to‘lov" id="g-price">
              <div className="flex h-10 items-center rounded-[10px] border border-[var(--border)] px-3 focus-within:border-[var(--accent)]">
                <input
                  id="g-price"
                  inputMode="numeric"
                  value={f.price ? Number(f.price).toLocaleString('ru-RU') : ''}
                  onChange={(e) => set({ price: e.target.value.replace(/\D/g, '').slice(0, 9) })}
                  placeholder="0"
                  className="h-full min-w-0 flex-1 bg-transparent text-[14px] tabular-nums outline-none"
                />
                <span className="ml-2 text-[13px] text-[var(--muted-foreground)]">so‘m</span>
              </div>
            </Field>
          </section>

          {/* schedule */}
          <section className="space-y-3">
            <Label>Dars kunlari</Label>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Dars kunlari">
              {PARITY.map((p) => {
                const on = f.parity === p.key;
                return (
                  <button
                    key={p.key}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => set({ parity: p.key })}
                    className={cn(
                      'rounded-[12px] border px-2 py-2.5 text-center transition-[background-color,border-color] duration-150 active:scale-[0.98]',
                      on ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)] hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]',
                    )}
                  >
                    <span className={cn('block text-[13.5px] font-semibold', on && 'text-[var(--accent-ink)]')}>{p.label}</span>
                    <span className="block text-[11.5px] text-[var(--muted-foreground)]">{p.days}</span>
                  </button>
                );
              })}
            </div>
            {f.parity === 'everyday' && (
              <div className="flex gap-1.5">
                {(['mon-fri', 'mon-sat'] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    aria-pressed={f.weekdays === w}
                    onClick={() => set({ weekdays: w })}
                    className={cn('h-8 rounded-full border px-3 text-[12.5px] font-medium', f.weekdays === w ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[var(--border)]')}
                  >
                    {w === 'mon-fri' ? 'Dushanba – Juma' : 'Dushanba – Shanba'}
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Field label="Boshlanish sanasi" id="g-start" className="col-span-2 sm:col-span-1">
                <Input id="g-start" type="date" value={f.start_date} onChange={(e) => set({ start_date: e.target.value })} />
              </Field>
              <Field label="Boshlanadi" id="g-t1">
                <Input id="g-t1" type="time" value={f.start_time} onChange={(e) => set({ start_time: e.target.value })} />
              </Field>
              <Field label="Tugaydi" id="g-t2">
                <Input id="g-t2" type="time" value={f.end_time} onChange={(e) => set({ end_time: e.target.value })} aria-invalid={!timeOk} />
              </Field>
            </div>
            <div className="space-y-1.5">
              <p className="text-[12.5px] text-[var(--muted-foreground)]">Davomiyligi</p>
              <div className="flex flex-wrap gap-1.5">
                {DURATIONS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={f.months === m}
                    onClick={() => set({ months: m })}
                    className={cn('h-8 min-w-[64px] rounded-full border px-3 text-[12.5px] font-medium tabular-nums transition-colors', f.months === m ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[var(--border)]')}
                  >
                    {m} oy
                  </button>
                ))}
              </div>
            </div>
          </section>

          <PlanPreview dates={dates} start={f.start_date} startsOff={startsOff} />
        </div>

        <div className="flex items-center gap-3 border-t border-[var(--border)] px-5 py-3.5">
          <p className="min-w-0 flex-1 truncate text-[12.5px] text-[var(--muted-foreground)]">
            {problems.length ? problems[0] : <><span className="font-semibold tabular-nums text-[var(--foreground)]">{dates.length}</span> ta dars · {f.start_time}{f.end_time ? `–${f.end_time}` : ''}</>}
          </p>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Bekor</Button>
          <Button onClick={submit} disabled={busy} className="gap-1.5">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Yaratish
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Month-by-month preview of the generated lesson days. */
function PlanPreview({ dates, start, startsOff }: { dates: string[]; start: string; startsOff: boolean }) {
  const months = useMemo(() => Array.from(new Set(dates.map((d) => d.slice(0, 7)))), [dates]);
  const [i, setI] = useState(0);
  useEffect(() => setI(0), [start, months.length]);
  if (!dates.length) return null;
  const ym = months[Math.min(i, months.length - 1)];
  const [y, m] = ym.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const set = new Set(dates);
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, k) => `${ym}-${String(k + 1).padStart(2, '0')}`)];
  const inMonth = dates.filter((d) => d.startsWith(ym)).length;
  return (
    <section className="rounded-[16px] border border-[var(--border)] p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <p className="text-[14px] font-semibold">{UZ_MONTHS[m - 1][0].toUpperCase() + UZ_MONTHS[m - 1].slice(1)} {y}</p>
          <p className="text-[12px] text-[var(--muted-foreground)]">
            Bu oyda {inMonth} ta dars · oxirgi dars {human(dates[dates.length - 1])}
          </p>
        </div>
        <div className="flex gap-1">
          <button type="button" aria-label="Oldingi oy" disabled={i === 0} onClick={() => setI(i - 1)} className="grid size-8 place-items-center rounded-full border border-[var(--border)] disabled:opacity-35">
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" aria-label="Keyingi oy" disabled={i >= months.length - 1} onClick={() => setI(i + 1)} className="grid size-8 place-items-center rounded-full border border-[var(--border)] disabled:opacity-35">
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEK.map((w) => <span key={w} className="pb-1 text-[11px] font-medium text-[var(--muted-foreground)]">{w}</span>)}
        {cells.map((c, k) =>
          c ? (
            <span
              key={c}
              className={cn(
                'grid h-8 place-items-center rounded-[9px] text-[12.5px] tabular-nums',
                set.has(c) ? 'bg-[var(--accent)] font-semibold text-white' : 'text-[var(--muted-foreground)]',
                c === start && !set.has(c) && 'ring-1 ring-[var(--accent)]',
              )}
            >
              {Number(c.slice(8))}
            </span>
          ) : <span key={`e${k}`} />,
        )}
      </div>
      {startsOff && <p className="mt-3 text-[12px] text-[var(--warn)]">Boshlanish sanasi dars kuniga to‘g‘ri kelmaydi: birinchi dars {human(dates[0])}.</p>}
    </section>
  );
}

function Field({ label, id, className, children }: { label: string; id: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

function NativeSelect({ id, value, onChange, placeholder, children }: { id: string; value: string; onChange: (v: string) => void; placeholder: string; children: React.ReactNode }) {
  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-10 w-full rounded-[10px] border border-[var(--border)] bg-transparent px-3 text-[14px] outline-none focus:border-[var(--accent)]"
    >
      <option value="">{placeholder}</option>
      {children}
    </select>
  );
}
