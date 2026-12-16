'use client';

import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Ban, CheckCheck, CircleStop, Copy, DoorOpen, Loader2, MonitorCheck, Pencil, Play, Search, Trash2, UserPlus, UserRoundX, Wallet, X,
} from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SessionDialog } from '@/components/mock/SessionDialog';
import { BandChip, CD_URL, IconBtn, StatusPill } from '@/components/mock/bits';
import { ExamDetailDialog } from '@/components/mock/ExamDetail';
import { mockApi, when, type MockBooking, type People, type SessionDetail } from '@/services/mockApi';
import { apiError, som } from '@/services/superApi';
import { cn } from '@/lib/utils';

const SECTION: Record<string, string> = { countdown: 'Boshlanishiga', listening: 'Listening', reading: 'Reading', writing: 'Writing', finished: 'Tugadi' };

function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

export default function MockSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number(use(params).id);
  const router = useRouter();
  const [s, setS] = useState<SessionDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [edit, setEdit] = useState(false);
  const [add, setAdd] = useState(false);
  const [startAsk, setStartAsk] = useState(false);
  const [finishAsk, setFinishAsk] = useState(false);
  const [checkers, setCheckers] = useState(false);
  const [detail, setDetail] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const skew = useRef(0);
  const [now, setNow] = useState(Date.now());

  const load = useCallback(async () => {
    try {
      const x = await mockApi.session(id);
      skew.current = Date.parse(x.server_now) - Date.now();
      setS(x);
    } catch (e) {
      if (!s) {
        toast.error(apiError(e, 'Mock topilmadi'));
        setFailed(true);
      }
    }
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
  }, [load]);
  // Live room: refresh every 3 s while candidates arrive or write.
  useEffect(() => {
    if (!s || (s.status !== 'scheduled' && s.status !== 'live')) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [s?.status, load]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() + skew.current), 500);
    return () => clearInterval(t);
  }, []);

  const run = async (key: string, fn: () => Promise<unknown>, ok?: string) => {
    setBusy(key);
    try {
      const r = await fn();
      if (ok) toast.success(ok);
      await load();
      return r;
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(null);
    }
  };

  const active = s?.bookings.filter((b) => b.status !== 'cancelled') || [];
  const waiting = active.filter((b) => b.waiting);
  const admitted = active.filter((b) => b.admitted);
  const unpaidWaiting = s && s.price > 0 ? waiting.filter((b) => !b.paid) : [];
  const start = s?.started_at ? Date.parse(s.started_at) : null;
  const end = s?.ends_at ? Date.parse(s.ends_at) : null;
  const kiosk = CD_URL;
  // The section on the (server-synced) clock, so the panel moves on without waiting for a poll.
  const tl = s?.timeline;
  const live: { section: keyof typeof SECTION; left: number } = !tl ? { section: 'listening', left: 0 }
    : now < tl.start ? { section: 'countdown', left: tl.start - now }
    : now < tl.lEnd ? { section: 'listening', left: tl.lEnd - now }
    : now < tl.rEnd ? { section: 'reading', left: tl.rEnd - now }
    : now < tl.wEnd ? { section: 'writing', left: tl.wEnd - now }
    : { section: 'finished', left: 0 };

  const remove = async () => {
    if (!s || !confirm(active.length ? `${active.length} ta yozilish bor. Mock bekor qilinsinmi? Yozilishlar ham bekor bo‘ladi.` : 'Mock kuni o‘chirilsinmi?')) return;
    const r = await run('delete', () => mockApi.deleteSession(s.id));
    if (r) router.push('/mock');
  };

  return (
    <Layout>
      <div className="mx-auto w-full max-w-6xl space-y-5 p-4 md:p-6">
        <Link href="/mock" className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
          <ArrowLeft className="size-4" /> Mock kunlari
        </Link>

        {!s ? (
          failed ? <p className="text-sm text-[var(--muted-foreground)]">Mock topilmadi.</p> : <Skeleton className="h-48 rounded-[24px]" />
        ) : (
          <>
            <header className="lg-surface rounded-[24px] p-5 sm:p-6">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-[24px] font-bold leading-tight tracking-[-0.025em]">{s.title}</h1>
                    <StatusPill s={s} always />
                  </div>
                  <p className="mt-1 text-[13.5px] text-[var(--muted-foreground)] tabular-nums">
                    {when(s.starts_at)} · {s.test_title || 'har kimga tasodifiy test'} · {s.price ? som(s.price) : 'bepul'}{s.outsiders ? ' · mehmonlar ham' : ''}
                  </p>
                  <p className="mt-0.5 text-[13px] text-[var(--muted-foreground)]">Natija: {s.results_at ? when(s.results_at) : <button type="button" onClick={() => setEdit(true)} className="font-medium text-[var(--accent-ink)] underline-offset-4 hover:underline">sanasini belgilang</button>}</p>
                </div>
                <div className="flex items-center gap-1">
                  <IconBtn label="Tahrirlash" onClick={() => setEdit(true)}><Pencil /></IconBtn>
                  {!s.started_at && <IconBtn label="O‘chirish yoki bekor qilish" danger onClick={remove}><Trash2 /></IconBtn>}
                </div>
              </div>

              {/* control strip */}
              <div className="mt-5 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
                <div className="grid grid-cols-3 gap-2 sm:max-w-md">
                  <Stat label="Yozilgan" value={`${active.length}/${s.seats}`} />
                  <Stat label="Kompyuterda kutmoqda" value={waiting.length} tone={waiting.length ? 'warn' : undefined} />
                  <Stat label="Ruxsat berilgan" value={admitted.length} tone={admitted.length ? 'ok' : undefined} />
                </div>
                {s.status === 'scheduled' && (
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" disabled={!waiting.length || busy === 'admit'} onClick={() => run('admit', async () => {
                      const r = await mockApi.admit(s.id);
                      toast.success(`${r.admitted} kishiga ruxsat berildi${r.unpaid ? ` · ${r.unpaid} kishi to‘lamagan` : ''}`);
                    })}>
                      {busy === 'admit' ? <Loader2 className="animate-spin" /> : <CheckCheck />} Hammaga ruxsat
                    </Button>
                    <Button disabled={!admitted.length} onClick={() => setStartAsk(true)}><Play /> Imtihonni boshlash</Button>
                  </div>
                )}
                {s.status === 'live' && start && end && (
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="rounded-[14px] bg-[color-mix(in_oklab,var(--bad)_9%,transparent)] px-4 py-2 text-right">
                      <p className="text-[12px] font-medium text-[var(--muted-foreground)]">{SECTION[live.section]}{live.section === 'countdown' || live.section === 'finished' ? '' : ' tugashiga'}</p>
                      <p className="text-[22px] font-bold leading-tight tabular-nums">{clock(live.left)}</p>
                      {live.section !== 'countdown' && live.section !== 'finished' && <p className="text-[11.5px] text-[var(--muted-foreground)] tabular-nums">jami {clock(end - now)}</p>}
                    </div>
                    <Button variant="outline" className="text-[var(--bad)]" onClick={() => setFinishAsk(true)}><CircleStop /> Favqulodda tugatish</Button>
                  </div>
                )}
                {s.status === 'finished' && (
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => setCheckers(true)}><UserPlus /> Writing tekshiruvchilari</Button>
                    <Button asChild variant="outline"><Link href={`/mock/results?session=${s.id}`}>Natijalar</Link></Button>
                  </div>
                )}
              </div>
              {unpaidWaiting.length > 0 && s.status === 'scheduled' && (
                <p className="mt-3 flex items-center gap-2 rounded-[12px] bg-[color-mix(in_oklab,var(--warn)_10%,transparent)] px-3.5 py-2.5 text-[13px]">
                  <Wallet className="size-4 shrink-0 text-[var(--warn)]" /> {unpaidWaiting.length} kishi kompyuterda kutmoqda, lekin to‘lov belgilanmagan: ularga ruxsat berilmaydi.
                </p>
              )}
            </header>

            {s.status === 'scheduled' && <KioskCard url={kiosk} />}

            <section className="lg-surface overflow-hidden rounded-[22px]">
              <div className="flex flex-wrap items-center gap-3 border-b border-[var(--border)] px-4 py-3 sm:px-5">
                <h2 className="flex-1 text-[15px] font-semibold">Nomzodlar</h2>
                {!s.started_at && s.status !== 'cancelled' && <Button size="sm" onClick={() => setAdd(true)}><UserPlus /> Qo‘shish</Button>}
              </div>
              {s.bookings.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-[var(--muted-foreground)]">Hali hech kim yozilmagan. O‘quvchilar ilovadagi “Imtihonlar” bo‘limidan yoziladi.</p>
              ) : (
                <>
                <ul className="divide-y divide-[var(--border)] md:hidden">
                  {s.bookings.map((b) => (
                    <BookingRow key={`${b.id}:${b.seat ?? ''}`} card b={b} s={s} busy={busy} run={run} onOpen={() => setDetail(b.id)} />
                  ))}
                </ul>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[760px] text-[13.5px]">
                    <thead>
                      <tr className="text-left text-[12px] font-semibold text-[var(--muted-foreground)]">
                        <th className="px-4 py-2.5 sm:pl-5">Nomzod</th>
                        <th className="px-2 py-2.5">Kompyuter</th>
                        {s.price > 0 && <th className="px-2 py-2.5">To‘lov</th>}
                        <th className="px-2 py-2.5">Holat</th>
                        {s.status === 'finished' ? <th className="px-2 py-2.5">Natija</th> : <th className="px-2 py-2.5">Javoblar</th>}
                        <th className="px-2 py-2.5" />
                      </tr>
                    </thead>
                    <tbody>
                      {s.bookings.map((b) => (
                        <BookingRow key={`${b.id}:${b.seat ?? ''}`} b={b} s={s} busy={busy} run={run} onOpen={() => setDetail(b.id)} />
                      ))}
                    </tbody>
                  </table>
                </div>
                </>
              )}
            </section>
          </>
        )}
      </div>

      {s && edit && <SessionDialog open session={s} onClose={() => setEdit(false)} onSaved={() => load()} />}
      {s && add && <AddDialog sessionId={s.id} priced={s.price > 0} onClose={() => setAdd(false)} onAdded={load} />}
      {s && checkers && <CheckersDialog sessionId={s.id} onClose={() => setCheckers(false)} onDone={load} />}
      {detail && <ExamDetailDialog bookingId={detail} onClose={() => setDetail(null)} />}

      <Dialog open={startAsk} onOpenChange={setStartAsk}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Imtihon boshlansinmi?</DialogTitle>
            <DialogDescription>
              {admitted.length} ta kompyuterda 15 soniyalik sanoqdan keyin bir vaqtda boshlanadi: Listening (audio o‘zi qo‘yiladi), keyin Reading va Writing. Boshlangandan keyin testni o‘zgartirib bo‘lmaydi.
              {waiting.length > 0 && ` ${waiting.length} kishiga hali ruxsat berilmagan: ular keyin ruxsat olsa, umumiy vaqtdan qolganini ishlaydi.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStartAsk(false)}>Bekor qilish</Button>
            <Button disabled={busy === 'start'} onClick={async () => {
              await run('start', () => mockApi.start(id, 15), 'Imtihon boshlandi');
              setStartAsk(false);
            }}>{busy === 'start' ? <Loader2 className="animate-spin" /> : <Play />} Boshlash</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={finishAsk} onOpenChange={setFinishAsk}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Imtihon hozir tugatilsinmi?</DialogTitle>
            <DialogDescription>Faqat favqulodda holatda (elektr, tarmoq). Barcha kompyuterlarda imtihon to‘xtaydi, shu paytgacha saqlangan javoblar baholanadi. Buni qaytarib bo‘lmaydi.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFinishAsk(false)}>Yo‘q</Button>
            <Button variant="destructive" disabled={busy === 'finish'} onClick={async () => {
              await run('finish', () => mockApi.finish(id), 'Imtihon tugatildi');
              setFinishAsk(false);
            }}>{busy === 'finish' ? <Loader2 className="animate-spin" /> : <CircleStop />} Tugatish</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}

function Stat({ label, value, tone }: { label: string; value: React.ReactNode; tone?: 'ok' | 'warn' }) {
  return (
    <div className="rounded-[14px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-3 py-2">
      <p className={cn('text-[20px] font-bold leading-tight tabular-nums', tone === 'ok' && 'text-[var(--ok)]', tone === 'warn' && 'text-[var(--warn)]')}>{value}</p>
      <p className="text-[11.5px] leading-tight text-[var(--muted-foreground)]">{label}</p>
    </div>
  );
}

function BookingRow({ b, s, busy, run, onOpen, card }: {
  card?: boolean;
  b: MockBooking;
  s: SessionDetail;
  busy: string | null;
  run: (key: string, fn: () => Promise<unknown>, ok?: string) => Promise<unknown>;
  onOpen: () => void;
}) {
  const [seat, setSeat] = useState(b.seat ? String(b.seat) : '');
  const cancelled = b.status === 'cancelled';
  const state = cancelled ? { t: 'Bekor qilingan', c: 'text-[var(--faint)]' }
    : b.submitted ? { t: 'Topshirdi', c: 'text-[var(--ok)]' }
    : b.admitted ? { t: s.status === 'live' ? 'Imtihonda' : 'Ruxsat berilgan', c: 'text-[var(--ok)]' }
    : b.waiting ? { t: 'Kompyuterda kutmoqda', c: 'text-[var(--warn)]' }
    : { t: 'Hali kelmagan', c: 'text-[var(--muted-foreground)]' };
  const saveSeat = () => {
    const v = seat.trim() ? Number(seat) : null;
    if (v === b.seat) return;
    run(`seat-${b.id}`, () => mockApi.updateBooking(b.id, { seat: v }));
  };
  const nameEl = (
    <>
        <p className="font-medium">{b.name}{b.guest && <span className="ml-1.5 rounded-full bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--muted-foreground)]">mehmon</span>}</p>
        <p className="text-[12px] text-[var(--muted-foreground)] tabular-nums">{b.phone}{b.speaking_at ? ` · speaking ${when(b.speaking_at)}` : ''}</p>
        {b.test_title && s.started_at ? <p className="truncate text-[11.5px] text-[var(--faint)]">Test: {b.test_title}</p> : null}
    </>
  );
  const seatEl = (
        <Input value={seat} disabled={cancelled || b.submitted} onChange={(e) => setSeat(e.target.value.replace(/\D/g, '').slice(0, 3))} onBlur={saveSeat} onKeyDown={(e) => e.key === 'Enter' && saveSeat()} className="h-8 w-16 text-center tabular-nums" aria-label="Kompyuter raqami" placeholder="—" />
  );
  const payEl = s.price > 0 ? (
          <label className="inline-flex items-center gap-2 text-[12.5px]">
            <Switch checked={b.paid} disabled={cancelled} onCheckedChange={(v) => run(`paid-${b.id}`, () => mockApi.updateBooking(b.id, { paid: v }), v ? 'To‘lov belgilandi' : undefined)} aria-label="To‘lov" />
            <span className={b.paid ? 'text-[var(--ok)]' : 'text-[var(--muted-foreground)]'}>{b.paid ? 'To‘langan' : 'Kassada'}</span>
          </label>
  ) : null;
  const stateEl = (
    <div className={cn('text-[12.5px] font-medium', state.c)}>
        <span className="inline-flex items-center gap-1.5">
          {b.waiting && !cancelled && <span className="size-1.5 animate-pulse rounded-full bg-current" />}
          {state.t}
        </span>
        {b.violations > 0 && <p className="text-[11.5px] font-normal text-[var(--bad)]">oynadan chiqdi: {b.violations}</p>}
    </div>
  );
  const resultEl = (
    <div className="text-[12.5px] tabular-nums">
        {s.status === 'finished' ? (
          b.result ? (
            <button type="button" onClick={onOpen} className="inline-flex items-center gap-2 rounded-[10px] px-1.5 py-1 hover:bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)]">
              <span className="text-[var(--muted-foreground)]">L</span><BandChip v={b.result.listening} />
              <span className="text-[var(--muted-foreground)]">R</span><BandChip v={b.result.reading} />
              <span className="text-[var(--muted-foreground)]">W</span><BandChip v={b.result.writing} />
              <span className="text-[var(--muted-foreground)]">S</span><BandChip v={b.result.speaking} />
            </button>
          ) : <span className="text-[var(--faint)]">—</span>
        ) : b.admitted || b.answered ? (
          <span>{b.answered} javob{b.saved_at ? ` · ${when(b.saved_at, false)}` : ''}</span>
        ) : <span className="text-[var(--faint)]">—</span>}
        {s.status === 'finished' && b.writing_checker && <p className="text-[11.5px] text-[var(--muted-foreground)]">Writing: {b.writing_checker} · {b.writing_scored}/2</p>}
    </div>
  );
  const actionsEl = (
    <>
        {!cancelled && (
          <div className="flex justify-end gap-0.5">
            {b.waiting && s.status !== 'finished' && (
              <IconBtn label="Ruxsat berish" disabled={busy === `admit-${b.id}`} onClick={() => run(`admit-${b.id}`, async () => {
                const r = await mockApi.admit(s.id, [b.id]);
                if (r.unpaid) toast.error('To‘lov belgilanmagan');
              })}><DoorOpen /></IconBtn>
            )}
            {(b.admitted || b.waiting) && !b.submitted && <IconBtn label="Kompyuterdan chiqarish" onClick={() => confirm(`${b.name} kompyuterdan chiqarilsinmi? Javoblari saqlanadi, qayta kirib ruxsat kutadi.`) && run(`rev-${b.id}`, () => mockApi.revoke(b.id), 'Chiqarildi')}><UserRoundX /></IconBtn>}
            {!b.admitted && !b.submitted && !s.started_at && <IconBtn label="Yozilishni bekor qilish" danger onClick={() => confirm(`${b.name} yozilishi bekor qilinsinmi?`) && run(`cancel-${b.id}`, () => mockApi.updateBooking(b.id, { status: 'cancelled' }), 'Bekor qilindi')}><Ban /></IconBtn>}
          </div>
        )}
    </>
  );
  if (card)
    return (
      <li className={cn('space-y-2.5 px-4 py-3', cancelled && 'opacity-50')}>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">{nameEl}</div>
          <div className="flex flex-col items-center gap-0.5 text-[11px] text-[var(--muted-foreground)]">{seatEl}Kompyuter</div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {stateEl}
          {payEl}
          <div className="ml-auto">{actionsEl}</div>
        </div>
        {resultEl}
      </li>
    );
  return (
    <tr className={cn('border-t border-[var(--border)] align-middle', cancelled && 'opacity-50')}>
      <td className="px-4 py-2.5 sm:pl-5">{nameEl}</td>
      <td className="px-2 py-2.5">{seatEl}</td>
      {payEl && <td className="px-2 py-2.5">{payEl}</td>}
      <td className="px-2 py-2.5">{stateEl}</td>
      <td className="px-2 py-2.5">{resultEl}</td>
      <td className="px-2 py-2.5 pr-4">{actionsEl}</td>
    </tr>
  );
}

function KioskCard({ url }: { url: string }) {
  const win = `"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --kiosk --incognito --autoplay-policy=no-user-gesture-required --disable-pinch --overscroll-history-navigation=0 --no-first-run ${url}`;
  const mac = `open -na "Google Chrome" --args --kiosk --incognito --autoplay-policy=no-user-gesture-required --no-first-run ${url}`;
  const copy = (t: string) => navigator.clipboard.writeText(t).then(() => toast.success('Nusxa olindi'), () => toast.error('Nusxa olib bo‘lmadi'));
  return (
    <section className="lg-surface rounded-[22px] p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-ink)]"><MonitorCheck className="size-5" /></span>
        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <p className="text-[15px] font-semibold">CD kompyuterlarni tayyorlash</p>
            <p className="text-[13px] text-[var(--muted-foreground)]">Har bir kompyuterda Chrome’ni shu buyruq bilan oching: to‘liq ekran, boshqa oyna va tugmalar yo‘q, audio o‘zi ijro etiladi. Nomzod telefon raqamini kiritadi va sizning ruxsatingizni kutadi.</p>
          </div>
          <CopyLine label="Havola" value={url} onCopy={copy} />
          <CopyLine label="Windows" value={win} onCopy={copy} />
          <CopyLine label="macOS" value={mac} onCopy={copy} />
          <p className="text-[12px] text-[var(--faint)]">Kiosk rejimidan chiqish: Alt+F4 (Windows) yoki Cmd+Q (macOS). Buni faqat administrator biladi.</p>
        </div>
      </div>
    </section>
  );
}

