'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowLeft, Building2, Eye, EyeOff, Loader2, Lock, Mail, Phone, User, UserPlus } from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PageShell, PageHeader } from '@/components/kit';
import { adminApi } from '@/services/adminApi';
import { permissionTree } from '@/components/shell/nav';
import { withModuleKeys } from '@/lib/adminPerms';
import { useBranch } from '@/lib/branch';

/** A new administrator: who they are, which branch, and every menu section on to start with. */
export default function CreateAdminPage() {
  const router = useRouter();
  const br = useBranch();
  const [form, setForm] = useState({ full_name: '', phone_number: '+998', email: '', password: '' });
  const [branch, setBranch] = useState('all');
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const phone = form.phone_number.replace(/[^\d+]/g, '');
    if (!form.full_name.trim()) return toast.error('Ismni kiriting');
    if (phone.replace(/\D/g, '').length < 12) return toast.error('Telefon raqamni toʻliq kiriting');
    if (!form.email.trim()) return toast.error('Emailni kiriting');
    if (form.password.length < 6) return toast.error('Parol kamida 6 belgi');
    setSaving(true);
    try {
      const created: any = await adminApi.createCenterAdmin({
        full_name: form.full_name.trim(),
        phone_number: phone,
        email: form.email.trim(),
        password: form.password,
        ...(branch !== 'all' ? { branch_id: Number(branch) } : {}),
      } as any);
      const all: Record<string, boolean> = {};
      for (const s of permissionTree()) for (const i of s.items) all[i.key] = true;
      if (created?.id) await adminApi.updateAdminPermissions(String(created.id), withModuleKeys(all)).catch(() => {});
      toast.success('Admin yaratildi. Endi menyu boʻlimlarini sozlang');
      router.push(created?.id ? `/admins/${created.id}` : '/admins');
    } catch (e2: any) {
      toast.error(e2?.message || 'Yaratib boʻlmadi');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout>
      <PageShell className="max-w-[720px]">
        <Link href="/admins" className="kit-rise inline-flex items-center gap-1.5 rounded-[10px] px-2 py-1.5 text-[13.5px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
          <ArrowLeft className="size-4" /> Adminlar
        </Link>
        <PageHeader title="Yangi admin" subtitle="Yaratilgach, qaysi menyu boʻlimlarini koʻrishini tanlaysiz." />
        <form onSubmit={submit} className="kit-rise lg-surface grid gap-4 rounded-[24px] p-5 sm:grid-cols-2 md:p-6" style={{ ['--i' as string]: 1 }}>
          <F label="Toʻliq ism" icon={User} className="sm:col-span-2">
            <Input autoFocus value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="Ism Familiya" className="pl-9" />
          </F>
          <F label="Telefon (login)" icon={Phone}>
            <Input value={form.phone_number} onChange={(e) => setForm({ ...form, phone_number: e.target.value })} inputMode="tel" className="tabular pl-9" />
          </F>
          <F label="Email" icon={Mail}>
            <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="admin@markaz.uz" className="pl-9" />
          </F>
          <F label="Parol" icon={Lock}>
            <Input type={showPw ? 'text' : 'password'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Kamida 6 belgi" className="pl-9 pr-10" />
            <button type="button" onClick={() => setShowPw(!showPw)} aria-label={showPw ? 'Yashirish' : 'Koʻrsatish'} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--faint)]">
              {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </F>
          {br.multi && (
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <Building2 className="size-3.5 text-[var(--faint)]" /> Filial
              </Label>
              <Select value={branch} onValueChange={setBranch}>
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
            </div>
          )}
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => router.push('/admins')}>
              Bekor qilish
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="animate-spin" /> : <UserPlus />} Yaratish
            </Button>
          </div>
        </form>
      </PageShell>
    </Layout>
  );
}

function F({ label, icon: Icon, className, children }: { label: string; icon: typeof User; className?: string; children: React.ReactNode }) {
  return (
    <div className={`space-y-1.5 ${className || ''}`}>
      <Label>{label}</Label>
      <div className="relative">
        <Icon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--faint)]" />
        {children}
      </div>
    </div>
  );
}
