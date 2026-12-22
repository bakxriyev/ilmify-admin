'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowDown, ArrowLeft, ArrowUp, BookA, Clapperboard, Copy, Film, ListChecks, Loader2, Pencil, Plus, Settings2, Trash2, X } from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { lmsApi, SKILL_LABEL, THEME_BG, type Exercise, type Skill, type Task, type UnitFull, type Word } from '@/services/lmsApi';
import { apiError } from '@/services/superApi';
import { TaskEditor } from '@/components/lms/TaskEditor';
import { ThemePick } from '@/components/lms/ThemePick';
import { typeMeta } from '@/components/lms/taskTypes';
import { cn } from '@/lib/utils';

type Tab = 'exercises' | 'words' | 'media' | 'settings';
const TABS: { key: Tab; label: string; short?: string; icon: typeof ListChecks }[] = [
  { key: 'exercises', label: 'Mashqlar', icon: ListChecks },
  { key: 'words', label: 'Lug‘at', icon: BookA },
  { key: 'media', label: 'Video va film', short: 'Video', icon: Clapperboard },
  { key: 'settings', label: 'Sozlamalar', icon: Settings2 },
];

export default function UnitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const uid = Number(id);
  const [u, setU] = useState<UnitFull | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab>('exercises');

  useEffect(() => {
    let live = true;
    lmsApi
      .unit(uid)
      .then((x) => live && setU(x))
      .catch((e) => {
        if (!live) return;
        toast.error(apiError(e, 'Unit topilmadi'));
        setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [uid]);

  const bg = u ? THEME_BG[u.theme] || THEME_BG.green : 'var(--muted)';
  const taskCount = u?.exercises.reduce((n, e) => n + e.tasks.length, 0) || 0;
  const qCount = u?.exercises.reduce((n, e) => n + e.tasks.reduce((m, t) => m + t.q_count, 0), 0) || 0;

  return (
    <Layout>
      <div className="mx-auto w-full max-w-5xl space-y-5 p-4 md:p-6">
        <Link href={u?.level_id ? `/lms/units?level=${u.level_id}` : '/lms/units'} className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
          <ArrowLeft className="size-4" /> {u?.level_id ? 'Mundarija' : 'Unitlar'}
        </Link>

        {!u ? (
          failed ? <p className="text-sm text-[var(--muted-foreground)]">Unit topilmadi yoki o‘chirilgan.</p> : <Skeleton className="h-36 rounded-[24px]" />
        ) : (
          <header className="relative overflow-hidden rounded-[24px] p-5 text-white sm:p-6" style={{ background: `linear-gradient(140deg, ${bg}, color-mix(in oklab, ${bg} 70%, black))` }}>
            <span aria-hidden className="pointer-events-none absolute -right-4 -top-12 text-[150px] font-black leading-none tracking-[-0.06em] text-white/[0.09]">{u.code}</span>
            <p className="text-[13px] font-medium text-white/70">{u.code ? `Unit ${u.code}` : 'Unit'}</p>
            <h1 className="mt-0.5 text-[28px] font-bold leading-tight tracking-[-0.025em]">{u.title}</h1>
            {u.subtitle && <p className="mt-1 max-w-xl text-[14px] text-white/80">{u.subtitle}</p>}
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-white/85 tabular-nums">
              <span>{u.words.length} so‘z</span>
              <span>{u.exercises.length} mashq · {taskCount} topshiriq · {qCount} savol</span>
              <span>{u.lessons.length ? `${u.lessons.length} ta dars kuniga biriktirilgan` : 'Dars jadvalida kunga biriktirilmagan'}</span>
            </div>
          </header>
        )}

        <nav role="tablist" aria-label="Unit bo‘limlari" className="lg-chrome sticky top-2 z-10 flex gap-0.5 overflow-x-auto rounded-[14px] p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={cn('flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] px-2 text-[13.5px] font-medium transition-colors sm:px-3', tab === t.key ? 'lg-lens text-[var(--foreground)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]')}
            >
              <t.icon className="hidden size-4 sm:block" />
              <span className="sm:hidden">{t.short || t.label}</span>
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </nav>

        {u && tab === 'exercises' && <Exercises u={u} setU={setU} />}
        {u && tab === 'words' && <Words u={u} setU={setU} />}
        {u && tab === 'media' && <Media u={u} setU={setU} />}
        {u && tab === 'settings' && <Settings u={u} setU={setU} />}
      </div>
    </Layout>
  );
}

type Props = { u: UnitFull; setU: (u: UnitFull) => void };

/* ------------------------------------------------------------ exercises */

const SKILLS = Object.keys(SKILL_LABEL) as Skill[];

function Exercises({ u, setU }: Props) {
  const [exDlg, setExDlg] = useState<Exercise | 'new' | null>(null);
  const [editor, setEditor] = useState<{ ex: number; task: Task | null; key: number } | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; body: string; run: () => Promise<void> } | null>(null);

  const putEx = (e: Exercise) => setU({ ...u, exercises: u.exercises.some((x) => x.id === e.id) ? u.exercises.map((x) => (x.id === e.id ? { ...e, tasks: x.tasks } : x)) : [...u.exercises, e] });
  const putTask = (t: Task) =>
    setU({
      ...u,
      exercises: u.exercises.map((e) => (e.id !== t.exercise_id ? e : { ...e, tasks: e.tasks.some((x) => x.id === t.id) ? e.tasks.map((x) => (x.id === t.id ? t : x)) : [...e.tasks, t] })),
    });

  const move = async (kind: 'exercises' | 'tasks', list: { id: number }[], i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const ids = list.map((x) => x.id);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    const order = (arr: { id: number }[]) => ids.map((id) => arr.find((x) => x.id === id)!);
    if (kind === 'exercises') setU({ ...u, exercises: order(u.exercises) as Exercise[] });
    else setU({ ...u, exercises: u.exercises.map((e) => (e.tasks === list ? { ...e, tasks: order(e.tasks) as Task[] } : e)) });
    try {
      await lmsApi.reorder(kind, ids);
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  /** Deletes; if students already answered, asks before deleting their results too. */
  const remove = async (what: string, fn: (force: boolean) => Promise<unknown>, done: () => void) => {
    try {
      await fn(false);
      done();
    } catch (e) {
      const msg = apiError(e);
      if (/o‘quvchi|bajargan|natija/i.test(msg)) setConfirm({ title: `${what} o‘chirilsinmi?`, body: msg, run: async () => { await fn(true); done(); } });
      else toast.error(msg);
    }
  };

  return (
    <section className="space-y-3">
      {u.exercises.length === 0 && (
        <div className="lg-surface rounded-[22px] px-6 py-12 text-center">
          <p className="font-semibold">Mashq yo‘q</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--muted-foreground)]">Mashq — bir mavzudagi topshiriqlar to‘plami: «Grammar: Present simple», «Reading: A day in the life». Har bir mashq ichiga istalgan turdagi savollar qo‘shasiz.</p>
          <Button className="mt-4" onClick={() => setExDlg('new')}><Plus /> Mashq qo‘shish</Button>
        </div>
      )}

      {u.exercises.map((e, i) => (
        <article key={e.id} className="lg-surface overflow-hidden rounded-[22px]">
          <header className="flex items-start gap-3 px-4 pb-2 pt-4 sm:px-5">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-[10px] bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[13px] font-semibold tabular-nums">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[16px] font-semibold leading-tight">{e.title}</p>
              <p className="mt-0.5 text-[12.5px] text-[var(--muted-foreground)]">
                {SKILL_LABEL[e.skill]} · {e.tasks.length} topshiriq · {e.tasks.reduce((n, t) => n + t.q_count, 0)} savol
                {e.audio && ' · audio'}{e.passage && ' · matn'}
              </p>
            </div>
            <div className="flex shrink-0 items-center">
              <IconBtn label="Yuqoriga" onClick={() => move('exercises', u.exercises, i, -1)} disabled={i === 0}><ArrowUp /></IconBtn>
              <IconBtn label="Pastga" onClick={() => move('exercises', u.exercises, i, 1)} disabled={i === u.exercises.length - 1}><ArrowDown /></IconBtn>
              <IconBtn label="Mashqni tahrirlash" onClick={() => setExDlg(e)}><Pencil /></IconBtn>
              <IconBtn label="Mashqni o‘chirish" danger onClick={() => remove('Mashq', (f) => lmsApi.deleteExercise(e.id, f), () => setU({ ...u, exercises: u.exercises.filter((x) => x.id !== e.id) }))}><Trash2 /></IconBtn>
            </div>
          </header>
          <ul className="space-y-1 px-2 pb-2 sm:px-3">
            {e.tasks.map((t, k) => {
              const m = typeMeta(t.type);
              return (
                <li key={t.id} className="group flex items-center gap-3 rounded-[14px] px-2 py-2 hover:bg-[color-mix(in_oklab,var(--foreground)_3.5%,transparent)]">
                  <button type="button" onClick={() => setEditor({ ex: e.id, task: t, key: Date.now() })} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-[var(--accent-soft)] text-[var(--accent-ink)]"><m.icon className="size-[18px]" /></span>
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-medium">{t.title || m.label}</span>
                      <span className="block truncate text-[12.5px] text-[var(--muted-foreground)]">{m.label} · {t.q_count} savol</span>
                    </span>
                  </button>
                  <div className="flex shrink-0 items-center opacity-60 transition-opacity group-hover:opacity-100 max-md:opacity-100">
                    <IconBtn label="Yuqoriga" onClick={() => move('tasks', e.tasks, k, -1)} disabled={k === 0}><ArrowUp /></IconBtn>
                    <IconBtn label="Pastga" onClick={() => move('tasks', e.tasks, k, 1)} disabled={k === e.tasks.length - 1}><ArrowDown /></IconBtn>
                    <IconBtn label="Topshiriqni o‘chirish" danger onClick={() => remove('Topshiriq', (f) => lmsApi.deleteTask(t.id, f), () => setU({ ...u, exercises: u.exercises.map((x) => (x.id === e.id ? { ...x, tasks: x.tasks.filter((y) => y.id !== t.id) } : x)) }))}><Trash2 /></IconBtn>
                  </div>
                </li>
              );
            })}
            <li>
              <button type="button" onClick={() => setEditor({ ex: e.id, task: null, key: Date.now() })} className="flex h-11 w-full items-center gap-2 rounded-[14px] px-3 text-[13.5px] font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-soft)]">
                <Plus className="size-4" /> Savol qo‘shish
              </button>
            </li>
          </ul>
        </article>
      ))}

      {u.exercises.length > 0 && (
        <button type="button" onClick={() => setExDlg('new')} className="flex h-12 w-full items-center justify-center gap-2 rounded-[18px] border border-dashed border-[var(--border-strong)] text-[14px] font-medium text-[var(--muted-foreground)] hover:border-[var(--accent)] hover:text-[var(--accent-ink)]">
          <Plus className="size-4" /> Mashq qo‘shish
        </button>
      )}

      <ExerciseDialog unitId={u.id} ex={exDlg} onClose={() => setExDlg(null)} onSaved={putEx} />
      {editor && (
        <TaskEditor key={editor.key} open exerciseId={editor.ex} task={editor.task} onClose={() => setEditor(null)} onSaved={putTask} />
      )}
      <Dialog open={!!confirm} onOpenChange={(v) => !v && setConfirm(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{confirm?.title}</DialogTitle>
            <DialogDescription>{confirm?.body}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>Bekor qilish</Button>
            <Button
              variant="destructive"
              onClick={async () => {
                try {
                  await confirm?.run();
                  setConfirm(null);
                } catch (e) {
                  toast.error(apiError(e));
                }
              }}
            >
              Natijalari bilan o‘chirish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function IconBtn({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn('grid size-8 place-items-center rounded-[9px] text-[var(--faint)] transition-colors disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-[15px]', danger ? 'hover:bg-[color-mix(in_oklab,var(--bad)_10%,transparent)] hover:text-[var(--bad)]' : 'hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] hover:text-[var(--foreground)]')}
    >
      {children}
    </button>
  );
}

function ExerciseDialog({ unitId, ex, onClose, onSaved }: { unitId: number; ex: Exercise | 'new' | null; onClose: () => void; onSaved: (e: Exercise) => void }) {
  const e = ex && ex !== 'new' ? ex : null;
  const [f, setF] = useState({ title: '', instructions: '', skill: 'grammar' as Skill });
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const k = ex === 'new' ? 'new' : e ? `e${e.id}` : '';
  if (k !== key) {
    setKey(k);
    setF(e ? { title: e.title, instructions: e.instructions, skill: e.skill } : { title: '', instructions: '', skill: 'grammar' });
  }
  return (
    <Dialog open={!!ex} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{e ? 'Mashqni tahrirlash' : 'Yangi mashq'}</DialogTitle>
          <DialogDescription>Ko‘nikma bo‘yicha o‘quvchining statistikasi yig‘iladi.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="space-y-1.5"><Label htmlFor="ex-t">Nomi</Label><Input id="ex-t" autoFocus value={f.title} onChange={(x) => setF({ ...f, title: x.target.value })} placeholder="Grammar: Present simple" /></div>
          <div className="space-y-1.5">
            <Label>Ko‘nikma</Label>
            <div role="radiogroup" aria-label="Ko‘nikma" className="flex flex-wrap gap-1.5">
              {SKILLS.map((s) => (
                <button key={s} type="button" role="radio" aria-checked={f.skill === s} onClick={() => setF({ ...f, skill: s })} className={cn('h-8 rounded-full px-3 text-[13px] font-medium transition-colors', f.skill === s ? 'bg-[var(--foreground)] text-[var(--background)]' : 'bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[var(--muted-foreground)]')}>
                  {SKILL_LABEL[s]}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="ex-i">Ko‘rsatma</Label><Textarea id="ex-i" rows={2} value={f.instructions} onChange={(x) => setF({ ...f, instructions: x.target.value })} placeholder="Ixtiyoriy" /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button
            disabled={!f.title.trim() || busy}
            onClick={async () => {
              setBusy(true);
              try {
                onSaved(e ? await lmsApi.updateExercise(e.id, f) : await lmsApi.createExercise(unitId, f));
                onClose();
              } catch (err) {
                toast.error(apiError(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <Loader2 className="animate-spin" />} Saqlash
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------------------------------------------------------- words */

function Words({ u, setU }: Props) {
  const [bulk, setBulk] = useState('');
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<Word | null>(null);
  const lines = bulk.split('\n').filter((l) => l.trim()).length;
  return (
    <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="lg-surface overflow-hidden rounded-[22px]">
        {u.words.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-[var(--muted-foreground)]">So‘z yo‘q. O‘ngdagi maydonga ro‘yxatni joylang.</p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {u.words.map((w) => (
              <li key={w.id} className="group flex items-center gap-3 px-4 py-2.5 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14.5px] font-semibold">{w.word}</p>
                  <p className="truncate text-[13px] text-[var(--muted-foreground)]">{[w.translation, w.example && `«${w.example}»`].filter(Boolean).join(' · ') || '—'}</p>
                </div>
                <IconBtn label="So‘zni tahrirlash" onClick={() => setEdit(w)}><Pencil /></IconBtn>
                <IconBtn
                  label="So‘zni o‘chirish"
                  danger
                  onClick={async () => {
                    try {
                      await lmsApi.deleteWord(w.id);
                      setU({ ...u, words: u.words.filter((x) => x.id !== w.id) });
                    } catch (e) {
                      toast.error(apiError(e));
                    }
                  }}
                >
                  <Trash2 />
                </IconBtn>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="lg-surface h-fit space-y-2 rounded-[22px] p-4 lg:sticky lg:top-16">
        <Label htmlFor="w-bulk" className="text-[14px] font-semibold">So‘z qo‘shish</Label>
        <p className="text-[12.5px] text-[var(--muted-foreground)]">Har qatorga bitta: <b>so‘z - tarjima</b>. Exceldan ikki ustunni nusxalab joylasangiz ham bo‘ladi.</p>
        <Textarea id="w-bulk" rows={8} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={'wake up - uyg‘onmoq\nhave breakfast - nonushta qilmoq\nusually - odatda'} className="font-[450]" />
        <Button
          className="w-full"
          disabled={!lines || busy}
          onClick={async () => {
            setBusy(true);
            try {
              const added = await lmsApi.addWords(u.id, { bulk });
              setU({ ...u, words: [...u.words, ...added] });
              setBulk('');
              toast.success(`${added.length} ta so‘z qo‘shildi`);
            } catch (e) {
              toast.error(apiError(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? <Loader2 className="animate-spin" /> : <Plus />} {lines ? `${lines} ta so‘zni qo‘shish` : 'Qo‘shish'}
        </Button>
      </div>
      <WordDialog word={edit} onClose={() => setEdit(null)} onSaved={(w) => setU({ ...u, words: u.words.map((x) => (x.id === w.id ? w : x)) })} />
    </section>
  );
}

function WordDialog({ word, onClose, onSaved }: { word: Word | null; onClose: () => void; onSaved: (w: Word) => void }) {
  const [f, setF] = useState<Partial<Word>>({});
  const [key, setKey] = useState(0);
  if ((word?.id || 0) !== key) {
    setKey(word?.id || 0);
    setF(word || {});
  }
  return (
    <Dialog open={!!word} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>So‘z</DialogTitle>
          <DialogDescription>Ta’rif va misol o‘quvchiga so‘z kartasida chiqadi.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label htmlFor="wd-w">So‘z</Label><Input id="wd-w" value={f.word || ''} onChange={(e) => setF({ ...f, word: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="wd-t">Tarjima</Label><Input id="wd-t" value={f.translation || ''} onChange={(e) => setF({ ...f, translation: e.target.value })} /></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="wd-d">Ta’rif (inglizcha)</Label><Input id="wd-d" value={f.definition || ''} onChange={(e) => setF({ ...f, definition: e.target.value })} placeholder="to stop sleeping" /></div>
          <div className="space-y-1.5"><Label htmlFor="wd-e">Misol</Label><Input id="wd-e" value={f.example || ''} onChange={(e) => setF({ ...f, example: e.target.value })} placeholder="I wake up at 7 every day." /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button
            disabled={!f.word?.trim()}
            onClick={async () => {
              if (!word) return;
              try {
                onSaved(await lmsApi.updateWord(word.id, { word: f.word, translation: f.translation, definition: f.definition, example: f.example }));
                onClose();
              } catch (e) {
                toast.error(apiError(e));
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

/* ---------------------------------------------------------------- media */

function Media({ u, setU }: Props) {
  const [f, setF] = useState({ video_url: u.video_url || '', video_title: u.video_title || '', film_url: u.film_url || '', film_title: u.film_title || '' });
  const [busy, setBusy] = useState<string | null>(null);
  const dirty = f.video_url !== (u.video_url || '') || f.video_title !== (u.video_title || '') || f.film_url !== (u.film_url || '') || f.film_title !== (u.film_title || '');
  const upload = async (k: 'video_url' | 'film_url', file?: File) => {
    if (!file) return;
    setBusy(k);
    try {
      const r = await lmsApi.upload(file);
      setF((x) => ({ ...x, [k]: r.url }));
    } catch (e) {
      toast.error(apiError(e, 'Fayl yuklanmadi'));
    } finally {
      setBusy(null);
    }
  };
  const Block = ({ k, t, icon, title, hint }: { k: 'video_url' | 'film_url'; t: 'video_title' | 'film_title'; icon: React.ReactNode; title: string; hint: string }) => (
    <div className="lg-surface space-y-3 rounded-[22px] p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-ink)]">{icon}</span>
        <div>
          <p className="font-semibold">{title}</p>
          <p className="text-[12.5px] text-[var(--muted-foreground)]">{hint}</p>
        </div>
      </div>
      <div className="space-y-1.5"><Label htmlFor={`${k}-t`}>Sarlavha</Label><Input id={`${k}-t`} value={f[t]} onChange={(e) => setF({ ...f, [t]: e.target.value })} /></div>
      <div className="space-y-1.5">
        <Label htmlFor={k}>YouTube havolasi yoki fayl</Label>
        <div className="flex gap-2">
          <Input id={k} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} placeholder="https://youtu.be/…" />
          {f[k] && <Button variant="outline" size="icon" aria-label="Olib tashlash" onClick={() => setF({ ...f, [k]: '' })}><X /></Button>}
          <label className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-[12px] border border-[var(--border-strong)] px-3 text-[13px] font-medium hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]">
            {busy === k ? <Loader2 className="size-4 animate-spin" /> : 'MP4'}
            <input type="file" accept="video/mp4,video/webm" className="sr-only" onChange={(e) => upload(k, e.target.files?.[0])} />
          </label>
        </div>
      </div>
    </div>
  );
  return (
    <section className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        {Block({ k: 'video_url', t: 'video_title', icon: <Clapperboard className="size-5" />, title: 'Video dars', hint: 'Unit mavzusi tushuntirilgan dars' })}
        {Block({ k: 'film_url', t: 'film_title', icon: <Film className="size-5" />, title: 'Film', hint: 'Mavzuga oid qisqa film yoki multfilm' })}
      </div>
      <div className="flex justify-end">
        <Button
          disabled={!dirty || !!busy}
          onClick={async () => {
            try {
              const n = await lmsApi.updateUnit(u.id, { video_url: f.video_url || null, video_title: f.video_title || null, film_url: f.film_url || null, film_title: f.film_title || null });
              setU({ ...u, ...n });
              toast.success('Saqlandi');
            } catch (e) {
              toast.error(apiError(e));
            }
          }}
        >
          Saqlash
        </Button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- settings */

function Settings({ u, setU }: Props) {
  const router = useRouter();
  const [f, setF] = useState({ code: u.code || '', title: u.title, subtitle: u.subtitle || '', theme: u.theme });
  const [del, setDel] = useState(false);
  return (
    <section className="space-y-3">
      <div className="lg-surface grid gap-3 rounded-[22px] p-4 sm:p-5">
        <div className="grid grid-cols-[96px_1fr] gap-3">
          <div className="space-y-1.5"><Label htmlFor="s-code">Raqami</Label><Input id="s-code" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} /></div>
          <div className="space-y-1.5"><Label htmlFor="s-title">Nomi</Label><Input id="s-title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
        </div>
        <div className="space-y-1.5"><Label htmlFor="s-sub">Qisqa tavsif</Label><Input id="s-sub" value={f.subtitle} onChange={(e) => setF({ ...f, subtitle: e.target.value })} /></div>
        <div className="space-y-1.5"><Label>Rang</Label><ThemePick value={f.theme} onChange={(theme) => setF({ ...f, theme })} /></div>
        <div className="flex justify-end">
          <Button
            disabled={!f.title.trim()}
            onClick={async () => {
              try {
                const n = await lmsApi.updateUnit(u.id, f);
                setU({ ...u, ...n });
                toast.success('Saqlandi');
              } catch (e) {
                toast.error(apiError(e));
              }
            }}
          >
            Saqlash
          </Button>
        </div>
      </div>

      {u.lessons.length > 0 && (
        <div className="lg-surface rounded-[22px] p-4 sm:p-5">
          <p className="font-semibold">Biriktirilgan dars kunlari</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {u.lessons.map((l) => (
              <li key={l.id}>
                <Link href={`/lms/schedule?group=${l.group_id}&month=${l.date.slice(0, 7)}`} className="inline-flex h-8 items-center rounded-full bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] px-3 text-[13px] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-ink)]">
                  {l.group_name} · {new Date(l.date).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          onClick={async () => {
            try {
              const n = await lmsApi.duplicateUnit(u.id);
              toast.success('Nusxa olindi');
              router.push(`/lms/units/${n.id}`);
            } catch (e) {
              toast.error(apiError(e));
            }
          }}
        >
          <Copy /> Nusxa olish
        </Button>
        <Button variant="outline" className="text-[var(--bad)] hover:text-[var(--bad)]" onClick={() => setDel(true)}><Trash2 /> Unitni o‘chirish</Button>
      </div>

      <Dialog open={del} onOpenChange={setDel}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>«{u.title}» o‘chirilsinmi?</DialogTitle>
            <DialogDescription>So‘zlar, mashqlar va o‘quvchilarning shu unitdagi natijalari o‘chadi. Dars kunlaridan ham olib tashlanadi. Buni qaytarib bo‘lmaydi.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDel(false)}>Bekor qilish</Button>
            <Button
              variant="destructive"
              onClick={async () => {
                try {
                  await lmsApi.deleteUnit(u.id, true);
                  toast.success('Unit o‘chirildi');
                  router.push('/lms/units');
                } catch (e) {
                  toast.error(apiError(e));
                }
              }}
            >
              O‘chirish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
