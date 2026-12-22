'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Coins, ImagePlus, Loader2, MapPin, Package, Pencil, Phone, Plus, Power, Store, Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { educationCentersApi, type CenterBranch, type EducationCenter } from '@/services/educationCentersApi';
import { tariffsApi, type Tariff } from '@/services/tariffsApi';
import { apiError, FEATURE_DEFAULTS, fileUrl, som, superApi, type CenterFeatures, type MarketProduct } from '@/services/superApi';
import { FeatureSwitches, StatusPill, termStatus, CenterLogo } from '@/components/super/kit';
import { cn } from '@/lib/utils';
import { ProductDialog } from '@/components/coins/ProductDialog';
import { AccountsCard } from '@/components/super/AccountsCard';

const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('ru-RU') : '—');

export default function CenterPage() {
  const { id: raw } = useParams<{ id: string }>();
  const id = Number(raw);
  const router = useRouter();
  const [center, setCenter] = useState<EducationCenter | null | undefined>(undefined);
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [tick, setTick] = useState(0);
  const reload = () => setTick((t) => t + 1);

  useEffect(() => {
    let live = true;
    Promise.all([educationCentersApi.getById(id), tariffsApi.getAll().catch(() => [] as Tariff[])])
      .then(([c, t]) => {
        if (!live) return;
        setCenter(c);
        setTariffs(t || []);
      })
      .catch(() => live && setCenter(null));
    return () => {
      live = false;
    };
  }, [id, tick]);

  if (center === undefined) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-3 md:px-2">
        <Skeleton className="h-16 w-full rounded-[22px]" />
        <Skeleton className="h-[420px] w-full rounded-[22px]" />
      </div>
    );
  }
  if (center === null) {
    return (
      <div className="mx-auto max-w-5xl px-3 py-16 text-center">
        <p className="font-semibold">Markaz topilmadi</p>
        <Button asChild variant="outline" className="mt-4"><Link href="/super-admin/centers">Markazlarga qaytish</Link></Button>
      </div>
    );
  }

  const st = termStatus(center);
  const logo = fileUrl(center.logo ? `uploads/centers/${center.logo}` : null);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-3 md:px-2">
      <div className="pt-1">
        <Link href="/super-admin/centers" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
          <ArrowLeft className="size-4" /> Markazlar
        </Link>
      </div>
      <header className="flex flex-wrap items-center gap-4">
        <LogoEdit center={center} logo={logo} onChange={reload} />
        <div className="min-w-0 flex-1 basis-[calc(100%-96px)] sm:basis-0">
          <h1 className="line-clamp-2 text-[22px] font-bold leading-tight tracking-[-0.025em] sm:truncate sm:text-[24px]">{center.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            {center.is_active ? <StatusPill tone="ok">Faol</StatusPill> : <StatusPill tone="bad">Bloklangan</StatusPill>}
            {st && <StatusPill tone={st.tone}>{st.label}</StatusPill>}
            <span className="text-[13px] text-[var(--muted-foreground)]">
              {center.student_count ?? 0} o‘quvchi · {center.teacher_count ?? 0} o‘qituvchi · {center.group_count ?? 0} guruh
            </span>
          </div>
        </div>
        <DangerActions center={center} onChange={reload} onDeleted={() => router.replace('/super-admin/centers')} />
      </header>

      <Tabs defaultValue="general" className="gap-4">
        <TabsList className="lg-chrome h-11 w-full justify-start overflow-x-auto rounded-[14px] p-1 sm:w-auto">
          <TabsTrigger value="general" className="rounded-[10px] px-3.5">Umumiy</TabsTrigger>
          <TabsTrigger value="features" className="rounded-[10px] px-3.5">Funksiyalar</TabsTrigger>
          <TabsTrigger value="market" className="rounded-[10px] px-3.5">Coin market</TabsTrigger>
          <TabsTrigger value="branches" className="rounded-[10px] px-3.5">Filiallar</TabsTrigger>
        </TabsList>
        <TabsContent value="general" className="space-y-4">
          <InfoCard center={center} onSaved={reload} />
          <AccountsCard centerId={center.id} />
          <TariffCard center={center} tariffs={tariffs} onSaved={reload} />
        </TabsContent>
        <TabsContent value="features">
          <FeaturesCard centerId={center.id} />
        </TabsContent>
        <TabsContent value="market">
          <MarketCard centerId={center.id} />
        </TabsContent>
        <TabsContent value="branches">
          <BranchesCard centerId={center.id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ------------------------------------------------------------------ pieces */

function Card({ title, sub, action, children, className }: { title: string; sub?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('lg-surface rounded-[22px] p-5', className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{title}</h2>
          {sub && <p className="mt-0.5 text-[13px] text-[var(--muted-foreground)]">{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Field({ label, id, children, className }: { label: string; id: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0 space-y-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

function LogoEdit({ center, logo, onChange }: { center: EducationCenter; logo: string | null; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <label className="group relative grid size-16 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-[18px] bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[var(--faint)]" title="Logoni almashtirish">
      <CenterLogo src={logo} size="size-6" />
      <span className="absolute inset-0 grid place-items-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
        {busy ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
      </span>
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setBusy(true);
          try {
            await educationCentersApi.uploadLogo(center.id, f);
            toast.success('Logo yangilandi');
            onChange();
          } catch (err) {
            toast.error(apiError(err, 'Logo yuklanmadi'));
          } finally {
            setBusy(false);
          }
        }}
      />
    </label>
  );
}

function DangerActions({ center, onChange, onDeleted }: { center: EducationCenter; onChange: () => void; onDeleted: () => void }) {
  const [confirm, setConfirm] = useState<'block' | 'delete' | null>(null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      if (confirm === 'block') {
        await educationCentersApi.update(center.id, { is_active: !center.is_active });
        toast.success(center.is_active ? 'Markaz bloklandi' : 'Markaz faollashtirildi');
        onChange();
      } else {
        await educationCentersApi.remove(center.id);
        toast.success('Markaz o‘chirildi');
        onDeleted();
      }
      setConfirm(null);
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex gap-2">
      <Button variant="outline" size="sm" onClick={() => setConfirm('block')}>
        <Power /> {center.is_active ? 'Bloklash' : 'Faollashtirish'}
      </Button>
      <Button variant="outline" size="sm" onClick={() => { setTyped(''); setConfirm('delete'); }} className="text-[var(--bad)] hover:text-[var(--bad)]" aria-label="Markazni o‘chirish">
        <Trash2 />
      </Button>
      <Dialog open={!!confirm} onOpenChange={(v) => !v && setConfirm(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{confirm === 'delete' ? 'Markazni butunlay o‘chirish' : center.is_active ? 'Markazni bloklash' : 'Markazni faollashtirish'}</DialogTitle>
            <DialogDescription>
              {confirm === 'delete'
                ? 'Markaz va unga tegishli barcha ma’lumotlar o‘chadi. Buni qaytarib bo‘lmaydi. Tasdiqlash uchun markaz nomini yozing.'
                : center.is_active
                  ? 'Markaz xodimlari, o‘qituvchilar va o‘quvchilar tizimga kira olmaydi. Keyin qayta yoqsa bo‘ladi.'
                  : 'Markaz yana ishlay boshlaydi.'}
            </DialogDescription>
          </DialogHeader>
          {confirm === 'delete' && <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={center.name} aria-label="Markaz nomi" />}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>Bekor qilish</Button>
            <Button
              variant={confirm === 'delete' || center.is_active ? 'destructive' : 'default'}
              disabled={busy || (confirm === 'delete' && typed.trim() !== center.name.trim())}
              onClick={run}
            >
              {busy && <Loader2 className="animate-spin" />}
              {confirm === 'delete' ? 'O‘chirish' : center.is_active ? 'Bloklash' : 'Faollashtirish'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function InfoCard({ center, onSaved }: { center: EducationCenter; onSaved: () => void }) {
  const [f, setF] = useState({ name: center.name, location: center.location || '', phone: center.phone || '' });
  const [call, setCall] = useState(!!center.call_center_enabled);
  const [busy, setBusy] = useState(false);
  const dirty = f.name !== center.name || f.location !== (center.location || '') || f.phone !== (center.phone || '') || call !== !!center.call_center_enabled;
  return (
    <Card
      title="Markaz ma’lumotlari"
      action={
        <Button
          size="sm"
          disabled={!dirty || busy || !f.name.trim()}
          onClick={async () => {
            setBusy(true);
            try {
              await educationCentersApi.update(center.id, { name: f.name.trim(), location: f.location.trim(), phone: f.phone.trim(), call_center_enabled: call });
              toast.success('Saqlandi');
              onSaved();
            } catch (e) {
              toast.error(apiError(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy && <Loader2 className="animate-spin" />} Saqlash
        </Button>
      }
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Nomi" id="i-name"><Input id="i-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Manzil" id="i-loc"><Input id="i-loc" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} /></Field>
        <Field label="Telefon" id="i-ph"><Input id="i-ph" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
      </div>
      <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-[var(--border)] px-4 py-3">
        <span>
          <span className="block text-[14px] font-semibold">Call center</span>
          <span className="block text-[13px] text-[var(--muted-foreground)]">Lidlar bilan qo‘ng‘iroq orqali ishlash bo‘limi</span>
        </span>
        <Switch checked={call} onCheckedChange={setCall} aria-label="Call center" />
      </label>
    </Card>
  );
}

const EXTRA_DAYS = [3, 5, 7, 10, 15, 30];

/** Late payment: give the center some more days without changing its tariff. */
function ExtendDays({ center, onSaved }: { center: EducationCenter; onSaved: () => void }) {
  const [days, setDays] = useState('');
  const [busy, setBusy] = useState(false);
  const end = center.tariff_ends_at || center.trial_ends_at;
  if (!end) return null;

  const n = Number(days);
  const valid = Number.isInteger(n) && n >= 1 && n <= 365;
  // Same rule as the server: an expired term is counted from today.
  const next = new Date(Math.max(new Date(end).getTime(), Date.now()));
  if (valid) next.setDate(next.getDate() + n);
  const expired = new Date(end).getTime() < Date.now();

  const save = async () => {
    setBusy(true);
    try {
      await educationCentersApi.extend(center.id, n);
      toast.success(`${n} kun qo‘shildi`);
      setDays('');
      onSaved();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="my-3 space-y-3 rounded-[14px] border border-[var(--border)] p-3">
      <div>
        <p className="text-[14px] font-semibold">Qo‘shimcha kun berish</p>
        <p className="text-[12.5px] text-[var(--muted-foreground)]">
          To‘lov kechiksa. {expired ? 'Muddat o‘tgan — kunlar bugundan hisoblanadi va markaz ochiladi.' : 'Kunlar muddat oxiriga qo‘shiladi.'}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {EXTRA_DAYS.map((d) => (
          <button key={d} type="button" aria-pressed={n === d} onClick={() => setDays(String(d))}
            className={cn('rounded-full border px-3 py-1.5 text-[12.5px] font-medium tabular-nums', n === d ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]' : 'border-[var(--border)] hover:border-[var(--accent)]')}>
            {d} kun
          </button>
        ))}
        <Input aria-label="Kunlar soni" inputMode="numeric" placeholder="Boshqa son" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, '').slice(0, 3))} className="h-9 w-28" />
        <Button size="sm" className="ml-auto" disabled={!valid || busy} onClick={() => void save()}>
          {busy ? <Loader2 className="animate-spin" /> : <Plus />} Qo‘shish
        </Button>
      </div>
      {days !== '' && (
        <p className="text-[13px]" aria-live="polite">
          {valid ? <>Yangi muddat: <b className="tabular-nums">{next.toLocaleDateString('ru-RU')}</b></> : <span className="text-[var(--bad)]">1 dan 365 gacha son kiriting</span>}
        </p>
      )}
    </div>
  );
}

const DURATIONS = [1, 3, 6, 12];
const priceOf = (t: Tariff | undefined, m: number) =>
  !t ? 0 : m === 1 ? Number(t.price_1month) : m === 3 ? Number(t.price_3months) : m === 6 ? Number(t.price_6months) : m === 12 ? Number(t.price_12months) : 0;

function TariffCard({ center, tariffs, onSaved }: { center: EducationCenter; tariffs: Tariff[]; onSaved: () => void }) {
  const [tid, setTid] = useState(center.tariff_id ? String(center.tariff_id) : '');
  const [months, setMonths] = useState(String(center.tariff_duration || 1));
  const [busy, setBusy] = useState(false);
  const t = tariffs.find((x) => String(x.id) === tid);
  const changed = tid && (tid !== String(center.tariff_id || '') || months !== String(center.tariff_duration || 1));
  const students = center.student_count ?? 0;
  const over = t && students > t.student_max;
  return (
    <Card title="Tarif" sub={center.tariff ? `${center.tariff.name} · ${center.tariff.student_min}–${center.tariff.student_max} o‘quvchi` : 'Sinov davri'}>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Boshlangan', fmtDate(center.tariff_started_at)],
          ['Tugaydi', fmtDate(center.tariff_ends_at || center.trial_ends_at)],
          ['Muddat', center.tariff_duration ? `${center.tariff_duration} oy` : '—'],
          ['To‘lov', center.tariff_price ? som(center.tariff_price) : '—'],
        ].map(([k, v]) => (
          <div key={k} className="min-w-0 rounded-[14px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-3 py-2.5">
            <dt className="text-[12px] text-[var(--muted-foreground)]">{k}</dt>
            <dd className="mt-0.5 truncate text-[14.5px] font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <ExtendDays center={center} onSaved={onSaved} />
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_140px_auto] sm:items-end">
        <Field label="Yangi tarif" id="t-id">
          <Select value={tid} onValueChange={setTid}>
            <SelectTrigger id="t-id"><SelectValue placeholder="Tarifni tanlang" /></SelectTrigger>
            <SelectContent>
              {tariffs.map((x) => <SelectItem key={x.id} value={String(x.id)}>{x.name} · {x.student_min}–{x.student_max}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Muddat" id="t-m">
          <Select value={months} onValueChange={setMonths}>
            <SelectTrigger id="t-m"><SelectValue /></SelectTrigger>
            <SelectContent>{DURATIONS.map((m) => <SelectItem key={m} value={String(m)}>{m} oy</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Button
          disabled={!changed || busy}
          onClick={async () => {
            setBusy(true);
            try {
              await educationCentersApi.update(center.id, { tariff_id: Number(tid), tariff_duration: Number(months) });
              toast.success('Tarif yangilandi, muddat bugundan boshlab hisoblandi');
              onSaved();
            } catch (e) {
              toast.error(apiError(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy && <Loader2 className="animate-spin" />} Tarifni qo‘llash
        </Button>
      </div>
      {t && changed && (
        <p className={cn('mt-2 text-[13px]', over ? 'text-[var(--warn)]' : 'text-[var(--muted-foreground)]')}>
          {som(priceOf(t, Number(months)))} · {months} oy.{over ? ` Diqqat: markazda ${students} o‘quvchi, tarif ${t.student_max} tagacha.` : ''}
        </p>
      )}
    </Card>
  );
}

function FeaturesCard({ centerId }: { centerId: number }) {
  const [saved, setSaved] = useState<CenterFeatures | null>(null);
  const [value, setValue] = useState<CenterFeatures>({ ...FEATURE_DEFAULTS });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    superApi
      .features(centerId)
      .then((f) => {
        if (!live) return;
        setSaved(f);
        setValue(f);
      })
      .catch((e) => live && toast.error(apiError(e)));
    return () => {
      live = false;
    };
  }, [centerId]);
  const patch = useMemo(() => {
    if (!saved) return {};
    return Object.fromEntries(Object.entries(value).filter(([k, v]) => saved[k as keyof CenterFeatures] !== v)) as Partial<CenterFeatures>;
  }, [saved, value]);
  const dirty = Object.keys(patch).length > 0;
  return (
    <Card
      title="Funksiyalar"
      sub="O‘quvchi, ota-ona, o‘qituvchi ilovalari va markaz paneli shu kalitlarga qarab bo‘limlarni ko‘rsatadi."
      action={
        <div className="flex gap-2">
          {dirty && <Button variant="ghost" size="sm" onClick={() => saved && setValue(saved)}>Qaytarish</Button>}
          <Button
            size="sm"
            disabled={!dirty || busy}
            onClick={async () => {
              setBusy(true);
              try {
                const f = await superApi.setFeatures(centerId, patch);
                setSaved(f);
                setValue(f);
                toast.success('Funksiyalar saqlandi');
              } catch (e) {
                toast.error(apiError(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <Loader2 className="animate-spin" />} Saqlash
          </Button>
        </div>
      }
    >
      {saved ? <FeatureSwitches value={value} onChange={(p) => setValue((s) => ({ ...s, ...p }))} /> : <Skeleton className="h-[320px] rounded-[18px]" />}
    </Card>
  );
}

/* -------------------------------------------------------------- market */

const SUGGESTED = ['Apple', 'Samsung', 'Kitoblar', 'Maxsus takliflar', 'Merch'];

function MarketCard({ centerId }: { centerId: number }) {
  const [items, setItems] = useState<MarketProduct[] | null>(null);
  const [coinsOn, setCoinsOn] = useState<boolean | null>(null);
  const [cat, setCat] = useState<string>('all');
  const [editing, setEditing] = useState<MarketProduct | 'new' | null>(null);

  useEffect(() => {
    let live = true;
    Promise.all([superApi.products(centerId), superApi.features(centerId)])
      .then(([p, f]) => {
        if (!live) return;
        setItems(p);
        setCoinsOn(f.coins);
      })
      .catch((e) => {
        if (!live) return;
        toast.error(apiError(e));
        setItems([]);
      });
    return () => {
      live = false;
    };
  }, [centerId]);

  const cats = useMemo(() => [...new Set((items || []).map((p) => p.category).filter(Boolean) as string[])], [items]);
  const shown = (items || []).filter((p) => cat === 'all' || p.category === cat);

  return (
    <Card
      title="Coin market"
      sub="O‘quvchilar coinlariga shu mahsulotlarni oladi. Buyurtmalarni markaz admini topshiradi."
      action={<Button size="sm" onClick={() => setEditing('new')}><Plus /> Mahsulot</Button>}
    >
      {coinsOn === false && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-[14px] bg-[color-mix(in_oklab,var(--warn)_12%,transparent)] px-4 py-3 text-[13.5px]">
          <Coins className="size-4 shrink-0 text-[var(--warn)]" />
          <span className="min-w-0 flex-1">Bu markazda coin tizimi o‘chiq — o‘quvchilar marketni ko‘rmaydi.</span>
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              try {
                await superApi.setFeatures(centerId, { coins: true });
                setCoinsOn(true);
                toast.success('Coin tizimi yoqildi');
              } catch (e) {
                toast.error(apiError(e));
              }
            }}
          >
            Yoqish
          </Button>
        </div>
      )}

      {cats.length > 0 && (
        <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
          {['all', ...cats].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={cn('h-8 shrink-0 rounded-full px-3.5 text-[13px] font-medium transition-colors', cat === c ? 'bg-[var(--foreground)] text-[var(--background)]' : 'bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]')}
            >
              {c === 'all' ? 'Hammasi' : c}
            </button>
          ))}
        </div>
      )}

      {items === null ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="aspect-[4/5] rounded-[18px]" />)}</div>
      ) : items.length === 0 ? (
        <div className="grid place-items-center rounded-[18px] border border-dashed border-[var(--border-strong)] px-6 py-12 text-center">
          <Store className="size-7 text-[var(--faint)]" strokeWidth={1.6} />
          <p className="mt-3 font-semibold">Market bo‘sh</p>
          <p className="mt-1 max-w-sm text-sm text-[var(--muted-foreground)]">Birinchi mahsulotni qo‘shing: masalan, daftar, futbolka yoki kitob.</p>
          <Button size="sm" className="mt-4" onClick={() => setEditing('new')}><Plus /> Mahsulot qo‘shish</Button>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {shown.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => setEditing(p)} className={cn('group block w-full overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--card)] text-left transition-[transform,box-shadow] duration-200 hover:-translate-y-px hover:shadow-[0_10px_24px_-14px_rgb(15_23_42/0.3)]', !p.active && 'opacity-60')}>
                <div className="relative aspect-square bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.image ? <img src={fileUrl(p.image)!} alt="" className="size-full object-cover" /> : <Package className="absolute inset-0 m-auto size-8 text-[var(--faint)]" strokeWidth={1.5} />}
                  {!p.active && <StatusPill tone="mute" className="absolute left-2 top-2">Yashirin</StatusPill>}
                  {p.active && p.stock === 0 && <StatusPill tone="bad" className="absolute left-2 top-2">Tugagan</StatusPill>}
                  <span className="lg-control absolute right-2 top-2 grid size-7 place-items-center rounded-full opacity-0 transition-opacity group-hover:opacity-100"><Pencil className="size-3.5" /></span>
                </div>
                <div className="p-3">
                  <p className="truncate text-[14px] font-semibold">{p.name}</p>
                  <p className="mt-0.5 truncate text-[12px] text-[var(--muted-foreground)]">{p.category || 'Kategoriyasiz'} · {p.stock} dona</p>
                  <p className="mt-1.5 inline-flex items-center gap-1 text-[14px] font-semibold tabular-nums text-[color-mix(in_oklab,var(--warn)_85%,var(--foreground))]">
                    <Coins className="size-3.5" /> {p.price.toLocaleString('ru-RU')}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      <ProductDialog
        ops={{
          create: (p) => superApi.createProduct(centerId, p),
          update: (id, p) => superApi.updateProduct(centerId, id, p),
          remove: (id) => superApi.deleteProduct(centerId, id),
        }}
        product={editing}
        categories={[...new Set([...cats, ...SUGGESTED])]}
        onClose={() => setEditing(null)}
        onSaved={(p) => setItems((list) => [...(list || []).filter((x) => x.id !== p.id), p].sort((a, b) => a.sort - b.sort || a.id - b.id))}
        onDeleted={(pid, hidden) => setItems((list) => (hidden ? (list || []).map((x) => (x.id === pid ? { ...x, active: false } : x)) : (list || []).filter((x) => x.id !== pid)))}
      />
    </Card>
  );
}

/* ------------------------------------------------------------ branches */

function BranchesCard({ centerId }: { centerId: number }) {
  const [list, setList] = useState<CenterBranch[] | null>(null);
  const [f, setF] = useState({ name: '', location: '', phone: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    educationCentersApi.getBranches(centerId).then((b) => live && setList(b)).catch(() => live && setList([]));
    return () => {
      live = false;
    };
  }, [centerId]);
  return (
    <Card title="Filiallar" sub="Markazning boshqa manzillari">
      <form
        className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!f.name.trim()) return;
          setBusy(true);
          try {
            const b = await educationCentersApi.addBranch(centerId, { name: f.name.trim(), location: f.location.trim() || undefined, phone: f.phone.trim() || undefined });
            setList((l) => [...(l || []), b]);
            setF({ name: '', location: '', phone: '' });
          } catch (err) {
            toast.error(apiError(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Filial nomi" aria-label="Filial nomi" />
        <Input value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} placeholder="Manzil" aria-label="Manzil" />
        <Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="Telefon" aria-label="Telefon" />
        <Button type="submit" disabled={busy || !f.name.trim()}>{busy ? <Loader2 className="animate-spin" /> : <Plus />} Qo‘shish</Button>
      </form>
      <ul className="mt-4 divide-y divide-[var(--border)]">
        {list === null && <li className="py-3"><Skeleton className="h-5 w-1/2" /></li>}
        {list?.length === 0 && <li className="py-6 text-center text-sm text-[var(--muted-foreground)]">Filial yo‘q</li>}
        {list?.map((b) => (
          <li key={b.id} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-medium">{b.name}</p>
              <p className="flex flex-wrap gap-x-3 text-[12.5px] text-[var(--muted-foreground)]">
                {b.location && <span className="inline-flex items-center gap-1"><MapPin className="size-3" />{b.location}</span>}
                {b.phone && <span className="inline-flex items-center gap-1"><Phone className="size-3" />{b.phone}</span>}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`${b.name} filialini o‘chirish`}
              className="text-[var(--faint)] hover:text-[var(--bad)]"
              onClick={async () => {
                try {
                  await educationCentersApi.removeBranch(b.id);
                  setList((l) => (l || []).filter((x) => x.id !== b.id));
                  toast.success('Filial o‘chirildi');
                } catch (e) {
                  toast.error(apiError(e));
                }
              }}
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
