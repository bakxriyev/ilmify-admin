'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Check, Copy, Globe2, Loader2, Plus, Trash2 } from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { MockNav } from '@/components/mock/MockNav';
import { mockApi, type MockTestRow } from '@/services/mockApi';
import { apiError } from '@/services/superApi';
import { cn } from '@/lib/utils';

export default function MockTestsPage() {
  const router = useRouter();
  const [rows, setRows] = useState<MockTestRow[] | null>(null);
  const [create, setCreate] = useState(false);
  const load = () => mockApi.tests().then(setRows, (e) => toast.error(apiError(e)));
  useEffect(() => {
    load();
  }, []);

  const copy = async (t: MockTestRow) => {
    try {
      const r = await mockApi.copyTest(t.id);
      toast.success('Nusxa olindi');
      router.push(`/mock/tests/${r.id}`);
    } catch (e) {
      toast.error(apiError(e));
    }
  };
  const remove = async (t: MockTestRow) => {
    if (!confirm(`«${t.title}» o‘chirilsinmi?`)) return;
    try {
      await mockApi.deleteTest(t.id);
      load();
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  const own = rows?.filter((r) => !r.shared) || [];
  const shared = rows?.filter((r) => r.shared) || [];

  return (
    <Layout>
      <div className="mx-auto w-full max-w-5xl space-y-5 p-4 md:p-6">
        <MockNav title="Testlar bazasi">
          <Button onClick={() => setCreate(true)}><Plus /> Yangi test</Button>
        </MockNav>

        {!rows ? (
          <div className="space-y-3">{[0, 1].map((i) => <Skeleton key={i} className="h-24 rounded-[22px]" />)}</div>
        ) : (
          <>
            {own.length === 0 && (
              <div className="lg-surface rounded-[22px] px-6 py-12 text-center">
                <p className="font-semibold">Markazingizda hali test yo‘q</p>
                <p className="mx-auto mt-1 max-w-md text-sm text-[var(--muted-foreground)]">Test — to‘liq IELTS Academic varianti: listening 4 qism (40 savol), reading 3 matn (40 savol) va writing 2 task. Yangisini yarating yoki umumiy bazadan nusxa oling.</p>
                <Button className="mt-4" onClick={() => setCreate(true)}><Plus /> Test yaratish</Button>
              </div>
            )}
            <TestList rows={own} onCopy={copy} onDelete={remove} />
            {shared.length > 0 && (
              <section className="space-y-2">
                <h2 className="flex items-center gap-2 pt-2 text-[15px] font-semibold"><Globe2 className="size-4 text-[var(--muted-foreground)]" /> Umumiy baza</h2>
                <p className="text-[13px] text-[var(--muted-foreground)]">Ilmify tomonidan tayyorlangan testlar. Mock kunida to‘g‘ridan-to‘g‘ri ishlatish yoki nusxa olib o‘zgartirish mumkin.</p>
                <TestList rows={shared} onCopy={copy} />
              </section>
            )}
          </>
        )}
      </div>
      <CreateDialog open={create} onClose={() => setCreate(false)} onCreated={(id) => router.push(`/mock/tests/${id}`)} />
    </Layout>
  );
}

function TestList({ rows, onCopy, onDelete }: { rows: MockTestRow[]; onCopy: (t: MockTestRow) => void; onDelete?: (t: MockTestRow) => void }) {
  return (
    <ul className="space-y-2.5">
      {rows.map((t) => (
        <li key={t.id} className="lg-surface group flex flex-wrap items-center gap-4 rounded-[20px] p-4 sm:flex-nowrap sm:px-5">
          <Link href={`/mock/tests/${t.id}`} className="min-w-0 flex-1">
            <p className="truncate text-[15.5px] font-semibold">{t.title}</p>
            <p className="mt-0.5 truncate text-[12.5px] text-[var(--muted-foreground)]">{t.description || 'IELTS Academic'}</p>
          </Link>
          <div className="flex items-center gap-4 text-[12.5px] tabular-nums">
            <Meter label="L" have={t.listening_questions} need={40} />
            <Meter label="R" have={t.reading_questions} need={40} />
            <Meter label="W" have={t.writing_tasks} need={2} />
          </div>
          <span className={cn('rounded-full px-2.5 py-1 text-[12px] font-semibold', t.ready ? 'bg-[color-mix(in_oklab,var(--ok)_12%,transparent)] text-[var(--ok)]' : 'bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[var(--muted-foreground)]')}>
            {t.ready ? 'Tayyor' : 'To‘liq emas'}
          </span>
          <div className="flex items-center">
            <button type="button" onClick={() => onCopy(t)} title="Nusxa olish" aria-label="Nusxa olish" className="grid size-8 place-items-center rounded-[9px] text-[var(--faint)] hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] hover:text-[var(--foreground)]"><Copy className="size-[15px]" /></button>
            {onDelete && (
              <button type="button" onClick={() => onDelete(t)} title="O‘chirish" aria-label="O‘chirish" className="grid size-8 place-items-center rounded-[9px] text-[var(--faint)] hover:bg-[color-mix(in_oklab,var(--bad)_10%,transparent)] hover:text-[var(--bad)]"><Trash2 className="size-[15px]" /></button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Meter({ label, have, need }: { label: string; have: number; need: number }) {
  return (
    <span className={cn('inline-flex items-center gap-1', have === need ? 'text-[var(--ok)]' : 'text-[var(--muted-foreground)]')}>
      <b className="font-semibold">{label}</b> {have}/{need}
      {have === need && <Check className="size-3.5" />}
    </span>
  );
}

function CreateDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: number) => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const t = await mockApi.createTest({ title, description });
      onCreated(t.id);
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Yangi IELTS test</DialogTitle>
          <DialogDescription>Listening 4 qism, reading 3 matn va writing 2 task avtomatik yaratiladi. Keyin savollarni qo‘shasiz.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="mt-title">Nomi</Label>
            <Input id="mt-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Practice Test 5 (Academic)" autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mt-desc">Izoh</Label>
            <Textarea id="mt-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ixtiyoriy" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button onClick={save} disabled={busy || !title.trim()}>{busy ? <Loader2 className="animate-spin" /> : <Plus />} Yaratish</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
