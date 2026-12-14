'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Clock3 } from 'lucide-react';
import Layout from '@/components/Layout';
import { Skeleton } from '@/components/ui/skeleton';
import { MockNav } from '@/components/mock/MockNav';
import { BandChip } from '@/components/mock/bits';
import { ExamDetailDialog } from '@/components/mock/ExamDetail';
import { mockApi, when, type MockSession, type ResultRow } from '@/services/mockApi';
import { apiError } from '@/services/superApi';
import { cn } from '@/lib/utils';

const MIN = [9, 8, 7.5, 7, 6.5, 6, 5.5, 5, 4];

export default function ResultsPage() {
  return (
    <Suspense>
      <Results />
    </Suspense>
  );
}

function Results() {
  const router = useRouter();
  const sp = useSearchParams();
  const session = Number(sp.get('session')) || 0;
  const minBand = sp.get('band') ? Number(sp.get('band')) : '';
  const [data, setData] = useState<{ key: string; rows: ResultRow[] } | null>(null);
  const key = `${session}:${minBand}`;
  const rows = data?.key === key ? data.rows : null;
  const [sessions, setSessions] = useState<MockSession[]>([]);
  const [detail, setDetail] = useState<number | null>(null);

  const setParam = (k: string, v: string | number) => {
    const p = new URLSearchParams(sp.toString());
    if (v === '' || v === 0) p.delete(k);
    else p.set(k, String(v));
    router.replace(`/mock/results${p.size ? `?${p}` : ''}`);
  };

  useEffect(() => {
    mockApi.sessions().then((s) => setSessions(s.filter((x) => x.status === 'finished')), () => {});
  }, []);
  useEffect(() => {
    mockApi.results(session, minBand).then((r) => setData({ key: `${session}:${minBand}`, rows: r }), (e) => toast.error(apiError(e)));
  }, [session, minBand]);

  const avg = rows?.length ? rows.reduce((n, r) => n + (r.overall ?? 0), 0) / rows.filter((r) => r.overall !== null && r.overall !== undefined).length : null;

  return (
    <Layout>
      <div className="mx-auto w-full max-w-6xl space-y-5 p-4 md:p-6">
        <MockNav title="Natijalar" />
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Mock kuni" value={session} onChange={(e) => setParam('session', Number(e.target.value))} className="h-9 min-w-0 max-w-full flex-1 rounded-[11px] border border-[var(--border-strong)] bg-[var(--card)] px-3 text-[13.5px] sm:max-w-xs sm:flex-none">
            <option value={0}>Barcha mock kunlari</option>
            {sessions.map((s) => <option key={s.id} value={s.id}>{s.title} · {when(s.starts_at).split(',')[0]}</option>)}
          </select>
          <div className="lg-chrome flex max-w-full gap-0.5 overflow-x-auto rounded-[11px] p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Kamida ball">
            <button type="button" onClick={() => setParam('band', '')} className={cn('h-8 shrink-0 rounded-[9px] px-2.5 text-[12.5px] font-medium', minBand === '' ? 'lg-lens' : 'text-[var(--muted-foreground)]')}>Hammasi</button>
            {MIN.map((b) => (
              <button key={b} type="button" onClick={() => setParam('band', b)} className={cn('h-8 shrink-0 rounded-[9px] px-2.5 text-[12.5px] font-medium tabular-nums', minBand === b ? 'lg-lens' : 'text-[var(--muted-foreground)]')}>{b}+</button>
            ))}
          </div>
          {rows && rows.length > 0 && <p className="ml-auto text-[13px] text-[var(--muted-foreground)] tabular-nums">{rows.length} nomzod{avg ? ` · o‘rtacha ${avg.toFixed(1)}` : ''}</p>}
        </div>

        {!rows ? <Skeleton className="h-64 rounded-[22px]" /> : rows.length === 0 ? (
          <div className="lg-surface rounded-[22px] px-6 py-12 text-center text-sm text-[var(--muted-foreground)]">{minBand !== '' ? `${minBand} va undan yuqori natija yo‘q.` : 'Hali natija yo‘q.'}</div>
        ) : (
          <>
          <ul className="lg-surface divide-y divide-[var(--border)] overflow-hidden rounded-[22px] md:hidden">
            {rows.map((r) => (
              <li key={r.booking_id}>
                <button type="button" onClick={() => setDetail(r.booking_id)} className="w-full space-y-2 px-4 py-3 text-left">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14.5px] font-medium">{r.name}</p>
                      <p className="truncate text-[12px] text-[var(--muted-foreground)]">{r.session} · {when(r.date)}</p>
                    </div>
                    <BandChip v={r.overall} size="lg" />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[var(--muted-foreground)]">
                    L <BandChip v={r.listening} /> R <BandChip v={r.reading} /> W <BandChip v={r.writing} /> S <BandChip v={r.speaking} />
                    {!r.published && <span className="ml-auto inline-flex items-center gap-1"><Clock3 className="size-3.5" />{r.results_at ? when(r.results_at) : 'sana yo‘q'}</span>}
                  </div>
                </button>
              </li>
            ))}
          </ul>
          <div className="lg-surface hidden overflow-x-auto rounded-[22px] md:block">
            <table className="w-full min-w-[720px] text-[13.5px]">
              <thead>
                <tr className="text-left text-[12px] font-semibold text-[var(--muted-foreground)]">
                  <th className="px-4 py-3 sm:pl-5">Nomzod</th>
                  <th className="px-2 py-3">Mock</th>
                  {['L', 'R', 'W', 'S'].map((k) => <th key={k} className="px-1 py-3 text-center">{k}</th>)}
                  <th className="px-2 py-3 text-center">Overall</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.booking_id} onClick={() => setDetail(r.booking_id)} className="cursor-pointer border-t border-[var(--border)] hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)]">
                    <td className="px-4 py-2.5 sm:pl-5">
                      <p className="font-medium">{r.name}</p>
                      <p className="text-[12px] text-[var(--muted-foreground)] tabular-nums">{r.phone}</p>
                    </td>
                    <td className="px-2 py-2.5">
                      <p className="max-w-[14rem] truncate">{r.session}</p>
                      <p className="text-[12px] text-[var(--muted-foreground)]">{when(r.date)}</p>
                    </td>
                    <td className="px-1 py-2.5 text-center"><BandChip v={r.listening} /><p className="text-[11px] text-[var(--faint)] tabular-nums">{r.listening_raw ?? ''}{r.listening_raw !== null && r.listening_raw !== undefined ? '/40' : ''}</p></td>
                    <td className="px-1 py-2.5 text-center"><BandChip v={r.reading} /><p className="text-[11px] text-[var(--faint)] tabular-nums">{r.reading_raw ?? ''}{r.reading_raw !== null && r.reading_raw !== undefined ? '/40' : ''}</p></td>
                    <td className="px-1 py-2.5 text-center"><BandChip v={r.writing} /></td>
                    <td className="px-1 py-2.5 text-center"><BandChip v={r.speaking} /></td>
                    <td className="px-2 py-2.5 text-center"><BandChip v={r.overall} size="lg" /></td>
                    <td className="px-4 py-2.5 text-right text-[12px]">
                      {r.published ? <span className="text-[var(--ok)]">E’lon qilingan</span> : (
                        <span className="inline-flex items-center gap-1 text-[var(--muted-foreground)]"><Clock3 className="size-3.5" />{r.results_at ? when(r.results_at) : 'sana yo‘q'}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>
      {detail && <ExamDetailDialog bookingId={detail} onClose={() => setDetail(null)} />}
    </Layout>
  );
}
