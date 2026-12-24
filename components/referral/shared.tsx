'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Gift, Loader2, UserRoundPlus, X } from 'lucide-react';
import { Avatar, Chip, SearchField, formatPhoneUz, type Tone } from '@/components/kit';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { studentPhoto } from '@/lib/photos';
import { cn } from '@/lib/utils';
import { studentsApi } from '@/services/studentApi';
import { referralsApi, type ReferralItem, type ReferralReward, type ReferralSettings, type ReferralStage, type RewardForm, type RewardType } from '@/services/referralsApi';

export const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
export const fail = (e: unknown, text: string) => {
  const m = (e as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  toast.error(typeof m === 'string' ? m : text);
};
/** "24-dekabr" in Tashkent time, with the year when it is not this one. */
export const dayOf = (iso: string) => {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(new Date(iso)).split('-').map(Number);
  return `${d}-${MONTHS[m - 1]}${y === new Date().getFullYear() ? '' : ` ${y}`}`;
};
const sum = (n: number) => new Intl.NumberFormat('ru-RU').format(n);

export const STAGE: Record<ReferralStage, { label: string; tone: Tone }> = {
  new: { label: 'Yangi lid', tone: 'accent' },
  contacted: { label: 'Bog‘lanildi', tone: 'accent' },
  trial: { label: 'Sinov darsida', tone: 'warn' },
  studying: { label: 'O‘qiyapti', tone: 'ok' },
  left: { label: 'O‘qishdan ketgan', tone: 'neutral' },
  declined: { label: 'Kelmadi', tone: 'bad' },
};

/** The reward itself in a few words: "20% skidka, 2 oy". */
export const rewardName = (r: { type: RewardType; percent?: number | null; months?: number | null; coins?: number | null; gift?: string | null }) =>
  r.type === 'discount' ? `${r.percent}% skidka${(r.months ?? 1) > 1 ? `, ${r.months} oy` : ''}` : r.type === 'coins' ? `${sum(r.coins ?? 0)} coin` : r.gift || 'Sovg‘a';

/** What has become of it: "yanvar, fevral to‘lovidan", "topshirilmagan". */
export const rewardState = (r: ReferralReward) =>
  r.state === 'cancelled'
    ? 'Bekor qilingan'
    : r.type === 'discount'
      ? r.when.length
        ? `${r.when.map((w) => MONTHS[w.month - 1]).join(', ')} to‘lovidan`
        : 'Berildi'
      : r.state === 'pending'
        ? 'Hali topshirilmagan'
        : r.at
          ? `${dayOf(r.at)} berildi`
          : 'Berildi';

export function StageCell({ x }: { x: ReferralItem }) {
  const s = STAGE[x.stage];
  return (
    <div className="min-w-0">
      <Chip tone={s.tone} dot>{s.label}</Chip>
      <p className="tabular mt-1 truncate text-[12px] text-[var(--faint)]" title={x.reason || undefined}>
        {x.stage === 'declined' && x.reason ? x.reason : [dayOf(x.stage === 'new' ? x.created_at : x.stage_at), x.stage === 'trial' || x.stage === 'studying' ? x.group : null].filter(Boolean).join(', ')}
      </p>
    </div>
  );
}

/** Who brought this person: a small link to that student, the same on every list. */
export function ReferrerTag({ by, className }: { by?: { id: number; name: string } | null; className?: string }) {
  if (!by) return null;
  return (
    <Link
      href={`/students/${by.id}`}
      title={`${by.name} taklif qilgan`}
      className={cn('inline-flex max-w-full items-center gap-1 rounded-[6px] text-[12px] font-medium text-[color-mix(in_oklab,var(--violet)_82%,var(--foreground))] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--accent)]', className)}
    >
      <UserRoundPlus className="size-3.5 shrink-0" strokeWidth={2.2} aria-hidden />
      <span className="truncate">Taklif: {by.name}</span>
    </Link>
  );
}

type Pick = { id: number; name: string; phone: string | null; photo: string | null };

/** Search a student by name or phone and choose one. */
export function StudentPicker({ value, onChange, exclude, id }: { value: Pick | null; onChange: (v: Pick | null) => void; exclude?: number; id?: string }) {
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Pick[] | null>(null);
  const turn = useRef(0);
  useEffect(() => {
    const word = q.trim();
    const my = ++turn.current;
    if (word.length < 2) return setFound(null);
    const t = setTimeout(() => {
      studentsApi
        .getAll({ search: word, limit: 8, page: 1 })
        .then((r) => {
          if (my !== turn.current) return;
          setFound(r.data.filter((s) => Number(s.id) !== exclude).map((s) => ({ id: Number(s.id), name: [s.first_name, s.last_name].filter(Boolean).join(' '), phone: s.phone_number || null, photo: s.photo || null })));
        })
        .catch(() => my === turn.current && setFound([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q, exclude]);

  if (value)
    return (
      <div className="kit-field flex h-12 items-center gap-3 rounded-[12px] pl-2 pr-1.5">
        <Avatar src={studentPhoto(value.photo)} first={value.name} seed={value.id} size={32} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-semibold">{value.name}</span>
          <span className="tabular block truncate text-[12px] text-[var(--faint)]">{formatPhoneUz(value.phone)}</span>
        </span>
        <button type="button" onClick={() => onChange(null)} aria-label="Tanlovni olib tashlash" className="grid size-9 shrink-0 place-items-center rounded-[9px] text-[var(--muted-foreground)] hover:bg-[color-mix(in_oklab,var(--foreground)_7%,transparent)]">
          <X className="size-4" />
        </button>
      </div>
    );
  return (
    <div id={id}>
      <SearchField value={q} onChange={setQ} placeholder="Ism yoki telefon" className="h-11 rounded-[12px]" />
      {q.trim().length >= 2 && (
        <ul className="mt-1.5 max-h-[224px] overflow-y-auto rounded-[12px] border border-[var(--border)] p-1" aria-label="Topilgan o‘quvchilar">
          {!found ? (
            <li className="px-2.5 py-3 text-[13px] text-[var(--muted-foreground)]">Qidirilmoqda…</li>
          ) : !found.length ? (
            <li className="px-2.5 py-3 text-[13px] text-[var(--muted-foreground)]">Bunday o‘quvchi topilmadi</li>
          ) : (
            found.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => (onChange(s), setQ(''))}
                  className="flex w-full items-center gap-3 rounded-[9px] px-2 py-1.5 text-left hover:bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  <Avatar src={studentPhoto(s.photo)} first={s.name} seed={s.id} size={30} />
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">{s.name}</span>
                  <span className="tabular shrink-0 text-[12px] text-[var(--faint)]">{formatPhoneUz(s.phone)}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
export type PickedStudent = Pick;

/** Writes down (or corrects) who brought a lead or a student. */
export function AttachDialog({ of, current, onClose, onDone }: { of: { lead_id?: number; student_id?: number; name: string }; current?: { id: number; referrer: string } | null; onClose: () => void; onDone: () => void }) {
  const [who, setWho] = useState<Pick | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!who || busy) return;
    setBusy(true);
    try {
      await referralsApi.attach({ ...(of.lead_id ? { lead_id: of.lead_id } : { student_id: of.student_id }), referrer_id: who.id, instead_of: current?.id });
      toast.success(`${who.name} taklif qilgan deb yozildi`);
      onDone();
    } catch (e) {
      fail(e, 'Saqlab bo‘lmadi');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{current ? 'Kim taklif qilganini o‘zgartirish' : 'Kim taklif qilgan?'}</DialogTitle>
          <DialogDescription>
            {current ? `${of.name}: hozir ${current.referrer} yozilgan. O‘zgarsa, ishlatilmagan mukofoti ham bekor bo‘ladi.` : `${of.name}: markazga olib kelgan o‘quvchini tanlang.`}
          </DialogDescription>
        </DialogHeader>
        <StudentPicker value={who} onChange={setWho} exclude={of.student_id} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>Bekor qilish</Button>
          <Button onClick={save} disabled={!who || busy}>{busy && <Loader2 className="animate-spin" />} Saqlash</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export const inputCls =
  'kit-field tabular h-11 w-full min-w-0 rounded-[12px] px-3 text-[14px] text-[var(--foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-55';
export const onlyDigits = (v: string) => v.replace(/\D/g, '').replace(/^0+(?=\d)/, '');

export type RewardDraft = { type: RewardType; percent: string; months: string; coins: string; gift: string };
export const draftOf = (r: { type: RewardType; percent?: number | null; months?: number | null; coins?: number | null; gift?: string | null }): RewardDraft => ({
  type: r.type, percent: String(r.percent ?? 10), months: String(r.months ?? 1), coins: String(r.coins ?? 100), gift: r.gift ?? '',
});
export const formOf = (v: RewardDraft): RewardForm =>
  v.type === 'discount' ? { type: v.type, percent: Number(v.percent), months: Number(v.months) } : v.type === 'coins' ? { type: v.type, coins: Number(v.coins) } : { type: v.type, gift: v.gift.trim() };
/** What is wrong with it, in words; empty when it can be saved. */
export const draftError = (v: RewardDraft) => {
  if (v.type === 'discount') return !(+v.percent >= 1 && +v.percent <= 100) ? 'Foiz 1 dan 100 gacha bo‘ladi' : !(+v.months >= 1 && +v.months <= 12) ? 'Necha oy: 1 dan 12 gacha' : '';
  if (v.type === 'coins') return +v.coins >= 1 ? '' : 'Coin sonini yozing';
  return v.gift.trim() ? '' : 'Sovg‘a nomini yozing';
};

const TYPES: { v: RewardType; label: string; text: string }[] = [
  { v: 'discount', label: 'Skidka', text: 'Oylik to‘lovi kamayadi' },
  { v: 'coins', label: 'Coin', text: 'Coin hisobiga tushadi' },
  { v: 'gift', label: 'Sovg‘a', text: 'Qo‘lga topshiriladi' },
];

/** Discount, coins or a gift, with the fields of the chosen one. */
export function RewardFields({ v, set, coinsOn, disabled }: { v: RewardDraft; set: (v: RewardDraft) => void; coinsOn: boolean; disabled?: boolean }) {
  return (
    <div className="grid gap-4">
      <div role="radiogroup" aria-label="Mukofot turi" className="grid grid-cols-3 gap-2">
        {TYPES.map((t) => {
          const on = v.type === t.v;
          const off = disabled || (t.v === 'coins' && !coinsOn);
          return (
            <button
              key={t.v}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={off}
              title={t.v === 'coins' && !coinsOn ? 'Markazingizda coin bo‘limi yopiq' : undefined}
              onClick={() => set({ ...v, type: t.v })}
              className={cn(
                'min-w-0 rounded-[13px] border px-3 py-2.5 text-left transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                on ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)] enabled:hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)]',
              )}
            >
              <span className="block text-[14px] font-semibold">{t.label}</span>
              <span className="mt-0.5 block text-[12px] leading-snug text-[var(--muted-foreground)] max-sm:hidden">{t.text}</span>
            </button>
          );
        })}
      </div>
      {v.type === 'discount' ? (
        <div className="grid grid-cols-2 gap-4">
          <label className="min-w-0 text-[13px] font-medium">
            Skidka, foiz
            <input inputMode="numeric" maxLength={3} value={v.percent} disabled={disabled} onChange={(e) => set({ ...v, percent: onlyDigits(e.target.value) })} className={cn(inputCls, 'mt-1.5')} />
          </label>
          <label className="min-w-0 text-[13px] font-medium">
            Necha oyga
            <input inputMode="numeric" maxLength={2} value={v.months} disabled={disabled} onChange={(e) => set({ ...v, months: onlyDigits(e.target.value) })} className={cn(inputCls, 'mt-1.5')} />
          </label>
        </div>
      ) : v.type === 'coins' ? (
        <label className="min-w-0 text-[13px] font-medium">
          Nechta coin
          <input inputMode="numeric" maxLength={6} value={v.coins} disabled={disabled} onChange={(e) => set({ ...v, coins: onlyDigits(e.target.value) })} className={cn(inputCls, 'mt-1.5')} />
        </label>
      ) : (
        <label className="min-w-0 text-[13px] font-medium">
          Sovg‘a nomi
          <input maxLength={120} value={v.gift} disabled={disabled} placeholder="Masalan: Ilmify futbolkasi" onChange={(e) => set({ ...v, gift: e.target.value })} className={cn(inputCls, 'mt-1.5')} />
        </label>
      )}
    </div>
  );
}

/** Another reward for one friend than the center's usual one. */
export function RewardDialog({ x, settings, coinsOn, onClose, onDone }: { x: ReferralItem; settings: ReferralSettings; coinsOn: boolean; onClose: () => void; onDone: () => void }) {
  const [v, setV] = useState(() => draftOf(x.reward && x.reward.state !== 'cancelled' ? { ...settings, ...Object.fromEntries(Object.entries(x.reward).filter(([, w]) => w != null)) } as ReferralSettings : settings));
  const [busy, setBusy] = useState(false);
  const bad = draftError(v);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bad || busy) return;
    setBusy(true);
    try {
      await referralsApi.setReward(x.id, formOf(v));
      toast.success('Mukofot saqlandi');
      onDone();
    } catch (err) {
      fail(err, 'Saqlab bo‘lmadi');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={save} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>{x.name} uchun mukofot</DialogTitle>
            <DialogDescription>Faqat shu taklif uchun. Eski mukofotning ishlatilmagan qismi yangisiga almashadi.</DialogDescription>
          </DialogHeader>
          <RewardFields v={v} set={setV} coinsOn={coinsOn} disabled={busy} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Bekor qilish</Button>
            <Button type="submit" disabled={!!bad || busy} title={bad || undefined}>{busy ? <Loader2 className="animate-spin" /> : <Gift />} Saqlash</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
