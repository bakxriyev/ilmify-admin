'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { ArrowRight, Gift, Loader2, MoreHorizontal, PackageCheck, Pencil, Undo2, Unlink, UserRoundPlus } from 'lucide-react';
import Layout from '@/components/Layout';
import { Avatar, EmptyState, PageHeader, PageShell, Panel, PanelBar, PanelTitle, Pager, SearchField, Segmented, TableSkeleton, formatPhoneUz } from '@/components/kit';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Switch } from '@/components/ui/switch';
import { AttachDialog, RewardDialog, RewardFields, StageCell, draftError, draftOf, fail, formOf, inputCls, onlyDigits, rewardName, rewardState } from '@/components/referral/shared';
import { studentPhoto } from '@/lib/photos';
import { cn } from '@/lib/utils';
import { referralsApi, type ReferralOverview, type ReferralStage } from '@/services/referralsApi';

type Row = ReferralOverview['items'][number];
type Tab = 'all' | 'lead' | 'trial' | 'studying' | 'declined';
const TABS: { value: Tab; label: string; has: ReferralStage[] }[] = [
  { value: 'all', label: 'Hammasi', has: ['new', 'contacted', 'trial', 'studying', 'left', 'declined'] },
  { value: 'lead', label: 'Lid', has: ['new', 'contacted'] },
  { value: 'trial', label: 'Sinov darsida', has: ['trial'] },
  { value: 'studying', label: 'O‘qishni boshlagan', has: ['studying', 'left'] },
  { value: 'declined', label: 'Kelmagan', has: ['declined'] },
];
const PER = 30;

export default function ReferralsPage() {
  return (
    <Layout>
      <Referrals />
    </Layout>
  );
}

function Referrals() {
  const [o, setO] = useState<ReferralOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rev, setRev] = useState(0);

  const load = useCallback(() => referralsApi.overview().then((r) => (setO(r), setFailed(false))).catch(() => setFailed(true)), []);
  useEffect(() => {
    load();
    const id = setInterval(() => document.visibilityState === 'visible' && load(), 30_000);
    return () => clearInterval(id);
  }, [load]);

  const save = async (v: Parameters<typeof referralsApi.save>[0], done: string) => {
    setBusy(true);
    try {
      setO(await referralsApi.save(v));
      setRev((n) => n + 1);
      toast.success(done);
    } catch (e) {
      fail(e, 'Saqlab bo‘lmadi');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageShell>
      <PageHeader
        title="Referal"
        subtitle="O‘quvchi do‘stini o‘z havolasi bilan taklif qiladi. Do‘sti o‘qishni boshlasa, mukofot o‘zi beriladi."
        actions={
          <label className={cn('lg-chrome flex h-11 cursor-pointer items-center gap-3 rounded-[13px] pl-4 pr-3 text-[14px] font-semibold', (busy || !o) && 'cursor-default opacity-60')}>
            <span className="min-w-[82px]">{!o ? 'Yuklanmoqda' : o.settings.enabled ? 'Yoqilgan' : 'O‘chirilgan'}</span>
            <Switch
              checked={!!o?.settings.enabled}
              disabled={busy || !o}
              onCheckedChange={(on) => save({ enabled: on }, on ? 'Referal tizimi yoqildi' : 'Referal tizimi o‘chirildi')}
              aria-label="Referal tizimini yoqish yoki o‘chirish"
            />
          </label>
        }
      />

      <Panel index={1}>
        {!o ? (
          failed ? <EmptyState icon={UserRoundPlus} title="Ma’lumot yuklanmadi" text="Sahifani yangilab, qayta urinib ko‘ring." /> : <TableSkeleton rows={3} cols={2} />
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <SettingsForm key={rev} o={o} busy={busy} onSave={(v) => save(v, 'Saqlandi')} />
            <Top o={o} />
          </div>
        )}
      </Panel>

      {o && <List o={o} reload={load} setO={setO} />}
    </PageShell>
  );
}

