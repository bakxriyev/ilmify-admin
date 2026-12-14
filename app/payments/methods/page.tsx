'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Check, Copy, KeyRound, Loader2, Plus, ReceiptText, ShieldCheck, Trash2 } from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { apiError, onlinePaymentsApi, type PaymentMethod, type Provider } from '@/services/onlinePaymentsApi';
import { HOOK_LABEL, PROVIDERS, ProviderMark, cardGroups } from '@/components/payments/providers';
import { cn } from '@/lib/utils';

const GATEWAYS: Provider[] = ['payme', 'click', 'uzum', 'paynet'];

type Editing = { provider: Provider; method: PaymentMethod | null };

export default function PaymentMethodsPage() {
  const [methods, setMethods] = useState<PaymentMethod[] | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);

  useEffect(() => {
    let live = true;
    onlinePaymentsApi
      .methods()
      .then((m) => live && setMethods(m))
      .catch((e) => {
        if (!live) return;
        toast.error(apiError(e, 'To‘lov turlarini yuklab bo‘lmadi'));
        setMethods([]);
      });
    return () => {
      live = false;
    };
  }, []);

  const byProvider = (p: Provider) => methods?.find((m) => m.provider === p) || null;
  const cards = methods?.filter((m) => m.provider === 'card') || [];

  const onSaved = (m: PaymentMethod) => {
    setMethods((list) => {
      const rest = (list || []).filter((x) => x.id !== m.id);
      return [...rest, m].sort((a, b) => a.sort - b.sort || a.id - b.id);
    });
    setEditing({ provider: m.provider, method: m });
  };
  const onDeleted = (id: number) => {
    setMethods((list) => (list || []).filter((x) => x.id !== id));
    setEditing(null);
  };

  return (
    <Layout>
      <div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[26px] font-bold tracking-tight text-[var(--foreground)]">To‘lov turlari</h1>
            <p className="mt-1 max-w-xl text-sm text-[var(--muted-foreground)]">
              O‘quvchi va ota-onalar ilovadagi «To‘lash» tugmasida shu usullarni ko‘radi. Har bir tizim markazingizning o‘z hisobiga ulanadi.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/payments/online">
              <ReceiptText /> Onlayn to‘lovlar
            </Link>
          </Button>
        </header>

        <section className="space-y-3">
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[var(--muted-foreground)]">To‘lov tizimlari</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {GATEWAYS.map((p) =>
              methods === null ? (
                <Skeleton key={p} className="h-[148px] rounded-[18px]" />
              ) : (
                <GatewayTile key={p} provider={p} method={byProvider(p)} onOpen={() => setEditing({ provider: p, method: byProvider(p) })} />
              ),
            )}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[var(--muted-foreground)]">Karta orqali, skrinshot bilan</h2>
            {cards.length > 0 && (
              <Button size="sm" variant="outline" onClick={() => setEditing({ provider: 'card', method: null })}>
                <Plus /> Karta qo‘shish
              </Button>
            )}
          </div>
          {methods === null ? (
            <Skeleton className="h-[92px] rounded-[18px]" />
          ) : cards.length === 0 ? (
            <button
              type="button"
              onClick={() => setEditing({ provider: 'card', method: null })}
              className="lg-surface group flex w-full items-center gap-4 rounded-[18px] border-dashed p-5 text-left transition-transform duration-150 active:scale-[0.99]"
            >
              <ProviderMark provider="card" size={44} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-[var(--foreground)]">Karta raqamini qo‘shing</span>
                <span className="mt-0.5 block text-sm text-[var(--muted-foreground)]">{PROVIDERS.card.blurb}</span>
              </span>
              <Plus className="size-5 text-[var(--accent)]" />
            </button>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {cards.map((m) => (
                <CardTile key={m.id} method={m} onOpen={() => setEditing({ provider: 'card', method: m })} />
              ))}
            </div>
          )}
        </section>

        <p className="flex items-start gap-2 text-[13px] leading-relaxed text-[var(--muted-foreground)]">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[var(--ok)]" />
          Kalit va parollar shifrlangan holda saqlanadi va sahifada qayta ko‘rsatilmaydi. Har bir so‘rov shu kalitlar bilan tekshiriladi.
        </p>
      </div>

      <MethodDialog editing={editing} onClose={() => setEditing(null)} onSaved={onSaved} onDeleted={onDeleted} />
    </Layout>
  );
}

