'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronDown, History, Loader2, Pencil, RotateCcw, ShieldX, Sliders, Tag, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/kit';
import { paymentsApi } from '@/services/paymentsApi';
import { PayDebtDialog } from '@/components/payments/PayDebtDialog';
import { AdjustDebtDialog, type AdjustTarget } from '@/components/finance/AdjustDebtDialog';
import { CustomPriceDialog, type PriceTarget } from '@/components/finance/CustomPriceDialog';
import { EditPaymentDialog, type EditablePayment } from '@/components/payments/EditPaymentDialog';
import { CancelPaymentDialog, type CancellablePayment } from '@/components/payments/CancelPaymentDialog';
import { financeChanged, useFinanceVersion } from '@/lib/studentFinance';
import api from '@/lib/api';
import { cn } from '@/lib/utils';

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const TYPE_LABEL: Record<string, string> = { naqt: 'Naqd', karta: 'Karta', click: 'Click', payme: 'Payme', uzum: 'Uzum', paynet: 'Paynet', yarim_naqt_yarim_karta: 'Naqd + karta' };
const fmt = (n: number) => new Intl.NumberFormat('ru-RU').format(Math.round(n || 0));
const dateOf = (v?: string | null) => (v ? new Date(v).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—');

/**
 * Everything about one student's money, in one place: what they owe (pay it, or change it),
 * their own price per group, every payment, and the hand-made changes. The same card opens from
 * attendance, the lists, the groups and the student's page.
 */
export function StudentFinance({
  studentId,
  name,
  preferGroupId,
  onChanged,
  className,
}: {
  studentId: number;
  name: string;
  preferGroupId?: number;
  onChanged?: () => void;
  className?: string;
}) {
  const version = useFinanceVersion();
  const [data, setData] = useState<any>(null);
  const [payments, setPayments] = useState<any[]>([]);
  const [error, setError] = useState(false);
  const [pay, setPay] = useState(false);
  const [adjust, setAdjust] = useState<AdjustTarget | null>(null);
  const [price, setPrice] = useState<PriceTarget | null>(null);
  const [allHistory, setAllHistory] = useState(false);
  const [editing, setEditing] = useState<EditablePayment | null>(null);
  const [cancelling, setCancelling] = useState<CancellablePayment | null>(null);

  const load = useCallback(async () => {
    try {
      const [d, p] = await Promise.all([paymentsApi.getStudentDebts(studentId), paymentsApi.findByStudent(studentId)]);
      setData(d);
      setPayments(p || []);
      setError(false);
    } catch {
      setError(true);
    }
  }, [studentId]);

  // Data stays on screen while it refreshes (a different student remounts the card by key).
  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load, version]);

  const changed = () => {
    financeChanged();
    onChanged?.();
  };

  const debts: any[] = useMemo(() => data?.debts || [], [data]);
  const lastPay = useMemo(() => {
    const paid = payments.filter((p) => p.status !== 'unpaid' && Number(p.amount) > 0 && p.paid_at);
    return paid.sort((a, b) => +new Date(b.paid_at) - +new Date(a.paid_at))[0];
  }, [payments]);

  if (error)
    return (
      <div className={cn('rounded-[16px] border border-[var(--border)] p-6 text-center text-[13.5px] text-[var(--muted-foreground)]', className)}>
        Moliya maʼlumotini olib boʻlmadi.{' '}
        <button type="button" onClick={() => void load()} className="font-medium text-[var(--accent-ink)] underline">
          Qayta urinish
        </button>
      </div>
    );
  if (!data)
    return (
      <div className={cn('grid place-items-center py-14', className)}>
        <Loader2 className="size-6 animate-spin text-[var(--accent)]" />
      </div>
    );

  const memberships: any[] = data.memberships || [];
  const adjustments: any[] = data.adjustments || [];
  const sortedPayments = [...payments].sort((a, b) => b.year - a.year || b.month - a.month || +new Date(b.created_at || 0) - +new Date(a.created_at || 0));
  const shownPayments = allHistory ? sortedPayments : sortedPayments.slice(0, 6);

  /** What a recorded payment is part of: the month's amount due and what other payments already cover. */
  const contextOf = (p: any) => {
    const same = (x: any) => Number(x.group_id) === Number(p.group_id) && x.month === p.month && x.year === p.year;
    const m = [...(data.paid_payments || []), ...(data.debts || [])].find(same);
    const others = payments.filter((x) => x.id !== p.id && same(x) && (x.status === 'paid' || x.status === 'partial')).reduce((t, x) => t + Number(x.amount), 0);
    return { due: m ? Number(m.due_amount ?? m.full_amount ?? m.amount) : undefined, othersPaid: others };
  };
  const settled = (p: any) => (p.status === 'paid' || p.status === 'partial') && Number(p.amount) > 0;

  const openAdjust = (d: any) =>
    setAdjust({
      student: { id: studentId, name },
      group_id: Number(d.group_id),
      group_name: d.group_name,
      month: d.month,
      year: d.year,
      month_name: d.month_name || MONTHS[d.month - 1],
      due: Number(d.due_amount ?? d.full_amount ?? d.amount),
      computed: Number(d.computed_amount ?? d.due_amount ?? d.full_amount ?? d.amount),
      adjusted: !!d.adjusted,
      paid: Number(d.paid_amount ?? 0),
    });

  return (
    <div className={cn('space-y-5', className)}>
      {/* Summary */}
      <div className="grid grid-cols-3 gap-px overflow-hidden rounded-[16px] bg-[var(--border)]">
        <Tile label="Qarzdorlik" value={`${fmt(Number(data.total_debt) || 0)}`} unit="soʻm" tone={Number(data.total_debt) > 0 ? 'bad' : 'ok'} />
        <Tile label="Toʻlangan" value={fmt(Number(data.paid_total) || 0)} unit="soʻm" tone="neutral" />
        <Tile label="Oxirgi toʻlov" value={lastPay ? dateOf(lastPay.paid_at) : '—'} unit={lastPay ? `${fmt(Number(lastPay.amount))}` : ''} tone="neutral" small />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setPay(true)} disabled={!memberships.some((m) => m.active)}>
          <Wallet /> Toʻlov qabul qilish
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            const m = memberships.find((x) => x.active) || memberships[0];
            if (!m) return;
            const now = new Date();
            setAdjust({
              student: { id: studentId, name },
              group_id: m.group_id,
              group_name: m.group_name,
              month: now.getMonth() + 1,
              year: now.getFullYear(),
              month_name: MONTHS[now.getMonth()],
              due: m.monthly_price,
              computed: m.monthly_price,
              adjusted: false,
              paid: 0,
            });
          }}
          disabled={!memberships.length}
        >
          <Sliders /> Qarzni oʻzgartirish
        </Button>
      </div>

      {/* Debts */}
      <section>
        <h3 className="mb-2 flex items-center gap-2 text-[14.5px] font-semibold">
          Qarzlar {debts.length > 0 && <span className="tabular text-[var(--faint)]">{debts.length}</span>}
        </h3>
        {debts.length ? (
          <ul className="divide-y divide-[var(--border)] overflow-hidden rounded-[16px] border border-[color-mix(in_oklab,var(--bad)_25%,var(--border))]">
            {debts.map((d) => (
              <li key={`${d.year}-${d.month}-${d.group_id}`} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3.5 py-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-[color-mix(in_oklab,var(--bad)_12%,transparent)] text-[var(--bad)]">
                  <AlertCircle className="size-4" />
                </span>
                <div className="min-w-0 flex-1 basis-40">
                  <p className="text-[14px] font-semibold">
                    {d.month_name} {d.year}
                    {d.adjusted && (
                      <Chip tone="violet" className="ml-2 align-middle" title={d.adjust_reason || 'Qoʻlda oʻzgartirilgan'}>
                        oʻzgartirilgan
                      </Chip>
                    )}
                  </p>
                  {d.discount_note && <p className="tabular text-[12.5px] font-medium text-[var(--ok)]">{d.discount_note}{d.price_before_discount ? `, ${fmt(Number(d.price_before_discount))} o‘rniga` : ''}</p>}
                  <p className="truncate text-[12.5px] text-[var(--muted-foreground)]">
                    {d.group_name}
                    {d.paid_amount ? ` · ${fmt(Number(d.paid_amount))} / ${fmt(Number(d.due_amount ?? d.full_amount))} toʻlangan` : ''}
                  </p>
                </div>
                <p className="tabular text-right text-[14.5px] font-semibold text-[var(--bad)]">{fmt(Number(d.amount))}</p>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="secondary" onClick={() => setPay(true)}>
                    Toʻlash
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => openAdjust(d)} aria-label="Qarzni oʻzgartirish" title="Qarzni oʻzgartirish">
                    <Pencil />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex items-center gap-2.5 rounded-[16px] bg-[color-mix(in_oklab,var(--ok)_10%,transparent)] px-4 py-3 text-[13.5px] text-[color-mix(in_oklab,var(--ok)_80%,var(--foreground))]">
            <CheckCircle2 className="size-4" /> Qarzdorlik yoʻq
          </div>
        )}
      </section>

      {/* Groups and own price */}
      <section>
        <h3 className="mb-2 text-[14.5px] font-semibold">Guruhlar va narx</h3>
        {memberships.length ? (
          <ul className="divide-y divide-[var(--border)] overflow-hidden rounded-[16px] border border-[var(--border)]">
            {memberships.map((m) => (
              <li key={m.group_id} className={cn('flex flex-wrap items-center gap-x-3 gap-y-2 px-3.5 py-3', !m.active && 'opacity-60')}>
                <div className="min-w-0 flex-1 basis-40">
                  <p className="truncate text-[14px] font-semibold">
                    {m.group_name}
                    {!m.active && <span className="ml-2 text-[12px] font-normal text-[var(--faint)]">chiqqan</span>}
                  </p>
                  <p className="text-[12.5px] text-[var(--muted-foreground)]">Guruh narxi: {fmt(m.group_price)} soʻm</p>
                </div>
                <div className="text-right">
                  <p className="tabular text-[14.5px] font-semibold">{fmt(m.monthly_price)} <span className="text-[12px] font-normal text-[var(--faint)]">soʻm/oy</span></p>
                  {m.custom_price != null && <Chip tone="violet" icon={Tag}>individual</Chip>}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPrice({ student: { id: studentId, name }, group_id: m.group_id, group_name: m.group_name, group_price: m.group_price, custom_price: m.custom_price })}
                >
                  <Tag /> {m.custom_price != null ? 'Narxni oʻzgartirish' : 'Individual narx'}
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-[16px] border border-dashed border-[var(--border-strong)] px-4 py-5 text-center text-[13px] text-[var(--faint)]">Guruhga biriktirilmagan</p>
        )}
      </section>

      {/* History */}
      <section>
        <h3 className="mb-2 flex items-center gap-2 text-[14.5px] font-semibold">
          <History className="size-4 text-[var(--faint)]" /> Toʻlov tarixi <span className="tabular text-[var(--faint)]">{payments.length}</span>
        </h3>
        {sortedPayments.length ? (
          <>
            <div className="overflow-x-auto rounded-[16px] border border-[var(--border)]">
              <table className="kit-table">
                <thead>
                  <tr>
                    <th>Oy</th>
                    <th>Guruh</th>
                    <th className="kit-num">Summa</th>
                    <th>Holat</th>
                    <th>Turi</th>
                    <th>Sana</th>
                    <th>Izoh</th>
                    <th className="w-[84px]" aria-label="Amallar" />
                  </tr>
                </thead>
                <tbody>
                  {shownPayments.map((p: any) => (
                    <tr key={p.id}>
                      <td className="whitespace-nowrap font-medium">
                        {MONTHS[p.month - 1]} {p.year}
                      </td>
                      <td className="max-w-[160px] truncate text-[var(--muted-foreground)]">{p.group?.name || '—'}</td>
                      <td className="kit-num whitespace-nowrap font-semibold">{fmt(Number(p.amount))}</td>
                      <td>
                        <Chip tone={p.status === 'paid' ? 'ok' : p.status === 'partial' ? 'warn' : 'bad'} dot>
                          {p.status === 'paid' ? 'Toʻlangan' : p.status === 'partial' ? 'Qisman' : 'Toʻlanmagan'}
                        </Chip>
                      </td>
                      <td>{p.payment_type ? <Chip tone="neutral">{TYPE_LABEL[p.payment_type] || p.payment_type}</Chip> : <span className="text-[var(--faint)]">—</span>}</td>
                      <td className="whitespace-nowrap text-[var(--muted-foreground)]">{dateOf(p.paid_at)}</td>
                      <td className="max-w-[140px] truncate text-[var(--muted-foreground)]" title={p.note || ''}>
                        {p.note || '—'}
                        {p.edit_count > 0 && (
                          <span className="ml-1.5 align-middle">
                            <Chip tone="violet" title={`${p.edited_by || ''} · ${p.edited_at ? new Date(p.edited_at).toLocaleString('ru-RU') : ''}`}>
                              tuzatilgan
                            </Chip>
                          </span>
                        )}
                      </td>
                      <td>
                        {settled(p) && (
                          <div className="flex justify-end gap-0.5">
                            <button
                              type="button"
                              aria-label="Toʻlovni tuzatish"
                              title="Toʻlovni tuzatish: summa, tur, sana, izoh"
                              onClick={() => {
                                const c = contextOf(p);
                                setEditing({
                                  id: p.id,
                                  amount: Number(p.amount),
                                  payment_type: p.payment_type,
                                  cash_amount: p.cash_amount,
                                  card_amount: p.card_amount,
                                  note: p.note,
                                  paid_at: p.paid_at,
                                  status: p.status,
                                  month: p.month,
                                  year: p.year,
                                  studentName: name,
                                  groupName: p.group?.name,
                                  ...c,
                                });
                              }}
                              className="grid size-8 place-items-center rounded-[9px] text-[var(--muted-foreground)] transition-colors hover:bg-[color-mix(in_oklab,var(--accent)_10%,transparent)] hover:text-[var(--accent)]"
                            >
                              <Pencil className="size-4" />
                            </button>
                            <button
                              type="button"
                              aria-label="Toʻlovni bekor qilish"
                              title="Toʻlovni bekor qilish"
                              onClick={() =>
                                setCancelling({ id: p.id, amount: Number(p.amount), payment_type: p.payment_type, paid_at: p.paid_at, month: p.month, year: p.year, studentName: name, groupName: p.group?.name })
                              }
                              className="grid size-8 place-items-center rounded-[9px] text-[var(--muted-foreground)] transition-colors hover:bg-[color-mix(in_oklab,var(--bad)_10%,transparent)] hover:text-[var(--bad)]"
                            >
                              <ShieldX className="size-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {sortedPayments.length > 6 && (
              <button type="button" onClick={() => setAllHistory((v) => !v)} className="mt-2 flex items-center gap-1 text-[12.5px] font-medium text-[var(--accent-ink)] hover:underline">
                <ChevronDown className={cn('size-3.5 transition-transform', allHistory && 'rotate-180')} /> {allHistory ? 'Kamroq' : `Hammasi (${sortedPayments.length})`}
              </button>
            )}
          </>
        ) : (
          <p className="rounded-[16px] border border-dashed border-[var(--border-strong)] px-4 py-6 text-center text-[13px] text-[var(--faint)]">Toʻlovlar hali yoʻq</p>
        )}
      </section>

      {/* Hand-made changes */}
      {adjustments.length > 0 && (
        <section>
          <h3 className="mb-2 flex items-center gap-2 text-[14.5px] font-semibold">
            <Sliders className="size-4 text-[var(--faint)]" /> Qarzga kiritilgan oʻzgartirishlar
          </h3>
          <ul className="divide-y divide-[var(--border)] overflow-hidden rounded-[16px] border border-[var(--border)]">
            {adjustments.map((a) => {
              const g = memberships.find((m) => m.group_id === a.group_id);
              return (
                <li key={`${a.group_id}-${a.year}-${a.month}`} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-2.5">
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="text-[13.5px] font-medium">
                      {a.month_name} {a.year} <span className="font-normal text-[var(--muted-foreground)]">· {g?.group_name || 'guruh'}</span>
                    </p>
                    <p className="truncate text-[12.5px] text-[var(--muted-foreground)]">
                      {a.reason || 'Sabab yozilmagan'}
                      {a.by ? ` · ${a.by}` : ''}
                    </p>
                  </div>
                  <p className="tabular text-[14px] font-semibold">{fmt(a.due_amount)} soʻm</p>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      try {
                        await api.put('/payments/adjustments', { student_id: studentId, group_id: a.group_id, month: a.month, year: a.year, due_amount: null });
                        await load();
                        changed();
                      } catch {
                        /* the card keeps showing it */
                      }
                    }}
                  >
                    <RotateCcw /> Qaytarish
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <EditPaymentDialog
        payment={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          void load();
          changed();
        }}
      />
      <CancelPaymentDialog
        payment={cancelling}
        onClose={() => setCancelling(null)}
        onDone={() => {
          void load();
          changed();
        }}
      />
      <PayDebtDialog
        student={pay ? { id: studentId, name } : null}
        preferGroupId={preferGroupId}
        onClose={() => setPay(false)}
        onPaid={() => {
          void load();
          changed();
        }}
      />
      <AdjustDebtDialog
        target={adjust}
        onClose={() => setAdjust(null)}
        onSaved={() => {
          void load();
          changed();
        }}
      />
      <CustomPriceDialog
        target={price}
        onClose={() => setPrice(null)}
        onSaved={() => {
          void load();
          changed();
        }}
      />
    </div>
  );
}

function Tile({ label, value, unit, tone, small }: { label: string; value: string; unit?: string; tone: 'bad' | 'ok' | 'neutral'; small?: boolean }) {
  return (
    <div className="min-w-0 bg-[var(--card)] px-3.5 py-3">
      <p className="truncate text-[12px] font-medium text-[var(--muted-foreground)]">{label}</p>
      <p className={cn('tabular mt-1 font-semibold leading-none tracking-[-0.02em]', small ? 'text-[14px] sm:text-[16px]' : 'text-[16px] sm:text-[20px]', tone === 'bad' && 'text-[var(--bad)]', tone === 'ok' && 'text-[var(--ok)]')}>{value}</p>
      {unit && <p className="mt-1 truncate text-[12px] text-[var(--faint)]">{unit}</p>}
    </div>
  );
}

