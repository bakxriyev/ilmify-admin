'use client';

import { STATUS_NAME, type MockSession } from '@/services/mockApi';
import { cn } from '@/lib/utils';

export function StatusPill({ s, always }: { s: Pick<MockSession, 'status' | 'is_active'>; always?: boolean }) {
  const tone =
    s.status === 'live' ? 'bg-[color-mix(in_oklab,var(--bad)_12%,transparent)] text-[var(--bad)]'
    : s.status === 'finished' ? 'bg-[color-mix(in_oklab,var(--ok)_12%,transparent)] text-[var(--ok)]'
    : s.status === 'cancelled' || !s.is_active ? 'bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[var(--muted-foreground)]'
    : 'bg-[var(--accent-soft)] text-[var(--accent-ink)]';
  return (
    <span className={cn('shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold', always ? 'inline-flex' : 'hidden sm:inline-flex', tone)}>
      {s.status === 'live' && <span className="size-1.5 animate-pulse rounded-full bg-current" />}
      {s.status === 'scheduled' && !s.is_active ? 'Nofaol' : STATUS_NAME[s.status]}
    </span>
  );
}

/** An IELTS band in a small chip, coloured by level. */
export function BandChip({ v, size = 'sm' }: { v: number | null | undefined; size?: 'sm' | 'lg' }) {
  if (v === null || v === undefined) return <span className="text-[var(--faint)]">—</span>;
  const tone = v >= 7 ? 'text-[var(--ok)] bg-[color-mix(in_oklab,var(--ok)_12%,transparent)]' : v >= 5.5 ? 'text-[var(--accent-ink)] bg-[var(--accent-soft)]' : 'text-[var(--warn)] bg-[color-mix(in_oklab,var(--warn)_13%,transparent)]';
  return <span className={cn('inline-grid place-items-center rounded-[8px] font-bold tabular-nums', size === 'lg' ? 'h-10 min-w-12 px-2 text-[18px]' : 'h-7 min-w-9 px-1.5 text-[13px]', tone)}>{Number(v).toFixed(1)}</span>;
}

export function IconBtn({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className={cn('grid size-8 place-items-center rounded-[9px] text-[var(--faint)] transition-colors disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-[15px]', danger ? 'hover:bg-[color-mix(in_oklab,var(--bad)_10%,transparent)] hover:text-[var(--bad)]' : 'hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] hover:text-[var(--foreground)]')}>
      {children}
    </button>
  );
}

export const WEB_URL = (process.env.NEXT_PUBLIC_WEB_URL || 'https://www.ilmify-edu.uz').replace(/\/$/, '');
/**
 * The CD exam computer, with no center or other id in the address. Set NEXT_PUBLIC_CD_URL to
 * https://cd.ilmify-edu.uz once that domain is attached to the web project on Vercel.
 */
export const CD_URL = (process.env.NEXT_PUBLIC_CD_URL || `${WEB_URL}/cd`).replace(/\/$/, '');

export function centerId(): number {
  try {
    return Number(JSON.parse(localStorage.getItem('admin') || '{}').center_id) || 0;
  } catch {
    return 0;
  }
}
