'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Check, ImageOff, Loader2, Settings2, X } from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  apiError,
  onlinePaymentsApi,
  type OnlineTransaction,
  type PaymentProof,
  type ProofStatus,
  type Provider,
} from '@/services/onlinePaymentsApi';
import { PROVIDERS, ProviderMark, som } from '@/components/payments/providers';
import { cn } from '@/lib/utils';

type Tab = 'proofs' | 'transactions';

const when = (iso?: string | null) =>
  iso
    ? new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
    : '';

const fullName = (s?: { first_name: string | null; last_name: string | null } | null) =>
  [s?.first_name, s?.last_name].filter(Boolean).join(' ') || 'Noma’lum o‘quvchi';

export default function OnlinePaymentsPage() {
  const [tab, setTab] = useState<Tab>('proofs');
  const [pending, setPending] = useState<number | null>(null);

  return (
    <Layout>
      <div className="mx-auto w-full max-w-5xl space-y-5 p-4 md:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[26px] font-bold tracking-tight text-[var(--foreground)]">Onlayn to‘lovlar</h1>
            <p className="mt-1 max-w-xl text-sm text-[var(--muted-foreground)]">
              Karta skrinshotlarini tasdiqlang. Payme, Click, Uzum va Paynet to‘lovlari o‘zi tushadi va bu yerda ko‘rinadi.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/payments/methods">
              <Settings2 /> To‘lov turlari
            </Link>
          </Button>
        </header>

        <div role="tablist" className="lg-surface inline-flex rounded-[14px] p-1">
          {(
            [
              ['proofs', 'Skrinshotlar'],
              ['transactions', 'Tranzaksiyalar'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn(
                'flex h-9 items-center gap-2 rounded-[11px] px-4 text-sm font-medium transition-colors',
                tab === id ? 'lg-lens text-[var(--foreground)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]',
              )}
            >
              {label}
              {id === 'proofs' && !!pending && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[var(--bad)] px-1.5 text-[11px] font-semibold text-white tabular">{pending}</span>
              )}
            </button>
          ))}
        </div>

        {tab === 'proofs' ? <Proofs onPending={setPending} /> : <Transactions />}
      </div>
    </Layout>
  );
}

/* --------------------------------------------------------------- proofs */

const PROOF_FILTERS: [ProofStatus | 'all', string][] = [
  ['pending', 'Kutilmoqda'],
  ['approved', 'Tasdiqlangan'],
  ['rejected', 'Rad etilgan'],
  ['all', 'Hammasi'],
];

