'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { ArrowUpRight, Building2, Loader2, Pencil, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { educationCentersApi, type CenterStats } from '@/services/educationCentersApi';
import { apiError, som } from '@/services/superApi';
import { PageHead, StatusPill, termStatus } from '@/components/super/kit';
import { cn } from '@/lib/utils';

export default function SuperOverview() {
  const [stats, setStats] = useState<CenterStats | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [costOpen, setCostOpen] = useState(false);

  const load = useCallback(() => {
    setBusy(true);
    return educationCentersApi
      .getStats()
      .then((s) => {
        setStats(s);
        setFailed(false);
      })
      .catch((e) => {
        setFailed(true);
        toast.error(apiError(e, 'Statistikani yuklab bo‘lmadi'));
      })
      .finally(() => setBusy(false));
  }, []);

  useEffect(() => {
    let live = true;
    educationCentersApi
      .getStats()
      .then((s) => live && setStats(s))
      .catch((e) => {
        if (!live) return;
        setFailed(true);
        toast.error(apiError(e, 'Statistikani yuklab bo‘lmadi'));
      });
    return () => {
      live = false;
    };
  }, []);

  const attention = useMemo(() => {
    const list = (stats?.centers || [])
      .map((c) => ({ c, st: termStatus(c) }))
      .filter(({ c, st }) => !c.is_active || (st && st.tone !== 'ok'));
    return list.sort((a, b) => (a.st?.days ?? -999) - (b.st?.days ?? -999)).slice(0, 8);
  }, [stats]);

  const topCenters = useMemo(() => [...(stats?.centers || [])].sort((a, b) => b.students - a.students).slice(0, 8), [stats]);
  const income = stats?.total_income || 0;
  const tariffRows = Object.entries(stats?.tariff_income || {}).sort(([, a], [, b]) => b - a);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-3 md:px-2">
      <PageHead
        title="Platforma"
        sub="Barcha o‘quv markazlari bir joyda: o‘quvchilar, daromad va muddati tugayotgan tariflar."
        action={
          <Button variant="outline" size="sm" onClick={load} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />} Yangilash
          </Button>
        }
      />

      {/* Figures */}
      <section aria-label="Ko‘rsatkichlar" className="lg-surface grid grid-cols-2 overflow-hidden rounded-[22px] md:grid-cols-4">
        {[
          { k: 'Markazlar', v: stats?.total_centers, s: stats ? `${stats.active_centers} tasi faol` : '' },
          { k: 'O‘quvchilar', v: stats?.total_students, s: stats ? `${stats.total_parents} ota-ona` : '' },
          { k: 'O‘qituvchilar', v: stats?.total_teachers, s: '' },
          { k: 'Guruhlar', v: stats?.total_groups, s: '' },
        ].map((f, i) => (
          <div key={f.k} className={cn('min-w-0 px-5 py-4', i % 2 === 1 && 'border-l border-[var(--border)]', i >= 2 && 'border-t border-[var(--border)] md:border-t-0', i === 2 && 'md:border-l')}>
            <p className="text-[13px] text-[var(--muted-foreground)]">{f.k}</p>
            {stats ? (
              <p className="mt-1 text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums">{(f.v || 0).toLocaleString('ru-RU')}</p>
            ) : (
              <Skeleton className="mt-2 h-7 w-20" />
            )}
            <p className="mt-1.5 h-4 text-xs text-[var(--faint)]">{f.s}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        {/* Money */}
        <section className="lg-surface rounded-[22px] p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Daromad</h2>
            <button
              type="button"
              onClick={() => setCostOpen(true)}
              disabled={!stats?.centers?.length}
              className="inline-flex items-center gap-1.5 rounded-[10px] px-2 py-1 text-[13px] font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-soft)] disabled:opacity-40"
            >
              <Pencil className="size-3.5" /> Server xarajati
            </button>
          </div>
          <dl className="mt-4 grid gap-2 sm:grid-cols-3 sm:gap-3">
            {[
              { k: 'Tariflardan', v: stats?.total_income },
              { k: 'Server', v: stats?.server_cost },
              { k: 'Sof foyda', v: stats?.net_profit, tone: (stats?.net_profit || 0) < 0 ? 'bad' : 'ok' },
            ].map((m) => (
              <div key={m.k} className="flex min-w-0 items-baseline justify-between gap-3 sm:block">
                <dt className="text-[13px] text-[var(--muted-foreground)]">{m.k}</dt>
                <dd className={cn('truncate text-[17px] font-semibold tabular-nums sm:mt-1 sm:text-[19px]', m.tone === 'bad' && 'text-[var(--bad)]', m.tone === 'ok' && 'text-[var(--ok)]')}>
                  {stats ? som(m.v) : <Skeleton className="h-6 w-24" />}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 space-y-2.5">
            {tariffRows.length === 0 && stats && <p className="text-sm text-[var(--muted-foreground)]">Hozircha tarif to‘lovi yo‘q.</p>}
            {tariffRows.map(([name, amount]) => (
              <div key={name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
                <span className="truncate text-sm font-medium">{name}</span>
                <span className="text-sm tabular-nums text-[var(--muted-foreground)]">{som(amount)}</span>
                <div className="col-span-2 h-1.5 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--foreground)_7%,transparent)]">
                  <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${income ? Math.max(2, (amount / income) * 100) : 0}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Needs attention */}
        <section className="lg-surface rounded-[22px] p-5">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">E’tibor talab qiladi</h2>
          <p className="mt-0.5 text-[13px] text-[var(--muted-foreground)]">Bloklangan yoki muddati 7 kundan kam qolgan markazlar</p>
          <ul className="mt-3 divide-y divide-[var(--border)]">
            {!stats && !failed && [0, 1, 2].map((i) => <li key={i} className="py-3"><Skeleton className="h-5 w-full" /></li>)}
            {stats && attention.length === 0 && <li className="py-6 text-center text-sm text-[var(--muted-foreground)]">Hammasi joyida — muddati tugayotgan markaz yo‘q.</li>}
            {attention.map(({ c, st }) => (
              <li key={c.id}>
                <Link href={`/super-admin/centers/${c.id}`} className="group flex items-center gap-3 py-2.5">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium group-hover:text-[var(--accent-ink)]">{c.name}</span>
                  {!c.is_active ? <StatusPill tone="bad">Bloklangan</StatusPill> : st && <StatusPill tone={st.tone}>{st.label}</StatusPill>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Largest centers */}
      <section className="lg-surface overflow-hidden rounded-[22px]">
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Eng katta markazlar</h2>
          <Link href="/super-admin/centers" className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--accent-ink)] hover:underline underline-offset-4">
            Hammasi <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-left text-[12.5px] text-[var(--muted-foreground)]">
                <th className="px-5 py-2 font-medium">Markaz</th>
                <th className="px-3 py-2 font-medium">Tarif</th>
                <th className="px-3 py-2 text-right font-medium">O‘quvchi</th>
                <th className="px-3 py-2 text-right font-medium">O‘qituvchi</th>
                <th className="px-5 py-2 text-right font-medium">Guruh</th>
              </tr>
            </thead>
            <tbody>
              {topCenters.map((c) => (
                <tr key={c.id} className="border-t border-[var(--border)] transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)]">
                  <td className="px-5 py-2.5">
                    <Link href={`/super-admin/centers/${c.id}`} className="flex items-center gap-2 font-medium hover:text-[var(--accent-ink)]">
                      <Building2 className="size-4 shrink-0 text-[var(--faint)]" />
                      <span className="truncate">{c.name}</span>
                      {!c.is_active && <StatusPill tone="bad">Bloklangan</StatusPill>}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-[var(--muted-foreground)]">{c.tariff?.name || 'Sinov'}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{c.students}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{c.teachers}</td>
                  <td className="px-5 py-2.5 text-right tabular-nums">{c.groups}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {stats && topCenters.length === 0 && <p className="px-5 pb-6 text-sm text-[var(--muted-foreground)]">Hali markaz yo‘q.</p>}
        </div>
      </section>

      <ServerCostDialog open={costOpen} onOpenChange={setCostOpen} stats={stats} onSaved={load} />
    </div>
  );
}

function ServerCostDialog({ open, onOpenChange, stats, onSaved }: { open: boolean; onOpenChange: (v: boolean) => void; stats: CenterStats | null; onSaved: () => void }) {
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (v) setValue(String(stats?.server_cost || 0));
        onOpenChange(v);
      }}
    >
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Server xarajati</DialogTitle>
          <DialogDescription>Oyiga qancha to‘lanadi. Sof foyda shu bilan hisoblanadi.</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="cost">So‘m, oyiga</Label>
          <Input id="cost" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Bekor qilish</Button>
          <Button
            disabled={saving}
            onClick={async () => {
              const first = stats?.centers?.[0]?.id;
              if (!first) return;
              setSaving(true);
              try {
                await educationCentersApi.updateServerCost(first, Number(value) || 0);
                toast.success('Saqlandi');
                onOpenChange(false);
                onSaved();
              } catch (e) {
                toast.error(apiError(e));
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving && <Loader2 className="animate-spin" />} Saqlash
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
