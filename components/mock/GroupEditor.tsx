'use client';

// Editor for one IELTS question group. Answers are typed inline where they belong:
// "Name: Anna [Kowalski]" becomes a numbered blank whose answer is Kowalski; "[3 March / March 3]" accepts either.
import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Check, CheckSquare, CircleDot, FileText, ImagePlus, ListOrdered, Loader2, Map as MapIcon, MessageSquareText, Plus, Shuffle, ToggleLeft, X,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { mockApi, type MockContent, type MockGroup, type MockSkill, type MockType } from '@/services/mockApi';
import { apiError, fileUrl } from '@/services/superApi';
import { cn } from '@/lib/utils';

type C = MockContent;
type Patch = (p: Partial<C>) => void;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv'];

interface TypeMeta { type: MockType; label: string; hint: string; icon: LucideIcon; skills: MockSkill[]; instructions: string; empty: () => C }
export const MOCK_TYPES: TypeMeta[] = [
  {
    type: 'gap', label: 'Completion', icon: FileText, skills: ['listening', 'reading'],
    hint: 'Form, note, table, sentence, summary, flow-chart. Javobni qavs ichida yozasiz.',
    instructions: 'Complete the notes below. Write ONE WORD AND/OR A NUMBER for each answer.',
    empty: () => ({ layout: 'notes', text: '', word_limit: 'ONE WORD AND/OR A NUMBER' }),
  },
  {
    type: 'mcq_single', label: 'Multiple choice', icon: CircleDot, skills: ['listening', 'reading'],
    hint: 'A, B, C… dan bitta to‘g‘ri javob.',
    instructions: 'Choose the correct letter, A, B or C.',
    empty: () => ({ questions: [{ text: '', options: ['', '', ''], answer: 0 }] }),
  },
  {
    type: 'mcq_multi', label: 'Choose TWO / THREE', icon: CheckSquare, skills: ['listening', 'reading'],
    hint: 'Bitta savol, bir nechta to‘g‘ri javob. Har biri alohida ball.',
    instructions: 'Choose TWO letters, A–E.',
    empty: () => ({ text: '', options: ['', '', '', '', ''], answers: [] }),
  },
  {
    type: 'tfng', label: 'True / False / Not Given', icon: ToggleLeft, skills: ['reading'],
    hint: 'Matndagi ma’lumotga mosligi.',
    instructions: 'Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.',
    empty: () => ({ statements: [{ text: '', answer: 'TRUE' }] }),
  },
  {
    type: 'ynng', label: 'Yes / No / Not Given', icon: ToggleLeft, skills: ['reading'],
    hint: 'Muallifning fikriga mosligi.',
    instructions: 'Do the following statements agree with the views of the writer? Write YES, NO or NOT GIVEN.',
    empty: () => ({ statements: [{ text: '', answer: 'YES' }] }),
  },
  {
    type: 'matching', label: 'Matching', icon: Shuffle, skills: ['listening', 'reading'],
    hint: 'Headings, information, features, sentence endings.',
    instructions: 'Choose the correct heading for each paragraph from the list of headings below.',
    empty: () => ({ layout: 'headings', options: ['', '', ''], questions: [{ text: 'Paragraph A', answer: 0 }], reuse: false }),
  },
  {
    type: 'gap_bank', label: 'Summary (so‘zlar ro‘yxati)', icon: ListOrdered, skills: ['listening', 'reading'],
    hint: 'Bo‘shliqlar ro‘yxatdagi so‘zlardan tanlanadi.',
    instructions: 'Complete the summary using the list of words, A–H, below.',
    empty: () => ({ text: '', bank: [], blanks: [] }),
  },
  {
    type: 'map', label: 'Map / plan labelling', icon: MapIcon, skills: ['listening'],
    hint: 'Xarita yoki reja rasmida harflar.',
    instructions: 'Label the map below. Write the correct letter, A–H, next to the questions.',
    empty: () => ({ image: '', options: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], questions: [{ text: '', answer: 0 }] }),
  },
  {
    type: 'short', label: 'Short answer', icon: MessageSquareText, skills: ['listening', 'reading'],
    hint: 'Savolga qisqa yozma javob.',
    instructions: 'Answer the questions below. Write NO MORE THAN THREE WORDS for each answer.',
    empty: () => ({ questions: [{ text: '', answer: '' }], word_limit: 'NO MORE THAN THREE WORDS' }),
  },
];
export const typeMeta = (t: MockType) => MOCK_TYPES.find((m) => m.type === t)!;

