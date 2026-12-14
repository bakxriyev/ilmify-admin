'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Check, Loader2, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PageHead } from '@/components/super/kit';
import { mockApi, type MockTestRow } from '@/services/mockApi';
import { apiError } from '@/services/superApi';
import { cn } from '@/lib/utils';

/** The shared IELTS question bank every center can use or copy. */
export default function SuperMockBank() {
  const router = useRouter();
  const [rows, setRows] = useState<MockTestRow[] | null>(null);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => mockApi.tests().then(setRows, (e) => toast.error(apiError(e)));
  useEffect(() => {
    load();
  }, []);

  const create = async () => {
    setBusy(true);
    try {
      const t = await mockApi.createTest({ title, description, shared: true });
      router.push(`/super-admin/mock/${t.id}`);
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };
  const remove = async (t: MockTestRow) => {
    if (!confirm(`«${t.title}» umumiy bazadan o‘chirilsinmi?`)) return;
    try {
      await mockApi.deleteTest(t.id);
      load();
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  return (
    <div className="space-y-5">
      <PageHead title="IELTS savollar bazasi" sub="Bu yerdagi testlar barcha markazlarga ko‘rinadi: ular mock kunida ishlatadi yoki nusxa olib o‘zgartiradi." action={<Button onClick={() => setOpen(true)}><Plus /> Yangi test</Button>} />
      {!rows ? (
        <Skeleton className="h-24 rounded-[22px]" />
      ) : rows.length === 0 ? (
        <div className="lg-surface rounded-[22px] px-6 py-12 text-center">
          <p className="font-semibold">Umumiy bazada test yo‘q</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--muted-foreground)]">To‘liq IELTS Academic variantlarini shu yerda yarating.</p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((t) => (
            <li key={t.id} className="lg-surface flex flex-wrap items-center gap-4 rounded-[20px] p-4 sm:flex-nowrap sm:px-5">
              <Link href={`/super-admin/mock/${t.id}`} className="min-w-0 flex-1">
                <p className="truncate text-[15.5px] font-semibold">{t.title}</p>
                <p className="mt-0.5 truncate text-[12.5px] text-[var(--muted-foreground)] tabular-nums">L {t.listening_questions}/40 · R {t.reading_questions}/40 · W {t.writing_tasks}/2</p>
              </Link>
              <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold', t.ready ? 'bg-[color-mix(in_oklab,var(--ok)_12%,transparent)] text-[var(--ok)]' : 'bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[var(--muted-foreground)]')}>
                {t.ready && <Check className="size-3.5" />}{t.ready ? 'Tayyor' : 'To‘liq emas'}
              </span>
              <button type="button" onClick={() => remove(t)} aria-label="O‘chirish" title="O‘chirish" className="grid size-8 place-items-center rounded-[9px] text-[var(--faint)] hover:bg-[color-mix(in_oklab,var(--bad)_10%,transparent)] hover:text-[var(--bad)]"><Trash2 className="size-[15px]" /></button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Umumiy bazaga test</DialogTitle>
            <DialogDescription>Bo‘limlar avtomatik yaratiladi: listening 4, reading 3, writing 2.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="sm-title">Nomi</Label>
              <Input id="sm-title" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sm-desc">Izoh</Label>
              <Textarea id="sm-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Bekor qilish</Button>
            <Button onClick={create} disabled={busy || !title.trim()}>{busy ? <Loader2 className="animate-spin" /> : <Plus />} Yaratish</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
