'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Check, Loader2, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { mockApi, when, type ExamDetail } from '@/services/mockApi';
import { apiError, fileUrl } from '@/services/superApi';
import { BandChip } from './bits';
import { cn } from '@/lib/utils';

/** Mean of four criteria rounded the IELTS way: .25 goes up to .5, .75 up to the next band. */
export function criteriaBand(v: (number | null)[]): number | null {
  if (v.some((x) => x === null)) return null;
  const avg = (v as number[]).reduce((a, b) => a + b, 0) / v.length;
  const whole = Math.floor(avg);
  const frac = avg - whole;
  return frac < 0.25 ? whole : frac < 0.75 ? whole + 0.5 : whole + 1;
}

function Criterion({ label, hint, value, onChange }: { label: string; hint: string; value: number | null; onChange: (v: number) => void }) {
  const step = (d: number) => onChange(Math.min(9, Math.max(0, value === null ? 6 : value + d)));
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-medium leading-tight">{label}</p>
        <p className="truncate text-[11.5px] text-[var(--muted-foreground)]">{hint}</p>
      </div>
      <div className="flex items-center rounded-[11px] border border-[var(--border-strong)]">
        <button type="button" aria-label={`${label}: kamaytirish`} onClick={() => step(-0.5)} className="grid size-9 place-items-center text-[var(--muted-foreground)] hover:text-[var(--foreground)]"><Minus className="size-4" /></button>
        <span className={cn('w-10 text-center text-[15px] font-bold tabular-nums', value === null && 'text-[var(--faint)]')}>{value === null ? '—' : value.toFixed(1)}</span>
        <button type="button" aria-label={`${label}: oshirish`} onClick={() => step(0.5)} className="grid size-9 place-items-center text-[var(--muted-foreground)] hover:text-[var(--foreground)]"><Plus className="size-4" /></button>
      </div>
    </div>
  );
}

type W = { ta: number | null; cc: number | null; lr: number | null; gra: number | null; feedback: string };
const EMPTY_W: W = { ta: null, cc: null, lr: null, gra: null, feedback: '' };