function SettingsForm({ o, busy, onSave }: { o: ReferralOverview; busy: boolean; onSave: (v: Parameters<typeof referralsApi.save>[0]) => void }) {
  const s = o.settings;
  const [v, setV] = useState(() => draftOf(s));
  const [max, setMax] = useState(String(s.max_percent));
  const [note, setNote] = useState(s.note ?? '');
  const body = { ...formOf(v), ...(v.type === 'discount' && { max_percent: Number(max) }), note: note.trim() };
  const bad = draftError(v) || (v.type === 'discount' && (Number(max) < Number(v.percent) || Number(max) > 100) ? `Bir oyda jami: ${v.percent} dan 100 gacha` : '');
  const dirty = JSON.stringify(draftOf(s)) !== JSON.stringify(v) || max !== String(s.max_percent) || note !== (s.note ?? '');
  const many = Math.max(1, Math.floor(Number(max) / Math.max(1, Number(v.percent))));
  return (
    <form onSubmit={(e) => (e.preventDefault(), !bad && onSave(body))} className="p-5 md:p-6">
      <h2 className="mb-4 text-[17px] font-semibold tracking-[-0.012em]">Bitta do‘st uchun mukofot</h2>
      <fieldset disabled={busy} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
        <RewardFields v={v} set={setV} coinsOn={o.coins_on} />
        {v.type === 'discount' && (
          <label className="min-w-0 text-[13px] font-medium">
            Bir oyda jami ko‘pi bilan, foiz
            <input inputMode="numeric" maxLength={3} value={max} onChange={(e) => setMax(onlyDigits(e.target.value))} className={cn(inputCls, 'mt-1.5')} />
            <span className="mt-1.5 block text-[12.5px] font-normal text-[var(--muted-foreground)]">
              {bad ? '' : many > 1 ? `Bir nechta do‘st kelsa, skidkalar qo‘shiladi: bir oyda ${many} tagacha. Ortig‘i keyingi oyga o‘tadi.` : 'Bir nechta do‘st kelsa, skidkalar birin-ketin keyingi oylarga o‘tadi.'}
            </span>
          </label>
        )}
        <label className="min-w-0 text-[13px] font-medium">
          O‘quvchilarga izoh (ixtiyoriy)
          <textarea rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Masalan: taklif qilingan do‘stingiz ham birinchi oy uchun kitob oladi" className={cn(inputCls, 'mt-1.5 h-auto resize-none py-2.5 leading-relaxed')} />
        </label>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="submit" className="h-11 px-6" disabled={!dirty || !!bad || busy}>{busy && <Loader2 className="animate-spin" />} Saqlash</Button>
          <p className={cn('min-w-0 flex-1 basis-52 text-[12.5px]', bad ? 'text-[var(--bad)]' : 'text-[var(--faint)]')} role={bad ? 'alert' : undefined}>
            {bad || 'O‘zgarish yangi mukofotlarga ta’sir qiladi, berilganlari o‘zgarmaydi.'}
          </p>
        </div>
      </fieldset>
    </form>
  );
}

