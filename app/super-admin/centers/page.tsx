'use client';

import { useEffect, useMemo, useState } from 'react';
import { useObjectUrl } from '@/components/super/useObjectUrl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ChevronRight, ImagePlus, Loader2, MapPin, Phone, Plus, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { educationCentersApi, type EducationCenter } from '@/services/educationCentersApi';
import { tariffsApi, type Tariff } from '@/services/tariffsApi';
import { apiError, FEATURE_DEFAULTS, fileUrl, som, type CenterFeatures } from '@/services/superApi';
import { CenterLogo, FeatureSwitches, PageHead, StatusPill, termStatus } from '@/components/super/kit';
import { cn } from '@/lib/utils';

type Filter = 'all' | 'active' | 'blocked' | 'ending';

export default function CentersPage() {
  const [centers, setCenters] = useState<EducationCenter[] | null>(null);
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [creating, setCreating] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    Promise.all([educationCentersApi.getAll(), tariffsApi.getAll().catch(() => [] as Tariff[])])
      .then(([c, t]) => {
        if (!live) return;
        setCenters(c || []);
        setTariffs(t || []);
      })
      .catch((e) => {
        if (!live) return;
        toast.error(apiError(e, 'Markazlarni yuklab bo‘lmadi'));
        setCenters([]);
      });
    return () => {
      live = false;
    };
  }, [tick]);

  const counts = useMemo(() => {
    const list = centers || [];
    return {
      all: list.length,
      active: list.filter((c) => c.is_active).length,
      blocked: list.filter((c) => !c.is_active).length,
      ending: list.filter((c) => (termStatus(c)?.days ?? 99) <= 7).length,
    };
  }, [centers]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (centers || [])
      .filter((c) => (filter === 'active' ? c.is_active : filter === 'blocked' ? !c.is_active : filter === 'ending' ? (termStatus(c)?.days ?? 99) <= 7 : true))
      .filter((c) => !needle || [c.name, c.location, c.phone].some((v) => (v || '').toLowerCase().includes(needle)))
      .sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.name.localeCompare(b.name));
  }, [centers, q, filter]);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-3 md:px-2">
      <PageHead
        title="O‘quv markazlari"
        sub="Markaz oching, tarifini va funksiyalarini (coin, onlayn to‘lov, CD mock, uy vazifasi) boshqaring."
        action={
          <Button onClick={() => setCreating(true)}>
            <Plus /> Yangi markaz
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--faint)]" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nomi, manzili yoki telefoni" className="h-10 pl-9" aria-label="Markazni qidirish" />
        </div>
        <div role="tablist" aria-label="Holat" className="lg-chrome flex h-10 shrink-0 items-center gap-0.5 overflow-x-auto rounded-[13px] p-1">
          {(
            [
              ['all', 'Hammasi'],
              ['active', 'Faol'],
              ['ending', 'Tugayapti'],
              ['blocked', 'Bloklangan'],
            ] as [Filter, string][]
          ).map(([k, label]) => (
            <button
              key={k}
              role="tab"
              aria-selected={filter === k}
              onClick={() => setFilter(k)}
              className={cn('flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-3 text-[13px] font-medium transition-colors', filter === k ? 'lg-lens text-[var(--foreground)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]')}
            >
              {label}
              <span className="tabular-nums text-[var(--faint)]">{counts[k]}</span>
            </button>
          ))}
        </div>
      </div>

      <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
        {centers === null && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[124px] rounded-[20px]" />)}
        {centers && shown.length === 0 && (
          <li className="lg-surface col-span-full rounded-[20px] px-6 py-12 text-center">
            <p className="font-semibold">{centers.length ? 'Hech narsa topilmadi' : 'Hali markaz yo‘q'}</p>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">{centers.length ? 'Qidiruv yoki filtrni o‘zgartiring.' : 'Birinchi o‘quv markazini oching.'}</p>
          </li>
        )}
        {shown.map((c) => (
          <li key={c.id}>
            <CenterRow c={c} />
          </li>
        ))}
      </ul>

      <CreateCenterDialog
        open={creating}
        onOpenChange={setCreating}
        tariffs={tariffs.filter((t) => t.is_active !== false)}
        onCreated={() => setTick((t) => t + 1)}
      />
    </div>
  );
}

