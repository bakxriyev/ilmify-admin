'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowLeft, BookOpen, ChevronRight, Copy, Loader2, Pencil, Plus, Settings2, Trash2 } from 'lucide-react';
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

/** Cover colours of the books, taken in the order of the levels. */
const COVERS = ['#7a4fd6', '#d6453d', '#e07a1f', '#1f9d6b', '#2f6fe0', '#22346b', '#138a8a', '#8a5a3c'];
const coverBg = (c: string) => `linear-gradient(155deg, ${c}, color-mix(in oklab, ${c} 62%, black))`;

type Book = { id: number | 'none'; name: string; title: string; series: string; color: string; units: Unit[]; level: Level | null };

/** "Starter (face2face)" is printed as the title "Starter" with the series "face2face". */
function makeBooks(levels: Level[], units: Unit[]): Book[] {
  const books: Book[] = levels.map((l, i) => {
    const m = l.name.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
    return { id: l.id, name: l.name, title: m?.[1] || l.name, series: m?.[2] || '', color: COVERS[i % COVERS.length], units: units.filter((u) => u.level_id === l.id), level: l };
  });
  const loose = units.filter((u) => !books.some((b) => b.id === u.level_id));
  if (loose.length) books.push({ id: 'none', name: 'Darajasiz', title: 'Darajasiz', series: '', color: '#5b6474', units: loose, level: null });
  return books;
}

/** Lessons "1A, 1B" (or "6.1, 6.2") make the chapter "Unit 1" (6) of the contents page. */
function makeChapters(units: Unit[]) {
  const map = new Map<string, Unit[]>();
  for (const u of units) {
    const key = u.code.trim().match(/^\d+/)?.[0] || '';
    map.set(key, [...(map.get(key) || []), u]);
  }
  return [...map.entries()].sort(([a], [b]) => (a ? Number(a) : Infinity) - (b ? Number(b) : Infinity));
}

const sum = (units: Unit[], k: 'exercises' | 'words') => units.reduce((n, u) => n + (u.counts?.[k] || 0), 0);

export default function UnitsPage() {
  return (
    <Suspense>
      <Units />
    </Suspense>
  );
}

function Units() {
  const router = useRouter();
  const open = useSearchParams().get('level');
  const [levels, setLevels] = useState<{ levels: Level[]; unassigned: number } | null>(null);
  const [units, setUnits] = useState<Unit[] | null>(null);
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

  const books = levels && units ? makeBooks(levels.levels, units) : null;
  const book = books?.find((b) => String(b.id) === open);

  const duplicate = async (u: Unit) => {
    try {
      const n = await lmsApi.duplicateUnit(u.id);
      toast.success('Nusxa olindi');
      router.push(`/lms/units/${n.id}`);
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  return (
    <Layout>
      <div className="mx-auto w-full max-w-6xl space-y-5 p-4 md:p-6">
        {open && (
          <Link href="/lms/units" className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
            <ArrowLeft className="size-4" /> Barcha kitoblar
          </Link>
        )}

        {!open && (
          <PageHead
            title="Unitlar"
            sub="Har bir daraja — bitta kitob. Kitobni oching va kerakli darsni tanlang."
            action={
              <>
                <Button variant="outline" onClick={() => setTuning(true)}><Settings2 /> Coin va qulf</Button>
                <Button onClick={() => setNewUnit(true)}><Plus /> Yangi unit</Button>
              </>
            }
          />
        )}

        {features && features.homework_mode !== 'units' && (
          <p className="rounded-[14px] border border-[color-mix(in_oklab,var(--warn)_40%,transparent)] bg-[color-mix(in_oklab,var(--warn)_10%,transparent)] px-4 py-3 text-[13.5px]">
            Markazingizda uy vazifasi «Unitlar» rejimida emas — o‘quvchilar bu unitlarni ko‘rmaydi. Rejimni platforma administratori yoqadi.
          </p>
        )}

        {!books ? (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="aspect-[3/4] rounded-[18px]" />)}
          </div>
        ) : !open ? (
          <Shelf books={books} onAdd={() => setLevelDlg('new')} />
        ) : book ? (
          <OpenBook book={book} onAdd={() => setNewUnit(true)} onEdit={book.level ? () => setLevelDlg(book.level) : undefined} onDuplicate={duplicate} />
        ) : (
          <p className="text-sm text-[var(--muted-foreground)]">Kitob topilmadi yoki o‘chirilgan.</p>
        )}
      </div>

      <NewUnitDialog
        open={newUnit}
        levels={levels?.levels || []}
        level={book && typeof book.id === 'number' ? book.id : null}
        onClose={() => setNewUnit(false)}
        onCreated={(u) => router.push(`/lms/units/${u.id}`)}
      />
      <LevelDialog level={levelDlg} onClose={() => setLevelDlg(null)} onDone={(deleted) => { if (deleted) router.replace('/lms/units'); setTick((t) => t + 1); }} />
      {features && <TuningDialog open={tuning} f={features} onClose={() => setTuning(false)} onSaved={setFeatures} />}
    </Layout>
  );
}