/** Writing marking: the script on the left, the four public criteria on the right, one tab per task. */
export function WritingScoreDialog({ bookingId, onClose, onSaved }: { bookingId: number; onClose: () => void; onSaved: () => void }) {
  const [x, setX] = useState<ExamDetail | null>(null);
  const [task, setTask] = useState(1);
  const [f, setF] = useState<Record<number, W>>({ 1: EMPTY_W, 2: EMPTY_W });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    mockApi.exam(bookingId).then((d) => {
      setX(d);
      const next: Record<number, W> = { 1: EMPTY_W, 2: EMPTY_W };
      d.writing.forEach((w) => {
        if (w.score) next[w.task] = { ta: w.score.ta, cc: w.score.cc, lr: w.score.lr, gra: w.score.gra, feedback: w.score.feedback };
      });
      setF(next);
      setTask(d.writing.find((w) => !w.score)?.task ?? 1);
    }, (e) => {
      toast.error(apiError(e));
      onClose();
    });
  }, [bookingId]); // eslint-disable-line react-hooks/exhaustive-deps

  const w = x?.writing.find((y) => y.task === task);
  const cur = f[task];
  const set = (patch: Partial<W>) => setF({ ...f, [task]: { ...cur, ...patch } });
  const band = criteriaBand([cur.ta, cur.cc, cur.lr, cur.gra]);

  const save = async () => {
    if (band === null) return;
    setBusy(true);
    try {
      await mockApi.scoreWriting(bookingId, { task, ta: cur.ta!, cc: cur.cc!, lr: cur.lr!, gra: cur.gra!, feedback: cur.feedback });
      toast.success(`Task ${task}: ${band.toFixed(1)}`);
      onSaved();
      const other = task === 1 ? 2 : 1;
      const otherDone = x?.writing.find((y) => y.task === other)?.score || criteriaBand([f[other].ta, f[other].cc, f[other].lr, f[other].gra]) !== null;
      if (!otherDone) {
        setX((d) => d && { ...d, writing: d.writing.map((y) => (y.task === task ? { ...y, score: { ta: cur.ta!, cc: cur.cc!, lr: cur.lr!, gra: cur.gra!, band, feedback: cur.feedback } } : y)) });
        setTask(other);
      } else onClose();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[92dvh] max-w-5xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="space-y-1 border-b border-[var(--border)] p-5 pr-12">
          <DialogTitle>Writing · {x?.name ?? '…'}</DialogTitle>
          <DialogDescription>{x ? `${x.title} · ${when(x.starts_at)}` : 'Yuklanmoqda…'}</DialogDescription>
        </DialogHeader>
        {!x || !w ? (
          <div className="p-5"><Skeleton className="h-72 rounded-[16px]" /></div>
        ) : (
          <>
            <div className="flex gap-1 border-b border-[var(--border)] px-5 py-2">
              {x.writing.map((y) => {
                const b = y.task === task ? band : criteriaBand([f[y.task].ta, f[y.task].cc, f[y.task].lr, f[y.task].gra]);
                return (
                  <button key={y.task} type="button" onClick={() => setTask(y.task)} className={cn('flex h-8 items-center gap-2 rounded-[9px] px-3 text-[13px] font-medium', task === y.task ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]')}>
                    Task {y.task}
                    {y.score ? <Check className="size-3.5 text-[var(--ok)]" /> : b !== null ? <span className="tabular-nums opacity-70">{b.toFixed(1)}</span> : null}
                  </button>
                );
              })}
            </div>
            <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[minmax(0,1fr)_340px] md:overflow-hidden">
              <div className="space-y-3 p-5 md:overflow-y-auto">
                <details className="rounded-[12px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-3.5 py-2.5 text-[13px]">
                  <summary className="cursor-pointer font-medium text-[var(--muted-foreground)]">Topshiriq matni</summary>
                  <p className="mt-2 whitespace-pre-wrap">{w.prompt}</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {w.image && <img src={fileUrl(w.image) || ''} alt="" className="mt-2 max-h-72 rounded-[8px]" />}
                </details>
                <p className={cn('text-[12.5px] tabular-nums', w.words < w.min_words ? 'text-[var(--warn)]' : 'text-[var(--muted-foreground)]')}>
                  {w.words} so‘z{w.words < w.min_words ? ` · talab ${w.min_words}, kam yozilgan` : ''}
                </p>
                <p className="whitespace-pre-wrap font-serif text-[16px] leading-[1.75]">{w.answer || <span className="italic text-[var(--faint)]">Nomzod hech narsa yozmagan</span>}</p>
              </div>
              <aside className="space-y-4 border-t border-[var(--border)] p-5 md:overflow-y-auto md:border-l md:border-t-0">
                <Criterion label={task === 1 ? 'Task Achievement' : 'Task Response'} hint="Topshiriqqa javob, g‘oyalar" value={cur.ta} onChange={(v) => set({ ta: v })} />
                <Criterion label="Coherence & Cohesion" hint="Tuzilish, bog‘lovchilar" value={cur.cc} onChange={(v) => set({ cc: v })} />
                <Criterion label="Lexical Resource" hint="So‘z boyligi" value={cur.lr} onChange={(v) => set({ lr: v })} />
                <Criterion label="Grammar" hint="Grammatik xilma-xillik, aniqlik" value={cur.gra} onChange={(v) => set({ gra: v })} />
                <div className="flex items-center justify-between rounded-[14px] bg-[var(--accent-soft)] px-4 py-3">
                  <span className="text-[13px] font-medium text-[var(--accent-ink)]">Task {task} bali</span>
                  <BandChip v={band} size="lg" />
                </div>
                <Textarea rows={5} value={cur.feedback} onChange={(e) => set({ feedback: e.target.value })} placeholder="Izoh: nima yaxshi, nimani tuzatish kerak. Nomzod natijada ko‘radi." />
              </aside>
            </div>
            <DialogFooter className="border-t border-[var(--border)] p-4">
              <Button variant="outline" onClick={onClose}>Yopish</Button>
              <Button onClick={save} disabled={busy || band === null}>{busy ? <Loader2 className="animate-spin" /> : <Check />} Task {task} bahosini saqlash</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

type S = { fc: number | null; lr: number | null; gra: number | null; p: number | null; feedback: string };

/** Speaking marking: four public criteria and a note. */
export function SpeakingScoreDialog({ speakingId, name, initial, onClose, onSaved }: { speakingId: number; name: string; initial?: Partial<S>; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<S>({ fc: null, lr: null, gra: null, p: null, feedback: '', ...initial });
  const [busy, setBusy] = useState(false);
  const band = criteriaBand([f.fc, f.lr, f.gra, f.p]);
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Speaking · {name}</DialogTitle>
          <DialogDescription>Har bir mezon 0–9, yarim ball bilan. Umumiy ball avtomatik hisoblanadi.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Criterion label="Fluency & Coherence" hint="Ravonlik, bog‘liqlik" value={f.fc} onChange={(v) => setF({ ...f, fc: v })} />
          <Criterion label="Lexical Resource" hint="So‘z boyligi" value={f.lr} onChange={(v) => setF({ ...f, lr: v })} />
          <Criterion label="Grammar" hint="Grammatik xilma-xillik, aniqlik" value={f.gra} onChange={(v) => setF({ ...f, gra: v })} />
          <Criterion label="Pronunciation" hint="Talaffuz" value={f.p} onChange={(v) => setF({ ...f, p: v })} />
          <div className="flex items-center justify-between rounded-[14px] bg-[var(--accent-soft)] px-4 py-3">
            <span className="text-[13px] font-medium text-[var(--accent-ink)]">Speaking bali</span>
            <BandChip v={band} size="lg" />
          </div>
          <Textarea rows={3} value={f.feedback} onChange={(e) => setF({ ...f, feedback: e.target.value })} placeholder="Izoh (ixtiyoriy)" />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button disabled={busy || band === null} onClick={async () => {
            setBusy(true);
            try {
              await mockApi.scoreSpeaking(speakingId, { fc: f.fc!, lr: f.lr!, gra: f.gra!, p: f.p!, feedback: f.feedback });
              toast.success(`Speaking: ${band!.toFixed(1)}`);
              onSaved();
              onClose();
            } catch (e) {
              toast.error(apiError(e));
            } finally {
              setBusy(false);
            }
          }}>{busy ? <Loader2 className="animate-spin" /> : <Check />} Saqlash</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
