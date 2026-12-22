'use client';
// Building blocks for the "new student" and "new teacher" pages: sections, labelled fields,
// a Uzbek phone input, a password field that can make one up, a photo picker and a live card.
import { useRef, useState } from 'react';
import { useObjectUrl } from '@/components/super/useObjectUrl';
import { Camera, Copy, Eye, EyeOff, RefreshCw, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar } from '@/components/kit';
import { cn } from '@/lib/utils';

export function FormSection({
  step,
  title,
  sub,
  children,
  index = 1,
}: {
  step: number;
  title: string;
  sub?: string;
  children: React.ReactNode;
  index?: number;
}) {
  return (
    <section className="kit-rise lg-surface rounded-[22px] p-5 md:p-6" style={{ ['--i' as string]: index }}>
      <header className="mb-4 flex items-start gap-3">
        <span className="tabular grid size-7 shrink-0 place-items-center rounded-full bg-[color-mix(in_oklab,var(--accent)_12%,transparent)] text-[13px] font-semibold text-[var(--accent)]">
          {step}
        </span>
        <div className="min-w-0">
          <h2 className="text-[15.5px] font-semibold tracking-[-0.01em]">{title}</h2>
          {sub && <p className="mt-0.5 text-[13px] text-[var(--muted-foreground)]">{sub}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

export function FormField({
  label,
  htmlFor,
  required,
  error,
  hint,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  error?: string;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn('min-w-0 space-y-1.5', className)}>
      <Label htmlFor={htmlFor} className="text-[13px]">
        {label}
        {required && <span className="ml-0.5 text-[var(--bad)]">*</span>}
      </Label>
      {children}
      {error ? (
        <p role="alert" className="text-[12.5px] font-medium text-[var(--bad)]">{error}</p>
      ) : hint ? (
        <p className="text-[12px] text-[var(--muted-foreground)]">{hint}</p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ phone */
/** Nine local digits (after +998), shown as "90 123 45 67". */
export const phoneDigits = (v: string) => {
  const d = v.replace(/\D/g, '');
  return (d.startsWith('998') && d.length > 9 ? d.slice(3) : d).slice(0, 9);
};
export const phoneFull = (local: string) => (local ? `+998${local}` : '');
const phoneMask = (d: string) => [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(' ');

export function PhoneInput({
  id,
  value,
  onChange,
  invalid,
  autoFocus,
}: {
  id?: string;
  value: string;
  onChange: (local: string) => void;
  invalid?: boolean;
  autoFocus?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex h-10 items-center overflow-hidden rounded-[var(--radius-md,10px)] border bg-[var(--card)] transition-[border-color,box-shadow] focus-within:border-[var(--accent)] focus-within:ring-[3px] focus-within:ring-[color-mix(in_oklab,var(--accent)_18%,transparent)]',
        invalid ? 'border-[var(--bad)]' : 'border-[var(--border-strong,var(--border))]',
      )}
    >
      <span className="tabular flex h-full items-center border-r border-[var(--border)] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-3 text-[14px] text-[var(--muted-foreground)]">
        +998
      </span>
      <input
        id={id}
        autoFocus={autoFocus}
        inputMode="tel"
        autoComplete="off"
        value={phoneMask(value)}
        onChange={(e) => onChange(phoneDigits(e.target.value))}
        placeholder="90 123 45 67"
        aria-invalid={invalid || undefined}
        className="tabular h-full min-w-0 flex-1 bg-transparent px-3 text-[14.5px] tracking-[0.02em] outline-none placeholder:text-[var(--faint)]"
      />
    </div>
  );
}

/* --------------------------------------------------------------- password */
export function makePassword(len = 8) {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  const buf = new Uint32Array(len);
  crypto.getRandomValues(buf);
  return Array.from(buf, (n) => abc[n % abc.length]).join('');
}

export function PasswordInput({
  id,
  value,
  onChange,
  invalid,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
}) {
  const [show, setShow] = useState(true);
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Kamida 6 belgi"
        autoComplete="new-password"
        aria-invalid={invalid || undefined}
        className={cn('pr-[104px] font-mono tracking-[0.04em]', invalid && 'border-[var(--bad)]')}
      />
      <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
        {[
          { label: show ? 'Yashirish' : 'Koʻrsatish', icon: show ? EyeOff : Eye, on: () => setShow((v) => !v) },
          {
            label: 'Nusxalash',
            icon: Copy,
            on: () => {
              if (!value) return;
              void navigator.clipboard?.writeText(value);
              toast.success('Parol nusxalandi');
            },
          },
          { label: 'Yangi parol yaratish', icon: RefreshCw, on: () => onChange(makePassword()) },
        ].map(({ label, icon: Icon, on }) => (
          <button
            key={label}
            type="button"
            onClick={on}
            aria-label={label}
            title={label}
            className="grid size-7 place-items-center rounded-[8px] text-[var(--faint)] transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] hover:text-[var(--foreground)] active:scale-95"
          >
            <Icon className="size-[15px]" />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ photo */
export function PhotoPicker({ file, onChange, first, last }: { file: File | null; onChange: (f: File | null) => void; first: string; last: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const url = useObjectUrl(file);

  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className="group relative shrink-0 rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-[color-mix(in_oklab,var(--accent)_30%,transparent)]"
        aria-label="Rasm tanlash"
      >
        <Avatar src={url} first={first || '?'} last={last} seed={`${first}${last}` || 'new'} size={76} />
        <span className="absolute inset-0 grid place-items-center rounded-full bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
          <Camera className="size-5" />
        </span>
      </button>
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => ref.current?.click()}
            className="h-8 rounded-[9px] border border-[var(--border)] px-3 text-[13px] font-medium transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]"
          >
            {file ? 'Boshqa rasm' : 'Rasm yuklash'}
          </button>
          {file && (
            <button type="button" onClick={() => onChange(null)} className="inline-flex h-8 items-center gap-1 rounded-[9px] px-2.5 text-[13px] font-medium text-[var(--bad)] hover:bg-[color-mix(in_oklab,var(--bad)_8%,transparent)]">
              <X className="size-3.5" /> Olib tashlash
            </button>
          )}
        </div>
        <p className="text-[12px] text-[var(--muted-foreground)]">Ixtiyoriy · JPG yoki PNG, 5 MB gacha</p>
      </div>
      <input
        ref={ref}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0] || null;
          if (f && f.size > 5 * 1024 * 1024) toast.error('Rasm 5 MB dan katta');
          else onChange(f);
          e.target.value = '';
        }}
      />
    </div>
  );
}

/* --------------------------------------------------------------- summary */
/** The card on the side: how the new person will look, and the login they get. */
export function PreviewCard({
  title,
  first,
  last,
  file,
  rows,
  children,
}: {
  title: string;
  first: string;
  last: string;
  file: File | null;
  rows: Array<{ label: string; value: React.ReactNode; mono?: boolean }>;
  children?: React.ReactNode;
}) {
  const url = useObjectUrl(file);
  const name = `${first} ${last}`.trim();
  return (
    <aside className="kit-rise lg-surface overflow-hidden rounded-[22px]" style={{ ['--i' as string]: 2 }}>
      <div className="relative px-5 pb-4 pt-5">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 size-52 rounded-full opacity-70 blur-3xl" style={{ background: 'radial-gradient(closest-side, var(--accent-soft), transparent)' }} />
        <p className="relative text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--faint)]">{title}</p>
        <div className="relative mt-3 flex items-center gap-3">
          <Avatar src={url} first={first || '?'} last={last} seed={name || 'new'} size={52} />
          <div className="min-w-0">
            <p className={cn('truncate text-[17px] font-semibold tracking-[-0.01em]', !name && 'text-[var(--faint)]')}>{name || 'Ism Familiya'}</p>
            {children}
          </div>
        </div>
      </div>
      <dl className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between gap-3 px-5 py-2.5">
            <dt className="shrink-0 text-[12.5px] text-[var(--muted-foreground)]">{r.label}</dt>
            <dd className={cn('min-w-0 truncate text-right text-[13.5px] font-medium', r.mono && 'font-mono')}>{r.value || <span className="text-[var(--faint)]">—</span>}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}

export const prettyPhone = (local: string) => (local ? `+998 ${phoneMask(local)}` : '');