function CopyLine({ label, value, onCopy }: { label: string; value: string; onCopy: (v: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-16 shrink-0 text-[12px] font-semibold text-[var(--muted-foreground)]">{label}</span>
      <code className="min-w-0 flex-1 truncate rounded-[10px] bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] px-2.5 py-1.5 text-[12px]">{value}</code>
      <IconBtn label={`${label} nusxasi`} onClick={() => onCopy(value)}><Copy /></IconBtn>
    </div>
  );
}

function AddDialog({ sessionId, priced, onClose, onAdded }: { sessionId: number; priced: boolean; onClose: () => void; onAdded: () => void }) {
  const [mode, setMode] = useState<'student' | 'guest'>('student');
  const [q, setQ] = useState('');
  const [people, setPeople] = useState<People['students']>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+998 ');
  const [paid, setPaid] = useState(false);
  const [busy, setBusy] = useState<number | 'guest' | null>(null);
  const [added, setAdded] = useState<number[]>([]);

  useEffect(() => {
    if (mode !== 'student' || q.trim().length < 2) {
      setPeople([]);
      return;
    }
    const t = setTimeout(() => mockApi.people(q).then((p) => setPeople(p.students), () => {}), 250);
    return () => clearTimeout(t);
  }, [q, mode]);

  const add = async (key: number | 'guest', body: Parameters<typeof mockApi.addBooking>[1]) => {
    setBusy(key);
    try {
      await mockApi.addBooking(sessionId, { ...body, paid });
      toast.success('Qo‘shildi');
      if (typeof key === 'number') setAdded((x) => [...x, key]);
      onAdded();
      if (key === 'guest') onClose();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Nomzod qo‘shish</DialogTitle>
          <DialogDescription>Markaz o‘quvchisi yoki tashqaridan kelgan mehmon.</DialogDescription>
        </DialogHeader>
        <div className="lg-chrome flex rounded-[12px] p-0.5">
          {(['student', 'guest'] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)} className={cn('h-8 flex-1 rounded-[10px] text-[13px] font-medium', mode === m ? 'lg-lens' : 'text-[var(--muted-foreground)]')}>{m === 'student' ? 'O‘quvchi' : 'Mehmon'}</button>
          ))}
        </div>
        {priced && (
          <label className="flex items-center gap-2 text-[13.5px]"><Switch checked={paid} onCheckedChange={setPaid} /> Kassada to‘lagan</label>
        )}
        {mode === 'student' ? (
          <div className="space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--faint)]" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ism yoki telefon" className="pl-9" autoFocus />
            </div>
            <ul className="max-h-72 space-y-1 overflow-y-auto">
              {people.map((p) => (
                <li key={p.id} className="flex items-center gap-3 rounded-[12px] px-2 py-1.5 hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium">{p.name}</p>
                    <p className="text-[12px] text-[var(--muted-foreground)] tabular-nums">{p.phone}</p>
                  </div>
                  {added.includes(p.id) ? (
                    <span className="inline-flex h-8 items-center gap-1 px-2 text-[13px] font-medium text-[var(--ok)]"><CheckCheck className="size-4" /> Qo‘shildi</span>
                  ) : (
                    <Button size="sm" variant="outline" disabled={busy === p.id} onClick={() => add(p.id, { student_id: p.id })}>{busy === p.id ? <Loader2 className="animate-spin" /> : <UserPlus />} Qo‘shish</Button>
                  )}
                </li>
              ))}
              {q.trim().length >= 2 && !people.length && <li className="px-2 py-3 text-[13px] text-[var(--muted-foreground)]">Topilmadi</li>}
            </ul>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="g-name">Ism-familiya</Label>
              <Input id="g-name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-phone">Telefon</Label>
              <Input id="g-phone" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" className="tabular-nums" />
              <p className="text-[12px] text-[var(--faint)]">Nomzod imtihon kompyuterida shu raqamni kiritadi; natija SMS bilan boradi.</p>
            </div>
          </div>
        )}
        {mode === 'guest' && (
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
            <Button disabled={busy === 'guest' || name.trim().length < 3 || phone.replace(/\D/g, '').length < 12} onClick={() => add('guest', { guest_name: name.trim(), guest_phone: phone.trim() })}>
              {busy === 'guest' ? <Loader2 className="animate-spin" /> : <UserPlus />} Qo‘shish
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CheckersDialog({ sessionId, onClose, onDone }: { sessionId: number; onClose: () => void; onDone: () => void }) {
  const [teachers, setTeachers] = useState<People['teachers']>([]);
  const [picked, setPicked] = useState<number[]>([]);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  useEffect(() => {
    mockApi.people().then((p) => setTeachers(p.teachers), (e) => toast.error(apiError(e)));
  }, []);
  const shown = useMemo(() => teachers.filter((t) => t.name.toLowerCase().includes(q.toLowerCase())), [teachers, q]);
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Writing tekshiruvchilari</DialogTitle>
          <DialogDescription>Ishlar tanlangan ustozlar orasida teng bo‘linadi. Har bir ustoz o‘z ilovasidagi “Mock tekshirish” bo‘limida ko‘radi.</DialogDescription>
        </DialogHeader>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ustozni qidirish" />
        <ul className="max-h-64 space-y-0.5 overflow-y-auto">
          {shown.map((t) => (
            <li key={t.id}>
              <label className="flex cursor-pointer items-center gap-3 rounded-[10px] px-2 py-1.5 hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]">
                <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={picked.includes(t.id)} onChange={() => setPicked((p) => (p.includes(t.id) ? p.filter((x) => x !== t.id) : [...p, t.id]))} />
                <span className="text-[14px]">{t.name}</span>
              </label>
            </li>
          ))}
        </ul>
        <label className="flex items-center gap-2 text-[13px]"><Switch checked={all} onCheckedChange={setAll} /> Allaqachon biriktirilganlarni ham qayta taqsimlash</label>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}><X /> Yopish</Button>
          <Button disabled={!picked.length || busy} onClick={async () => {
            setBusy(true);
            try {
              const r = await mockApi.assignCheckers(sessionId, picked, all);
              toast.success(`${r.assigned} ta ish taqsimlandi`);
              onDone();
              onClose();
            } catch (e) {
              toast.error(apiError(e));
            } finally {
              setBusy(false);
            }
          }}>{busy ? <Loader2 className="animate-spin" /> : <UserPlus />} Taqsimlash</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
