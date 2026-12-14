'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { CalendarOff, Loader2, Plus, RotateCcw, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dayOffApi, todayIso, UZ_MONTHS } from '@/services/intakeApi';
import { apiError } from '@/services/superApi';
import { cn } from '@/lib/utils';

const human = (s: string) => {
  const d = new Date(`${s}T00:00:00Z`);
  return `${d.getUTCDate()}-${UZ_MONTHS[d.getUTCMonth()]}`;
};
type Result = Awaited<ReturnType<typeof dayOffApi.center>>;

/** A holiday for the whole center: every open group's lessons on the chosen days become days off. */
export function DayOffDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const [mode, setMode] = useState<'off' | 'undo'>('off');
  const [dates, setDates] = useState<string[]>([]);
  const [pick, setPick] = useState(todayIso());
  const [note, setNote] = useState('');
  const [makeup, setMakeup] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (open) {
      setMode('off');
      setDates([]);
      setPick(todayIso());
      setNote('');
      setMakeup(true);
      setResult(null);
    }
  }, [open]);

  const add = () => {
    if (!pick || dates.includes(pick)) return;
    setDates([...dates, pick].sort());
  };
  const submit = async () => {
    const all = dates.length ? dates : pick ? [pick] : [];
    if (!all.length || busy) return;
    setBusy(true);
    try {
      const r = await dayOffApi.center({ dates: all, note: note.trim() || undefined, makeup: mode === 'off' && makeup, undo: mode === 'undo' });
      setResult(r);
      onDone();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Bayram / dam olish kuni</DialogTitle>
          <DialogDescription>Tanlangan kunlarda markazdagi barcha ochiq guruhlarning darsi bo‘lmaydi.</DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-3">
            <p className="text-[14px]">
              {result.changed ? (
                <><span className="font-semibold tabular-nums">{result.groups.length}</span> ta guruhda <span className="font-semibold tabular-nums">{result.changed}</span> ta dars {mode === 'undo' ? 'qayta tiklandi' : 'dam kuniga aylandi'}.</>
              ) : (
                'Bu kunlarda o‘zgartiriladigan dars topilmadi.'
              )}
            </p>
            {result.groups.length > 0 && (
              <ul className="max-h-60 divide-y divide-[var(--border)] overflow-y-auto rounded-[12px] border border-[var(--border)]">
                {result.groups.map((g) => (
                  <li key={g.id} className="flex items-center justify-between gap-3 px-3 py-2 text-[13px]">
                    <span className="truncate font-medium">{g.name}</span>
                    <span className="shrink-0 text-[12px] text-[var(--muted-foreground)]">{g.makeup.length ? `o‘rniga: ${g.makeup.map(human).join(', ')}` : `${g.days} kun`}</span>
                  </li>
                ))}
              </ul>
            )}
            <DialogFooter>
              <Button onClick={() => onOpenChange(false)}>Tayyor</Button>
            </DialogFooter>
          </div>
        ) : (
          <>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-1 rounded-[12px] bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] p-1" role="radiogroup" aria-label="Amal">
                {([
                  ['off', 'Dam kuni qilish', CalendarOff],
                  ['undo', 'Bekor qilish', RotateCcw],
                ] as const).map(([k, label, Ico]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={mode === k}
                    onClick={() => setMode(k)}
                    className={cn('flex h-9 items-center justify-center gap-1.5 rounded-[9px] text-[13px] font-medium transition-colors', mode === k ? 'bg-[var(--card)] shadow-sm' : 'text-[var(--muted-foreground)]')}
                  >
                    <Ico className="size-3.5" /> {label}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="do-date">Kunlar</Label>
                <div className="flex gap-2">
                  <Input id="do-date" type="date" value={pick} onChange={(e) => setPick(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
                  <Button type="button" variant="outline" onClick={add} className="shrink-0 gap-1"><Plus className="size-4" /> Qo‘shish</Button>
                </div>
                {dates.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {dates.map((d) => (
                      <span key={d} className="flex h-7 items-center gap-1 rounded-full bg-[var(--accent-soft)] pl-2.5 pr-1 text-[12.5px] font-medium text-[var(--accent-ink)]">
                        {human(d)}
                        <button type="button" aria-label={`${human(d)} ni olib tashlash`} onClick={() => setDates(dates.filter((x) => x !== d))} className="grid size-5 place-items-center rounded-full hover:bg-[color-mix(in_oklab,var(--accent)_18%,transparent)]">
                          <X className="size-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[12px] text-[var(--muted-foreground)]">Bir necha kun bo‘lsa, har birini “Qo‘shish” bilan qo‘shing.</p>
                )}
              </div>

              {mode === 'off' && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="do-note">Sababi</Label>
                    <Input id="do-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="masalan: Navro‘z bayrami" />
                  </div>
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-[12px] border border-[var(--border)] p-3">
                    <input type="checkbox" checked={makeup} onChange={(e) => setMakeup(e.target.checked)} className="mt-0.5 size-4 accent-[var(--accent)]" />
                    <span>
                      <span className="block text-[13.5px] font-medium">O‘rniga dars qo‘shilsin</span>
                      <span className="block text-[12px] text-[var(--muted-foreground)]">Har guruhning jadvali oxiriga yo‘qolgan dars soni qo‘shiladi, oylik darslar soni kamaymaydi.</span>
                    </span>
                  </label>
                </>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>Bekor</Button>
              <Button onClick={submit} disabled={busy || (!dates.length && !pick)} variant={mode === 'undo' ? 'outline' : 'default'} className="gap-1.5">
                {busy && <Loader2 className="size-4 animate-spin" />}
                {mode === 'undo' ? 'Dars kuniga qaytarish' : `${Math.max(dates.length, 1)} kunni dam qilish`}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
