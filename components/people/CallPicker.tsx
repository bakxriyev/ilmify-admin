'use client';

import { useEffect, useState } from 'react';
import { PhoneCall } from 'lucide-react';
import { SearchField, formatPhoneUz } from '@/components/kit';
import { studentsApi, type Student } from '@/services/studentApi';

/** Search a student by name or phone and pick them. */
export function CallPicker({ onPick }: { onPick: (studentId: number) => void }) {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Student[] | null>(null);

  useEffect(() => {
    const term = q.trim();
    setRows(null);
    if (term.length < 2) return;
    let live = true;
    const timer = setTimeout(() => {
      studentsApi
        .getAll({ search: term, limit: 8 })
        .then((r) => live && setRows(r.data || []))
        .catch(() => live && setRows([]));
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q]);

  return (
    <div className="max-w-md space-y-2">
      <SearchField value={q} onChange={setQ} placeholder="Ism yoki telefon raqami" className="w-full" />
      {rows && !rows.length && <p className="text-[13px] text-[var(--muted-foreground)]">Oʻquvchi topilmadi.</p>}
      {rows && rows.length > 0 && (
        <ul className="divide-y divide-[var(--border)] rounded-[14px] border border-[var(--border)]">
          {rows.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => onPick(Number(s.id))} className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[var(--accent-soft)]">
                <span className="min-w-0 truncate text-[14px] font-medium">{s.first_name} {s.last_name}</span>
                <span className="flex shrink-0 items-center gap-2 text-[13px] text-[var(--muted-foreground)]">
                  <span className="tabular">{s.phone_number ? formatPhoneUz(s.phone_number) : ''}</span>
                  <PhoneCall className="size-4" />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
