'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowRight, CalendarClock, Check, Copy, Loader2, Search, Send, UserPlus, X } from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PageHead } from '@/components/super/kit';
import { GroupChooser, initials, useCenterGroups } from '@/components/groups/shared';
import { dayText, intakeApi, todayIso, UZ_MONTHS, type Trial, type TrialList, type TrialStatus } from '@/services/intakeApi';
import { apiError } from '@/services/superApi';
import { ReferrerTag, StudentPicker, type PickedStudent } from '@/components/referral/shared';
import { cn } from '@/lib/utils';

const TABS: { key: TrialStatus; label: string }[] = [
  { key: 'pending', label: 'Kutilmoqda' },
  { key: 'accepted', label: 'Qabul qilindi' },
  { key: 'rejected', label: 'Rad etildi' },
];

const relDay = (iso: string) => {
  const t = todayIso();
  if (iso === t) return 'Bugun';
  const d = (Date.parse(iso) - Date.parse(t)) / 86_400_000;
  if (d === 1) return 'Ertaga';
  if (d === -1) return 'Kecha';
  return dayText(iso);
};
/** "12-dekabr, 02:40" in Tashkent time. */
const when = (s: string | null) => {
  if (!s) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tashkent', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(s)).map((x) => [x.type, x.value]));
  return `${p.day}-${UZ_MONTHS[Number(p.month) - 1]}, ${p.hour}:${p.minute}`;
};

