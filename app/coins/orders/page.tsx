'use client';

import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Check, Coins, Gift, Loader2, Package, Phone, Undo2 } from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { coinsApi, type CoinOrder } from '@/services/lmsApi';
import { apiError, fileUrl, type MarketProduct } from '@/services/superApi';
import { PageHead, StatusPill } from '@/components/super/kit';
import { cn } from '@/lib/utils';

type St = CoinOrder['status'];
const ST: Record<St, { label: string; tone: 'warn' | 'ok' | 'mute' }> = {
  pending: { label: 'Kutilmoqda', tone: 'warn' },
  delivered: { label: 'Berildi', tone: 'ok' },
  cancelled: { label: 'Bekor qilindi', tone: 'mute' },
};

const when = (d: string) => new Date(d).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export default function CoinOrdersPage() {
  const [orders, setOrders] = useState<CoinOrder[] | null>(null);
  const [products, setProducts] = useState<MarketProduct[] | null>(null);
  const [tab, setTab] = useState<St | 'products'>('pending');
  const [cancel, setCancel] = useState<CoinOrder | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    Promise.all([coinsApi.orders(), coinsApi.products()])
      .then(([o, p]) => {
        if (!live) return;
        setOrders(o);
        setProducts(p);
      })
      .catch((e) => {
        if (!live) return;
        toast.error(apiError(e, 'Buyurtmalarni yuklab bo‘lmadi'));
        setOrders([]);
        setProducts([]);
      });
    return () => {
      live = false;
    };
  }, []);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const o of orders || []) c[o.status] = (c[o.status] || 0) + 1;
    return c;
  }, [orders]);
  const shown = (orders || []).filter((o) => o.status === tab);
  const put = (o: CoinOrder) => setOrders((l) => (l || []).map((x) => (x.id === o.id ? { ...x, ...o } : x)));

  return (
    <Layout>
      <div className="mx-auto w-full max-w-4xl space-y-5 p-4 md:p-6">
        <PageHead title="Coin market" sub="O‘quvchilar coinga mahsulot buyurtma qiladi. Sovg‘ani bergach «Berildi»ni bosing. Bekor qilsangiz coin o‘quvchiga qaytadi." />

        <div role="tablist" aria-label="Buyurtmalar" className="lg-chrome flex gap-0.5 overflow-x-auto rounded-[14px] p-1">
          {([...(Object.keys(ST) as St[]), 'products'] as const).map((k) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={cn('flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] px-3 text-[13.5px] font-medium', tab === k ? 'lg-lens text-[var(--foreground)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]')}
            >
              {k === 'products' ? 'Mahsulotlar' : ST[k].label}
              <span className="tabular-nums text-[var(--faint)]">{k === 'products' ? products?.length ?? '' : counts[k] || 0}</span>
            </button>
          ))}
        </div>

        {tab === 'products' ? (
          <section className="space-y-3">
            <p className="text-[13px] text-[var(--muted-foreground)]">Mahsulot, narx va qoldiqni platforma administratori boshqaradi. O‘zgartirish kerak bo‘lsa, unga yozing.</p>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {products === null && [0, 1, 2].map((i) => <Skeleton key={i} className="h-56 rounded-[20px]" />)}
              {products?.length === 0 && <li className="lg-surface col-span-full rounded-[20px] px-6 py-12 text-center text-sm text-[var(--muted-foreground)]">Hali mahsulot yo‘q</li>}
              {products?.map((p) => (
                <li key={p.id} className={cn('lg-surface overflow-hidden rounded-[20px]', !p.active && 'opacity-60')}>
                  <div className="grid aspect-[4/3] place-items-center bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]">
                    {p.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={fileUrl(p.image) || ''} alt="" className="size-full object-contain p-3" />
                    ) : (
                      <Package className="size-10 text-[var(--faint)]" />
                    )}
                  </div>
                  <div className="p-3.5">
                    <p className="text-[12px] text-[var(--faint)]">{p.category || 'Boshqa'}</p>
                    <p className="truncate font-semibold">{p.name}</p>
                    <div className="mt-1.5 flex items-center justify-between text-[13px]">
                      <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-[color-mix(in_oklab,var(--warn)_85%,var(--foreground))]"><Coins className="size-4" /> {p.price.toLocaleString('ru-RU')}</span>
                      <span className="tabular-nums text-[var(--muted-foreground)]">{p.stock == null ? 'cheksiz' : `${p.stock} dona`}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <ul className="lg-surface divide-y divide-[var(--border)] overflow-hidden rounded-[22px]">
            {orders === null && [0, 1, 2].map((i) => <li key={i} className="p-4"><Skeleton className="h-12 w-full" /></li>)}
            {orders && shown.length === 0 && (
              <li className="px-6 py-14 text-center">
                <Gift className="mx-auto size-8 text-[var(--faint)]" />
                <p className="mt-2 text-sm text-[var(--muted-foreground)]">{tab === 'pending' ? 'Kutilayotgan buyurtma yo‘q' : 'Bu yerda hali hech narsa yo‘q'}</p>
              </li>
            )}
            {shown.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap sm:px-5">
                <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[12px] bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)]">
                  {o.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={fileUrl(o.image) || ''} alt="" className="size-full object-contain p-1" />
                  ) : (
                    <Package className="size-5 text-[var(--faint)]" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{o.product_name}</p>
                  <p className="truncate text-[13px] text-[var(--muted-foreground)]">
                    {o.student ? `${o.student.first_name} ${o.student.last_name}` : `O‘quvchi #${o.student_id}`} · {when(o.created_at)}
                  </p>
                  {o.note && <p className="mt-0.5 truncate text-[12.5px] text-[var(--faint)]">Sabab: {o.note}</p>}
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold tabular-nums text-[color-mix(in_oklab,var(--warn)_85%,var(--foreground))]"><Coins className="size-4" /> {o.price.toLocaleString('ru-RU')}</span>
                {o.status === 'pending' ? (
                  <div className="flex w-full shrink-0 gap-2 sm:w-auto">
                    {o.student?.phone_number && (
                      <Button asChild variant="ghost" size="icon" aria-label="Qo‘ng‘iroq qilish"><a href={`tel:${o.student.phone_number}`}><Phone /></a></Button>
                    )}
                    <Button variant="outline" size="sm" className="flex-1 sm:flex-none" onClick={() => setCancel(o)}><Undo2 /> Bekor</Button>
                    <Button
                      size="sm"
                      className="flex-1 sm:flex-none"
                      disabled={busy === o.id}
                      onClick={async () => {
                        setBusy(o.id);
                        try {
                          put(await coinsApi.deliver(o.id));
                          toast.success('Berildi deb belgilandi');
                        } catch (e) {
                          toast.error(apiError(e));
                        } finally {
                          setBusy(null);
                        }
                      }}
                    >
                      {busy === o.id ? <Loader2 className="animate-spin" /> : <Check />} Berildi
                    </Button>
                  </div>
                ) : (
                  <StatusPill tone={ST[o.status].tone}>{ST[o.status].label}</StatusPill>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <CancelDialog order={cancel} onClose={() => setCancel(null)} onDone={put} />
    </Layout>
  );
}

function CancelDialog({ order, onClose, onDone }: { order: CoinOrder | null; onClose: () => void; onDone: (o: CoinOrder) => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={!!order} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Buyurtmani bekor qilish</DialogTitle>
          <DialogDescription>{order?.price.toLocaleString('ru-RU')} coin o‘quvchiga qaytadi, mahsulot omborga qaytariladi. Sababni o‘quvchi ko‘radi.</DialogDescription>
        </DialogHeader>
        <Input autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Masalan, mahsulot tugadi" aria-label="Sabab" />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Yopish</Button>
          <Button
            variant="destructive"
            disabled={busy}
            onClick={async () => {
              if (!order) return;
              setBusy(true);
              try {
                onDone(await coinsApi.cancel(order.id, reason.trim()));
                toast.success('Bekor qilindi, coin qaytdi');
                setReason('');
                onClose();
              } catch (e) {
                toast.error(apiError(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <Loader2 className="animate-spin" />} Bekor qilish
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
