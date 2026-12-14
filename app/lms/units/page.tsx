'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { BookA, CalendarRange, Copy, Layers3, ListChecks, Loader2, Pencil, Plus, Settings2, Trash2 } from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { lmsApi, THEME_BG, type Level, type Theme, type Unit } from '@/services/lmsApi';
import { apiError, type CenterFeatures } from '@/services/superApi';
import { PageHead } from '@/components/super/kit';
import { ThemePick } from '@/components/lms/ThemePick';
import { cn } from '@/lib/utils';

export default function UnitsPage() {
  const router = useRouter();
  const [levels, setLevels] = useState<{ levels: Level[]; unassigned: number } | null>(null);
  const [units, setUnits] = useState<Unit[] | null>(null);
  const [level, setLevel] = useState<number | 'all'>('all');
  const [features, setFeatures] = useState<CenterFeatures | null>(null);
  const [newUnit, setNewUnit] = useState(false);
  const [levelDlg, setLevelDlg] = useState<Level | 'new' | null>(null);
  const [tuning, setTuning] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    Promise.all([lmsApi.levels(), lmsApi.units(), lmsApi.features()])
      .then(([l, u, f]) => {
        if (!live) return;
        setLevels(l);
        setUnits(u);
        setFeatures(f);
      })
      .catch((e) => {
        if (!live) return;
        toast.error(apiError(e, 'Unitlarni yuklab bo‘lmadi'));
        setUnits([]);
        setLevels({ levels: [], unassigned: 0 });
      });
    return () => {
      live = false;
    };
  }, [tick]);

  const shown = useMemo(() => (units || []).filter((u) => level === 'all' || u.level_id === level), [units, level]);
  const current = levels?.levels.find((l) => l.id === level);

  return (
    <Layout>
      <div className="mx-auto w-full max-w-6xl space-y-5 p-4 md:p-6">
        <PageHead
          title="Unitlar"
          sub="Har bir unitda lug‘at, video dars, mashqlar va film. Dars jadvalida kunlarga biriktirasiz — o‘quvchi o‘sha kuni ochiladi."
          action={
            <>
              <Button variant="outline" onClick={() => setTuning(true)}><Settings2 /> Coin va qulf</Button>
              <Button onClick={() => setNewUnit(true)}><Plus /> Yangi unit</Button>
            </>
          }
        />

        {features && features.homework_mode !== 'units' && (
          <p className="rounded-[14px] border border-[color-mix(in_oklab,var(--warn)_40%,transparent)] bg-[color-mix(in_oklab,var(--warn)_10%,transparent)] px-4 py-3 text-[13.5px]">
            Markazingizda uy vazifasi «Unitlar» rejimida emas — o‘quvchilar bu unitlarni ko‘rmaydi. Rejimni platforma administratori yoqadi.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Darajalar">
          <Chip active={level === 'all'} onClick={() => setLevel('all')}>Hammasi <Count n={units?.length} /></Chip>
          {levels?.levels.map((l) => (
            <Chip key={l.id} active={level === l.id} onClick={() => setLevel(l.id)}>
              {l.name} <Count n={l.units} />
            </Chip>
          ))}
          <button type="button" onClick={() => setLevelDlg('new')} className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-[13px] font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-soft)]">
            <Plus className="size-3.5" /> Daraja
          </button>
          {current && (
            <button type="button" onClick={() => setLevelDlg(current)} aria-label={`${current.name} darajasini tahrirlash`} className="grid size-9 place-items-center rounded-full text-[var(--faint)] hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] hover:text-[var(--foreground)]">
              <Pencil className="size-3.5" />
            </button>
          )}
        </div>

        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {units === null && [0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-[176px] rounded-[22px]" />)}
          {units && shown.length === 0 && (
            <li className="lg-surface col-span-full rounded-[22px] px-6 py-14 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-[16px] bg-[var(--accent-soft)] text-[var(--accent-ink)]"><Layers3 className="size-6" /></span>
              <p className="mt-3 font-semibold">Unit yo‘q</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-[var(--muted-foreground)]">Birinchi unitni yarating: masalan, «6.1 Daily routines». Keyin ichiga so‘zlar va mashqlar qo‘shasiz.</p>
              <Button className="mt-4" onClick={() => setNewUnit(true)}><Plus /> Yangi unit</Button>
            </li>
          )}
          {shown.map((u) => (
            <li key={u.id}>
              <UnitCard
                u={u}
                levelName={levels?.levels.find((l) => l.id === u.level_id)?.name}
                onDuplicate={async () => {
                  try {
                    const n = await lmsApi.duplicateUnit(u.id);
                    toast.success('Nusxa olindi');
                    router.push(`/lms/units/${n.id}`);
                  } catch (e) {
                    toast.error(apiError(e));
                  }
                }}
              />
            </li>
          ))}
        </ul>
      </div>

      <NewUnitDialog
        open={newUnit}
        levels={levels?.levels || []}
        level={typeof level === 'number' ? level : null}
        onClose={() => setNewUnit(false)}
        onCreated={(u) => router.push(`/lms/units/${u.id}`)}
      />
      <LevelDialog level={levelDlg} onClose={() => setLevelDlg(null)} onDone={(deleted) => { if (deleted) setLevel('all'); setTick((t) => t + 1); }} />
      {features && <TuningDialog open={tuning} f={features} onClose={() => setTuning(false)} onSaved={setFeatures} />}
    </Layout>
  );
}

function Count({ n }: { n?: number }) {
  return <span className="tabular-nums text-[var(--faint)]">{n ?? ''}</span>;
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn('inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-medium transition-colors', active ? 'bg-[var(--foreground)] text-[var(--background)] [&_span]:text-[color-mix(in_oklab,var(--background)_65%,transparent)]' : 'bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]')}
    >
      {children}
    </button>
  );
}

