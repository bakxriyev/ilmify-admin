'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fromLocalInput, mockApi, toLocalInput, type MockSession, type MockTestRow } from '@/services/mockApi';
import { apiError } from '@/services/superApi';

/** Creates or edits one exam day: test, start, number of CD computers, price, result date. */
export function SessionDialog({ open, session, onClose, onSaved }: { open: boolean; session: MockSession | null; onClose: () => void; onSaved: (id: number) => void }) {
  const started = !!session?.started_at;
  const [tests, setTests] = useState<MockTestRow[]>([]);
  const [f, setF] = useState(() => ({
    test_id: session?.test_id ?? 0,
    title: session?.title ?? '',
    starts_at: toLocalInput(session?.starts_at),
    seats: session?.seats ?? 20,
    price: session?.price ?? 0,
    outsiders: session?.outsiders ?? false,
    is_active: session?.is_active ?? true,
    results_at: toLocalInput(session?.results_at),
  }));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    mockApi.tests().then((t) => {
      setTests(t);
      setF((x) => (x.test_id ? x : { ...x, test_id: t.find((y) => y.ready)?.id ?? 0 }));
    }, () => {});
  }, [open]);

  const save = async () => {
    setBusy(true);
    try {
      const body = {
        ...(started ? {} : { test_id: f.test_id, title: f.title.trim(), starts_at: fromLocalInput(f.starts_at) ?? undefined, seats: f.seats, outsiders: f.outsiders }),
        price: f.price,
        is_active: f.is_active,
        results_at: fromLocalInput(f.results_at),
      } as Partial<MockSession>;
      const s = session ? await mockApi.updateSession(session.id, body) : await mockApi.createSession(body);
      toast.success(session ? 'Saqlandi' : 'Mock kuni yaratildi');
      onSaved(s.id);
      onClose();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{session ? 'Mock kunini tahrirlash' : 'Yangi mock kuni'}</DialogTitle>
          <DialogDescription>Nomzodlar shu kun va vaqtga yoziladi. Imtihonni siz boshlaysiz: barcha kompyuterlarda bir vaqtda boshlanadi.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="ms-test">Test</Label>
            <select id="ms-test" disabled={started} value={f.test_id} onChange={(e) => setF({ ...f, test_id: Number(e.target.value) })} className="h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--card)] px-3 text-[14px] disabled:opacity-60">
              <option value={0} disabled>Testni tanlang</option>
              {tests.map((t) => (
                <option key={t.id} value={t.id} disabled={!t.ready}>
                  {t.title}{t.shared ? ' · umumiy' : ''}{t.ready ? '' : ' (to‘liq emas)'}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="ms-title">Nomi</Label>
            <Input id="ms-title" disabled={started} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Masalan, Shanba CD mock" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ms-at">Sana va vaqt</Label>
            <Input id="ms-at" type="datetime-local" disabled={started} value={f.starts_at} onChange={(e) => setF({ ...f, starts_at: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ms-seats">CD kompyuterlar soni</Label>
            <Input id="ms-seats" type="number" min={1} disabled={started} value={f.seats} onChange={(e) => setF({ ...f, seats: Number(e.target.value) })} className="tabular-nums" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ms-price">Narx (so‘m)</Label>
            <Input id="ms-price" type="number" min={0} step={1000} value={f.price} onChange={(e) => setF({ ...f, price: Number(e.target.value) })} className="tabular-nums" />
            <p className="text-[12px] text-[var(--faint)]">0 — bepul. Pullik mockda kassada to‘lov belgilanmaguncha ruxsat berilmaydi.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ms-res">Natija e’lon qilinadi</Label>
            <Input id="ms-res" type="datetime-local" value={f.results_at} onChange={(e) => setF({ ...f, results_at: e.target.value })} />
            <p className="text-[12px] text-[var(--faint)]">Shu vaqtda writing va speaking baholangan nomzodlarga natija yuboriladi.</p>
          </div>
          <label className="flex items-center gap-2 text-[13.5px] sm:col-span-2">
            <Switch checked={f.outsiders} disabled={started} onCheckedChange={(v) => setF({ ...f, outsiders: v })} /> Tashqaridan kelganlar ham yozila oladi
          </label>
          <label className="flex items-center gap-2 text-[13.5px] sm:col-span-2">
            <Switch checked={f.is_active} onCheckedChange={(v) => setF({ ...f, is_active: v })} /> Faol (o‘quvchilarga ko‘rinadi)
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button onClick={save} disabled={busy || (!started && (!f.test_id || !f.starts_at))}>{busy ? <Loader2 className="animate-spin" /> : <Check />} Saqlash</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