/* ------------------------------------------------------------ inline [answer] markup <-> stored content */

const toAlts = (a: string) => a.split('/').map((x) => x.trim()).filter(Boolean).join('|');
const fromAlts = (a: string) => String(a ?? '').split('|').join(' / ');

/** "Name: [Kowalski]" -> { text: "Name: {1}", answers: ["Kowalski"] } */
function parseMarked(src: string) {
  const answers: string[] = [];
  const text = src.replace(/\[([^\]]*)\]/g, (_m, a: string) => {
    answers.push(a.trim());
    return `{${answers.length}}`;
  });
  return { text, answers };
}
const markText = (text: string, answerOf: (k: number) => string) => String(text || '').replace(/\{(\d+)\}/g, (_m, n) => `[${answerOf(Number(n) - 1)}]`);

interface Draft { gapText?: string; bankText?: string; distractors?: string; tableText?: string }

/** Turns the editor's draft into the content the server stores. */
function build(type: MockType, c: C, dr: Draft): C {
  if (type === 'gap') {
    if (c.layout === 'table') {
      const rows = String(dr.tableText || '').split('\n').filter((l) => l.trim());
      const answers: string[] = [];
      const table = rows.map((r) =>
        r.split(/\s*\|\s*(?![^[]*\])/).map((cell) =>
          cell.replace(/\[([^\]]*)\]/g, (_m, a: string) => {
            answers.push(a.trim());
            return `{${answers.length}}`;
          }),
        ),
      );
      return { layout: 'table', table, blanks: answers.map((a) => ({ answer: toAlts(a) })), word_limit: c.word_limit || '' };
    }
    const { text, answers } = parseMarked(dr.gapText || '');
    return { layout: c.layout || 'notes', text, blanks: answers.map((a) => ({ answer: toAlts(a) })), word_limit: c.word_limit || '' };
  }
  if (type === 'gap_bank') {
    const { text, answers } = parseMarked(dr.bankText || '');
    const extra = String(dr.distractors || '').split(',').map((x) => x.trim()).filter(Boolean);
    const bank = [...new Set([...answers, ...extra])].sort((a, b) => a.localeCompare(b));
    return { text, bank, blanks: answers.map((a) => ({ answer: bank.indexOf(a) })) };
  }
  if (type === 'mcq_multi') return { ...c, pick: (c.answers || []).length };
  if (type === 'short') return { ...c, questions: (c.questions || []).map((q: C) => ({ text: q.text, answer: toAlts(q.answer || '') })) };
  return c;
}

function draftOf(type: MockType, c: C): Draft {
  if (type === 'gap' && c.layout === 'table') {
    const blanks = c.blanks || [];
    return { tableText: (c.table || []).map((r: string[]) => r.map((cell) => markText(cell, (k) => fromAlts(blanks[k]?.answer))).join(' | ')).join('\n') };
  }
  if (type === 'gap') return { gapText: markText(c.text, (k) => fromAlts((c.blanks || [])[k]?.answer)) };
  if (type === 'gap_bank') {
    const used = new Set((c.blanks || []).map((b: C) => b.answer));
    return {
      bankText: markText(c.text, (k) => (c.bank || [])[(c.blanks || [])[k]?.answer] ?? ''),
      distractors: (c.bank || []).filter((_w: string, i: number) => !used.has(i)).join(', '),
    };
  }
  return {};
}

