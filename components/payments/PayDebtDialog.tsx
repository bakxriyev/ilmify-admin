'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { AlertCircle, Banknote, CalendarDays, Check, CheckCircle2, CreditCard, Loader2, Plus, Printer, Search, Smartphone, UserRound, Wallet, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { paymentsApi } from '@/services/paymentsApi';
import { studentsApi } from '@/services/studentApi';
import { receiptApi } from '@/services/receiptApi';
import { academySettingsApi } from '@/services/academySettingsApi';
import { printReceipt, type ReceiptLineItem } from '@/lib/printReceipt';
import { Avatar } from '@/components/kit';
import { cn } from '@/lib/utils';

export type Debt = {
  id?: number | string;
  month: number;
  year: number;
  group_id: number;
  group_name: string;
  amount: number;
  month_name: string;
  full_amount?: number;
  paid_amount?: number;
  adjusted?: boolean;
  status?: string;
};

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const TYPES: Array<{ v: string; l: string; icon: typeof Banknote }> = [
  { v: 'naqt', l: 'Naqd', icon: Banknote },
  { v: 'karta', l: 'Karta', icon: CreditCard },
  { v: 'click', l: 'Click', icon: Smartphone },
  { v: 'payme', l: 'Payme', icon: Smartphone },
  { v: 'uzum', l: 'Uzum', icon: Smartphone },
  { v: 'yarim_naqt_yarim_karta', l: 'Naqd + karta', icon: Wallet },
];
const TYPE_LABEL: Record<string, string> = { naqt: 'Naqd', karta: 'Karta', click: 'Click', payme: 'Payme', uzum: 'Uzum', yarim_naqt_yarim_karta: 'Yarim naqd/karta' };
const fmt = (n: number) => new Intl.NumberFormat('ru-RU').format(Math.round(n || 0));
const key = (d: Debt) => `${d.year}-${d.month}-${d.group_id}`;
const digits = (s: string, n = 10) => s.replace(/\D/g, '').slice(0, n);
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const nextMonth = () => {
  const d = new Date();
  const m = d.getMonth() + 2;
  return { month: String(m > 12 ? 1 : m), year: String(m > 12 ? d.getFullYear() + 1 : d.getFullYear()) };
};

type Person = { id: number | string; name: string };

/**
 * Takes a student's payment: pick the months (several at once is fine), the amount (part of a
 * month is fine, the oldest month fills first), how it was paid (cash, card, both, online), the
 * date, and print the receipt. Without a student it opens with a search. A month with no debt can
 * be paid in advance from the "Boshqa oy" section.
 */
