'use client';

import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Check, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { mockApi, when, type ExamDetail, type MockSkill } from '@/services/mockApi';
import { apiError, fileUrl } from '@/services/superApi';
import { BandChip } from './bits';
import { cn } from '@/lib/utils';

type Tab = MockSkill | 'speaking';

/** One candidate's full result: bands, every answer against the key, writing text with scores. */
export function ExamDetailDialog({ bookingId, onClose }: { bookingId: number; onClose: () => void }) {
  const [x, setX] = useState<ExamDetail | null>(null);
  const [tab, setTab] = useState<Tab>('listening');
  const [onlyWrong, setOnlyWrong] = useState(false);

  useEffect(() => {
    mockApi.exam(bookingId).then(setX, (e) => {
      toast.error(apiError(e));
      onClose();
    });
  }, [bookingId]); // eslint-disable-line react-hooks/exhaustive-deps

  const qs = useMemo(() => (x?.questions || []).filter((q) => q.skill === tab && (!onlyWrong || !q.ok)), [x, tab, onlyWrong]);
  const raw = (s: MockSkill) => x?.questions.filter((q) => q.skill === s && q.ok).length ?? 0;

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[90dvh] max-w-3xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="space-y-1 border-b border-[var(--border)] p-5 pr-12">
          <DialogTitle>{x ? x.name : 'Natija'}</DialogTitle>
          <DialogDescription>{x ? `${x.title} · ${when(x.starts_at)}${x.published ? ' · e’lon qilingan' : x.results_at ? ` · e’lon: ${when(x.results_at)}` : ''}` : 'Yuklanmoqda…'}</DialogDescription>
        </DialogHeader>

        {!x ? (
          <div className="space-y-3 p-5"><Skeleton className="h-20 rounded-[16px]" /><Skeleton className="h-60 rounded-[16px]" /></div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="grid grid-cols-5 gap-2 p-5">
              {([
                ['Overall', x.result.overall],
                ['Listening', x.result.listening],
                ['Reading', x.result.reading],
                ['Writing', x.result.writing],
                ['Speaking', x.result.speaking],
              ] as const).map(([k, v], i) => (
                <div key={k} className={cn('flex flex-col items-center gap-1.5 rounded-[16px] py-3', i === 0 ? 'bg-[var(--accent-soft)]' : 'bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]')}>
                  <BandChip v={v} size={i === 0 ? 'lg' : 'sm'} />
                  <span className="text-[11.5px] font-medium text-[var(--muted-foreground)]">{k}</span>
                </div>
              ))}
            </div>

            <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-y border-[var(--border)] bg-[var(--card)] px-5 py-2">
              <div className="flex gap-0.5">
                {(['listening', 'reading', 'writing', 'speaking'] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setTab(t)} className={cn('h-8 rounded-[9px] px-3 text-[13px] font-medium capitalize transition-colors', tab === t ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]')}>
                    {t}{t === 'listening' || t === 'reading' ? <span className="ml-1 tabular-nums opacity-70">{raw(t)}/40</span> : null}
                  </button>
                ))}
              </div>
              {(tab === 'listening' || tab === 'reading') && (
                <label className="ml-auto flex items-center gap-2 text-[12.5px] text-[var(--muted-foreground)]"><Switch checked={onlyWrong} onCheckedChange={setOnlyWrong} /> Faqat xatolar</label>
              )}
            </div>

            <div className="p-5">
              {(tab === 'listening' || tab === 'reading') && (
                qs.length === 0 ? <p className="py-8 text-center text-sm text-[var(--muted-foreground)]">{onlyWrong ? 'Xato yo‘q.' : 'Savollar yo‘q.'}</p> : (
                  <ol className="divide-y divide-[var(--border)]">
                    {qs.map((q, i) => {
                      const g = x.groups?.[q.g];
                      const opts = q.options ?? g?.options ?? [];
                      const label = (k: string) => {
                        const txt = opts.find((o) => o.key === k)?.text;
                        return txt && txt.trim().toUpperCase() !== k.toUpperCase() ? `${k} — ${txt}` : k;
                      };
                      const head = g && (i === 0 || qs[i - 1].g !== q.g);
                      return (
                        <li key={`${q.skill}-${q.n}`} className="py-2.5 text-[13.5px]">
                          {head ? (
                            <div className="mb-2 rounded-[10px] bg-[var(--muted)]/60 px-3 py-2 text-[12.5px] leading-[18px] text-[var(--muted-foreground)]">
                              <span className="font-semibold text-[var(--foreground)]">{q.skill === 'reading' ? 'Passage' : 'Part'} {g.part} · Savollar {g.from === g.to ? g.from : `${g.from}–${g.to}`}</span>
                              {g.instructions ? <span className="block whitespace-pre-wrap">{g.instructions}</span> : null}
                            </div>
                          ) : null}
                          <div className="grid grid-cols-[2.25rem_1.25rem_minmax(0,1fr)] items-baseline gap-x-2">
                            <span className="text-right font-semibold tabular-nums text-[var(--muted-foreground)]">{q.n}</span>
                            {q.ok ? <Check className="size-4 translate-y-0.5 text-[var(--ok)]" /> : <X className="size-4 translate-y-0.5 text-[var(--bad)]" />}
                            <div className="min-w-0 space-y-0.5 break-words">
                              {q.text ? <p className="text-[var(--foreground)]">{q.text}</p> : null}
                              <p>
                                <span className="text-[var(--muted-foreground)]">Javob: </span>
                                <span className={cn('font-medium', q.ok ? 'text-[var(--ok)]' : 'text-[var(--bad)] line-through decoration-1', !q.given && 'italic font-normal text-[var(--faint)] no-underline')}>{q.given ? label(q.given) : 'javob yo‘q'}</span>
                                {!q.ok && (
                                  <>
                                    <span className="ml-3 text-[var(--muted-foreground)]">To‘g‘ri: </span>
                                    <span className="font-semibold text-[var(--ok)]">{label(q.correct)}</span>
                                  </>
                                )}
                              </p>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )
              )}
              {tab === 'writing' && (
                <div className="space-y-6">
                  {x.writing.map((w) => (
                    <section key={w.task} className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[15px] font-semibold">Task {w.task}</h3>
                        <span className={cn('text-[12.5px] tabular-nums', w.words < w.min_words ? 'text-[var(--warn)]' : 'text-[var(--muted-foreground)]')}>{w.words} so‘z{w.words < w.min_words ? ` · kamida ${w.min_words}` : ''}</span>
                        {w.score && <span className="ml-auto"><BandChip v={w.score.band} /></span>}
                      </div>
                      <details className="rounded-[12px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-3.5 py-2.5 text-[13px]">
                        <summary className="cursor-pointer font-medium text-[var(--muted-foreground)]">Topshiriq</summary>
                        <p className="mt-2 whitespace-pre-wrap">{w.prompt}</p>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {w.image && <img src={fileUrl(w.image) || ''} alt="" className="mt-2 max-h-64 rounded-[8px]" />}
                      </details>
                      <p className="whitespace-pre-wrap rounded-[12px] border border-[var(--border)] p-4 font-serif text-[15px] leading-relaxed">{w.answer || <span className="italic text-[var(--faint)]">Yozilmagan</span>}</p>
                      {w.score ? (
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-2 text-[12.5px] tabular-nums">
                            {([['Task', w.score.ta], ['Coherence', w.score.cc], ['Lexical', w.score.lr], ['Grammar', w.score.gra]] as const).map(([k, v]) => (
                              <span key={k} className="rounded-full bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] px-2.5 py-1">{k} <b>{Number(v).toFixed(1)}</b></span>
                            ))}
                          </div>
                          {w.score.feedback && <p className="whitespace-pre-wrap text-[13.5px] text-[var(--muted-foreground)]">{w.score.feedback}</p>}
                        </div>
                      ) : <p className="text-[13px] text-[var(--muted-foreground)]">Hali baholanmagan.</p>}
                    </section>
                  ))}
                </div>
              )}
              {tab === 'speaking' && (
                !x.speaking ? <p className="py-8 text-center text-sm text-[var(--muted-foreground)]">Speaking vaqti belgilanmagan.</p> : (
                  <div className="space-y-3">
                    <p className="text-[13.5px] text-[var(--muted-foreground)]">Speaking: {when(x.speaking.at)}</p>
                    {x.speaking.score ? (
                      <>
                        <div className="flex flex-wrap items-center gap-2 text-[12.5px] tabular-nums">
                          <BandChip v={x.speaking.score.band} />
                          {([['Fluency', x.speaking.score.fc], ['Lexical', x.speaking.score.lr], ['Grammar', x.speaking.score.gra], ['Pronunciation', x.speaking.score.p]] as const).map(([k, v]) => (
                            <span key={k} className="rounded-full bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] px-2.5 py-1">{k} <b>{Number(v).toFixed(1)}</b></span>
                          ))}
                        </div>
                        {x.speaking.score.feedback && <p className="whitespace-pre-wrap text-[13.5px] text-[var(--muted-foreground)]">{x.speaking.score.feedback}</p>}
                      </>
                    ) : <p className="text-[13px] text-[var(--muted-foreground)]">Hali baholanmagan.</p>}
                  </div>
                )
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
