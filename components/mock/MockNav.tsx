'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarClock, ClipboardCheck, Library, Mic, Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/mock', label: 'Mock kunlari', short: 'Kunlar', icon: CalendarClock },
  { href: '/mock/tests', label: 'Testlar bazasi', short: 'Testlar', icon: Library },
  { href: '/mock/speaking', label: 'Speaking', short: 'Speaking', icon: Mic },
  { href: '/mock/review', label: 'Tekshirish', short: 'Tekshirish', icon: ClipboardCheck },
  { href: '/mock/results', label: 'Natijalar', short: 'Natijalar', icon: Trophy },
];

/** Section switcher shared by every IELTS mock page. */
export function MockNav({ title, children }: { title: string; children?: React.ReactNode }) {
  const path = usePathname();
  const active = (href: string) => (href === '/mock' ? path === '/mock' || path.startsWith('/mock/sessions') : path.startsWith(href));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-[var(--muted-foreground)]">IELTS mock · CD</p>
          <h1 className="text-[26px] font-bold leading-tight tracking-[-0.025em]">{title}</h1>
        </div>
        {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
      </div>
      <nav aria-label="IELTS mock bo‘limlari" className="lg-chrome flex gap-0.5 overflow-x-auto rounded-[14px] p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active(l.href) ? 'page' : undefined}
            className={cn('flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] px-3 text-[13.5px] font-medium transition-colors', active(l.href) ? 'lg-lens text-[var(--foreground)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]')}
          >
            <l.icon className="hidden size-4 sm:block" />
            <span className="sm:hidden">{l.short}</span>
            <span className="hidden sm:inline">{l.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