function countOf(type: MockType, c: C, dr: Draft) {
  const b = build(type, c, dr);
  switch (type) {
    case 'gap': case 'gap_bank': return (b.blanks || []).length;
    case 'mcq_multi': return b.pick || 0;
    case 'tfng': case 'ynng': return (c.statements || []).length;
    default: return (c.questions || []).length;
  }
}

/* ------------------------------------------------------------ dialog */

export function GroupEditor({ skill, partId, group, firstNumber, open, onClose, onSaved }: {
  skill: MockSkill;
  partId: number;
  group: MockGroup | null;
  firstNumber: number;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [type, setType] = useState<MockType | null>(group?.type ?? null);
  const [instructions, setInstructions] = useState(group?.instructions ?? '');
  const [c, setC] = useState<C>(() => (group ? { ...group.content, questions: group.type === 'short' ? (group.content.questions || []).map((q: C) => ({ ...q, answer: fromAlts(q.answer) })) : group.content.questions } : {}));
  const [dr, setDr] = useState<Draft>(() => (group ? draftOf(group.type, group.content) : {}));
  const [busy, setBusy] = useState(false);
  const set: Patch = (p) => setC((x) => ({ ...x, ...p }));
  const count = type ? countOf(type, c, dr) : 0;

  const pick = (t: MockType) => {
    const m = typeMeta(t);
    setType(t);
    setC(m.empty());
    setDr({});
    if (!instructions) setInstructions(m.instructions);
  };

  const save = async () => {
    if (!type) return;
    setBusy(true);
    try {
      const body = { type, instructions: instructions.trim(), content: build(type, c, dr) };
      const r = group ? await mockApi.updateGroup(group.id, body) : await mockApi.createGroup(partId, body);
      toast.success(`Saqlandi · ${r.count} ta savol`);
      onSaved();
      onClose();
    } catch (e) {
      toast.error(apiError(e, 'Saqlab bo‘lmadi'));
    } finally {
      setBusy(false);
    }
  };

  const types = MOCK_TYPES.filter((m) => m.skills.includes(skill));
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex h-[min(92dvh,860px)] max-w-[min(900px,calc(100vw-16px))] flex-col gap-0 overflow-hidden p-0 outline-none sm:max-w-[min(900px,calc(100vw-32px))]">
        <DialogHeader className="flex-row items-center gap-3 space-y-0 border-b border-[var(--border)] px-5 py-3.5 pr-12">
          {type && !group && (
            <button type="button" onClick={() => setType(null)} className="grid size-8 place-items-center rounded-[10px] text-[var(--muted-foreground)] hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]" aria-label="Savol turini o‘zgartirish">
              <ArrowLeft className="size-4" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate text-[16px]">{type ? typeMeta(type).label : 'Savol turini tanlang'}</DialogTitle>
            <DialogDescription className="truncate text-[12.5px]">
              {type ? `Savollar ${firstNumber}${count > 1 ? `–${firstNumber + count - 1}` : ''}` : `${skill === 'listening' ? 'Listening' : 'Reading'} uchun IELTS savol turlari`}
            </DialogDescription>
          </div>
        </DialogHeader>

        {!type ? (
          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {types.map((m) => (
                <li key={m.type}>
                  <button
                    type="button"
                    onClick={() => pick(m.type)}
                    className="group flex h-full w-full gap-3 rounded-[16px] border border-[var(--border)] p-3.5 text-left transition-[border-color,transform,box-shadow] duration-150 hover:-translate-y-px hover:border-[var(--accent)] hover:shadow-[0_8px_22px_-14px_rgb(10_80_200/0.5)] active:translate-y-0"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-ink)]"><m.icon className="size-[19px]" strokeWidth={1.9} /></span>
                    <span className="min-w-0">
                      <span className="block text-[14.5px] font-semibold">{m.label}</span>
                      <span className="mt-1 block text-[12.5px] leading-snug text-[var(--muted-foreground)]">{m.hint}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
            <div className="space-y-1.5">
              <Label htmlFor="mg-ins">Ko‘rsatma (nomzod ko‘radi)</Label>
              <Textarea id="mg-ins" rows={2} value={instructions} onChange={(e) => setInstructions(e.target.value)} />
            </div>
            {type === 'gap' && <GapForm c={c} set={set} dr={dr} setDr={setDr} first={firstNumber} />}
            {type === 'gap_bank' && <BankForm dr={dr} setDr={setDr} first={firstNumber} />}
            {type === 'mcq_single' && <McqForm c={c} set={set} first={firstNumber} />}
            {type === 'mcq_multi' && <MultiForm c={c} set={set} />}
            {(type === 'tfng' || type === 'ynng') && <TfForm yn={type === 'ynng'} c={c} set={set} first={firstNumber} />}
            {type === 'matching' && <MatchForm c={c} set={set} first={firstNumber} />}
            {type === 'map' && <MapForm c={c} set={set} first={firstNumber} />}
            {type === 'short' && <ShortForm c={c} set={set} first={firstNumber} />}
          </div>
        )}

        {type && (
          <div className="flex items-center gap-2 border-t border-[var(--border)] px-5 py-3">
            <p className="min-w-0 flex-1 truncate text-[12.5px] text-[var(--muted-foreground)] tabular-nums">{count} ta savol · {firstNumber}{count > 1 ? `–${firstNumber + count - 1}` : ''}</p>
            <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
            <Button onClick={save} disabled={busy || !count}>{busy ? <Loader2 className="animate-spin" /> : <Check />} Saqlash</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------ per-type forms */

const list = <T,>(a: T[] | undefined) => a || [];
const upd = <T,>(a: T[], i: number, v: T) => a.map((x, j) => (j === i ? v : x));
const del = <T,>(a: T[], i: number) => a.filter((_, j) => j !== i);

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap rounded-[10px] bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] p-0.5">
      {options.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)} className={cn('h-8 min-w-9 rounded-[8px] px-2.5 text-[12.5px] font-semibold transition-colors', value === v ? 'bg-[var(--card)] text-[var(--foreground)] shadow-[0_1px_3px_rgb(15_23_42/0.12)]' : 'text-[var(--muted-foreground)]')}>
          {l}
        </button>
      ))}
    </div>
  );
}

