'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Building2, Camera, Check, Eye, EyeOff, KeyRound, Loader2, MapPin, Phone, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader, PageLoader, PageShell } from '@/components/kit';
import { initials, photoUrl, roleLabel } from '@/components/shell/useShellData';
import { adminApi, type Admin, type CenterInfo } from '@/services/adminApi';
import { educationCentersApi } from '@/services/educationCentersApi';
import { apiError } from '@/services/superApi';
import api from '@/lib/api';
import { cn } from '@/lib/utils';

/** Keeps the stored sign-in in step (without losing role, center or permissions) and tells the header. */
function remember(patch: Partial<Admin>) {
  const old = JSON.parse(localStorage.getItem('admin') || '{}');
  localStorage.setItem('admin', JSON.stringify({ ...old, ...patch }));
  window.dispatchEvent(new Event('admin-changed'));
}

const card = 'lg-surface rounded-[22px] p-5 md:p-6';

export default function MePage() {
  const router = useRouter();
  const [me, setMe] = useState<Admin | null>(null);
  const [center, setCenter] = useState<CenterInfo | null>(null);
  const [failed, setFailed] = useState('');

  const load = useCallback(async () => {
    const stored = JSON.parse(localStorage.getItem('admin') || 'null');
    if (!stored?.id) return router.push('/login');
    try {
      const fresh = await adminApi.getProfile();
      // The role shown is the signed-in one: old director accounts are stored as "admin".
      setMe({ ...fresh, role: stored.role || fresh.role });
      setFailed('');
      remember({ full_name: fresh.full_name, phone_number: fresh.phone_number, email: fresh.email, photo: fresh.photo });
      if (fresh.center_id) {
        educationCentersApi.getById(Number(fresh.center_id)).then((c: any) => setCenter(c)).catch(() => setCenter(stored.center ?? null));
      }
    } catch (e) {
      setFailed(apiError(e, 'Profilni yuklab bo‘lmadi'));
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
      <PageShell className="space-y-4">
        <PageHeader title="Mening profilim" subtitle="Shaxsiy ma’lumotlar, rasm va kirish paroli" />
        {failed ? (
          <div className={cn(card, 'flex flex-wrap items-center justify-between gap-3 text-[14px] text-[var(--bad)]')}>
            {failed}
            <Button variant="outline" onClick={() => void load()}><RefreshCw /> Qayta urinish</Button>
          </div>
        ) : !me ? (
          <PageLoader />
        ) : (
          <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
            <Identity me={me} center={center} onChange={(p) => setMe({ ...me, ...p })} />
            <div className="min-w-0 space-y-4">
              <Details me={me} onChange={(p) => setMe({ ...me, ...p })} />
              <Password me={me} />
            </div>
          </div>
        )}
      </PageShell>
  );
}

function Identity({ me, center, onChange }: { me: Admin; center: CenterInfo | null; onChange: (p: Partial<Admin>) => void }) {
  const [busy, setBusy] = useState(false);
  const [broken, setBroken] = useState(false);
  const src = photoUrl(me.photo);

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return void toast.error('Rasm faylini tanlang');
    if (file.size > 5 * 1024 * 1024) return void toast.error('Rasm 5 MB dan katta');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('photo', file);
      const res = await api.post(`/admin/${me.id}/photo`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      onChange({ photo: res.data.photo });
      remember({ photo: res.data.photo });
      setBroken(false);
      toast.success('Rasm yangilandi');
    } catch (err) {
      toast.error(apiError(err, 'Rasm yuklanmadi'));
    } finally {
      setBusy(false);
    }
  };

  const info = [
    center?.name && { icon: Building2, label: 'O‘quv markaz', value: center.name },
    center?.location && { icon: MapPin, label: 'Manzil', value: center.location },
    center?.phone && { icon: Phone, label: 'Markaz telefoni', value: center.phone },
  ].filter(Boolean) as { icon: typeof Phone; label: string; value: string }[];

  return (
    <aside className={cn(card, 'text-center')}>
      <label className="group relative mx-auto block size-32 cursor-pointer" title="Rasmni almashtirish">
        <span className="grid size-full place-items-center overflow-hidden rounded-full bg-[linear-gradient(160deg,#4f9bff,#0a6cff_60%,#0656d6)] text-[34px] font-semibold text-white shadow-lg">
          {src && !broken ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="Profil rasmi" className="size-full object-cover" onError={() => setBroken(true)} />
          ) : initials(me.full_name)}
        </span>
        <span className="absolute bottom-0 right-0 grid size-10 place-items-center rounded-full border-4 border-[var(--card)] bg-[var(--accent)] text-white transition-transform group-hover:scale-110">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
        </span>
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" disabled={busy} onChange={upload} />
      </label>
      <h2 className="mt-4 break-words text-[20px] font-bold tracking-[-0.02em]">{me.full_name}</h2>
      <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[12.5px] font-semibold text-[var(--accent-ink)]">
        <ShieldCheck className="size-3.5" /> {roleLabel(me.role)}
      </p>
      <p className="mt-2 text-[14px] tabular-nums text-[var(--muted-foreground)]">{me.phone_number}</p>
      {info.length > 0 && (
        <dl className="mt-5 space-y-2 text-left">
          {info.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-start gap-3 rounded-[14px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-3 py-2.5">
              <Icon className="mt-0.5 size-4 shrink-0 text-[var(--faint)]" />
              <div className="min-w-0">
                <dt className="text-[11.5px] text-[var(--faint)]">{label}</dt>
                <dd className="break-words text-[13.5px] font-semibold">{value}</dd>
              </div>
            </div>
          ))}
        </dl>
      )}
    </aside>
  );
}

