'use client';

import { THEME_BG, type Theme } from '@/services/lmsApi';
import { cn } from '@/lib/utils';

const THEMES = Object.keys(THEME_BG) as Theme[];

export function ThemePick({ value, onChange }: { value: Theme; onChange: (t: Theme) => void }) {
  return (
    <div role="radiogroup" aria-label="Rang" className="flex flex-wrap gap-2">
      {THEMES.map((t) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={value === t}
          aria-label={t}
          onClick={() => onChange(t)}
          className={cn('size-8 rounded-full transition-transform duration-150 active:scale-95', value === t ? 'ring-2 ring-[var(--foreground)] ring-offset-2 ring-offset-[var(--background)]' : 'hover:scale-105')}
          style={{ background: THEME_BG[t] }}
        />
      ))}
    </div>
  );
}
