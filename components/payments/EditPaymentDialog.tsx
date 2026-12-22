'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Banknote, Check, CreditCard, History, Loader2, Smartphone, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { paymentsApi } from '@/services/paymentsApi';
import { cn } from '@/lib/utils';

export interface EditablePayment {
  id: number;
  amount: number;
  payment_type?: string | null;
  cash_amount?: number | null;
  card_amount?: number | null;
  note?: string | null;
  paid_at?: string | null;
  status?: string;
  month: number;
  year: number;
  studentName: string;
  groupName?: string;
  /** What the month costs, and what other payments already cover it: used to set paid / partial. */
  due?: number;
  othersPaid?: number;
}

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const TYPES: Array<{ v: string; l: string; icon: typeof Banknote }> = [
  { v: 'naqt', l: 'Naqd', icon: Banknote },
  { v: 'karta', l: 'Karta', icon: CreditCard },
  { v: 'click', l: 'Click', icon: Smartphone },
  { v: 'payme', l: 'Payme', icon: Smartphone },
  { v: 'uzum', l: 'Uzum', icon: Smartphone },
  { v: 'yarim_naqt_yarim_karta', l: 'Naqd + karta', icon: Wallet },
];
const TYPE_LABEL: Record<string, string> = Object.fromEntries(TYPES.map((t) => [t.v, t.l]));
const fmt = (n: number) => new Intl.NumberFormat('ru-RU').format(Math.round(n || 0));
const digits = (s: string) => s.replace(/\D/g, '').slice(0, 9);
const ymd = (iso?: string | null) => {
  const d = iso ? new Date(iso) : new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const todayStr = () => ymd();

/** Corrects a payment that was already recorded: the amount, how it was paid, the date and a note. */
export function EditPaymentDialog({ payment, onClose, onSaved }: { payment: EditablePayment | null; onClose: () => void; onSaved: () => void }) {
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('naqt');
  const [cash, setCash] = useState('');
  const [card, setCard] = useState('');
  const [date, setDate] = useState(todayStr());
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!payment) return;
    setAmount(String(Math.round(Number(payment.amount))));
    setType(payment.payment_type || 'naqt');
    setCash(payment.cash_amount ? String(Math.round(Number(payment.cash_amount))) : '');
    setCard(payment.card_amount ? String(Math.round(Number(payment.card_amount))) : '');
    setDate(ymd(payment.paid_at));
    setNote(payment.note || '');
  }, [payment]);

  if (!payment) return null;
  const sum = Number(amount) || 0;
  const split = type === 'yarim_naqt_yarim_karta';
  const covered = (payment.othersPaid || 0) + sum;
  const known = payment.due !== undefined;
  const full = known ? covered >= (payment.due || 0) : payment.status !== 'partial';
  const left = known ? Math.max(0, (payment.due || 0) - covered) : 0;
  const dirty =
    sum !== Math.round(Number(payment.amount)) ||
    type !== (payment.payment_type || 'naqt') ||
    date !== ymd(payment.paid_at) ||
    note.trim() !== (payment.note || '').trim() ||
    (split && (Number(cash) !== Math.round(Number(payment.cash_amount || 0)) || Number(card) !== Math.round(Number(payment.card_amount || 0))));

  const setSplit = (c: string, k: string) => {
    setCash(c);
    setCard(k);
    const t = (Number(c) || 0) + (Number(k) || 0);
    if (t > 0) setAmount(String(t));
  };

  const save = async () => {
    if (sum <= 0) return toast.error('Summani kiriting');
    if (split) {
      if (!(Number(cash) > 0) || !(Number(card) > 0)) return toast.error('Naqd va karta summalarini kiriting');
      if (Number(cash) + Number(card) !== sum) return toast.error('Naqd va karta yigʻindisi summaga teng boʻlsin');
    }
    setBusy(true);
    try {
      await paymentsApi.edit(payment.id, {
        amount: sum,
        payment_type: type,
        ...(split ? { cash_amount: Number(cash), card_amount: Number(card) } : {}),
        paid_at: new Date(`${date}T${new Date().toTimeString().slice(0, 8)}`).toISOString(),
        note: note.trim(),
        status: full ? 'paid' : 'partial',
      });
      toast.success('Toʻlov tuzatildi');
      onSaved();
      onClose();
    } catch (e: any) {
      const m = e?.response?.data?.message || e?.message;
      toast.error((Array.isArray(m) ? m[0] : m) || 'Saqlab boʻlmadi');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[94dvh] max-w-md overflow-y-auto overflow-x-hidden [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>Toʻlovni tuzatish</DialogTitle>
          <DialogDescription>
            {payment.studentName} · {MONTHS[payment.month - 1]} {payment.year}
            {payment.groupName ? ` · ${payment.groupName}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 rounded-[12px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-3 py-2 text-[12.5px] text-[var(--muted-foreground)]">
          <History className="size-3.5 shrink-0" />
          <span className="truncate">
            Hozir: <b className="tabular text-[var(--foreground)]">{fmt(Number(payment.amount))}</b> soʻm · {TYPE_LABEL[payment.payment_type || ''] || payment.payment_type || '—'}
          </span>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ep-amount" className="text-[13px]">
            Summa
          </Label>
          <div className="flex h-12 items-center rounded-[14px] border border-[var(--border)] px-4 focus-within:border-[var(--accent)] focus-within:shadow-[0_0_0_3px_var(--accent-soft)]">
            <input
              id="ep-amount"
              autoFocus
              inputMode="numeric"
              value={amount ? fmt(Number(amount)) : ''}
              onChange={(e) => setAmount(digits(e.target.value))}
              readOnly={split}
              className="tabular h-full min-w-0 flex-1 bg-transparent text-[20px] font-semibold outline-none"
            />
            <span className="text-[14px] text-[var(--muted-foreground)]">soʻm</span>
          </div>
          {known && sum > 0 && (
            <p className="text-[12.5px]">
              {full ? (
                <span className="text-[var(--ok)]">Oy toʻliq toʻlangan boʻladi</span>
              ) : (
                <span className="text-[var(--warn)]">Qisman toʻlov: {fmt(left)} soʻm qarz qoladi</span>
              )}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label className="text-[13px]">Toʻlov turi</Label>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {TYPES.map((t) => (
              <button
                key={t.v}
                type="button"
                onClick={() => {
                  setType(t.v);
                  if (t.v === 'yarim_naqt_yarim_karta') {
                    const half = Math.round(sum / 2);
                    setSplit(cash || String(half), card || String(sum - half));
                  }
                }}
                className={cn(
                  'flex h-10 items-center justify-center gap-1.5 rounded-[11px] border text-[13px] font-medium transition-colors',
                  type === t.v ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[var(--border)] hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]',
                )}
              >
                <t.icon className="size-4" /> {t.l}
              </button>
            ))}
          </div>
          {split && (
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="space-y-1">
                <Label htmlFor="ep-cash" className="text-[12px] text-[var(--muted-foreground)]">
                  Naqd
                </Label>
                <Input id="ep-cash" inputMode="numeric" value={cash ? fmt(Number(cash)) : ''} onChange={(e) => setSplit(digits(e.target.value), card)} className="tabular" placeholder="0" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ep-card" className="text-[12px] text-[var(--muted-foreground)]">
                  Karta
                </Label>
                <Input id="ep-card" inputMode="numeric" value={card ? fmt(Number(card)) : ''} onChange={(e) => setSplit(cash, digits(e.target.value))} className="tabular" placeholder="0" />
              </div>
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
          <div className="space-y-1.5">
            <Label htmlFor="ep-date" className="text-[13px]">
              Toʻlangan sana
            </Label>
            <Input id="ep-date" type="date" value={date} max={todayStr()} onChange={(e) => setDate(e.target.value || todayStr())} className="tabular" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ep-note" className="text-[13px]">
              Izoh
            </Label>
            <Input id="ep-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nima uchun tuzatildi?" maxLength={250} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button onClick={save} disabled={busy || !dirty || sum <= 0}>
            {busy ? <Loader2 className="animate-spin" /> : <Check />} Saqlash
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
