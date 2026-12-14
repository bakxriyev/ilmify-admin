'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowLeft, CalendarDays, Check, FileText, Inbox, Loader2, Paperclip, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { homeworkApi, lmsApi, type Attachment, type HwAssignment, type HwSubmission, type Lesson } from '@/services/lmsApi';
import { apiError, fileUrl } from '@/services/superApi';
import { PageHead, StatusPill } from '@/components/super/kit';
import { GroupPicker, lastGroup, useGroups } from '@/components/lms/GroupPicker';
import { cn } from '@/lib/utils';

const day = (d?: string | null) => (d ? new Date(d).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }) : '—');
const pad = (n: number) => String(n).padStart(2, '0');
const monthOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

export default function HomeworkPage() {
  return (
    <Layout>
      <Suspense fallback={<div className="p-6"><Skeleton className="h-96 rounded-[22px]" /></div>}>
        <Homework />
      </Suspense>
    </Layout>
  );
}

function Homework() {
  const router = useRouter();
  const sp = useSearchParams();
  const groups = useGroups();
  const group = Number(sp.get('group')) || lastGroup() || groups?.[0]?.id || 0;
  const openId = Number(sp.get('hw')) || 0;
  const nav = (g: number, hw?: number) => router.replace(`/homework?group=${g}${hw ? `&hw=${hw}` : ''}`, { scroll: false });

  const [list, setList] = useState<{ g: number; rows: HwAssignment[] } | null>(null);
  const [inbox, setInbox] = useState<Awaited<ReturnType<typeof homeworkApi.inbox>> | null>(null);
  const [create, setCreate] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    homeworkApi.inbox().then((x) => live && setInbox(x)).catch(() => live && setInbox([]));
    return () => {
      live = false;
    };
  }, [tick]);

  useEffect(() => {
    if (!group) return;
    let live = true;
    homeworkApi
      .byGroup(group)
      .then((rows) => live && setList({ g: group, rows }))
      .catch((e) => {
        if (!live) return;
        toast.error(apiError(e, 'Uy vazifalarini yuklab bo‘lmadi'));
        setList({ g: group, rows: [] });
      });
    return () => {
      live = false;
    };
  }, [group, tick]);

  const rows = list?.g === group ? list.rows : null;
  const back = useCallback(() => {
    router.replace(`/homework?group=${group}`, { scroll: false });
    setTick((t) => t + 1);
  }, [router, group]);

  if (openId) return <Detail id={openId} onBack={back} />;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 p-4 md:p-6">
      <PageHead
        title="Uy vazifalari"
        sub="Ustoz har bir darsga vazifa beradi: matn va fayllar. O‘quvchi matn, rasm yoki fayl bilan javob yuboradi, ustoz baholaydi."
        action={<Button onClick={() => setCreate(true)} disabled={!group}><Plus /> Vazifa berish</Button>}
      />

      {inbox && inbox.length > 0 && (
        <section className="lg-surface rounded-[22px] p-4 sm:p-5">
          <div className="mb-2 flex items-center gap-2">
            <Inbox className="size-4 text-[var(--accent-ink)]" />
            <p className="font-semibold">Tekshirish kutmoqda</p>
            <StatusPill tone="info">{inbox.length}</StatusPill>
          </div>
          <ul className="-mx-2 divide-y divide-[var(--border)]">
            {inbox.slice(0, 6).map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => nav(group, s.assignment_id)} className="flex w-full items-center gap-3 rounded-[12px] px-2 py-2.5 text-left hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)]">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium">{s.student.first_name} {s.student.last_name}</span>
                    <span className="block truncate text-[12.5px] text-[var(--muted-foreground)]">{s.group_name} · {s.assignment_title}</span>
                  </span>
                  <span className="shrink-0 text-[12.5px] tabular-nums text-[var(--faint)]">{day(s.submitted_at)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <GroupPicker groups={groups} value={group} onChange={(g) => nav(g)} />

      <ul className="lg-surface divide-y divide-[var(--border)] overflow-hidden rounded-[22px]">
        {group && rows === null && [0, 1, 2].map((i) => <li key={i} className="p-4"><Skeleton className="h-11 w-full" /></li>)}
        {rows?.length === 0 && (
          <li className="px-6 py-14 text-center">
            <FileText className="mx-auto size-8 text-[var(--faint)]" />
            <p className="mt-2 font-semibold">Bu guruhga hali vazifa berilmagan</p>
            <Button className="mt-4" onClick={() => setCreate(true)}><Plus /> Vazifa berish</Button>
          </li>
        )}
        {rows?.map((a) => {
          const s = a.stats || { submitted: 0, reviewed: 0, students: 0 };
          const pct = s.students ? Math.round((s.submitted / s.students) * 100) : 0;
          const waiting = s.submitted - s.reviewed;
          return (
            <li key={a.id}>
              <button type="button" onClick={() => nav(group, a.id)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)] sm:px-5">
                <span className="grid w-12 shrink-0 place-items-center rounded-[12px] bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] py-1.5 text-center leading-tight">
                  <span className="text-[15px] font-semibold tabular-nums">{a.lesson_date ? new Date(a.lesson_date).getDate() : '—'}</span>
                  <span className="text-[10.5px] text-[var(--faint)]">{a.lesson_date ? new Date(a.lesson_date).toLocaleDateString('uz-UZ', { month: 'short' }) : ''}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-semibold">{a.title}</span>
                  <span className="mt-1 flex items-center gap-2">
                    <span className="h-1.5 w-24 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]">
                      <span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
                    </span>
                    <span className="text-[12.5px] tabular-nums text-[var(--muted-foreground)]">{s.submitted}/{s.students} topshirdi</span>
                    {a.attachments.length > 0 && <Paperclip className="size-3.5 text-[var(--faint)]" />}
                  </span>
                </span>
                {waiting > 0 ? <StatusPill tone="info">{waiting} tekshirish</StatusPill> : s.submitted > 0 ? <StatusPill tone="ok">Tekshirildi</StatusPill> : null}
              </button>
            </li>
          );
        })}
      </ul>

      {create && group && <CreateDialog group={group} onClose={() => setCreate(false)} onCreated={(a) => { setTick((t) => t + 1); nav(group, a.id); }} />}
    </div>
  );
}

