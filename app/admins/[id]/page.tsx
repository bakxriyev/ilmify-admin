'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowLeft, Building2, Check, Eye, EyeOff, Loader2, Mail, Phone, Save, ShieldCheck, User } from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PageShell, PageLoader, Avatar, Chip } from '@/components/kit';
import { adminApi, type Admin } from '@/services/adminApi';
import { permissionTree } from '@/components/shell/nav';
import { expandPermissions, withModuleKeys } from '@/lib/adminPerms';
import { useBranch } from '@/lib/branch';
import { cn } from '@/lib/utils';

export default function EditAdminPage() {
  const { id } = useParams() as { id: string };
  const router = useRouter();
  const br = useBranch();
  const tree = useMemo(() => permissionTree(), []);
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [perms, setPerms] = useState<Record<string, boolean>>({});
  const [initial, setInitial] = useState('');
  const [branch, setBranch] = useState<string>('all');
  const [form, setForm] = useState({ full_name: '', phone_number: '', email: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState<null | 'perms' | 'info' | 'branch'>(null);

  useEffect(() => {
    adminApi
      .getCenterAdmins()
      .then((list) => {
        const a = list.find((x) => String(x.id) === id);
        if (!a) {
          toast.error('Admin topilmadi');
          router.push('/admins');
          return;
        }
        setAdmin(a);
        const p = expandPermissions(a.permissions);
        setPerms(p);
        setInitial(JSON.stringify(p));
        setBranch((a as any).branch_id ? String((a as any).branch_id) : 'all');
        setForm({ full_name: a.full_name || '', phone_number: a.phone_number || '', email: a.email || '', password: '' });
      })
      .catch(() => {
        toast.error('Yuklab boʻlmadi');
        router.push('/admins');
      });
  }, [id, router]);

  const dirty = JSON.stringify(perms) !== initial;
  const onCount = Object.values(perms).filter(Boolean).length;
  const total = Object.keys(perms).length;

  const savePerms = async () => {
    setSaving('perms');
    try {
      await adminApi.updateAdminPermissions(id, withModuleKeys(perms));
      setInitial(JSON.stringify(perms));
      toast.success('Menyu ruxsatlari saqlandi');
    } catch (e: any) {
      toast.error(e?.message || 'Saqlab boʻlmadi');
    } finally {
      setSaving(null);
    }
  };

  const saveBranch = async (v: string) => {
    setBranch(v);
    setSaving('branch');
    try {
      await adminApi.updateCenterAdmin(id, { branch_id: v === 'all' ? null : Number(v) } as any);
      toast.success(v === 'all' ? 'Admin barcha filiallarni koʻradi' : `Admin “${br.nameOf(Number(v))}” filialiga biriktirildi`);
    } catch (e: any) {
      toast.error(e?.message || 'Saqlab boʻlmadi');
    } finally {
      setSaving(null);
    }
  };

  const saveInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password && form.password.length < 6) return toast.error('Parol kamida 6 belgi');
    setSaving('info');
    try {
      const payload: any = { full_name: form.full_name.trim(), phone_number: form.phone_number.trim(), email: form.email.trim() };
      if (form.password) payload.password = form.password;
      await adminApi.updateCenterAdmin(id, payload);
      setForm((f) => ({ ...f, password: '' }));
      toast.success('Maʼlumotlar saqlandi');
    } catch (e2: any) {
      toast.error(e2?.message || 'Saqlab boʻlmadi');
    } finally {
      setSaving(null);
    }
  };

  if (!admin) {
    return (
      <Layout>
        <PageLoader label="Admin maʼlumotlari" />
      </Layout>
    );
  }

  const setSection = (label: string, on: boolean) =>
    setPerms((p) => {
      const next = { ...p };
      tree.find((s) => s.label === label)?.items.forEach((i) => (next[i.key] = on));
      return next;
    });

  return (
    <Layout>
      <PageShell>
        <div className="kit-rise flex items-center justify-between gap-2" style={{ ['--i' as string]: 0 }}>
          <Link href="/admins" className="inline-flex items-center gap-1.5 rounded-[10px] px-2 py-1.5 text-[13.5px] font-medium text-[var(--muted-foreground)] hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] hover:text-[var(--foreground)]">
            <ArrowLeft className="size-4" /> Adminlar
          </Link>
        </div>

        <section className="kit-rise lg-surface flex flex-col gap-4 rounded-[24px] p-5 sm:flex-row sm:items-center md:p-6" style={{ ['--i' as string]: 1 }}>
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <Avatar first={admin.full_name?.split(' ')[0]} last={admin.full_name?.split(' ')[1]} seed={`a${admin.id}`} size={60} />
            <div className="min-w-0">
              <h1 className="truncate text-[24px] font-semibold tracking-[-0.02em]">{admin.full_name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-[var(--muted-foreground)]">
                <span className="tabular">{admin.phone_number}</span>
                <Chip tone="accent" icon={ShieldCheck}>Administrator</Chip>
                <Chip tone="neutral">
                  {onCount}/{total} boʻlim
                </Chip>
              </div>
            </div>
          </div>
          {br.multi && (
            <div className="w-full sm:w-[240px]">
              <Label className="mb-1.5 flex items-center gap-1.5 text-[12px] text-[var(--muted-foreground)]">
                <Building2 className="size-3.5" /> Filial
              </Label>
              <Select value={branch} onValueChange={saveBranch} disabled={!br.canManage || saving === 'branch'}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Barcha filiallar</SelectItem>
                  {br.branches.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="mt-1 text-[11.5px] text-[var(--faint)]">Filialga biriktirilsa, faqat oʻsha filialni koʻradi.</p>
            </div>
          )}
        </section>

        <section className="kit-rise lg-surface overflow-hidden rounded-[24px]" style={{ ['--i' as string]: 2 }}>
          <div className="sticky top-0 z-[1] flex flex-wrap items-center gap-2 border-b border-[var(--border)] bg-[color-mix(in_oklab,var(--card)_92%,transparent)] px-5 py-3.5 backdrop-blur">
            <div className="mr-auto">
              <h2 className="text-[15.5px] font-semibold">Menyu boʻlimlari</h2>
              <p className="text-[12.5px] text-[var(--muted-foreground)]">Yoqilgan boʻlimlar shu adminning menyusida koʻrinadi.</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setPerms((p) => Object.fromEntries(Object.keys(p).map((k) => [k, true])))}>
              Hammasini yoqish
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setPerms((p) => Object.fromEntries(Object.keys(p).map((k) => [k, false])))}>
              Oʻchirish
            </Button>
            <Button size="sm" onClick={savePerms} disabled={!dirty || saving === 'perms'}>
              {saving === 'perms' ? <Loader2 className="animate-spin" /> : <Save />} Saqlash
            </Button>
          </div>
          <div className="grid gap-4 p-4 md:grid-cols-2 md:p-5 xl:grid-cols-3">
            {tree.map((s) => {
              const onIn = s.items.filter((i) => perms[i.key]).length;
              return (
                <div key={s.label} className="rounded-[18px] border border-[var(--border)]">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-2.5">
                    <span className="text-[13.5px] font-semibold">
                      {s.label} <span className="tabular font-normal text-[var(--faint)]">{onIn}/{s.items.length}</span>
                    </span>
                    <Switch checked={onIn === s.items.length} onCheckedChange={(v) => setSection(s.label, v)} aria-label={`${s.label}: hammasi`} />
                  </div>
                  <ul className="p-1.5">
                    {s.items.map((i) => {
                      const Icon = i.icon;
                      const on = !!perms[i.key];
                      return (
                        <li key={i.key}>
                          <label className={cn('flex cursor-pointer items-center gap-3 rounded-[12px] px-2.5 py-2 transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]', !on && 'opacity-60')}>
                            <span className={cn('grid size-8 shrink-0 place-items-center rounded-[10px]', on ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[var(--faint)]')}>
                              <Icon className="size-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13.5px] font-medium">{i.label}</span>
                              {i.group && <span className="block truncate text-[11.5px] text-[var(--faint)]">{i.group}</span>}
                            </span>
                            <Switch checked={on} onCheckedChange={(v) => setPerms((p) => ({ ...p, [i.key]: v }))} />
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        <section className="kit-rise lg-surface rounded-[24px] p-5 md:p-6" style={{ ['--i' as string]: 3 }}>
          <h2 className="mb-4 text-[15.5px] font-semibold">Admin maʼlumotlari</h2>
          <form onSubmit={saveInfo} className="grid gap-4 sm:grid-cols-2">
            <FieldIcon label="Toʻliq ism" icon={User}>
              <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="pl-9" />
            </FieldIcon>
            <FieldIcon label="Telefon" icon={Phone}>
              <Input value={form.phone_number} onChange={(e) => setForm({ ...form, phone_number: e.target.value })} className="tabular pl-9" />
            </FieldIcon>
            <FieldIcon label="Email" icon={Mail}>
              <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="pl-9" />
            </FieldIcon>
            <div className="space-y-1.5">
              <Label>Yangi parol</Label>
              <div className="relative">
                <Input type={showPw ? 'text' : 'password'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Oʻzgartirmasangiz boʻsh qoldiring" className="pr-10" />
                <button type="button" onClick={() => setShowPw(!showPw)} aria-label={showPw ? 'Yashirish' : 'Koʻrsatish'} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--faint)]">
                  {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
            <div className="flex justify-end sm:col-span-2">
              <Button type="submit" disabled={saving === 'info'}>
                {saving === 'info' ? <Loader2 className="animate-spin" /> : <Check />} Saqlash
              </Button>
            </div>
          </form>
        </section>
      </PageShell>
    </Layout>
  );
}

function FieldIcon({ label, icon: Icon, children }: { label: string; icon: typeof User; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="relative">
        <Icon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--faint)]" />
        {children}
      </div>
    </div>
  );
}
