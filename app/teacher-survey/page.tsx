'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ChevronDown, CircleStop, Eye, EyeOff, Loader2, Play, Star } from 'lucide-react';
import Layout from '@/components/Layout';
import { EmptyState, PageHeader, PageShell, Panel, PanelBar, PanelTitle, Person, Segmented, TableSkeleton } from '@/components/kit';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { teacherPhoto } from '@/lib/photos';
import { cn } from '@/lib/utils';
import { teacherSurveyApi, type SurveyOverview, type SurveySave, type SurveyTeacher, type TeacherRole } from '@/services/teacherSurveyApi';

const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const monthName = (m: number) => MONTHS[m - 1][0].toUpperCase() + MONTHS[m - 1].slice(1);
const day = (local: string) => `${Number(local.slice(8, 10))}-${MONTHS[Number(local.slice(5, 7)) - 1]}, ${local.slice(11, 16)}`;
const fail = (e: unknown, text: string) => {
  const m = (e as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  toast.error(typeof m === 'string' ? m : text);
};

export default function TeacherSurveyPage() {
  return (
    <Layout>
      <TeacherSurvey />
    </Layout>
  );
}

function TeacherSurvey() {
  const [o, setO] = useState<SurveyOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<'start' | 'finish' | null>(null);

  const load = useCallback(() => teacherSurveyApi.overview().then((r) => (setO(r), setFailed(false))).catch(() => setFailed(true)), []);
  useEffect(() => {
    load();
    const id = setInterval(() => document.visibilityState === 'visible' && load(), 20_000);
    return () => clearInterval(id);
  }, [load]);

  const run = async (what: () => Promise<SurveyOverview>, done: string) => {
    setBusy(true);
    try {
      setO(await what());
      toast.success(done);
      return true;
    } catch (e) {
      fail(e, 'Saqlab bo‘lmadi');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const r = o?.round;
  return (
    <PageShell>
      <PageHeader
        title="Ustozlar reytingi"
        subtitle="Har oy o‘quvchilar ustozlariga anonim yulduz va izoh beradi: saytda, ilovada yoki Telegram botda."
        actions={
          <label className={cn('lg-chrome flex h-11 cursor-pointer items-center gap-3 rounded-[13px] pl-4 pr-3 text-[14px] font-semibold', (busy || !o?.can_edit) && 'cursor-default opacity-60')}>
            <span className="min-w-[82px]">{!o ? 'Yuklanmoqda' : o.enabled ? 'Yoqilgan' : 'O‘chirilgan'}</span>
            <Switch
              checked={!!o?.enabled}
              disabled={busy || !o?.can_edit}
              onCheckedChange={(on) => run(() => teacherSurveyApi.save({ enabled: on }), on ? 'So‘rovnoma yoqildi' : 'So‘rovnoma o‘chirildi')}
              aria-label="Ustozlarni baholashni yoqish yoki o‘chirish"
            />
          </label>
        }
      />

      <Panel index={1}>
        {!o || !r ? (
          failed ? <EmptyState icon={Star} title="Ma’lumot yuklanmadi" text="Sahifani yangilab, qayta urinib ko‘ring." /> : <TableSkeleton rows={3} cols={3} />
        ) : (
          <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <div className="flex flex-col p-5 md:p-6">
              <h2 className="text-[19px] font-semibold tracking-[-0.015em]">{monthName(r.month)} oyi so‘rovnomasi</h2>
              <p className="mt-1 text-[13.5px] text-[var(--muted-foreground)]">
                {!o.enabled
                  ? 'Hozir o‘chirilgan. Yoqsangiz, belgilangan kunda o‘zi ochiladi.'
                  : r.started
                    ? `Ochiq. ${day(r.ends_at)} da yopiladi.`
                    : r.in_window
                      ? 'Bir daqiqa ichida ochiladi.'
                      : `${day(r.starts_at)} da ochiladi, ${day(r.ends_at)} da yopiladi.`}
              </p>
              {o.enabled && r.started && (
                <div className="mt-6">
                  <p className="tabular flex items-baseline gap-2">
                    <b className="text-[34px] font-semibold leading-none tracking-[-0.03em]">{r.people}</b>
                    <span className="text-[13.5px] text-[var(--muted-foreground)]">/ {r.expected} o‘quvchi qatnashdi{r.bot > 0 && `, ${r.bot} tasi botda`}</span>
                  </p>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]" role="progressbar" aria-valuemin={0} aria-valuemax={r.expected} aria-valuenow={r.people} aria-label="Qatnashganlar">
                    <div className="h-full w-full origin-left rounded-full bg-[var(--accent)] transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]" style={{ transform: `scaleX(${r.expected ? Math.min(1, r.people / r.expected) : 0})` }} />
                  </div>
                  <p className="mt-3 text-[12.5px] text-[var(--faint)]">Yulduz va o‘rinlar {o.min_votes} ta bahodan keyin jonli ko‘rinadi. Izohlar anonimlik uchun yopilgach chiqadi. O‘quvchilar natijani ko‘rmaydi.</p>
                </div>
              )}
              {o.enabled && o.can_edit && (
                <div className="mt-auto pt-6">
                  {r.started ? (
                    <Button variant="outline" disabled={busy} onClick={() => setAsk('finish')}><CircleStop /> Hozir tugatish</Button>
                  ) : (
                    <Button variant="outline" disabled={busy || r.in_window} onClick={() => setAsk('start')}><Play /> Hozir boshlash</Button>
                  )}
                </div>
              )}
            </div>
            <SettingsForm key={`${r.id}-${r.started}`} o={o} busy={busy} onSave={(v) => run(() => teacherSurveyApi.save(v), 'Saqlandi')} />
          </div>
        )}
      </Panel>

      {o && <Results o={o} />}

      <AlertDialog open={!!ask} onOpenChange={(v) => !v && setAsk(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{ask === 'finish' ? 'So‘rovnoma hozir tugatilsinmi?' : 'So‘rovnoma hozir boshlansinmi?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {ask === 'finish'
                ? `${r ? monthName(r.month) : ''} oyining yakuniy natijasi va izohlari ustozlarga shu zahoti ochiladi. Bu oy uchun qayta ochib bo‘lmaydi.`
                : `${r?.expected ?? ''} o‘quvchiga bildirishnoma va Telegram xabari ketadi.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Bekor qilish</AlertDialogCancel>
            <AlertDialogAction onClick={() => (ask === 'finish' ? run(teacherSurveyApi.finish, 'So‘rovnoma tugadi, natijalar chiqdi') : run(teacherSurveyApi.start, 'So‘rovnoma boshlandi'))}>
              {ask === 'finish' ? 'Tugatish' : 'Boshlash'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageShell>
  );
}

const field = 'kit-field tabular h-11 w-full min-w-0 rounded-[12px] px-3 text-[14px] text-[var(--foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-55';

function SettingsForm({ o, busy, onSave }: { o: SurveyOverview; busy: boolean; onSave: (v: SurveySave) => Promise<boolean> }) {
  const r = o.round;
  const [start, setStart] = useState(r.starts_at);
  const [end, setEnd] = useState(r.ends_at);
  const [coins, setCoins] = useState(String(o.coins));
  const [repeat, setRepeat] = useState(true);
  const dates = start !== r.starts_at || end !== r.ends_at;
  const dirty = dates || coins !== String(o.coins);
  const order = !!start && !!end && end <= start;
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    void onSave({ coins: Number(coins || 0), ...(dates && { starts_at: start, ends_at: end, repeat }) });
  };
  return (
    <form onSubmit={save} className="border-t border-[var(--border)] p-5 md:p-6 lg:border-l lg:border-t-0">
      <fieldset disabled={!o.can_edit || busy} className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
        <label className="min-w-0 text-[13px] font-medium">
          Boshlanishi
          <input type="datetime-local" required value={start} disabled={r.started} onChange={(e) => setStart(e.target.value)} className={cn(field, 'mt-1.5')} />
        </label>
        <label className="min-w-0 text-[13px] font-medium">
          Tugashi
          <input type="datetime-local" required value={end} min={start} aria-invalid={order} onChange={(e) => setEnd(e.target.value)} className={cn(field, 'mt-1.5')} />
          {order && <span className="mt-1.5 block text-[12.5px] font-normal text-[var(--bad)]">Boshlanishidan keyingi vaqtni tanlang</span>}
        </label>
        <label className="flex cursor-pointer items-start justify-between gap-4 sm:col-span-2">
          <span className="text-[13px]">
            <span className="font-medium">Keyingi oylarda ham shu kunlarda</span>
            <span className="mt-0.5 block text-[12.5px] text-[var(--faint)]">
              {dates ? (repeat ? 'Saqlangach, har oy shu kunlarda o‘zi ochiladi.' : 'Sana faqat shu safar uchun o‘zgaradi.') : `Keyingisi: ${day(o.next.starts_at)} dan ${day(o.next.ends_at)} gacha.`}
            </span>
          </span>
          <Switch checked={repeat} onCheckedChange={setRepeat} disabled={!dates || !o.can_edit || busy} aria-label="Keyingi oylarda ham shu kunlarda" />
        </label>
        <label className="min-w-0 text-[13px] font-medium">
          Qatnashganga coin
          <input inputMode="numeric" value={coins} maxLength={6} onChange={(e) => setCoins(e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''))} className={cn(field, 'mt-1.5')} />
          {!o.coins_on && <span className="mt-1.5 block text-[12.5px] font-normal text-[var(--warn)]">Markazingizda coin bo‘limi yopiq, shuning uchun coin berilmaydi</span>}
        </label>
        <div className="flex items-end">
          <Button type="submit" className="h-11 w-full" disabled={!dirty || order || busy || !o.can_edit}>{busy && <Loader2 className="animate-spin" />} Saqlash</Button>
        </div>
      </fieldset>
      {!o.can_edit && <p className="mt-4 text-[12.5px] text-[var(--faint)]">So‘rovnoma butun markaz uchun bitta. Sozlamalarni bosh administrator o‘zgartiradi.</p>}
    </form>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span className="relative inline-flex shrink-0" aria-hidden>
      {[0, 1].map((k) => (
        <span key={k} className={cn('flex gap-0.5', k ? 'absolute inset-0 text-[#F5B301]' : 'text-[color-mix(in_oklab,var(--foreground)_14%,transparent)]')} style={k ? { clipPath: `inset(0 ${100 - value * 20}% 0 0)` } : undefined}>
          {[1, 2, 3, 4, 5].map((n) => <Star key={n} className="size-4 fill-current" strokeWidth={0} />)}
        </span>
      ))}
    </span>
  );
}

function Results({ o }: { o: SurveyOverview }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [role, setRole] = useState<TeacherRole>('main');
  const [got, setGot] = useState<{ id: number; rows: SurveyTeacher[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const id = picked ?? o.rounds[0]?.id;
  const info = o.rounds.find((x) => x.id === id);
  // The page reloads the overview while it is open: a running questionnaire's stars move with it.
  const tick = info?.live ? o : null;
  useEffect(() => {
    if (!id) return;
    let live = true;
    setFailed(false);
    teacherSurveyApi.results(id).then((rows) => live && setGot({ id, rows })).catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [id, tick]);

  const hide = async (c: string, hidden: boolean) => {
    try {
      await teacherSurveyApi.hide(c, hidden);
      setGot((g) => g && { ...g, rows: g.rows.map((t) => ({ ...t, comments: t.comments.map((x) => (x.id === c ? { ...x, hidden } : x)) })) });
      toast.success(hidden ? 'Izoh ustozdan yashirildi' : 'Izoh ustozga yana ko‘rinadi');
    } catch (e) {
      fail(e, 'Saqlab bo‘lmadi');
    }
  };

  if (!id || !info)
    return (
      <Panel index={2}>
        <EmptyState icon={Star} title="Hali natija yo‘q" text="Birinchi so‘rovnoma ochilgach, ustozlarning yulduzlari va o‘rinlari shu yerda chiqadi. Hamma oylar saqlanib boradi." />
      </Panel>
    );
  const all = got?.id === id ? got.rows : null;
  const rows = all?.filter((t) => t.role === role);
  return (
    <Panel index={2}>
      <PanelBar>
        <PanelTitle title={info.live ? 'Hozirgi holat' : 'Natijalar'} meta={`${info.people} o‘quvchi qatnash${info.live ? 'di' : 'gan'}`} />
        <select
          value={id}
          aria-label="Oy"
          onChange={(e) => (setPicked(Number(e.target.value)), setOpen(null))}
          className="kit-field h-9 rounded-[11px] px-2.5 text-[13px] text-[var(--foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          {o.rounds.map((x) => <option key={x.id} value={x.id}>{monthName(x.month)} {x.year}{x.live ? ' (jonli)' : ''}</option>)}
        </select>
        <Segmented<TeacherRole>
          id="survey-role"
          value={role}
          onChange={(v) => (setRole(v), setOpen(null))}
          options={[
            { value: 'main', label: 'Asosiy', count: all?.filter((t) => t.role === 'main').length },
            { value: 'support', label: 'Support', count: all?.filter((t) => t.role === 'support').length },
          ]}
        />
      </PanelBar>
      {!rows ? (
        failed ? <EmptyState icon={Star} title="Natijalar yuklanmadi" text="Sahifani yangilab, qayta urinib ko‘ring." /> : <TableSkeleton rows={4} cols={3} />
      ) : !rows.length ? (
        <p className="px-5 py-8 text-[13.5px] text-[var(--muted-foreground)]">{role === 'main' ? 'Asosiy' : 'Support'} ustozlarni {info.live ? 'hali' : 'bu oy'} hech kim baholamagan.</p>
      ) : (
        <ul className="divide-y divide-[var(--border)]">
          {rows.map((t) => {
            const shown = open === t.teacher_id;
            return (
              <li key={t.teacher_id}>
                <button
                  type="button"
                  aria-expanded={shown}
                  disabled={!t.enough}
                  onClick={() => setOpen(shown ? null : t.teacher_id)}
                  className="grid w-full grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3.5 text-left transition-colors enabled:hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)] md:grid-cols-[28px_minmax(0,1fr)_200px_110px_20px] md:px-5"
                >
                  <span className={cn('tabular text-center text-[17px] font-semibold', t.place === 1 ? 'text-[var(--warn)]' : 'text-[var(--faint)]')}>{t.place ?? '–'}</span>
                  <Person
                    src={teacherPhoto(t.photo)}
                    first={t.first_name}
                    last={t.last_name}
                    seed={t.teacher_id}
                    size={42}
                    sub={t.place === 1 && !info.live ? (role === 'main' ? `${monthName(info.month)} oyi ustozi` : `${monthName(info.month)} oyi support ustozi`) : <span className="md:hidden">{t.votes} ta baho</span>}
                  />
                  {t.enough ? (
                    <>
                      <span className="flex items-center justify-end gap-2.5 md:justify-start">
                        <span className="max-sm:hidden"><Stars value={t.avg!} /></span>
                        <Star className="size-4 fill-current text-[#F5B301] sm:hidden" strokeWidth={0} aria-hidden />
                        <b className="tabular text-[16px] font-semibold">{t.avg!.toFixed(2)}</b>
                      </span>
                      <span className="tabular hidden text-[13px] text-[var(--muted-foreground)] md:block">{t.votes} ta baho</span>
                      <ChevronDown className={cn('hidden size-4 text-[var(--faint)] transition-transform duration-200 md:block', shown && 'rotate-180')} />
                    </>
                  ) : (
                    <span className="max-w-[150px] text-right text-[12.5px] leading-snug text-[var(--faint)] md:col-span-3 md:max-w-none md:text-left">{t.votes} ta baho. Natija uchun kamida {o.min_votes} ta kerak</span>
                  )}
                </button>
                {shown && info.live && <p className="px-4 pb-5 pt-1 text-[13.5px] text-[var(--muted-foreground)] md:pl-[60px]">Izohlar va yulduzlar taqsimoti so‘rovnoma yopilgach shu yerda ochiladi.</p>}
                {shown && t.dist && (
                  <div className="grid gap-6 px-4 pb-5 pt-1 md:grid-cols-[220px_minmax(0,1fr)] md:pl-[60px] md:pr-5">
                    <dl className="grid content-start gap-1.5">
                      {[5, 4, 3, 2, 1].map((n) => (
                        <div key={n} className="tabular grid grid-cols-[28px_1fr_24px] items-center gap-2 text-[12.5px] text-[var(--muted-foreground)]">
                          <dt className="flex items-center gap-1">{n}<Star className="size-3 fill-current text-[#F5B301]" strokeWidth={0} /></dt>
                          <dd className="contents">
                            <span className="h-1.5 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]"><span className="block h-full rounded-full bg-[#F5B301]" style={{ width: `${(t.dist![n - 1] / t.votes) * 100}%` }} /></span>
                            <span className="text-right">{t.dist![n - 1]}</span>
                          </dd>
                        </div>
                      ))}
                    </dl>
                    {t.comments.length ? (
                      <ul className="grid content-start gap-1">
                        {t.comments.map((c) => (
                          <li key={c.id} className="flex items-start gap-3 py-1">
                            <p className={cn('min-w-0 flex-1 break-words text-[14px] leading-relaxed', c.hidden && 'text-[var(--faint)] line-through')}>{c.text}</p>
                            <Button variant="ghost" size="sm" className="shrink-0" onClick={() => hide(c.id, !c.hidden)}>
                              {c.hidden ? <Eye /> : <EyeOff />} {c.hidden ? 'Ko‘rsatish' : 'Yashirish'}
                            </Button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-[13.5px] text-[var(--muted-foreground)]">Izoh yozilmagan.</p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