function UnitCard({ u, levelName, onDuplicate }: { u: Unit; levelName?: string; onDuplicate: () => void }) {
  const bg = THEME_BG[u.theme] || THEME_BG.green;
  const c = u.counts || { words: 0, exercises: 0, tasks: 0, lessons: 0 };
  const empty = !c.words && !c.tasks;
  return (
    <div className="group relative overflow-hidden rounded-[22px] text-white shadow-[0_14px_32px_-22px_rgb(15_23_42/0.6)] transition-transform duration-200 ease-out hover:-translate-y-0.5" style={{ background: `linear-gradient(150deg, ${bg}, color-mix(in oklab, ${bg} 72%, black))` }}>
      <Link href={`/lms/units/${u.id}`} className="block p-5 pb-4 outline-none focus-visible:ring-2 focus-visible:ring-white/70">
        <span aria-hidden className="pointer-events-none absolute -right-6 -top-10 text-[120px] font-black leading-none tracking-[-0.06em] text-white/[0.09]">{u.code || '•'}</span>
        <p className="text-[12.5px] font-medium text-white/70">{[u.code && `Unit ${u.code}`, levelName].filter(Boolean).join(' · ') || 'Unit'}</p>
        <p className="mt-1 line-clamp-2 min-h-[2.5em] text-[20px] font-semibold leading-[1.2] tracking-[-0.015em]">{u.title}</p>
        <div className="mt-4 flex flex-wrap gap-1.5 text-[12px] font-medium">
          <Tag icon={<BookA className="size-3.5" />}>{c.words} so‘z</Tag>
          <Tag icon={<ListChecks className="size-3.5" />}>{c.exercises} mashq · {c.tasks} topshiriq</Tag>
          <Tag icon={<CalendarRange className="size-3.5" />}>{c.lessons ? `${c.lessons} dars` : 'kunga biriktirilmagan'}</Tag>
        </div>
        {empty && <p className="mt-3 text-[12.5px] text-white/75">Hali bo‘sh — ichiga kiring va to‘ldiring</p>}
      </Link>
      <button type="button" onClick={onDuplicate} aria-label={`${u.title} unitidan nusxa olish`} className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-white/15 text-white opacity-0 backdrop-blur-md transition-opacity duration-150 hover:bg-white/25 focus-visible:opacity-100 group-hover:opacity-100 max-md:opacity-100">
        <Copy className="size-3.5" />
      </button>
    </div>
  );
}

