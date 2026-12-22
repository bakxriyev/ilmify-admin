'use client';

import { useState } from 'react';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { CalendarDays, Clock, Loader2 } from 'lucide-react';
import { groupsApi } from '@/services/groupsApi';
import { lessonsApi } from '@/services/lessonsApi';
import { lessonDays } from '@/lib/lessonDays';
import toast from 'react-hot-toast';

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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[color-mix(in_oklab,var(--accent)_12%,transparent)] text-[var(--accent-ink)]">
              <CalendarDays className="size-4" />
            </span>
            Darslar yaratish
          </DialogTitle>
          <DialogDescription>
            Tanlangan kunlarga darslar birdan yaratiladi. Darsi bor kunlar takrorlanmaydi.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-[1fr_120px] gap-3">
            <div>
              <Label htmlFor="generate-start-date" className="text-[13px]">Boshlanish sanasi</Label>
              <Input
                id="generate-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="generate-duration" className="text-[13px]">Necha oy</Label>
              <Input
                id="generate-duration"
                type="number"
                min={1}
                max={36}
                value={durationMonths}
                onChange={(e) => setDurationMonths(e.target.value)}
                className="mt-1.5"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="generate-parity" className="text-[13px]">Kun turi</Label>
            <Select value={parity} onValueChange={(v) => setParity(v as 'odd' | 'even' | 'everyday')}>
              <SelectTrigger id="generate-parity" className="mt-1.5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="odd">Toq kunlar (Dush, Chor, Juma)</SelectItem>
                <SelectItem value="even">Juft kunlar (Sesh, Pay, Shanba)</SelectItem>
                <SelectItem value="everyday">Har kuni (davomli)</SelectItem>
              </SelectContent>
            </Select>

            {parity === 'everyday' && (
              <Select value={weekdays} onValueChange={(v) => setWeekdays(v as 'mon-fri' | 'mon-sat')}>
                <SelectTrigger className="mt-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mon-fri">Dushanbadan Jumagacha</SelectItem>
                  <SelectItem value="mon-sat">Dushanbadan Shanbagacha</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="generate-start-time" className="text-[13px]">Boshlanish</Label>
              <Input id="generate-start-time" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="mt-1.5 px-2.5" />
            </div>
            <div>
              <Label htmlFor="generate-end-time" className="text-[13px]">Tugash</Label>
              <Input id="generate-end-time" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="mt-1.5 px-2.5" />
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Bekor qilish
          </Button>
          <Button onClick={() => void handleGenerate()} disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : <Clock />}
            Darslar yaratish
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
