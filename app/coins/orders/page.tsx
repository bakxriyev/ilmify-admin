'use client';

import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Check, Coins, Gift, Loader2, Package, Pencil, Phone, Plus, Undo2 } from 'lucide-react';
import { ProductDialog, SUGGESTED_CATEGORIES } from '@/components/coins/ProductDialog';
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
  const [editing, setEditing] = useState<MarketProduct | 'new' | null>(null);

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
        <PageHead title="Coin market" sub="Mahsulotlarni shu yerda qo‘shasiz. O‘quvchi coinga buyurtma beradi; sovg‘ani bergach «Berildi»ni bosing, bekor qilsangiz coin qaytadi." />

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
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="min-w-0 flex-1 text-[13px] text-[var(--muted-foreground)]">Mahsulot qo‘shing, narx va sonini belgilang. Kartani bosib tahrirlaysiz.</p>
              <Button size="sm" onClick={() => setEditing('new')}><Plus /> Mahsulot qo‘shish</Button>
            </div>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {products === null && [0, 1, 2].map((i) => <Skeleton key={i} className="aspect-[4/5] rounded-[20px]" />)}
              {products?.length === 0 && (
                <li className="lg-surface col-span-full grid place-items-center rounded-[20px] px-6 py-12 text-center">
                  <Package className="size-8 text-[var(--faint)]" strokeWidth={1.5} />
                  <p className="mt-3 font-semibold">Market boʻsh</p>
                  <p className="mt-1 max-w-sm text-sm text-[var(--muted-foreground)]">Birinchi mahsulotni qoʻshing: masalan, daftar, futbolka yoki kitob.</p>
                  <Button size="sm" className="mt-4" onClick={() => setEditing('new')}><Plus /> Mahsulot qo‘shish</Button>
                </li>
              )}
              {products?.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setEditing(p)}
                    className={cn('lg-surface group block w-full overflow-hidden rounded-[20px] text-left transition-[transform,box-shadow] duration-200 hover:-translate-y-px hover:shadow-[0_10px_24px_-14px_rgb(15_23_42/0.3)] active:scale-[0.99]', !p.active && 'opacity-60')}
                  >
                    <div className="relative grid aspect-[4/3] place-items-center bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]">
                      {p.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={fileUrl(p.image) || ''} alt="" className="size-full object-contain p-3" />
                      ) : (
                        <Package className="size-10 text-[var(--faint)]" />
                      )}
                      {!p.active && <StatusPill tone="mute" className="absolute left-2 top-2">Yashirin</StatusPill>}
                      {p.active && p.stock === 0 && <StatusPill tone="bad" className="absolute left-2 top-2">Tugagan</StatusPill>}
                      <span className="lg-control absolute right-2 top-2 grid size-7 place-items-center rounded-full opacity-0 transition-opacity group-hover:opacity-100 max-md:opacity-100"><Pencil className="size-3.5" /></span>
                    </div>
                    <div className="p-3.5">
                      <p className="truncate text-[12px] text-[var(--faint)]">{p.category || 'Boshqa'}</p>
                      <p className="truncate font-semibold">{p.name}</p>
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-[13px]">
                        <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-[color-mix(in_oklab,var(--warn)_85%,var(--foreground))]"><Coins className="size-4" /> {p.price.toLocaleString('ru-RU')}</span>
                        <span className="tabular-nums text-[var(--muted-foreground)]">{p.stock} dona</span>
                      </div>
                    </div>
                  </button>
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
      <ProductDialog
        ops={{ create: coinsApi.createProduct, update: coinsApi.updateProduct, remove: coinsApi.deleteProduct }}
        product={editing}
        categories={[...new Set([...((products || []).map((p) => p.category).filter(Boolean) as string[]), ...SUGGESTED_CATEGORIES])]}
        onClose={() => setEditing(null)}
        onSaved={(p) => setProducts((list) => [...(list || []).filter((x) => x.id !== p.id), p].sort((a, b) => a.sort - b.sort || a.id - b.id))}
        onDeleted={(pid, hidden) => setProducts((list) => (hidden ? (list || []).map((x) => (x.id === pid ? { ...x, active: false } : x)) : (list || []).filter((x) => x.id !== pid)))}
      />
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
