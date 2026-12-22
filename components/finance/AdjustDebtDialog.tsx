'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Check, Loader2, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import api from '@/lib/api';
import { cn } from '@/lib/utils';

export interface AdjustTarget {
  student: { id: number; name: string };
  group_id: number;
  group_name: string;
  month: number;
  year: number;
  month_name: string;
  /** What the month costs now (computed, or the hand-set amount). */
  due: number;
  /** What it would cost with no hand-set amount. */
  computed: number;
  adjusted: boolean;
  paid: number;
}

const fmt = (n: number) => new Intl.NumberFormat('ru-RU').format(Math.round(n || 0));

/**
 * Changes what a student owes for one month: a discount, a forgiven month, or a correction.
 * Only that month changes; the group's price and the student's own price stay as they are.
 */
export function AdjustDebtDialog({ target, onClose, onSaved }: { target: AdjustTarget | null; onClose: () => void; onSaved: () => void }) {
  const [due, setDue] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!target) return;
    setDue(String(Math.round(target.due)));
    setReason('');
  }, [target]);

  if (!target) return null;
  const newDue = Number(due) || 0;
  const newDebt = Math.max(0, newDue - target.paid);
  const changed = Math.round(newDue) !== Math.round(target.due);

  const save = async (reset = false) => {
    setBusy(true);
    try {
      await api.put('/payments/adjustments', {
        student_id: target.student.id,
        group_id: target.group_id,
        month: target.month,
        year: target.year,
        due_amount: reset ? null : newDue,
        base_amount: target.computed,
        reason: reason.trim() || undefined,
      });
      toast.success(reset ? 'Hisoblangan narxga qaytarildi' : newDebt === 0 ? 'Qarz yopildi' : 'Qarz oʻzgartirildi');
      onSaved();
      onClose();
    } catch (e: any) {
      const m = e?.response?.data?.message;
      toast.error((Array.isArray(m) ? m[0] : m) || e?.message || 'Saqlab boʻlmadi');
    } finally {
      setBusy(false);
    }
  };

  const quick: Array<[string, number]> = [
    ['Kechirish', 0],
    ['−10%', Math.round((target.computed * 0.9) / 1000) * 1000],
    ['−20%', Math.round((target.computed * 0.8) / 1000) * 1000],
    ['−50%', Math.round((target.computed * 0.5) / 1000) * 1000],
  ];

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md overflow-x-hidden [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>Qarzni oʻzgartirish</DialogTitle>
          <DialogDescription>
            {target.student.name} · {target.month_name} {target.year} · {target.group_name}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-px overflow-hidden rounded-[14px] bg-[var(--border)] text-center">
          {[
            ['Hisoblangan', fmt(target.computed), ''],
            ['Toʻlangan', fmt(target.paid), 'text-[var(--ok)]'],
            ['Hozirgi qarz', fmt(Math.max(0, target.due - target.paid)), 'text-[var(--bad)]'],
          ].map(([l, v, c]) => (
            <div key={l} className="bg-[var(--card)] px-2 py-2.5">
              <p className="text-[11.5px] text-[var(--muted-foreground)]">{l}</p>
              <p className={cn('tabular text-[15px] font-semibold', c)}>{v}</p>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <Label htmlFor="adj-due" className="text-[13px]">
            Shu oy uchun toʻlanishi kerak summa
          </Label>
          <div className="flex h-12 items-center rounded-[14px] border border-[var(--border)] px-4 focus-within:border-[var(--accent)] focus-within:shadow-[0_0_0_3px_var(--accent-soft)]">
            <input
              id="adj-due"
              autoFocus
              inputMode="numeric"
              value={due ? fmt(Number(due)) : due === '0' ? '0' : ''}
              onChange={(e) => setDue(e.target.value.replace(/\D/g, '').slice(0, 9))}
              onKeyDown={(e) => e.key === 'Enter' && changed && save()}
              className="tabular h-full min-w-0 flex-1 bg-transparent text-[20px] font-semibold outline-none"
            />
            <span className="text-[14px] text-[var(--muted-foreground)]">soʻm</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {quick.map(([l, v]) => (
              <button
                key={l}
                type="button"
                onClick={() => setDue(String(v))}
                className={cn(
                  'h-7 rounded-full border px-3 text-[12.5px] font-medium transition-colors',
                  Number(due) === v && due !== '' ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[var(--border)] hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]',
                )}
              >
                {l}
                {l !== 'Kechirish' ? ` · ${fmt(v)}` : ''}
              </button>
            ))}
          </div>
          <p className="text-[13px]">
            Yangi qarz:{' '}
            <b className={cn('tabular', newDebt > 0 ? 'text-[var(--bad)]' : 'text-[var(--ok)]')}>{newDebt > 0 ? `${fmt(newDebt)} soʻm` : 'yoʻq'}</b>
            {target.paid > newDue && newDue > 0 && <span className="text-[var(--warn)]"> · toʻlangani summadan ko‘p</span>}
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="adj-reason" className="text-[13px]">
            Sabab
          </Label>
          <Input id="adj-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Masalan: kasal boʻlgan, chegirma, xato hisob" maxLength={200} />
        </div>

        <DialogFooter className="flex-row gap-2 sm:justify-between">
          {target.adjusted ? (
            <Button variant="ghost" onClick={() => save(true)} disabled={busy} className="mr-auto">
              <RotateCcw /> Asl narxga qaytarish
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Bekor qilish
            </Button>
            <Button onClick={() => save()} disabled={busy || due === '' || !changed}>
              {busy ? <Loader2 className="animate-spin" /> : <Check />} Saqlash
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
