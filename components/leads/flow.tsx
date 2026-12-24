'use client';

/* From a lead to a student: the same dialogs and the same stages wherever a lead or a trial lesson is shown. */

import { useState } from 'react';
import toast from 'react-hot-toast';
import { ChevronDown, Copy, FlaskConical, GraduationCap, Loader2, X } from 'lucide-react';
import { Chip, type Tone } from '@/components/kit';
import { GroupChooser, forgetGroups, useCenterGroups } from '@/components/groups/shared';
import { StudentPicker, type PickedStudent } from '@/components/referral/shared';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dayText, intakeApi, todayIso, type Trial } from '@/services/intakeApi';
import { leadsApi, type Lead } from '@/services/leadsApi';
import { apiError } from '@/services/superApi';

export const LEAD_STATUS: Record<string, { label: string; tone: Tone }> = {
  new: { label: 'Yangi', tone: 'accent' },
  contacted: { label: 'Bog‘lanildi', tone: 'accent' },
  interested: { label: 'Qiziqqan', tone: 'ok' },
  trial_registered: { label: 'Sinov darsida', tone: 'warn' },
  enrolled: { label: 'O‘quvchi', tone: 'ok' },
  not_interested: { label: 'Qiziqmagan', tone: 'bad' },
  archived: { label: 'Arxiv', tone: 'neutral' },
};
/** The stages a person sets. The other two come from a trial lesson and from a place in a group. */
export const BY_HAND = ['new', 'contacted', 'interested', 'not_interested', 'archived'];

export const relDay = (iso: string) => {
  const t = todayIso();
  if (iso === t) return 'Bugun';
  const d = (Date.parse(iso) - Date.parse(t)) / 86_400_000;
  if (d === 1) return 'Ertaga';
  if (d === -1) return 'Kecha';
  return dayText(iso);
};
const nameOf = (p: { first_name: string; last_name?: string | null }) => [p.first_name, p.last_name].filter((x) => x && x !== '-').join(' ');
const digitsOf = (v: string) => v.replace(/\D/g, '').replace(/^998(?=\d{9})/, '').slice(0, 9);

/* ------------------------------------------------------------- into a group */

export interface FlowPerson { id: number; first_name: string; last_name?: string | null; phone_number: string }

/**
 * Books a trial lesson, or puts straight into a group. For a lead the person is known; without one
 * their name and phone are asked. A phone that belongs to another student is settled here too.
 */
