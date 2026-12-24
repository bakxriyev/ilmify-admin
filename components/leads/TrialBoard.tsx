'use client';

/* The trial lesson window: everybody booked from a lead, a referral or by hand stands here until the result. */

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowRight, CalendarClock, Check, GraduationCap, Loader2, MoreHorizontal, Search, Send, UserPlus, X } from 'lucide-react';
import { Avatar, Chip } from '@/components/kit';
import { PageHead } from '@/components/super/kit';
import { GroupChooser, forgetGroups, useCenterGroups } from '@/components/groups/shared';
import { ReferrerTag } from '@/components/referral/shared';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { studentPhoto } from '@/lib/photos';
import { cn } from '@/lib/utils';
import { intakeApi, todayIso, UZ_MONTHS, type Trial, type TrialList, type TrialStatus, type WaitingLead } from '@/services/intakeApi';
import { leadsApi } from '@/services/leadsApi';
import { apiError } from '@/services/superApi';
import { AccountDialog, PlaceDialog, RejectDialog, relDay } from './flow';

const TABS: { key: TrialStatus; label: string }[] = [
  { key: 'pending', label: 'Kutilmoqda' },
  { key: 'accepted', label: 'Qabul qilindi' },
  { key: 'rejected', label: 'Rad etildi' },
];
const EMPTY: Record<TrialStatus, string> = {
  pending: 'Sinov darsini kutayotgan o‘quvchi yo‘q',
  accepted: 'Hali hech kim qabul qilinmagan',
  rejected: 'Rad etilgan o‘quvchi yo‘q',
};
/** "12-dekabr, 02:40" in Tashkent time. */
const when = (s: string | null) => {
  if (!s) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tashkent', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(s)).map((x) => [x.type, x.value]));
  return `${p.day}-${UZ_MONTHS[Number(p.month) - 1]}, ${p.hour}:${p.minute}`;
};

type Step = { kind: 'new' } | { kind: 'lead'; lead: WaitingLead } | { kind: 'accept' | 'reject' | 'redirect' | 'account'; t: Trial };