function CenterRow({ c }: { c: EducationCenter }) {
  const st = termStatus(c);
  const logo = fileUrl(c.logo ? `uploads/centers/${c.logo}` : null);
  const f = { ...FEATURE_DEFAULTS, ...(c.features || {}) } as CenterFeatures;
  const on = [f.coins && 'Coin', f.online_payments && 'Onlayn to‘lov', f.cd_mock && 'CD mock', f.english_ui && 'English', f.speaking && 'Speaking', f.homework_mode !== 'off' && `Uy vazifasi: ${f.homework_mode === 'units' ? 'unitlar' : 'oddiy'}`].filter(Boolean) as string[];
  return (
    <Link
      href={`/super-admin/centers/${c.id}`}
      className="lg-surface group flex h-full gap-4 rounded-[20px] p-4 transition-[transform,box-shadow] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:-translate-y-px hover:shadow-[0_10px_30px_-14px_rgb(15_23_42/0.25)] active:translate-y-0"
    >
      <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[14px] bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[var(--faint)]">
        <CenterLogo src={logo} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <p className="min-w-0 flex-1 truncate text-[15.5px] font-semibold tracking-[-0.01em]">{c.name}</p>
          {!c.is_active ? <StatusPill tone="bad">Bloklangan</StatusPill> : st ? <StatusPill tone={st.tone}>{st.label}</StatusPill> : null}
        </div>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-[var(--muted-foreground)]">
          <span>{c.tariff?.name || 'Sinov davri'}</span>
          {c.location && (
            <span className="inline-flex min-w-0 max-w-full items-center gap-1"><MapPin className="size-3.5 shrink-0" /><span className="truncate">{c.location}</span></span>
          )}
          {c.phone && <span className="inline-flex items-center gap-1"><Phone className="size-3.5" />{c.phone}</span>}
        </p>
        <p className="mt-2 flex flex-wrap gap-1.5">
          {on.length ? on.map((x) => <StatusPill key={x} tone="info">{x}</StatusPill>) : <StatusPill tone="mute">Qo‘shimcha funksiya yo‘q</StatusPill>}
        </p>
      </div>
      <ChevronRight className="mt-1 size-4 shrink-0 text-[var(--faint)] transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

const DURATIONS = [1, 3, 6, 12];
const priceOf = (t: Tariff | undefined, m: number) =>
  !t ? 0 : m === 1 ? Number(t.price_1month) : m === 3 ? Number(t.price_3months) : m === 6 ? Number(t.price_6months) : m === 12 ? Number(t.price_12months) : 0;

function CreateCenterDialog({ open, onOpenChange, tariffs, onCreated }: { open: boolean; onOpenChange: (v: boolean) => void; tariffs: Tariff[]; onCreated: () => void }) {
  const router = useRouter();
  const empty = { name: '', location: '', phone: '', tariff: 'trial', months: '1', first: '', last: '', email: '', dphone: '', password: '' };
  const [f, setF] = useState(empty);
  const [features, setFeatures] = useState<CenterFeatures>({ ...FEATURE_DEFAULTS });
  const [logo, setLogo] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const tariff = tariffs.find((t) => String(t.id) === f.tariff);
  const price = priceOf(tariff, Number(f.months));

  const reset = () => {
    setF(empty);
    setFeatures({ ...FEATURE_DEFAULTS });
    setLogo(null);
    setErr('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const missing = [!f.name.trim() && 'markaz nomi', !f.first.trim() && 'direktor ismi', !f.dphone.trim() && 'direktor telefoni', f.password.length < 6 && 'parol (kamida 6 belgi)'].filter(Boolean);
    if (missing.length) {
      setErr(`To‘ldiring: ${missing.join(', ')}`);
      return;
    }
    setSaving(true);
    setErr('');
    try {
      const created = await educationCentersApi.create({
        name: f.name.trim(),
        location: f.location.trim() || undefined,
        phone: f.phone.trim() || undefined,
        tariff_id: tariff ? tariff.id : undefined,
        tariff_duration: tariff ? Number(f.months) : undefined,
        features,
        admin: { first_name: f.first.trim(), last_name: f.last.trim(), email: f.email.trim(), phone_number: f.dphone.trim(), password: f.password },
      });
      if (logo && created?.id) await educationCentersApi.uploadLogo(created.id, logo).catch(() => toast.error('Markaz ochildi, lekin logo yuklanmadi'));
      toast.success('Markaz ochildi');
      onOpenChange(false);
      reset();
      onCreated();
      if (created?.id) router.push(`/super-admin/centers/${created.id}`);
    } catch (e2) {
      setErr(apiError(e2, 'Markazni ochib bo‘lmadi'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setErr(''); }}>
      <DialogContent className="flex max-h-[92dvh] max-w-2xl flex-col gap-0 p-0 outline-none">
        <DialogHeader className="px-6 pb-3 pt-6">
          <DialogTitle>Yangi o‘quv markazi</DialogTitle>
          <DialogDescription>Markaz, tarif, funksiyalar va direktor hisobi. Hammasini keyin ham o‘zgartirsa bo‘ladi.</DialogDescription>
        </DialogHeader>
        <form id="new-center" onSubmit={submit} className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 pb-4 [&>*]:min-w-0" noValidate>
          <Section title="Markaz">
            <div className="flex items-start gap-4">
              <LogoPick file={logo} onFile={setLogo} />
              <div className="grid min-w-0 flex-1 gap-3">
                <Field label="Nomi" id="c-name"><Input id="c-name" value={f.name} onChange={set('name')} placeholder="Masalan, Cambridge Academy" /></Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Manzil" id="c-loc"><Input id="c-loc" value={f.location} onChange={set('location')} placeholder="Toshkent, Chilonzor" /></Field>
                  <Field label="Telefon" id="c-ph"><Input id="c-ph" type="tel" value={f.phone} onChange={set('phone')} placeholder="+998 90 123 45 67" /></Field>
                </div>
              </div>
            </div>
          </Section>

          <Section title="Tarif">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Tarif" id="c-tariff">
                <Select value={f.tariff} onValueChange={(v) => setF((s) => ({ ...s, tariff: v }))}>
                  <SelectTrigger id="c-tariff"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="trial">Sinov davri — 7 kun bepul</SelectItem>
                    {tariffs.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>{t.name} · {t.student_min}–{t.student_max} o‘quvchi</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Muddat" id="c-months">
                <Select value={f.months} onValueChange={(v) => setF((s) => ({ ...s, months: v }))} disabled={!tariff}>
                  <SelectTrigger id="c-months"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DURATIONS.map((m) => <SelectItem key={m} value={String(m)}>{m} oy</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            {tariff && (
              <p className="mt-2 text-sm text-[var(--muted-foreground)]">
                To‘lov: <span className="font-semibold tabular-nums text-[var(--foreground)]">{som(price)}</span> · {f.months} oy
              </p>
            )}
          </Section>

          <Section title="Funksiyalar">
            <FeatureSwitches value={features} onChange={(p) => setFeatures((s) => ({ ...s, ...p }))} />
          </Section>

          <Section title="Direktor hisobi">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Ism" id="d-first"><Input id="d-first" value={f.first} onChange={set('first')} autoComplete="off" /></Field>
              <Field label="Familiya" id="d-last"><Input id="d-last" value={f.last} onChange={set('last')} autoComplete="off" /></Field>
              <Field label="Telefon (login)" id="d-phone"><Input id="d-phone" type="tel" value={f.dphone} onChange={set('dphone')} placeholder="+998 90 123 45 67" autoComplete="off" /></Field>
              <Field label="Email" id="d-email"><Input id="d-email" type="email" value={f.email} onChange={set('email')} autoComplete="off" /></Field>
              <Field label="Parol" id="d-pass" className="sm:col-span-2"><Input id="d-pass" type="text" value={f.password} onChange={set('password')} autoComplete="new-password" placeholder="Kamida 6 belgi" /></Field>
            </div>
          </Section>
        </form>
        <DialogFooter className="flex-row items-center gap-2 border-t border-[var(--border)] px-6 py-4 sm:justify-between">
          <p role="alert" className="min-w-0 flex-1 text-[13px] text-[var(--bad)]">{err}</p>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Bekor qilish</Button>
          <Button type="submit" form="new-center" disabled={saving}>
            {saving && <Loader2 className="animate-spin" />} Markazni ochish
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2.5 text-[15px] font-semibold tracking-[-0.01em]">{title}</h3>
      {children}
    </section>
  );
}

function Field({ label, id, className, children }: { label: string; id: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn('min-w-0 space-y-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

function LogoPick({ file, onFile }: { file: File | null; onFile: (f: File | null) => void }) {
  const shown = useObjectUrl(file);
  return (
    <div className="relative shrink-0">
      <label className="grid size-[84px] cursor-pointer place-items-center overflow-hidden rounded-[18px] border border-dashed border-[var(--border-strong)] text-[var(--faint)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-ink)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {shown ? <img src={shown} alt="Logo" className="size-full object-cover" /> : <span className="flex flex-col items-center gap-1 text-[11px]"><ImagePlus className="size-5" /> Logo</span>}
        <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => onFile(e.target.files?.[0] || null)} />
      </label>
      {file && (
        <button type="button" onClick={() => onFile(null)} aria-label="Logoni olib tashlash" className="lg-control absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full">
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

