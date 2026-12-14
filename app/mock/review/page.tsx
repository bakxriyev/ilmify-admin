'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Check, ChevronRight, Mic, NotebookPen } from 'lucide-react';
import Layout from '@/components/Layout';
import { Skeleton } from '@/components/ui/skeleton';
import { MockNav } from '@/components/mock/MockNav';
import { BandChip } from '@/components/mock/bits';
import { SpeakingScoreDialog, WritingScoreDialog } from '@/components/mock/Score';
import { mockApi, when, type ReviewQueue } from '@/services/mockApi';
import { apiError } from '@/services/superApi';
import { cn } from '@/lib/utils';

export default function ReviewPage() {
  const [q, setQ] = useState<ReviewQueue | null>(null);
  const [tab, setTab] = useState<'writing' | 'speaking'>('writing');
  const [showDone, setShowDone] = useState(false);
  const [writing, setWriting] = useState<number | null>(null);
  const [speaking, setSpeaking] = useState<ReviewQueue['speaking'][number] | null>(null);
  const load = useCallback(() => {
    mockApi.review().then(setQ, (e) => toast.error(apiError(e)));
  }, []);
  useEffect(load, [load]);

  const w = (q?.writing || []).filter((x) => showDone || !x.done);
  const s = (q?.speaking || []).filter((x) => showDone || !x.done);
  const wLeft = q?.writing.filter((x) => !x.done).length ?? 0;
  const sLeft = q?.speaking.filter((x) => !x.done).length ?? 0;

  return (
    <Layout>
      <div className="mx-auto w-full max-w-4xl space-y-5 p-4 md:p-6">
        <MockNav title="Tekshirish" />
        <div className="flex flex-wrap items-center gap-3">
          <div className="lg-chrome flex rounded-[12px] p-0.5">
            {([['writing', 'Writing', wLeft, NotebookPen], ['speaking', 'Speaking', sLeft, Mic]] as const).map(([k, label, n, Icon]) => (
              <button key={k} type="button" onClick={() => setTab(k)} className={cn('flex h-8 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-medium', tab === k ? 'lg-lens' : 'text-[var(--muted-foreground)]')}>
                <Icon className="size-4" /> {label}
                {n > 0 && <span className="rounded-full bg-[var(--accent)] px-1.5 text-[11px] font-semibold leading-[18px] text-white tabular-nums">{n}</span>}
              </button>
            ))}
          </div>
          <label className="ml-auto flex items-center gap-2 text-[13px] text-[var(--muted-foreground)]">
            <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Tekshirilganlarni ham
          </label>
        </div>

        {!q ? <Skeleton className="h-48 rounded-[22px]" /> : (
          <ul className="lg-surface divide-y divide-[var(--border)] overflow-hidden rounded-[22px]">
            {tab === 'writing' && (w.length === 0 ? <Empty text={q.writing.length ? 'Hamma writing tekshirilgan.' : 'Writing ishlari yo‘q. Mock tugagach, administrator ishlarni ustozlarga taqsimlaydi.'} /> : w.map((x) => (
              <li key={x.booking_id}>
                <button type="button" onClick={() => setWriting(x.booking_id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)] sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-medium">{x.name}</p>
                    <p className="truncate text-[12.5px] text-[var(--muted-foreground)]">{x.session} · {when(x.date)}</p>
                  </div>
                  <span className={cn('flex items-center gap-1 text-[12.5px] font-medium tabular-nums', x.done ? 'text-[var(--ok)]' : 'text-[var(--muted-foreground)]')}>
                    {x.done && <Check className="size-3.5" />}{x.scored}/2 task
                  </span>
                  <ChevronRight className="size-4 text-[var(--faint)]" />
                </button>
              </li>
            )))}
            {tab === 'speaking' && (s.length === 0 ? <Empty text={q.speaking.length ? 'Hamma speaking baholangan.' : 'Speaking nomzodlari yo‘q.'} /> : s.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => setSpeaking(x)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)] sm:px-5">
                  <span className="w-14 shrink-0 text-[14px] font-semibold tabular-nums">{when(x.at, false)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-medium">{x.name}</p>
                    <p className="truncate text-[12.5px] text-[var(--muted-foreground)]">{when(x.at).split(',')[0]} · {x.session}{x.room ? ` · ${x.room}` : ''}</p>
                  </div>
                  {x.done ? <BandChip v={x.band} /> : <span className="text-[12.5px] font-medium text-[var(--accent-ink)]">Baholash</span>}
                  <ChevronRight className="size-4 text-[var(--faint)]" />
                </button>
              </li>
            )))}
          </ul>
        )}
      </div>
      {writing && <WritingScoreDialog bookingId={writing} onClose={() => setWriting(null)} onSaved={load} />}
      {speaking && <SpeakingScoreDialog speakingId={speaking.id} name={speaking.name} onClose={() => setSpeaking(null)} onSaved={load} />}
    </Layout>
  );
}

function Empty({ text }: { text: string }) {
  return <li className="px-6 py-12 text-center text-sm text-[var(--muted-foreground)]">{text}</li>;
}