export function PayDebtDialog({
  student,
  picker,
  preferGroupId,
  onClose,
  onPaid,
}: {
  /** The student to take money from; null with `picker` opens a search instead. */
  student: Person | null;
  picker?: boolean;
  preferGroupId?: number;
  onClose: () => void;
  onPaid?: () => void;
}) {
  const open = !!student || !!picker;
  const [who, setWho] = useState<Person | null>(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<any[] | null>(null);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('naqt');
  const [cash, setCash] = useState('');
  const [card, setCard] = useState('');
  const [date, setDate] = useState(today());
  const [note, setNote] = useState('');
  const [print, setPrint] = useState(true);
  const [advance, setAdvance] = useState(false);
  const [adv, setAdv] = useState({ group_id: '', ...nextMonth() });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ total: number; left: number; items: Array<{ label: string; paid: number; full: boolean }> } | null>(null);
  const settings = useRef<any>(null);
  const searchSeq = useRef(0);

  // Start fresh each time the dialog opens.
  useEffect(() => {
    if (!open) return;
    setWho(student);
    setQ('');
    setFound(null);
    setData(null);
    setPicked(new Set());
    setAmount('');
    setType('naqt');
    setCash('');
    setCard('');
    setDate(today());
    setNote('');
    setAdvance(false);
    setDone(null);
    try {
      setPrint(localStorage.getItem('ilmify.pay.print') !== '0');
    } catch {
      /* default on */
    }
    academySettingsApi.get().then((s) => (settings.current = s)).catch(() => undefined);
  }, [open, student]);

  // Student search (picker mode).
  useEffect(() => {
    if (!open || who) return;
    const seq = ++searchSeq.current;
    const t = setTimeout(
      () => {
        studentsApi
          .getAll({ search: q.trim() || undefined, limit: 20 } as any)
          .then((r: any) => seq === searchSeq.current && setFound(r.data || []))
          .catch(() => seq === searchSeq.current && setFound([]));
      },
      q ? 250 : 0,
    );
    return () => clearTimeout(t);
  }, [open, who, q]);

  const load = useCallback(
    async (p: Person) => {
      setLoading(true);
      try {
        const d: any = await paymentsApi.getStudentDebts(Number(p.id));
        setData(d);
        const list: Debt[] = ((d?.debts || []) as any[]).slice().sort((a, b) => a.year - b.year || a.month - b.month);
        const first = list.find((x) => Number(x.group_id) === Number(preferGroupId)) || list[0];
        setPicked(new Set<string>(first ? [key(first)] : []));
        setAmount(first ? String(Math.round(Number(first.amount))) : '');
        setAdv((a) => ({ ...a, group_id: String(d?.student_groups?.[0]?.id || '') }));
      } catch {
        setData({ debts: [], student_groups: [], total_debt: 0 });
      } finally {
        setLoading(false);
      }
    },
    [preferGroupId],
  );

  useEffect(() => {
    if (open && who) void load(who);
  }, [open, who, load]);

  const debts: Debt[] = useMemo(() => ((data?.debts || []) as Debt[]).slice().sort((a, b) => a.year - b.year || a.month - b.month), [data]);
  const chosen = debts.filter((d) => picked.has(key(d)));
  const chosenTotal = chosen.reduce((s, d) => s + Number(d.amount), 0);
  const sum = Number(amount) || 0;
  const rest = Math.max(0, chosenTotal - sum);

  const toggle = (d: Debt) => {
    const n = new Set(picked);
    if (n.has(key(d))) n.delete(key(d));
    else n.add(key(d));
    setPicked(n);
    const total = debts.filter((x) => n.has(key(x))).reduce((s, x) => s + Number(x.amount), 0);
    setAmount(total ? String(Math.round(total)) : '');
  };

  const setSplit = (c: string, k: string) => {
    setCash(c);
    setCard(k);
    const t = (Number(c) || 0) + (Number(k) || 0);
    if (t > 0) setAmount(String(t));
  };

  const submit = async () => {
    if (!who || !data) return;
    const total = Number(amount) || 0;
    if (total <= 0) return toast.error('Summani kiriting');
    if (type === 'yarim_naqt_yarim_karta') {
      const c = Number(cash) || 0;
      const k = Number(card) || 0;
      if (c <= 0 || k <= 0) return toast.error('Naqd va karta summalarini kiriting');
      if (c + k !== total) return toast.error('Naqd va karta yigʻindisi umumiy summaga teng boʻlsin');
    }
    // What gets booked: the chosen months oldest first (a part pays the oldest first), or one advance month.
    type Line = { debt: { id?: number | string; month: number; year: number; group_id: number; group_name: string; amount: number }; paid: number };
    const plan: Line[] = [];
    if (advance) {
      const g = (data.student_groups || []).find((x: any) => String(x.id) === adv.group_id);
      if (!g) return toast.error('Guruhni tanlang');
      plan.push({ debt: { month: Number(adv.month), year: Number(adv.year), group_id: g.id, group_name: g.name, amount: total }, paid: total });
    } else {
      if (!chosen.length) return toast.error('Kamida bitta oyni belgilang');
      let left = total;
      for (const d of chosen) {
        const pay = Math.min(Number(d.amount), left);
        if (pay > 0) plan.push({ debt: d, paid: pay });
        left -= pay;
      }
      // Money beyond the chosen months is still money received: it stays on the last one.
      if (left > 0 && plan.length) plan[plan.length - 1].paid += left;
    }
    setBusy(true);
    const ids: number[] = [];
    const items: ReceiptLineItem[] = [];
    const lines: Array<{ label: string; paid: number; full: boolean }> = [];
    try {
      for (const { debt, paid } of plan) {
        const full = paid >= Number(debt.amount);
        const body: any = {
          amount: paid,
          status: full ? 'paid' : 'partial',
          paid_at: new Date(`${date}T${new Date().toTimeString().slice(0, 8)}`).toISOString(),
          payment_type: type,
          note: note.trim() || undefined,
        };
        if (type === 'yarim_naqt_yarim_karta') {
          body.cash_amount = Math.round((Number(cash) || 0) * (paid / total));
          body.card_amount = paid - body.cash_amount;
        }
        // A month that already has an unpaid row is completed; otherwise a new payment is recorded
        // (a part-paid month gets a second row, so earlier money is never overwritten).
        const r: any = debt.id
          ? await paymentsApi.update(Number(debt.id), body)
          : await paymentsApi.create({ student_id: Number(who.id), group_id: Number(debt.group_id), month: debt.month, year: debt.year, ...body });
        ids.push(r.id);
        items.push({ groupName: debt.group_name, monthName: MONTHS[debt.month - 1], year: debt.year, amount: paid });
        lines.push({ label: `${MONTHS[debt.month - 1]} ${debt.year} · ${debt.group_name}`, paid, full });
      }
      try {
        localStorage.setItem('ilmify.pay.print', print ? '1' : '0');
      } catch {
        /* ignore */
      }
      if (print) {
        const s = settings.current || {};
        let adminName = 'Admin';
        try {
          const a = JSON.parse(localStorage.getItem('admin') || '{}');
          adminName = a.full_name || `${a.first_name || ''} ${a.last_name || ''}`.trim() || 'Admin';
        } catch {
          /* ignore */
        }
        const now = new Date();
        const p2 = (n: number) => String(n).padStart(2, '0');
        printReceipt({
          receiptNumber: undefined,
          academyName: s.academy_name || '',
          academyLogo: s.academy_logo || undefined,
          academyAddress: s.address || undefined,
          academyPhones: [s.phone1, s.phone2, s.phone3].filter(Boolean),
          receiptHeader: s.receipt_header || undefined,
          receiptFooter: s.receipt_footer || undefined,
          receiptNote: s.receipt_note || undefined,
          thankYouText: s.receipt_thank_you_text || 'Rahmat!',
          footerText: s.footer_text || undefined,
          website: s.website || undefined,
          instagram: s.instagram || undefined,
          telegramBot: s.telegram_bot_link || undefined,
          studentName: who.name,
          studentPhone: data.student?.phone_number || '',
          studentPassword: data.student?.password || '',
          paidAt: `${p2(now.getDate())}.${p2(now.getMonth() + 1)}.${now.getFullYear()} ${p2(now.getHours())}:${p2(now.getMinutes())}`,
          paymentType: TYPE_LABEL[type] || type,
          amount: total,
          adminName,
          receiptWidth: s.receipt_width || 320,
          fontSize: s.receipt_font_size || 13,
          items,
        } as any);
        for (const id of ids) receiptApi.print({ payment_id: id }).catch(() => undefined);
      }
      const leftAfter = advance ? Number(data.total_debt) || 0 : Math.max(0, (Number(data.total_debt) || 0) - Math.min(total, chosenTotal));
      setDone({ total, left: leftAfter, items: lines });
      onPaid?.();
    } catch (e: any) {
      const msg = e?.response?.data?.message || e?.message || 'Toʻlovda xatolik';
      toast.error(Array.isArray(msg) ? msg[0] : msg);
      if (ids.length) {
        toast.error(`${ids.length} ta toʻlov yozildi, qolganlari yoʻq. Roʻyxat yangilandi.`);
        onPaid?.();
        void load(who);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[94dvh] max-w-xl gap-0 overflow-y-auto overflow-x-hidden p-0 outline-none [&>*]:min-w-0">
        <DialogHeader className="border-b border-[var(--border)] px-5 pb-4 pt-5">
          <DialogTitle className="flex items-center gap-2 text-[18px]">
            <span className="grid size-8 place-items-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-ink)]">
              <Wallet className="size-4" />
            </span>
            Qarzni toʻlash
          </DialogTitle>
          <DialogDescription className="flex items-center gap-2">
            {who ? (
              <>
                <span className="font-medium text-[var(--foreground)]">{who.name}</span>
                {picker && !student && (
                  <button type="button" onClick={() => setWho(null)} className="text-[12.5px] font-medium text-[var(--accent-ink)] hover:underline">
                    Boshqa oʻquvchi
                  </button>
                )}
              </>
            ) : (
              'Oʻquvchini tanlang'
            )}
          </DialogDescription>
        </DialogHeader>

        {/* Student picker */}
        {!who && (
          <div className="space-y-3 p-5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--faint)]" />
              <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ism, familiya yoki telefon" className="h-11 pl-9" />
            </div>
            <ul className="max-h-[360px] divide-y divide-[var(--border)] overflow-y-auto rounded-[14px] border border-[var(--border)]">
              {found === null && (
                <li className="grid place-items-center py-10">
                  <Loader2 className="size-5 animate-spin text-[var(--accent)]" />
                </li>
              )}
              {found?.length === 0 && <li className="px-4 py-10 text-center text-[13.5px] text-[var(--muted-foreground)]">Hech kim topilmadi</li>}
              {found?.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setWho({ id: s.id, name: `${s.first_name} ${s.last_name || ''}`.trim() })}
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]"
                  >
                    <Avatar first={s.first_name} last={s.last_name} seed={s.id} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium">
                        {s.first_name} {s.last_name}
                      </span>
                      <span className="block truncate text-[12.5px] text-[var(--muted-foreground)]">{s.phone_number}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="text-[12.5px] text-[var(--muted-foreground)]">
              <UserRound className="mr-1 inline size-3.5" /> Oʻquvchini tanlagach uning qarzlari chiqadi.
            </p>
          </div>
        )}

        {who && loading && (
          <div className="grid place-items-center py-16">
            <Loader2 className="size-6 animate-spin text-[var(--accent)]" />
          </div>
        )}

        {/* Done */}
        {who && !loading && done && (
          <div className="space-y-4 p-5">
            <div className="flex flex-col items-center gap-2 rounded-[18px] bg-[color-mix(in_oklab,var(--ok)_10%,transparent)] px-4 py-7 text-center">
              <span className="grid size-12 place-items-center rounded-full bg-[var(--ok)] text-white">
                <Check className="size-6" strokeWidth={3} />
              </span>
              <p className="text-[13px] font-medium text-[var(--muted-foreground)]">Toʻlov qabul qilindi</p>
              <p className="tabular text-[28px] font-semibold leading-none tracking-[-0.02em]">
                {fmt(done.total)} <span className="text-[16px] font-normal text-[var(--faint)]">soʻm</span>
              </p>
              <p className="text-[13px] text-[var(--muted-foreground)]">
                {done.left > 0 ? (
                  <>
                    Qolgan qarz: <b className="tabular text-[var(--bad)]">{fmt(done.left)} soʻm</b>
                  </>
                ) : (
                  'Qarzdorlik qolmadi'
                )}
              </p>
            </div>
            <ul className="divide-y divide-[var(--border)] rounded-[14px] border border-[var(--border)]">
              {done.items.map((l) => (
                <li key={l.label} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13.5px]">
                  <span className="min-w-0 truncate">{l.label}</span>
                  <span className="tabular shrink-0 font-semibold">
                    {fmt(l.paid)} {l.full ? <CheckCircle2 className="ml-1 inline size-3.5 text-[var(--ok)]" /> : <span className="text-[12px] font-normal text-[var(--warn)]">qisman</span>}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-center text-[12.5px] text-[var(--muted-foreground)]">Telegram botga ulangan boʻlsa, chek oʻquvchi va ota-onasiga avtomatik yuboriladi.</p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setDone(null);
                  void load(who);
                }}
              >
                <Plus /> Yana toʻlov
              </Button>
              <Button onClick={onClose}>Yopish</Button>
            </div>
          </div>
        )}

        {/* Form */}
        {who && !loading && !done && data && (
          <div className="min-w-0 space-y-5 p-5">
            {!advance && (
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-[13px]">Qaysi oylar uchun</Label>
                  {debts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const all = picked.size === debts.length;
                        setPicked(all ? new Set<string>() : new Set(debts.map(key)));
                        setAmount(all ? '' : String(Math.round(debts.reduce((s, d) => s + Number(d.amount), 0))));
                      }}
                      className="text-[12.5px] font-medium text-[var(--accent-ink)] hover:underline"
                    >
                      {picked.size === debts.length ? 'Belgini olib tashlash' : `Hammasi · ${fmt(debts.reduce((s, d) => s + Number(d.amount), 0))}`}
                    </button>
                  )}
                </div>
                {debts.length === 0 ? (
                  <div className="flex items-center gap-2.5 rounded-[14px] bg-[color-mix(in_oklab,var(--ok)_10%,transparent)] px-4 py-3.5 text-[13.5px] text-[color-mix(in_oklab,var(--ok)_80%,var(--foreground))]">
                    <CheckCircle2 className="size-4 shrink-0" /> Qarzdorlik yoʻq. Oldindan toʻlash uchun «Boshqa oy» ni tanlang.
                  </div>
                ) : (
                  <ul className="max-h-[220px] space-y-1.5 overflow-y-auto">
                    {debts.map((d) => {
                      const on = picked.has(key(d));
                      return (
                        <li key={key(d)}>
                          <button
                            type="button"
                            onClick={() => toggle(d)}
                            className={cn(
                              'flex w-full items-center gap-3 rounded-[13px] border px-3 py-2.5 text-left transition-[border-color,background-color] active:scale-[0.995]',
                              on ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)] hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)]',
                            )}
                          >
                            <span className={cn('grid size-5 shrink-0 place-items-center rounded-[6px] border', on ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[var(--border-strong)]')}>
                              {on && <Check className="size-3.5" strokeWidth={3} />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[14px] font-semibold">
                                {d.month_name} {d.year}
                              </span>
                              <span className="block truncate text-[12.5px] text-[var(--muted-foreground)]">
                                {d.group_name}
                                {d.paid_amount ? ` · ${fmt(Number(d.paid_amount))} toʻlangan` : ''}
                                {d.adjusted ? ' · qoʻlda oʻzgartirilgan' : ''}
                              </span>
                            </span>
                            <span className="tabular shrink-0 text-[14px] font-semibold text-[var(--bad)]">{fmt(Number(d.amount))}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            )}

            <section>
              <button type="button" onClick={() => setAdvance((v) => !v)} className="flex items-center gap-2 text-[13px] font-medium text-[var(--accent-ink)] hover:underline">
                <CalendarDays className="size-4" /> {advance ? 'Qarzlar roʻyxatiga qaytish' : 'Boshqa oy uchun (oldindan) toʻlash'}
              </button>
              {advance && (
                <div className="mt-3 grid gap-2.5 sm:grid-cols-[1.4fr_1fr_90px]">
                  <Select value={adv.group_id} onValueChange={(v) => setAdv({ ...adv, group_id: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Guruh" />
                    </SelectTrigger>
                    <SelectContent>
                      {(data.student_groups || []).map((g: any) => (
                        <SelectItem key={g.id} value={String(g.id)}>
                          {g.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={adv.month} onValueChange={(v) => setAdv({ ...adv, month: v })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MONTHS.map((m, i) => (
                        <SelectItem key={m} value={String(i + 1)}>
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input inputMode="numeric" value={adv.year} onChange={(e) => setAdv({ ...adv, year: digits(e.target.value, 4) })} className="tabular" aria-label="Yil" />
                </div>
              )}
            </section>

            <section className="space-y-2">
              <Label htmlFor="pd-amount" className="text-[13px]">
                Summa
              </Label>
              <div className="flex h-12 items-center rounded-[14px] border border-[var(--border)] px-4 focus-within:border-[var(--accent)] focus-within:shadow-[0_0_0_3px_var(--accent-soft)]">
                <input
                  id="pd-amount"
                  inputMode="numeric"
                  value={amount ? fmt(Number(amount)) : ''}
                  onChange={(e) => setAmount(digits(e.target.value))}
                  placeholder="0"
                  readOnly={type === 'yarim_naqt_yarim_karta'}
                  className="tabular h-full min-w-0 flex-1 bg-transparent text-[20px] font-semibold outline-none"
                />
                <span className="text-[14px] text-[var(--muted-foreground)]">soʻm</span>
              </div>
              {!advance && chosen.length > 0 && type !== 'yarim_naqt_yarim_karta' && (
                <div className="flex flex-wrap gap-1.5">
                  {([
                    ['Toʻliq', chosenTotal],
                    ['Yarmi', Math.round(chosenTotal / 2 / 1000) * 1000],
                    ['Birinchi oy', Number(chosen[0].amount)],
                  ] as Array<[string, number]>)
                    .filter(([, v], i, a) => v > 0 && a.findIndex(([, x]) => x === v) === i)
                    .map(([l, v]) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => setAmount(String(v))}
                        className={cn(
                          'h-7 rounded-full border px-3 text-[12.5px] font-medium transition-colors',
                          Number(amount) === v ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[var(--border)] hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]',
                        )}
                      >
                        {l} · {fmt(v)}
                      </button>
                    ))}
                </div>
              )}
              {!advance && sum > 0 && rest > 0 && <p className="text-[12.5px] text-[var(--warn)]">Qisman toʻlov: {fmt(rest)} soʻm qarz qoladi</p>}
              {!advance && sum > chosenTotal && chosenTotal > 0 && <p className="text-[12.5px] text-[var(--warn)]">Summa tanlangan qarzdan {fmt(sum - chosenTotal)} soʻm ortiq</p>}
            </section>

            <section className="space-y-2">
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
                        setSplit(String(half), String(sum - half));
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
              {type === 'yarim_naqt_yarim_karta' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label htmlFor="pd-cash" className="text-[12px] text-[var(--muted-foreground)]">
                      Naqd
                    </Label>
                    <Input id="pd-cash" inputMode="numeric" value={cash ? fmt(Number(cash)) : ''} onChange={(e) => setSplit(digits(e.target.value), card)} className="tabular" placeholder="0" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="pd-card" className="text-[12px] text-[var(--muted-foreground)]">
                      Karta
                    </Label>
                    <Input id="pd-card" inputMode="numeric" value={card ? fmt(Number(card)) : ''} onChange={(e) => setSplit(cash, digits(e.target.value))} className="tabular" placeholder="0" />
                  </div>
                </div>
              )}
            </section>

            <div className="grid gap-3 sm:grid-cols-[170px_1fr]">
              <div className="space-y-1.5">
                <Label htmlFor="pd-date" className="text-[13px]">
                  Sana
                </Label>
                <Input id="pd-date" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value || today())} className="tabular" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pd-note" className="text-[13px]">
                  Izoh
                </Label>
                <Input id="pd-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ixtiyoriy" />
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[13px] border border-[var(--border)] px-3.5 py-2.5">
              <span className="flex items-center gap-2 text-[13.5px] font-medium">
                <Printer className="size-4 text-[var(--muted-foreground)]" /> Chekni chop etish
              </span>
              <Switch checked={print} onCheckedChange={setPrint} aria-label="Chekni chop etish" />
            </label>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-3 border-t border-[var(--border)] pt-4">
              <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
                <p className="text-[12px] text-[var(--muted-foreground)]">{advance ? 'Oldindan toʻlov' : `${chosen.length} oy tanlandi`}</p>
                <p className="tabular text-[18px] font-semibold">{fmt(sum)} soʻm</p>
              </div>
              <Button variant="outline" onClick={onClose} className="max-sm:flex-1">
                <X /> Bekor
              </Button>
              <Button onClick={submit} disabled={busy || sum <= 0 || (!advance && chosen.length === 0)} className="min-w-[150px] max-sm:flex-[2]">
                {busy ? <Loader2 className="animate-spin" /> : <Check />} Qabul qilish
              </Button>
            </div>
            {Number(data.total_debt) > 0 && !advance && (
              <p className="-mt-2 flex items-center gap-1.5 text-[12.5px] text-[var(--muted-foreground)]">
                <AlertCircle className="size-3.5" /> Umumiy qarz: <b className="tabular text-[var(--bad)]">{fmt(Number(data.total_debt))} soʻm</b>
              </p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
