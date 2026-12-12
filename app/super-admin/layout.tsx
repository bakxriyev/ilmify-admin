'use client';

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { MotionConfig, motion } from 'framer-motion';
import { Building2, Inbox, LayoutGrid, Library, Loader2, LogOut, Package, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { decodeToken } from '@/lib/tokenUtils';
import { clearSession, getSession } from '@/lib/session';

const NAV = [
  { href: '/super-admin', label: 'Umumiy', icon: LayoutGrid, match: (p: string) => p === '/super-admin' },
  { href: '/super-admin/centers', label: 'Markazlar', icon: Building2, match: (p: string) => p.startsWith('/super-admin/centers') },
  { href: '/super-admin/tariffs', label: 'Tariflar', icon: Package, match: (p: string) => p.startsWith('/super-admin/tariffs') },
  { href: '/super-admin/applications', label: 'Arizalar', icon: Inbox, match: (p: string) => p.startsWith('/super-admin/applications') },
  { href: '/super-admin/mock', label: 'IELTS baza', icon: Library, match: (p: string) => p.startsWith('/super-admin/mock') },
];

const LENS = { type: 'spring' as const, stiffness: 520, damping: 40, mass: 0.9 };

interface SuperAdmin {
  full_name?: string;
  phone_number?: string;
  role?: string;
}

/** A super admin session: a live token whose role is super_admin. */
function readSession(token: string | null): SuperAdmin | null {
  const p = token ? decodeToken(token) : null;
  if (!p || p.role !== 'super_admin' || !p.exp || Date.now() >= p.exp * 1000) return null;
  try {
    return { ...JSON.parse(getSession('admin') || '{}'), role: p.role };
  } catch {
    return { role: p.role };
  }
}

const noop = () => () => {};

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const isLogin = pathname === '/super-admin/login';
  // undefined on the server, the stored token (or '') in the browser.
  const token = useSyncExternalStore(noop, () => getSession('access_token') || '', () => undefined);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const me = useMemo(() => (token === undefined ? undefined : readSession(token)), [token, pathname]);

  useEffect(() => {
    if (isLogin || me !== null) return;
    clearSession();
    router.replace('/super-admin/login');
  }, [isLogin, me, router]);

  if (isLogin) return <>{children}</>;

  if (!me) {
    return (
      <div className="relative grid min-h-dvh place-items-center">
        <div className="lg-ground" aria-hidden />
        <Loader2 className="relative size-6 animate-spin text-[var(--accent)]" aria-label="Yuklanmoqda" />
      </div>
    );
  }

  const logout = () => {
    clearSession();
    router.replace('/super-admin/login');
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-dvh w-full">
        <div className="lg-ground" aria-hidden />

        {/* Desktop rail */}
        <aside
          aria-label="Super admin menyusi"
          className="lg-chrome fixed bottom-3 left-3 top-3 z-40 hidden w-[240px] flex-col rounded-[26px] md:flex"
        >
          <div className="flex items-center gap-3 px-4 pb-4 pt-4">
            <div className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-[var(--foreground)] text-[var(--background)] shadow-[0_6px_16px_-6px_rgb(15_23_42/0.45)]">
              <ShieldCheck className="size-5" strokeWidth={1.9} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold leading-tight tracking-[-0.01em]">Ilmify platforma</p>
              <p className="mt-0.5 truncate text-xs text-[var(--muted-foreground)]">Super admin</p>
            </div>
          </div>
          <nav className="flex-1 space-y-0.5 px-3">
            {NAV.map((n) => {
              const active = n.match(pathname);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative flex h-10 items-center gap-3 rounded-[12px] px-3 text-[14px] font-medium transition-colors',
                    active ? 'text-[var(--foreground)]' : 'text-[var(--muted-foreground)] hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] hover:text-[var(--foreground)]',
                  )}
                >
                  {active && <motion.span layoutId="sa-lens" transition={LENS} className="lg-lens absolute inset-0 rounded-[12px]" />}
                  <n.icon className={cn('relative size-[18px]', active && 'text-[var(--accent)]')} strokeWidth={1.9} />
                  <span className="relative">{n.label}</span>
                </Link>
              );
            })}
          </nav>
          <div className="px-3 pb-3">
            <div className="mx-2 mb-2 h-px bg-[var(--border)]" />
            <div className="flex items-center gap-3 rounded-[14px] p-2">
              <div className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[13px] font-semibold text-[var(--accent-ink)]">
                {(me.full_name || 'S').trim().charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-semibold leading-tight">{me.full_name || 'Super admin'}</p>
                <p className="mt-0.5 truncate text-xs text-[var(--muted-foreground)]">{me.phone_number || 'Platforma egasi'}</p>
              </div>
              <button
                type="button"
                onClick={logout}
                aria-label="Chiqish"
                title="Chiqish"
                className="grid size-8 place-items-center rounded-[10px] text-[var(--muted-foreground)] transition-colors hover:bg-[color-mix(in_oklab,var(--bad)_12%,transparent)] hover:text-[var(--bad)]"
              >
                <LogOut className="size-[17px]" strokeWidth={1.9} />
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile top bar */}
        <header className="lg-chrome fixed inset-x-2 top-2 z-40 flex h-14 items-center gap-3 rounded-[20px] px-3 md:hidden">
          <div className="grid size-9 place-items-center rounded-[11px] bg-[var(--foreground)] text-[var(--background)]">
            <ShieldCheck className="size-[18px]" strokeWidth={1.9} />
          </div>
          <p className="flex-1 truncate text-[15px] font-semibold">Ilmify platforma</p>
          <button type="button" onClick={logout} aria-label="Chiqish" className="lg-control grid size-9 place-items-center rounded-full text-[var(--bad)]">
            <LogOut className="size-[17px]" strokeWidth={1.9} />
          </button>
        </header>

        {/* Mobile tabs */}
        <nav
          aria-label="Bo‘limlar"
          className="lg-chrome fixed inset-x-2 bottom-[max(8px,env(safe-area-inset-bottom))] z-40 grid h-[62px] grid-cols-4 rounded-[22px] p-1 md:hidden"
        >
          {NAV.map((n) => {
            const active = n.match(pathname);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? 'page' : undefined}
                className={cn('relative flex flex-col items-center justify-center gap-0.5 rounded-[18px] text-[11px] font-medium', active ? 'text-[var(--accent-ink)]' : 'text-[var(--muted-foreground)]')}
              >
                {active && <motion.span layoutId="sa-tab" transition={LENS} className="lg-lens absolute inset-0 rounded-[18px]" />}
                <n.icon className="relative size-[19px]" strokeWidth={1.9} />
                <span className="relative">{n.label}</span>
              </Link>
            );
          })}
        </nav>

        <main className="relative z-10 min-h-dvh w-full pb-[calc(86px+env(safe-area-inset-bottom))] pt-[72px] md:pb-8 md:pl-[268px] md:pr-4 md:pt-4">
          {children}
        </main>
      </div>
    </MotionConfig>
  );
}
