'use client';

/**
 * Page kit: the shared vocabulary of the admin's list pages (students, parents,
 * teachers, groups, payments). Content sits on thick near-opaque surfaces over
 * the ambient field; one accent; colour only ever means state.
 */

import * as React from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Search, X, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { BrandLoader } from '@/components/shell/BrandLoader';

/* -------------------------------------------------------------------------- */
/* Page frame                                                                  */
/* -------------------------------------------------------------------------- */

export function PageShell({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('kit-page mx-auto w-full max-w-[1520px] px-3 pt-2 pb-10 md:px-1 md:pt-3', className)}>
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  count,
  subtitle,
  actions,
}: {
  title: string;
  count?: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="kit-rise flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between" style={{ ['--i' as string]: 0 }}>
      <div className="min-w-0">
        <h1 className="flex items-baseline gap-2.5 text-[26px] font-semibold leading-[1.15] tracking-[-0.022em] text-[var(--foreground)] md:text-[30px]">
          <span className="truncate">{title}</span>
          {count != null && (
            <span className="tabular text-[17px] font-medium tracking-normal text-[var(--faint)] md:text-[19px]">{count}</span>
          )}
        </h1>
        {subtitle && <p className="mt-1.5 text-[13.5px] text-[var(--muted-foreground)]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:justify-end">{actions}</div>}
    </header>
  );
}

/* -------------------------------------------------------------------------- */
/* Stats: one surface, hairline-divided cells                                  */
/* -------------------------------------------------------------------------- */

export type Tone = 'neutral' | 'accent' | 'ok' | 'warn' | 'bad' | 'violet' | 'teal';

const TONE_INK: Record<Tone, string> = {
  neutral: 'var(--muted-foreground)',
  accent: 'var(--accent)',
  ok: 'var(--ok)',
  warn: 'var(--warn)',
  bad: 'var(--bad)',
  violet: 'var(--violet)',
  teal: 'var(--teal)',
};

export interface StatItem {
  label: string;
  value: React.ReactNode;
  icon?: LucideIcon;
  tone?: Tone;
  hint?: React.ReactNode;
}

export function Stats({ items }: { items: StatItem[] }) {
  return (
    <section
      className="kit-rise lg-surface grid grid-cols-2 overflow-hidden rounded-[20px] md:grid-cols-[repeat(var(--n),minmax(0,1fr))]"
      style={{ ['--i' as string]: 1, ['--n' as string]: items.length }}
    >
      {items.map((s, i) => {
        const Icon = s.icon;
        const ink = TONE_INK[s.tone ?? 'neutral'];
        return (
          <div
            key={s.label}
            className={cn(
              'relative min-w-0 px-4 py-3.5 md:px-5 md:py-4',
              'border-[var(--border)]',
              i % 2 === 1 && 'border-l',
              i >= 2 && 'border-t md:border-t-0',
              i > 0 && 'md:border-l',
            )}
          >
            <div className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--muted-foreground)]">
              {Icon && (
                <span
                  className="grid size-6 shrink-0 place-items-center rounded-[8px]"
                  style={{ color: ink, background: `color-mix(in oklab, ${ink} 13%, transparent)` }}
                >
                  <Icon className="size-[14px]" strokeWidth={2.2} />
                </span>
              )}
              <span className="truncate">{s.label}</span>
            </div>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="tabular whitespace-nowrap text-[22px] font-semibold leading-none tracking-[-0.02em] text-[var(--foreground)] md:text-[26px]">
                {s.value}
              </span>
              {s.hint && <span className="whitespace-nowrap text-[12px] text-[var(--faint)]">{s.hint}</span>}
            </div>
          </div>
        );
      })}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Panel: the surface that holds the work                                     */
/* -------------------------------------------------------------------------- */

export function Panel({
  children,
  className,
  index = 2,
}: {
  children: React.ReactNode;
  className?: string;
  index?: number;
}) {
  return (
    <section
      className={cn('kit-rise lg-surface min-w-0 overflow-hidden rounded-[22px]', className)}
      style={{ ['--i' as string]: index }}
    >
      {children}
    </section>
  );
}

/** Toolbar row at the top of a panel. Wraps on narrow screens. */
export function PanelBar({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2 border-b border-[var(--border)] px-3 py-3 md:px-4', className)}>
      {children}
    </div>
  );
}

