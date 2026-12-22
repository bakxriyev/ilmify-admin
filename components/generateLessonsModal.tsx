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
import toast from 'react-hot-toast';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groupId: number;
  onSuccess?: () => void;
}

export default function GenerateLessonsModal({ open, onOpenChange, groupId, onSuccess }: Props) {
  const [startDate, setStartDate] = useState('');
  const [durationMonths, setDurationMonths] = useState('1');
  const [time, setTime] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [parity, setParity] = useState<'odd' | 'even' | 'everyday'>('odd');
  const [weekdays, setWeekdays] = useState<'mon-fri' | 'mon-sat'>('mon-sat');
  const [saving, setSaving] = useState(false);

  const handleGenerate = async () => {
    if (!startDate || !time || !parity) {
      toast.error('Start date, vaqt va kun turini kiriting');
      return;
    }

    setSaving(true);
    try {
      const res = await groupsApi.generateLessons(groupId, {
        start_date: startDate,
        duration_months: Number(durationMonths),
        time,
        parity,
        weekdays: parity === 'everyday' ? weekdays : undefined,
        start_time: startTime || undefined,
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
            Guruh uchun avtomatik dars jadvalini yarating.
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

          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor="generate-time" className="text-[13px]">Dars vaqti</Label>
              <Input
                id="generate-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="mt-1.5 px-2.5"
              />
            </div>
            <div>
              <Label htmlFor="generate-start-time" className="text-[13px]">Boshlanish</Label>
              <Input
                id="generate-start-time"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1.5 px-2.5"
              />
            </div>
            <div>
              <Label htmlFor="generate-end-time" className="text-[13px]">Tugash</Label>
              <Input
                id="generate-end-time"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="mt-1.5 px-2.5"
              />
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