export default function IntakePage() {
  const [tab, setTab] = useState<TrialStatus>('pending');
  const [q, setQ] = useState('');
  const [data, setData] = useState<TrialList | null>(null);
  const [creating, setCreating] = useState(false);
  const [redirecting, setRedirecting] = useState<Trial | null>(null);
  const [created, setCreated] = useState<Trial | null>(null);

  const load = useCallback(() => {
    intakeApi.list(tab, q).then(setData, (e) => toast.error(apiError(e, 'Ro‘yxatni yuklab bo‘lmadi')));
  }, [tab, q]);
  useEffect(() => {
    const t = setTimeout(load, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  const shown = data && data.status === tab ? data : null;
  const counts = data?.counts;

  const cancel = async (t: Trial) => {
    if (!confirm(`${t.student.first_name}ning sinov darsi bekor qilinsinmi?`)) return;
    try {
      await intakeApi.cancel(t.id);
      toast.success('Bekor qilindi');
      load();
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  return (
    <Layout>
      <div className="mx-auto w-full max-w-4xl space-y-5 p-4 pb-24 md:p-6">
        <PageHead
          title="Yangi o‘quvchilar"
          sub="Sinov darsiga yozing. Dars kuni ustoz o‘quvchini qabul qiladi yoki sababini yozib rad etadi."
          action={
            <Button onClick={() => setCreating(true)} className="gap-1.5">
              <UserPlus className="size-4" /> Sinov darsiga yozish
            </Button>
          }
        />

        <div className="flex flex-wrap items-center gap-3">
          <div role="tablist" aria-label="Holat" className="lg-chrome flex w-full rounded-[12px] p-0.5 sm:w-auto">
            {TABS.map((t) => {
              const n = counts?.[t.key] ?? 0;
              const alert = t.key === 'rejected' && (counts?.to_redirect ?? 0) > 0;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.key}
                  onClick={() => setTab(t.key)}
                  className={cn('flex h-8 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] px-2.5 text-[13px] font-medium transition-colors sm:flex-none sm:px-3', tab === t.key ? 'lg-lens' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]')}
                >
                  {t.label}
                  <span
                    className={cn(
                      'rounded-full px-1.5 text-[11px] font-semibold leading-[18px] tabular-nums',
                      alert ? 'bg-[var(--bad)] text-white' : tab === t.key ? 'bg-[var(--accent)] text-white' : 'bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]',
                    )}
                    title={alert ? `${counts?.to_redirect} tasi boshqa guruhga yo‘naltirilmagan` : undefined}
                  >
                    {n}
                  </span>
                </button>
              );
            })}
          </div>
          <label className="relative ml-auto w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Ism, telefon yoki guruh"
              aria-label="Qidirish"
              className="h-9 w-full rounded-[12px] border border-[var(--border)] bg-[var(--background)] pl-9 pr-3 text-[13.5px] outline-none focus:border-[var(--accent)]"
            />
          </label>
        </div>

        {tab === 'rejected' && (counts?.to_redirect ?? 0) > 0 && (
          <p className="rounded-[14px] bg-[color-mix(in_oklab,var(--bad)_10%,transparent)] px-4 py-2.5 text-[13px] text-[var(--bad)]">
            {counts?.to_redirect} ta o‘quvchi hali boshqa guruhga yo‘naltirilmagan.
          </p>
        )}

        {!shown ? (
          <Skeleton className="h-64 rounded-[22px]" />
        ) : shown.items.length === 0 ? (
          <div className="lg-surface rounded-[22px] px-6 py-14 text-center">
            <p className="text-[15px] font-medium">{q ? 'Hech narsa topilmadi' : tab === 'pending' ? 'Sinov darsini kutayotgan o‘quvchi yo‘q' : tab === 'accepted' ? 'Hali hech kim qabul qilinmagan' : 'Rad etilgan o‘quvchi yo‘q'}</p>
            {tab === 'pending' && !q && <p className="mt-1 text-[13px] text-[var(--muted-foreground)]">Yangi o‘quvchi kelganda “Sinov darsiga yozish”ni bosing.</p>}
          </div>
        ) : (
          <ul className="lg-surface divide-y divide-[var(--border)] overflow-hidden rounded-[22px]">
            {shown.items.map((t) => (
              <Row key={t.id} t={t} onRedirect={() => setRedirecting(t)} onCancel={() => cancel(t)} />
            ))}
          </ul>
        )}
      </div>

      {creating && (
        <CreateDialog
          onClose={() => setCreating(false)}
          onDone={(t) => {
            setCreating(false);
            setTab('pending');
            load();
            if (t.created) setCreated(t);
            else toast.success(`${t.student.first_name} sinov darsiga yozildi`);
          }}
        />
      )}
      {redirecting && (
        <RedirectDialog
          trial={redirecting}
          onClose={() => setRedirecting(null)}
          onDone={() => {
            setRedirecting(null);
            toast.success('Boshqa guruhga yo‘naltirildi');
            load();
          }}
        />
      )}
      {created && <CreatedDialog t={created} onClose={() => setCreated(null)} />}
    </Layout>
  );
}

function Row({ t, onRedirect, onCancel }: { t: Trial; onRedirect: () => void; onCancel: () => void }) {
  const s = t.student;
  return (
    <li className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-start sm:px-5">
      <div className="flex min-w-0 flex-1 gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[13px] font-semibold text-[var(--accent-ink)]">{initials(s.first_name, s.last_name)}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14.5px] font-medium">
            {s.first_name} {s.last_name}
            <span className="ml-2 text-[12.5px] font-normal tabular-nums text-[var(--muted-foreground)]">{s.phone_number}</span>
          </p>
          <p className="truncate text-[12.5px] text-[var(--muted-foreground)]">
            {t.group.name}
            {t.group.teacher ? ` · ${t.group.teacher}` : ''}
            {t.group.level ? ` · ${t.group.level}` : ''}
          </p>
          {t.referrer && <ReferrerTag by={t.referrer} className="mt-1" />}
          <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-[var(--muted-foreground)]">
            <CalendarClock className="size-3.5" />
            Sinov darsi: <span className="font-medium text-[var(--foreground)]">{relDay(t.date)}{t.time ? `, ${t.time}` : ''}</span>
          </p>
          {t.status === 'rejected' && t.note && (
            <blockquote className="mt-2 rounded-[10px] border-l-2 border-[var(--bad)] bg-[color-mix(in_oklab,var(--bad)_7%,transparent)] px-3 py-1.5 text-[13px] leading-[19px]">
              <span className="text-[var(--muted-foreground)]">Ustoz izohi: </span>
              {t.note}
            </blockquote>
          )}
          {t.admin_note && t.status === 'pending' && <p className="mt-1 text-[12.5px] italic text-[var(--muted-foreground)]">Izoh: {t.admin_note}</p>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 pl-[52px] sm:flex-col sm:items-end sm:pl-0">
        {t.status === 'pending' && (
          <>
            <span className="rounded-full bg-[color-mix(in_oklab,var(--warn)_16%,transparent)] px-2.5 py-1 text-[12px] font-medium text-[color-mix(in_oklab,var(--warn)_75%,var(--foreground))]">Ustoz qarorini kutmoqda</span>
            <button type="button" onClick={onCancel} className="flex items-center gap-1 text-[12.5px] text-[var(--muted-foreground)] hover:text-[var(--bad)]">
              <X className="size-3.5" /> Bekor qilish
            </button>
          </>
        )}
        {t.status === 'accepted' && (
          <>
            <span className="flex items-center gap-1 rounded-full bg-[color-mix(in_oklab,var(--ok)_14%,transparent)] px-2.5 py-1 text-[12px] font-medium text-[var(--ok)]">
              <Check className="size-3.5" /> Jurnalga qo‘shildi
            </span>
            {t.decided_at && <span className="whitespace-nowrap text-[12px] text-[var(--muted-foreground)]">{when(t.decided_at)}</span>}
          </>
        )}
        {t.status === 'rejected' &&
          (t.redirect ? (
            <span className="flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[12px] font-medium text-[var(--accent-ink)]">
              <ArrowRight className="size-3.5" /> {t.redirect.group}
            </span>
          ) : (
            <Button size="sm" onClick={onRedirect} className="gap-1.5">
              <Send className="size-3.5" /> Boshqa guruhga
            </Button>
          ))}
        {t.status === 'rejected' && t.decided_at && <span className="whitespace-nowrap text-[12px] text-[var(--muted-foreground)]">{when(t.decided_at)}</span>}
      </div>
    </li>
  );
}

function CreateDialog({ onClose, onDone }: { onClose: () => void; onDone: (t: Trial) => void }) {
  const groups = useCenterGroups();
  const [f, setF] = useState({ first_name: '', last_name: '', phone: '', group_id: 0, date: todayIso(), note: '' });
  const [by, setBy] = useState<PickedStudent | null>(null);
  const [busy, setBusy] = useState(false);
  const digits = f.phone.replace(/\D/g, '').replace(/^998(?=\d{9})/, '').slice(0, 9);
  const ok = f.first_name.trim().length >= 2 && digits.length === 9 && f.group_id > 0 && !!f.date;
  const submit = async () => {
    if (!ok || busy) return;
    setBusy(true);
    try {
      const done = await intakeApi.create({ first_name: f.first_name.trim(), last_name: f.last_name.trim(), phone_number: digits, group_id: f.group_id, date: f.date, note: f.note.trim() || undefined, referrer_id: by?.id });
      if (done.referral_error) toast.error(`Sinov darsiga yozildi, lekin taklif saqlanmadi: ${done.referral_error}`, { duration: 7000 });
      onDone(done);
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Sinov darsiga yozish</DialogTitle>
          <DialogDescription>Shu raqamli o‘quvchi bazada bo‘lsa, o‘sha akkaunt ishlatiladi.</DialogDescription>
        </DialogHeader>
        <div className="min-w-0 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="in-first">Ism</Label>
              <Input id="in-first" value={f.first_name} onChange={(e) => setF({ ...f, first_name: e.target.value })} autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="in-last">Familiya</Label>
              <Input id="in-last" value={f.last_name} onChange={(e) => setF({ ...f, last_name: e.target.value })} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="in-phone">Telefon</Label>
            <div className="flex h-10 items-center rounded-[10px] border border-[var(--border)] px-3 focus-within:border-[var(--accent)]">
              <span className="mr-2 text-[14px] font-medium tabular-nums text-[var(--muted-foreground)]">+998</span>
              <input id="in-phone" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="90 123 45 67" className="h-full flex-1 bg-transparent text-[14px] tabular-nums outline-none" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Guruh</Label>
            <GroupChooser groups={groups} value={f.group_id} onChange={(id) => setF({ ...f, group_id: id })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="in-date">Sinov darsi kuni</Label>
              <Input id="in-date" type="date" min={todayIso()} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="in-note">Izoh (ixtiyoriy)</Label>
              <Input id="in-note" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="masalan: IELTS 6.0 maqsad" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Kim taklif qilgan (ixtiyoriy)</Label>
            <StudentPicker value={by} onChange={setBy} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button onClick={submit} disabled={!ok || busy} className="gap-1.5">
            {busy && <Loader2 className="size-4 animate-spin" />} Yozish
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RedirectDialog({ trial, onClose, onDone }: { trial: Trial; onClose: () => void; onDone: () => void }) {
  const groups = useCenterGroups();
  const [groupId, setGroupId] = useState(0);
  const [date, setDate] = useState(todayIso());
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!groupId || busy) return;
    setBusy(true);
    try {
      await intakeApi.redirect(trial.id, { group_id: groupId, date });
      onDone();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Boshqa guruhga yo‘naltirish</DialogTitle>
          <DialogDescription>
            {trial.student.first_name} {trial.student.last_name} — {trial.group.name} guruhida rad etilgan. Yangi guruhda yana sinov darsiga yoziladi.
          </DialogDescription>
        </DialogHeader>
        {trial.note && <p className="rounded-[10px] bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] px-3 py-2 text-[13px]">“{trial.note}”</p>}
        <div className="min-w-0 space-y-4">
          <div className="space-y-1.5">
            <Label>Yangi guruh</Label>
            <GroupChooser groups={groups} value={groupId} onChange={setGroupId} exclude={trial.group.id} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rd-date">Sinov darsi kuni</Label>
            <Input id="rd-date" type="date" min={todayIso()} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button onClick={submit} disabled={!groupId || busy} className="gap-1.5">
            {busy && <Loader2 className="size-4 animate-spin" />} Yo‘naltirish
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CreatedDialog({ t, onClose }: { t: Trial; onClose: () => void }) {
  const text = useMemo(() => `Ilmify: login ${t.student.phone_number}, parol ${t.password}`, [t]);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t.student.first_name} sinov darsiga yozildi</DialogTitle>
          <DialogDescription>Yangi akkaunt ochildi. Login va parolni o‘quvchiga bering: dars kuni ustoz qabul qilgach, ilovada guruhini ko‘radi.</DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-[14px] bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] px-4 py-3 text-[14px]">
          <dt className="text-[var(--muted-foreground)]">Login</dt>
          <dd className="font-medium tabular-nums">{t.student.phone_number}</dd>
          <dt className="text-[var(--muted-foreground)]">Parol</dt>
          <dd className="font-mono text-[16px] font-semibold tracking-wider">{t.password}</dd>
          <dt className="text-[var(--muted-foreground)]">Guruh</dt>
          <dd>{t.group.name}, {relDay(t.date)}</dd>
        </dl>
        <DialogFooter>
          <Button
            variant="outline"
            className="gap-1.5"
            onClick={() => {
              navigator.clipboard?.writeText(text).then(() => toast.success('Nusxa olindi'), () => {});
            }}
          >
            <Copy className="size-4" /> Nusxa olish
          </Button>
          <Button onClick={onClose}>Tayyor</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
