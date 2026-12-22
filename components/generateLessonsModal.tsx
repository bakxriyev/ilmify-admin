'use client';

import { useState } from 'react';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CalendarDays, Clock, Loader2 } from 'lucide-react';
import { groupsApi } from '@/services/groupsApi';
import { lessonsApi } from '@/services/lessonsApi';
import { lessonDays } from '@/lib/lessonDays';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groupId: number;
  onSuccess?: () => void;
  /** Days (YYYY-MM-DD) that already have a lesson; when not given they are loaded. */
  takenDays?: string[];
  /** The group's usual schedule, to start the form from. */
  defaults?: { parity?: 'odd' | 'even' | 'everyday'; weekdays?: 'mon-fri' | 'mon-sat'; start?: string; end?: string };
}

export default function GenerateLessonsModal({ open, onOpenChange, groupId, onSuccess, defaults, takenDays }: Props) {
  const [startDate, setStartDate] = useState(() => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' }));
  const [durationMonths, setDurationMonths] = useState('1');
  const [startTime, setStartTime] = useState(defaults?.start || '');
  const [endTime, setEndTime] = useState(defaults?.end || '');
  const [parity, setParity] = useState<'odd' | 'even' | 'everyday'>(defaults?.parity || 'odd');
  const [weekdays, setWeekdays] = useState<'mon-fri' | 'mon-sat'>(defaults?.weekdays || 'mon-sat');
  const [saving, setSaving] = useState(false);

  const handleGenerate = async () => {
    if (!startDate || !startTime) {
      toast.error('Boshlanish sanasi va vaqtini kiriting');
      return;
    }
    const months = Number(durationMonths);
    if (!Number.isInteger(months) || months < 1 || months > 36) {
      toast.error('Oylar soni 1 dan 36 gacha bo‘lsin');
      return;
    }
    if (endTime && endTime <= startTime) {
      toast.error('Tugash vaqti boshlanishidan keyin bo‘lsin');
      return;
    }

    setSaving(true);
    try {
      // The server adds every day in the range, also days that already have a lesson. So when
      // there is an overlap, only the free days are added here, one by one.
      const taken = new Set(takenDays ?? (await lessonsApi.getByGroup(String(groupId))).map((l) => String(l.date).slice(0, 10)));
      const days = lessonDays(startDate, months, parity, weekdays);
      const free = days.filter((d) => !taken.has(d));
      if (free.length < days.length) {
        for (const date of free) {
          await lessonsApi.create({ group_id: groupId, date, time: startTime, start_time: startTime, end_time: endTime || undefined, parity, weekdays: parity === 'everyday' ? weekdays : undefined });
        }
        toast.success(`${free.length} ta dars yaratildi, ${days.length - free.length} kunda dars bor edi`);
        onOpenChange(false);
        onSuccess?.();
        return;
      }
      const res = await groupsApi.generateLessons(groupId, {
        start_date: startDate,
        duration_months: Number(durationMonths),
        time: startTime,
        parity,
        weekdays: parity === 'everyday' ? weekdays : undefined,
        start_time: startTime,
        end_time: endTime || undefined,
      });
      toast.success(`${res.created} ta dars yaratildi`);
      onOpenChange(false);
      if (onSuccess) onSuccess();
    } catch (err) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        || (err as { message?: string })?.message
        || 'Xatolik yuz berdi';
      toast.error(msg);
      onSuccess?.(); // some days may have been added before the failure
    } finally {
      setSaving(false);
    }
  };

  const months = Number(durationMonths);
  const planned = startDate && Number.isInteger(months) && months >= 1 && months <= 36 ? lessonDays(startDate, months, parity, weekdays) : [];
  const skip = new Set(takenDays || []);
  const fresh = planned.filter((d) => !skip.has(d));
  const human = (d: string) => `${d.slice(8)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
  const chip = (on: boolean) =>
    cn('rounded-[14px] border px-3 py-2 text-left text-[13px] font-semibold transition-colors',
      on ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]' : 'border-[var(--border)] hover:border-[var(--accent)]');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-ink)]">
              <CalendarDays className="size-4" />
            </span>
            Jadval bo‘yicha darslar
          </DialogTitle>
          <DialogDescription>Kunlarni va muddatni tanlang. Darsi bor kunlar takrorlanmaydi.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-[13px] font-medium">Qaysi kunlari</p>
            <div className="grid grid-cols-3 gap-2">
              {([['odd', 'Toq kunlar', 'Du · Ch · Ju'], ['even', 'Juft kunlar', 'Se · Pa · Sh'], ['everyday', 'Har kuni', 'Ketma-ket']] as const).map(([k, label, sub]) => (
                <button key={k} type="button" aria-pressed={parity === k} onClick={() => setParity(k)} className={chip(parity === k)}>
                  {label}
                  <span className="block text-[11.5px] font-normal opacity-70">{sub}</span>
                </button>
              ))}
            </div>
            {parity === 'everyday' && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                {([['mon-fri', 'Du – Ju (5 kun)'], ['mon-sat', 'Du – Sh (6 kun)']] as const).map(([k, label]) => (
                  <button key={k} type="button" aria-pressed={weekdays === k} onClick={() => setWeekdays(k)} className={chip(weekdays === k)}>{label}</button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="generate-start-date" className="text-[13px]">Boshlanish sanasi</Label>
            <Input id="generate-start-date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="generate-duration" className="text-[13px]">Necha oyga</Label>
            <div className="flex flex-wrap items-center gap-2">
              {[1, 2, 3, 6, 9, 12].map((n) => (
                <button key={n} type="button" aria-pressed={months === n} onClick={() => setDurationMonths(String(n))} className={cn(chip(months === n), 'min-w-11 text-center')}>{n}</button>
              ))}
              <Input id="generate-duration" type="number" min={1} max={36} value={durationMonths} onChange={(e) => setDurationMonths(e.target.value)} className="w-20" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="generate-start-time" className="text-[13px]">Boshlanish vaqti</Label>
              <Input id="generate-start-time" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="generate-end-time" className="text-[13px]">Tugash vaqti</Label>
              <Input id="generate-end-time" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
          </div>

          <div className="rounded-[14px] bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] px-4 py-3 text-[13px]" aria-live="polite">
            {planned.length ? (
              <>
                <b>{takenDays ? fresh.length : planned.length} ta dars</b> yaratiladi
                <span className="text-[var(--muted-foreground)]">
                  {' '}· {human(planned[0])} – {human(planned[planned.length - 1])}
                  {takenDays && planned.length > fresh.length ? ` · ${planned.length - fresh.length} kunda dars bor` : ''}
                </span>
              </>
            ) : (
              <span className="text-[var(--muted-foreground)]">Sana va muddatni tanlang</span>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Bekor qilish
          </Button>
          <Button onClick={() => void handleGenerate()} disabled={saving || (!!takenDays && !fresh.length)}>
            {saving ? <Loader2 className="animate-spin" /> : <Clock />}
            Darslarni yaratish
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
