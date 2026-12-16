'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { cn } from '@/lib/utils';
import { branchKey } from '@/lib/branch';

/** A group as pickers need it: who teaches, which days, what time. */
export interface GroupOption {
  id: number;
  name: string;
  teacher: string;
  parity: 'odd' | 'even' | 'everyday' | null;
  time: string | null;
  level: string | null;
  students: number;
  trials: number;
}

export const PARITY_LABEL: Record<string, string> = { odd: 'Toq kunlar', even: 'Juft kunlar', everyday: 'Har kuni' };
export const PARITY_DAYS: Record<string, string> = { odd: 'Du · Ch · Ju', even: 'Se · Pa · Sh', everyday: 'Du–Sh' };

let cache: { at: number; v: GroupOption[]; branch: string } | null = null;
const fresh = () => !!cache && Date.now() - cache.at < 60_000 && cache.branch === branchKey();
export const forgetGroups = () => {
  cache = null;
};

/** Open groups of the center (cached for a minute). */
export function useCenterGroups(tick = 0) {
  const [groups, setGroups] = useState<GroupOption[] | null>(fresh() ? cache!.v : null);
  useEffect(() => {
    let live = true;
    if (fresh() && !tick) {
      setGroups(cache!.v);
      return;
    }
    api
      .get('/groups', { params: { limit: 500, page: 1, include: 'mainTeacher,lessons,level' } })
      .then((r) => {
        const rows = (r.data?.data || []) as any[]; // eslint-disable-line @typescript-eslint/no-explicit-any
        const v: GroupOption[] = rows
          .filter((g) => !g.closed_at)
          .map((g) => {
            const l = (g.lessons || []).find((x: { start_time?: string; time?: string }) => x.start_time || x.time);
            return {
              id: Number(g.id),
              name: g.name,
              teacher: [g.mainTeacher?.first_name, g.mainTeacher?.last_name].filter(Boolean).join(' '),
              parity: g.parity || null,
              time: (l?.start_time || l?.time || '').slice(0, 5) || null,
              level: g.level ? [g.level.title, g.level.name].filter(Boolean).join(' · ') : null,
              students: Number(g.student_count) || 0,
              trials: Number(g.trial_count) || 0,
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name));
        cache = { at: Date.now(), v, branch: branchKey() };
        if (live) setGroups(v);
      })
      .catch(() => live && setGroups([]));
    return () => {
      live = false;
    };
  }, [tick]);
  return groups;
}

/** Searchable list of groups: name, teacher, days and time on each row. */
export function GroupChooser({ groups, value, onChange, exclude }: { groups: GroupOption[] | null; value: number; onChange: (id: number) => void; exclude?: number }) {
  const [q, setQ] = useState('');
  const list = (groups || []).filter((g) => g.id !== exclude && (!q || `${g.name} ${g.teacher}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <div className="space-y-2">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Guruh yoki ustoz nomi…"
        aria-label="Guruhni qidirish"
        className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--background)] px-3 text-[14px] outline-none focus:border-[var(--accent)]"
      />
      <div role="listbox" aria-label="Guruhlar" className="max-h-[240px] space-y-1 overflow-y-auto pr-1">
        {!groups ? (
          <p className="py-6 text-center text-[13px] text-[var(--muted-foreground)]">Yuklanmoqda…</p>
        ) : list.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-[var(--muted-foreground)]">Guruh topilmadi</p>
        ) : (
          list.map((g) => (
            <button
              key={g.id}
              type="button"
              role="option"
              aria-selected={value === g.id}
              onClick={() => onChange(g.id)}
              className={cn(
                'flex w-full items-center gap-3 rounded-[12px] border px-3 py-2 text-left transition-colors',
                value === g.id ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-transparent hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]',
              )}
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">{g.name}</p>
                <p className="truncate text-[12px] text-[var(--muted-foreground)]">
                  {[g.teacher, g.parity ? PARITY_DAYS[g.parity] : null, g.time, g.level].filter(Boolean).join(' · ')}
                </p>
              </div>
              <span className="shrink-0 text-[12px] tabular-nums text-[var(--muted-foreground)]">{g.students} ta</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

export const initials = (a?: string, b?: string) => `${(a || '?')[0] || ''}${(b || '')[0] || ''}`.toUpperCase();