function Num({ n }: { n: number }) {
  return <span className="grid h-8 min-w-8 shrink-0 place-items-center rounded-[8px] border border-[var(--border-strong)] px-1.5 text-[12.5px] font-semibold tabular-nums">{n}</span>;
}

function Remove({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="grid size-8 shrink-0 place-items-center rounded-[8px] text-[var(--faint)] hover:text-[var(--bad)]">
      <X className="size-3.5" />
    </button>
  );
}

function AddBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex h-10 w-full items-center justify-center gap-1.5 rounded-[12px] border border-dashed border-[var(--border-strong)] text-[13px] font-medium text-[var(--muted-foreground)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-ink)]">
      <Plus className="size-4" /> {children}
    </button>
  );
}

function Tip({ children }: { children: React.ReactNode }) {
  return <p className="rounded-[12px] bg-[var(--accent-soft)] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[var(--accent-ink)]">{children}</p>;
}

/** Shows how the marked text will look, blanks numbered. */
function MarkedPreview({ text, first }: { text: string; first: number }) {
  const parts = useMemo(() => {
    let k = 0;
    return String(text || '').split(/(\[[^\]]*\])/g).map((p, i) => {
      if (!/^\[.*\]$/.test(p)) return <span key={i}>{p}</span>;
      const n = first + k++;
      return (
        <span key={i} className="mx-0.5 inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-strong)] bg-[var(--card)] px-1.5 align-baseline text-[12.5px]">
          <b className="tabular-nums">{n}</b>
          <span className="text-[var(--ok)]">{p.slice(1, -1)}</span>
        </span>
      );
    });
  }, [text, first]);
  if (!String(text || '').trim()) return null;
  return <div className="whitespace-pre-wrap rounded-[14px] border border-[var(--border)] bg-[color-mix(in_oklab,var(--foreground)_2.5%,transparent)] p-3.5 text-[13.5px] leading-[2]">{parts}</div>;
}

