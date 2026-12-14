'use client';

// IELTS test editor: parts, media, writing tasks and question groups.

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowDown, ArrowLeft, ArrowUp, Copy, FileAudio, Headphones, ImagePlus, Loader2, Lock, NotebookPen, Pencil, Plus, Save, Timer, Trash2, X, BookOpenText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { mockApi, type MockGroup, type MockPart, type MockSkill, type MockTest } from '@/services/mockApi';
import { apiError, fileUrl } from '@/services/superApi';
import { GroupEditor, typeMeta } from './GroupEditor';
import { cn } from '@/lib/utils';

const TABS: { key: MockSkill; label: string; icon: typeof Headphones }[] = [
  { key: 'listening', label: 'Listening', icon: Headphones },
  { key: 'reading', label: 'Reading', icon: BookOpenText },
  { key: 'writing', label: 'Writing', icon: NotebookPen },
];

/** The test editor, shared by the center panel and the super admin panel (shared bank). */
export function TestEditor({ id, base }: { id: number; base: string }) {
  const router = useRouter();
  const [t, setT] = useState<MockTest | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<MockSkill>('listening');
  const [editor, setEditor] = useState<{ part: MockPart; group: MockGroup | null; first: number; key: number } | null>(null);

  const load = useCallback(() => {
    mockApi.test(id).then(setT, (e) => {
      toast.error(apiError(e, 'Test topilmadi'));
      setFailed(true);
    });
  }, [id]);
  useEffect(load, [load]);

  const copy = async () => {
    try {
      const r = await mockApi.copyTest(id);
      toast.success('Nusxa olindi');
      router.push(`${base}/${r.id}`);
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  const wDone = t?.parts.filter((p) => p.skill === 'writing' && p.instructions.trim()).length ?? 0;
  const progress = t ? [
    { k: 'listening' as const, have: t.totals.listening, need: 40 },
    { k: 'reading' as const, have: t.totals.reading, need: 40 },
    { k: 'writing' as const, have: wDone, need: 2 },
  ] : [];

  return (
    <>
      <div className="mx-auto w-full max-w-5xl space-y-5 p-4 md:p-6">
        <Link href={base} className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
          <ArrowLeft className="size-4" /> Testlar bazasi
        </Link>

        {!t ? (
          failed ? <p className="text-sm text-[var(--muted-foreground)]">Test topilmadi.</p> : <Skeleton className="h-40 rounded-[24px]" />
        ) : (
          <>
            <header className="lg-surface rounded-[24px] p-5 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-[var(--muted-foreground)]">{t.shared ? 'Umumiy baza · IELTS Academic' : 'IELTS Academic'}</p>
                  <h1 className="mt-0.5 text-[26px] font-bold leading-tight tracking-[-0.025em]">{t.title}</h1>
                  {t.description && <p className="mt-1 max-w-2xl text-[14px] text-[var(--muted-foreground)]">{t.description}</p>}
                </div>
                <TimingButton t={t} onSaved={setT} />
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {progress.map((p) => (
                  <div key={p.k}>
                    <div className="flex items-baseline justify-between text-[13px]">
                      <span className="font-medium">{TABS.find((x) => x.key === p.k)!.label}</span>
                      <span className={cn('tabular-nums', p.have === p.need ? 'text-[var(--ok)]' : 'text-[var(--muted-foreground)]')}>{p.have}/{p.need}{p.k === 'writing' ? ' task' : ' savol'}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]">
                      <div className={cn('h-full rounded-full transition-[width] duration-500', p.have === p.need ? 'bg-[var(--ok)]' : 'bg-[var(--accent)]')} style={{ width: `${Math.min(100, (p.have / p.need) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              {t.locked && (
                <div className="mt-5 flex flex-wrap items-center gap-3 rounded-[14px] bg-[color-mix(in_oklab,var(--warn)_10%,transparent)] px-4 py-3 text-[13.5px]">
                  <Lock className="size-4 shrink-0 text-[var(--warn)]" />
                  <p className="min-w-0 flex-1">{t.shared ? 'Bu test umumiy bazada. O‘zgartirish uchun markazingizga nusxa oling.' : 'Bu test imtihonda ishlatilgan, natijalar buzilmasligi uchun o‘zgartirib bo‘lmaydi.'}</p>
                  <Button size="sm" variant="outline" onClick={copy}><Copy /> Nusxa olish</Button>
                </div>
              )}
            </header>

            <nav role="tablist" aria-label="Test bo‘limlari" className="lg-chrome sticky top-2 z-10 flex gap-0.5 rounded-[14px] p-1">
              {TABS.map((x) => (
                <button key={x.key} role="tab" aria-selected={tab === x.key} onClick={() => setTab(x.key)} className={cn('flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[10px] px-2 text-[13.5px] font-medium transition-colors', tab === x.key ? 'lg-lens text-[var(--foreground)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]')}>
                  <x.icon className="size-4" /> {x.label}
                </button>
              ))}
            </nav>

            <div className="space-y-4">
              {t.parts.filter((p) => p.skill === tab).map((p, i, all) => (
                <PartCard
                  key={p.id}
                  p={p}
                  start={1 + all.slice(0, i).reduce((n, x) => n + x.groups.reduce((m, g) => m + g.count, 0), 0)}
                  locked={t.locked}
                  onChanged={load}
                  onEdit={(group, first) => setEditor({ part: p, group, first, key: Date.now() })}
                />
              ))}
            </div>
          </>
        )}
      </div>
      {editor && (
        <GroupEditor
          key={editor.key}
          open
          skill={editor.part.skill}
          partId={editor.part.id}
          group={editor.group}
          firstNumber={editor.first}
          onClose={() => setEditor(null)}
          onSaved={load}
        />
      )}
    </>
  );
}

function TimingButton({ t, onSaved }: { t: MockTest; onSaved: (t: MockTest) => void }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ listening_minutes: t.listening_minutes, review_minutes: t.review_minutes, reading_minutes: t.reading_minutes, writing_minutes: t.writing_minutes });
  const [busy, setBusy] = useState(false);
  const total = v.listening_minutes + v.review_minutes + v.reading_minutes + v.writing_minutes;
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="lg-control flex shrink-0 items-center gap-2 self-start rounded-[12px] px-3 py-2 text-left text-[13px]">
        <Timer className="size-4 text-[var(--muted-foreground)]" />
        <span className="tabular-nums">L {t.listening_minutes}+{t.review_minutes} · R {t.reading_minutes} · W {t.writing_minutes} daq</span>
      </button>
    );
  const field = (k: keyof typeof v, label: string) => (
    <label className="space-y-1 text-[12.5px] font-medium text-[var(--muted-foreground)]">
      {label}
      <Input type="number" min={0} max={180} value={v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} className="h-9 w-24 tabular-nums" />
    </label>
  );
  return (
    <div className="w-full space-y-3 rounded-[16px] border border-[var(--border)] p-4 sm:w-auto">
      <div className="flex flex-wrap gap-3">
        {field('listening_minutes', 'Listening')}
        {field('review_minutes', 'Tekshirish')}
        {field('reading_minutes', 'Reading')}
        {field('writing_minutes', 'Writing')}
      </div>
      <p className="text-[12.5px] text-[var(--muted-foreground)] tabular-nums">Jami {total} daqiqa. IELTS standarti: 30 + 2, 60, 60.</p>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => setOpen(false)}>Bekor qilish</Button>
        <Button size="sm" disabled={busy} onClick={async () => {
          setBusy(true);
          try {
            onSaved(await mockApi.updateTest(t.id, v));
            setOpen(false);
            toast.success('Vaqtlar saqlandi');
          } catch (e) { toast.error(apiError(e)); } finally { setBusy(false); }
        }}>{busy ? <Loader2 className="animate-spin" /> : <Save />} Saqlash</Button>
      </div>
    </div>
  );
}

function PartCard({ p, start, locked, onChanged, onEdit }: { p: MockPart; start: number; locked: boolean; onChanged: () => void; onEdit: (g: MockGroup | null, first: number) => void }) {
  const [f, setF] = useState({ title: p.title, instructions: p.instructions, passage: p.passage, audio: p.audio || '', image: p.image || '', min_words: p.min_words });
  const [busy, setBusy] = useState(false);
  const dirty = f.title !== p.title || f.instructions !== p.instructions || f.passage !== p.passage || f.audio !== (p.audio || '') || f.image !== (p.image || '') || f.min_words !== p.min_words;
  const count = p.groups.reduce((n, g) => n + g.count, 0);
  const first = p.groups.length ? p.groups[0].from : null;
  const nextFrom = start + count;
  const label = p.skill === 'listening' ? `Part ${p.part}` : p.skill === 'reading' ? `Passage ${p.part}` : `Task ${p.part}`;

  const save = async () => {
    setBusy(true);
    try {
      await mockApi.updatePart(p.id, { ...f, audio: f.audio || null, image: f.image || null });
      toast.success(`${label} saqlandi`);
      onChanged();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };
  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      onChanged();
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  return (
    <article className="lg-surface overflow-hidden rounded-[22px]">
      <header className="flex items-center gap-3 px-4 pb-1 pt-4 sm:px-5">
        <span className="grid h-8 min-w-8 place-items-center rounded-[10px] bg-[var(--accent-soft)] px-2 text-[13px] font-semibold text-[var(--accent-ink)]">{p.part}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-semibold leading-tight">{label}{p.title && p.skill === 'reading' ? ` · ${p.title}` : ''}</p>
          <p className="mt-0.5 text-[12.5px] text-[var(--muted-foreground)] tabular-nums">
            {p.skill === 'writing' ? `kamida ${p.min_words} so‘z` : count ? `${count} savol · ${first}–${first! + count - 1}` : 'Savol yo‘q'}
            {p.skill === 'listening' && (p.audio ? ' · audio bor' : ' · audio yo‘q')}
          </p>
        </div>
      </header>

      <fieldset disabled={locked} className="space-y-3 px-4 py-3 sm:px-5">
        {p.skill === 'listening' && (
          <AudioField value={f.audio} onChange={(audio) => setF({ ...f, audio })} />
        )}
        {p.skill === 'reading' && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor={`pt-${p.id}`}>Matn sarlavhasi</Label>
              <Input id={`pt-${p.id}`} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="The bicycle: two centuries of change" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`pp-${p.id}`}>Matn (passage)</Label>
              <Textarea id={`pp-${p.id}`} rows={8} value={f.passage} onChange={(e) => setF({ ...f, passage: e.target.value })} placeholder={'Paragraflarni bo‘sh qator bilan ajrating.\nHeadings savoli uchun paragraf boshiga harf qo‘ying: «A  For centuries…»'} />
              <p className="text-[12px] text-[var(--faint)] tabular-nums">{f.passage.trim() ? f.passage.trim().split(/\s+/).length : 0} so‘z</p>
            </div>
          </>
        )}
        {p.skill === 'writing' ? (
          <>
            <div className="space-y-1.5">
              <Label htmlFor={`pw-${p.id}`}>Topshiriq matni</Label>
              <Textarea id={`pw-${p.id}`} rows={7} value={f.instructions} onChange={(e) => setF({ ...f, instructions: e.target.value })} placeholder={p.part === 1 ? 'The chart below shows… Summarise the information… Write at least 150 words.' : 'Some people believe… Discuss both views and give your own opinion. Write at least 250 words.'} />
            </div>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <ImageField value={f.image} onChange={(image) => setF({ ...f, image })} label={p.part === 1 ? 'Grafik / diagramma rasmi' : 'Rasm (ixtiyoriy)'} />
              <label className="space-y-1.5 text-[13px] font-medium">
                Kamida so‘z
                <Input type="number" min={0} value={f.min_words} onChange={(e) => setF({ ...f, min_words: Number(e.target.value) })} className="h-9 w-28 tabular-nums" />
              </label>
            </div>
          </>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor={`pi-${p.id}`}>Bo‘lim ko‘rsatmasi</Label>
            <Input id={`pi-${p.id}`} value={f.instructions} onChange={(e) => setF({ ...f, instructions: e.target.value })} placeholder={p.skill === 'reading' ? 'You should spend about 20 minutes on Questions 1–13…' : `Questions ${first ?? ''}…`} />
          </div>
        )}
        {dirty && !locked && (
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setF({ title: p.title, instructions: p.instructions, passage: p.passage, audio: p.audio || '', image: p.image || '', min_words: p.min_words })}>Bekor qilish</Button>
            <Button size="sm" onClick={save} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Save />} Saqlash</Button>
          </div>
        )}
      </fieldset>

      {p.skill !== 'writing' && (
        <ul className="space-y-1 border-t border-[var(--border)] px-2 py-2 sm:px-3">
          {p.groups.map((g, i) => {
            const m = typeMeta(g.type);
            return (
              <li key={g.id} className="group flex items-center gap-3 rounded-[14px] px-2 py-2 hover:bg-[color-mix(in_oklab,var(--foreground)_3.5%,transparent)]">
                <button type="button" disabled={locked} onClick={() => onEdit(g, g.from)} className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default">
                  <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-[var(--accent-soft)] text-[var(--accent-ink)]"><m.icon className="size-[18px]" /></span>
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-medium tabular-nums">Questions {g.from}{g.count > 1 ? `–${g.from + g.count - 1}` : ''} · {m.label}</span>
                    <span className="block truncate text-[12.5px] text-[var(--muted-foreground)]">{g.instructions || m.hint}</span>
                  </span>
                </button>
                {!locked && (
                  <div className="flex shrink-0 items-center opacity-60 transition-opacity group-hover:opacity-100 max-md:opacity-100">
                    <IconBtn label="Yuqoriga" disabled={i === 0} onClick={() => act(() => mockApi.moveGroup(g.id, -1))}><ArrowUp /></IconBtn>
                    <IconBtn label="Pastga" disabled={i === p.groups.length - 1} onClick={() => act(() => mockApi.moveGroup(g.id, 1))}><ArrowDown /></IconBtn>
                    <IconBtn label="Tahrirlash" onClick={() => onEdit(g, g.from)}><Pencil /></IconBtn>
                    <IconBtn label="O‘chirish" danger onClick={() => confirm('Savollar guruhi o‘chirilsinmi?') && act(() => mockApi.deleteGroup(g.id))}><Trash2 /></IconBtn>
                  </div>
                )}
              </li>
            );
          })}
          {!locked && (
            <li>
              <button type="button" onClick={() => onEdit(null, nextFrom)} className="flex h-11 w-full items-center gap-2 rounded-[14px] px-3 text-[13.5px] font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-soft)]">
                <Plus className="size-4" /> Savollar qo‘shish
              </button>
            </li>
          )}
        </ul>
      )}
    </article>
  );
}

function IconBtn({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className={cn('grid size-8 place-items-center rounded-[9px] text-[var(--faint)] transition-colors disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-[15px]', danger ? 'hover:bg-[color-mix(in_oklab,var(--bad)_10%,transparent)] hover:text-[var(--bad)]' : 'hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] hover:text-[var(--foreground)]')}>
      {children}
    </button>
  );
}

function useUpload(onChange: (v: string) => void) {
  const [busy, setBusy] = useState(false);
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      onChange((await mockApi.upload(file)).url);
    } catch (err) {
      toast.error(apiError(err, 'Fayl yuklanmadi'));
    } finally {
      setBusy(false);
    }
  };
  return { busy, onFile };
}

function AudioField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { busy, onFile } = useUpload(onChange);
  const url = fileUrl(value);
  return (
    <div className="space-y-1.5">
      <Label>Audio (bu qism uchun)</Label>
      {url ? (
        <div className="flex items-center gap-2 rounded-[12px] border border-[var(--border)] p-1.5">
          <audio src={url} controls className="h-10 min-w-0 flex-1" />
          <button type="button" onClick={() => onChange('')} aria-label="Audioni olib tashlash" className="grid size-8 place-items-center rounded-[8px] text-[var(--faint)] hover:text-[var(--bad)]"><X className="size-4" /></button>
        </div>
      ) : (
        <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-dashed border-[var(--border-strong)] text-[13px] text-[var(--muted-foreground)] hover:border-[var(--accent)] hover:text-[var(--accent-ink)]">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <FileAudio className="size-4" />} {busy ? 'Yuklanmoqda…' : 'MP3 yuklash'}
          <input type="file" className="sr-only" accept="audio/*" onChange={onFile} />
        </label>
      )}
      <p className="text-[12px] text-[var(--faint)]">Imtihonda qismlar ketma-ket, bir marta, avtomatik eshittiriladi.</p>
    </div>
  );
}

function ImageField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const { busy, onFile } = useUpload(onChange);
  const url = fileUrl(value);
  return (
    <div className="min-w-0 space-y-1.5">
      <Label>{label}</Label>
      {url ? (
        <div className="relative overflow-hidden rounded-[12px] border border-[var(--border)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" className="max-h-56 w-full object-contain" />
          <button type="button" onClick={() => onChange('')} aria-label="Rasmni olib tashlash" className="lg-control absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full"><X className="size-3.5" /></button>
        </div>
      ) : (
        <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-dashed border-[var(--border-strong)] text-[13px] text-[var(--muted-foreground)] hover:border-[var(--accent)] hover:text-[var(--accent-ink)]">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} {busy ? 'Yuklanmoqda…' : 'Rasm yuklash'}
          <input type="file" className="sr-only" accept="image/png,image/jpeg,image/webp" onChange={onFile} />
        </label>
      )}
    </div>
  );
}
