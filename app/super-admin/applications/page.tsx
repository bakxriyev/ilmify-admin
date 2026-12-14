'use client';

import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { ChevronDown, MapPin, Phone, Search, Trash2, User } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { centerApplicationsApi, type CenterApplication } from '@/services/centerApplicationsApi';
import { apiError } from '@/services/superApi';
import { PageHead, StatusPill, type Tone } from '@/components/super/kit';
import { cn } from '@/lib/utils';

type Status = CenterApplication['status'];
const STATUS: Record<Status, { label: string; tone: Tone }> = {
  new: { label: 'Yangi', tone: 'info' },
  contacted: { label: 'Bog‘lanildi', tone: 'warn' },
  approved: { label: 'Tasdiqlandi', tone: 'ok' },
  rejected: { label: 'Rad etildi', tone: 'bad' },
};
const ORDER: Status[] = ['new', 'contacted', 'approved', 'rejected'];

const when = (d: string) =>
  new Date(d).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function ApplicationsPage() {
  const [list, setList] = useState<CenterApplication[] | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<Status | 'all'>('all');
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    centerApplicationsApi
      .getAll()
      .then((a) => live && setList(a))
      .catch((e) => {
        if (!live) return;
        toast.error(apiError(e, 'Arizalarni yuklab bo‘lmadi'));
        setList([]);
      });
    return () => {
      live = false;
    };
  }, []);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: list?.length || 0 };
    for (const a of list || []) c[a.status] = (c[a.status] || 0) + 1;
    return c;
  }, [list]);

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (list || [])
      .filter((a) => status === 'all' || a.status === status)
      .filter((a) => !n || [a.center_name, a.full_name, a.phone, a.region].some((v) => (v || '').toLowerCase().includes(n)))
      .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
  }, [list, q, status]);

  const setOne = (a: CenterApplication) => setList((l) => (l || []).map((x) => (x.id === a.id ? a : x)));

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-3 md:px-2">
      <PageHead title="Arizalar" sub="Saytdan «Markazimni ulash» deb yozganlar. Bog‘laning, keyin «Markazlar»da hisob oching." />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--faint)]" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Markaz, ism, telefon yoki viloyat" className="h-10 pl-9" aria-label="Qidirish" />
        </div>
        <div role="tablist" aria-label="Holat" className="lg-chrome flex h-10 shrink-0 items-center gap-0.5 overflow-x-auto rounded-[13px] p-1">
          {(['all', ...ORDER] as const).map((k) => (
            <button
              key={k}
              role="tab"
              aria-selected={status === k}
              onClick={() => setStatus(k)}
              className={cn('flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-3 text-[13px] font-medium transition-colors', status === k ? 'lg-lens text-[var(--foreground)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]')}
            >
              {k === 'all' ? 'Hammasi' : STATUS[k].label}
              <span className="tabular-nums text-[var(--faint)]">{counts[k] || 0}</span>
            </button>
          ))}
        </div>
      </div>

      <ul className="lg-surface divide-y divide-[var(--border)] overflow-hidden rounded-[22px]">
        {list === null && [0, 1, 2].map((i) => <li key={i} className="p-4"><Skeleton className="h-10 w-full" /></li>)}
        {list && shown.length === 0 && <li className="px-6 py-12 text-center text-sm text-[var(--muted-foreground)]">{list.length ? 'Hech narsa topilmadi' : 'Hali ariza kelmagan'}</li>}
        {shown.map((a) => {
          const isOpen = open === a.id;
          return (
            <li key={a.id}>
              <button type="button" onClick={() => setOpen(isOpen ? null : a.id)} aria-expanded={isOpen} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)] sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14.5px] font-semibold">{a.center_name}</p>
                  <p className="mt-0.5 truncate text-[13px] text-[var(--muted-foreground)]">{a.full_name} · {a.region} · {when(a.created_at)}</p>
                </div>
                <StatusPill tone={STATUS[a.status]?.tone || 'mute'}>{STATUS[a.status]?.label || a.status}</StatusPill>
                <ChevronDown className={cn('size-4 shrink-0 text-[var(--faint)] transition-transform duration-200', isOpen && 'rotate-180')} />
              </button>
              {isOpen && (
                <div className="lg-materialize space-y-3 px-4 pb-4 sm:px-5">
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-[13.5px]">
                    <span className="inline-flex items-center gap-1.5"><User className="size-3.5 text-[var(--faint)]" />{a.full_name}</span>
                    <a href={`tel:${a.phone}`} className="inline-flex items-center gap-1.5 text-[var(--accent-ink)] hover:underline underline-offset-4"><Phone className="size-3.5" />{a.phone}</a>
                    <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5 text-[var(--faint)]" />{a.region}</span>
                  </div>
                  {a.description && <p className="max-w-prose whitespace-pre-wrap rounded-[14px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-3.5 py-2.5 text-[13.5px]">{a.description}</p>}
                  <div className="flex flex-wrap items-center gap-2">
                    {ORDER.filter((s) => s !== a.status).map((s) => (
                      <Button
                        key={s}
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          try {
                            setOne(await centerApplicationsApi.updateStatus(a.id, s));
                          } catch (e) {
                            toast.error(apiError(e));
                          }
                        }}
                      >
                        {STATUS[s].label}
                      </Button>
                    ))}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="ml-auto text-[var(--bad)] hover:text-[var(--bad)]"
                      onClick={async () => {
                        try {
                          await centerApplicationsApi.remove(a.id);
                          setList((l) => (l || []).filter((x) => x.id !== a.id));
                          toast.success('Ariza o‘chirildi');
                        } catch (e) {
                          toast.error(apiError(e));
                        }
                      }}
                    >
                      <Trash2 /> O‘chirish
                    </Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