function GapForm({ c, set, dr, setDr, first }: { c: C; set: Patch; dr: Draft; setDr: (d: Draft) => void; first: number }) {
  const table = c.layout === 'table';
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[13px] font-medium">Ko‘rinish</span>
        <Segmented
          label="Ko‘rinish"
          value={c.layout || 'notes'}
          options={[['notes', 'Notes'], ['form', 'Form'], ['table', 'Table'], ['sentences', 'Sentences'], ['summary', 'Summary'], ['flowchart', 'Flow-chart']]}
          onChange={(v) => {
            if (v === 'table' && !table) setDr({ tableText: dr.gapText || '' });
            if (v !== 'table' && table) setDr({ gapText: dr.tableText || '' });
            set({ layout: v });
          }}
        />
      </div>
      <Tip>
        Javobni kvadrat qavsga yozing: <b>Name: Anna [Kowalski]</b>. Bir nechta to‘g‘ri variant: <b>[3 March / March 3]</b>. Qavs ichidagi so‘z (masalan, <b>[(the) river]</b>) yozilmasa ham qabul qilinadi.
        {table && <> Jadvalda har qator alohida satrda, ustunlar <b>|</b> bilan ajratiladi; birinchi qator sarlavha.</>}
      </Tip>
      {table ? (
        <Textarea rows={8} value={dr.tableText || ''} onChange={(e) => setDr({ ...dr, tableText: e.target.value })} placeholder={'Day | Activity | Cost\nMonday | [Swimming] | £[5]\nTuesday | Yoga | £[7 / seven]'} className="font-mono text-[13px]" />
      ) : (
        <Textarea rows={10} value={dr.gapText || ''} onChange={(e) => setDr({ ...dr, gapText: e.target.value })} placeholder={'Urban beekeeping\n• Bees kept on roofs since the [1980s]\n• Gardens near hives produce more [fruit]'} />
      )}
      <MarkedPreview text={table ? String(dr.tableText || '').replace(/\|/g, '   ') : dr.gapText || ''} first={first} />
      <div className="space-y-1.5">
        <Label htmlFor="mg-wl">So‘z cheklovi</Label>
        <Input id="mg-wl" value={c.word_limit || ''} onChange={(e) => set({ word_limit: e.target.value })} placeholder="ONE WORD AND/OR A NUMBER" />
      </div>
    </div>
  );
}

function BankForm({ dr, setDr, first }: { dr: Draft; setDr: (d: Draft) => void; first: number }) {
  return (
    <div className="space-y-3">
      <Tip>Matnni yozing va javob so‘zlarini qavsga oling: <b>The hippocampus keeps memories for a [short] time.</b> So‘zlar ro‘yxati qavsdagi so‘zlar va chalg‘ituvchi so‘zlardan avtomatik tuziladi.</Tip>
      <Textarea rows={7} value={dr.bankText || ''} onChange={(e) => setDr({ ...dr, bankText: e.target.value })} />
      <MarkedPreview text={dr.bankText || ''} first={first} />
      <div className="space-y-1.5">
        <Label htmlFor="mg-dis">Chalg‘ituvchi so‘zlar (vergul bilan)</Label>
        <Input id="mg-dis" value={dr.distractors || ''} onChange={(e) => setDr({ ...dr, distractors: e.target.value })} placeholder="long, early, exercise" />
      </div>
    </div>
  );
}