function Files({ files }: { files: Attachment[] }) {
  if (!files.length) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {files.map((f) => {
        const url = fileUrl(f.url) || '#';
        const img = f.type?.startsWith('image/');
        return (
          <li key={f.url}>
            <a href={url} target="_blank" rel="noreferrer" className="group block overflow-hidden rounded-[12px] border border-[var(--border)] hover:border-[var(--accent)]">
              {img ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={url} alt={f.name} className="h-24 w-32 object-cover" />
              ) : (
                <span className="flex h-11 max-w-[220px] items-center gap-2 px-3 text-[13px]">
                  <FileText className="size-4 shrink-0 text-[var(--accent-ink)]" />
                  <span className="truncate">{f.name}</span>
                </span>
              )}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

function Detail({ id, onBack }: { id: number; onBack: () => void }) {
  const [a, setA] = useState<HwAssignment | null>(null);
  const [review, setReview] = useState<{ sub: HwSubmission; name: string } | null>(null);
  const [del, setDel] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    homeworkApi
      .detail(id)
      .then((x) => live && setA(x))
      .catch((e) => {
        if (!live) return;
        toast.error(apiError(e, 'Vazifa topilmadi'));
        onBack();
      });
    return () => {
      live = false;
    };
  }, [id, onBack]);

  const done = a?.students?.filter((s) => s.submission).length || 0;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 p-4 md:p-6">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
        <ArrowLeft className="size-4" /> Uy vazifalari
      </button>
      {!a ? (
        <Skeleton className="h-60 rounded-[22px]" />
      ) : (
        <>
          <article className="lg-surface space-y-3 rounded-[22px] p-5">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] text-[var(--muted-foreground)]">
                  <CalendarDays className="mr-1 inline size-3.5 align-[-2px]" />{a.group_name} · dars {day(a.lesson_date)}{a.due_at && ` · muddat ${day(a.due_at)}`}{a.teacher && ` · ${a.teacher}`}
                </p>
                <h1 className="mt-1 text-[22px] font-bold leading-tight tracking-[-0.02em]">{a.title}</h1>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Vazifani o‘chirish"
                className="text-[var(--faint)] hover:text-[var(--bad)]"
                onClick={async () => {
                  try {
                    await homeworkApi.remove(a.id);
                    toast.success('O‘chirildi');
                    onBack();
                  } catch (e) {
                    setDel(apiError(e));
                  }
                }}
              >
                <Trash2 />
              </Button>
            </div>
            {a.body && <p className="whitespace-pre-wrap text-[14.5px] leading-relaxed">{a.body}</p>}
            <Files files={a.attachments} />
          </article>

          <section className="lg-surface overflow-hidden rounded-[22px]">
            <header className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3">
              <p className="font-semibold">O‘quvchilar</p>
              <span className="text-[13px] tabular-nums text-[var(--muted-foreground)]">{done} / {a.students?.length || 0} topshirdi</span>
            </header>
            <ul className="divide-y divide-[var(--border)]">
              {a.students?.map(({ student, submission: s }) => {
                const name = `${student.first_name} ${student.last_name}`;
                return (
                  <li key={student.id} className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <p className="min-w-0 flex-1 truncate text-[14px] font-medium">{name}</p>
                      {!s ? (
                        <StatusPill tone="mute">Topshirmagan</StatusPill>
                      ) : s.status === 'reviewed' ? (
                        <button type="button" onClick={() => setReview({ sub: s, name })}><StatusPill tone="ok">{s.grade}%</StatusPill></button>
                      ) : s.status === 'returned' ? (
                        <StatusPill tone="warn">Qaytarildi</StatusPill>
                      ) : (
                        <Button size="sm" onClick={() => setReview({ sub: s, name })}>Baholash</Button>
                      )}
                    </div>
                    {s && (
                      <div className="mt-2 space-y-2 rounded-[14px] bg-[color-mix(in_oklab,var(--foreground)_3.5%,transparent)] p-3">
                        {s.text && <p className="whitespace-pre-wrap text-[13.5px]">{s.text}</p>}
                        <Files files={s.attachments} />
                        {s.feedback && <p className="text-[12.5px] text-[var(--muted-foreground)]"><b>Izoh:</b> {s.feedback}</p>}
                        <p className="text-[11.5px] text-[var(--faint)]">Yuborildi {new Date(s.submitted_at).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}

      {review && (
        <ReviewDialog
          key={review.sub.id}
          sub={review.sub}
          name={review.name}
          onClose={() => setReview(null)}
          onDone={(s) => setA((x) => (x ? { ...x, students: x.students?.map((r) => (r.submission?.id === s.id ? { ...r, submission: { ...r.submission, ...s } } : r)) } : x))}
        />
      )}

      <Dialog open={!!del} onOpenChange={(v) => !v && setDel(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Vazifa o‘chirilsinmi?</DialogTitle>
            <DialogDescription>{del} O‘quvchilarning javoblari ham o‘chadi.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDel(null)}>Bekor qilish</Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (!a) return;
                try {
                  await homeworkApi.remove(a.id, true);
                  toast.success('O‘chirildi');
                  onBack();
                } catch (e) {
                  toast.error(apiError(e));
                }
              }}
            >
              Javoblari bilan o‘chirish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ReviewDialog({ sub, name, onClose, onDone }: { sub: HwSubmission; name: string; onClose: () => void; onDone: (s: HwSubmission) => void }) {
  const [grade, setGrade] = useState(sub.grade ?? 100);
  const [feedback, setFeedback] = useState(sub.feedback || '');
  const [busy, setBusy] = useState<'reviewed' | 'returned' | null>(null);
  const send = async (status: 'reviewed' | 'returned') => {
    setBusy(status);
    try {
      onDone(await homeworkApi.review(sub.id, { status, grade: status === 'reviewed' ? grade : undefined, feedback: feedback.trim() || undefined }));
      toast.success(status === 'reviewed' ? 'Baholandi' : 'Qayta ishlashga qaytarildi');
      onClose();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(null);
    }
  };
  const QUICK = [100, 90, 75, 60, 40];
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{name}</DialogTitle>
          <DialogDescription>Baho foizda. Coin tizimi yoqilgan bo‘lsa, o‘quvchi bahoga mos coin oladi.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <Label htmlFor="rv-g">Baho</Label>
              <span className="text-[28px] font-bold tabular-nums tracking-[-0.02em]">{grade}%</span>
            </div>
            <input id="rv-g" type="range" min={0} max={100} step={5} value={grade} onChange={(e) => setGrade(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
            <div className="flex gap-1.5">
              {QUICK.map((q) => (
                <button key={q} type="button" onClick={() => setGrade(q)} className={cn('h-8 flex-1 rounded-[9px] text-[13px] font-semibold tabular-nums transition-colors', grade === q ? 'bg-[var(--foreground)] text-[var(--background)]' : 'bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]')}>{q}</button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rv-f">Izoh</Label>
            <Textarea id="rv-f" rows={3} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Qaytarsangiz, sababini yozing" />
          </div>
        </div>
        <DialogFooter className="flex-row gap-2">
          <Button variant="outline" className="mr-auto" disabled={!!busy || !feedback.trim()} onClick={() => send('returned')} title={!feedback.trim() ? 'Avval izoh yozing' : undefined}>
            {busy === 'returned' ? <Loader2 className="animate-spin" /> : <RotateCcw />} Qaytarish
          </Button>
          <Button disabled={!!busy} onClick={() => send('reviewed')}>{busy === 'reviewed' ? <Loader2 className="animate-spin" /> : <Check />} Baholash</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CreateDialog({ group, onClose, onCreated }: { group: number; onClose: () => void; onCreated: (a: HwAssignment) => void }) {
  const [lessons, setLessons] = useState<Lesson[] | null>(null);
  const [lesson, setLesson] = useState(0);
  const [f, setF] = useState({ title: '', body: '', due_at: '' });
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    const now = new Date();
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    Promise.all([prev, now, next].map((d) => lmsApi.schedule(group, monthOf(d))))
      .then((ms) => {
        if (!live) return;
        const all = ms.flatMap((m) => m.lessons).filter((l) => l.day_type !== 'holiday');
        setLessons(all);
        const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
        const past = all.filter((l) => l.date <= today);
        setLesson((past[past.length - 1] || all[0])?.id || 0);
      })
      .catch((e) => {
        if (!live) return;
        toast.error(apiError(e));
        setLessons([]);
      });
    return () => {
      live = false;
    };
  }, [group]);

  const size = useMemo(() => files.reduce((n, x) => n + x.size, 0), [files]);

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Vazifa berish</DialogTitle>
          <DialogDescription>O‘quvchilar ilovada darhol ko‘radi.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="hw-l">Dars kuni</Label>
            <select id="hw-l" value={lesson} onChange={(e) => setLesson(Number(e.target.value))} disabled={!lessons} className="h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--card)] px-3 text-[14px]">
              {!lessons && <option>Yuklanmoqda…</option>}
              {lessons?.length === 0 && <option value={0}>Dars kuni yo‘q</option>}
              {lessons?.map((l) => (
                <option key={l.id} value={l.id}>{new Date(`${l.date}T00:00:00`).toLocaleDateString('uz-UZ', { weekday: 'short', day: 'numeric', month: 'long' })}{l.start_time ? ` · ${l.start_time}` : ''}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5"><Label htmlFor="hw-t">Sarlavha</Label><Input id="hw-t" autoFocus value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Workbook p.24, 1–5 mashqlar" /></div>
          <div className="space-y-1.5"><Label htmlFor="hw-b">Topshiriq</Label><Textarea id="hw-b" rows={4} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} placeholder="Nima qilish kerakligini yozing" /></div>
          <div className="space-y-1.5"><Label htmlFor="hw-d">Muddat</Label><Input id="hw-d" type="date" value={f.due_at} onChange={(e) => setF({ ...f, due_at: e.target.value })} /></div>
          <div className="space-y-1.5">
            <Label>Fayllar</Label>
            {files.length > 0 && (
              <ul className="space-y-1">
                {files.map((x, i) => (
                  <li key={i} className="flex items-center gap-2 rounded-[10px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-3 py-1.5 text-[13px]">
                    <Paperclip className="size-3.5 shrink-0 text-[var(--faint)]" />
                    <span className="min-w-0 flex-1 truncate">{x.name}</span>
                    <button type="button" aria-label="Faylni olib tashlash" onClick={() => setFiles(files.filter((_, j) => j !== i))} className="text-[var(--faint)] hover:text-[var(--bad)]"><X className="size-3.5" /></button>
                  </li>
                ))}
              </ul>
            )}
            {files.length < 6 && (
              <label className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-dashed border-[var(--border-strong)] text-[13px] text-[var(--muted-foreground)] hover:border-[var(--accent)] hover:text-[var(--accent-ink)]">
                <Paperclip className="size-4" /> PDF, Word, rasm yoki audio · 25 MB gacha
                <input type="file" multiple className="sr-only" onChange={(e) => setFiles([...files, ...Array.from(e.target.files || [])].slice(0, 6))} />
              </label>
            )}
            {size > 25 * 1024 * 1024 && <p className="text-[12.5px] text-[var(--bad)]">Bitta fayl 25 MB dan oshmasin</p>}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button
            disabled={!lesson || !f.title.trim() || busy}
            onClick={async () => {
              setBusy(true);
              try {
                const a = await homeworkApi.create({ lesson_id: lesson, title: f.title.trim(), body: f.body.trim(), due_at: f.due_at || undefined, files });
                toast.success('Vazifa berildi');
                onCreated(a);
                onClose();
              } catch (e) {
                toast.error(apiError(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <Loader2 className="animate-spin" />} Berish
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