function StatusPill({ method }: { method: PaymentMethod | null }) {
  const [label, cls] = !method
    ? ['Ulanmagan', 'bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[var(--muted-foreground)]']
    : method.enabled
      ? ['Yoqilgan', 'bg-[rgb(18_161_80/0.12)] text-[var(--ok)]']
      : ['O‘chirilgan', 'bg-[rgb(194_124_14/0.12)] text-[var(--warn)]'];
  return <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', cls)}>{label}</span>;
}

function GatewayTile({ provider, method, onOpen }: { provider: Provider; method: PaymentMethod | null; onOpen: () => void }) {
  const p = PROVIDERS[provider];
  return (
    <div className="lg-surface flex flex-col gap-4 rounded-[18px] p-4">
      <div className="flex items-start gap-3">
        <ProviderMark provider={provider} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-[var(--foreground)]">{p.name}</span>
            <StatusPill method={method} />
            {method?.test_mode && (
              <span className="rounded-full bg-[rgb(194_124_14/0.12)] px-2 py-0.5 text-[11px] font-semibold text-[var(--warn)]">Sinov</span>
            )}
          </div>
          <p className="mt-1 text-[13px] leading-snug text-[var(--muted-foreground)]">{p.blurb}</p>
        </div>
      </div>
      <div className="mt-auto flex items-center justify-between gap-2">
        <span className="truncate font-mono text-[12px] text-[var(--faint)]">
          {method ? (method.config.merchant_id || method.config.service_id ? `ID ${method.config.merchant_id || method.config.service_id}` : '') : ''}
        </span>
        <Button size="sm" variant={method ? 'outline' : 'default'} onClick={onOpen}>
          {method ? 'Sozlash' : <><Plus /> Ulash</>}
        </Button>
      </div>
    </div>
  );
}

function CardTile({ method, onOpen }: { method: PaymentMethod; onOpen: () => void }) {
  const digits = (method.config.card_number || '').replace(/\D/g, '');
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative flex min-h-[132px] flex-col justify-between overflow-hidden rounded-[18px] bg-[#0f172a] p-4 text-left text-white shadow-[0_12px_32px_-14px_rgb(15_23_42/0.6)] transition-transform duration-150 active:scale-[0.99]"
    >
      <span aria-hidden className="absolute -right-10 -top-16 size-44 rounded-full bg-white/[0.06]" />
      <span className="relative flex items-center justify-between gap-2">
        <span className="truncate text-[13px] font-semibold text-white/70">{method.config.bank || method.title}</span>
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-[11px] font-semibold',
            method.enabled ? 'bg-emerald-400/15 text-emerald-300' : 'bg-amber-400/15 text-amber-300',
          )}
        >
          {method.enabled ? 'Yoqilgan' : 'O‘chirilgan'}
        </span>
      </span>
      <span className="relative font-mono text-[18px] font-semibold tracking-[0.08em] tabular">
        {digits ? `${digits.slice(0, 4)} •••• •••• ${digits.slice(-4)}` : '—'}
      </span>
      <span className="relative flex items-center justify-between gap-2 text-[12px] uppercase tracking-[0.08em] text-white/70">
        <span className="truncate">{method.config.card_holder}</span>
        <span className="shrink-0 normal-case tracking-normal text-white/80 opacity-0 transition-opacity group-hover:opacity-100">Sozlash →</span>
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ editor */