function OptionRows({ options, onChange, right, onRight, multi, mark = (k) => LETTERS[k], min = 2 }: {
  options: string[]; onChange: (o: string[]) => void; right?: (k: number) => boolean; onRight?: (k: number) => void; multi?: boolean; mark?: (k: number) => string; min?: number;
}) {
  return (
    <div className="space-y-1.5">
      {options.map((o, k) => (
        <div key={k} className="flex items-center gap-2">
          {onRight ? (
            <button
              type="button"
              onClick={() => onRight(k)}
              aria-pressed={right?.(k)}
              aria-label={`${mark(k)} variantini to‘g‘ri deb belgilash`}
              className={cn('grid size-8 shrink-0 place-items-center text-[12px] font-semibold transition-colors', multi ? 'rounded-[8px]' : 'rounded-full', right?.(k) ? 'bg-[var(--ok)] text-white' : 'border border-[var(--border-strong)] text-[var(--muted-foreground)] hover:border-[var(--ok)]')}
            >
              {right?.(k) ? <Check className="size-4" /> : mark(k)}
            </button>
          ) : (
            <span className="grid size-8 shrink-0 place-items-center text-[12.5px] font-semibold text-[var(--accent-ink)]">{mark(k)}</span>
          )}
          <Input value={o} onChange={(e) => onChange(upd(options, k, e.target.value))} placeholder={`${mark(k)} variant`} className="h-9" />
          {options.length > min && <Remove label="Variantni o‘chirish" onClick={() => onChange(del(options, k))} />}
        </div>
      ))}
      {options.length < 15 && (
        <button type="button" onClick={() => onChange([...options, ''])} className="ml-10 text-[12.5px] font-medium text-[var(--accent-ink)] underline-offset-4 hover:underline">+ Variant</button>
      )}
    </div>
  );
}

function McqForm({ c, set, first }: { c: C; set: Patch; first: number }) {
  const qs: C[] = list(c.questions);
  const setQ = (i: number, q: C) => set({ questions: upd(qs, i, q) });
  return (
    <div className="space-y-3">
      {qs.map((q, i) => (
        <div key={i} className="rounded-[16px] border border-[var(--border)] p-3.5">
          <div className="mb-2 flex items-center gap-2">
            <Num n={first + i} />
            <Input value={q.text || ''} onChange={(e) => setQ(i, { ...q, text: e.target.value })} placeholder="Savol matni" />
            {qs.length > 1 && <Remove label="Savolni o‘chirish" onClick={() => set({ questions: del(qs, i) })} />}
          </div>
          <OptionRows
            options={list(q.options)}
            onChange={(o) => setQ(i, { ...q, options: o, answer: Math.min(q.answer ?? 0, o.length - 1) })}
            right={(k) => q.answer === k}
            onRight={(k) => setQ(i, { ...q, answer: k })}
          />
        </div>
      ))}
      <AddBtn onClick={() => set({ questions: [...qs, { text: '', options: ['', '', ''], answer: 0 }] })}>Savol qo‘shish</AddBtn>
      <p className="text-[12px] text-[var(--faint)]">Harf ustiga bosib to‘g‘ri javobni belgilang.</p>
    </div>
  );
}

function MultiForm({ c, set }: { c: C; set: Patch }) {
  const answers: number[] = list(c.answers);
  const opts: string[] = list(c.options);
  return (
    <div className="space-y-3">
      <Input value={c.text || ''} onChange={(e) => set({ text: e.target.value })} placeholder="Which TWO problems did the students have?" />
      <OptionRows
        multi
        options={opts}
        onChange={(o) => set({ options: o, answers: answers.filter((x) => x < o.length) })}
        right={(k) => answers.includes(k)}
        onRight={(k) => set({ answers: answers.includes(k) ? answers.filter((x) => x !== k) : [...answers, k].sort((a, b) => a - b) })}
        min={3}
      />
      <p className="text-[12px] text-[var(--faint)]">Belgilangan har bir to‘g‘ri harf alohida savol hisoblanadi: {answers.length} ta. Nomzod aynan shuncha harf tanlaydi.</p>
    </div>
  );
}

