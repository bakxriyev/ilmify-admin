'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Check, ChevronLeft, ChevronRight, Minus, X } from 'lucide-react';
import Layout from '@/components/Layout';
import { Skeleton } from '@/components/ui/skeleton';
import { lmsApi, type MarksGrid } from '@/services/lmsApi';
import { apiError, fileUrl } from '@/services/superApi';
import { PageHead } from '@/components/super/kit';
import { GroupPicker, lastGroup, useGroups } from '@/components/lms/GroupPicker';
import { cn } from '@/lib/utils';

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const pad = (n: number) => String(n).padStart(2, '0');
const thisMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
const shift = (m: string, by: number) => {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(y, mo - 1 + by, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};

type View = 'pct' | 'mark';

export default function MarksPage() {
  return (
    <Layout>
      <Suspense fallback={<div className="p-6"><Skeleton className="h-96 rounded-[22px]" /></div>}>
        <Marks />
      </Suspense>
    </Layout>
  );
}

function Marks() {
  const router = useRouter();
  const sp = useSearchParams();
  const groups = useGroups();
  const group = Number(sp.get('group')) || lastGroup() || groups?.[0]?.id || 0;
  const month = /^\d{4}-\d{2}$/.test(sp.get('month') || '') ? sp.get('month')! : thisMonth();
  const go = (g: number, m: string) => router.replace(`/lms/marks?group=${g}&month=${m}`, { scroll: false });
  const [data, setData] = useState<MarksGrid | null>(null);
  const [view, setView] = useState<View>('pct');

  useEffect(() => {
    if (!group) return;
    let live = true;
    lmsApi
      .marks(group, month)
      .then((d) => live && setData(d))
      .catch((e) => {
        if (!live) return;
        toast.error(apiError(e, 'Baholarni yuklab bo‘lmadi'));
        setData(null);
      });
    return () => {
      live = false;
    };
  }, [group, month]);

  const shown = data && data.group.id === group && data.month === month ? data : null;
  const lessons = shown?.lessons.filter((l) => l.day_type !== 'holiday') || [];
  const [y, mo] = month.split('-').map(Number);
  const pass = shown?.unlock_percent ?? 80;

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-4 p-4 md:p-6">
      <PageHead
        title="Baholar"
        sub={shown?.mode === 'units' ? `Har bir dars kunida o‘sha kungi unit vazifasining natijasi. ${pass}% dan pasti — keyingi unit qulflangan.` : 'Har bir dars kunida uy vazifasining bahosi va davomat.'}
      />

      <div className="flex flex-wrap items-center gap-2">
        <GroupPicker groups={groups} value={group} onChange={(g) => go(g, month)} />
        <div className="lg-chrome flex h-10 items-center rounded-[12px] p-0.5">
          <button type="button" aria-label="Oldingi oy" onClick={() => go(group, shift(month, -1))} className="grid size-9 place-items-center rounded-[10px] hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]"><ChevronLeft className="size-4" /></button>
          <span className="w-[132px] text-center text-[14px] font-semibold">{MONTHS[mo - 1]} {y}</span>
          <button type="button" aria-label="Keyingi oy" onClick={() => go(group, shift(month, 1))} className="grid size-9 place-items-center rounded-[10px] hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]"><ChevronRight className="size-4" /></button>
        </div>
        <div role="radiogroup" aria-label="Ko‘rinish" className="lg-chrome ml-auto flex h-10 items-center rounded-[12px] p-0.5">
          {([['pct', 'Foiz'], ['mark', 'Belgi']] as [View, string][]).map(([v, l]) => (
            <button key={v} type="button" role="radio" aria-checked={view === v} onClick={() => setView(v)} className={cn('h-9 rounded-[10px] px-3.5 text-[13px] font-medium', view === v ? 'lg-lens' : 'text-[var(--muted-foreground)]')}>{l}</button>
          ))}
        </div>
      </div>

      <Legend view={view} pass={pass} />

      {!group ? (
        <p className="lg-surface rounded-[22px] px-6 py-12 text-center text-sm text-[var(--muted-foreground)]">Guruhni tanlang</p>
      ) : !shown ? (
        <Skeleton className="h-[420px] rounded-[22px]" />
      ) : shown.mode === 'off' ? (
        <p className="lg-surface rounded-[22px] px-6 py-12 text-center text-sm text-[var(--muted-foreground)]">Uy vazifasi tizimi o‘chirilgan. Uni platforma administratori yoqadi.</p>
      ) : !shown.rows.length || !lessons.length ? (
        <p className="lg-surface rounded-[22px] px-6 py-12 text-center text-sm text-[var(--muted-foreground)]">{!shown.rows.length ? 'Guruhda o‘quvchi yo‘q' : 'Bu oyda dars kuni yo‘q'}</p>
      ) : (
        <div className="lg-surface overflow-hidden rounded-[22px]">
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-max min-w-full border-separate border-spacing-0 text-[13px]">
              <thead>
                <tr>
                  <th scope="col" className="sticky left-0 z-20 min-w-[168px] border-b border-r border-[var(--border)] bg-[var(--card)] px-3 py-2 text-left text-[12px] font-semibold text-[var(--faint)] sm:min-w-[220px]">O‘quvchi</th>
                  {lessons.map((l) => (
                    <th key={l.id} scope="col" className={cn('min-w-[58px] border-b border-[var(--border)] px-1 py-1.5 text-center align-bottom font-normal', l.future && 'opacity-45')}>
                      {l.unit && <span className="mb-0.5 block truncate text-[11px] font-semibold text-[var(--accent-ink)]" title={l.unit.title}>{l.unit.code || l.unit.title.slice(0, 6)}</span>}
                      {l.day_type === 'exam' && <span className="mb-0.5 block text-[10.5px] font-semibold text-[var(--bad)]">Imtihon</span>}
                      <span className="block text-[12.5px] font-semibold tabular-nums">{Number(l.date.slice(8))}</span>
                      <span className="block text-[10.5px] text-[var(--faint)]">{['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'][new Date(`${l.date}T00:00:00`).getDay()]}</span>
                    </th>
                  ))}
                  <th scope="col" className="sticky right-0 z-20 min-w-[64px] border-b border-l border-[var(--border)] bg-[var(--card)] px-2 py-2 text-center text-[12px] font-semibold text-[var(--faint)]">O‘rtacha</th>
                </tr>
              </thead>
              <tbody>
                {shown.rows.map((r) => (
                  <tr key={r.student.id} className="group/row">
                    <th scope="row" className="sticky left-0 z-10 border-b border-r border-[var(--border)] bg-[var(--card)] px-3 py-1.5 text-left font-medium group-hover/row:bg-[color-mix(in_oklab,var(--foreground)_3%,var(--card))]">
                      <span className="flex items-center gap-2">
                        <Avatar s={r.student} />
                        <span className="max-w-[140px] truncate sm:max-w-[180px]">{r.student.first_name} {r.student.last_name}</span>
                      </span>
                    </th>
                    {lessons.map((l) => {
                      const c = r.cells.find((x) => x.lesson_id === l.id);
                      return (
                        <td key={l.id} className={cn('border-b border-[var(--border)] px-1 py-1.5 text-center group-hover/row:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)]', l.future && 'opacity-45')}>
                          <Cell present={c?.present ?? null} hw={c?.hw} view={view} pass={pass} />
                        </td>
                      );
                    })}
                    <td className="sticky right-0 z-10 border-b border-l border-[var(--border)] bg-[var(--card)] px-2 text-center font-semibold tabular-nums">
                      {r.avg === null ? <span className="text-[var(--faint)]">—</span> : <span style={{ color: tone(r.avg, pass) }}>{r.avg}%</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

const tone = (v: number, pass: number) => (v >= 85 ? 'var(--ok)' : v >= pass ? 'color-mix(in oklab, var(--warn) 85%, var(--foreground))' : 'var(--bad)');

function Avatar({ s }: { s: { first_name: string; last_name: string; photo: string | null } }) {
  const url = s.photo ? fileUrl(s.photo.includes('/') ? s.photo : `uploads/students/${s.photo}`) : null;
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" className="size-7 shrink-0 rounded-full object-cover" />
  ) : (
    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[11px] font-semibold text-[var(--accent-ink)]">{(s.first_name[0] || '') + (s.last_name[0] || '')}</span>
  );
}

function Cell({ present, hw, view, pass }: { present: boolean | null; hw?: number | null; view: View; pass: number }) {
  const absent = present === false;
  const hwNode =
    hw === undefined ? null : hw === null ? (
      <span className="text-[11.5px] font-semibold text-[var(--bad)]">{view === 'pct' ? '0%' : <X className="mx-auto size-4" strokeWidth={2.5} />}</span>
    ) : hw === -1 ? (
      <span className="text-[11px] font-medium text-[var(--accent-ink)]">{view === 'pct' ? 'tekshir' : <Minus className="mx-auto size-4" />}</span>
    ) : view === 'pct' ? (
      <span className="text-[12.5px] font-semibold tabular-nums" style={{ color: tone(hw, pass) }}>{hw}%</span>
    ) : hw >= pass ? (
      <Check className="mx-auto size-4 text-[var(--ok)]" strokeWidth={2.5} />
    ) : (
      <X className="mx-auto size-4 text-[var(--bad)]" strokeWidth={2.5} />
    );
  return (
    <span className={cn('relative mx-auto grid h-9 w-12 place-items-center rounded-[9px]', absent && 'bg-[color-mix(in_oklab,var(--bad)_9%,transparent)]')} title={absent ? 'Darsda yo‘q edi' : present ? 'Darsda bor edi' : undefined}>
      {hwNode ?? (present === null ? <span className="text-[var(--faint)]">·</span> : absent ? <span className="text-[11px] font-semibold text-[var(--bad)]">yo‘q</span> : <span className="size-1.5 rounded-full bg-[var(--ok)]" />)}
      {absent && hwNode && <span className="absolute right-0.5 top-0.5 size-1.5 rounded-full bg-[var(--bad)]" />}
    </span>
  );
}

function Legend({ view, pass }: { view: View; pass: number }) {
  const item = (node: React.ReactNode, label: string) => (
    <span className="inline-flex items-center gap-1.5">{node}{label}</span>
  );
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-[var(--muted-foreground)]">
      {view === 'pct' ? (
        <>
          {item(<b className="text-[var(--ok)]">85%</b>, 'a’lo')}
          {item(<b style={{ color: tone(pass, pass) }}>{pass}%</b>, 'o‘tdi')}
          {item(<b className="text-[var(--bad)]">40%</b>, 'qulf')}
        </>
      ) : (
        <>
          {item(<Check className="size-4 text-[var(--ok)]" />, `${pass}% va yuqori`)}
          {item(<X className="size-4 text-[var(--bad)]" />, 'bajarilmagan yoki past')}
        </>
      )}
      {item(<span className="text-[11px] font-medium text-[var(--accent-ink)]">tekshir</span>, 'topshirgan, baholanmagan')}
      {item(<span className="h-3.5 w-5 rounded-[4px] bg-[color-mix(in_oklab,var(--bad)_12%,transparent)]" />, 'darsda yo‘q')}
      {item(<span className="size-1.5 rounded-full bg-[var(--ok)]" />, 'bor, vazifa yo‘q')}
    </div>
  );
}
