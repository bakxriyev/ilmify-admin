'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { CalendarPlus, ChevronLeft, ChevronRight, Loader2, Mic, Trash2, UserPlus, X } from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { MockNav } from '@/components/mock/MockNav';
import { BandChip, IconBtn } from '@/components/mock/bits';
import { SpeakingScoreDialog } from '@/components/mock/Score';
import { MONTHS, mockApi, tashkent, WEEKDAYS, when, type MockBooking, type MockSession, type People, type SpeakingSlot } from '@/services/mockApi';
import { apiError } from '@/services/superApi';
import { cn } from '@/lib/utils';

/** YYYY-MM-DD of a date in Tashkent. */
const day = (d: Date) => new Date(d.getTime() + 5 * 3600_000).toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => day(new Date(Date.parse(`${iso}T12:00:00+05:00`) + n * 86400_000));
const dayTitle = (iso: string) => {
  const t = tashkent(`${iso}T12:00:00+05:00`);
  return `${WEEKDAYS[t.wd]}, ${t.d}-${MONTHS[t.m]}`;
};

export default function SpeakingPage() {
  const [from, setFrom] = useState(() => day(new Date()));
  const to = addDays(from, 6);
  const [slots, setSlots] = useState<SpeakingSlot[] | null>(null);
  const [teachers, setTeachers] = useState<People['teachers']>([]);
  const [create, setCreate] = useState(false);
  const [assign, setAssign] = useState<SpeakingSlot | null>(null);
  const [score, setScore] = useState<SpeakingSlot | null>(null);

  const load = useCallback(() => {
    mockApi.slots(from, to).then(setSlots, (e) => toast.error(apiError(e)));
  }, [from, to]);
  useEffect(load, [load]);
  useEffect(() => {
    mockApi.people().then((p) => setTeachers(p.teachers), () => {});
  }, []);

  const byDay = useMemo(() => {
    const m = new Map<string, SpeakingSlot[]>();
    (slots || []).forEach((s) => {
      const k = day(new Date(s.starts_at));
      m.set(k, [...(m.get(k) || []), s]);
    });
    return [...m.entries()];
  }, [slots]);

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      if (ok) toast.success(ok);
      load();
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  return (
    <Layout>
      <div className="mx-auto w-full max-w-5xl space-y-5 p-4 md:p-6">
        <MockNav title="Speaking jadvali">
          <Button onClick={() => setCreate(true)}><CalendarPlus /> Vaqtlar qo‘shish</Button>
        </MockNav>

        <div className="flex items-center gap-2">
          <IconBtn label="Oldingi hafta" onClick={() => setFrom(addDays(from, -7))}><ChevronLeft /></IconBtn>
          <p className="min-w-0 flex-1 text-center text-[14px] font-medium tabular-nums sm:flex-none">{when(`${from}T12:00:00+05:00`).split(',')[0]} – {when(`${to}T12:00:00+05:00`).split(',')[0]}</p>
          <IconBtn label="Keyingi hafta" onClick={() => setFrom(addDays(from, 7))}><ChevronRight /></IconBtn>
          {from !== day(new Date()) && <Button size="sm" variant="ghost" onClick={() => setFrom(day(new Date()))}>Bugun</Button>}
        </div>

        {!slots ? (
          <Skeleton className="h-48 rounded-[22px]" />
        ) : byDay.length === 0 ? (
          <div className="lg-surface rounded-[22px] px-6 py-12 text-center">
            <Mic className="mx-auto size-6 text-[var(--faint)]" />
            <p className="mt-2 font-semibold">Bu haftada speaking vaqti yo‘q</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-[var(--muted-foreground)]">Kun, vaqt oralig‘i va imtihonchini tanlang: masalan 14:00–18:00, har 15 daqiqada. O‘quvchilar bo‘sh vaqtni ilovadan o‘zi tanlaydi.</p>
            <Button className="mt-4" onClick={() => setCreate(true)}><CalendarPlus /> Vaqtlar qo‘shish</Button>
          </div>
        ) : (
          byDay.map(([d, list]) => (
            <section key={d} className="lg-surface overflow-hidden rounded-[22px]">
              <header className="flex items-baseline justify-between gap-3 border-b border-[var(--border)] px-4 py-3 sm:px-5">
                <h2 className="text-[15px] font-semibold first-letter:uppercase">{dayTitle(d)}</h2>
                <span className="text-[12.5px] text-[var(--muted-foreground)] tabular-nums">{list.filter((s) => s.booking_id).length}/{list.length} band</span>
              </header>
              <ul className="divide-y divide-[var(--border)]">
                {list.map((s) => (
                  <li key={s.id} className={cn('grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:flex sm:gap-x-4 sm:px-5', !s.is_active && 'opacity-50')}>
                    <span className="shrink-0 sm:w-24 text-[14px] font-semibold tabular-nums">{when(s.starts_at, false)}<span className="ml-1 text-[12px] font-normal text-[var(--muted-foreground)]">{s.minutes}′</span></span>
                    <div className="min-w-0 flex-1">
                      {s.candidate ? (
                        <>
                          <p className="truncate text-[14px] font-medium">{s.candidate}</p>
                          <p className="truncate text-[12px] text-[var(--muted-foreground)]">{s.session_title}</p>
                        </>
                      ) : (
                        <button type="button" onClick={() => setAssign(s)} className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--accent-ink)] hover:underline"><UserPlus className="size-4" /> Bo‘sh · nomzod biriktirish</button>
                      )}
                    </div>
                    <div className="flex items-center gap-1 sm:order-last">
                      {s.speaking_id && (
                        s.band !== null
                          ? <button type="button" onClick={() => setScore(s)} title="Bahoni o‘zgartirish"><BandChip v={s.band} /></button>
                          : <Button size="sm" variant="outline" onClick={() => setScore(s)}>Baholash</Button>
                      )}
                      {s.speaking_id && s.band === null && <IconBtn label="Nomzodni olib tashlash" onClick={() => confirm(`${s.candidate} bu vaqtdan olib tashlansinmi?`) && act(() => mockApi.cancelSpeaking(s.speaking_id!), 'Olib tashlandi')}><X /></IconBtn>}
                      {!s.speaking_id && <IconBtn label="Vaqtni o‘chirish" danger onClick={() => act(() => mockApi.deleteSlot(s.id))}><Trash2 /></IconBtn>}
                    </div>
                    <div className="col-span-3 flex items-center gap-3 sm:flex-none">
                      <select
                      aria-label="Imtihonchi"
                      value={s.examiner_id ?? ''}
                      onChange={(e) => act(() => mockApi.updateSlot(s.id, { examiner_id: e.target.value ? Number(e.target.value) : null }))}
                      className="h-8 min-w-0 flex-1 rounded-[10px] border border-[var(--border)] bg-transparent px-2 text-[13px] sm:w-44 sm:flex-none"
                    >
                      <option value="">Imtihonchi yo‘q</option>
                      {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                      {s.room && <span className="text-[12.5px] text-[var(--muted-foreground)]">{s.room}</span>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>

      {create && <CreateSlots teachers={teachers} defaultDay={from} onClose={() => setCreate(false)} onDone={load} />}
      {assign && <AssignDialog slot={assign} onClose={() => setAssign(null)} onDone={load} />}
      {score && score.speaking_id && <SpeakingScoreDialog speakingId={score.speaking_id} name={score.candidate || ''} onClose={() => setScore(null)} onSaved={load} />}
    </Layout>
  );
}

function CreateSlots({ teachers, defaultDay, onClose, onDone }: { teachers: People['teachers']; defaultDay: string; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ date: defaultDay, from: '14:00', to: '18:00', minutes: 15, examiner_id: '', room: '' });
  const [busy, setBusy] = useState(false);
  const [a, b] = [f.from, f.to].map((v) => {
    const [h, m] = v.split(':').map(Number);
    return h * 60 + m;
  });
  const count = b > a && f.minutes >= 5 ? Math.floor((b - a) / f.minutes) : 0;
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Speaking vaqtlari</DialogTitle>
          <DialogDescription>Oraliq teng bo‘laklarga bo‘linadi. Bir imtihonchiga bir vaqtda faqat bitta nomzod.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 space-y-1.5">
            <Label htmlFor="sl-date">Kun</Label>
            <Input id="sl-date" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sl-from">Boshlanish</Label>
            <Input id="sl-from" type="time" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sl-to">Tugash</Label>
            <Input id="sl-to" type="time" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sl-min">Har biri (daqiqa)</Label>
            <Input id="sl-min" type="number" min={5} max={60} value={f.minutes} onChange={(e) => setF({ ...f, minutes: Number(e.target.value) })} className="tabular-nums" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sl-room">Xona</Label>
            <Input id="sl-room" value={f.room} onChange={(e) => setF({ ...f, room: e.target.value })} placeholder="Ixtiyoriy" />
          </div>
          <div className="col-span-2 space-y-1.5">
            <Label htmlFor="sl-ex">Imtihonchi</Label>
            <select id="sl-ex" value={f.examiner_id} onChange={(e) => setF({ ...f, examiner_id: e.target.value })} className="h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--card)] px-3 text-[14px]">
              <option value="">Keyin belgilayman</option>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
        </div>
        <p className="text-[13px] text-[var(--muted-foreground)] tabular-nums">{count ? `${count} ta vaqt yaratiladi` : 'Vaqt oralig‘ini tekshiring'}</p>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button disabled={busy || !count} onClick={async () => {
            setBusy(true);
            try {
              const r = await mockApi.createSlots({ date: f.date, from: f.from, to: f.to, minutes: f.minutes, examiner_id: f.examiner_id ? Number(f.examiner_id) : null, room: f.room });
              toast.success(`${r.created} ta vaqt qo‘shildi`);
              onDone();
              onClose();
            } catch (e) {
              toast.error(apiError(e));
            } finally {
              setBusy(false);
            }
          }}>{busy ? <Loader2 className="animate-spin" /> : <CalendarPlus />} Qo‘shish</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Puts a candidate without a speaking time into an empty slot: pick the exam day, then the person. */
function AssignDialog({ slot, onClose, onDone }: { slot: SpeakingSlot; onClose: () => void; onDone: () => void }) {
  const [sessions, setSessions] = useState<MockSession[]>([]);
  const [sid, setSid] = useState<number | null>(null);
  const [people, setPeople] = useState<MockBooking[] | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  useEffect(() => {
    mockApi.sessions().then((s) => {
      const open = s.filter((x) => x.status !== 'cancelled' && (x.booked ?? 0) > 0);
      setSessions(open);
      // The exam day closest to the slot, so the usual case needs no choice.
      const at = Date.parse(slot.starts_at);
      const near = [...open].sort((a, b) => Math.abs(Date.parse(a.starts_at) - at) - Math.abs(Date.parse(b.starts_at) - at))[0];
      if (near) setSid(near.id);
    }, (e) => toast.error(apiError(e)));
  }, [slot.starts_at]);
  useEffect(() => {
    if (!sid) return;
    setPeople(null);
    mockApi.session(sid).then((s) => setPeople(s.bookings.filter((b) => b.status !== 'cancelled' && !b.speaking_id)), (e) => toast.error(apiError(e)));
  }, [sid]);

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{when(slot.starts_at)} · nomzod</DialogTitle>
          <DialogDescription>Speaking vaqti hali yo‘q nomzodlar ko‘rsatilgan.</DialogDescription>
        </DialogHeader>
        <select aria-label="Mock kuni" value={sid ?? ''} onChange={(e) => setSid(Number(e.target.value))} className="h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--card)] px-3 text-[14px]">
          {sessions.map((s) => <option key={s.id} value={s.id}>{s.title} · {when(s.starts_at)}</option>)}
        </select>
        <ul className="max-h-72 space-y-1 overflow-y-auto">
          {!people ? <Skeleton className="h-24 rounded-[12px]" /> : people.length === 0 ? (
            <li className="px-2 py-6 text-center text-[13px] text-[var(--muted-foreground)]">Hamma nomzodning speaking vaqti bor.</li>
          ) : people.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-[12px] px-2 py-1.5 hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">{p.name}</p>
                <p className="text-[12px] text-[var(--muted-foreground)] tabular-nums">{p.phone}</p>
              </div>
              <Button size="sm" variant="outline" disabled={busy === p.id} onClick={async () => {
                setBusy(p.id);
                try {
                  await mockApi.bookSpeaking(slot.id, p.id);
                  toast.success('Biriktirildi');
                  onDone();
                  onClose();
                } catch (e) {
                  toast.error(apiError(e));
                } finally {
                  setBusy(null);
                }
              }}>{busy === p.id ? <Loader2 className="animate-spin" /> : <UserPlus />} Biriktirish</Button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
