'use client';
// Watches the center's Telegram bot for new messages from students, parents and teachers: keeps the
// sidebar's unread badge current and shows a toast for each new message (tap opens the chat).
import { useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import toast from 'react-hot-toast';
import { tgAdminApi } from '@/services/tgAdminApi';
import { setTgUnread } from '@/lib/tgUnread';

const KIND: Record<string, string> = { student: 'Oʻquvchi', parent: 'Ota-ona', teacher: 'Ustoz' };
const KEY = 'ilmify.tg.lastSeen';

export default function TgNotifier({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const path = useRef(pathname);
  useEffect(() => {
    path.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (!enabled) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const tick = async () => {
      if (stop) return;
      if (document.visibilityState === 'visible') {
        try {
          const after = Number(localStorage.getItem(KEY)) || 0;
          const r = await tgAdminApi.unread(after || undefined);
          setTgUnread(r.unread);
          // The first look only sets the baseline: no toasts for old messages.
          if (after && r.fresh.length && !path.current.startsWith('/telegram-bot')) {
            for (const m of [...r.fresh].reverse()) {
              toast(
                (t) => (
                  <button
                    type="button"
                    onClick={() => {
                      toast.dismiss(t.id);
                      router.push(`/telegram-bot?chat=${m.chat_id}`);
                    }}
                    className="flex max-w-[320px] items-start gap-3 text-left"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#2aabee] text-white">
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden><path d="M21.9 4.6 18.6 20c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.2-8.3c.4-.4-.1-.6-.6-.2L6 13.6l-4.9-1.5c-1.1-.3-1.1-1.1.2-1.6L20.5 3.1c.9-.3 1.7.2 1.4 1.5Z" /></svg>
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-semibold">
                        {m.name}
                        {m.kind ? <span className="ml-1 font-normal text-[#64748b]">· {KIND[m.kind]}</span> : null}
                      </span>
                      <span className="line-clamp-2 text-[13px] text-[#475569]">{(m.text || '').replace(/<[^>]+>/g, '') || 'Fayl yubordi'}</span>
                    </span>
                  </button>
                ),
                { id: `tg-${m.id}`, duration: 7000, position: 'top-right' },
              );
            }
          }
          if (r.last_id > after) localStorage.setItem(KEY, String(r.last_id));
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (e: any) {
          // No permission or no bot: stop asking.
          if ([401, 403, 404].includes(e?.response?.status)) return;
        }
      }
      timer = setTimeout(tick, 8000);
    };
    timer = setTimeout(tick, 1500);
    return () => {
      stop = true;
      if (timer) clearTimeout(timer);
    };
  }, [enabled, router]);

  return null;
}