function Tag({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return <span className="inline-flex h-6 items-center gap-1 rounded-full bg-white/15 px-2 backdrop-blur-sm">{icon}{children}</span>;
}

function NewUnitDialog({ open, levels, level, onClose, onCreated }: { open: boolean; levels: Level[]; level: number | null; onClose: () => void; onCreated: (u: Unit) => void }) {
  const [f, setF] = useState({ code: '', title: '', subtitle: '', theme: 'green' as Theme, level_id: level as number | null });
  const [busy, setBusy] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setF((x) => ({ ...x, code: '', title: '', subtitle: '', level_id: level }));
  }
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Yangi unit</DialogTitle>
          <DialogDescription>Nom va rang. Qolganini unit ichida to‘ldirasiz.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid grid-cols-[96px_1fr] gap-3">
            <div className="space-y-1.5"><Label htmlFor="u-code">Raqami</Label><Input id="u-code" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder="6.1" /></div>
            <div className="space-y-1.5"><Label htmlFor="u-title">Nomi</Label><Input id="u-title" autoFocus value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Daily routines" /></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="u-sub">Qisqa tavsif</Label><Input id="u-sub" value={f.subtitle} onChange={(e) => setF({ ...f, subtitle: e.target.value })} placeholder="Present simple, adverbs of frequency" /></div>
          {levels.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="u-lv">Daraja</Label>
              <select id="u-lv" value={f.level_id ?? ''} onChange={(e) => setF({ ...f, level_id: Number(e.target.value) || null })} className="h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--card)] px-3 text-[14px]">
                <option value="">Darajasiz</option>
                {levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
          )}
          <div className="space-y-1.5"><Label>Rang</Label><ThemePick value={f.theme} onChange={(theme) => setF({ ...f, theme })} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button
            disabled={!f.title.trim() || busy}
            onClick={async () => {
              setBusy(true);
              try {
                onCreated(await lmsApi.createUnit(f));
              } catch (e) {
                toast.error(apiError(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <Loader2 className="animate-spin" />} Yaratish
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function LevelDialog({ level, onClose, onDone }: { level: Level | 'new' | null; onClose: () => void; onDone: (deleted?: boolean) => void }) {
  const l = level && level !== 'new' ? level : null;
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const k = level === 'new' ? 'new' : l ? `l${l.id}` : '';
  if (k !== key) {
    setKey(k);
    setName(l?.name || '');
  }
  const run = async (fn: () => Promise<unknown>, deleted?: boolean) => {
    try {
      await fn();
      onDone(deleted);
      onClose();
    } catch (e) {
      toast.error(apiError(e));
    }
  };
  return (
    <Dialog open={!!level} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{l ? 'Darajani tahrirlash' : 'Yangi daraja'}</DialogTitle>
          <DialogDescription>Masalan: Beginner, Elementary, Pre-IELTS, IELTS 6.5.</DialogDescription>
        </DialogHeader>
        <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Daraja nomi" aria-label="Daraja nomi" />
        <DialogFooter className="flex-row gap-2">
          {l && (
            <Button variant="ghost" className="mr-auto text-[var(--bad)] hover:text-[var(--bad)]" onClick={() => run(() => lmsApi.deleteLevel(l.id), true)}>
              <Trash2 /> O‘chirish
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button disabled={!name.trim()} onClick={() => run(() => (l ? lmsApi.updateLevel(l.id, name.trim()) : lmsApi.createLevel(name.trim())))}>Saqlash</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TuningDialog({ open, f, onClose, onSaved }: { open: boolean; f: CenterFeatures; onClose: () => void; onSaved: (f: CenterFeatures) => void }) {
  const [coins, setCoins] = useState(f.unit_coins);
  const [pct, setPct] = useState(f.unlock_percent);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Coin va qulf</DialogTitle>
          <DialogDescription>Barcha unitlar uchun umumiy qoida.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="tn-c">Bitta unit uchun coin</Label>
            <Input id="tn-c" inputMode="numeric" value={coins} onChange={(e) => setCoins(Number(e.target.value.replace(/\D/g, '')) || 0)} className="tabular-nums" />
            <p className="text-[12.5px] text-[var(--muted-foreground)]">
              Unitdagi barcha savollarga teng bo‘linadi. Savolga birinchi marta to‘g‘ri javob berilganda beriladi, keyingi xato javob uni qaytarib olmaydi.
              {!f.coins && ' Coin tizimi hozir o‘chiq — coinlar yig‘ilib boradi, lekin o‘quvchiga ko‘rinmaydi.'}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tn-p">Keyingi unit ochilishi uchun, %</Label>
            <Input id="tn-p" inputMode="numeric" value={pct} onChange={(e) => setPct(Math.min(100, Number(e.target.value.replace(/\D/g, '')) || 0))} className="tabular-nums" />
            <p className="text-[12.5px] text-[var(--muted-foreground)]">Oldingi unit vazifasi shu foizdan kam bo‘lsa, keyingisi qulflangan turadi. 0 — qulf yo‘q.</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                onSaved(await lmsApi.tuning({ unit_coins: coins, unlock_percent: pct }));
                toast.success('Saqlandi');
                onClose();
              } catch (e) {
                toast.error(apiError(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            Saqlash
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
