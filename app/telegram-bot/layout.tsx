'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Bot, Clock, FileText, MessagesSquare, Send, UsersRound } from 'lucide-react';
import { cn } from '@/lib/utils';
import Layout from '@/components/Layout';
import { PageShell } from '@/components/kit';
import { useTgUnread } from '@/lib/tgUnread';

const subNav = [
  { label: 'Chatlar', path: '/telegram-bot', icon: MessagesSquare, unread: true },
  { label: 'Xabar yuborish', path: '/telegram-bot/send', icon: Send },
  { label: 'Shablonlar', path: '/telegram-bot/templates', icon: FileText },
  { label: 'Bot va guruhlar', path: '/telegram-bot/settings', icon: Bot },
  { label: 'Oila guruhlari', path: '/telegram-bot/families', icon: UsersRound },
  { label: 'Tarix', path: '/telegram-bot/history', icon: Clock },
];

export default function TelegramBotLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const unread = useTgUnread();
  const chatPage = pathname === '/telegram-bot';

  return (
    <Layout>
      <PageShell className={cn(chatPage && 'pb-3')}>
        <div className="kit-rise flex items-center gap-3 px-1" style={{ ['--i' as string]: 0 }}>
          <span className="grid size-10 place-items-center rounded-[12px] bg-[linear-gradient(160deg,#37aee2,#1e96c8)] text-white shadow-[0_6px_16px_-8px_#1e96c8]">
            <Send className="size-[18px] -translate-x-px translate-y-px" />
          </span>
          <div className="min-w-0">
            <h1 className="text-[22px] font-semibold leading-tight tracking-[-0.02em]">Telegram bot</h1>
            <p className="text-[13px] text-[var(--muted-foreground)]">Oʻquvchilar, ota-onalar va guruhlar bilan aloqa</p>
          </div>
        </div>

        <nav className="kit-rise mt-4 flex gap-1 overflow-x-auto rounded-[14px] p-1 [scrollbar-width:none] lg-chrome" style={{ ['--i' as string]: 1 }}>
          {subNav.map((item) => {
            const active = pathname === item.path;
            return (
              <Link
                key={item.path}
                href={item.path}
                className={cn(
                  'flex h-9 shrink-0 items-center gap-2 rounded-[10px] px-3.5 text-[13.5px] font-medium transition-colors',
                  active ? 'lg-lens text-[var(--foreground)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]',
                )}
              >
                <item.icon className="size-4" />
                {item.label}
                {item.unread && unread > 0 && (
                  <span className="tabular grid h-5 min-w-5 place-items-center rounded-full bg-[#2aabee] px-1.5 text-[11px] font-semibold text-white">{unread > 99 ? '99+' : unread}</span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="mt-4">{children}</div>
      </PageShell>
    </Layout>
  );
}
