'use client';

import { useState } from 'react';
import { Check, Mic } from 'lucide-react';
import type { TaskContent, TaskType } from '@/services/lmsApi';
import { fileUrl } from '@/services/superApi';
import { cn } from '@/lib/utils';
import { LETTERS, parseBlanks } from './taskTypes';

type C = TaskContent;

/** What the student sees, built from the editor state; "reveal" marks the right answers. */
export function TaskPreview({ type, c, reveal }: { type: TaskType; c: C; reveal: boolean }) {
  return (
    <div className="space-y-3 text-[14px]">
      {c.image && type !== 'image_label' && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={fileUrl(c.image) || ''} alt="" className="max-h-56 w-full rounded-[12px] object-contain" />
      )}
      {c.audio && <audio src={fileUrl(c.audio) || ''} controls className="h-10 w-full" />}
      {c.passage && <p className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-[12px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] p-3 text-[13.5px] leading-relaxed">{c.passage}</p>}
      <Body type={type} c={c} reveal={reveal} />
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-[13px] text-[var(--faint)]">{children}</p>;
}

function Body({ type, c, reveal }: { type: TaskType; c: C; reveal: boolean }) {
  switch (type) {
    case 'mcq_single':
    case 'mcq_multi':
      return <Mcq c={c} multi={type === 'mcq_multi'} reveal={reveal} />;
    case 'tfng':
      return <Tfng c={c} reveal={reveal} />;
    case 'gap_fill':
    case 'drag_words':
      return <Blanks c={c} drag={type === 'drag_words'} reveal={reveal} />;
    case 'short_answer':
      return (
        <ol className="space-y-3">
          {(c.questions || []).map((q: C, i: number) => (
            <li key={i}>
              <p><span className="mr-1.5 font-semibold text-[var(--faint)]">{i + 1}.</span>{q.text || '…'}</p>
              <Field value={reveal ? (q.answers || []).filter(Boolean).join(' / ') : ''} />
            </li>
          ))}
        </ol>
      );
    case 'matching':
      return <Matching c={c} reveal={reveal} />;
    case 'ordering':
      return <Ordering c={c} reveal={reveal} />;
    case 'image_label':
      return <ImageLabel c={c} reveal={reveal} />;
    case 'writing':
      return (
        <div className="space-y-2">
          <p className="whitespace-pre-wrap">{c.prompt || <span className="text-[var(--faint)]">Topshiriq matni</span>}</p>
          <div className="h-28 rounded-[12px] border border-[var(--border-strong)] p-2.5 text-[13px] text-[var(--faint)]">Javobingizni yozing…</div>
          <p className="text-right text-[12px] text-[var(--faint)]">0 / {c.min_words || 0} so‘z</p>
        </div>
      );
    case 'speaking':
      return (
        <div className="space-y-3 text-center">
          <p className="whitespace-pre-wrap text-left">{c.prompt || <span className="text-[var(--faint)]">Savol matni</span>}</p>
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-[var(--bad)] text-white shadow-[0_8px_20px_-8px_var(--bad)]">
            <Mic className="size-6" />
          </span>
          <p className="text-[12.5px] text-[var(--faint)]">Yozish uchun bosing · {Math.floor((c.seconds || 120) / 60)}:{String((c.seconds || 120) % 60).padStart(2, '0')}</p>
        </div>
      );
  }
}

function Field({ value, w }: { value: string; w?: string }) {
  return (
    <span
      className={cn(
        'mt-1 inline-flex h-8 min-w-24 items-center rounded-[9px] border px-2.5 align-middle text-[13px]',
        value ? 'border-[color-mix(in_oklab,var(--ok)_45%,transparent)] bg-[color-mix(in_oklab,var(--ok)_9%,transparent)] font-medium text-[var(--ok)]' : 'border-[var(--border-strong)]',
        w,
      )}
    >
      {value}
    </span>
  );
}

function Mcq({ c, multi, reveal }: { c: C; multi: boolean; reveal: boolean }) {
  const qs: C[] = c.questions || [];
  if (!qs.length) return <Empty>Savol yo‘q</Empty>;
  return (
    <ol className="space-y-4">
      {qs.map((q, i) => (
        <li key={i}>
          <p className="font-medium"><span className="mr-1.5 text-[var(--faint)]">{i + 1}.</span>{q.text || (multi ? 'Choose the correct answers' : 'Choose the correct answer')}</p>
          <ul className="mt-2 space-y-1.5">
            {(q.options || []).map((o: string, k: number) => {
              const right = reveal && (multi ? (q.answers || []).includes(k) : q.answer === k);
              return (
                <li key={k} className={cn('flex items-center gap-2.5 rounded-[11px] border px-3 py-2', right ? 'border-[color-mix(in_oklab,var(--ok)_45%,transparent)] bg-[color-mix(in_oklab,var(--ok)_9%,transparent)]' : 'border-[var(--border)]')}>
                  <span className={cn('grid size-6 shrink-0 place-items-center text-[11.5px] font-semibold', multi ? 'rounded-[6px]' : 'rounded-full', right ? 'bg-[var(--ok)] text-white' : 'border border-[var(--border-strong)] text-[var(--muted-foreground)]')}>
                    {right ? <Check className="size-3.5" /> : LETTERS[k]}
                  </span>
                  <span className={cn(!o && 'text-[var(--faint)]')}>{o || `${LETTERS[k]} variant`}</span>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ol>
  );
}

function Tfng({ c, reveal }: { c: C; reveal: boolean }) {
  const yn = c.variant === 'ynng';
  const labels: [string, string][] = [['T', yn ? 'Yes' : 'True'], ['F', yn ? 'No' : 'False'], ['NG', 'Not given']];
  return (
    <ol className="space-y-3">
      {(c.questions || []).map((q: C, i: number) => (
        <li key={i}>
          <p><span className="mr-1.5 font-semibold text-[var(--faint)]">{i + 1}.</span>{q.text || '…'}</p>
          <div className="mt-1.5 flex gap-1.5">
            {labels.map(([v, l]) => (
              <span key={v} className={cn('rounded-full border px-3 py-1 text-[12.5px] font-medium', reveal && q.answer === v ? 'border-transparent bg-[var(--ok)] text-white' : 'border-[var(--border-strong)] text-[var(--muted-foreground)]')}>
                {l}
              </span>
            ))}
          </div>
        </li>
      ))}
    </ol>
  );
}

function Blanks({ c, drag, reveal }: { c: C; drag: boolean; reveal: boolean }) {
  const { blanks, parts } = parseBlanks(c.text || '');
  const dis: string[] = !drag ? [] : Array.isArray(c.distractors) ? c.distractors : String(c.distractors || '').split(',').map((x) => x.trim()).filter(Boolean);
  const bank = drag ? [...blanks.map((b) => b[0]), ...dis].sort((a, b) => a.localeCompare(b)) : [];
  if (!blanks.length) return <Empty>Matnda {'{javob}'} ko‘rinishida bo‘sh joy qo‘ying</Empty>;
  return (
    <div className="space-y-3">
      {drag && (
        <div className="flex flex-wrap gap-1.5 rounded-[12px] border border-dashed border-[var(--border-strong)] p-2.5">
          {bank.map((w, i) => (
            <span key={i} className="rounded-[8px] bg-[var(--accent-soft)] px-2.5 py-1 text-[13px] font-medium text-[var(--accent-ink)] shadow-[0_1px_0_color-mix(in_oklab,var(--accent)_25%,transparent)]">{w}</span>
          ))}
        </div>
      )}
      <p className="whitespace-pre-wrap leading-[2.1]">
        {parts.map((p, i) =>
          typeof p === 'string' ? (
            <span key={i}>{p}</span>
          ) : (
            <span key={i} className="mx-0.5 inline-flex items-center gap-1 align-baseline">
              <span className="text-[11px] font-semibold text-[var(--faint)]">{p}</span>
              <span className={cn('inline-block min-w-20 border-b-2 px-1 text-center leading-tight', reveal ? 'border-[var(--ok)] font-medium text-[var(--ok)]' : 'border-[var(--border-strong)]')}>
                {reveal ? blanks[p - 1][0] : ' '}
              </span>
            </span>
          ),
        )}
      </p>
      {!drag && c.word_limit > 0 && <p className="text-[12px] text-[var(--faint)]">Ko‘pi bilan {c.word_limit} ta so‘z</p>}
    </div>
  );
}

function Matching({ c, reveal }: { c: C; reveal: boolean }) {
  const options: string[] = c.options || [];
  return (
    <div className="space-y-3">
      <div className="rounded-[12px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] p-3">
        {c.options_title && <p className="mb-1.5 text-[12.5px] font-semibold">{c.options_title}</p>}
        <ul className="space-y-1">
          {options.map((o, k) => (
            <li key={k} className="flex gap-2 text-[13.5px]"><span className="w-4 font-semibold text-[var(--muted-foreground)]">{LETTERS[k]}</span>{o || '…'}</li>
          ))}
        </ul>
      </div>
      <ol className="space-y-2">
        {(c.items || []).map((it: C, i: number) => (
          <li key={i} className="flex items-center gap-2.5">
            <span className="w-4 shrink-0 text-right font-semibold text-[var(--faint)]">{i + 1}</span>
            <span className="min-w-0 flex-1">{it.text || '…'}</span>
            <span className={cn('grid h-8 w-12 shrink-0 place-items-center rounded-[9px] border text-[13px] font-semibold', reveal ? 'border-transparent bg-[var(--ok)] text-white' : 'border-[var(--border-strong)] text-[var(--faint)]')}>
              {reveal ? LETTERS[it.answer] : '—'}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Ordering({ c, reveal }: { c: C; reveal: boolean }) {
  const [seed] = useState(() => Math.random());
  const qs: string[][] = (c.questions || []).map((q: C) => (typeof q.parts === 'string' ? q.parts.split('/') : q.parts || []).map((s: string) => s.trim()).filter(Boolean));
  return (
    <ol className="space-y-3">
      {qs.map((parts, i) => {
        const shown = reveal ? parts : [...parts].sort((a, b) => ((a.length * 7 + seed * 13) % 5) - ((b.length * 7 + seed * 13) % 5) || a.localeCompare(b));
        return (
          <li key={i} className="flex gap-2">
            <span className="w-4 shrink-0 pt-1 text-right font-semibold text-[var(--faint)]">{i + 1}</span>
            <div className="flex flex-wrap gap-1.5">
              {shown.length ? shown.map((p, k) => (
                <span key={k} className={cn('rounded-[9px] border px-2.5 py-1 text-[13px]', reveal ? 'border-[color-mix(in_oklab,var(--ok)_45%,transparent)] bg-[color-mix(in_oklab,var(--ok)_9%,transparent)]' : 'border-[var(--border-strong)] bg-[var(--card)] shadow-[0_1px_2px_rgb(15_23_42/0.08)]')}>
                  {reveal && <span className="mr-1 text-[11px] font-semibold text-[var(--ok)]">{k + 1}</span>}{p}
                </span>
              )) : <span className="text-[var(--faint)]">…</span>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function ImageLabel({ c, reveal }: { c: C; reveal: boolean }) {
  const options = Array.isArray(c.options) ? c.options : String(c.options || '').split(',').map((s) => s.trim()).filter(Boolean);
  return (
    <div className="space-y-3">
      {c.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={fileUrl(c.image) || ''} alt="" className="max-h-72 w-full rounded-[12px] object-contain" />
      ) : (
        <Empty>Xarita yoki diagramma rasmini yuklang</Empty>
      )}
      {options.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {options.map((o: string, i: number) => <span key={i} className="rounded-[8px] bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] px-2 py-0.5 text-[12.5px]">{o}</span>)}
        </div>
      )}
      <ol className="grid gap-2 sm:grid-cols-2">
        {(c.labels || []).map((l: C, i: number) => (
          <li key={i} className="flex items-center gap-2">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--foreground)] text-[12px] font-semibold text-[var(--background)]">{l.text || i + 1}</span>
            <Field value={reveal ? l.answer : ''} w="flex-1 mt-0" />
          </li>
        ))}
      </ol>
    </div>
  );
}
