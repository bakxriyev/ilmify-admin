'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormField, PasswordInput, PhoneInput, makePassword, phoneDigits, phoneFull } from '@/components/people/form';
import { parentsApi, type Parent } from '@/services/parentsApi';

type ParentLike = Pick<Parent, 'id' | 'first_name' | 'last_name' | 'phone_number'> & { phone_number2?: string | null };

const message = (e: any, fallback: string) => { // eslint-disable-line @typescript-eslint/no-explicit-any
  const m = e?.response?.data?.message;
  return (Array.isArray(m) ? m[0] : m) || e?.message || fallback;
};

const blank = { first: '', last: '', phone: '', phone2: '', password: '' };

/**
 * Adds a parent or edits one: name, both numbers and the password. With `studentId` a new parent is
 * linked to that student; a number that already has an account is linked instead of duplicated.
 */
export function ParentDialog({ open, parent, studentId, onClose, onSaved }: {
  open: boolean;
  parent?: ParentLike | null;
  studentId?: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [f, setF] = useState(blank);
  const [errors, setErrors] = useState<Partial<typeof blank>>({});
  const [failed, setFailed] = useState('');
  const [busy, setBusy] = useState(false);
  const editing = !!parent;

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setFailed('');
    setF(parent
      ? { first: parent.first_name || '', last: parent.last_name || '', phone: phoneDigits(parent.phone_number || ''), phone2: phoneDigits(parent.phone_number2 || ''), password: '' }
      : { ...blank, password: makePassword() });
  }, [open, parent]);

  const set = (p: Partial<typeof blank>) => {
    setF((x) => ({ ...x, ...p }));
    setErrors((e) => ({ ...e, ...Object.fromEntries(Object.keys(p).map((k) => [k, ''])) }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err: Partial<typeof blank> = {};
    if (!f.first.trim()) err.first = 'Ismni kiriting';
    if (f.phone.length !== 9) err.phone = 'Telefon raqamni toʻliq kiriting';
    if (f.phone2 && f.phone2.length !== 9) err.phone2 = 'Raqamni toʻliq kiriting yoki boʻsh qoldiring';
    else if (f.phone2 && f.phone2 === f.phone) err.phone2 = 'Birinchi raqam bilan bir xil';
    if ((!editing || f.password) && f.password.trim().length < 6) err.password = 'Parol kamida 6 belgi boʻlsin';
    setErrors(err);
    if (Object.keys(err).length) return;

    setBusy(true);
    setFailed('');
    const data = { first_name: f.first.trim(), last_name: f.last.trim(), phone_number: phoneFull(f.phone), phone_number2: phoneFull(f.phone2) };
    try {
      if (parent) {
        await parentsApi.update(Number(parent.id), data);
        if (f.password) await parentsApi.setPassword(Number(parent.id), f.password.trim());
        toast.success(f.password ? 'Maʼlumotlar va parol saqlandi' : 'Maʼlumotlar saqlandi');
      } else {
        const known = studentId
          ? (await parentsApi.getAll({ search: f.phone, limit: 1 })).data[0]
          : undefined;
        const saved = known || (await parentsApi.create({ ...data, last_name: data.last_name || '-', password: f.password.trim() }));
        if (studentId) await parentsApi.linkStudent(Number(saved.id), studentId);
        toast.success(known ? `Bu raqam ${known.first_name} akkauntida bor edi: oʻquvchiga bogʻlandi` : 'Ota-ona qoʻshildi');
      }
      onSaved();
      onClose();
    } catch (e2) {
      setFailed(message(e2, 'Saqlab boʻlmadi'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? 'Ota-onani tahrirlash' : 'Yangi ota-ona'}</DialogTitle>
          <DialogDescription>Ilovaga ikkala raqamdan istalgani va parol bilan kiradi.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3.5">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <FormField label="Ism" htmlFor="pd-first" required error={errors.first}>
              <Input id="pd-first" value={f.first} onChange={(e) => set({ first: e.target.value })} />
            </FormField>
            <FormField label="Familiya" htmlFor="pd-last">
              <Input id="pd-last" value={f.last} onChange={(e) => set({ last: e.target.value })} />
            </FormField>
          </div>
          <FormField label="Telefon raqam" htmlFor="pd-phone" required error={errors.phone}>
            <PhoneInput id="pd-phone" value={f.phone} onChange={(phone) => set({ phone })} invalid={!!errors.phone} />
          </FormField>
          <FormField label="Ikkinchi raqam" htmlFor="pd-phone2" error={errors.phone2} hint="Ixtiyoriy: ota yoki onaning boshqa raqami">
            <PhoneInput id="pd-phone2" value={f.phone2} onChange={(phone2) => set({ phone2 })} invalid={!!errors.phone2} />
          </FormField>
          <FormField label={editing ? 'Yangi parol' : 'Parol'} htmlFor="pd-password" required={!editing} error={errors.password} hint={editing ? 'Oʻzgartirmasangiz boʻsh qoldiring' : undefined}>
            <PasswordInput id="pd-password" value={f.password} onChange={(password) => set({ password })} invalid={!!errors.password} />
          </FormField>
          {failed && <p role="alert" className="rounded-[12px] bg-[color-mix(in_oklab,var(--bad)_10%,transparent)] px-3 py-2 text-[13px] text-[var(--bad)]">{failed}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Bekor qilish</Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />} Saqlash
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