function Proofs({ onPending }: { onPending: (n: number) => void }) {
  const [filter, setFilter] = useState<ProofStatus | 'all'>('pending');
  // Rows remember which filter they belong to: a new filter shows the skeleton, a reload keeps the list.
  const [data, setData] = useState<{ filter: ProofStatus | 'all'; rows: PaymentProof[] } | null>(null);
  const [reload, setReload] = useState(0);
  const rows = data?.filter === filter ? data.rows : null;
  const [approving, setApproving] = useState<PaymentProof | null>(null);
  const [rejecting, setRejecting] = useState<PaymentProof | null>(null);
  const [viewing, setViewing] = useState<PaymentProof | null>(null);

  useEffect(() => {
    let live = true;
    Promise.all([
      onlinePaymentsApi.proofs(filter === 'all' ? undefined : filter),
      filter === 'pending' ? null : onlinePaymentsApi.proofs('pending'),
    ])
      .then(([list, waiting]) => {
        if (!live) return;
        setData({ filter, rows: list });
        onPending((waiting ?? list).length);
      })
      .catch((e) => {
        if (!live) return;
        toast.error(apiError(e, 'Skrinshotlarni yuklab bo‘lmadi'));
        setData({ filter, rows: [] });
      });
    return () => {
      live = false;
    };
  }, [filter, reload, onPending]);

  const reviewed = (p: PaymentProof) => {
    setApproving(null);
    setRejecting(null);
    setReload((n) => n + 1);
    toast.success(p.status === 'approved' ? `${som(p.amount)} hisobga tushdi` : 'Rad etildi, o‘quvchi ilovada sababini ko‘radi');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {PROOF_FILTERS.map(([id, label]) => (
          <button
            key={id}
            onClick={() => setFilter(id)}
            className={cn(
              'h-8 rounded-full px-3 text-[13px] font-medium transition-colors',
              filter === id
                ? 'bg-[var(--foreground)] text-[var(--background)]'
                : 'bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {rows === null ? (
        <div className="space-y-2.5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[112px] rounded-[18px]" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Empty
          title={filter === 'pending' ? 'Tekshiriladigan skrinshot yo‘q' : 'Hech narsa topilmadi'}
          text={filter === 'pending' ? 'O‘quvchi kartaga o‘tkazib, chekini yuborganda shu yerda paydo bo‘ladi.' : 'Boshqa filtrni tanlab ko‘ring.'}
        />
      ) : (
        <ul className="space-y-2.5">
          {rows.map((p) => (
            <ProofRow key={p.id} p={p} onView={() => setViewing(p)} onApprove={() => setApproving(p)} onReject={() => setRejecting(p)} />
          ))}
        </ul>
      )}

      <ApproveDialog proof={approving} onClose={() => setApproving(null)} onDone={reviewed} />
      <RejectDialog proof={rejecting} onClose={() => setRejecting(null)} onDone={reviewed} />
      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-md p-3">
          <DialogTitle className="sr-only">Skrinshot</DialogTitle>
          {viewing && <Shot proof={viewing} className="max-h-[80dvh] w-full rounded-[16px]" fit="contain" />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Shot({ proof, className, fit = 'cover' }: { proof: PaymentProof; className?: string; fit?: 'cover' | 'contain' }) {
  const [broken, setBroken] = useState(false);
  if (broken)
    return (
      <span className={cn('grid place-items-center bg-[var(--muted)] text-[var(--faint)]', className)}>
        <ImageOff className="size-5" />
      </span>
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={onlinePaymentsApi.imageUrl(proof.image)}
      alt={`To‘lov cheki, ${fullName(proof.student)}`}
      onError={() => setBroken(true)}
      className={cn('bg-[var(--muted)]', fit === 'cover' ? 'object-cover object-top' : 'object-contain', className)}
    />
  );
}

function ProofStatusPill({ status }: { status: ProofStatus }) {
  const map: Record<ProofStatus, [string, string]> = {
    pending: ['Kutilmoqda', 'bg-[rgb(194_124_14/0.12)] text-[var(--warn)]'],
    approved: ['Tasdiqlangan', 'bg-[rgb(18_161_80/0.12)] text-[var(--ok)]'],
    rejected: ['Rad etilgan', 'bg-[rgb(229_72_77/0.12)] text-[var(--bad)]'],
  };
  const [label, cls] = map[status];
  return <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', cls)}>{label}</span>;
}

function ProofRow({ p, onView, onApprove, onReject }: { p: PaymentProof; onView: () => void; onApprove: () => void; onReject: () => void }) {
  const last4 = (p.method?.card_number || '').slice(-4);
  return (
    <li className="lg-surface flex flex-col gap-3 rounded-[18px] p-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 gap-3">
        <button type="button" onClick={onView} className="shrink-0 overflow-hidden rounded-[12px] ring-1 ring-[var(--border)] transition-transform active:scale-[0.97]" aria-label="Skrinshotni kattalashtirish">
          <Shot proof={p} className="block h-[88px] w-[66px]" />
        </button>
        <div className="min-w-0 flex-1 py-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link href={`/students/${p.student_id}`} className="truncate font-semibold text-[var(--foreground)] hover:underline">
              {fullName(p.student)}
            </Link>
            <ProofStatusPill status={p.status} />
          </div>
          <p className="mt-0.5 text-[13px] text-[var(--muted-foreground)]">
            {[p.student?.phone_number, p.method?.title && `${p.method.title}${last4 ? ` ·· ${last4}` : ''}`, when(p.created_at)].filter(Boolean).join(' · ')}
          </p>
          {p.note && <p className="mt-1 line-clamp-2 text-[13px] text-[var(--foreground)]">«{p.note}»</p>}
          {p.status === 'rejected' && p.reject_reason && <p className="mt-1 text-[13px] text-[var(--bad)]">Sabab: {p.reject_reason}</p>}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] pt-3 sm:flex-col sm:items-end sm:border-0 sm:pt-0">
        <span className="text-[18px] font-bold tracking-tight text-[var(--foreground)] tabular">{som(p.amount)}</span>
        {p.status === 'pending' && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={onReject}>
              <X /> Rad etish
            </Button>
            <Button size="sm" onClick={onApprove}>
              <Check /> Tasdiqlash
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}

function ApproveDialog({ proof, onClose, onDone }: { proof: PaymentProof | null; onClose: () => void; onDone: (p: PaymentProof) => void }) {
  return (
    <Dialog open={!!proof} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md [&>*]:min-w-0">{proof && <ApproveForm key={proof.id} proof={proof} onDone={onDone} />}</DialogContent>
    </Dialog>
  );
}

function ApproveForm({ proof, onDone }: { proof: PaymentProof; onDone: (p: PaymentProof) => void }) {
  const [amount, setAmount] = useState(String(proof.amount));
  const [busy, setBusy] = useState(false);
  const value = Number(amount.replace(/\D/g, ''));
  const submit = async () => {
    setBusy(true);
    try {
      onDone(await onlinePaymentsApi.approveProof(proof.id, value));
    } catch (e) {
      toast.error(apiError(e, 'Tasdiqlab bo‘lmadi'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <DialogHeader>
        <DialogTitle>To‘lovni tasdiqlash</DialogTitle>
        <DialogDescription>
          Pul kartaga tushganini bank ilovasida tekshiring. Tasdiqlansa summa {fullName(proof.student)} hisobiga yoziladi, avval eski qarzlar yopiladi.
        </DialogDescription>
      </DialogHeader>
      <div className="flex gap-3">
        <Shot proof={proof} className="h-[150px] w-[112px] shrink-0 rounded-[12px] ring-1 ring-[var(--border)]" />
        <div className="grid flex-1 content-start gap-1.5">
          <Label htmlFor="approve-amount">Tushgan summa, so‘m</Label>
          <Input
            id="approve-amount"
            inputMode="numeric"
            className="h-11 text-[17px] font-semibold tabular"
            value={value ? value.toLocaleString('ru-RU').replace(/,/g, ' ') : ''}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
          />
          {value !== proof.amount && <p className="text-[12px] text-[var(--warn)]">O‘quvchi {som(proof.amount)} deb yozgan</p>}
        </div>
      </div>
      <DialogFooter>
        <Button onClick={submit} disabled={busy || value < 1000}>
          {busy ? <Loader2 className="animate-spin" /> : <Check />} {value >= 1000 ? `${som(value)} tasdiqlash` : 'Tasdiqlash'}
        </Button>
      </DialogFooter>
    </>
  );
}

const REASONS = ['Pul kartaga tushmagan', 'Skrinshotda summa ko‘rinmayapti', 'Rasm aniq emas', 'Boshqa to‘lovning cheki'];

function RejectDialog({ proof, onClose, onDone }: { proof: PaymentProof | null; onClose: () => void; onDone: (p: PaymentProof) => void }) {
  return (
    <Dialog open={!!proof} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md [&>*]:min-w-0">{proof && <RejectForm key={proof.id} proof={proof} onDone={onDone} />}</DialogContent>
    </Dialog>
  );
}

function RejectForm({ proof, onDone }: { proof: PaymentProof; onDone: (p: PaymentProof) => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      onDone(await onlinePaymentsApi.rejectProof(proof.id, reason.trim()));
    } catch (e) {
      toast.error(apiError(e, 'Rad etib bo‘lmadi'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <DialogHeader>
        <DialogTitle>Rad etish</DialogTitle>
        <DialogDescription>{fullName(proof.student)} ilovada shu sababni ko‘radi va qayta yuborishi mumkin.</DialogDescription>
      </DialogHeader>
      <div className="flex flex-wrap gap-1.5">
        {REASONS.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setReason(r)}
            className={cn(
              'rounded-full px-3 py-1.5 text-[13px] transition-colors',
              reason === r ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]' : 'bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]',
            )}
          >
            {r}
          </button>
        ))}
      </div>
      <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Sababni yozing" maxLength={300} aria-label="Rad etish sababi" />
      <DialogFooter>
        <Button variant="destructive" onClick={submit} disabled={busy || !reason.trim()}>
          {busy ? <Loader2 className="animate-spin" /> : <X />} Rad etish
        </Button>
      </DialogFooter>
    </>
  );
}

/* --------------------------------------------------------- transactions */

const TX_STATUS: Record<OnlineTransaction['status'], [string, string]> = {
  paid: ['To‘langan', 'bg-[rgb(18_161_80/0.12)] text-[var(--ok)]'],
  pending: ['Jarayonda', 'bg-[rgb(194_124_14/0.12)] text-[var(--warn)]'],
  cancelled: ['Bekor qilingan', 'bg-[color-mix(in_oklab,var(--foreground)_7%,transparent)] text-[var(--muted-foreground)]'],
  reversed: ['Qaytarilgan', 'bg-[rgb(229_72_77/0.12)] text-[var(--bad)]'],
};

const TX_FILTERS: (Provider | 'all')[] = ['all', 'payme', 'click', 'uzum', 'paynet'];

function Transactions() {
  const [provider, setProvider] = useState<Provider | 'all'>('all');
  const [data, setData] = useState<{ provider: Provider | 'all'; rows: OnlineTransaction[] } | null>(null);
  const rows = data?.provider === provider ? data.rows : null;

  useEffect(() => {
    let live = true;
    onlinePaymentsApi
      .transactions(provider === 'all' ? undefined : provider)
      .then((r) => live && setData({ provider, rows: r }))
      .catch((e) => {
        if (!live) return;
        toast.error(apiError(e, 'Tranzaksiyalarni yuklab bo‘lmadi'));
        setData({ provider, rows: [] });
      });
    return () => {
      live = false;
    };
  }, [provider]);

  const paid = (rows || []).filter((r) => r.status === 'paid').reduce((s, r) => s + r.amount, 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {TX_FILTERS.map((id) => (
            <button
              key={id}
              onClick={() => setProvider(id)}
              className={cn(
                'h-8 rounded-full px-3 text-[13px] font-medium transition-colors',
                provider === id
                  ? 'bg-[var(--foreground)] text-[var(--background)]'
                  : 'bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]',
              )}
            >
              {id === 'all' ? 'Hammasi' : PROVIDERS[id].name}
            </button>
          ))}
        </div>
        {rows && rows.length > 0 && (
          <span className="text-[13px] text-[var(--muted-foreground)]">
            Tushgan: <b className="font-semibold text-[var(--foreground)] tabular">{som(paid)}</b>
          </span>
        )}
      </div>

      {rows === null ? (
        <Skeleton className="h-[260px] rounded-[18px]" />
      ) : rows.length === 0 ? (
        <Empty title="Hali onlayn to‘lov bo‘lmagan" text="O‘quvchilar Payme, Click, Uzum yoki Paynet orqali to‘laganda shu yerda ko‘rinadi." />
      ) : (
        <ul className="lg-surface divide-y divide-[var(--border)] overflow-hidden rounded-[18px]">
          {rows.map((t) => {
            const [label, cls] = TX_STATUS[t.status];
            return (
              <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                <ProviderMark provider={t.provider} size={34} />
                <div className="min-w-0 flex-1">
                  <Link href={`/students/${t.student.id}`} className="block truncate text-sm font-medium text-[var(--foreground)] hover:underline">
                    {fullName(t.student)}
                  </Link>
                  <span className="block truncate text-[12px] text-[var(--muted-foreground)]">
                    {when(t.performed_at || t.cancelled_at || t.created_at)} · <span className="font-mono" title={t.ext_id}>{t.ext_id}</span>
                  </span>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className={cn('text-sm font-semibold tabular', t.status === 'paid' ? 'text-[var(--foreground)]' : t.status === 'pending' ? 'text-[var(--muted-foreground)]' : 'text-[var(--muted-foreground)] line-through decoration-1')}>
                    {som(t.amount)}
                  </span>
                  <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', cls)}>{label}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="lg-surface rounded-[18px] px-6 py-12 text-center">
      <p className="font-semibold text-[var(--foreground)]">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-[var(--muted-foreground)]">{text}</p>
    </div>
  );
}
