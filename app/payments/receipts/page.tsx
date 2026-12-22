'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Eye, Loader2, Printer, ReceiptText, RefreshCw, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PageHeader, PageShell } from '@/components/kit';
import { ReceiptPaper } from '@/components/payments/ReceiptPaper';
import { printReceipt } from '@/lib/printReceipt';
import { receiptApi, type ReceiptHistoryRow, type ReceiptView } from '@/services/receiptApi';
import { apiError } from '@/services/superApi';
import { cn } from '@/lib/utils';

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const TYPES: Record<string, string> = { naqt: 'Naqd', karta: 'Karta', click: 'Click', payme: 'Payme', uzum: 'Uzum', paynet: 'Paynet', yarim_naqt_yarim_karta: 'Naqd + karta' };
const STATES = [['', 'Hammasi'], ['active', 'To‘langan'], ['cancelled', 'Bekor qilingan']] as const;
const when = (d: string) => new Date(d).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', '');
const som = (n: number) => `${Math.round(n).toLocaleString('ru-RU')} so‘m`;

export default function ReceiptHistoryPage() {
  const [data, setData] = useState<{ rows: ReceiptHistoryRow[]; count: number; totalPages: number } | null>(null);
  const [failed, setFailed] = useState('');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [state, setState] = useState('');
  const [open, setOpen] = useState<ReceiptHistoryRow | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await receiptApi.history({ page, limit: 20, q: search.trim() || undefined, state: state || undefined }));
      setFailed('');
    } catch (e) {
      setFailed(apiError(e, 'Cheklarni yuklab bo‘lmadi'));
    }
  }, [page, search, state]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 250);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <Layout>
      <PageShell className="space-y-4">
        <PageHeader title="Cheklar tarixi" subtitle={data ? `Jami ${data.count} ta chek` : 'Har bir to‘lovning cheki'} />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-52 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--faint)]" />
            <Input className="h-10 pl-9" placeholder="Ism, telefon yoki chek raqami" aria-label="Chek qidirish" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <div className="flex gap-1">
            {STATES.map(([value, label]) => (
              <button key={value} type="button" aria-pressed={state === value} onClick={() => { setState(value); setPage(1); }}
                className={cn('h-10 rounded-[12px] border px-3 text-[13px] font-semibold', state === value ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]' : 'border-[var(--border)]')}>
                {label}
              </button>
            ))}
          </div>
          <Button variant="outline" className="h-10" onClick={() => void load()} aria-label="Yangilash"><RefreshCw /></Button>
        </div>

        {failed ? (
          <div className="lg-surface flex flex-wrap items-center justify-between gap-3 rounded-[18px] p-4 text-[14px] text-[var(--bad)]">
            {failed}
            <Button variant="outline" onClick={() => void load()}><RefreshCw /> Qayta urinish</Button>
          </div>
        ) : !data ? (
          <div className="space-y-2">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16 rounded-[16px]" />)}</div>
        ) : !data.rows.length ? (
          <div className="lg-surface rounded-[22px] py-14 text-center text-[var(--muted-foreground)]">
            <ReceiptText className="mx-auto mb-2 size-9 opacity-40" />
            {search || state ? 'Bunday chek topilmadi' : 'Hali to‘lov qabul qilinmagan'}
          </div>
        ) : (
          <ul className="lg-surface divide-y divide-[var(--border)] overflow-hidden rounded-[20px]">
            {data.rows.map((r) => (
              <li key={r.payment_id}>
                <button type="button" onClick={() => setOpen(r)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[var(--accent-soft)]">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold">{r.student}</p>
                    <p className="truncate text-[12px] text-[var(--faint)]">
                      {r.number} · {r.group_name || 'Guruhsiz'} · {MONTHS[r.month - 1]} {r.year}
                    </p>
                  </div>
                  <div className="hidden text-right text-[12px] text-[var(--faint)] sm:block">
                    <p>{when(r.paid_at)}</p>
                    <p>{TYPES[r.payment_type || ''] || r.payment_type || 'Naqd'}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={cn('text-[14px] font-bold tabular-nums', r.cancelled_at && 'text-[var(--faint)] line-through')}>{som(r.amount)}</p>
                    {r.cancelled_at && <p className="text-[11px] font-semibold text-[var(--bad)]">Bekor qilingan</p>}
                  </div>
                  <Eye className="size-4 shrink-0 text-[var(--faint)]" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12.5px] text-[var(--faint)]">Sahifa {page} / {data.totalPages}</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft /> Oldingi</Button>
              <Button variant="outline" size="sm" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Keyingi <ChevronRight /></Button>
            </div>
          </div>
        )}
      </PageShell>

      {open && <ReceiptDialog row={open} onClose={() => setOpen(null)} />}
    </Layout>
  );
}

function ReceiptDialog({ row, onClose }: { row: ReceiptHistoryRow; onClose: () => void }) {
  const [view, setView] = useState<ReceiptView | null>(null);
  const [failed, setFailed] = useState('');

  useEffect(() => {
    receiptApi.view([row.payment_id]).then(setView).catch((e) => setFailed(apiError(e, 'Chekni ochib bo‘lmadi')));
  }, [row.payment_id]);

  const download = async () => {
    try {
      const url = URL.createObjectURL(await receiptApi.pdf([row.payment_id]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `chek_${row.number}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error('PDF yuklab bo‘lmadi');
    }
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Chek {row.number}</DialogTitle>
          <DialogDescription>{row.student}</DialogDescription>
        </DialogHeader>
        <div className="overflow-x-auto">
          {view ? <ReceiptPaper view={view} /> : failed ? <p className="py-8 text-center text-[13px] text-[var(--bad)]">{failed}</p> : <Loader2 className="mx-auto my-10 size-6 animate-spin text-[var(--faint)]" />}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" disabled={!view} onClick={() => void download()}><Download /> PDF</Button>
          <Button disabled={!view} onClick={() => view && printReceipt(view)}><Printer /> Chop etish</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
