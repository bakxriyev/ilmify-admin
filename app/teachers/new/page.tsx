'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowLeft, GraduationCap, Loader2, UserPlus, Users } from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageShell, PageHeader, Chip } from '@/components/kit';
import { BranchField } from '@/components/shell/BranchField';
import { FormField, FormSection, PasswordInput, PhoneInput, PhotoPicker, PreviewCard, makePassword, phoneFull, prettyPhone } from '@/components/people/form';
import { teachersApi } from '@/services/teachersApi';
import { useBranch } from '@/lib/branch';
import { cn } from '@/lib/utils';

/* eslint-disable @typescript-eslint/no-explicit-any */

type Kind = 'MAIN_TEACHER' | 'SUPPORT';
const KINDS: Array<{ v: Kind; title: string; text: string; icon: typeof GraduationCap }> = [
  { v: 'MAIN_TEACHER', title: 'Asosiy oʻqituvchi', text: 'Guruhni olib boradi, oyligi foizdan hisoblanadi', icon: GraduationCap },
  { v: 'SUPPORT', title: 'Yordamchi', text: 'Asosiy ustozga yordam beradi', icon: Users },
];

export default function NewTeacherPage() {
  const router = useRouter();
  const br = useBranch();
  const [f, setF] = useState({ first: '', last: '', phone: '', email: '', password: '', kind: 'MAIN_TEACHER' as Kind });
  const [photo, setPhoto] = useState<File | null>(null);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  // A ready password, made after mount so the server and client renders agree.
  useEffect(() => {
    const id = requestAnimationFrame(() => setF((x) => (x.password ? x : { ...x, password: makePassword() })));
    return () => cancelAnimationFrame(id);
  }, []);

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: '' }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (!f.first.trim()) err.first = 'Ismni kiriting';
    if (!f.last.trim()) err.last = 'Familiyani kiriting';
    if (f.phone.length !== 9) err.phone = 'Telefon raqamni toʻliq kiriting';
    if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) err.email = 'Email notoʻgʻri';
    if (f.password.trim().length < 6) err.password = 'Parol kamida 6 belgi boʻlsin';
    setErrors(err);
    if (Object.keys(err).length) return toast.error('Maydonlarni tekshiring');

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('first_name', f.first.trim());
      fd.append('last_name', f.last.trim());
      fd.append('phone_number', phoneFull(f.phone));
      fd.append('password', f.password.trim());
      fd.append('teacher_type', f.kind);
      if (f.email.trim()) fd.append('gmail', f.email.trim());
      if (photo) fd.append('photo', photo, photo.name);
      const t: any = await teachersApi.create(fd, branchId);
      toast.success('Oʻqituvchi qoʻshildi');
      router.push(t?.id ? `/teachers/${t.id}` : '/teachers');
    } catch (e2: any) {
      const m = e2?.response?.data?.message;
      toast.error(Array.isArray(m) ? m[0] : m || e2?.message || 'Qoʻshib boʻlmadi');
      setSaving(false);
    }
  };

  const kind = KINDS.find((k) => k.v === f.kind)!;

  return (
    <Layout>
      <PageShell className="max-w-[1080px]">
        <Link href="/teachers" className="kit-rise inline-flex items-center gap-1.5 rounded-[10px] px-2 py-1.5 text-[13.5px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
          <ArrowLeft className="size-4" /> Oʻqituvchilar
        </Link>
        <PageHeader title="Yangi oʻqituvchi" subtitle="Ustoz ilovaga telefon raqami va shu parol bilan kiradi." />

        <form onSubmit={submit} noValidate className="mt-1 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-4">
            <FormSection step={1} title="Shaxsiy maʼlumotlar" index={1}>
              <PhotoPicker file={photo} onChange={setPhoto} first={f.first} last={f.last} />
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <FormField label="Ism" htmlFor="t-first" required error={errors.first}>
                  <Input id="t-first" autoFocus value={f.first} onChange={(e) => set('first', e.target.value)} placeholder="Masalan, Sherzod" aria-invalid={!!errors.first || undefined} className={cn(errors.first && 'border-[var(--bad)]')} />
                </FormField>
                <FormField label="Familiya" htmlFor="t-last" required error={errors.last}>
                  <Input id="t-last" value={f.last} onChange={(e) => set('last', e.target.value)} placeholder="Masalan, Karimov" aria-invalid={!!errors.last || undefined} className={cn(errors.last && 'border-[var(--bad)]')} />
                </FormField>
              </div>
            </FormSection>

            <FormSection step={2} title="Lavozim" sub="Guruhga biriktirishda shu tur boʻyicha tanlanadi." index={2}>
              <div role="radiogroup" aria-label="Lavozim" className="grid gap-2 sm:grid-cols-2">
                {KINDS.map((k) => {
                  const on = f.kind === k.v;
                  return (
                    <button
                      key={k.v}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => set('kind', k.v)}
                      className={cn(
                        'flex items-start gap-3 rounded-[16px] border p-3.5 text-left transition-[border-color,background-color,box-shadow] duration-150 active:scale-[0.99]',
                        on
                          ? 'border-[var(--accent)] bg-[color-mix(in_oklab,var(--accent)_7%,transparent)] shadow-[0_0_0_3px_color-mix(in_oklab,var(--accent)_14%,transparent)]'
                          : 'border-[var(--border)] hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)]',
                      )}
                    >
                      <span className={cn('grid size-9 shrink-0 place-items-center rounded-[11px] transition-colors', on ? 'bg-[var(--accent)] text-white' : 'bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[var(--muted-foreground)]')}>
                        <k.icon className="size-[18px]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[14px] font-semibold">{k.title}</span>
                        <span className="mt-0.5 block text-[12.5px] leading-snug text-[var(--muted-foreground)]">{k.text}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <BranchField value={branchId} onChange={setBranchId} className="mt-4" hint="Oʻqituvchi shu filialning roʻyxati va guruh tanlovida koʻrinadi." />
            </FormSection>

            <FormSection step={3} title="Kirish maʼlumotlari" sub="Parolni ustozga bering; keyin uning sahifasidan almashtirsa boʻladi." index={3}>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Telefon (login)" htmlFor="t-phone" required error={errors.phone}>
                  <PhoneInput id="t-phone" value={f.phone} onChange={(v) => set('phone', v)} invalid={!!errors.phone} />
                </FormField>
                <FormField label="Parol" htmlFor="t-pw" required error={errors.password} hint="Avtomatik yaratildi, oʻzgartirsa boʻladi">
                  <PasswordInput id="t-pw" value={f.password} onChange={(v) => set('password', v)} invalid={!!errors.password} />
                </FormField>
                <FormField label="Email" htmlFor="t-mail" error={errors.email} className="sm:col-span-2" hint="Ixtiyoriy">
                  <Input id="t-mail" type="email" value={f.email} onChange={(e) => set('email', e.target.value)} placeholder="ustoz@markaz.uz" className={cn(errors.email && 'border-[var(--bad)]')} />
                </FormField>
              </div>
            </FormSection>
          </div>

          <div className="space-y-3 lg:sticky lg:top-4">
            <PreviewCard
              title="Yangi oʻqituvchi"
              first={f.first}
              last={f.last}
              file={photo}
              rows={[
                { label: 'Login', value: prettyPhone(f.phone) },
                { label: 'Parol', value: f.password, mono: true },
                ...(br.multi && branchId ? [{ label: 'Filial', value: br.nameOf(branchId) }] : []),
              ]}
            >
              <Chip tone={f.kind === 'MAIN_TEACHER' ? 'accent' : 'neutral'} icon={kind.icon} className="mt-1">{kind.title}</Chip>
            </PreviewCard>
            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1" onClick={() => router.push('/teachers')}>Bekor qilish</Button>
              <Button type="submit" className="flex-1" disabled={saving}>
                {saving ? <Loader2 className="animate-spin" /> : <UserPlus />} Qoʻshish
              </Button>
            </div>
          </div>
        </form>
      </PageShell>
    </Layout>
  );
}
