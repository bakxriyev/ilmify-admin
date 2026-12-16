'use client';

import { useEffect, useState } from 'react';
import { groupsApi } from '@/services/groupsApi';
import { branchKey } from '@/lib/branch';

export interface GroupLite { id: number; name: string; teacher: string }

let cache: GroupLite[] | null = null;
let cacheBranch = '';
const KEY = 'lms_last_group';

/** The center's groups, cached for the session; also remembers the last picked group. */
export function useGroups() {
  const [groups, setGroups] = useState<GroupLite[] | null>(cacheBranch === branchKey() ? cache : null);
  useEffect(() => {
    if (cache && cacheBranch === branchKey()) return;
    let live = true;
    groupsApi
      .getAll({ limit: 500, include: 'mainTeacher' })
      .then((r) => {
        cacheBranch = branchKey();
        cache = (r.data || [])
          .map((g) => ({ id: Number(g.id), name: g.name, teacher: g.mainTeacher ? `${g.mainTeacher.first_name} ${g.mainTeacher.last_name}`.trim() : '' }))
          .sort((a, b) => a.name.localeCompare(b.name));
        if (live) setGroups(cache);
      })
      .catch(() => live && setGroups([]));
    return () => {
      live = false;
    };
  }, []);
  return groups;
}

export const lastGroup = () => (typeof window === 'undefined' ? 0 : Number(localStorage.getItem(KEY)) || 0);
export const rememberGroup = (id: number) => localStorage.setItem(KEY, String(id));

export function GroupPicker({ groups, value, onChange }: { groups: GroupLite[] | null; value: number; onChange: (id: number) => void }) {
  return (
    <select
      aria-label="Guruh"
      value={value || ''}
      onChange={(e) => {
        const id = Number(e.target.value);
        rememberGroup(id);
        onChange(id);
      }}
      disabled={!groups}
      className="h-10 min-w-0 max-w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--card)] px-3 pr-8 text-[14px] font-medium sm:w-72"
    >
      {!groups && <option>Yuklanmoqda…</option>}
      {groups && !value && <option value="">Guruhni tanlang</option>}
      {groups?.map((g) => (
        <option key={g.id} value={g.id}>
          {g.name}{g.teacher ? ` · ${g.teacher}` : ''}
        </option>
      ))}
    </select>
  );
}