function TfForm({ yn, c, set, first }: { yn: boolean; c: C; set: Patch; first: number }) {
  const qs: C[] = list(c.statements);
  const choices: [string, string][] = yn ? [['YES', 'Yes'], ['NO', 'No'], ['NOT GIVEN', 'NG']] : [['TRUE', 'True'], ['FALSE', 'False'], ['NOT GIVEN', 'NG']];
  return (
    <div className="space-y-2">
      {qs.map((q, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <Num n={first + i} />
          <Input value={q.text} onChange={(e) => set({ statements: upd(qs, i, { ...q, text: e.target.value }) })} placeholder="Gap" className="min-w-0 flex-1" />
          <Segmented label={`${first + i}-javob`} value={q.answer} options={choices} onChange={(v) => set({ statements: upd(qs, i, { ...q, answer: v }) })} />
          {qs.length > 1 && <Remove label="Gapni o‘chirish" onClick={() => set({ statements: del(qs, i) })} />}
        </div>
      ))}
      <AddBtn onClick={() => set({ statements: [...qs, { text: '', answer: yn ? 'YES' : 'TRUE' }] })}>Gap qo‘shish</AddBtn>
    </div>
  );
}

function MatchForm({ c, set, first }: { c: C; set: Patch; first: number }) {
  const qs: C[] = list(c.questions);
  const opts: string[] = list(c.options);
  const roman = c.layout === 'headings';
  const mark = (k: number) => (roman ? ROMAN[k] : LETTERS[k]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[13px] font-medium">Turi</span>
        <Segmented label="Matching turi" value={c.layout || 'headings'} options={[['headings', 'Headings'], ['information', 'Information'], ['features', 'Features'], ['endings', 'Sentence endings']]} onChange={(v) => set({ layout: v })} />
      </div>
      <div className="space-y-1.5">
        <Label>{roman ? 'Sarlavhalar ro‘yxati' : c.layout === 'endings' ? 'Gap oxirlari' : 'Variantlar'}</Label>
        <OptionRows options={opts} onChange={(o) => set({ options: o })} mark={mark} />
      </div>
      <div className="space-y-2">
        <Label>Savollar va to‘g‘ri javob</Label>
        {qs.map((q, i) => (
          <div key={i} className="flex items-center gap-2">
            <Num n={first + i} />
            <Input value={q.text} onChange={(e) => set({ questions: upd(qs, i, { ...q, text: e.target.value }) })} placeholder={roman ? `Paragraph ${LETTERS[i]}` : 'Savol'} className="min-w-0 flex-1" />
            <select value={q.answer ?? 0} onChange={(e) => set({ questions: upd(qs, i, { ...q, answer: Number(e.target.value) }) })} className="h-9 rounded-[10px] border border-[var(--border-strong)] bg-[var(--card)] px-2 text-[13px]" aria-label={`${first + i}-savol javobi`}>
              {opts.map((o, k) => <option key={k} value={k}>{mark(k)}{o ? ` · ${o.slice(0, 28)}` : ''}</option>)}
            </select>
            {qs.length > 1 && <Remove label="Savolni o‘chirish" onClick={() => set({ questions: del(qs, i) })} />}
          </div>
        ))}
        <AddBtn onClick={() => set({ questions: [...qs, { text: roman ? `Paragraph ${LETTERS[qs.length]}` : '', answer: 0 }] })}>Savol qo‘shish</AddBtn>
      </div>
      <label className="flex items-center gap-2 text-[13px]">
        <Switch checked={!!c.reuse} onCheckedChange={(v) => set({ reuse: v })} /> Bitta variant bir necha marta ishlatilishi mumkin
      </label>
    </div>
  );
}

