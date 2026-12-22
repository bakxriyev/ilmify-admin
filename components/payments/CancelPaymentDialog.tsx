'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, Loader2, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { paymentsApi } from '@/services/paymentsApi';
import { cn } from '@/lib/utils';

export interface CancellablePayment {
  id: number;
  amount: number;
  payment_type?: string | null;
  paid_at?: string | null;
  month: number;
  year: number;
  studentName: string;
  groupName?: string;
}

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const TYPE_LABEL: Record<string, string> = { naqt: 'Naqd', karta: 'Karta', click: 'Click', payme: 'Payme', uzum: 'Uzum', paynet: 'Paynet', yarim_naqt_yarim_karta: 'Naqd + karta' };
const REASONS = ['Xato kiritilgan', 'Takroriy toʻlov', 'Pul qaytarildi', 'Boshqa oʻquvchiga tegishli'];
const fmt = (n: number) => new Intl.NumberFormat('ru-RU').format(Math.round(n || 0));

/**
 * Cancelling a payment takes the money off the books, so it is never one click: the payment is shown,
 * the consequences are spelled out, a reason is required and the word BEKOR must be typed. The
 * server checks the reason and the word again and records who did it.
 */
export function CancelPaymentDialog({ payment, onClose, onDone }: { payment: CancellablePayment | null; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [word, setWord] = useState('');
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (payment) {
      setReason('');
      setWord('');
      setAck(false);
    }
  }, [payment]);

  if (!payment) return null;
  const ok = reason.trim().length >= 5 && word.trim().toUpperCase() === 'BEKOR' && ack;

  const go = async () => {
    setBusy(true);
    try {
      await paymentsApi.remove(payment.id, { reason: reason.trim(), confirm: word.trim() });
      toast.success('Toʻlov bekor qilindi');
      onDone();
      onClose();
    } catch (e: any) {
      const m = e?.response?.data?.message || e?.message;
      toast.error((Array.isArray(m) ? m[0] : m) || 'Bekor qilib boʻlmadi');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[94dvh] max-w-md overflow-y-auto overflow-x-hidden [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[var(--bad)]">
            <ShieldAlert className="size-5" /> Toʻlovni bekor qilish
          </DialogTitle>
          <DialogDescription>Bu amal hisobotlarga va kassaga taʼsir qiladi. Ehtiyot boʻling.</DialogDescription>
        </DialogHeader>

        <div className="rounded-[14px] border border-[color-mix(in_oklab,var(--bad)_30%,var(--border))] bg-[color-mix(in_oklab,var(--bad)_5%,transparent)] p-3.5">
          <p className="truncate text-[14.5px] font-semibold">{payment.studentName}</p>
          <p className="truncate text-[12.5px] text-[var(--muted-foreground)]">
            {MONTHS[payment.month - 1]} {payment.year}
            {payment.groupName ? ` · ${payment.groupName}` : ''} · {TYPE_LABEL[payment.payment_type || ''] || payment.payment_type || '—'}
            {payment.paid_at ? ` · ${new Date(payment.paid_at).toLocaleDateString('ru-RU')}` : ''}
          </p>
          <p className="tabular mt-1.5 text-[22px] font-semibold leading-none text-[var(--bad)]">{fmt(Number(payment.amount))} soʻm</p>
        </div>

        <ul className="space-y-1.5 text-[13px] text-[var(--muted-foreground)]">
          <li className="flex gap-2">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-[var(--warn)]" /> Oʻquvchining qarzi shu summaga qaytadan oshadi.
          </li>
          <li className="flex gap-2">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-[var(--warn)]" /> Markaz balansidan shu summa ayiriladi, chek bekor deb belgilanadi.
          </li>
          <li className="flex gap-2">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-[var(--warn)]" /> Kim, qachon va nima uchun bekor qilgani yozib qoʻyiladi.
          </li>
        </ul>

        <div className="space-y-1.5">
          <Label htmlFor="cp-reason" className="text-[13px]">
            Sabab <span className="text-[var(--bad)]">*</span>
          </Label>
          <Input id="cp-reason" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Nima uchun bekor qilinyapti?" maxLength={280} />
          <div className="flex flex-wrap gap-1.5">
            {REASONS.map((r) => (
              <button key={r} type="button" onClick={() => setReason(r)} className={cn('h-7 rounded-full border px-3 text-[12.5px] font-medium transition-colors', reason === r ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[var(--border)] hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]')}>
                {r}
              </button>
            ))}
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 text-[13px]">
          <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5 size-4 accent-[var(--bad)]" />
          <span>Bu toʻlov bekor qilinishi qarz va hisobotlarni oʻzgartirishini tushunaman.</span>
        </label>

        <div className="space-y-1.5">
          <Label htmlFor="cp-word" className="text-[13px]">
            Tasdiqlash uchun <b className="tracking-wider">BEKOR</b> deb yozing
          </Label>
          <Input id="cp-word" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" placeholder="BEKOR" className="font-mono tracking-wider" />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Qoldirish
          </Button>
          <Button variant="destructive" onClick={go} disabled={!ok || busy}>
            {busy ? <Loader2 className="animate-spin" /> : <ShieldAlert />} Toʻlovni bekor qilish
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