/** A closed book: spine on the left, page edges on the right. */
function Cover({ book, className = '' }: { book: Book; className?: string }) {
  return (
    <span className={`relative block aspect-[3/4] [container-type:inline-size] ${className}`}>
      <span aria-hidden className="absolute inset-y-[3%] -right-[5px] w-3 rounded-r-[6px] bg-[repeating-linear-gradient(90deg,#f8f6f1_0_1.5px,#d9d4c8_1.5px_2.5px)] shadow-sm" />
      <span className="absolute inset-0 flex flex-col overflow-hidden rounded-l-[8px] rounded-r-[16px] p-[9%] pl-[15%] text-white shadow-[0_22px_34px_-20px_rgb(15_23_42/0.75)]" style={{ background: coverBg(book.color) }}>
        <span aria-hidden className="absolute inset-y-0 left-0 w-[7%] bg-black/25" />
        <span aria-hidden className="absolute inset-y-0 left-[7%] w-px bg-white/35" />
        <span aria-hidden className="absolute -bottom-[18%] -right-[18%] aspect-square w-[85%] rounded-full border-[18px] border-white/10" />
        <span className="min-h-[1.4em] text-[12px] font-semibold uppercase tracking-[0.16em] text-white/75">{book.series}</span>
        <span className="mt-2 line-clamp-4 break-words text-[clamp(13px,11cqw,28px)] font-bold leading-[1.12] tracking-[-0.02em]">{book.title}</span>
        <span className="mt-auto block text-[12.5px] font-medium text-white/80">{book.units.length} ta dars</span>
      </span>
    </span>
  );
}

function Shelf({ books, onAdd }: { books: Book[]; onAdd: () => void }) {
  return (
    <ul className="grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3 lg:grid-cols-4">
      {books.map((b) => (
        <li key={b.id}>
          <Link href={`/lms/units?level=${b.id}`} className="group block rounded-[16px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ink)]">
            <Cover book={b} className="transition-transform duration-200 ease-out group-hover:-translate-y-1.5 group-hover:-rotate-1" />
            <span className="mt-3 block truncate text-[14px] font-semibold">{b.name}</span>
            <span className="block text-[12.5px] tabular-nums text-[var(--muted-foreground)]">{makeChapters(b.units).filter(([k]) => k).length} unit · {sum(b.units, 'exercises')} mashq</span>
          </Link>
        </li>
      ))}
      <li>
        <button type="button" onClick={onAdd} className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 rounded-[16px] border-2 border-dashed border-[var(--border-strong)] text-[13.5px] font-medium text-[var(--muted-foreground)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent-ink)]">
          <Plus className="size-6" /> Yangi daraja
        </button>
      </li>
    </ul>
  );
}