function Top({ o }: { o: ReferralOverview }) {
  const c = o.counts;
  const started = c.studying + c.left;
  return (
    <div className="flex flex-col border-t border-[var(--border)] p-5 md:p-6 lg:border-l lg:border-t-0">
      <h2 className="text-[17px] font-semibold tracking-[-0.012em]">Eng ko‘p do‘st olib kelganlar</h2>
      {!o.top.length ? (
        <p className="mt-3 max-w-sm text-[13.5px] leading-relaxed text-[var(--muted-foreground)]">
          {o.settings.enabled ? 'Hali hech kim do‘stini taklif qilmagan. O‘quvchilar havolasini sayt va ilovadagi “Do‘stni taklif qilish” bo‘limidan oladi.' : 'Yoqsangiz, har bir o‘quvchida o‘z havolasi paydo bo‘ladi.'}
        </p>
      ) : (
        <>
          <p className="tabular mt-1 text-[13.5px] text-[var(--muted-foreground)]">{c.total} ta taklifdan {started} tasi o‘qishni boshlagan</p>
          <ol className="mt-3">
            {o.top.map((t) => (
              <li key={t.id}>
                <Link href={`/students/${t.id}`} className="-mx-2 flex items-center gap-3 rounded-[12px] px-2 py-2 hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
                  <Avatar src={studentPhoto(t.photo)} first={t.name} seed={t.id} size={34} />
                  <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{t.name}</span>
                  <span className="tabular shrink-0 text-[13px] text-[var(--muted-foreground)]"><b className="text-[15px] font-semibold text-[var(--foreground)]">{t.started}</b> / {t.total}</span>
                </Link>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

function List({ o, reload, setO }: { o: ReferralOverview; reload: () => void; setO: (o: ReferralOverview) => void }) {
  const [tab, setTab] = useState<Tab>('all');
  const [gifts, setGifts] = useState(false);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState<Row | null>(null);
  const [move, setMove] = useState<Row | null>(null);
  const [ask, setAsk] = useState<{ what: 'cancel' | 'detach' | 'hand'; x: Row } | null>(null);

  const rows = useMemo(() => {
    const word = q.trim().toLowerCase();
    const digits = word.replace(/\D/g, '');
    const has = TABS.find((t) => t.value === tab)!.has;
    return o.items.filter(
      (x) =>
        has.includes(x.stage) &&
        (!gifts || x.reward?.state === 'pending') &&
        (!word || `${x.name} ${x.referrer.name}`.toLowerCase().includes(word) || (digits.length >= 3 && `${x.phone ?? ''}|${x.referrer.phone ?? ''}`.replace(/[^\d|]/g, '').includes(digits))),
    );
  }, [o.items, tab, q, gifts]);
  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const at = Math.min(page, pages);

  const run = async () => {
    if (!ask) return;
    try {
      if (ask.what === 'detach') await referralsApi.detach(ask.x.id);
      else if (ask.what === 'cancel') setO((await referralsApi.cancelReward(ask.x.id)) as ReferralOverview);
      else setO((await referralsApi.handOver(ask.x.id)) as ReferralOverview);
      toast.success(ask.what === 'detach' ? 'Taklif o‘chirildi' : ask.what === 'cancel' ? 'Mukofot bekor qilindi' : 'Sovg‘a topshirildi deb belgilandi');
      if (ask.what === 'detach') reload();
    } catch (e) {
      fail(e, 'Saqlab bo‘lmadi');
    }
  };

  return (
    <Panel index={2}>
      <PanelBar>
        <PanelTitle title="Takliflar" meta={o.items.length ? `${rows.length} ta` : undefined} />
        {o.counts.gifts > 0 && (
          <Button size="sm" variant={gifts ? 'default' : 'outline'} aria-pressed={gifts} onClick={() => (setGifts(!gifts), setPage(1))}>
            <Gift /> Topshirilmagan sovg‘a: {o.counts.gifts}
          </Button>
        )}
        <SearchField value={q} onChange={(v) => (setQ(v), setPage(1))} placeholder="Ism yoki telefon" className="w-full sm:w-56" />
        <Segmented<Tab>
          id="referral-stage"
          value={tab}
          onChange={(v) => (setTab(v), setPage(1))}
          options={TABS.map((t) => ({ value: t.value, label: t.label, count: t.has.reduce((n, s) => n + o.counts[s], 0) }))}
          className="max-w-full"
        />
      </PanelBar>
      {!o.items.length ? (
        <EmptyState icon={UserRoundPlus} title="Hali taklif yo‘q" text="Do‘sti havola orqali ariza qoldirishi bilan shu yerda chiqadi: lid, sinov darsi va o‘qishni boshlagani ko‘rinib turadi. Kelmaganlari ham ro‘yxatda qoladi." />
      ) : !rows.length ? (
        <p className="px-5 py-10 text-[13.5px] text-[var(--muted-foreground)]">{q ? 'Bunday ism yoki telefon topilmadi.' : 'Bu holatda hech kim yo‘q.'}</p>
      ) : (
        <ul className="divide-y divide-[var(--border)]">
          {rows.slice((at - 1) * PER, at * PER).map((x) => (
            <li key={x.id} className="grid grid-cols-[minmax(0,1fr)_32px] items-center gap-x-4 gap-y-2.5 px-4 py-3.5 md:px-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_32px]">
              <div className="flex min-w-0 items-center gap-2.5 max-lg:col-span-1">
                <Side name={x.referrer.name} photo={x.referrer.photo} id={x.referrer.id} href={`/students/${x.referrer.id}`} sub="taklif qildi" />
                <ArrowRight className="size-4 shrink-0 text-[var(--faint)]" aria-hidden />
                <Side name={x.name} photo={null} id={`f${x.id}`} href={x.student_id ? `/students/${x.student_id}` : undefined} sub={formatPhoneUz(x.phone)} />
              </div>
              <div className="row-start-1 col-start-2 lg:col-start-4">
                <Menu x={x} onReward={() => setEdit(x)} onMove={() => setMove(x)} onAsk={(what) => setAsk({ what, x })} />
              </div>
              <div className="grid min-w-0 grid-cols-2 items-start gap-x-4 max-lg:col-span-2 lg:contents">
                <div className="min-w-0 max-w-full lg:col-start-2 lg:row-start-1"><StageCell x={x} /></div>
                <div className="min-w-0 max-w-full lg:col-start-3 lg:row-start-1">
                  {x.reward ? (
                    <>
                      <p className={cn('truncate text-[13.5px] font-medium', x.reward.state === 'cancelled' && 'text-[var(--faint)] line-through')}>{rewardName(x.reward)}</p>
                      <p className={cn('mt-0.5 truncate text-[12px]', x.reward.state === 'pending' ? 'text-[var(--warn)]' : 'text-[var(--faint)]')}>{rewardState(x.reward)}</p>
                    </>
                  ) : (
                    <p className="text-[12.5px] text-[var(--faint)]">{x.stage === 'declined' ? 'Mukofot yo‘q' : x.started_at ? 'Mukofot berilmagan' : 'O‘qishni boshlasa beriladi'}</p>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && <Pager page={at} totalPages={pages} onPage={setPage} summary={`${rows.length} ta taklif`} />}

      {edit && <RewardDialog x={edit} settings={o.settings} coinsOn={o.coins_on} onClose={() => setEdit(null)} onDone={() => (setEdit(null), reload())} />}
      {move && (
        <AttachDialog
          of={{ ...(move.lead_id ? { lead_id: move.lead_id } : { student_id: move.student_id ?? undefined }), name: move.name }}
          current={{ id: move.id, referrer: move.referrer.name }}
          onClose={() => setMove(null)}
          onDone={() => (setMove(null), reload())}
        />
      )}
      <AlertDialog open={!!ask} onOpenChange={(v) => !v && setAsk(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{ask?.what === 'hand' ? 'Sovg‘a topshirildimi?' : ask?.what === 'cancel' ? 'Mukofot bekor qilinsinmi?' : 'Taklif o‘chirilsinmi?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {ask?.what === 'hand'
                ? `${ask.x.referrer.name}: ${ask.x.reward ? rewardName(ask.x.reward) : ''}. O‘quvchiga xabar boradi.`
                : ask?.what === 'cancel'
                  ? ask.x.reward?.type === 'coins' ? `${ask.x.referrer.name} hisobidan ${rewardName(ask.x.reward)} qaytarib olinadi.` : 'To‘lovi hali qilinmagan oylardagi skidka olib tashlanadi. To‘langan oylar o‘zgarmaydi.'
                  : `${ask?.x.name} ${ask?.x.referrer.name} taklifi hisoblanmaydi va o‘quvchi ro‘yxatidan ham o‘chadi. Kelmagan do‘stlarni o‘chirish shart emas, ular ro‘yxatda qoladi.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Yopish</AlertDialogCancel>
            <AlertDialogAction onClick={run}>{ask?.what === 'hand' ? 'Ha, topshirildi' : ask?.what === 'cancel' ? 'Mukofotni bekor qilish' : 'Taklifni o‘chirish'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  );
}

function Side({ name, photo, id, href, sub }: { name: string; photo: string | null; id: number | string; href?: string; sub: string }) {
  const body = (
    <>
      <Avatar src={studentPhoto(photo)} first={name.split(' ')[0]} last={name.split(' ')[1]} seed={id} size={34} />
      <span className="min-w-0">
        <span className="block truncate text-[14px] font-semibold tracking-[-0.005em]" title={name}>{name}</span>
        <span className="tabular block truncate text-[12px] text-[var(--faint)]">{sub}</span>
      </span>
    </>
  );
  const cls = 'flex min-w-0 flex-1 items-center gap-2.5 max-sm:[&>span:first-child]:hidden';
  return href ? <Link href={href} className={cn(cls, 'rounded-[8px] hover:text-[var(--accent-ink)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]')}>{body}</Link> : <span className={cls}>{body}</span>;
}

function Menu({ x, onReward, onMove, onAsk }: { x: Row; onReward: () => void; onMove: () => void; onAsk: (what: 'cancel' | 'detach' | 'hand') => void }) {
  const live = x.reward && x.reward.state !== 'cancelled';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={`${x.name}: amallar`} className="kit-icon-btn grid size-8 place-items-center rounded-[10px] text-[var(--muted-foreground)] [&_svg]:size-4"><MoreHorizontal /></button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        {x.reward?.type === 'gift' && x.reward.state === 'pending' && <DropdownMenuItem onSelect={() => onAsk('hand')}><PackageCheck /> Sovg‘a topshirildi</DropdownMenuItem>}
        {x.started_at && <DropdownMenuItem onSelect={onReward}><Gift /> {live ? 'Mukofotni o‘zgartirish' : 'Mukofot berish'}</DropdownMenuItem>}
        {live && <DropdownMenuItem onSelect={() => onAsk('cancel')}><Undo2 /> Mukofotni bekor qilish</DropdownMenuItem>}
        {(x.started_at || live) && <DropdownMenuSeparator />}
        {(x.lead_id || x.student_id) && <DropdownMenuItem onSelect={onMove}><Pencil /> Boshqa o‘quvchi taklif qilgan</DropdownMenuItem>}
        <DropdownMenuItem onSelect={() => onAsk('detach')} className="text-[var(--bad)]"><Unlink /> Taklifni o‘chirish</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
