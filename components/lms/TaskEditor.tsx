'use client';

import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowLeft, Check, FileAudio, ImagePlus, Loader2, Plus, Trash2, Wand2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { lmsApi, type Task, type TaskContent, type TaskType } from '@/services/lmsApi';
import { apiError, fileUrl } from '@/services/superApi';
import { cn } from '@/lib/utils';
import { LETTERS, parseBlanks, TASK_TYPES, typeMeta } from './taskTypes';
import { TaskPreview } from './TaskPreview';

type C = TaskContent;
type Set = (patch: Partial<C>) => void;

export function TaskEditor({
  exerciseId, task, open, onClose, onSaved,
}: {
  exerciseId: number;
  task: Task | null;
  open: boolean;
  onClose: () => void;
  onSaved: (t: Task) => void;
}) {
  const [type, setType] = useState<TaskType | null>(task?.type ?? null);
  const [title, setTitle] = useState(task?.title ?? '');
  const [instructions, setInstructions] = useState(task?.instructions ?? '');
  const [content, setContent] = useState<C>(task?.content ?? {});
  const [pane, setPane] = useState<'edit' | 'preview'>('edit');
  const [reveal, setReveal] = useState(true);
  const [busy, setBusy] = useState(false);
  const set: Set = (p) => setContent((c) => ({ ...c, ...p }));

  const pick = (t: TaskType) => {
    const m = typeMeta(t);
    setType(t);
    setContent(m.empty());
    if (!title) setTitle('');
  };

  const save = async () => {
    if (!type) return;
    setBusy(true);
    try {
      const body = { type, title: title.trim(), instructions: instructions.trim(), content: clean(type, content) };
      const t = task ? await lmsApi.updateTask(task.id, body) : await lmsApi.createTask(exerciseId, body);
      toast.success(`Saqlandi · ${t.q_count} ta savol`);
      onSaved(t);
      onClose();
    } catch (e) {
      toast.error(apiError(e, 'Saqlab bo‘lmadi'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex h-[min(92dvh,860px)] max-w-[min(1120px,calc(100vw-16px))] flex-col gap-0 overflow-hidden p-0 outline-none sm:max-w-[min(1120px,calc(100vw-32px))]">
        <DialogHeader className="flex-row items-center gap-3 space-y-0 border-b border-[var(--border)] px-5 py-3.5 pr-12">
          {type && !task && (
            <button type="button" onClick={() => setType(null)} className="grid size-8 place-items-center rounded-[10px] text-[var(--muted-foreground)] hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]" aria-label="Savol turini o‘zgartirish">
              <ArrowLeft className="size-4" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate text-[16px]">{type ? typeMeta(type).label : 'Savol turini tanlang'}</DialogTitle>
            <DialogDescription className="truncate text-[12.5px]">{type ? typeMeta(type).ielts : 'Ingliz tilidagi barcha topshiriq turlari'}</DialogDescription>
          </div>
          {type && (
            <div className="lg-chrome flex h-9 rounded-[11px] p-0.5 lg:hidden">
              {(['edit', 'preview'] as const).map((p) => (
                <button key={p} type="button" onClick={() => setPane(p)} className={cn('rounded-[9px] px-3 text-[13px] font-medium', pane === p ? 'lg-lens' : 'text-[var(--muted-foreground)]')}>
                  {p === 'edit' ? 'Tahrir' : 'Ko‘rinish'}
                </button>
              ))}
            </div>
          )}
        </DialogHeader>

        {!type ? (
          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {TASK_TYPES.map((m) => (
                <li key={m.type}>
                  <button
                    type="button"
                    onClick={() => pick(m.type)}
                    className="group flex h-full w-full gap-3 rounded-[16px] border border-[var(--border)] p-3.5 text-left transition-[border-color,transform,box-shadow] duration-150 hover:-translate-y-px hover:border-[var(--accent)] hover:shadow-[0_8px_22px_-14px_rgb(10_80_200/0.5)] active:translate-y-0"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-ink)]">
                      <m.icon className="size-[19px]" strokeWidth={1.9} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[14.5px] font-semibold">{m.label}</span>
                      <span className="mt-0.5 block text-[12px] text-[var(--faint)]">{m.ielts}</span>
                      <span className="mt-1 block text-[12.5px] leading-snug text-[var(--muted-foreground)]">{m.hint}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
            <div className={cn('min-h-0 space-y-5 overflow-y-auto p-5', pane === 'preview' && 'max-lg:hidden')}>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="tk-title">Sarlavha</Label>
                  <Input id="tk-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Masalan, Fill in the blanks using the given words" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tk-ins">Ko‘rsatma</Label>
                  <Input id="tk-ins" value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Write NO MORE THAN TWO WORDS" />
                </div>
              </div>
              <TypeForm type={type} c={content} set={set} />
              <MediaFields c={content} set={set} needImage={type === 'image_label'} />
            </div>
            <div className={cn('min-h-0 overflow-y-auto border-l border-[var(--border)] bg-[color-mix(in_oklab,var(--foreground)_2.5%,transparent)] p-5', pane === 'edit' && 'max-lg:hidden')}>
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-[13px] font-semibold text-[var(--muted-foreground)]">O‘quvchi shunday ko‘radi</p>
                <label className="flex items-center gap-2 text-[12.5px] text-[var(--muted-foreground)]">
                  To‘g‘ri javoblar <Switch checked={reveal} onCheckedChange={setReveal} aria-label="To‘g‘ri javoblarni ko‘rsatish" />
                </label>
              </div>
              <div className="rounded-[18px] bg-[var(--card)] p-4 shadow-[0_1px_0_var(--border),0_8px_24px_-18px_rgb(15_23_42/0.35)]">
                {title && <p className="text-[15px] font-semibold">{title}</p>}
                {instructions && <p className="mt-0.5 text-[13px] italic text-[var(--muted-foreground)]">{instructions}</p>}
                <div className={cn(title || instructions ? 'mt-3' : '')}>
                  <TaskPreview type={type} c={content} reveal={reveal} />
                </div>
              </div>
            </div>
          </div>
        )}

        {type && (
          <div className="flex items-center gap-2 border-t border-[var(--border)] px-5 py-3">
            <p className="min-w-0 flex-1 truncate text-[12.5px] text-[var(--muted-foreground)]">{countHint(type, content)}</p>
            <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
            <Button onClick={save} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Check />} Saqlash</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function countHint(type: TaskType, c: C) {
  switch (type) {
    case 'gap_fill':
    case 'drag_words':
      return `${parseBlanks(c.text || '').blanks.length} ta bo‘sh joy`;
    case 'matching':
      return `${(c.items || []).length} ta band · ${(c.options || []).length} ta variant`;
    case 'image_label':
      return `${(c.labels || []).length} ta belgi`;
    case 'writing':
    case 'speaking':
      return 'Ustoz baholaydi (0–100)';
    default:
      return `${(c.questions || []).length} ta savol`;
  }
}

/** Shapes the form state into what the server stores. */
function clean(type: TaskType, c: C): C {
  if (type === 'drag_words') return { ...c, distractors: typeof c.distractors === 'string' ? c.distractors.split(',').map((s: string) => s.trim()).filter(Boolean) : c.distractors };
  if (type === 'image_label' && typeof c.options === 'string') return { ...c, options: c.options.split(',').map((s: string) => s.trim()).filter(Boolean) };
  if (type === 'ordering') return { ...c, questions: (c.questions || []).map((q: C) => ({ parts: typeof q.parts === 'string' ? q.parts : (q.parts || []).join(' / ') })) };
  if (type === 'short_answer') return { ...c, questions: (c.questions || []).map((q: C) => ({ text: q.text, answers: (q.answers || []).filter((a: string) => a.trim()) })) };
  return c;
}

/* ------------------------------------------------------------ type forms */

function TypeForm({ type, c, set }: { type: TaskType; c: C; set: Set }) {
  switch (type) {
    case 'mcq_single':
    case 'mcq_multi':
      return <McqForm multi={type === 'mcq_multi'} c={c} set={set} />;
    case 'tfng':
      return <TfngForm c={c} set={set} />;
    case 'gap_fill':
    case 'drag_words':
      return <BlanksForm drag={type === 'drag_words'} c={c} set={set} />;
    case 'short_answer':
      return <ShortForm c={c} set={set} />;
    case 'matching':
      return <MatchingForm c={c} set={set} />;
    case 'ordering':
      return <OrderingForm c={c} set={set} />;
    case 'image_label':
      return <LabelForm c={c} set={set} />;
    case 'writing':
    case 'speaking':
      return <OpenForm speaking={type === 'speaking'} c={c} set={set} />;
  }
}

const list = <T,>(arr: T[] | undefined) => arr || [];
const upd = <T,>(arr: T[], i: number, v: T) => arr.map((x, j) => (j === i ? v : x));
const del = <T,>(arr: T[], i: number) => arr.filter((_, j) => j !== i);

function QCard({ n, onRemove, children }: { n: number; onRemove?: () => void; children: React.ReactNode }) {
  return (
    <div className="rounded-[16px] border border-[var(--border)] p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[12.5px] font-semibold text-[var(--muted-foreground)]">{n}-savol</span>
        {onRemove && (
          <button type="button" onClick={onRemove} aria-label={`${n}-savolni o‘chirish`} className="grid size-7 place-items-center rounded-[8px] text-[var(--faint)] hover:bg-[color-mix(in_oklab,var(--bad)_10%,transparent)] hover:text-[var(--bad)]">
            <Trash2 className="size-3.5" />
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function AddBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex h-10 w-full items-center justify-center gap-1.5 rounded-[12px] border border-dashed border-[var(--border-strong)] text-[13px] font-medium text-[var(--muted-foreground)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-ink)]">
      <Plus className="size-4" /> {children}
    </button>
  );
}

function McqForm({ multi, c, set }: { multi: boolean; c: C; set: Set }) {
  const qs: C[] = list(c.questions);
  const setQ = (i: number, q: C) => set({ questions: upd(qs, i, q) });
  return (
    <div className="space-y-3">
      {qs.map((q, i) => {
        const opts: string[] = list(q.options);
        const isRight = (k: number) => (multi ? list<number>(q.answers).includes(k) : q.answer === k);
        const toggle = (k: number) =>
          multi
            ? setQ(i, { ...q, answers: isRight(k) ? list<number>(q.answers).filter((x) => x !== k) : [...list<number>(q.answers), k] })
            : setQ(i, { ...q, answer: k });
        return (
          <QCard key={i} n={i + 1} onRemove={qs.length > 1 ? () => set({ questions: del(qs, i) }) : undefined}>
            <Input value={q.text || ''} onChange={(e) => setQ(i, { ...q, text: e.target.value })} placeholder="Savol matni (ixtiyoriy, masalan: She ___ to work by bus.)" />
            <div className="mt-2 space-y-1.5">
              {opts.map((o, k) => (
                <div key={k} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggle(k)}
                    aria-pressed={isRight(k)}
                    aria-label={`${LETTERS[k]} variantini to‘g‘ri deb belgilash`}
                    className={cn('grid size-8 shrink-0 place-items-center text-[12px] font-semibold transition-colors', multi ? 'rounded-[8px]' : 'rounded-full', isRight(k) ? 'bg-[var(--ok)] text-white' : 'border border-[var(--border-strong)] text-[var(--muted-foreground)] hover:border-[var(--ok)]')}
                  >
                    {isRight(k) ? <Check className="size-4" /> : LETTERS[k]}
                  </button>
                  <Input value={o} onChange={(e) => setQ(i, { ...q, options: upd(opts, k, e.target.value) })} placeholder={`${LETTERS[k]} variant`} className="h-9" />
                  {opts.length > 2 && (
                    <button
                      type="button"
                      aria-label="Variantni o‘chirish"
                      onClick={() => {
                        const answers = list<number>(q.answers).filter((x) => x !== k).map((x) => (x > k ? x - 1 : x));
                        setQ(i, { ...q, options: del(opts, k), answers, answer: q.answer === k ? 0 : q.answer > k ? q.answer - 1 : q.answer });
                      }}
                      className="grid size-8 shrink-0 place-items-center rounded-[8px] text-[var(--faint)] hover:text-[var(--bad)]"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {opts.length < 10 && (
                <button type="button" onClick={() => setQ(i, { ...q, options: [...opts, ''] })} className="ml-10 text-[12.5px] font-medium text-[var(--accent-ink)] hover:underline underline-offset-4">
                  + Variant
                </button>
              )}
            </div>
          </QCard>
        );
      })}
      <AddBtn onClick={() => set({ questions: [...qs, multi ? { text: '', options: ['', '', '', ''], answers: [] } : { text: '', options: ['', '', ''], answer: 0 }] })}>Savol qo‘shish</AddBtn>
      <p className="text-[12px] text-[var(--faint)]">Harf ustiga bosib to‘g‘ri {multi ? 'javoblarni' : 'javobni'} belgilang.</p>
    </div>
  );
}

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex shrink-0 rounded-[10px] bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] p-0.5">
      {options.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)} className={cn('h-8 min-w-9 rounded-[8px] px-2.5 text-[12.5px] font-semibold transition-colors', value === v ? 'bg-[var(--card)] text-[var(--foreground)] shadow-[0_1px_3px_rgb(15_23_42/0.12)]' : 'text-[var(--muted-foreground)]')}>
          {l}
        </button>
      ))}
    </div>
  );
}

function TfngForm({ c, set }: { c: C; set: Set }) {
  const qs: C[] = list(c.questions);
  const yn = c.variant === 'ynng';
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <span className="text-[13px] font-medium">Variant</span>
        <Segmented label="Variant" value={c.variant || 'tfng'} options={[['tfng', 'True / False / NG'], ['ynng', 'Yes / No / NG']]} onChange={(v) => set({ variant: v })} />
      </div>
      {qs.map((q, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-5 shrink-0 text-right text-[12.5px] font-semibold text-[var(--faint)]">{i + 1}</span>
          <Input value={q.text} onChange={(e) => set({ questions: upd(qs, i, { ...q, text: e.target.value }) })} placeholder="Gap" />
          <Segmented label={`${i + 1}-gap javobi`} value={q.answer} options={[['T', yn ? 'Y' : 'T'], ['F', yn ? 'N' : 'F'], ['NG', 'NG']]} onChange={(v) => set({ questions: upd(qs, i, { ...q, answer: v }) })} />
          {qs.length > 1 && (
            <button type="button" aria-label="Gapni o‘chirish" onClick={() => set({ questions: del(qs, i) })} className="grid size-8 shrink-0 place-items-center rounded-[8px] text-[var(--faint)] hover:text-[var(--bad)]">
              <X className="size-3.5" />
            </button>
          )}
        </div>
      ))}
      <AddBtn onClick={() => set({ questions: [...qs, { text: '', answer: 'T' }] })}>Gap qo‘shish</AddBtn>
    </div>
  );
}

function BlanksForm({ drag, c, set }: { drag: boolean; c: C; set: Set }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const { blanks } = parseBlanks(c.text || '');
  const wrap = () => {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b, value } = el;
    if (a === b) {
      toast('Avval matndan so‘zni belgilang', { icon: '✍️' });
      return;
    }
    const sel = value.slice(a, b).trim();
    set({ text: `${value.slice(0, a)}{${sel}}${value.slice(b)}` });
  };
  const distractors = Array.isArray(c.distractors) ? c.distractors.join(', ') : c.distractors || '';
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <div className="flex items-end justify-between gap-2">
          <Label htmlFor="bl-text">Matn</Label>
          <Button type="button" size="sm" variant="outline" onClick={wrap} className="h-8">
            <Wand2 /> Belgilanganni bo‘sh joy qilish
          </Button>
        </div>
        <Textarea
          id="bl-text"
          ref={ref}
          rows={7}
          value={c.text || ''}
          onChange={(e) => set({ text: e.target.value })}
          placeholder={'I {usually} get up at 7. Then I {take} a shower and have {breakfast}.\nMuqobil javoblar: {doesn\'t|does not}'}
          className="font-[450] leading-relaxed"
        />
        <p className="text-[12px] text-[var(--faint)]">
          To‘g‘ri javobni jingalak qavsga oling: <code className="rounded bg-[color-mix(in_oklab,var(--foreground)_7%,transparent)] px-1">{'{javob}'}</code>. Bir nechta to‘g‘ri variant: <code className="rounded bg-[color-mix(in_oklab,var(--foreground)_7%,transparent)] px-1">{'{colour|color}'}</code>. Katta-kichik harf va tinish belgisi farq qilmaydi.
        </p>
      </div>
      {blanks.length > 0 && (
        <ol className="flex flex-wrap gap-1.5">
          {blanks.map((b, i) => (
            <li key={i} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[var(--accent-soft)] pl-1 pr-2.5 text-[12.5px] text-[var(--accent-ink)]">
              <span className="grid size-5 place-items-center rounded-full bg-[var(--card)] text-[11px] font-semibold">{i + 1}</span>
              {b.join(' / ')}
            </li>
          ))}
        </ol>
      )}
      {drag ? (
        <div className="space-y-1.5">
          <Label htmlFor="bl-dis">Ortiqcha so‘zlar (chalg‘itish uchun)</Label>
          <Input id="bl-dis" value={distractors} onChange={(e) => set({ distractors: e.target.value })} placeholder="never, sleep, lunch" />
          <p className="text-[12px] text-[var(--faint)]">Vergul bilan. O‘quvchi so‘zlar qutisida to‘g‘ri javoblar bilan aralash ko‘radi.</p>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <Label htmlFor="bl-wl" className="shrink-0">So‘z chegarasi</Label>
          <Input id="bl-wl" type="number" min={0} max={10} value={c.word_limit || 0} onChange={(e) => set({ word_limit: Number(e.target.value) || 0 })} className="h-9 w-20" />
          <span className="text-[12px] text-[var(--faint)]">0 — chegarasiz. «NO MORE THAN TWO WORDS» = 2</span>
        </div>
      )}
    </div>
  );
}

function ShortForm({ c, set }: { c: C; set: Set }) {
  const qs: C[] = list(c.questions);
  return (
    <div className="space-y-3">
      {qs.map((q, i) => (
        <QCard key={i} n={i + 1} onRemove={qs.length > 1 ? () => set({ questions: del(qs, i) }) : undefined}>
          <Input value={q.text} onChange={(e) => set({ questions: upd(qs, i, { ...q, text: e.target.value }) })} placeholder="How does Tom go to work?" />
          <Input
            className="mt-2"
            value={list<string>(q.answers).join(' | ')}
            onChange={(e) => set({ questions: upd(qs, i, { ...q, answers: e.target.value.split('|').map((s) => s.trimStart()) }) })}
            placeholder="To‘g‘ri javoblar: by bus | bus"
          />
        </QCard>
      ))}
      <AddBtn onClick={() => set({ questions: [...qs, { text: '', answers: [''] }] })}>Savol qo‘shish</AddBtn>
      <div className="flex items-center gap-3">
        <Label htmlFor="sa-wl" className="shrink-0">So‘z chegarasi</Label>
        <Input id="sa-wl" type="number" min={0} max={10} value={c.word_limit || 0} onChange={(e) => set({ word_limit: Number(e.target.value) || 0 })} className="h-9 w-20" />
      </div>
    </div>
  );
}

function MatchingForm({ c, set }: { c: C; set: Set }) {
  const options: string[] = list(c.options);
  const items: C[] = list(c.items);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="space-y-2">
        <Input value={c.options_title || ''} onChange={(e) => set({ options_title: e.target.value })} placeholder="Variantlar sarlavhasi: List of headings" className="h-9" />
        {options.map((o, k) => (
          <div key={k} className="flex items-center gap-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-[8px] bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[12px] font-semibold">{LETTERS[k]}</span>
            <Input value={o} onChange={(e) => set({ options: upd(options, k, e.target.value) })} placeholder={`${LETTERS[k]} variant`} className="h-9" />
            {options.length > 2 && (
              <button
                type="button"
                aria-label="Variantni o‘chirish"
                onClick={() => set({ options: del(options, k), items: items.map((it) => ({ ...it, answer: it.answer === k ? 0 : it.answer > k ? it.answer - 1 : it.answer })) })}
                className="grid size-8 shrink-0 place-items-center text-[var(--faint)] hover:text-[var(--bad)]"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        ))}
        <AddBtn onClick={() => set({ options: [...options, ''] })}>Variant</AddBtn>
        <label className="flex items-center gap-2 text-[12.5px] text-[var(--muted-foreground)]">
          <Switch checked={c.reuse !== false} onCheckedChange={(v) => set({ reuse: v })} aria-label="Variantni qayta ishlatish" /> Bitta variant bir necha bandga mos kelishi mumkin
        </label>
      </div>
      <div className="space-y-2">
        {items.map((it, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="w-5 shrink-0 text-right text-[12.5px] font-semibold text-[var(--faint)]">{i + 1}</span>
            <Input value={it.text} onChange={(e) => set({ items: upd(items, i, { ...it, text: e.target.value }) })} placeholder="Band (paragraf, gap boshi…)" className="h-9" />
            <select
              value={it.answer}
              onChange={(e) => set({ items: upd(items, i, { ...it, answer: Number(e.target.value) }) })}
              aria-label={`${i + 1}-band javobi`}
              className="h-9 w-16 shrink-0 rounded-[10px] border border-[var(--border-strong)] bg-[var(--background)] px-2 text-[13px] font-semibold"
            >
              {options.map((_, k) => <option key={k} value={k}>{LETTERS[k]}</option>)}
            </select>
            {items.length > 1 && (
              <button type="button" aria-label="Bandni o‘chirish" onClick={() => set({ items: del(items, i) })} className="grid size-8 shrink-0 place-items-center text-[var(--faint)] hover:text-[var(--bad)]">
                <X className="size-3.5" />
              </button>
            )}
          </div>
        ))}
        <AddBtn onClick={() => set({ items: [...items, { text: '', answer: 0 }] })}>Band</AddBtn>
      </div>
    </div>
  );
}

function OrderingForm({ c, set }: { c: C; set: Set }) {
  const qs: C[] = list(c.questions);
  const str = (q: C) => (typeof q.parts === 'string' ? q.parts : list<string>(q.parts).join(' / '));
  return (
    <div className="space-y-3">
      {qs.map((q, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-5 shrink-0 text-right text-[12.5px] font-semibold text-[var(--faint)]">{i + 1}</span>
          <Input value={str(q)} onChange={(e) => set({ questions: upd(qs, i, { parts: e.target.value }) })} placeholder="I / always / brush / my teeth" />
          {qs.length > 1 && (
            <button type="button" aria-label="O‘chirish" onClick={() => set({ questions: del(qs, i) })} className="grid size-8 shrink-0 place-items-center text-[var(--faint)] hover:text-[var(--bad)]">
              <X className="size-3.5" />
            </button>
          )}
        </div>
      ))}
      <AddBtn onClick={() => set({ questions: [...qs, { parts: '' }] })}>Gap qo‘shish</AddBtn>
      <p className="text-[12px] text-[var(--faint)]">Bo‘laklarni to‘g‘ri tartibda «/» bilan yozing. O‘quvchiga aralashtirib ko‘rsatiladi.</p>
    </div>
  );
}

function LabelForm({ c, set }: { c: C; set: Set }) {
  const labels: C[] = list(c.labels);
  const options = Array.isArray(c.options) ? c.options.join(', ') : c.options || '';
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="lb-opt">Variantlar (ixtiyoriy)</Label>
        <Input id="lb-opt" value={options} onChange={(e) => set({ options: e.target.value })} placeholder="bank, park, cafe, library" />
        <p className="text-[12px] text-[var(--faint)]">Bo‘sh qolsa, o‘quvchi javobni o‘zi yozadi.</p>
      </div>
      {labels.map((l, i) => (
        <div key={i} className="flex items-center gap-2">
          <Input value={l.text} onChange={(e) => set({ labels: upd(labels, i, { ...l, text: e.target.value }) })} placeholder="Belgi (A, 1…)" className="h-9 w-24 shrink-0" />
          <Input value={l.answer} onChange={(e) => set({ labels: upd(labels, i, { ...l, answer: e.target.value }) })} placeholder="To‘g‘ri javob" className="h-9" />
          {labels.length > 1 && (
            <button type="button" aria-label="Belgini o‘chirish" onClick={() => set({ labels: del(labels, i) })} className="grid size-8 shrink-0 place-items-center text-[var(--faint)] hover:text-[var(--bad)]">
              <X className="size-3.5" />
            </button>
          )}
        </div>
      ))}
      <AddBtn onClick={() => set({ labels: [...labels, { text: LETTERS[labels.length] || '', answer: '' }] })}>Belgi qo‘shish</AddBtn>
    </div>
  );
}

function OpenForm({ speaking, c, set }: { speaking: boolean; c: C; set: Set }) {
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="op-p">{speaking ? 'Savol' : 'Topshiriq'}</Label>
        <Textarea id="op-p" rows={5} value={c.prompt || ''} onChange={(e) => set({ prompt: e.target.value })} placeholder={speaking ? 'Describe a place you like to visit. You should say…' : 'Some people think… Discuss both views and give your opinion.'} />
      </div>
      <div className="flex items-center gap-3">
        <Label htmlFor="op-n" className="shrink-0">{speaking ? 'Vaqt, soniya' : 'Kamida so‘z'}</Label>
        <Input
          id="op-n"
          type="number"
          min={0}
          value={speaking ? c.seconds || 120 : c.min_words || 0}
          onChange={(e) => set(speaking ? { seconds: Number(e.target.value) || 0 } : { min_words: Number(e.target.value) || 0 })}
          className="h-9 w-24"
        />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- media */

function MediaFields({ c, set, needImage }: { c: C; set: Set; needImage: boolean }) {
  const [open, setOpen] = useState(!!(c.passage || c.audio || c.image) || needImage);
  return (
    <div className="rounded-[16px] border border-[var(--border)]">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between px-4 py-3 text-left">
        <span>
          <span className="block text-[14px] font-semibold">Matn, audio, rasm</span>
          <span className="block text-[12.5px] text-[var(--muted-foreground)]">Reading matni, listening audiosi yoki xarita</span>
        </span>
        <Plus className={cn('size-4 text-[var(--faint)] transition-transform duration-200', open && 'rotate-45')} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-[var(--border)] p-4">
          <div className="space-y-1.5">
            <Label htmlFor="md-pass">Matn (passage)</Label>
            <Textarea id="md-pass" rows={4} value={c.passage || ''} onChange={(e) => set({ passage: e.target.value })} placeholder="Ixtiyoriy" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Upload kind="audio" value={c.audio} onChange={(v) => set({ audio: v })} />
            <Upload kind="image" value={c.image} onChange={(v) => set({ image: v })} required={needImage} />
          </div>
        </div>
      )}
    </div>
  );
}

function Upload({ kind, value, onChange, required }: { kind: 'audio' | 'image'; value?: string; onChange: (v: string) => void; required?: boolean }) {
  const [busy, setBusy] = useState(false);
  const url = fileUrl(value);
  return (
    <div className="min-w-0 space-y-1.5">
      <Label>{kind === 'audio' ? 'Audio (listening)' : 'Rasm'}{required && ' *'}</Label>
      {url ? (
        <div className="relative overflow-hidden rounded-[12px] border border-[var(--border)]">
          {kind === 'audio' ? (
            <audio src={url} controls className="h-11 w-full" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" className="max-h-40 w-full object-contain" />
          )}
          <button type="button" onClick={() => onChange('')} aria-label="Olib tashlash" className="lg-control absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full">
            <X className="size-3.5" />
          </button>
        </div>
      ) : (
        <label className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-dashed border-[var(--border-strong)] text-[13px] text-[var(--muted-foreground)] hover:border-[var(--accent)] hover:text-[var(--accent-ink)]">
          {busy ? <Loader2 className="size-4 animate-spin" /> : kind === 'audio' ? <FileAudio className="size-4" /> : <ImagePlus className="size-4" />}
          {busy ? 'Yuklanmoqda…' : kind === 'audio' ? 'MP3 yuklash' : 'Rasm yuklash'}
          <input
            type="file"
            className="sr-only"
            accept={kind === 'audio' ? 'audio/*' : 'image/png,image/jpeg,image/webp'}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setBusy(true);
              try {
                onChange((await lmsApi.upload(f)).url);
              } catch (err) {
                toast.error(apiError(err, 'Fayl yuklanmadi'));
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
      )}
    </div>
  );
}