function Details({ me, onChange }: { me: Admin; onChange: (p: Partial<Admin>) => void }) {
  const start = { full_name: me.full_name || '', phone_number: me.phone_number || '', email: me.email || '' };
  const [f, setF] = useState(start);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(f) !== JSON.stringify(start);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const full_name = f.full_name.trim();
    const phone_number = f.phone_number.replace(/[^\d+]/g, '');
    if (!full_name) return void toast.error('Ism familiyani kiriting');
    if (phone_number.replace(/\D/g, '').length < 9) return void toast.error('Telefon raqamni to‘liq kiriting');
    setBusy(true);
    try {
      // Only what changed is sent: an empty email would be rejected, and the number is the login.
      const patch: Record<string, string> = {};
      if (full_name !== start.full_name) patch.full_name = full_name;
      if (phone_number !== start.phone_number) patch.phone_number = phone_number;
      if (f.email.trim() && f.email.trim() !== start.email) patch.email = f.email.trim();
      const res = await api.patch(`/admin/${me.id}`, patch);
      const next = { full_name: res.data.full_name, phone_number: res.data.phone_number, email: res.data.email };
      onChange(next);
      remember(next);
      setF({ full_name: next.full_name || '', phone_number: next.phone_number || '', email: next.email || '' });
      toast.success('Ma’lumotlar saqlandi');
    } catch (err) {
      toast.error(apiError(err, 'Saqlab bo‘lmadi'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className={cn(card, 'space-y-4')}>
      <h2 className="text-[17px] font-semibold">Shaxsiy ma’lumotlar</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1.5 md:col-span-2"><Label htmlFor="me-name">Ism familiya</Label><Input id="me-name" autoComplete="name" className="h-11" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor="me-phone">Telefon (login)</Label><Input id="me-phone" autoComplete="tel" inputMode="tel" className="h-11 tabular-nums" value={f.phone_number} onChange={(e) => setF({ ...f, phone_number: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor="me-mail">Email</Label><Input id="me-mail" type="email" autoComplete="email" className="h-11" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
      </div>
      <div className="flex justify-end gap-2">
        {dirty && <Button type="button" variant="outline" disabled={busy} onClick={() => setF(start)}>Bekor qilish</Button>}
        <Button type="submit" disabled={!dirty || busy}>{busy ? <Loader2 className="animate-spin" /> : <Save />} Saqlash</Button>
      </div>
    </form>
  );
}

function Password({ me }: { me: Admin }) {
  const empty = { current: '', next: '', again: '' };
  const [f, setF] = useState(empty);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const long = f.next.length >= 6;
  const same = !!f.again && f.next === f.again;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.patch(`/admin/${me.id}/change-password`, { current_password: f.current, new_password: f.next });
      setF(empty);
      toast.success('Parol o‘zgartirildi');
    } catch (err) {
      toast.error(apiError(err, 'Parol o‘zgarmadi'));
    } finally {
      setBusy(false);
    }
  };

  const field = (id: string, label: string, key: keyof typeof f, auto: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={show ? 'text' : 'password'} autoComplete={auto} className="h-11" value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} />
    </div>
  );
  const rule = (ok: boolean, text: string) => (
    <span className={cn('flex items-center gap-1.5', ok ? 'text-[var(--ok)]' : 'text-[var(--faint)]')}><Check className="size-3.5" /> {text}</span>
  );

  return (
    <form onSubmit={save} className={cn(card, 'space-y-4')}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[17px] font-semibold"><KeyRound className="size-4 text-[var(--faint)]" /> Parolni o‘zgartirish</h2>
        <button type="button" onClick={() => setShow(!show)} className="flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />} {show ? 'Yashirish' : 'Ko‘rsatish'}
        </button>
      </div>
      {field('pw-old', 'Joriy parol', 'current', 'current-password')}
      <div className="grid gap-3 md:grid-cols-2">
        {field('pw-new', 'Yangi parol', 'next', 'new-password')}
        {field('pw-again', 'Yangi parolni takrorlang', 'again', 'new-password')}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-4 text-[12.5px]">{rule(long, 'Kamida 6 belgi')}{rule(same, 'Ikkalasi bir xil')}</div>
        <Button type="submit" disabled={busy || !f.current || !long || !same}>{busy && <Loader2 className="animate-spin" />} Parolni o‘zgartirish</Button>
      </div>
    </form>
  );
}
