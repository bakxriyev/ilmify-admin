'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Copy, Eye, EyeOff, KeyRound, Loader2, Pencil, Phone, Plus, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Avatar } from '@/components/kit';
import { educationCentersApi, type CenterAccount } from '@/services/educationCentersApi';
import { apiError } from '@/services/superApi';
import { cn } from '@/lib/utils';

const copy = async (text: string, what: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} nusxalandi`);
  } catch {
    toast.error('Nusxalab bo‘lmadi');
  }
};

/** A password that is easy to read out: no 0/O or 1/l. */
const makePassword = () => {
  const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint32Array(8)), (n) => abc[n % abc.length]).join('');
};

const iconBtn = 'grid size-8 shrink-0 place-items-center rounded-lg text-[var(--faint)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-ink)]';

/** The center's sign-ins: who they are, their phone numbers and passwords, always on screen. */
export function AccountsCard({ centerId }: { centerId: number }) {
  const [list, setList] = useState<CenterAccount[] | null>(null);
  const [failed, setFailed] = useState('');
  const [hidden, setHidden] = useState<Set<number>>(new Set());
  const [edit, setEdit] = useState<CenterAccount | 'new' | null>(null);

  const load = useCallback(async () => {
    try {
      setList(await educationCentersApi.accounts(centerId));
      setFailed('');
    } catch (e) {
      setFailed(apiError(e, 'Hisoblarni yuklab bo‘lmadi'));
    }
  }, [centerId]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = (id: number) =>
    setHidden((s) => {
      const n = new Set(s);
      if (!n.delete(id)) n.add(id);
      return n;
    });

  return (
    <section className="lg-surface rounded-[22px] p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Direktor va adminlar</h2>
          <p className="mt-0.5 text-[13px] text-[var(--muted-foreground)]">Telefon raqam — tizimga kirish logini.</p>
        </div>
        <Button size="sm" onClick={() => setEdit('new')}><Plus /> Hisob qo‘shish</Button>
      </div>

      {failed ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--border)] p-3 text-[13px] text-[var(--bad)]">
          {failed}
          <Button size="sm" variant="outline" onClick={() => void load()}><RefreshCw /> Qayta urinish</Button>
        </div>
      ) : !list ? (
        <div className="space-y-2"><Skeleton className="h-24 rounded-[16px]" /><Skeleton className="h-24 rounded-[16px]" /></div>
      ) : !list.length ? (
        <p className="py-6 text-center text-[13.5px] text-[var(--muted-foreground)]">Hali hisob yo‘q. «Hisob qo‘shish» bilan direktor yarating.</p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {list.map((a) => {
            const [first, ...rest] = a.full_name.split(' ');
            const visible = !hidden.has(a.id);
            return (
              <li key={a.id} className="min-w-0 rounded-[16px] border border-[var(--border)] p-3.5">
                <div className="flex items-center gap-3">
                  <Avatar first={first} last={rest.join(' ')} seed={a.id} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-semibold">{a.full_name || '—'}</p>
                    <p className="truncate text-[12px] text-[var(--faint)]">
                      <span className={cn('font-semibold', a.role === 'director' ? 'text-[var(--accent-ink)]' : '')}>{a.role === 'director' ? 'Direktor' : 'Admin'}</span>
                      {a.email && ` · ${a.email}`}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setEdit(a)}><Pencil /> O‘zgartirish</Button>
                </div>
                <dl className="mt-3 space-y-1 rounded-[12px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-3 py-2 text-[13.5px]">
                  <div className="flex min-h-8 items-center gap-2">
                    <dt className="text-[var(--faint)]"><Phone className="size-4" aria-label="Telefon" /></dt>
                    <dd className="min-w-0 flex-1 truncate font-semibold tabular-nums">{a.phone_number || '—'}</dd>
                    {a.phone_number && <button type="button" className={iconBtn} aria-label="Raqamni nusxalash" onClick={() => void copy(a.phone_number, 'Raqam')}><Copy className="size-3.5" /></button>}
                  </div>
                  <div className="flex min-h-8 items-center gap-2">
                    <dt className="text-[var(--faint)]"><KeyRound className="size-4" aria-label="Parol" /></dt>
                    {a.password ? (
                      <>
                        <dd className="min-w-0 flex-1 truncate font-mono font-semibold">{visible ? a.password : '••••••••'}</dd>
                        <button type="button" className={iconBtn} aria-label={visible ? 'Parolni yashirish' : 'Parolni ko‘rsatish'} onClick={() => toggle(a.id)}>{visible ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</button>
                        <button type="button" className={iconBtn} aria-label="Parolni nusxalash" onClick={() => void copy(a.password!, 'Parol')}><Copy className="size-3.5" /></button>
                      </>
                    ) : (
                      <dd className="min-w-0 flex-1 text-[12.5px] text-[var(--muted-foreground)]">Eski parolni ko‘rsatib bo‘lmaydi — yangisini qo‘ying</dd>
                    )}
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      )}

      {edit && (
        <AccountDialog
          centerId={centerId}
          account={edit === 'new' ? null : edit}
          hasDirector={!!list?.some((a) => a.role === 'director')}
          onClose={() => setEdit(null)}
          onSaved={(next) => {
            setList(next);
            setEdit(null);
          }}
        />
      )}
    </section>
  );
}

function AccountDialog({ centerId, account, hasDirector, onClose, onSaved }: {
  centerId: number; account: CenterAccount | null; hasDirector: boolean; onClose: () => void; onSaved: (list: CenterAccount[]) => void;
}) {
  const [f, setF] = useState({
    full_name: account?.full_name || '',
    phone_number: account?.phone_number || '',
    email: account?.email || '',
    password: account?.password || '',
  });
  const [role, setRole] = useState<'director' | 'admin'>(hasDirector ? 'admin' : 'director');
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.full_name.trim()) return void toast.error('Ism familiyani kiriting');
    if (f.phone_number.replace(/\D/g, '').length < 9) return void toast.error('Telefon raqamni to‘liq kiriting');
    const newPassword = f.password && f.password !== account?.password ? f.password : '';
    if (!account && !newPassword) return void toast.error('Parolni kiriting');
    if (newPassword && newPassword.length < 6) return void toast.error('Parol kamida 6 belgi bo‘lsin');
    setBusy(true);
    try {
      const next = await educationCentersApi.saveAccount(centerId, account?.id ?? null, {
        full_name: f.full_name.trim(),
        phone_number: f.phone_number.trim(),
        email: f.email.trim(),
        ...(newPassword ? { password: newPassword } : {}),
        ...(account ? {} : { role }),
      });
      toast.success(account ? 'Saqlandi' : 'Hisob qo‘shildi');
      onSaved(next);
    } catch (err) {
      toast.error(apiError(err));
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(v) => !v && !busy && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{account ? 'Hisobni o‘zgartirish' : 'Yangi hisob'}</DialogTitle>
          <DialogDescription>{account ? 'O‘zgartirgan narsangiz darhol kuchga kiradi.' : 'Admin qaysi bo‘limlarni ko‘rishini direktor belgilaydi.'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-3">
          {!account && (
            <div className="grid grid-cols-2 gap-2">
              {([['director', 'Direktor'], ['admin', 'Admin']] as const).map(([k, label]) => (
                <button key={k} type="button" aria-pressed={role === k} onClick={() => setRole(k)}
                  className={cn('rounded-[12px] border px-3 py-2 text-[13.5px] font-semibold', role === k ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]' : 'border-[var(--border)]')}>
                  {label}
                </button>
              ))}
            </div>
          )}
          <div className="space-y-1.5"><Label htmlFor="ac-name">Ism familiya</Label><Input id="ac-name" autoComplete="off" value={f.full_name} onChange={(e) => set({ full_name: e.target.value })} /></div>
          <div className="space-y-1.5"><Label htmlFor="ac-phone">Telefon (login)</Label><Input id="ac-phone" autoComplete="off" inputMode="tel" placeholder="+998 90 123 45 67" value={f.phone_number} onChange={(e) => set({ phone_number: e.target.value })} /></div>
          <div className="space-y-1.5"><Label htmlFor="ac-mail">Email <span className="font-normal text-[var(--faint)]">(ixtiyoriy)</span></Label><Input id="ac-mail" autoComplete="off" type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} /></div>
          <div className="space-y-1.5">
            <Label htmlFor="ac-pass">Parol</Label>
            <div className="flex gap-2">
              <Input id="ac-pass" autoComplete="new-password" className="font-mono" placeholder={account && !account.password ? 'Yangi parol (bo‘sh qolsa o‘zgarmaydi)' : 'Kamida 6 belgi'} value={f.password} onChange={(e) => set({ password: e.target.value })} />
              <Button type="button" variant="outline" onClick={() => set({ password: makePassword() })}><RefreshCw /> Yaratish</Button>
            </div>
          </div>
          <DialogFooter className="gap-2 pt-1">
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Bekor qilish</Button>
            <Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Saqlash</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
