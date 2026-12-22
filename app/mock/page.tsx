'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { CalendarPlus, ChevronRight, Globe2, MonitorSmartphone, Users } from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { MockNav } from '@/components/mock/MockNav';
import { StatusPill } from '@/components/mock/bits';
import { SessionDialog } from '@/components/mock/SessionDialog';
import { MockAccessPanel } from '@/components/mock/MockAccessPanel';
import { MONTHS_SHORT, mockApi, tashkent, when, type MockSession } from '@/services/mockApi';
import { apiError, som } from '@/services/superApi';
import { cn } from '@/lib/utils';

export default function MockSessionsPage() {
  const router = useRouter();
  const [rows, setRows] = useState<MockSession[] | null>(null);
  const [create, setCreate] = useState(false);
  const [now] = useState(() => Date.now());
  useEffect(() => {
    mockApi.sessions().then(setRows, (e) => toast.error(apiError(e)));
  }, []);

  const upcoming = (rows || []).filter((s) => s.status === 'live' || (s.status === 'scheduled' && new Date(s.starts_at).getTime() > now - 6 * 3600_000)).reverse();
  const past = (rows || []).filter((s) => !upcoming.includes(s));

  return (
    <Layout>
      <div className="mx-auto w-full max-w-5xl space-y-5 p-4 md:p-6">
        <MockNav title="Mock kunlari">
          <Button onClick={() => setCreate(true)}><CalendarPlus /> Mock kuni qo‘shish</Button>
        </MockNav>

        <MockAccessPanel rows={rows} />

        {!rows ? (
          <div className="space-y-2.5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-[20px]" />)}</div>
        ) : rows.length === 0 ? (
          <div className="lg-surface rounded-[22px] px-6 py-12 text-center">
            <p className="font-semibold">Hali mock kuni yo‘q</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-[var(--muted-foreground)]">Mock kuni — sana, vaqt, test va CD kompyuterlar soni. O‘quvchilar ilovadan yoziladi, tashqaridan kelganlar havola orqali yoki siz qo‘shasiz.</p>
            <Button className="mt-4" onClick={() => setCreate(true)}><CalendarPlus /> Birinchi mock kunini qo‘shish</Button>
          </div>
        ) : (
          <>
            {upcoming.length > 0 && <SessionList title="Kelayotgan" rows={upcoming} />}
            {past.length > 0 && <SessionList title="O‘tgan" rows={past} muted />}
          </>
        )}
      </div>
      <SessionDialog open={create} session={null} onClose={() => setCreate(false)} onSaved={(id) => router.push(`/mock/sessions/${id}`)} />
    </Layout>
  );
}

function SessionList({ title, rows, muted }: { title: string; rows: MockSession[]; muted?: boolean }) {
  return (
    <section className="space-y-2">
      <h2 className="px-1 text-[13px] font-semibold text-[var(--muted-foreground)]">{title}</h2>
      <ul className="space-y-2">
        {rows.map((s) => {
          const d = new Date(s.starts_at);
          return (
            <li key={s.id}>
              <Link href={`/mock/sessions/${s.id}`} className={cn('lg-surface group flex items-center gap-4 rounded-[20px] p-3.5 transition-transform active:scale-[0.995] sm:px-4', muted && 'opacity-80')}>
                <div className="grid w-14 shrink-0 place-items-center rounded-[14px] bg-[var(--accent-soft)] py-2 text-[var(--accent-ink)]">
                  <span className="text-[20px] font-bold leading-none tabular-nums">{tashkent(d).d}</span>
                  <span className="mt-0.5 text-[11px] font-semibold uppercase">{MONTHS_SHORT[tashkent(d).m]}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold">{s.title}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12.5px] text-[var(--muted-foreground)] tabular-nums">
                    <span>{when(s.starts_at, false)}</span>
                    <span className="inline-flex items-center gap-1"><Users className="size-3.5" />{s.booked ?? 0}/{s.seats}</span>
                    {(s.waiting ?? 0) > 0 && <span className="inline-flex items-center gap-1 text-[var(--warn)]"><MonitorSmartphone className="size-3.5" />{s.waiting} kutmoqda</span>}
                    <span>{s.price ? som(s.price) : 'Bepul'}</span>
                    {s.outsiders && <span className="inline-flex items-center gap-1"><Globe2 className="size-3.5" />mehmonlar</span>}
                  </p>
                </div>
                <StatusPill s={s} />
                <ChevronRight className="size-4 shrink-0 text-[var(--faint)] transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