function MethodDialog({
  editing,
  onClose,
  onSaved,
  onDeleted,
}: {
  editing: Editing | null;
  onClose: () => void;
  onSaved: (m: PaymentMethod) => void;
  onDeleted: (id: number) => void;
}) {
  return (
    <Dialog open={!!editing} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl outline-none [&>*]:min-w-0">
        {editing && (
          // Keyed so switching methods starts from that method's values.
          <MethodForm key={`${editing.provider}-${editing.method?.id ?? 'new'}`} editing={editing} onSaved={onSaved} onDeleted={onDeleted} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function MethodForm({ editing, onSaved, onDeleted }: { editing: Editing; onSaved: (m: PaymentMethod) => void; onDeleted: (id: number) => void }) {
  const { provider, method } = editing;
  const meta = PROVIDERS[provider];
  const [values, setValues] = useState<Record<string, string>>(() => ({ ...(method?.config || {}) }));
  const [title, setTitle] = useState(method?.title && method.title !== meta.name ? method.title : '');
  const [enabled, setEnabled] = useState(method ? method.enabled : true);
  const [testMode, setTestMode] = useState(method ? method.test_mode : false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const set = (k: string, v: string) => setValues((s) => ({ ...s, [k]: v }));

  const save = async () => {
    const config: Record<string, string> = {};
    const secret: Record<string, string> = {};
    for (const f of meta.fields) {
      const v = (values[f.key] || '').trim();
      if (f.secret) {
        if (v) secret[f.key] = v;
      } else {
        config[f.key] = f.key === 'card_number' ? v.replace(/\D/g, '') : v;
      }
    }
    const body = { title: provider === 'card' ? title.trim() || config.bank || '' : undefined, enabled, test_mode: meta.testMode ? testMode : false, config, secret };
    setSaving(true);
    try {
      const m = method ? await onlinePaymentsApi.updateMethod(method.id, body) : await onlinePaymentsApi.createMethod({ ...body, provider });
      toast.success(method ? 'Saqlandi' : provider === 'card' ? 'Karta qo‘shildi' : 'Ulandi. Endi URL’larni kabinetga kiriting');
      onSaved(m);
    } catch (e) {
      toast.error(apiError(e, 'Saqlab bo‘lmadi'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!method) return;
    setDeleting(true);
    try {
      await onlinePaymentsApi.deleteMethod(method.id);
      toast.success('O‘chirildi');
      onDeleted(method.id);
    } catch (e) {
      toast.error(apiError(e, 'O‘chirib bo‘lmadi'));
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  const hooks = Object.entries(method?.hooks || {});

  return (
    <>
      <DialogHeader>
        <div className="flex items-center gap-3">
          <ProviderMark provider={provider} size={36} />
          <div className="min-w-0">
            <DialogTitle>{provider === 'card' ? (method ? 'Karta sozlamalari' : 'Karta qo‘shish') : `${meta.name} sozlamalari`}</DialogTitle>
            <DialogDescription className="mt-0.5">{meta.blurb}</DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <form
        id="method-form"
        className="grid min-w-0 gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
          {meta.fields.map((f) => {
            const stored = f.secret && method?.secret_set?.[f.key];
            const wide = f.multiline || f.key === 'card_number' || f.secret;
            return (
              <div key={f.key} className={cn('grid gap-1.5', wide && 'sm:col-span-2')}>
                <Label htmlFor={`f-${f.key}`} className="flex items-center gap-1.5">
                  {f.secret && <KeyRound className="size-3.5 text-[var(--faint)]" />}
                  {f.label}
                  {f.required && <span className="text-[var(--bad)]">*</span>}
                  {stored && (
                    <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ok)]">
                      <Check className="size-3" /> Saqlangan
                    </span>
                  )}
                </Label>
                {f.multiline ? (
                  <Textarea id={`f-${f.key}`} rows={2} value={values[f.key] || ''} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value)} maxLength={500} />
                ) : (
                  <Input
                    id={`f-${f.key}`}
                    type={f.secret ? 'password' : 'text'}
                    autoComplete={f.secret ? 'new-password' : 'off'}
                    inputMode={f.numeric || f.key === 'card_number' ? 'numeric' : undefined}
                    className={cn((f.numeric || f.key === 'card_number' || f.key === 'merchant_id') && 'font-mono tabular')}
                    value={f.key === 'card_number' ? cardGroups(values[f.key]) : values[f.key] || ''}
                    placeholder={stored ? 'O‘zgartirish uchun yangisini yozing' : f.placeholder}
                    onChange={(e) => set(f.key, f.key === 'card_number' ? e.target.value.replace(/\D/g, '').slice(0, 16) : e.target.value)}
                    maxLength={f.key === 'card_number' ? 19 : 500}
                  />
                )}
                {f.hint && <p className="text-[12px] leading-snug text-[var(--faint)]">{f.hint}</p>}
              </div>
            );
          })}
          {provider === 'card' && (
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="f-title">Ilovada ko‘rinadigan nom</Label>
              <Input id="f-title" value={title} placeholder="Masalan, Uzcard (Kapitalbank)" onChange={(e) => setTitle(e.target.value)} maxLength={120} />
            </div>
          )}
        </div>

        <div className="divide-y divide-[var(--border)] rounded-[14px] border border-[var(--border)]">
          <ToggleRow
            id="t-enabled"
            label="Yoqilgan"
            hint={enabled ? 'O‘quvchilar ilovada bu usulni ko‘radi.' : 'Ilovada ko‘rinmaydi, sozlamalar saqlanib turadi.'}
            checked={enabled}
            onChange={setEnabled}
          />
          {meta.testMode && (
            <ToggleRow
              id="t-test"
              label="Sinov rejimi"
              hint="To‘lov test.paycom.uz da ochiladi, haqiqiy pul yechilmaydi. Payme tekshiruvidan o‘tgach o‘chiring."
              checked={testMode}
              onChange={setTestMode}
            />
          )}
        </div>

        {hooks.length > 0 && (
          <div className="grid min-w-0 gap-2 rounded-[14px] bg-[var(--accent-soft)] p-3.5 [&>*]:min-w-0">
            <p className="text-[13px] font-semibold text-[var(--accent-ink)]">Kabinetga kiritiladigan manzillar</p>
            <p className="text-[12px] leading-snug text-[var(--muted-foreground)]">{meta.cabinet}</p>
            {hooks.map(([k, url]) => (
              <CopyRow key={k} label={HOOK_LABEL[k] || k} value={url} />
            ))}
          </div>
        )}
      </form>

      <DialogFooter className="flex-row items-center justify-between">
        {method ? (
          confirmDelete ? (
            <div className="flex items-center gap-2">
              <span className="text-[13px] text-[var(--muted-foreground)]">O‘chirilsinmi?</span>
              <Button type="button" size="sm" variant="destructive" onClick={remove} disabled={deleting}>
                {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />} Ha, o‘chirish
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                Yo‘q
              </Button>
            </div>
          ) : (
            <Button type="button" size="sm" variant="ghost" className="text-[var(--bad)]" onClick={() => setConfirmDelete(true)}>
              <Trash2 /> O‘chirish
            </Button>
          )
        ) : (
          <span />
        )}
        <Button type="submit" form="method-form" disabled={saving}>
          {saving && <Loader2 className="animate-spin" />}
          {method ? 'Saqlash' : provider === 'card' ? 'Qo‘shish' : 'Ulash'}
        </Button>
      </DialogFooter>
    </>
  );
}

function ToggleRow({ id, label, hint, checked, onChange }: { id: string; label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center gap-3 p-3.5">
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-[var(--foreground)]">{label}</span>
        <span className="mt-0.5 block text-[12px] leading-snug text-[var(--muted-foreground)]">{hint}</span>
      </span>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch {
      toast.error('Nusxa olib bo‘lmadi');
    }
  };
  return (
    <div className="flex items-center gap-2 rounded-[11px] bg-[var(--card)] py-1.5 pl-3 pr-1.5">
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-medium text-[var(--muted-foreground)]">{label}</span>
        <span className="block truncate font-mono text-[12px] text-[var(--foreground)]" title={value}>
          {value}
        </span>
      </span>
      <Button type="button" size="icon" variant="ghost" className="size-8 shrink-0" onClick={copy} aria-label={`${label} nusxasini olish`}>
        {done ? <Check className="text-[var(--ok)]" /> : <Copy />}
      </Button>
    </div>
  );
}

