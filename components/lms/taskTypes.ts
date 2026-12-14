import {
  AlignLeft, ArrowDownUp, CheckSquare, CircleDot, Highlighter, MapPinned, Mic, Move, PenLine, Spline, ToggleLeft, type LucideIcon,
} from 'lucide-react';
import type { TaskContent, TaskType } from '@/services/lmsApi';

export interface TypeMeta {
  type: TaskType;
  label: string;
  ielts: string;
  hint: string;
  icon: LucideIcon;
  empty: () => TaskContent;
}

/** Every English question type a teacher can build. */
export const TASK_TYPES: TypeMeta[] = [
  {
    type: 'mcq_single',
    label: 'Test — bitta javob',
    ielts: 'Multiple choice',
    hint: 'Savol va 2–10 variant, bittasi to‘g‘ri',
    icon: CircleDot,
    empty: () => ({ questions: [{ text: '', options: ['', '', ''], answer: 0 }] }),
  },
  {
    type: 'mcq_multi',
    label: 'Test — bir nechta javob',
    ielts: 'Choose TWO / THREE',
    hint: 'Bir nechta to‘g‘ri variant belgilanadi',
    icon: CheckSquare,
    empty: () => ({ questions: [{ text: '', options: ['', '', '', ''], answers: [] }] }),
  },
  {
    type: 'tfng',
    label: 'True / False / Not given',
    ielts: 'TFNG · YNNG',
    hint: 'Gaplar matnga mosmi yoki yo‘qmi',
    icon: ToggleLeft,
    empty: () => ({ variant: 'tfng', questions: [{ text: '', answer: 'T' }] }),
  },
  {
    type: 'gap_fill',
    label: 'Bo‘sh joyni yozish',
    ielts: 'Sentence · note · table · form · summary completion',
    hint: 'Matnda {javob} — o‘quvchi o‘zi yozadi',
    icon: PenLine,
    empty: () => ({ text: '', word_limit: 0 }),
  },
  {
    type: 'drag_words',
    label: 'So‘zlarni joylashtirish',
    ielts: 'Summary completion (word bank)',
    hint: 'Berilgan so‘zlardan bo‘sh joyga qo‘yadi',
    icon: Move,
    empty: () => ({ text: '', distractors: [] }),
  },
  {
    type: 'short_answer',
    label: 'Qisqa javob',
    ielts: 'Short-answer questions',
    hint: 'Savolga bir necha so‘z bilan javob',
    icon: AlignLeft,
    empty: () => ({ questions: [{ text: '', answers: [''] }], word_limit: 3 }),
  },
  {
    type: 'matching',
    label: 'Moslashtirish',
    ielts: 'Headings · information · features · sentence endings',
    hint: 'Har bandga ro‘yxatdan mos variant',
    icon: Spline,
    empty: () => ({ options: ['', '', ''], items: [{ text: '', answer: 0 }], reuse: true, options_title: '' }),
  },
  {
    type: 'ordering',
    label: 'Tartibga keltirish',
    ielts: 'Word / sentence order',
    hint: 'Bo‘laklarni to‘g‘ri tartibda yozasiz, o‘quvchiga aralash chiqadi',
    icon: ArrowDownUp,
    empty: () => ({ questions: [{ parts: [] }] }),
  },
  {
    type: 'image_label',
    label: 'Xarita / diagramma',
    ielts: 'Map · plan · diagram labelling',
    hint: 'Rasmdagi belgilarga nom beriladi',
    icon: MapPinned,
    empty: () => ({ image: '', options: [], labels: [{ text: 'A', answer: '' }] }),
  },
  {
    type: 'writing',
    label: 'Writing',
    ielts: 'Task 1 · Task 2 · letter · essay',
    hint: 'O‘quvchi matn yozadi, ustoz baholaydi',
    icon: Highlighter,
    empty: () => ({ prompt: '', min_words: 150 }),
  },
  {
    type: 'speaking',
    label: 'Speaking',
    ielts: 'Part 1 · 2 · 3',
    hint: 'O‘quvchi ovoz yozib yuboradi, ustoz baholaydi',
    icon: Mic,
    empty: () => ({ prompt: '', seconds: 120 }),
  },
];

export const typeMeta = (t: TaskType) => TASK_TYPES.find((x) => x.type === t)!;

/** Blanks of a "{answer|alt}" text, numbered from 1. */
export function parseBlanks(text: string) {
  const blanks: string[][] = [];
  const parts: (string | number)[] = [];
  let last = 0;
  const re = /\{([^{}]+)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    blanks.push(m[1].split('|').map((s) => s.trim()).filter(Boolean));
    parts.push(blanks.length);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return { blanks, parts };
}

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