export function PanelTitle({ title, meta }: { title: React.ReactNode; meta?: React.ReactNode }) {
  return (
    <div className="mr-auto flex min-w-0 items-baseline gap-2 pl-1">
      <h2 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-[var(--foreground)]">{title}</h2>
      {meta && <span className="tabular truncate text-[12.5px] text-[var(--faint)]">{meta}</span>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Controls                                                                   */
/* -------------------------------------------------------------------------- */

export const SearchField = React.forwardRef<
  HTMLInputElement,
  {
    value: string;
    onChange: (v: string) => void;
    placeholder?: string;
    className?: string;
    autoFocus?: boolean;
  }
>(function SearchField({ value, onChange, placeholder = 'Qidirish…', className, autoFocus }, ref) {
  return (
    <label
      className={cn(
        'kit-field group relative flex h-9 min-w-0 items-center gap-2 rounded-[11px] px-3',
        className,
      )}
    >
      <Search className="size-4 shrink-0 text-[var(--faint)] transition-colors group-focus-within:text-[var(--accent)]" />
      <input
        ref={ref}
        type="search"
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-full min-w-0 flex-1 bg-transparent text-[13.5px] text-[var(--foreground)] outline-none placeholder:text-[var(--faint)] [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          aria-label="Qidiruvni tozalash"
          onClick={() => onChange('')}
          className="grid size-5 shrink-0 place-items-center rounded-full bg-[color-mix(in_oklab,var(--foreground)_10%,transparent)] text-[var(--muted-foreground)] transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_16%,transparent)]"
        >
          <X className="size-3" strokeWidth={2.6} />
        </button>
      )}
    </label>
  );
});

export interface SegOption<T extends string> {
  value: T;
  label: React.ReactNode;
  count?: number;
  tone?: Tone;
}

/** Segmented control. The active option sits on the lens, which springs between items. */
export function Segmented<T extends string>({
  id,
  value,
  onChange,
  options,
  className,
  size = 'md',
}: {
  id: string;
  value: T;
  onChange: (v: T) => void;
  options: SegOption<T>[];
  className?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div
      role="tablist"
      className={cn(
        'kit-seg relative flex max-w-full items-center gap-0.5 overflow-x-auto rounded-[12px] p-[3px] [scrollbar-width:none]',
        className,
      )}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative z-0 flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[9px] font-medium transition-colors duration-150',
              size === 'sm' ? 'h-7 px-2.5 text-[12.5px]' : 'h-[30px] px-3 text-[13px]',
              active ? 'text-[var(--foreground)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]',
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="lg-lens absolute inset-0 -z-10 rounded-[9px]"
                transition={{ type: 'spring', stiffness: 520, damping: 40, mass: 0.7 }}
              />
            )}
            {o.tone && <span className="size-1.5 rounded-full" style={{ background: TONE_INK[o.tone] }} />}
            {o.label}
            {o.count != null && (
              <span className={cn('tabular text-[11.5px]', active ? 'text-[var(--muted-foreground)]' : 'text-[var(--faint)]')}>
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function IconButton({
  label,
  onClick,
  children,
  tone,
  className,
  disabled,
}: {
  label: string;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'kit-icon-btn grid size-8 shrink-0 place-items-center rounded-[10px] text-[var(--muted-foreground)] disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4',
        className,
      )}
      style={tone ? ({ ['--tone' as string]: TONE_INK[tone] } as React.CSSProperties) : undefined}
    >
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Data atoms                                                                 */
/* -------------------------------------------------------------------------- */

export function Chip({
  tone = 'neutral',
  icon: Icon,
  dot,
  children,
  className,
  title,
}: {
  tone?: Tone;
  icon?: LucideIcon;
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
  title?: string;
}) {
  const ink = TONE_INK[tone];
  return (
    <span
      title={title}
      className={cn(
        'inline-flex h-6 max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[12px] font-medium leading-none',
        className,
      )}
      style={{
        color: tone === 'neutral' ? 'var(--muted-foreground)' : `color-mix(in oklab, ${ink} 82%, var(--foreground))`,
        background: `color-mix(in oklab, ${ink} ${tone === 'neutral' ? 9 : 12}%, transparent)`,
      }}
    >
      {dot && <span className="size-1.5 shrink-0 rounded-full" style={{ background: ink }} />}
      {Icon && <Icon className="size-3 shrink-0" strokeWidth={2.3} />}
      <span className="truncate">{children}</span>
    </span>
  );
}

/** Active / inactive as a dot and a word: state without a saturated pill. */
export function Status({ on, onLabel = 'Faol', offLabel = 'Nofaol' }: { on: boolean; onLabel?: string; offLabel?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-[13px] font-medium', on ? 'text-[var(--foreground)]' : 'text-[var(--faint)]')}>
      <span className="relative grid size-2 place-items-center">
        <span className="size-2 rounded-full" style={{ background: on ? 'var(--ok)' : 'var(--faint)' }} />
        {on && <span className="absolute inset-0 rounded-full ring-[3px] ring-[color-mix(in_oklab,var(--ok)_22%,transparent)]" />}
      </span>
      {on ? onLabel : offLabel}
    </span>
  );
}

const HUES = [222, 262, 292, 330, 12, 32, 152, 184];

export function hueFor(seed: string | number) {
  const s = String(seed);
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return HUES[h % HUES.length];
}

export function initials(first?: string | null, last?: string | null) {
  return `${(first || '').trim()[0] || ''}${(last || '').trim()[0] || ''}`.toUpperCase() || '?';
}

export function Avatar({
  src,
  first,
  last,
  seed,
  size = 36,
  online,
}: {
  src?: string | null;
  first?: string | null;
  last?: string | null;
  seed: string | number;
  size?: number;
  online?: boolean;
}) {
  const [failed, setFailed] = React.useState(false);
  const hue = hueFor(seed);
  return (
    <span className="relative inline-grid shrink-0" style={{ width: size, height: size }}>
      {src && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          onError={() => setFailed(true)}
          className="size-full rounded-full object-cover ring-1 ring-[var(--border)]"
        />
      ) : (
        <span
          className="kit-avatar grid size-full place-items-center rounded-full font-semibold tracking-[-0.01em]"
          style={{ ['--h' as string]: hue, fontSize: Math.round(size * 0.36) }}
          aria-hidden
        >
          {initials(first, last)}
        </span>
      )}
      {online != null && (
        <span
          className="absolute -right-px -bottom-px size-[11px] rounded-full border-2 border-[var(--card)]"
          style={{ background: online ? 'var(--ok)' : 'var(--faint)' }}
        />
      )}
    </span>
  );
}

export function Person({
  src,
  first,
  last,
  seed,
  sub,
  online,
  size,
}: {
  src?: string | null;
  first?: string | null;
  last?: string | null;
  seed: string | number;
  sub?: React.ReactNode;
  online?: boolean;
  size?: number;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar src={src} first={first} last={last} seed={seed} online={online} size={size} />
      <div className="min-w-0">
        <div className="truncate text-[14px] font-semibold tracking-[-0.005em] text-[var(--foreground)]">
          {[first, last].filter(Boolean).join(' ') || '—'}
        </div>
        {sub && <div className="tabular mt-0.5 truncate text-[12px] text-[var(--faint)]">{sub}</div>}
      </div>
    </div>
  );
}

/** A label/value line with a small leading icon, for contact cells. */
export function Meta({ icon: Icon, children, mono }: { icon?: LucideIcon; children: React.ReactNode; mono?: boolean }) {
  return (
    <span className={cn('flex min-w-0 items-center gap-1.5 text-[13px] text-[var(--muted-foreground)]', mono && 'font-mono text-[12.5px]')}>
      {Icon && <Icon className="size-3.5 shrink-0 text-[var(--faint)]" />}
      <span className="tabular truncate">{children}</span>
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* States                                                                     */
/* -------------------------------------------------------------------------- */

export function EmptyState({
  icon: Icon,
  title,
  text,
  children,
}: {
  icon: LucideIcon;
  title: string;
  text?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center md:py-20">
      <span className="kit-empty-mark grid size-14 place-items-center rounded-[18px] text-[var(--accent)]">
        <Icon className="size-6" strokeWidth={1.9} />
      </span>
      <h3 className="mt-4 text-[16px] font-semibold tracking-[-0.01em] text-[var(--foreground)]">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-[13.5px] text-[var(--muted-foreground)]">{text}</p>}
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="divide-y divide-[var(--border)]" aria-busy="true" aria-label="Yuklanmoqda">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex items-center gap-4 px-4 py-3.5 md:px-5">
          <div className="skeleton size-9 shrink-0 rounded-full" />
          <div className="w-40 space-y-1.5">
            <div className="skeleton h-3 w-32 rounded" />
            <div className="skeleton h-2.5 w-16 rounded" />
          </div>
          {Array.from({ length: cols - 1 }).map((__, c) => (
            <div key={c} className="skeleton hidden h-3 flex-1 rounded md:block" style={{ opacity: 1 - c * 0.12 }} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** First load of a page: the center's mark, never a frozen screen. */
export function PageLoader({ label = 'Yuklanmoqda', inline = false }: { label?: string; inline?: boolean }) {
  return (
    <div className={cn('grid place-items-center px-6', inline ? 'min-h-[280px] py-10' : 'min-h-[calc(100dvh-160px)]')}>
      <BrandLoader label={label} size={inline ? 52 : 64} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Pager                                                                      */
/* -------------------------------------------------------------------------- */

function pageWindow(page: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const out: (number | '…')[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(total - 1, page + 1);
  if (start > 2) out.push('…');
  for (let p = start; p <= end; p++) out.push(p);
  if (end < total - 1) out.push('…');
  out.push(total);
  return out;
}

export function Pager({
  page,
  totalPages,
  onPage,
  summary,
  limit,
  onLimit,
  limits = [10, 20, 50, 100],
}: {
  page: number;
  totalPages: number;
  onPage: (p: number) => void;
  summary?: React.ReactNode;
  limit?: number;
  onLimit?: (n: number) => void;
  limits?: number[];
}) {
  return (
    <div className="flex flex-col-reverse items-center justify-between gap-3 border-t border-[var(--border)] px-4 py-3 sm:flex-row md:px-5">
      <div className="flex items-center gap-3 text-[12.5px] text-[var(--muted-foreground)]">
        {summary && <span className="tabular">{summary}</span>}
        {onLimit && limit != null && (
          <label className="flex items-center gap-1.5">
            <span className="text-[var(--faint)]">Sahifada</span>
            <select
              value={limit}
              onChange={(e) => onLimit(Number(e.target.value))}
              className="kit-field tabular h-7 rounded-[8px] px-1.5 text-[12.5px] text-[var(--foreground)] outline-none"
            >
              {limits.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {totalPages > 1 && (
        <nav className="flex items-center gap-1" aria-label="Sahifalar">
          <IconButton label="Oldingi sahifa" onClick={() => onPage(page - 1)} disabled={page <= 1}>
            <ChevronLeft />
          </IconButton>
          {pageWindow(page, totalPages).map((p, i) =>
            p === '…' ? (
              <span key={`g${i}`} className="w-6 text-center text-[13px] text-[var(--faint)]">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPage(p)}
                aria-current={p === page ? 'page' : undefined}
                className={cn(
                  'tabular relative h-8 min-w-8 rounded-[10px] px-2 text-[13px] font-medium transition-colors',
                  p === page
                    ? 'bg-[var(--foreground)] text-[var(--card)]'
                    : 'text-[var(--muted-foreground)] hover:bg-[color-mix(in_oklab,var(--foreground)_7%,transparent)] hover:text-[var(--foreground)]',
                )}
              >
                {p}
              </button>
            ),
          )}
          <IconButton label="Keyingi sahifa" onClick={() => onPage(page + 1)} disabled={page >= totalPages}>
            <ChevronRight />
          </IconButton>
        </nav>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Money and dates                                                            */
/* -------------------------------------------------------------------------- */

export function formatSum(n: number | string | null | undefined) {
  const v = Number(n || 0);
  return new Intl.NumberFormat('ru-RU').format(Math.round(v)).replace(/,/g, ' ');
}

export function formatPhoneUz(phone?: string | null) {
  if (!phone) return '—';
  const d = phone.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('998')) return `+998 ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10)}`;
  if (d.length === 9) return `+998 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 7)} ${d.slice(7)}`;
  return phone;
}

const MONTHS_SHORT = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];

/** 12 dek 2026 — short, unambiguous, never wraps. */
export function formatDateShort(v?: string | Date | null, withYear = true) {
  if (!v) return '—';
  const d = typeof v === 'string' ? new Date(v) : v;
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}${withYear ? ` ${d.getFullYear()}` : ''}`;
}
