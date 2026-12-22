'use client';

import { Chip } from '@/components/kit';
import { cn } from '@/lib/utils';

export type GroupType = 'group' | 'single' | 'double' | 'triple';

/** Single, double and triple seat exactly 1, 2 and 3 students and differ mainly in price. */
export const GROUP_TYPES: { key: GroupType; label: string; hint: string; seats: number | null }[] = [
  { key: 'group', label: 'Oddiy', hint: 'Cheklanmagan', seats: null },
  { key: 'single', label: 'Single', hint: '1 kishilik', seats: 1 },
  { key: 'double', label: 'Double', hint: '2 kishilik', seats: 2 },
  { key: 'triple', label: 'Triple', hint: '3 kishilik', seats: 3 },
];

export const groupType = (key?: string | null) => GROUP_TYPES.find((t) => t.key === key) || GROUP_TYPES[0];

export function GroupTypePicker({ value, onChange }: { value: GroupType; onChange: (v: GroupType) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Guruh turi">
      {GROUP_TYPES.map((t) => {
        const on = value === t.key;
        return (
          <button
            key={t.key}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(t.key)}
            className={cn(
              'rounded-[12px] border px-2 py-2.5 text-center transition-[background-color,border-color,transform] duration-150 active:scale-[0.98]',
              on ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)] hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]',
            )}
          >
            <span className={cn('block text-[13.5px] font-semibold', on && 'text-[var(--accent-ink)]')}>{t.label}</span>
            <span className="block text-[11.5px] text-[var(--muted-foreground)]">{t.hint}</span>
          </button>
        );
      })}
    </div>
  );
}

/** "Double · 1/2" for small groups; nothing for an ordinary one. */
export function GroupTypeChip({ type, students }: { type?: string | null; students?: number }) {
  const t = groupType(type);
  if (!t.seats) return null;
  return (
    <Chip tone="accent">
      {t.label}
      {students === undefined ? '' : ` · ${students}/${t.seats}`}
    </Chip>
  );
}
