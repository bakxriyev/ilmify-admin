'use client';

import { useState, type ReactNode } from 'react';
import { BookOpenCheck, Building2, Coins, CreditCard, Headphones, Languages, Mic, Layers3 } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import type { CenterFeatures, HomeworkMode } from '@/services/superApi';

export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'mute';

/** Center logo; falls back to a building icon when there is none or the file is missing. */
export function CenterLogo({ src, size = 'size-5' }: { src: string | null; size?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (!src || broken === src) return <Building2 className={size} strokeWidth={1.8} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" onError={() => setBroken(src)} className="size-full object-cover" />;
}

export function PageHead({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 pt-1">
      <div className="min-w-0">
        <h1 className="text-[26px] font-bold leading-tight tracking-[-0.025em]">{title}</h1>
        {sub && <p className="mt-1 max-w-2xl text-sm text-[var(--muted-foreground)]">{sub}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </header>
  );
}

const TONE: Record<Tone, string> = {
  ok: 'bg-[color-mix(in_oklab,var(--ok)_13%,transparent)] text-[color-mix(in_oklab,var(--ok)_80%,var(--foreground))]',
  warn: 'bg-[color-mix(in_oklab,var(--warn)_15%,transparent)] text-[color-mix(in_oklab,var(--warn)_85%,var(--foreground))]',
  bad: 'bg-[color-mix(in_oklab,var(--bad)_12%,transparent)] text-[var(--bad)]',
  info: 'bg-[var(--accent-soft)] text-[var(--accent-ink)]',
  mute: 'bg-[color-mix(in_oklab,var(--foreground)_7%,transparent)] text-[var(--muted-foreground)]',
};

export function StatusPill({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full px-2.5 text-[12px] font-medium', TONE[tone], className)}>{children}</span>;
}

/** Trial or paid term of a center, as a pill. */
export function termStatus(c: { tariff_ends_at?: string | null; trial_ends_at?: string | null; tariff_id?: number | null; tariff?: unknown }) {
  const end = c.tariff_ends_at || c.trial_ends_at;
  if (!end) return null;
  const trial = !c.tariff_ends_at;
  const days = Math.ceil((new Date(end).getTime() - Date.now()) / 86_400_000);
  if (days <= 0) return { tone: 'bad' as Tone, label: trial ? 'Sinov tugagan' : 'Muddat tugagan', days };
  return { tone: (days <= 7 ? 'warn' : 'ok') as Tone, label: trial ? `Sinov: ${days} kun` : `${days} kun qoldi`, days };
}

export const MODE_LABEL: Record<HomeworkMode, string> = {
  off: 'O‘chiq',
  simple: 'Oddiy (fayl va matn)',
  units: 'Unitlar (ingliz tili)',
};

/** The center switches, used in "new center" and on the center page. */
export function FeatureSwitches({
  value,
  onChange,
  disabled,
}: {
  value: CenterFeatures;
  onChange: (patch: Partial<CenterFeatures>) => void;
  disabled?: boolean;
}) {
  const rows: { key: 'coins' | 'online_payments' | 'cd_mock' | 'english_ui' | 'speaking'; icon: typeof Coins; title: string; text: string }[] = [
    { key: 'coins', icon: Coins, title: 'Coin tizimi', text: 'O‘quvchilar to‘g‘ri javob uchun coin oladi va marketda sarflaydi. O‘chiq bo‘lsa ham coinlar hisoblanib boradi.' },
    { key: 'online_payments', icon: CreditCard, title: 'Onlayn to‘lov', text: 'Payme, Click, Uzum, Paynet va karta orqali ilovada to‘lash.' },
    { key: 'cd_mock', icon: Headphones, title: 'CD mock (IELTS)', text: 'Ingliz tili markazlari uchun kompyuterda mock imtihon bo‘limi.' },
    { key: 'english_ui', icon: Languages, title: 'Ingliz tili markazi', text: 'O‘quvchining sayt va ilovadagi menyusi va barcha bo‘limlari ingliz tilida bo‘ladi.' },
    { key: 'speaking', icon: Mic, title: 'Speaking xonalari', text: 'O‘quvchilar tasodifiy sherik bilan 15 daqiqagacha ovozli va kamerali suhbat qiladi. Markaz administratori o‘zida vaqtincha o‘chirib qo‘ya oladi.' },
  ];
  return (
    <div className="space-y-4">
      <div className="divide-y divide-[var(--border)] overflow-hidden rounded-[18px] border border-[var(--border)]">
        {rows.map((r) => (
          <label key={r.key} className={cn('flex cursor-pointer items-start gap-3 px-4 py-3.5', disabled && 'cursor-default opacity-60')}>
            <span className={cn('mt-0.5 grid size-9 shrink-0 place-items-center rounded-[11px] transition-colors', value[r.key] ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]' : 'bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[var(--faint)]')}>
              <r.icon className="size-[18px]" strokeWidth={1.9} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14.5px] font-semibold">{r.title}</span>
              <span className="mt-0.5 block text-[13px] leading-snug text-[var(--muted-foreground)]">{r.text}</span>
            </span>
            <Switch checked={value[r.key]} onCheckedChange={(v) => onChange({ [r.key]: v })} disabled={disabled} aria-label={r.title} className="mt-1" />
          </label>
        ))}
      </div>

      <fieldset disabled={disabled} className="rounded-[18px] border border-[var(--border)] p-4">
        <legend className="flex items-center gap-2 px-1 text-[14.5px] font-semibold">
          <BookOpenCheck className="size-[18px] text-[var(--accent-ink)]" strokeWidth={1.9} /> Uy vazifasi
        </legend>
        <div role="radiogroup" aria-label="Uy vazifasi rejimi" className="mt-1 grid gap-2 sm:grid-cols-3">
          {(
            [
              { v: 'off', icon: null, t: 'O‘chiq', d: 'Uy vazifasi bo‘limi ko‘rinmaydi' },
              { v: 'simple', icon: null, t: 'Oddiy', d: 'Ustoz har darsga topshiriq va fayl beradi, o‘quvchi fayl, rasm yoki matn bilan javob beradi' },
              { v: 'units', icon: Layers3, t: 'Unitlar', d: 'Ingliz tili: har dars kuniga unit, so‘zlar, video, mashqlar, coin va baholar jadvali' },
            ] as const
          ).map((o) => {
            const on = value.homework_mode === o.v;
            return (
              <button
                key={o.v}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onChange({ homework_mode: o.v })}
                className={cn(
                  'rounded-[14px] border p-3 text-left transition-[border-color,background-color,box-shadow] duration-150',
                  on ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-[0_0_0_3px_var(--accent-soft)]' : 'border-[var(--border)] hover:border-[var(--border-strong)]',
                )}
              >
                <span className="flex items-center gap-2 text-[14px] font-semibold">
                  <span className={cn('grid size-4 place-items-center rounded-full border-2', on ? 'border-[var(--accent)]' : 'border-[var(--border-strong)]')}>
                    {on && <span className="size-1.5 rounded-full bg-[var(--accent)]" />}
                  </span>
                  {o.t}
                </span>
                <span className="mt-1 block text-[12.5px] leading-snug text-[var(--muted-foreground)]">{o.d}</span>
              </button>
            );
          })}
        </div>
        {value.homework_mode === 'units' && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <NumberField
              label="Bitta unit uchun coin"
              hint="100% bajarilsa shuncha coin; har to‘g‘ri savolga ulushi beriladi"
              value={value.unit_coins}
              min={0}
              max={100000}
              onChange={(n) => onChange({ unit_coins: n })}
            />
            <NumberField
              label="Keyingi unit ochilishi, %"
              hint="Oldingi unit uy vazifasi shu foizdan kam bo‘lsa, keyingisi qulflanadi"
              value={value.unlock_percent}
              min={0}
              max={100}
              onChange={(n) => onChange({ unlock_percent: n })}
            />
          </div>
        )}
      </fieldset>
    </div>
  );
}

function NumberField({ label, hint, value, min, max, onChange }: { label: string; hint: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <label className="block">
      <span className="text-[13px] font-medium">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Math.max(min, Math.min(max, Math.round(Number(e.target.value) || 0))))}
        className="mt-1 h-10 w-full rounded-[11px] border border-[var(--border-strong)] bg-[var(--background)] px-3 text-sm tabular-nums outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--accent-soft)]"
      />
      <span className="mt-1 block text-[12px] leading-snug text-[var(--faint)]">{hint}</span>
    </label>
  );
}
