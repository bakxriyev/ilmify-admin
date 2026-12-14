'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Loader2, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { tariffsApi, type CreateTariffRequest, type Tariff } from '@/services/tariffsApi';
import { apiError, som } from '@/services/superApi';
import { PageHead, StatusPill } from '@/components/super/kit';
import { cn } from '@/lib/utils';

const TERMS = [
  { key: 'price_1month', label: '1 oy', months: 1 },
  { key: 'price_3months', label: '3 oy', months: 3 },
  { key: 'price_6months', label: '6 oy', months: 6 },
  { key: 'price_12months', label: '12 oy', months: 12 },
] as const;

const EMPTY: CreateTariffRequest = { name: '', student_min: 0, student_max: 100, price_1month: 0, price_3months: 0, price_6months: 0, price_12months: 0, description: '', is_active: true };

export default function TariffsPage() {
  const [list, setList] = useState<Tariff[] | null>(null);
  const [editing, setEditing] = useState<Tariff | 'new' | null>(null);
  const [removing, setRemoving] = useState<Tariff | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    tariffsApi
      .getAll()
      .then((t) => live && setList([...t].sort((a, b) => a.student_min - b.student_min)))
      .catch((e) => {
        if (!live) return;
        toast.error(apiError(e, 'Tariflarni yuklab bo‘lmadi'));
        setList([]);
      });
    return () => {
      live = false;
    };
  }, [tick]);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-3 md:px-2">
      <PageHead
        title="Tariflar"
        sub="Markazlar o‘quvchi soniga qarab tarif oladi. Uzoq muddatga chegirmali narx qo‘ying."
        action={<Button onClick={() => setEditing('new')}><Plus /> Yangi tarif</Button>}
      />

      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {list === null && [0, 1, 2].map((i) => <Skeleton key={i} className="h-[248px] rounded-[22px]" />)}
        {list?.length === 0 && (
          <li className="lg-surface col-span-full rounded-[22px] px-6 py-12 text-center">
            <p className="font-semibold">Tarif yo‘q</p>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">Markazlar hozir faqat sinov davrida ochiladi.</p>
          </li>
        )}
        {list?.map((t) => {
          const monthly = Number(t.price_1month) || 0;
          return (
            <li key={t.id} className={cn('lg-surface flex flex-col rounded-[22px] p-5', t.is_active === false && 'opacity-70')}>
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[18px] font-semibold tracking-[-0.015em]">{t.name}</p>
                  <p className="mt-0.5 inline-flex items-center gap-1.5 text-[13px] text-[var(--muted-foreground)]">
                    <Users className="size-3.5" /> {t.student_min}–{t.student_max} o‘quvchi
                  </p>
                </div>
                {t.is_active === false && <StatusPill tone="mute">Yopiq</StatusPill>}
              </div>
              {monthly ? (
                <p className="mt-4 text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums">
                  {som(monthly).replace(' so‘m', '')}
                  <span className="ml-1 text-sm font-normal text-[var(--muted-foreground)]">so‘m / oy</span>
                </p>
              ) : (
                <p className="mt-4 text-[22px] font-semibold leading-[28px] tracking-[-0.015em]">Kelishilgan narx</p>
              )}
              <dl className="mt-4 grid grid-cols-3 gap-2">
                {TERMS.slice(1).map((term) => {
                  const price = Number(t[term.key]) || 0;
                  const save = monthly && price ? Math.round((1 - price / (monthly * term.months)) * 100) : 0;
                  return (
                    <div key={term.key} className="min-w-0 rounded-[12px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-2.5 py-2">
                      <dt className="flex items-center justify-between text-[12px] text-[var(--muted-foreground)]">
                        {term.label}
                        {save > 0 && <span className="font-medium text-[var(--ok)]">−{save}%</span>}
                      </dt>
                      <dd className="mt-0.5 truncate text-[13px] font-semibold tabular-nums">{price ? price.toLocaleString('ru-RU') : '—'}</dd>
                    </div>
                  );
                })}
              </dl>
              {t.description && <p className="mt-3 line-clamp-2 text-[13px] text-[var(--muted-foreground)]">{t.description}</p>}
              <div className="mt-auto flex gap-2 pt-4">
                <Button variant="outline" size="sm" className="flex-1" onClick={() => setEditing(t)}><Pencil /> Tahrirlash</Button>
                <Button variant="outline" size="sm" aria-label={`${t.name} tarifini o‘chirish`} className="text-[var(--bad)] hover:text-[var(--bad)]" onClick={() => setRemoving(t)}><Trash2 /></Button>
              </div>
            </li>
          );
        })}
      </ul>

      <TariffDialog tariff={editing} onClose={() => setEditing(null)} onSaved={() => setTick((x) => x + 1)} />

      <Dialog open={!!removing} onOpenChange={(v) => !v && setRemoving(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>«{removing?.name}» tarifini o‘chirish</DialogTitle>
            <DialogDescription>Bu tarifdagi markazlar tarifsiz qoladi. Yangi markazlarga bermaslik uchun o‘chirish o‘rniga «Yopiq» qilsangiz ham bo‘ladi.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoving(null)}>Bekor qilish</Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (!removing) return;
                try {
                  await tariffsApi.remove(removing.id);
                  toast.success('Tarif o‘chirildi');
                  setRemoving(null);
                  setTick((x) => x + 1);
                } catch (e) {
                  toast.error(apiError(e));
                }
              }}
            >
              O‘chirish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TariffDialog({ tariff, onClose, onSaved }: { tariff: Tariff | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const t = tariff && tariff !== 'new' ? tariff : null;
  const [f, setF] = useState<CreateTariffRequest>(EMPTY);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const openKey = tariff === 'new' ? 'new' : t ? `t${t.id}` : '';
  if (openKey !== key) {
    setKey(openKey);
    setF(
      t
        ? { name: t.name, student_min: t.student_min, student_max: t.student_max, price_1month: Number(t.price_1month), price_3months: Number(t.price_3months), price_6months: Number(t.price_6months), price_12months: Number(t.price_12months), description: t.description || '', is_active: t.is_active !== false }
        : EMPTY,
    );
  }
  const num = (k: keyof CreateTariffRequest) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: Number(e.target.value.replace(/\D/g, '')) || 0 });
  const err = !f.name.trim() ? 'Nomini yozing' : f.student_max < f.student_min ? 'Maksimum minimumdan kichik' : !f.price_1month ? '1 oylik narxni yozing' : '';

  return (
    <Dialog open={!!tariff} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto outline-none [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>{t ? 'Tarifni tahrirlash' : 'Yangi tarif'}</DialogTitle>
          <DialogDescription>Narxlar so‘mda, butun muddat uchun.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="space-y-1.5"><Label htmlFor="t-name">Nomi</Label><Input id="t-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Masalan, Standart" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label htmlFor="t-min">O‘quvchi, kamida</Label><Input id="t-min" inputMode="numeric" value={f.student_min} onChange={num('student_min')} /></div>
            <div className="space-y-1.5"><Label htmlFor="t-max">O‘quvchi, ko‘pi bilan</Label><Input id="t-max" inputMode="numeric" value={f.student_max} onChange={num('student_max')} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {TERMS.map((term) => (
              <div key={term.key} className="space-y-1.5">
                <Label htmlFor={`t-${term.key}`}>{term.label}, so‘m</Label>
                <Input id={`t-${term.key}`} inputMode="numeric" value={f[term.key] || ''} onChange={num(term.key)} className="tabular-nums" />
              </div>
            ))}
          </div>
          <div className="space-y-1.5"><Label htmlFor="t-desc">Tavsif</Label><Textarea id="t-desc" rows={2} value={f.description || ''} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Ixtiyoriy" /></div>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-[var(--border)] px-4 py-3">
            <span className="text-[14px] font-medium">Yangi markazlarga taklif qilinsin</span>
            <Switch checked={f.is_active !== false} onCheckedChange={(v) => setF({ ...f, is_active: v })} aria-label="Faol" />
          </label>
        </div>
        <DialogFooter className="flex-row items-center gap-2">
          <p className="min-w-0 flex-1 text-[13px] text-[var(--muted-foreground)]">{err}</p>
          <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button
            disabled={!!err || busy}
            onClick={async () => {
              setBusy(true);
              try {
                if (t) await tariffsApi.update(t.id, f);
                else await tariffsApi.create(f);
                toast.success(t ? 'Tarif yangilandi' : 'Tarif yaratildi');
                onSaved();
                onClose();
              } catch (e) {
                toast.error(apiError(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <Loader2 className="animate-spin" />} Saqlash
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
