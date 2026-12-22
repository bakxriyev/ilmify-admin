'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { BookOpen, Check, Layers, ListOrdered, Loader2, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { lmsApi, THEME_BG, type Lesson, type Level, type Unit } from '@/services/lmsApi';
import { cn } from '@/lib/utils';

const MONTHS_SHORT = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
const WEEK = ['Yak', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];
export const dayLabel = (ymd: string) => {
  const d = new Date(`${ymd.slice(0, 10)}T00:00:00`);
  return `${d.getDate()}-${MONTHS_SHORT[d.getMonth()]}, ${WEEK[d.getDay()]}`;
};
const apiMsg = (e: any) => {
  const m = e?.response?.data?.message ?? e?.message;
  return (Array.isArray(m) ? m[0] : m) || 'Saqlab boʻlmadi';
};

/** The center's books (levels) and units, loaded once per open dialog. */
function useCatalog(open: boolean) {
  const [levels, setLevels] = useState<Level[] | null>(null);
  const [units, setUnits] = useState<Unit[] | null>(null);
  const [loose, setLoose] = useState(0);
  useEffect(() => {
    if (!open || units) return;
    let live = true;
    Promise.all([lmsApi.levels(), lmsApi.units()])
      .then(([l, u]) => {
        if (!live) return;
        setLevels(l.levels);
        setLoose(l.unassigned);
        setUnits(u);
      })
      .catch(() => {
        if (live) {
          setLevels([]);
          setUnits([]);
        }
      });
    return () => {
      live = false;
    };
  }, [open, units]);
  return { levels, units, loose };
}

