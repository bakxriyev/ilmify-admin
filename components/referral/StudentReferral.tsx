'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Copy, Loader2, UserRoundPlus } from 'lucide-react';
import { EmptyState, formatPhoneUz } from '@/components/kit';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { referralsApi, type StudentReferral as Data } from '@/services/referralsApi';
import { AttachDialog, MONTHS, StageCell, dayOf, rewardName, rewardState } from './shared';

/** A student's page: who brought them, and whom they brought, those who did not come included. */
export function StudentReferral({ studentId, name }: { studentId: number; name: string }) {
  const [d, setD] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [edit, setEdit] = useState(false);
  const load = useCallback(() => referralsApi.student(studentId).then((r) => (setD(r), setFailed(false))).catch(() => setFailed(true)), [studentId]);
  useEffect(() => {
    load();
  }, [load]);

  if (!d) return failed ? <EmptyState icon={UserRoundPlus} title="Referal ma’lumoti yuklanmadi" text="Sahifani yangilab, qayta urinib ko‘ring." /> : <div className="grid place-items-center py-14"><Loader2 className="size-6 animate-spin text-[var(--accent)]" aria-label="Yuklanmoqda" /></div>;
  const by = d.invited_by;
  const copy = () => navigator.clipboard?.writeText(d.link!).then(() => toast.success('Havola nusxalandi'), () => toast.error('Nusxa olib bo‘lmadi'));
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
      <div className="grid gap-4">
        <section className="rounded-[18px] border border-[var(--border)] p-4">
          <h3 className="text-[14.5px] font-semibold">Kim taklif qilgan</h3>
          {by ? (
            <>
              <Link href={`/students/${by.referrer.id}`} className="mt-2 block truncate text-[16px] font-semibold text-[var(--accent-ink)] hover:underline">{by.referrer.name}</Link>
              <p className="mt-0.5 text-[12.5px] text-[var(--muted-foreground)]">
                {dayOf(by.created_at)}, {by.via === 'link' ? 'havolasi orqali' : 'admin yozgan'}
                {by.reward && by.reward.state !== 'cancelled' && `. Mukofoti: ${rewardName(by.reward)}`}
              </p>
            </>
          ) : (
            <p className="mt-1.5 text-[13px] text-[var(--muted-foreground)]">Yozilmagan, o‘zi kelgan bo‘lishi mumkin.</p>
          )}
          {d.enabled && <Button size="sm" variant="outline" className="mt-3" onClick={() => setEdit(true)}>{by ? 'O‘zgartirish' : 'Taklif qilganini belgilash'}</Button>}
        </section>
        {d.enabled ? (
          <section className="rounded-[18px] border border-[var(--border)] p-4">
            <h3 className="text-[14.5px] font-semibold">O‘z havolasi</h3>
            <p className="mt-2 font-mono text-[20px] font-semibold tracking-[0.06em]">{d.code}</p>
            {d.link && (
              <>
                <p className="mt-1 break-all text-[12.5px] text-[var(--muted-foreground)]">{d.link}</p>
                <Button size="sm" variant="outline" className="mt-3" onClick={copy}><Copy /> Nusxalash</Button>
              </>
            )}
            {d.discounts.length > 0 && (
              <div className="mt-4 border-t border-[var(--border)] pt-3">
                <p className="text-[13px] font-medium">Referal skidkasi</p>
                <ul className="tabular mt-1.5 grid gap-1 text-[13px] text-[var(--muted-foreground)]">
                  {d.discounts.map((x) => <li key={`${x.year}-${x.month}`} className="flex justify-between gap-3"><span>{MONTHS[x.month - 1]} {x.year}</span><b className="font-semibold text-[var(--ok)]">−{x.percent}%</b></li>)}
                </ul>
              </div>
            )}
          </section>
        ) : (
          <p className="px-1 text-[13px] text-[var(--muted-foreground)]">Referal tizimi o‘chirilgan. <Link href="/referrals" className="font-medium text-[var(--accent-ink)] hover:underline">Referal bo‘limida yoqish</Link></p>
        )}
      </div>
      {d.enabled && (
        <section className="min-w-0 rounded-[18px] border border-[var(--border)]">
          <h3 className="flex items-baseline gap-2 px-4 pb-2 pt-4 text-[14.5px] font-semibold">Olib kelgan do‘stlari <span className="tabular text-[13px] font-medium text-[var(--faint)]">{d.items.length || ''}</span></h3>
          {!d.items.length ? (
            <p className="px-4 pb-5 text-[13px] text-[var(--muted-foreground)]">Hali hech kimni taklif qilmagan.</p>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {d.items.map((x) => (
                <li key={x.id} className="grid grid-cols-2 items-start gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)] sm:items-center">
                  <div className="min-w-0 max-sm:col-span-2">
                    {x.student_id ? <Link href={`/students/${x.student_id}`} className="block truncate text-[14px] font-medium hover:text-[var(--accent-ink)] hover:underline">{x.name}</Link> : <p className="truncate text-[14px] font-medium">{x.name}</p>}
                    <p className="tabular truncate text-[12px] text-[var(--faint)]">{formatPhoneUz(x.phone)}</p>
                  </div>
                  <StageCell x={x} />
                  {x.reward ? (
                    <div className="min-w-0">
                      <p className={cn('truncate text-[13px] font-medium', x.reward.state === 'cancelled' && 'text-[var(--faint)] line-through')}>{rewardName(x.reward)}</p>
                      <p className="mt-0.5 truncate text-[12px] text-[var(--faint)]">{rewardState(x.reward)}</p>
                    </div>
                  ) : <span className="max-sm:hidden" />}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {edit && <AttachDialog of={{ student_id: studentId, name }} current={by ? { id: by.id, referrer: by.referrer.name } : null} onClose={() => setEdit(false)} onDone={() => (setEdit(false), load())} />}
    </div>
  );
}