function MapForm({ c, set, first }: { c: C; set: Patch; first: number }) {
  const qs: C[] = list(c.questions);
  const opts: string[] = list(c.options);
  const [busy, setBusy] = useState(false);
  const url = fileUrl(c.image);
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label>Xarita yoki reja rasmi *</Label>
        {url ? (
          <div className="relative overflow-hidden rounded-[12px] border border-[var(--border)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="" className="max-h-72 w-full object-contain" />
            <button type="button" onClick={() => set({ image: '' })} aria-label="Rasmni olib tashlash" className="lg-control absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full"><X className="size-3.5" /></button>
          </div>
        ) : (
          <label className="flex h-24 cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-dashed border-[var(--border-strong)] text-[13px] text-[var(--muted-foreground)] hover:border-[var(--accent)] hover:text-[var(--accent-ink)]">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} {busy ? 'Yuklanmoqda…' : 'Rasm yuklash (harflar rasmda bo‘lsin)'}
            <input type="file" className="sr-only" accept="image/png,image/jpeg,image/webp" onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setBusy(true);
              try { set({ image: (await mockApi.upload(f)).url }); } catch (err) { toast.error(apiError(err, 'Rasm yuklanmadi')); } finally { setBusy(false); }
            }} />
          </label>
        )}
      </div>
      <div className="flex items-center gap-3">
        <Label>Rasmdagi harflar</Label>
        <select value={opts.length} onChange={(e) => set({ options: LETTERS.slice(0, Number(e.target.value)).split('') })} className="h-9 rounded-[10px] border border-[var(--border-strong)] bg-[var(--card)] px-2 text-[13px]">
          {[3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => <option key={n} value={n}>A–{LETTERS[n - 1]}</option>)}
        </select>
      </div>
      <div className="space-y-2">
        {qs.map((q, i) => (
          <div key={i} className="flex items-center gap-2">
            <Num n={first + i} />
            <Input value={q.text} onChange={(e) => set({ questions: upd(qs, i, { ...q, text: e.target.value }) })} placeholder="Joy nomi, masalan: Café" className="min-w-0 flex-1" />
            <select value={q.answer ?? 0} onChange={(e) => set({ questions: upd(qs, i, { ...q, answer: Number(e.target.value) }) })} className="h-9 rounded-[10px] border border-[var(--border-strong)] bg-[var(--card)] px-2 text-[13px]" aria-label={`${first + i}-savol javobi`}>
              {opts.map((o, k) => <option key={k} value={k}>{o}</option>)}
            </select>
            {qs.length > 1 && <Remove label="Savolni o‘chirish" onClick={() => set({ questions: del(qs, i) })} />}
          </div>
        ))}
        <AddBtn onClick={() => set({ questions: [...qs, { text: '', answer: 0 }] })}>Joy qo‘shish</AddBtn>
      </div>
    </div>
  );
}

function ShortForm({ c, set, first }: { c: C; set: Patch; first: number }) {
  const qs: C[] = list(c.questions);
  return (
    <div className="space-y-3">
      <Tip>Bir nechta to‘g‘ri javob bo‘lsa, <b>/</b> bilan ajrating: <b>mudflats / the mudflats</b>.</Tip>
      {qs.map((q, i) => (
        <div key={i} className="grid gap-2 sm:grid-cols-[auto_minmax(0,1.6fr)_minmax(0,1fr)_auto] sm:items-center">
          <Num n={first + i} />
          <Input value={q.text} onChange={(e) => set({ questions: upd(qs, i, { ...q, text: e.target.value }) })} placeholder="Savol" />
          <Input value={q.answer} onChange={(e) => set({ questions: upd(qs, i, { ...q, answer: e.target.value }) })} placeholder="To‘g‘ri javob" className="border-[color-mix(in_oklab,var(--ok)_40%,var(--border))]" />
          {qs.length > 1 ? <Remove label="Savolni o‘chirish" onClick={() => set({ questions: del(qs, i) })} /> : <span />}
        </div>
      ))}
      <AddBtn onClick={() => set({ questions: [...qs, { text: '', answer: '' }] })}>Savol qo‘shish</AddBtn>
      <div className="space-y-1.5">
        <Label htmlFor="mg-swl">So‘z cheklovi</Label>
        <Input id="mg-swl" value={c.word_limit || ''} onChange={(e) => set({ word_limit: e.target.value })} />
      </div>
    </div>
  );
}