export function TrialBoard() {
  const [tab, setTab] = useState<TrialStatus>('pending');
  const [q, setQ] = useState('');
  const [data, setData] = useState<TrialList | null>(null);
  const [step, setStep] = useState<Step | null>(null);

  const load = useCallback(() => {
    intakeApi.list(tab, q).then(setData, (e) => toast.error(apiError(e, 'Ro‘yxatni yuklab bo‘lmadi')));
  }, [tab, q]);
  useEffect(() => {
    const t = setTimeout(load, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  const shown = data && data.status === tab ? data : null;
  const counts = data?.counts;
  const waiting = tab === 'pending' ? shown?.no_group ?? [] : [];
  const close = () => setStep(null);
  const done = (t?: Trial, to?: TrialStatus) => {
    setStep(t?.password ? { kind: 'account', t } : null);
    if (to && to !== tab) setTab(to);
    else load();
  };
  const run = async (work: Promise<unknown>, text: string) => {
    try {
      await work;
      toast.success(text);
      load();
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 p-4 pb-24 md:p-6">
      <PageHead
        title="Sinov darslari"
        sub="Lid yoki taklif qilingan odam guruhga qo‘shilgunicha shu yerda turadi."
        action={
          <Button onClick={() => setStep({ kind: 'new' })} className="gap-1.5">
            <UserPlus className="size-4" /> Sinov darsiga yozish
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Holat" className="lg-chrome flex w-full rounded-[12px] p-0.5 sm:w-auto">
          {TABS.map((t) => {
            const n = (counts?.[t.key] ?? 0) + (t.key === 'pending' ? counts?.no_group ?? 0 : 0);
            const alert = t.key === 'rejected' && (counts?.to_redirect ?? 0) > 0;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={cn('flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] px-2 text-[13px] font-medium transition-colors sm:flex-none sm:px-3', tab === t.key ? 'lg-lens' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]')}
              >
                {t.label}
                <span
                  className={cn('tabular rounded-full px-1.5 text-[11px] font-semibold leading-[18px]', alert ? 'bg-[var(--bad)] text-white' : tab === t.key ? 'bg-[var(--accent)] text-white' : 'bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]')}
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
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ism, telefon yoki guruh" aria-label="Qidirish" className="h-9 w-full rounded-[12px] border border-[var(--border)] bg-[var(--background)] pl-9 pr-3 text-[13.5px] outline-none focus:border-[var(--accent)]" />
        </label>
      </div>

      {!shown ? (
        <Skeleton className="h-64 rounded-[22px]" />
      ) : (
        <>
          {waiting.length > 0 && (
            <section aria-labelledby="no-group" className="space-y-2">
              <div className="px-1">
                <h2 id="no-group" className="text-[15px] font-semibold">Guruh tanlanmagan <span className="tabular font-normal text-[var(--muted-foreground)]">{waiting.length}</span></h2>
                <p className="text-[13px] text-[var(--muted-foreground)]">Bu lidlar “sinov darsi” deb belgilangan, lekin guruhga yozilmagan.</p>
              </div>
              <ul className="lg-surface divide-y divide-[var(--border)] overflow-hidden rounded-[22px]">
                {waiting.map((l) => (
                  <li key={l.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:px-5">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Avatar first={l.first_name} last={l.last_name} seed={l.id} size={40} />
                      <div className="min-w-0">
                        <p className="truncate text-[14.5px] font-medium">{l.first_name} {l.last_name}</p>
                        <p className="tabular truncate text-[12.5px] text-[var(--muted-foreground)]">{[l.phone_number, l.courses].filter(Boolean).join(', ')}</p>
                        <ReferrerTag by={l.referrer} className="mt-0.5" />
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2 pl-[52px] sm:pl-0">
                      <Button size="sm" onClick={() => setStep({ kind: 'lead', lead: l })}>Guruh tanlash</Button>
                      <Button size="sm" variant="ghost" onClick={() => run(leadsApi.update(l.id, { status: 'not_interested' }), 'Lid “Qiziqmagan” holatiga o‘tdi')}>Kelmaydi</Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {tab === 'rejected' && (counts?.to_redirect ?? 0) > 0 && (
            <p className="rounded-[14px] bg-[color-mix(in_oklab,var(--bad)_10%,transparent)] px-4 py-2.5 text-[13px] text-[var(--bad)]">{counts?.to_redirect} ta o‘quvchi hali boshqa guruhga yo‘naltirilmagan.</p>
          )}

          {shown.items.length > 0 ? (
            <ul className="lg-surface divide-y divide-[var(--border)] overflow-hidden rounded-[22px]">
              {shown.items.map((t) => (
                <Row key={t.id} t={t} onStep={(kind) => setStep({ kind, t })} onCancel={() => run(intakeApi.cancel(t.id), 'Sinov darsi bekor qilindi')} />
              ))}
            </ul>
          ) : waiting.length === 0 ? (
            <div className="lg-surface rounded-[22px] px-6 py-14 text-center">
              <p className="text-[15px] font-medium">{q ? 'Hech narsa topilmadi' : EMPTY[tab]}</p>
              {tab === 'pending' && !q && <p className="mt-1 text-[13px] text-[var(--muted-foreground)]">Lidlar sahifasida yoki shu yerda “Sinov darsiga yozish”ni bosing.</p>}
            </div>
          ) : null}
        </>
      )}

      {step?.kind === 'new' && <PlaceDialog kind="trial" onClose={close} onDone={(t) => done(t, 'pending')} />}
      {step?.kind === 'lead' && <PlaceDialog kind="trial" lead={step.lead} onClose={close} onDone={(t) => done(t)} />}
      {step?.kind === 'accept' && <PlaceDialog kind="enroll" trial={step.t} onClose={close} onDone={(t) => done(t)} />}
      {step?.kind === 'reject' && <RejectDialog id={step.t.id} name={`${step.t.student.first_name} ${step.t.student.last_name}`.trim()} group={step.t.group.name} onClose={close} onDone={() => done()} />}
      {step?.kind === 'redirect' && <RedirectDialog trial={step.t} onClose={close} onDone={() => done()} />}
      {step?.kind === 'account' && <AccountDialog t={step.t} onClose={close} />}
    </div>
  );
}

function Row({ t, onStep, onCancel }: { t: Trial; onStep: (kind: 'accept' | 'reject' | 'redirect') => void; onCancel: () => void }) {
  const s = t.student;
  const late = t.status === 'pending' && t.date < todayIso();
  return (
    <li className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-start sm:px-5">
      <div className="flex min-w-0 flex-1 gap-3">
        <Avatar src={studentPhoto(s.photo)} first={s.first_name} last={s.last_name} seed={s.id} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14.5px] font-medium">{s.first_name} {s.last_name}</p>
          <p className="tabular truncate text-[12.5px] text-[var(--muted-foreground)]">{s.phone_number}</p>
          <p className="truncate text-[13px]">
            {t.group.name}
            {(t.group.teacher || t.group.level) && <span className="text-[var(--muted-foreground)]">, {[t.group.teacher, t.group.level].filter(Boolean).join(', ')}</span>}
          </p>
          <ReferrerTag by={t.referrer} className="mt-1" />
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[12.5px] text-[var(--muted-foreground)]">
            <CalendarClock className="size-3.5" aria-hidden />
            {t.status === 'accepted' ? 'O‘qish boshlangan:' : 'Sinov darsi:'} <span className="font-medium text-[var(--foreground)]">{relDay(t.date)}{t.time && t.status === 'pending' ? `, ${t.time}` : ''}</span>
            {late && <Chip tone="bad">Natija belgilanmagan</Chip>}
          </p>
          {t.status === 'rejected' && t.note && <p className="mt-2 rounded-[10px] bg-[color-mix(in_oklab,var(--bad)_8%,transparent)] px-3 py-1.5 text-[13px] leading-[19px] [overflow-wrap:anywhere]"><span className="text-[var(--muted-foreground)]">Sababi: </span>{t.note}</p>}
          {t.admin_note && t.status === 'pending' && <p className="mt-1 text-[12.5px] text-[var(--muted-foreground)] [overflow-wrap:anywhere]">Izoh: {t.admin_note}</p>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 pl-[52px] sm:pl-0">
        {t.status === 'pending' && (
          <>
            <Button size="sm" onClick={() => onStep('accept')} className="gap-1.5"><GraduationCap className="size-4" /> Guruhga qo‘shish</Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" variant="ghost" className="size-8" aria-label={`${s.first_name}: boshqa amallar`}><MoreHorizontal className="size-4" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => onStep('reject')}><X className="size-4" /> Sinovdan o‘tmadi</DropdownMenuItem>
                <DropdownMenuItem onSelect={onCancel}>Sinovni bekor qilish</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
        {t.status !== 'pending' && (
          <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
            {t.status === 'accepted' ? (
              <Chip tone="ok"><Check className="size-3.5" /> O‘quvchi bo‘ldi</Chip>
            ) : t.redirect ? (
              <Chip tone="accent"><ArrowRight className="size-3.5" /> {t.redirect.group}</Chip>
            ) : (
              <Button size="sm" onClick={() => onStep('redirect')} className="gap-1.5"><Send className="size-3.5" /> Boshqa guruhga</Button>
            )}
            {t.decided_at && <span className="tabular whitespace-nowrap text-[12px] text-[var(--muted-foreground)]">{when(t.decided_at)}</span>}
          </div>
        )}
      </div>
    </li>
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
      toast.success('Boshqa guruhda sinov darsiga yozildi');
      forgetGroups();
      onDone();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Boshqa guruhga yo‘naltirish</DialogTitle>
          <DialogDescription>{trial.student.first_name} {trial.group.name} guruhida sinovdan o‘tmagan. Yangi guruhda yana sinov darsiga yoziladi.</DialogDescription>
        </DialogHeader>
        {trial.note && <p className="rounded-[10px] bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] px-3 py-2 text-[13px] [overflow-wrap:anywhere]">{trial.note}</p>}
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
          <Button variant="outline" onClick={onClose}>Yopish</Button>
          <Button onClick={submit} disabled={!groupId || busy} className="gap-1.5">{busy && <Loader2 className="size-4 animate-spin" />} Yo‘naltirish</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