/** The contents page of one book: chapters with the names of their lessons. */
function OpenBook({ book, onAdd, onEdit, onDuplicate }: { book: Book; onAdd: () => void; onEdit?: () => void; onDuplicate: (u: Unit) => void }) {
  return (
    <>
      <header className="flex flex-wrap items-center gap-5">
        <Cover book={book} className="w-[132px] shrink-0 sm:w-[156px]" />
        <div className="min-w-0 flex-1">
          {book.series && <p className="text-[12.5px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)]">{book.series}</p>}
          <h1 className="text-[30px] font-bold leading-tight tracking-[-0.025em]">{book.title}</h1>
          <p className="mt-1 text-sm tabular-nums text-[var(--muted-foreground)]">{book.units.length} ta dars · {sum(book.units, 'exercises')} mashq{sum(book.units, 'words') > 0 && ` · ${sum(book.units, 'words')} so‘z`}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={onAdd}><Plus /> Yangi unit</Button>
            {onEdit && <Button variant="outline" onClick={onEdit}><Pencil /> Darajani tahrirlash</Button>}
          </div>
        </div>
      </header>

      <section aria-label="Mundarija" className="lg-surface relative overflow-hidden rounded-[18px] px-4 py-6 sm:px-8">
        <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: book.color }} />
        <h2 className="mb-5 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)]"><BookOpen className="size-4" /> Mundarija</h2>
        {book.units.length === 0 && <p className="py-8 text-center text-sm text-[var(--muted-foreground)]">Bu kitobda hali dars yo‘q. «Yangi unit» tugmasi bilan qo‘shing.</p>}
        <div className="gap-x-12 lg:columns-2 lg:[column-rule:1px_solid_var(--border)]">
          {makeChapters(book.units).map(([key, list]) => (
            <div key={key || 'other'} className="mb-7 break-inside-avoid">
              <h3 className="flex items-baseline gap-3 border-b-2 pb-1.5" style={{ borderColor: book.color }}>
                <span className="text-[19px] font-bold tracking-[-0.015em]">{key ? `Unit ${key}` : 'Boshqa darslar'}</span>
                <span className="ml-auto text-[12px] tabular-nums text-[var(--muted-foreground)]">{sum(list, 'exercises')} mashq</span>
              </h3>
              <ul className="divide-y divide-[var(--border)]">
                {list.map((u) => <LessonRow key={u.id} u={u} color={book.color} onDuplicate={() => onDuplicate(u)} />)}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function LessonRow({ u, color, onDuplicate }: { u: Unit; color: string; onDuplicate: () => void }) {
  const c = u.counts || { words: 0, exercises: 0, tasks: 0, lessons: 0 };
  const info = [c.exercises ? `${c.exercises} mashq` : 'hali bo‘sh', c.words && `${c.words} so‘z`, c.lessons && `${c.lessons} darsga biriktirilgan`].filter(Boolean).join(' · ');
  return (
    <li className="group flex items-center gap-1">
      <Link href={`/lms/units/${u.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-[10px] py-2.5 pr-1 outline-none transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] focus-visible:ring-2 focus-visible:ring-[var(--accent-ink)]">
        <span className="grid h-9 min-w-11 shrink-0 place-items-center rounded-[9px] px-1.5 text-[13.5px] font-bold text-white" style={{ background: u.code ? coverBg(color) : THEME_BG[u.theme] || color }}>{u.code || '•'}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold leading-tight">{u.title}</span>
          <span className="mt-0.5 block truncate text-[12.5px] tabular-nums text-[var(--muted-foreground)]">{info}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-[var(--faint)] transition-transform group-hover:translate-x-0.5" />
      </Link>
      <button type="button" onClick={onDuplicate} aria-label={`${u.title} unitidan nusxa olish`} className="grid size-8 shrink-0 place-items-center rounded-full text-[var(--faint)] opacity-0 transition-opacity hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] hover:text-[var(--foreground)] focus-visible:opacity-100 group-hover:opacity-100 max-md:opacity-100">
        <Copy className="size-3.5" />
      </button>
    </li>
  );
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