export function PlaceDialog({ kind, lead, trial, onClose, onDone }: { kind: 'trial' | 'enroll'; lead?: FlowPerson; trial?: Trial; onClose: () => void; onDone: (t: Trial) => void }) {
  const groups = useCenterGroups();
  const asks = !lead && !trial;
  const join = kind === 'enroll';
  const start = trial && trial.date <= todayIso() ? trial.date : todayIso();
  const [f, setF] = useState({ first_name: '', last_name: '', phone: '', group_id: trial?.group.id ?? 0, date: start, note: '' });
  const [by, setBy] = useState<PickedStudent | null>(null);
  const [owner, setOwner] = useState<{ id: number; name: string } | null>(null);
  const [other, setOther] = useState(false);
  const [busy, setBusy] = useState(false);
  const who = lead ? nameOf(lead) : trial ? nameOf(trial.student) : '';
  const digits = digitsOf(f.phone);
  const ok = f.group_id > 0 && !!f.date && (!asks || f.first_name.trim().length >= 2) && (!(asks || other) || digits.length === 9);

  const submit = async (same?: number) => {
    if (busy || (!ok && !same)) return;
    setBusy(true);
    setOwner(null);
    try {
      const person = {
        lead_id: lead?.id,
        student_id: same,
        ...(asks ? { first_name: f.first_name.trim(), last_name: f.last_name.trim() } : {}),
        ...(asks || other ? { phone_number: digits } : {}),
      };
      const done = trial
        ? await intakeApi.accept(trial.id, { group_id: f.group_id, date: f.date })
        : join
          ? await intakeApi.enroll({ ...person, group_id: f.group_id, date: f.date })
          : await intakeApi.create({ ...person, group_id: f.group_id, date: f.date, note: f.note.trim() || undefined, referrer_id: by?.id });
      if (done.referral_error) toast.error(`Sinov darsiga yozildi, lekin taklif saqlanmadi: ${done.referral_error}`, { duration: 7000 });
      if (!done.password) toast.success(join ? `${done.student.first_name} ${done.group.name} guruhiga qo‘shildi` : `${done.student.first_name} sinov darsiga yozildi`);
      forgetGroups();
      onDone(done);
    } catch (e) {
      const o = (e as { response?: { data?: { extra?: { student?: { id: number; name: string } } } } })?.response?.data?.extra?.student;
      if (o) setOwner(o);
      else toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{join ? 'Guruhga qo‘shish' : 'Sinov darsiga yozish'}</DialogTitle>
          <DialogDescription>
            {asks
              ? 'Shu ism va raqamli o‘quvchi bazada bo‘lsa, o‘sha akkaunt ishlatiladi.'
              : join
                ? `${who} o‘quvchi bo‘ladi va guruh jurnaliga qo‘shiladi. Uni taklif qilgan o‘quvchi bo‘lsa, va’da qilingan mukofot shunda beriladi.`
                : `${who} sinov darslari oynasida turadi. Dars kuni ustoz yoki siz natijasini belgilaysiz.`}
          </DialogDescription>
        </DialogHeader>
        <div className="min-w-0 space-y-4">
          {asks && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pl-first">Ism</Label>
                <Input id="pl-first" value={f.first_name} onChange={(e) => setF({ ...f, first_name: e.target.value })} autoFocus />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pl-last">Familiya</Label>
                <Input id="pl-last" value={f.last_name} onChange={(e) => setF({ ...f, last_name: e.target.value })} />
              </div>
            </div>
          )}
          {(asks || other) && (
            <div className="space-y-1.5">
              <Label htmlFor="pl-phone">{other && !asks ? `${lead?.first_name}ning o‘z raqami` : 'Telefon'}</Label>
              <div className="flex h-10 items-center rounded-[10px] border border-[var(--border)] px-3 focus-within:border-[var(--accent)]">
                <span className="tabular mr-2 text-[14px] font-medium text-[var(--muted-foreground)]">+998</span>
                <input id="pl-phone" inputMode="tel" value={f.phone} onChange={(e) => { setF({ ...f, phone: e.target.value }); setOwner(null); }} placeholder="90 123 45 67" className="tabular h-full min-w-0 flex-1 bg-transparent text-[14px] outline-none" />
              </div>
            </div>
          )}
          {owner && (
            <div role="alert" className="rounded-[12px] bg-[color-mix(in_oklab,var(--warn)_13%,transparent)] px-3.5 py-3">
              <p className="text-[13.5px] leading-[19px]">
                Bu telefon raqam bazada <b className="font-semibold">{owner.name}</b> nomida bor. Bu o‘sha odammi?
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => submit(owner.id)} disabled={busy}>Ha, o‘sha o‘quvchi</Button>
                <Button size="sm" variant="outline" onClick={() => { setOther(true); setOwner(null); setF({ ...f, phone: '' }); }}>Yo‘q, boshqa raqam yozaman</Button>
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Guruh</Label>
            <GroupChooser groups={groups} value={f.group_id} onChange={(id) => setF({ ...f, group_id: id })} />
          </div>
          <div className={join ? '' : 'grid grid-cols-1 gap-3 sm:grid-cols-2'}>
            <div className="space-y-1.5">
              <Label htmlFor="pl-date">{join ? 'O‘qish boshlangan kun' : 'Sinov darsi kuni'}</Label>
              <Input id="pl-date" type="date" min={join ? undefined : todayIso()} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
              {join && <p className="text-[12px] text-[var(--muted-foreground)]">To‘lov shu kundan hisoblanadi.</p>}
            </div>
            {!join && (
              <div className="space-y-1.5">
                <Label htmlFor="pl-note">Izoh (ixtiyoriy)</Label>
                <Input id="pl-note" value={f.note} maxLength={500} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="masalan: IELTS 6.0 maqsad" />
              </div>
            )}
          </div>
          {asks && !join && (
            <div className="space-y-1.5">
              <Label>Kim taklif qilgan (ixtiyoriy)</Label>
              <StudentPicker value={by} onChange={setBy} />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Yopish</Button>
          <Button onClick={() => submit()} disabled={!ok || busy} className="gap-1.5">
            {busy && <Loader2 className="size-4 animate-spin" />} {join ? 'Guruhga qo‘shish' : 'Sinov darsiga yozish'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The new account's login and password: shown once, right after it was made. */
export function AccountDialog({ t, onClose }: { t: Trial; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t.student.first_name} {t.status === 'pending' ? 'sinov darsiga yozildi' : 'guruhga qo‘shildi'}</DialogTitle>
          <DialogDescription>Yangi akkaunt ochildi. Login va parolni o‘quvchiga bering.</DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-[14px] bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] px-4 py-3 text-[14px]">
          <dt className="text-[var(--muted-foreground)]">Login</dt>
          <dd className="tabular font-medium">{t.student.phone_number}</dd>
          <dt className="text-[var(--muted-foreground)]">Parol</dt>
          <dd className="tabular text-[16px] font-semibold tracking-wider">{t.password}</dd>
          <dt className="text-[var(--muted-foreground)]">Guruh</dt>
          <dd className="min-w-0 break-words">{t.group.name}, {relDay(t.date).toLowerCase()}</dd>
        </dl>
        <DialogFooter>
          <Button variant="outline" className="gap-1.5" onClick={() => navigator.clipboard?.writeText(`Ilmify: login ${t.student.phone_number}, parol ${t.password}`).then(() => toast.success('Nusxa olindi'), () => {})}>
            <Copy className="size-4" /> Nusxa olish
          </Button>
          <Button onClick={onClose}>Tayyor</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RejectDialog({ id, name, group, onClose, onDone }: { id: number; name: string; group: string; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (note.trim().length < 3 || busy) return;
    setBusy(true);
    try {
      await intakeApi.reject(id, note.trim());
      toast.success('Rad etildi');
      onDone();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Sinovdan o‘tmadi</DialogTitle>
          <DialogDescription>{name}, {group}. Lidi “Qiziqqan” holatiga qaytadi, keyin boshqa guruhga yozsangiz bo‘ladi.</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="rj-note">Sababi</Label>
          <textarea id="rj-note" autoFocus maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="masalan: darajasi bu guruhdan past" className="min-h-[88px] w-full rounded-[12px] border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-[14px] outline-none focus:border-[var(--accent)]" />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Yopish</Button>
          <Button variant="destructive" onClick={submit} disabled={note.trim().length < 3 || busy} className="gap-1.5">
            {busy && <Loader2 className="size-4 animate-spin" />} Rad etish
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* --------------------------------------------------------- a lead's stage */

type Step = { kind: 'trial' | 'enroll' | 'reject'; lead: Lead } | { kind: 'account'; t: Trial };

/**
 * Everything the leads pages do with a stage: `status(lead)` is the chip with its menu, `act` opens a
 * step from another button, `dialogs` goes once at the end of the page.
 */
export function useLeadFlow(reload: () => void) {
  const [step, setStep] = useState<Step | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const close = () => setStep(null);
  const done = (t?: Trial) => {
    setStep(t?.password ? { kind: 'account', t } : null);
    reload();
  };

  const setStatus = async (lead: Lead, status: string, quiet = false) => {
    if (busy === lead.id || lead.status === status) return;
    setBusy(lead.id);
    try {
      await leadsApi.update(lead.id, { status });
      if (!quiet) toast.success(`${lead.first_name}: ${LEAD_STATUS[status].label.toLowerCase()}`);
      reload();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(null);
    }
  };
  const cancelTrial = async (lead: Lead) => {
    if (!lead.trial || busy) return;
    setBusy(lead.id);
    try {
      await intakeApi.cancel(lead.trial.id);
      toast.success('Sinov darsi bekor qilindi');
      reload();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(null);
    }
  };

  const waits = (l: Lead) => l.trial?.status === 'pending';
  const studies = (l: Lead) => l.status === 'enrolled' && !!l.group && !waits(l);

  const status = (lead: Lead) => {
    const s = LEAD_STATUS[lead.status] ?? { label: lead.status, tone: 'neutral' as Tone };
    const w = waits(lead);
    const hint = w
      ? `${lead.trial!.group}, ${relDay(lead.trial!.date).toLowerCase()}`
      : lead.status === 'trial_registered'
        ? 'Guruh tanlanmagan'
        : studies(lead)
          ? lead.group!.name
          : lead.trial?.status === 'rejected' && lead.status === 'interested'
            ? `Sinov: ${lead.trial.note || 'rad etilgan'}`
            : '';
    const hand = BY_HAND.filter((k) => k !== lead.status && (studies(lead) ? k === 'archived' : w ? k === 'not_interested' || k === 'archived' : true));
    return (
      <div className="min-w-0">
        <DropdownMenu>
          <DropdownMenuTrigger asChild disabled={busy === lead.id}>
            <button type="button" aria-label={`${nameOf(lead)} holati: ${s.label}. O‘zgartirish`} className="inline-flex min-h-7 items-center gap-1 rounded-full outline-none focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
              <Chip tone={s.tone} dot>{s.label}</Chip>
              {busy === lead.id ? <Loader2 className="size-3.5 animate-spin text-[var(--faint)]" /> : <ChevronDown className="size-3.5 text-[var(--faint)]" />}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-[210px]">
            {w ? (
              <>
                <DropdownMenuItem onSelect={() => setStep({ kind: 'enroll', lead })}><GraduationCap className="size-4" /> Guruhga qo‘shish</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setStep({ kind: 'reject', lead })}><X className="size-4" /> Sinovdan o‘tmadi</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => cancelTrial(lead)}>Sinovni bekor qilish</DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            ) : !studies(lead) && lead.status !== 'archived' ? (
              <>
                <DropdownMenuItem onSelect={() => setStep({ kind: 'trial', lead })}><FlaskConical className="size-4" /> Sinov darsiga yozish</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setStep({ kind: 'enroll', lead })}><GraduationCap className="size-4" /> Guruhga qo‘shish</DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            ) : null}
            {hand.map((k) => (
              <DropdownMenuItem key={k} onSelect={() => setStatus(lead, k)}>{LEAD_STATUS[k].label}</DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {hint && <p className="mt-0.5 max-w-[190px] truncate text-[12px] text-[var(--faint)]" title={hint}>{hint}</p>}
      </div>
    );
  };

  const canTrial = (l: Lead) => !waits(l) && !studies(l) && l.status !== 'archived';
  const dialogs = (
    <>
      {step?.kind === 'trial' && <PlaceDialog kind="trial" lead={step.lead} onClose={close} onDone={done} />}
      {step?.kind === 'enroll' && <LeadEnroll lead={step.lead} onClose={close} onDone={done} />}
      {step?.kind === 'reject' && <RejectDialog id={step.lead.trial!.id} name={nameOf(step.lead)} group={step.lead.trial!.group} onClose={close} onDone={() => done()} />}
      {step?.kind === 'account' && <AccountDialog t={step.t} onClose={close} />}
    </>
  );
  return { status, setStatus, canTrial, waits, studies, trial: (lead: Lead) => setStep({ kind: 'trial', lead }), enroll: (lead: Lead) => setStep({ kind: 'enroll', lead }), dialogs };
}

/** A lead whose trial waits is accepted from that trial, so its group and day are already filled in. */
function LeadEnroll({ lead, onClose, onDone }: { lead: Lead; onClose: () => void; onDone: (t: Trial) => void }) {
  const w = lead.trial?.status === 'pending' ? lead.trial : null;
  const trial = w
    ? ({ id: w.id, status: 'pending', date: w.date, student: { id: lead.student_id, first_name: lead.first_name, last_name: lead.last_name, phone_number: lead.phone_number, photo: null }, group: { id: w.group_id, name: w.group } } as unknown as Trial)
    : undefined;
  return <PlaceDialog kind="enroll" lead={trial ? undefined : lead} trial={trial} onClose={onClose} onDone={onDone} />;
}
