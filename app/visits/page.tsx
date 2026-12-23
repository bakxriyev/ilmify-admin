'use client';

import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  CalendarDays, ChevronLeft, ChevronRight, Globe, LogIn, Radio, Smartphone, UserCheck, UsersRound, X,
} from 'lucide-react';
import Layout from '@/components/Layout';
import {
  Chip, EmptyState, IconButton, PageHeader, PageShell, Pager, Panel, PanelBar, Person, SearchField, Segmented, Stats,
  TableSkeleton, formatPhoneUz,
} from '@/components/kit';
import { studentPhoto, teacherPhoto } from '@/lib/photos';
import { cn } from '@/lib/utils';
import {
  visitsApi, type VisitGroup, type VisitPeople, type VisitPerson, type VisitPlatform, type VisitPoint, type VisitRole, type VisitSummary,
} from '@/services/visitsApi';

/* ------------------------------------------------------------------ dates */

type Span = 'day' | 'month' | 'year';

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const MONTHS_SHORT = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
const WEEK = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];
const pad = (n: number) => String(n).padStart(2, '0');
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const at = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** The chosen period, and the wider one its chart shows. */
function periodOf(span: Span, anchor: string) {
  const d = at(anchor);
  const today = key(new Date());
  if (span === 'day') {
    const start = new Date(d);
    start.setDate(start.getDate() - 13);
    return { from: anchor, to: anchor, chartFrom: key(start), chartTo: anchor };
  }
  if (span === 'month') {
    const from = key(new Date(d.getFullYear(), d.getMonth(), 1));
    const end = key(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    const to = end > today && from <= today ? today : end;
    return { from, to, chartFrom: from, chartTo: end };
  }
  const from = `${d.getFullYear()}-01-01`;
  const end = `${d.getFullYear()}-12-31`;
  return { from, to: end > today && from <= today ? today : end, chartFrom: from, chartTo: end };
}

const title = (span: Span, anchor: string) => {
  const d = at(anchor);
  if (span === 'year') return `${d.getFullYear()}-yil`;
  if (span === 'month') return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  const today = key(new Date());
  return anchor === today ? 'Bugun' : `${d.getDate()} ${MONTHS[d.getMonth()].toLowerCase()}, ${WEEK[d.getDay()]}`;
};

function when(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const today = key(new Date());
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (key(d) === today) return `Bugun, ${time}`;
  if (key(d) === key(y)) return `Kecha, ${time}`;
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}, ${time}`;
}

const ROLE_WORD: Record<VisitRole, { one: string; many: string }> = {
  student: { one: 'O‘quvchi', many: 'O‘quvchilar' },
  parent: { one: 'Ota-ona', many: 'Ota-onalar' },
  teacher: { one: 'Ustoz', many: 'Ustozlar' },
};

const pct = (n: number, of: number) => (of ? Math.round((Math.min(n, of) / of) * 100) : 0);

/* ------------------------------------------------------------------- page */

export default function VisitsPage() {
  return (
    <Layout>
      <Visits />
    </Layout>
  );
}

function Visits() {
  const today = key(new Date());
  const [span, setSpan] = useState<Span>('day');
  const [anchor, setAnchor] = useState(today);
  const [role, setRole] = useState<VisitRole>('student');
  const [platform, setPlatform] = useState<VisitPlatform>('all');
  const [tab, setTab] = useState<'groups' | 'people'>('groups');
  const [group, setGroup] = useState<{ id: number; name: string } | null>(null);

  const p = useMemo(() => periodOf(span, anchor), [span, anchor]);
  const view = role === 'student' ? tab : 'people';

  const [sum, setSum] = useState<{ k: string; now: VisitSummary; chart: VisitSummary } | null>(null);
  const sumKey = `${p.from}|${p.to}|${role}|${platform}|${span}`;
  useEffect(() => {
    let live = true;
    Promise.all([
      visitsApi.summary({ from: p.from, to: p.to, role, platform }),
      visitsApi.summary({ from: p.chartFrom, to: p.chartTo, role, platform, bucket: span === 'year' ? 'month' : 'day' }),
    ])
      .then(([now, chart]) => live && setSum({ k: sumKey, now, chart }))
      .catch((e) => live && toast.error(e?.message || 'Statistikani yuklab bo‘lmadi'));
    return () => {
      live = false;
    };
    // sumKey names every input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sumKey]);

  const step = (by: number) => {
    const d = at(anchor);
    if (span === 'day') d.setDate(d.getDate() + by);
    else if (span === 'month') d.setMonth(d.getMonth() + by, 1);
    else d.setFullYear(d.getFullYear() + by, 0, 1);
    const k = key(d);
    setAnchor(k > today ? today : k);
  };
  const atEnd = periodOf(span, anchor).to >= today;

  const now = sum?.now;
  const stale = !!sum && sum.k !== sumKey;
  const word = ROLE_WORD[role];

  return (
    <PageShell>
      <PageHeader
        title="Kirishlar"
        subtitle="Akkauntiga kim, qachon va qayerdan kirgani: ilova va sayt birga hisoblanadi."
        actions={
          <Segmented<VisitRole>
            id="visit-role"
            value={role}
            onChange={(v) => {
              setRole(v);
              setGroup(null);
            }}
            options={(['student', 'parent', 'teacher'] as const).map((r) => ({ value: r, label: ROLE_WORD[r].many }))}
          />
        }
      />

      <div className="kit-rise flex flex-wrap items-center gap-2" style={{ ['--i' as string]: 1 }}>
        <Segmented<Span>
          id="visit-span"
          value={span}
          onChange={setSpan}
          options={[
            { value: 'day', label: 'Kunlik' },
            { value: 'month', label: 'Oylik' },
            { value: 'year', label: 'Yillik' },
          ]}
        />
        <div className="lg-chrome flex h-10 min-w-0 items-center rounded-[12px] p-0.5">
          <IconButton label="Oldingi" onClick={() => step(-1)}><ChevronLeft /></IconButton>
          <label className="relative min-w-[132px] px-1 text-center text-[14px] font-semibold">
            <span className="tabular whitespace-nowrap">{title(span, anchor)}</span>
            {span === 'day' && (
              <input
                type="date"
                aria-label="Kunni tanlash"
                value={anchor}
                max={today}
                onChange={(e) => e.target.value && setAnchor(e.target.value > today ? today : e.target.value)}
                onClick={(e) => (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.()}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            )}
          </label>
          <IconButton label="Keyingi" onClick={() => step(1)} disabled={atEnd}><ChevronRight /></IconButton>
        </div>
        <Segmented<VisitPlatform>
          id="visit-platform"
          className="sm:ml-auto"
          value={platform}
          onChange={setPlatform}
          options={[
            { value: 'all', label: 'Hammasi' },
            { value: 'app', label: 'Ilova' },
            { value: 'web', label: 'Sayt' },
          ]}
        />
      </div>

      <div className={cn('transition-opacity duration-150', stale && 'opacity-60')}>
        <Stats
          items={[
            { label: `Kirgan ${word.many.toLowerCase()}`, value: now?.period.people ?? '–', icon: UserCheck, tone: 'accent', hint: now ? `${now.total} tadan, ${pct(now.period.people, now.total)}%` : undefined },
            { label: 'Ilovadan', value: now?.period.app ?? '–', icon: Smartphone, tone: 'violet', hint: 'kishi' },
            { label: 'Saytdan', value: now?.period.web ?? '–', icon: Globe, tone: 'teal', hint: 'kishi' },
            { label: 'Jami kirish', value: now?.period.visits ?? '–', icon: LogIn, tone: 'neutral', hint: now ? `${now.period.logins} marta login` : undefined },
            { label: 'Hozir onlayn', value: now?.online ?? '–', icon: Radio, tone: 'ok', hint: 'so‘nggi 10 daqiqa' },
          ]}
        />
      </div>

      <Panel index={2}>
        <PanelBar>
          <h2 className="pl-1 text-[15px] font-semibold tracking-[-0.01em]">
            {span === 'day' ? 'So‘nggi 14 kun' : span === 'month' ? 'Oy kunlari bo‘yicha' : 'Oylar bo‘yicha'}
          </h2>
          <span className="ml-auto hidden pr-1 text-[12.5px] text-[var(--faint)] sm:block">Ustunni bossangiz, o‘sha {span === 'year' ? 'oy' : 'kun'} ochiladi</span>
        </PanelBar>
        {sum ? (
          <Bars
            points={sum.chart.series}
            months={span === 'year'}
            active={span === 'day' ? anchor : null}
            today={today}
            onPick={(d) => {
              if (d > today) return;
              setAnchor(d);
              setSpan(span === 'year' ? 'month' : 'day');
            }}
          />
        ) : (
          <div className="p-4 md:p-5"><div className="skeleton h-[190px] rounded-[14px]" /></div>
        )}
      </Panel>

      <Panel index={3}>
        {role === 'student' && (
          <PanelBar>
            <Segmented<'groups' | 'people'>
              id="visit-tab"
              value={tab}
              onChange={(v) => {
                setTab(v);
                if (v === 'groups') setGroup(null);
              }}
              options={[
                { value: 'groups', label: 'Guruhlar' },
                { value: 'people', label: 'O‘quvchilar' },
              ]}
            />
            {group && tab === 'people' && (
              <button
                type="button"
                onClick={() => setGroup(null)}
                className="inline-flex h-8 min-w-0 items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 text-[13px] font-medium text-[var(--accent-ink)] transition-transform active:scale-[0.97]"
              >
                <span className="truncate">{group.name}</span>
                <X className="size-3.5 shrink-0" />
              </button>
            )}
          </PanelBar>
        )}
        {view === 'groups' ? (
          <Groups
            from={p.from}
            to={p.to}
            platform={platform}
            onOpen={(g) => {
              setGroup({ id: Number(g.id), name: g.name });
              setTab('people');
            }}
          />
        ) : (
          <People
            key={`${role}|${group?.id ?? 0}|${platform}|${p.from}|${p.to}`}
            from={p.from}
            to={p.to}
            platform={platform}
            role={role}
            groupId={group?.id}
            span={span}
          />
        )}
      </Panel>
    </PageShell>
  );
}

/* ------------------------------------------------------------------ chart */

function Bars({ points, months, active, today, onPick }: {
  points: VisitPoint[]; months: boolean; active: string | null; today: string; onPick: (day: string) => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const top = Math.max(4, ...points.map((x) => x.people));
  const shown = hover ?? (active ? points.findIndex((x) => x.day === active) : null);
  const h = shown != null && shown >= 0 ? points[shown] : null;
  const label = (d: string) => (months ? `${MONTHS[at(d).getMonth()]} ${at(d).getFullYear()}` : `${at(d).getDate()} ${MONTHS[at(d).getMonth()].toLowerCase()}, ${WEEK[at(d).getDay()]}`);

  return (
    <div className="px-3 pb-3 pt-4 md:px-5 md:pb-4">
      <p className="tabular mb-3 flex min-h-5 flex-wrap items-baseline gap-x-3 text-[13px] text-[var(--muted-foreground)]" aria-live="polite">
        {h ? (
          <>
            <b className="font-semibold text-[var(--foreground)]">{label(h.day)}</b>
            <span>{h.people} kishi</span>
            <span>ilova {h.app}</span>
            <span>sayt {h.web}</span>
            <span>{h.visits} kirish</span>
          </>
        ) : (
          <span>Kunni ko‘rish uchun ustunni bosing</span>
        )}
      </p>
      <div className="flex h-[168px] items-stretch gap-[2px] sm:gap-1" onMouseLeave={() => setHover(null)}>
        {points.map((x, i) => {
          const on = active === x.day;
          const future = x.day > today;
          const d = at(x.day);
          return (
            <button
              key={x.day}
              type="button"
              disabled={future}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={() => onPick(x.day)}
              aria-label={`${label(x.day)}: ${x.people} kishi`}
              className="group flex min-w-0 flex-1 flex-col justify-end rounded-[8px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-default"
            >
              <span className={cn('tabular mb-1 text-center text-[11px] font-semibold leading-none', x.people ? 'text-[var(--foreground)]' : 'text-transparent', points.length > 16 && 'max-sm:hidden')}>{x.people || 0}</span>
              <span
                className="mx-auto w-full max-w-[34px] origin-bottom rounded-t-[5px] rounded-b-[2px] transition-[background-color] duration-150"
                style={{
                  height: x.people ? `${Math.max(3, (x.people / top) * 118)}px` : '3px',
                  background: x.people
                    ? `color-mix(in oklab, var(--accent) ${on || hover === i ? 100 : active ? 42 : 72}%, var(--card))`
                    : 'color-mix(in oklab, var(--foreground) 9%, transparent)',
                  opacity: future ? 0.4 : 1,
                }}
              />
              <span className={cn('tabular mt-1.5 flex justify-center whitespace-nowrap text-[11px] leading-none', on ? 'font-semibold text-[var(--accent-ink)]' : 'text-[var(--faint)]', points.length > 16 && i % 5 !== 0 && 'max-sm:invisible')}>
                {months ? MONTHS_SHORT[d.getMonth()] : d.getDate()}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- groups */

function Share({ came, total }: { came: number; total: number }) {
  const v = pct(came, total);
  return (
    <span className="flex items-center gap-2.5">
      <span className="h-1.5 w-full min-w-[64px] max-w-[150px] flex-1 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]">
        <span className="block h-full rounded-full" style={{ width: `${v}%`, background: v >= 70 ? 'var(--ok)' : v >= 35 ? 'var(--accent)' : 'var(--warn)' }} />
      </span>
      <span className="tabular w-9 text-right text-[13px] font-semibold">{v}%</span>
    </span>
  );
}

function Groups({ from, to, platform, onOpen }: { from: string; to: string; platform: VisitPlatform; onOpen: (g: VisitGroup) => void }) {
  const k = `${from}|${to}|${platform}`;
  const [res, setRes] = useState<{ k: string; rows: VisitGroup[] } | null>(null);
  useEffect(() => {
    let live = true;
    visitsApi
      .groups({ from, to, platform })
      .then((rows) => live && setRes({ k: `${from}|${to}|${platform}`, rows }))
      .catch((e) => {
        if (!live) return;
        toast.error(e?.message || 'Guruhlarni yuklab bo‘lmadi');
        setRes({ k: `${from}|${to}|${platform}`, rows: [] });
      });
    return () => {
      live = false;
    };
  }, [from, to, platform]);

  if (!res) return <TableSkeleton rows={5} cols={5} />;
  if (!res.rows.length) return <EmptyState icon={UsersRound} title="Faol guruh yo‘q" text="Guruh ochilib, unga o‘quvchi qo‘shilgach, kirishlari shu yerda ko‘rinadi." />;

  return (
    <div className={cn('transition-opacity duration-150', res.k !== k && 'opacity-60')}>
      <div className="hidden overflow-x-auto md:block">
        <table className="kit-table">
          <thead>
            <tr>
              <th className="text-left">Guruh</th>
              <th className="text-left">Filial</th>
              <th className="text-left">Kirgan o‘quvchilar</th>
              <th className="w-[230px] text-left">Ulushi</th>
              <th className="kit-num">Ilova</th>
              <th className="kit-num">Sayt</th>
              <th className="kit-num">Jami kirish</th>
              <th className="text-left">Oxirgi kirish</th>
            </tr>
          </thead>
          <tbody>
            {res.rows.map((g) => (
              <tr key={g.id} data-clickable onClick={() => onOpen(g)}>
                <td>
                  <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(g); }} className="block max-w-[260px] truncate text-left text-[14px] font-semibold outline-none hover:text-[var(--accent-ink)] focus-visible:underline">
                    {g.name}
                  </button>
                  <span className="block max-w-[260px] truncate text-[12px] text-[var(--faint)]">{g.teacher || 'Ustoz biriktirilmagan'}</span>
                </td>
                <td className="text-[13px] text-[var(--muted-foreground)]">{g.branch || '—'}</td>
                <td className="tabular text-[13.5px]"><b className="font-semibold">{g.came}</b> <span className="text-[var(--faint)]">/ {g.total}</span></td>
                <td><Share came={g.came} total={g.total} /></td>
                <td className="kit-num tabular">{g.app || <Zero />}</td>
                <td className="kit-num tabular">{g.web || <Zero />}</td>
                <td className="kit-num tabular">{g.visits || <Zero />}</td>
                <td className="whitespace-nowrap text-[13px] text-[var(--muted-foreground)]">{when(g.last_at) || <span className="text-[var(--faint)]">Hech kim kirmagan</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="md:hidden">
        {res.rows.map((g) => (
          <button key={g.id} type="button" onClick={() => onOpen(g)} className="kit-row block w-full px-4 py-3.5 text-left">
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-[15px] font-semibold">{g.name}</span>
              <span className="tabular shrink-0 text-[13.5px]"><b className="font-semibold">{g.came}</b> <span className="text-[var(--faint)]">/ {g.total}</span></span>
            </span>
            <span className="mt-0.5 block truncate text-[12.5px] text-[var(--faint)]">{[g.branch, g.teacher].filter(Boolean).join(', ') || 'Ustoz biriktirilmagan'}</span>
            <span className="mt-2 block [&_span]:max-w-none"><Share came={g.came} total={g.total} /></span>
            <span className="tabular mt-1.5 flex flex-wrap gap-x-3 text-[12.5px] text-[var(--muted-foreground)]">
              <span>Ilova {g.app}</span><span>Sayt {g.web}</span><span>{g.visits} kirish</span>
              {g.last_at && <span className="text-[var(--faint)]">{when(g.last_at)}</span>}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

const Zero = () => <span className="text-[var(--faint)]">0</span>;

/* ----------------------------------------------------------------- people */

type StatusFilter = 'all' | 'came' | 'absent';

function People({ from, to, platform, role, groupId, span }: {
  from: string; to: string; platform: VisitPlatform; role: VisitRole; groupId?: number; span: Span;
}) {
  const [status, setStatus] = useState<StatusFilter>('all');
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [got, setGot] = useState<{ k: string; res: VisitPeople | null } | null>(null);
  const reqKey = `${status}|${search}|${page}|${limit}`;
  const res = got?.res ?? null;
  const busy = got?.k !== reqKey;

  useEffect(() => {
    const id = setTimeout(() => {
      setSearch(typed.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(id);
  }, [typed]);

  useEffect(() => {
    let live = true;
    const k = `${status}|${search}|${page}|${limit}`;
    visitsApi
      .people({ from, to, platform, role, group_id: groupId, status, search, page, limit })
      .then((r) => live && setGot({ k, res: r }))
      .catch((e) => {
        if (!live) return;
        toast.error(e?.message || 'Ro‘yxatni yuklab bo‘lmadi');
        setGot((was) => ({ k, res: was?.res ?? null }));
      });
    return () => {
      live = false;
    };
  }, [from, to, platform, role, groupId, status, search, page, limit]);

  const c = res?.counts;
  const links = role === 'parent' ? 'Farzandi' : 'Guruhi va filiali';
  return (
    <>
      <PanelBar>
        <Segmented<StatusFilter>
          id="visit-status"
          size="sm"
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'Barchasi', count: c?.all },
            { value: 'came', label: 'Kirgan', count: c?.came, tone: 'ok' },
            { value: 'absent', label: 'Kirmagan', count: c?.absent, tone: 'warn' },
          ]}
        />
        <SearchField value={typed} onChange={setTyped} placeholder="Ism yoki telefon" className="w-full sm:ml-auto sm:w-64" />
      </PanelBar>
      {!res ? (
        busy ? <TableSkeleton rows={8} cols={5} /> : <EmptyState icon={UsersRound} title="Ro‘yxat yuklanmadi" text="Sahifani yangilab, qayta urinib ko‘ring." />
      ) : !res.data.length ? (
        <EmptyState
          icon={UsersRound}
          title={search ? 'Hech kim topilmadi' : status === 'absent' ? 'Hamma kirgan' : 'Bu davrda hech kim kirmagan'}
          text={search ? 'Ism yoki raqamni tekshirib ko‘ring.' : undefined}
        />
      ) : (
        <div className={cn('transition-opacity duration-150', busy && 'opacity-60')}>
          <div className="hidden overflow-x-auto md:block">
            <table className="kit-table">
              <thead>
                <tr>
                  <th className="text-left">{ROLE_WORD[role].one}</th>
                  <th className="text-left">{links}</th>
                  <th className="text-left">Qayerdan</th>
                  <th className="kit-num">Kirish</th>
                  {span !== 'day' && <th className="text-left">Kunlar</th>}
                  <th className="text-left">Oxirgi kirish</th>
                </tr>
              </thead>
              <tbody>
                {res.data.map((s) => (
                  <tr key={s.id}>
                    <td><Who s={s} role={role} /></td>
                    <td><Links s={s} /></td>
                    <td><From s={s} /></td>
                    <td className="kit-num tabular text-[14px] font-semibold">{s.visits || <Zero />}</td>
                    {span !== 'day' && <td><Days s={s} span={span} from={from} /></td>}
                    <td className="whitespace-nowrap text-[13px] text-[var(--muted-foreground)]"><Last s={s} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="md:hidden">
            {res.data.map((s) => (
              <div key={s.id} className="kit-row px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <Who s={s} role={role} />
                  <span className="tabular shrink-0 pt-0.5 text-right text-[13px] font-semibold">{s.visits ? `${s.visits} marta` : <Zero />}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 pl-12"><From s={s} /><span className="text-[12.5px] text-[var(--muted-foreground)]"><Last s={s} /></span></div>
                <div className="mt-1 pl-12"><Links s={s} /></div>
                {span !== 'day' && s.days > 0 && <div className="mt-2 pl-12"><Days s={s} span={span} from={from} /></div>}
              </div>
            ))}
          </div>
          <Pager
            page={page}
            totalPages={res.pages}
            onPage={setPage}
            limit={limit}
            onLimit={(n) => {
              setLimit(n);
              setPage(1);
            }}
            limits={[20, 50, 100]}
            summary={`Jami ${res.total} ta`}
          />
        </div>
      )}
    </>
  );
}

function Who({ s, role }: { s: VisitPerson; role: VisitRole }) {
  const src = role === 'student' ? studentPhoto(s.photo) : role === 'teacher' ? teacherPhoto(s.photo) : null;
  return <Person src={src} first={s.first_name} last={s.last_name} seed={s.id} sub={formatPhoneUz(s.phone_number)} />;
}

function Links({ s }: { s: VisitPerson }) {
  if (!s.groups.length) return <span className="text-[13px] text-[var(--faint)]">—</span>;
  const branches = [...new Set(s.groups.map((g) => g.branch).filter(Boolean))].join(', ');
  return (
    <span className="block max-w-[280px]">
      <span className="block truncate text-[13px]" title={s.groups.map((g) => g.name).join(', ')}>{s.groups.map((g) => g.name).join(', ')}</span>
      {branches && <span className="block truncate text-[12px] text-[var(--faint)]">{branches}</span>}
    </span>
  );
}

const OS: Record<string, string> = { ios: 'iPhone', android: 'Android' };

function From({ s }: { s: VisitPerson }) {
  if (!s.visits) return <Chip tone="warn" dot>Kirmagan</Chip>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {s.app > 0 && <Chip tone="violet" icon={Smartphone} title={s.os && OS[s.os] ? OS[s.os] : undefined}>Ilova {s.app > 1 ? s.app : ''}</Chip>}
      {s.web > 0 && <Chip tone="teal" icon={Globe}>Sayt {s.web > 1 ? s.web : ''}</Chip>}
    </span>
  );
}

function Last({ s }: { s: VisitPerson }) {
  if (s.last_at) return <>{when(s.last_at)}</>;
  return <span className="text-[var(--faint)]">{s.ever_at ? `Oldin: ${when(s.ever_at)}` : 'Hali kirmagan'}</span>;
}

/** One dot per day of the month (or per month of the year): filled where the person came in. */
function Days({ s, span, from }: { s: VisitPerson; span: Span; from: string }) {
  const d = at(from);
  const cells =
    span === 'month'
      ? Array.from({ length: new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() }, (_, i) => `${from.slice(0, 8)}${pad(i + 1)}`)
      : Array.from({ length: 12 }, (_, i) => `${d.getFullYear()}-${pad(i + 1)}`);
  const hit = new Set(span === 'month' ? s.dates : s.dates.map((x) => x.slice(0, 7)));
  return (
    <span className="flex items-center gap-2.5" title={s.dates.map((x) => `${Number(x.slice(8))} ${MONTHS_SHORT[Number(x.slice(5, 7)) - 1]}`).join(', ')}>
      <span className="flex gap-[2px]" aria-hidden>
        {cells.map((k) => (
          <span key={k} className={cn('h-4 rounded-[2px]', span === 'month' ? 'w-1 sm:w-[5px]' : 'w-[9px]')} style={{ background: hit.has(k) ? 'var(--accent)' : 'color-mix(in oklab, var(--foreground) 9%, transparent)' }} />
        ))}
      </span>
      <span className="tabular inline-flex items-center gap-1 whitespace-nowrap text-[12.5px] text-[var(--muted-foreground)]"><CalendarDays className="size-3.5 text-[var(--faint)]" />{s.days} kun</span>
    </span>
  );
}
