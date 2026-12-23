'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { AudioLines, CalendarDays, Clock3, Flag, Loader2, Lock, MessagesSquare, PhoneOff, Radio, UsersRound } from 'lucide-react';
import Layout from '@/components/Layout';
import { Avatar, Chip, EmptyState, PageHeader, PageShell, Pager, Panel, PanelBar, PanelTitle, Person, SearchField, Segmented, Stats, TableSkeleton, formatPhoneUz } from '@/components/kit';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { studentPhoto } from '@/lib/photos';
import { cn } from '@/lib/utils';
import {
  speakingApi, type Paged, type SpeakingGender, type SpeakingOverview, type SpeakingPerson, type SpeakingReport, type SpeakingSeat, type SpeakingTalk,
} from '@/services/speakingApi';

const MONTHS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
const pad = (n: number) => String(n).padStart(2, '0');
function when(iso: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return d.toDateString() === new Date().toDateString() ? `Bugun, ${time}` : `${d.getDate()} ${MONTHS[d.getMonth()]}, ${time}`;
}
const length = (s: number) => (s >= 60 ? `${Math.round(s / 60)} daqiqa` : `${Math.max(0, Math.round(s))} soniya`);
const REASON: Record<SpeakingReport['reason'], string> = {
  rude: 'Haqorat yoki qo‘pol gap', indecent: 'Nojo‘ya xatti-harakat', fake: 'O‘zini boshqa odam qilib ko‘rsatgan', other: 'Boshqa sabab',
};
const fail = (e: unknown, text: string) => {
  const m = (e as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  toast.error(typeof m === 'string' ? m : text);
};

export default function SpeakingPage() {
  return (
    <Layout>
      <Speaking />
    </Layout>
  );
}

type Tab = 'talks' | 'reports' | 'people';

function Speaking() {
  const [o, setO] = useState<SpeakingOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>('talks');

  const load = useCallback(
    () =>
      speakingApi
        .overview()
        .then((r) => {
          setO(r);
          setFailed(false);
        })
        .catch(() => setFailed(true)),
    [],
  );
  useEffect(() => {
    load();
    const id = setInterval(() => document.visibilityState === 'visible' && load(), 5000);
    return () => clearInterval(id);
  }, [load]);

  const toggle = async (on: boolean) => {
    setBusy(true);
    try {
      setO(await speakingApi.toggle(on));
      toast.success(on ? 'Speaking o‘quvchilarga ochildi' : 'Speaking o‘chirildi, ochiq xonalar yopildi');
    } catch (e) {
      fail(e, 'Saqlab bo‘lmadi');
    } finally {
      setBusy(false);
    }
  };

  if (o && !o.allowed)
    return (
      <PageShell>
        <PageHeader title="Speaking xonalari" />
        <Panel>
          <EmptyState icon={Lock} title="Bu bo‘lim markazingizga ochilmagan" text="Speaking xonalarini Ilmify superadmini ochib beradi. Ochilgach, uni shu sahifadan yoqib-o‘chirasiz." />
        </Panel>
      </PageShell>
    );

  const waiting = o ? Object.values(o.waiting).reduce((a, b) => a + b, 0) : 0;
  return (
    <PageShell>
      <PageHeader
        title="Speaking xonalari"
        subtitle="O‘quvchilar tasodifiy sherik bilan 15 daqiqagacha gaplashadi. Suhbatlar yozib olinmaydi."
        actions={
          <label className={cn('lg-chrome flex h-11 cursor-pointer items-center gap-3 rounded-[13px] pl-4 pr-3 text-[14px] font-semibold', (busy || !o) && 'opacity-60')}>
            <span className="min-w-[128px]">{!o ? 'Yuklanmoqda' : o.on ? 'O‘quvchilarga ochiq' : 'O‘quvchilarga yopiq'}</span>
            <Switch checked={!!o?.on} disabled={busy || !o} onCheckedChange={toggle} aria-label="Speaking xonalarini yoqish yoki o‘chirish" />
          </label>
        }
      />

      <Stats
        items={[
          { label: 'Hozir onlayn', value: o?.online ?? '–', icon: Radio, tone: 'ok', hint: waiting ? `${waiting} kishi sherik kutmoqda` : undefined },
          { label: 'Suhbatda', value: o?.talking ?? '–', icon: AudioLines, tone: 'accent', hint: 'kishi' },
          { label: 'Bugun', value: o?.stats.today ?? '–', icon: MessagesSquare, tone: 'violet', hint: 'suhbat' },
          { label: '30 kunda', value: o?.stats.month ?? '–', icon: CalendarDays, tone: 'teal', hint: o ? `suhbat, ${o.stats.people} o‘quvchi` : undefined },
          { label: 'Gaplashilgan vaqt', value: o?.stats.minutes ?? '–', icon: Clock3, tone: 'neutral', hint: 'daqiqa, 30 kunda' },
        ]}
      />

      <Panel index={2}>
        <PanelBar>
          <PanelTitle title="Ochiq xonalar" meta={o?.rooms.length || undefined} />
          {failed && <span className="text-[12.5px] text-[var(--bad)]">Aloqa yo‘q, yangilanmayapti</span>}
        </PanelBar>
        {!o ? (
          <TableSkeleton rows={2} cols={3} />
        ) : !o.rooms.length ? (
          <p className="px-5 py-7 text-[13.5px] text-[var(--muted-foreground)]">{o.on ? 'Hozir hech kim gaplashmayapti.' : 'Bo‘lim yopiq. Yoqsangiz, o‘quvchilar kira boshlaydi.'}</p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {o.rooms.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:px-5">
                <span className="tabular w-[132px] shrink-0 text-[13px]">
                  <b className="font-semibold">{r.people.length} / {r.size} kishi</b>
                  <span className="block text-[12.5px] text-[var(--faint)]">{r.live ? `${Math.max(1, Math.ceil((r.endsIn ?? 0) / 60000))} daqiqa qoldi` : 'Sherik kutilmoqda'}</span>
                </span>
                <Seats people={r.people} />
                {r.live && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="ml-auto text-[var(--bad)]"
                    onClick={() =>
                      speakingApi
                        .closeRoom(r.id)
                        .then(() => toast.success('Xona yopildi'))
                        .catch((e) => fail(e, 'Xonani yopib bo‘lmadi'))
                        .finally(load)
                    }
                  >
                    <PhoneOff /> Xonani yopish
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel index={3}>
        <PanelBar>
          <Segmented<Tab>
            id="speaking-tab"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'talks', label: 'Suhbatlar' },
              { value: 'reports', label: 'Shikoyatlar', count: o?.reports || undefined, tone: 'warn' },
              { value: 'people', label: 'O‘quvchilar' },
            ]}
          />
        </PanelBar>
        {tab === 'talks' ? <Talks /> : tab === 'reports' ? <Reports onChange={load} /> : <People />}
      </Panel>
    </PageShell>
  );
}

function Seats({ people }: { people: SpeakingSeat[] }) {
  return (
    <span className="flex min-w-0 flex-wrap gap-x-4 gap-y-1.5">
      {people.map((p) => (
        <span key={p.id} className="flex min-w-0 max-w-[240px] items-center gap-2">
          <Avatar src={studentPhoto(p.photo)} first={p.name.split(' ')[0]} last={p.name.split(' ')[1]} seed={p.id} size={28} />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[13.5px] font-medium">{p.name}</span>
            <span className="block truncate text-[12px] text-[var(--faint)]">{[p.branch, p.seconds !== undefined && length(p.seconds)].filter(Boolean).join(', ')}</span>
          </span>
        </span>
      ))}
    </span>
  );
}

function Talks() {
  const [page, setPage] = useState(1);
  const [res, setRes] = useState<Paged<SpeakingTalk> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    speakingApi
      .sessions(page)
      .then((r) => live && (setRes(r), setFailed(false)))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [page]);
  if (!res) return failed ? <EmptyState icon={MessagesSquare} title="Suhbatlar yuklanmadi" text="Sahifani yangilab, qayta urinib ko‘ring." /> : <TableSkeleton rows={6} cols={3} />;
  if (!res.data.length) return <EmptyState icon={MessagesSquare} title="Hali suhbat bo‘lmagan" text="O‘quvchilar gaplashgach, kim kim bilan va qancha gaplashgani shu yerda turadi." />;
  return (
    <>
      <ul className="divide-y divide-[var(--border)]">
        {res.data.map((s) => (
          <li key={s.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 md:px-5">
            <span className="tabular flex w-[132px] shrink-0 items-baseline gap-2 text-[13px] sm:block">
              <b className="font-semibold">{when(s.started_at)}</b>
              <span className="text-[12.5px] text-[var(--faint)] sm:block">{s.ended_at ? length((+new Date(s.ended_at) - +new Date(s.started_at)) / 1000) : 'davom etmoqda'}</span>
            </span>
            <Seats people={s.people} />
          </li>
        ))}
      </ul>
      <Pager page={res.page} totalPages={res.pages} onPage={setPage} summary={`${res.total} ta suhbat`} />
    </>
  );
}

function Reports({ onChange }: { onChange: () => void }) {
  const [all, setAll] = useState(false);
  const [rows, setRows] = useState<SpeakingReport[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(0);
  const load = useCallback(() => speakingApi.reports(all).then((r) => (setRows(r), setFailed(false))).catch(() => setFailed(true)), [all]);
  useEffect(() => {
    load();
  }, [load]);
  const act = async (r: SpeakingReport, block?: boolean) => {
    setBusy(r.id);
    try {
      if (block !== undefined) await speakingApi.edit(r.student_id, { blocked: block });
      if (!r.done_at && block !== false) await speakingApi.closeReport(r.id);
      toast.success(block ? `${r.student} speakingdan chiqarildi` : block === false ? 'O‘quvchiga qayta ochildi' : 'Shikoyat yopildi');
      await load();
      onChange();
    } catch (e) {
      fail(e, 'Saqlab bo‘lmadi');
    } finally {
      setBusy(0);
    }
  };
  if (!rows) return failed ? <EmptyState icon={Flag} title="Shikoyatlar yuklanmadi" text="Sahifani yangilab, qayta urinib ko‘ring." /> : <TableSkeleton rows={3} cols={3} />;
  return (
    <>
      <div className="flex justify-end px-4 pt-2 md:px-5">
        <Button variant="ghost" size="sm" onClick={() => setAll((v) => !v)}>{all ? 'Faqat yangilari' : 'Ko‘rib chiqilganlarini ham ko‘rsatish'}</Button>
      </div>
      {!rows.length ? (
        <EmptyState icon={Flag} title="Yangi shikoyat yo‘q" text="O‘quvchi suhbatdoshidan shikoyat qilsa, shu yerda chiqadi." />
      ) : (
        <ul className="divide-y divide-[var(--border)]">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-start md:px-5">
              <div className="md:w-[260px] md:shrink-0">
                <Person src={studentPhoto(r.student_photo)} first={r.student.split(' ')[0]} last={r.student.split(' ').slice(1).join(' ')} seed={r.student_id} sub={formatPhoneUz(r.student_phone)} />
              </div>
              <div className="min-w-0 flex-1 text-[13.5px]">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {REASON[r.reason]}
                  {r.total > 1 && <Chip tone="warn">{r.total} ta shikoyat</Chip>}
                  {r.blocked && <Chip tone="bad">Chiqarilgan</Chip>}
                </p>
                {r.note && <p className="mt-1 break-words">{r.note}</p>}
                <p className="mt-1 text-[12.5px] text-[var(--faint)]">{r.reporter} yozgan, {when(r.created_at)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {r.blocked ? (
                  <Button variant="outline" size="sm" disabled={busy === r.id} onClick={() => act(r, false)}>Qayta ochish</Button>
                ) : (
                  <Button variant="destructive" size="sm" disabled={busy === r.id} onClick={() => act(r, true)}>{busy === r.id && <Loader2 className="animate-spin" />} Speakingdan chiqarish</Button>
                )}
                {!r.done_at && <Button variant="secondary" size="sm" disabled={busy === r.id} onClick={() => act(r)}>Ko‘rib chiqildi</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function People() {
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [res, setRes] = useState<Paged<SpeakingPerson> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => {
      setSearch(typed.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(id);
  }, [typed]);
  useEffect(() => {
    let live = true;
    speakingApi
      .people({ page, search: search || undefined })
      .then((r) => live && (setRes(r), setFailed(false)))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [page, search]);
  const edit = async (p: SpeakingPerson, v: { gender?: SpeakingGender; blocked?: boolean }) => {
    try {
      const r = await speakingApi.edit(p.id, v);
      setRes((s) => s && { ...s, data: s.data.map((x) => (x.id === p.id ? { ...x, ...r } : x)) });
      toast.success('Saqlandi');
    } catch (e) {
      fail(e, 'Saqlab bo‘lmadi');
    }
  };
  const gender = (p: SpeakingPerson) => (
    <select
      value={p.gender ?? ''}
      aria-label={`${p.name}: jinsi`}
      onChange={(e) => edit(p, { gender: e.target.value as SpeakingGender })}
      className="kit-field h-9 rounded-[10px] px-2 text-[13px] text-[var(--foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
    >
      {!p.gender && <option value="">Tanlanmagan</option>}
      <option value="female">Qiz bola</option>
      <option value="male">O‘g‘il bola</option>
    </select>
  );
  const access = (p: SpeakingPerson) => (
    <label className="inline-flex cursor-pointer items-center gap-2.5 text-[13px]">
      <Switch checked={!p.blocked} onCheckedChange={(v) => edit(p, { blocked: !v })} aria-label={`${p.name}: speakingga kirishi`} />
      <span className={cn('w-[74px]', p.blocked && 'text-[var(--bad)]')}>{p.blocked ? 'Yopilgan' : 'Kira oladi'}</span>
    </label>
  );
  const who = (p: SpeakingPerson) => (
    <Person src={studentPhoto(p.photo)} first={p.name.split(' ')[0]} last={p.name.split(' ').slice(1).join(' ')} seed={p.id} sub={[formatPhoneUz(p.phone_number), p.branch].filter(Boolean).join(', ')} />
  );
  return (
    <>
      <div className="px-3 pt-3 md:px-4">
        <SearchField value={typed} onChange={setTyped} placeholder="Ism yoki telefon" className="w-full sm:w-72" />
      </div>
      {!res ? (
        failed ? <EmptyState icon={UsersRound} title="Ro‘yxat yuklanmadi" text="Sahifani yangilab, qayta urinib ko‘ring." /> : <TableSkeleton rows={6} cols={4} />
      ) : !res.data.length ? (
        <EmptyState icon={UsersRound} title={search ? 'Hech kim topilmadi' : 'Hali hech kim kirmagan'} text={search ? 'Ism yoki raqamni tekshirib ko‘ring.' : 'Speaking bo‘limiga birinchi marta kirgan o‘quvchi shu ro‘yxatga qo‘shiladi.'} />
      ) : (
        <>
          <div className="mt-3 hidden overflow-x-auto md:block">
            <table className="kit-table">
              <thead>
                <tr><th>O‘quvchi</th><th>Jinsi</th><th className="kit-num">Suhbat</th><th className="kit-num">Daqiqa</th><th>Oxirgi suhbat</th><th className="kit-num">Shikoyat</th><th>Kirish</th></tr>
              </thead>
              <tbody>
                {res.data.map((p) => (
                  <tr key={p.id}>
                    <td className="max-w-[300px]">{who(p)}</td>
                    <td>{gender(p)}</td>
                    <td className="kit-num">{p.talks}</td>
                    <td className="kit-num">{p.minutes}</td>
                    <td className="whitespace-nowrap">{when(p.last_at)}</td>
                    <td className={cn('kit-num', p.reports ? 'font-semibold text-[var(--bad)]' : 'text-[var(--faint)]')}>{p.reports}</td>
                    <td>{access(p)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="mt-2 divide-y divide-[var(--border)] md:hidden">
            {res.data.map((p) => (
              <li key={p.id} className="px-4 py-3.5">
                {who(p)}
                <p className="tabular mt-2 text-[13px] text-[var(--muted-foreground)]">{p.talks} suhbat, {p.minutes} daqiqa{p.reports ? `, ${p.reports} shikoyat` : ''}</p>
                <div className="mt-2 flex items-center justify-between gap-3">{gender(p)}{access(p)}</div>
              </li>
            ))}
          </ul>
          <Pager page={res.page} totalPages={res.pages} onPage={setPage} summary={`${res.total} o‘quvchi`} />
        </>
      )}
    </>
  );
}
