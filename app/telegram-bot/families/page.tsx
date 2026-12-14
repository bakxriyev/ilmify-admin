'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { AlertTriangle, BellRing, BookOpenCheck, CalendarCheck, Loader2, RefreshCw, Send, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHead } from '@/components/super/kit';
import { familyApi, UZ_MONTHS, type FamilyChat } from '@/services/intakeApi';
import { telegramBotApi, getCenterIdOrThrow } from '@/services/telegramBotApi';
import { apiError } from '@/services/superApi';

const SENDS = [
  { icon: CalendarCheck, title: 'Har kuni davomat', text: 'Ustoz davomatni saqlashi bilan: keldi / kelmadi va sababi. Bir nechta farzand bo‘lsa, hammasi bitta xabarda.' },
  { icon: BookOpenCheck, title: 'Uy ishi', text: 'Darsga uy ishi yoki unit ulangan bo‘lsa: nima berilgani va oldingi uy ishi bajarilgani.' },
  { icon: Wallet, title: 'To‘lov qabul qilindi', text: 'Admin to‘lovni kiritishi bilan chek kabi xabar.' },
  { icon: BellRing, title: 'Oy boshida eslatma', text: 'Har oyning 1-kuni soat 09:00 da: har farzand va guruh bo‘yicha oylik summa, to‘langan va qolgan qism.' },
];

const STEPS = [
  { title: 'Botni ulang', text: 'Telegram’da @BotFather → /newbot. Bergan tokenni “Bot ulash” sahifasiga kiriting va yoqing.' },
  { title: 'Guruhdagi xabarlarni ko‘rsin', text: '@BotFather → /setprivacy → botingiz → Disable. Shunda ota-ona raqamni oddiy xabar qilib yozsa ham bot tushunadi.' },
  { title: 'Oila guruhiga qo‘shing', text: 'Ota-onalar o‘z Telegram guruhiga botni qo‘shadi. Bot salom berib, nima qilishini aytadi va raqam so‘raydi.' },
  { title: 'Raqam yuboriladi', text: 'Ota-onaning raqami bazada bo‘lsa, barcha farzandlari ulanadi. Bo‘lmasa farzand raqami va paroli bilan ulanadi, keyin ota-ona o‘z raqamini biriktira oladi.' },
];

const since = (s: string) => {
  const d = new Date(s);
  return `${d.getDate()}-${UZ_MONTHS[d.getMonth()]}`;
};

export default function FamiliesPage() {
  const [chats, setChats] = useState<FamilyChat[] | null>(null);
  const [botOn, setBotOn] = useState<boolean | null>(null);
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const cid = await getCenterIdOrThrow();
      const [list, cfg] = await Promise.all([familyApi.list(), telegramBotApi.getConfig(cid).catch(() => null)]);
      setChats(list);
      setBotOn(!!cfg?.is_active && !!cfg?.bot_token);
    } catch (e) {
      toast.error(apiError(e));
      setChats((c) => c ?? []);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const sendMonthly = async () => {
    if (sending) return;
    if (!globalThis.confirm?.('Barcha ulangan oila guruhlariga shu oyning to‘lov eslatmasi yuborilsinmi?')) return;
    setSending(true);
    try {
      const r = await familyApi.sendMonthly();
      toast.success(r.reached ? `${r.reached} ta guruhga yuborildi` : 'Yuboriladigan guruh topilmadi');
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setSending(false);
    }
  };

  const kids = chats?.reduce((n, c) => n + c.children.length, 0) ?? 0;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 pb-24">
        <PageHead
          title="Oila guruhlari"
          sub="Ota-onalar Telegram guruhiga botni qo‘shadi: bot faqat o‘sha oilaning farzandlari haqida xabar beradi."
          action={
            <>
              <Button variant="outline" size="icon" onClick={load} disabled={loading} aria-label="Yangilash">
                <RefreshCw className={loading ? 'size-4 animate-spin' : 'size-4'} />
              </Button>
              <Button onClick={sendMonthly} disabled={sending || !botOn || !chats?.length} className="gap-1.5">
                {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Oylik eslatmani hozir yuborish
              </Button>
            </>
          }
        />

        {botOn === false && (
          <div className="flex items-start gap-3 rounded-[14px] border border-[color-mix(in_oklab,var(--warn)_35%,transparent)] bg-[color-mix(in_oklab,var(--warn)_10%,transparent)] p-4">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-[var(--warn)]" />
            <div className="min-w-0 flex-1 text-[13.5px]">
              <p className="font-semibold">Bot hali ulanmagan</p>
              <p className="text-[var(--muted-foreground)]">Token kiritilmaguncha oilalarga hech qanday xabar ketmaydi.</p>
            </div>
            <Button asChild size="sm" variant="outline" className="shrink-0">
              <Link href="/telegram-bot">Bot ulash</Link>
            </Button>
          </div>
        )}

        <section className="lg-surface rounded-[18px] p-4 sm:p-5">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-[15px] font-semibold">Ulangan guruhlar</h2>
            {chats && chats.length > 0 && (
              <span className="text-[12.5px] tabular-nums text-[var(--muted-foreground)]">{chats.length} guruh · {kids} farzand</span>
            )}
          </div>
          {!chats ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 rounded-[12px]" />)}
            </div>
          ) : chats.length === 0 ? (
            <div className="rounded-[14px] border border-dashed border-[var(--border)] px-4 py-8 text-center">
              <p className="text-[14px] font-medium">Hali birorta oila guruhi ulanmagan</p>
              <p className="mx-auto mt-1 max-w-md text-[13px] text-[var(--muted-foreground)]">Pastdagi qadamlarni ota-onalarga yuboring: botni guruhga qo‘shib, raqam yuborishlari kifoya.</p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {chats.map((c) => (
                <li key={c.chat_id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium">{c.title || 'Nomsiz guruh'}</p>
                    <p className="text-[12px] text-[var(--muted-foreground)]">{since(c.since)} dan beri</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 sm:justify-end">
                    {c.children.map((k) => (
                      <span key={k.id} className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[12px] font-medium text-[var(--accent-ink)]">{k.name}</span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="grid gap-5 md:grid-cols-2">
          <section className="lg-surface rounded-[18px] p-4 sm:p-5">
            <h2 className="mb-3 text-[15px] font-semibold">Qanday ulanadi</h2>
            <ol className="space-y-3.5">
              {STEPS.map((s, i) => (
                <li key={s.title} className="flex gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-[12px] font-semibold tabular-nums text-white">{i + 1}</span>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold">{s.title}</p>
                    <p className="text-[12.5px] leading-relaxed text-[var(--muted-foreground)]">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
          <section className="lg-surface rounded-[18px] p-4 sm:p-5">
            <h2 className="mb-3 text-[15px] font-semibold">Bot nimalarni yuboradi</h2>
            <ul className="space-y-3.5">
              {SENDS.map(({ icon: Ico, title, text }) => (
                <li key={title} className="flex gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-ink)]"><Ico className="size-4" /></span>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold">{title}</p>
                    <p className="text-[12.5px] leading-relaxed text-[var(--muted-foreground)]">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
    </div>
  );
}
