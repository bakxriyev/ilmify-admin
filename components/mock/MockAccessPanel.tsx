'use client';

import { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  CheckCircle2, ChevronDown, Copy, ExternalLink, KeyRound, Laptop, MonitorCheck, Phone, ShieldCheck, Smartphone, UserCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CD_URL } from './bits';
import { tashkent, type MockSession } from '@/services/mockApi';

const copy = (t: string, what = 'Nusxa olindi') =>
  navigator.clipboard?.writeText(t).then(() => toast.success(what), () => toast.error('Nusxa olib boʻlmadi'));

/**
 * Everything an administrator needs on mock day, in one place: the exam site, how a candidate
 * gets in (phone number, then the admin's approval), today's queue, and the kiosk commands.
 */
export function MockAccessPanel({ rows }: { rows: MockSession[] | null }) {
  const [kioskOpen, setKioskOpen] = useState(false);
  const now = new Date();
  const todayKey = (d: Date) => {
    const t = tashkent(d);
    return `${t.y}-${t.m}-${t.d}`;
  };
  const today = (rows || []).filter((s) => s.is_active && todayKey(new Date(s.starts_at)) === todayKey(now) && s.status !== 'cancelled');
  const waiting = today.reduce((n, s) => n + (s.waiting || 0), 0);
  const host = CD_URL.replace(/^https?:\/\//, '');
  const win = `"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --kiosk --incognito --autoplay-policy=no-user-gesture-required --disable-pinch --overscroll-history-navigation=0 --no-first-run ${CD_URL}`;
  const mac = `open -na "Google Chrome" --args --kiosk --incognito --autoplay-policy=no-user-gesture-required --no-first-run ${CD_URL}`;

  return (
    <section className="lg-surface overflow-hidden rounded-[24px]">
      <div className="grid gap-0 lg:grid-cols-[1.1fr_1fr]">
        {/* Site */}
        <div className="relative p-5 sm:p-6">
          <div
            aria-hidden
            className="pointer-events-none absolute -left-16 -top-20 size-64 rounded-full opacity-70 blur-3xl"
            style={{ background: 'radial-gradient(closest-side, var(--accent-soft), transparent)' }}
          />
          <div className="relative">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_oklab,var(--ok)_14%,transparent)] px-2.5 py-1 text-[12px] font-semibold text-[color-mix(in_oklab,var(--ok)_85%,var(--foreground))]">
                <CheckCircle2 className="size-3.5" /> Tayyor
              </span>
              <span className="text-[12.5px] text-[var(--muted-foreground)]">CD imtihon sayti</span>
            </div>
            <p className="mt-3 break-all text-[24px] font-semibold leading-tight tracking-[-0.02em] sm:text-[28px]">{host}</p>
            <p className="mt-1.5 max-w-md text-[13.5px] text-[var(--muted-foreground)]">
              Imtihon kompyuterlarida shu manzil ochiladi. Manzilda markaz yoki boshqa ID yoʻq: nomzod telefon raqami orqali oʻz yozilishini topadi.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild className="flex-1 sm:flex-none">
                <a href={CD_URL} target="_blank" rel="noreferrer">
                  <ExternalLink /> Saytni ochish
                </a>
              </Button>
              <Button variant="outline" onClick={() => copy(CD_URL, 'Havola nusxalandi')} className="flex-1 sm:flex-none">
                <Copy /> Nusxalash
              </Button>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2">
              <Fact icon={KeyRound} title="Login" text="Telefon raqami" />
              <Fact icon={ShieldCheck} title="Parol" text="Kerak emas" />
              <Fact icon={UserCheck} title="Ruxsat" text="Administrator" />
            </div>
          </div>
        </div>

        {/* How a candidate gets in */}
        <div className="border-t border-[var(--border)] bg-[color-mix(in_oklab,var(--muted)_40%,transparent)] p-5 sm:p-6 lg:border-l lg:border-t-0">
          <p className="text-[14.5px] font-semibold">Nomzod qanday kiradi</p>
          <ol className="mt-3 space-y-3">
            {[
              [Laptop, 'Kompyuterda saytni oching', 'Chrome kiosk rejimida, pastdagi buyruq bilan.'],
              [Phone, 'Nomzod telefon raqamini kiritadi', 'Bugungi mockka yozilgan raqam. Oʻquvchi ilovadan yoziladi, mehmonni siz qoʻshasiz.'],
              [UserCheck, 'Siz ruxsat berasiz', 'Mock kuni sahifasida “kutmoqda” roʻyxatidan nomzodni kiritasiz.'],
              [MonitorCheck, 'Imtihon hamma uchun birga boshlanadi', 'Listening → Reading → Writing, vaqt server soatida.'],
            ].map(([Icon, t, d], i) => {
              const I = Icon as typeof Laptop;
              return (
                <li key={i} className="flex gap-3">
                  <span className="tabular grid size-7 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-[12.5px] font-semibold text-white">{i + 1}</span>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-[13.5px] font-semibold">
                      <I className="size-3.5 text-[var(--accent)]" /> {t as string}
                    </p>
                    <p className="text-[12.5px] text-[var(--muted-foreground)]">{d as string}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {/* Today */}
      <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border)] px-5 py-3.5 sm:px-6">
        <Smartphone className="size-4 text-[var(--muted-foreground)]" />
        {today.length ? (
          <>
            <span className="text-[13.5px]">
              Bugun: <span className="font-semibold">{today.map((s) => s.title).join(', ')}</span> ·{' '}
              <span className="tabular">{today.reduce((n, s) => n + (s.booked || 0), 0)} ta yozilgan</span>
              {waiting > 0 && <span className="tabular font-semibold text-[var(--warn)]"> · {waiting} ta ruxsat kutmoqda</span>}
            </span>
            <Button size="sm" variant={waiting ? 'default' : 'outline'} asChild className="ml-auto">
              <Link href={`/mock/sessions/${today[0].id}`}>{waiting ? 'Ruxsat berish' : 'Mock kunini ochish'}</Link>
            </Button>
          </>
        ) : (
          <span className="text-[13.5px] text-[var(--muted-foreground)]">Bugun mock yoʻq. Nomzod faqat oʻsha kuni yozilgan raqami bilan kira oladi.</span>
        )}
      </div>

      {/* Kiosk */}
      <div className="border-t border-[var(--border)]">
        <button
          type="button"
          onClick={() => setKioskOpen((v) => !v)}
          aria-expanded={kioskOpen}
          className="flex w-full items-center gap-2.5 px-5 py-3.5 text-left text-[13.5px] font-semibold sm:px-6"
        >
          <MonitorCheck className="size-4 text-[var(--accent)]" /> CD kompyuterlarni tayyorlash buyruqlari
          <ChevronDown className={cn('ml-auto size-4 text-[var(--faint)] transition-transform duration-200', kioskOpen && 'rotate-180')} />
        </button>
        {kioskOpen && (
          <div className="lg-materialize space-y-2 px-5 pb-5 sm:px-6">
            <p className="text-[12.5px] text-[var(--muted-foreground)]">
              Chrome toʻliq ekranda ochiladi: boshqa oyna va tugmalar yoʻq, audio oʻzi ijro etiladi. Chiqish: Alt+F4 (Windows) yoki Cmd+Q (macOS).
            </p>
            <CopyRow label="Windows" value={win} />
            <CopyRow label="macOS" value={mac} />
          </div>
        )}
      </div>
    </section>
  );
}

function Fact({ icon: Icon, title, text }: { icon: typeof Laptop; title: string; text: string }) {
  return (
    <div className="rounded-[14px] border border-[var(--border)] bg-[var(--card)] px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-[11.5px] text-[var(--muted-foreground)]">
        <Icon className="size-3.5" /> {title}
      </p>
      <p className="mt-0.5 text-[13.5px] font-semibold">{text}</p>
    </div>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-16 shrink-0 text-[12px] font-semibold text-[var(--muted-foreground)]">{label}</span>
      <code className="min-w-0 flex-1 truncate rounded-[10px] bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] px-2.5 py-1.5 text-[12px]">{value}</code>
      <button
        type="button"
        aria-label={`${label} buyrugʻini nusxalash`}
        onClick={() => copy(value, 'Buyruq nusxalandi')}
        className="kit-icon-btn grid size-8 shrink-0 place-items-center rounded-[10px] text-[var(--muted-foreground)] [&_svg]:size-4"
      >
        <Copy />
      </button>
    </div>
  );
}
