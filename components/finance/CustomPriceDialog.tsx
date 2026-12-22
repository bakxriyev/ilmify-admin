'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Check, Loader2, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import api from '@/lib/api';
import { cn } from '@/lib/utils';

export interface PriceTarget {
  student: { id: number; name: string };
  group_id: number;
  group_name: string;
  group_price: number;
  custom_price: number | null;
}

const fmt = (n: number) => new Intl.NumberFormat('ru-RU').format(Math.round(n || 0));

/** A student's own monthly price in one group (discounts, special deals). Empty = the group's price. */
export function CustomPriceDialog({ target, onClose, onSaved }: { target: PriceTarget | null; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (target) setV(target.custom_price != null ? String(Math.round(target.custom_price)) : '');
  }, [target]);

  if (!target) return null;
  const n = v === '' ? null : Number(v);
  const diff = n === null ? 0 : n - target.group_price;

  const save = async (reset = false) => {
    setBusy(true);
    try {
      await api.patch(`/groups/${target.group_id}/students/${target.student.id}/price`, { custom_price: reset ? null : n });
      toast.success(reset || n === null ? 'Guruh narxi qoʻllanadi' : 'Individual narx saqlandi');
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
    ['−10%', Math.round((target.group_price * 0.9) / 1000) * 1000],
    ['−20%', Math.round((target.group_price * 0.8) / 1000) * 1000],
    ['−30%', Math.round((target.group_price * 0.7) / 1000) * 1000],
    ['−50%', Math.round((target.group_price * 0.5) / 1000) * 1000],
  ];

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm overflow-x-hidden [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>Individual narx</DialogTitle>
          <DialogDescription>
            {target.student.name} · {target.group_name}. Faqat shu oʻquvchi uchun; guruh narxi: {fmt(target.group_price)} soʻm. Qarzlar, hisobotlar va ustoz oyligi shu narxdan hisoblanadi.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <div className="flex h-12 items-center rounded-[14px] border border-[var(--border)] px-4 focus-within:border-[var(--accent)] focus-within:shadow-[0_0_0_3px_var(--accent-soft)]">
            <input
              autoFocus
              inputMode="numeric"
              value={v ? fmt(Number(v)) : v === '0' ? '0' : ''}
              onChange={(e) => setV(e.target.value.replace(/\D/g, '').slice(0, 9))}
              onKeyDown={(e) => e.key === 'Enter' && save()}
              placeholder={fmt(target.group_price)}
              className="tabular h-full min-w-0 flex-1 bg-transparent text-[20px] font-semibold outline-none"
            />
            <span className="text-[14px] text-[var(--muted-foreground)]">soʻm / oy</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {quick.map(([l, x]) => (
              <button
                key={l}
                type="button"
                onClick={() => setV(String(x))}
                className={cn('h-7 rounded-full border px-3 text-[12.5px] font-medium transition-colors', Number(v) === x && v !== '' ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[var(--border)] hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]')}
              >
                {l} · {fmt(x)}
              </button>
            ))}
          </div>
          {n !== null && diff !== 0 && (
            <p className="text-[12.5px] text-[var(--muted-foreground)]">
              Guruh narxidan <b className={cn('tabular', diff < 0 ? 'text-[var(--ok)]' : 'text-[var(--warn)]')}>{diff < 0 ? '−' : '+'}{fmt(Math.abs(diff))} soʻm</b> {diff < 0 ? 'arzon' : 'qimmat'}
            </p>
          )}
        </div>
        <DialogFooter className="flex-row gap-2 sm:justify-between">
          {target.custom_price != null ? (
            <Button variant="ghost" onClick={() => save(true)} disabled={busy} className="mr-auto">
              <RotateCcw /> Guruh narxiga qaytarish
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Bekor qilish
            </Button>
            <Button onClick={() => save()} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <Check />} Saqlash
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