/** Book pills + searchable unit list. `onPick` gets the unit the admin taps. */
function UnitChooser({ levels, units, loose, level, setLevel, current, usedOn, onPick, busy }: {
  levels: Level[];
  units: Unit[];
  loose: number;
  level: number | 'none';
  setLevel: (l: number | 'none') => void;
  current?: number | null;
  usedOn?: Record<number, string[]>;
  onPick: (u: Unit) => void;
  busy?: number | null;
}) {
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return units
      .filter((u) => (level === 'none' ? u.level_id === null : u.level_id === level))
      .filter((u) => !s || `${u.code} ${u.title} ${u.subtitle}`.toLowerCase().includes(s))
      .sort((a, b) => a.sort - b.sort || a.id - b.id);
  }, [units, level, q]);
  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--muted-foreground)]">
          <BookOpen className="size-3.5" /> Kitob
        </p>
        <div className="flex flex-wrap gap-1.5">
          {levels.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setLevel(l.id)}
              className={cn(
                'h-8 rounded-full border px-3 text-[13px] font-medium transition-colors',
                level === l.id ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[var(--border)] hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]',
              )}
            >
              {l.name} <span className={cn('tabular text-[12px]', level === l.id ? 'text-white/80' : 'text-[var(--faint)]')}>{l.units}</span>
            </button>
          ))}
          {loose > 0 && (
            <button
              type="button"
              onClick={() => setLevel('none')}
              className={cn('h-8 rounded-full border px-3 text-[13px] font-medium transition-colors', level === 'none' ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-dashed border-[var(--border-strong)] hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]')}
            >
              Kitobsiz <span className="tabular text-[12px] opacity-70">{loose}</span>
            </button>
          )}
        </div>
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--faint)]" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Unit qidirish"
          className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--card)] pl-9 pr-3 text-[14px] outline-none focus:border-[var(--accent)] focus:shadow-[0_0_0_3px_var(--accent-soft)]"
        />
      </div>
      <ul className="max-h-[340px] space-y-1.5 overflow-y-auto pr-0.5">
        {list.length === 0 && <li className="rounded-[14px] border border-dashed border-[var(--border-strong)] px-4 py-8 text-center text-[13px] text-[var(--muted-foreground)]">Bu kitobda unit topilmadi</li>}
        {list.map((u) => {
          const on = current === u.id;
          return (
            <li key={u.id}>
              <button
                type="button"
                onClick={() => onPick(u)}
                disabled={busy != null}
                className={cn(
                  'flex w-full items-center gap-3 rounded-[13px] border px-3 py-2.5 text-left transition-[border-color,background-color] active:scale-[0.995] disabled:opacity-60',
                  on ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)] hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)]',
                )}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-[11px] text-[12.5px] font-bold text-white" style={{ background: THEME_BG[u.theme] || '#1f9d6b' }}>
                  {(u.code || String(u.sort)).slice(0, 4)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold">{u.title || u.code}</span>
                  <span className="block truncate text-[12.5px] text-[var(--muted-foreground)]">
                    {u.counts ? `${u.counts.words} soʻz · ${u.counts.exercises} mashq` : u.subtitle}
                    {usedOn?.[u.id]?.length ? ` · bu guruhda: ${usedOn[u.id].join(', ')}` : ''}
                  </span>
                </span>
                {busy === u.id ? <Loader2 className="size-4 animate-spin text-[var(--accent)]" /> : on ? <Check className="size-4 text-[var(--accent)]" strokeWidth={3} /> : null}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** One lesson day: choose its unit from the books (one unit per lesson), or clear it. */
export function LessonUnitPicker({
  lesson,
  groupId,
  usedOn,
  defaultLevel,
  onClose,
  onChanged,
}: {
  lesson: { id: number; date: string; unit: Lesson['unit']; day_type?: string } | null;
  groupId: number;
  usedOn?: Record<number, string[]>;
  defaultLevel?: number | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { levels, units, loose } = useCatalog(!!lesson);
  const [level, setLevel] = useState<number | 'none' | null>(null);
  const [chain, setChain] = useState(false);
  const [overwrite, setOverwrite] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const [clearing, setClearing] = useState(false);

  // Open on the book of the lesson's unit, else the group's current book, else the first one.
  useEffect(() => {
    if (!lesson || !levels || !units) return;
    const cur = lesson.unit ? units.find((u) => u.id === lesson.unit!.id) : null;
    let remembered: number | null = null;
    try {
      remembered = Number(localStorage.getItem(`ilmify.unit.book.${groupId}`)) || null;
    } catch {
      /* no storage */
    }
    const known = (id?: number | null) => (id && levels.some((l) => l.id === id) ? id : null);
    setLevel(known(cur?.level_id) ?? known(remembered) ?? known(defaultLevel) ?? levels[0]?.id ?? (loose ? 'none' : null));
    setChain(false);
    setOverwrite(false);
  }, [lesson, levels, units, defaultLevel, loose, groupId]);

  if (!lesson) return null;

  const pick = async (u: Unit) => {
    setBusy(u.id);
    try {
      if (u.level_id) localStorage.setItem(`ilmify.unit.book.${groupId}`, String(u.level_id));
    } catch {
      /* no storage */
    }
    try {
      if (chain) {
        // This unit on this day, the next units of the book on the following empty lesson days.
        const book = (units || []).filter((x) => x.level_id === u.level_id).sort((a, b) => a.sort - b.sort || a.id - b.id);
        const from = book.findIndex((x) => x.id === u.id);
        const ids = book.slice(Math.max(0, from)).map((x) => x.id);
        const r = await lmsApi.autoUnits(groupId, { unit_ids: ids, from: lesson.date.slice(0, 10), overwrite });
        toast.success(`${r.assigned} ta darsga unit biriktirildi`);
      } else {
        await lmsApi.updateLesson(lesson.id, { lms_unit_id: u.id });
        toast.success(`${dayLabel(lesson.date)}: ${u.title || u.code}`);
      }
      onChanged();
      onClose();
    } catch (e) {
      toast.error(apiMsg(e));
    } finally {
      setBusy(null);
    }
  };

  const clear = async () => {
    setClearing(true);
    try {
      await lmsApi.updateLesson(lesson.id, { lms_unit_id: null });
      toast.success('Unit olib tashlandi');
      onChanged();
      onClose();
    } catch (e) {
      toast.error(apiMsg(e));
    } finally {
      setClearing(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[94dvh] max-w-xl overflow-y-auto overflow-x-hidden [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>{dayLabel(lesson.date)} · unit tanlash</DialogTitle>
          <DialogDescription>
            Bitta darsga bitta unit.{' '}
            {lesson.unit ? (
              <>
                Hozir: <b className="text-[var(--foreground)]">{lesson.unit.title || lesson.unit.code}</b>
              </>
            ) : (
              'Hozir biriktirilmagan.'
            )}
          </DialogDescription>
        </DialogHeader>

        {!levels || !units ? (
          <div className="grid place-items-center py-16">
            <Loader2 className="size-6 animate-spin text-[var(--accent)]" />
          </div>
        ) : units.length === 0 ? (
          <p className="rounded-[14px] border border-dashed border-[var(--border-strong)] px-4 py-10 text-center text-[13.5px] text-[var(--muted-foreground)]">Hali unit yaratilmagan. Avval «Unitlar» bo‘limida unit va mashqlar yarating.</p>
        ) : (
          <>
            <UnitChooser levels={levels} units={units} loose={loose} level={level ?? 'none'} setLevel={setLevel} current={lesson.unit?.id} usedOn={usedOn} onPick={pick} busy={busy} />
            <div className="space-y-2 rounded-[14px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] p-3">
              <label className="flex cursor-pointer items-center justify-between gap-3 text-[13.5px] font-medium">
                <span className="flex items-center gap-2">
                  <ListOrdered className="size-4 text-[var(--muted-foreground)]" /> Tanlangan unitdan keyingilarni ham ketma-ket qo‘yish
                </span>
                <Switch checked={chain} onCheckedChange={setChain} aria-label="Ketma-ket qoʻyish" />
              </label>
              {chain && (
                <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-[var(--border)] pt-2 text-[13px] text-[var(--muted-foreground)]">
                  Band kunlarni ham almashtirish
                  <Switch checked={overwrite} onCheckedChange={setOverwrite} aria-label="Band kunlarni almashtirish" />
                </label>
              )}
              {chain && <p className="text-[12px] text-[var(--muted-foreground)]">Shu kundan boshlab, har bir keyingi dars kuniga navbatdagi unit qo‘yiladi.</p>}
            </div>
          </>
        )}

        <DialogFooter className="flex-row gap-2 sm:justify-between">
          {lesson.unit ? (
            <Button variant="ghost" onClick={clear} disabled={clearing || busy != null} className="mr-auto text-[var(--bad)] hover:text-[var(--bad)]">
              {clearing ? <Loader2 className="animate-spin" /> : <Trash2 />} Olib tashlash
            </Button>
          ) : (
            <span />
          )}
          <Button variant="outline" onClick={onClose}>
            Yopish
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** A whole book onto the group's lesson days: one unit per day from a chosen date. */
export function GroupUnitsDialog({
  open,
  groupId,
  groupName,
  defaultFrom,
  defaultLevel,
  onClose,
  onChanged,
}: {
  open: boolean;
  groupId: number;
  groupName: string;
  defaultFrom: string;
  defaultLevel?: number | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { levels, units } = useCatalog(open);
  const [level, setLevel] = useState<number | null>(null);
  const [from, setFrom] = useState(defaultFrom);
  const [overwrite, setOverwrite] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !levels) return;
    setLevel(defaultLevel ?? levels[0]?.id ?? null);
    setFrom(defaultFrom);
    setOverwrite(false);
  }, [open, levels, defaultLevel, defaultFrom]);

  if (!open) return null;
  const book = (units || []).filter((u) => u.level_id === level).sort((a, b) => a.sort - b.sort || a.id - b.id);

  const go = async () => {
    if (!level) return toast.error('Kitobni tanlang');
    setBusy(true);
    try {
      const r = await lmsApi.autoUnits(groupId, { level_id: level, from, overwrite });
      toast.success(r.assigned ? `${r.assigned} ta darsga unit biriktirildi` : 'Biriktirishga boʻsh dars kuni topilmadi');
      onChanged();
      onClose();
    } catch (e) {
      toast.error(apiMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[94dvh] max-w-lg overflow-y-auto overflow-x-hidden [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Layers className="size-5 text-[var(--accent)]" /> Kitobni darslarga biriktirish
          </DialogTitle>
          <DialogDescription>{groupName}: kitobning unitlari tanlangan kundan boshlab dars kunlariga ketma-ket qo‘yiladi (bitta darsga bitta unit).</DialogDescription>
        </DialogHeader>
        {!levels || !units ? (
          <div className="grid place-items-center py-14">
            <Loader2 className="size-6 animate-spin text-[var(--accent)]" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <p className="text-[13px] font-medium">Kitob</p>
              <div className="flex flex-wrap gap-1.5">
                {levels.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setLevel(l.id)}
                    className={cn('h-8 rounded-full border px-3 text-[13px] font-medium transition-colors', level === l.id ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[var(--border)] hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]')}
                  >
                    {l.name} <span className={cn('tabular text-[12px]', level === l.id ? 'text-white/80' : 'text-[var(--faint)]')}>{l.units}</span>
                  </button>
                ))}
              </div>
              {levels.length === 0 && <p className="text-[13px] text-[var(--muted-foreground)]">Kitob (daraja) yaratilmagan.</p>}
            </div>
            {book.length > 0 && (
              <ol className="max-h-[160px] space-y-1 overflow-y-auto rounded-[14px] border border-[var(--border)] p-2 text-[13px]">
                {book.map((u, i) => (
                  <li key={u.id} className="flex items-center gap-2.5 px-1.5 py-1">
                    <span className="tabular w-5 shrink-0 text-right text-[12px] text-[var(--faint)]">{i + 1}</span>
                    <span className="size-2 shrink-0 rounded-full" style={{ background: THEME_BG[u.theme] }} />
                    <span className="truncate">{u.title || u.code}</span>
                  </li>
                ))}
              </ol>
            )}
            <div className="grid gap-3 sm:grid-cols-[170px_1fr] sm:items-end">
              <div className="space-y-1.5">
                <label htmlFor="gu-from" className="text-[13px] font-medium">
                  Qaysi kundan
                </label>
                <input id="gu-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="tabular h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--card)] px-3 text-[14px] outline-none focus:border-[var(--accent)]" />
              </div>
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[12px] border border-[var(--border)] px-3.5 py-2.5 text-[13.5px]">
                Band kunlarni ham almashtirish
                <Switch checked={overwrite} onCheckedChange={setOverwrite} aria-label="Band kunlarni almashtirish" />
              </label>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button onClick={go} disabled={busy || !level || book.length === 0}>
            {busy ? <Loader2 className="animate-spin" /> : <Check />} Biriktirish · {book.length} unit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
