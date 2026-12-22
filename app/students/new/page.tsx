'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowLeft, Heart, Loader2, UserPlus, Users } from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PageShell, PageHeader, Chip, formatSum } from '@/components/kit';
import { BranchField } from '@/components/shell/BranchField';
import { FormField, FormSection, PasswordInput, PhoneInput, PhotoPicker, PreviewCard, makePassword, phoneFull, prettyPhone } from '@/components/people/form';
import { studentsApi } from '@/services/studentApi';
import { groupsApi } from '@/services/groupsApi';
import { groupStudentsApi } from '@/services/groupStudentApi';
import { useBranch } from '@/lib/branch';
import { cn } from '@/lib/utils';

/* eslint-disable @typescript-eslint/no-explicit-any */

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function NewStudentPage() {
  const router = useRouter();
  const br = useBranch();
  const [f, setF] = useState({ first: '', last: '', phone: '', password: '', age: '' });
  const [photo, setPhoto] = useState<File | null>(null);
  const [branchId, setBranchId] = useState<number | null>(null);
  // The parent: by default the student's own number (the usual case for children's phones).
  const [sameParent, setSameParent] = useState(true);
  const [p, setP] = useState({ first: '', last: '', phone: '', phone2: '' });
  const [groups, setGroups] = useState<any[] | null>(null);
  const [groupId, setGroupId] = useState('none');
  const [joined, setJoined] = useState(today);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setF((x) => (x.password ? x : { ...x, password: makePassword() })));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    let live = true;
    groupsApi
      .getAll({ limit: 300 } as any)
      .then((r: any) => live && setGroups((r?.data ?? r ?? []).filter((g: any) => g.isActive !== false && g.is_active !== false)))
      .catch(() => live && setGroups([]));
    return () => {
      live = false;
    };
  }, []);

  // Groups of the chosen branch only, when the center has several.
  const shownGroups = useMemo(
    () => (groups || []).filter((g: any) => !br.multi || !branchId || g.branch_id == null || String(g.branch_id) === String(branchId)),
    [groups, br.multi, branchId],
  );
  const group = shownGroups.find((g: any) => String(g.id) === groupId);

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: '' }));
  };
  const setPar = <K extends keyof typeof p>(k: K, v: (typeof p)[K]) => {
    setP((x) => ({ ...x, [k]: v }));
    const key = `p_${k}`;
    if (errors[key]) setErrors((e) => ({ ...e, [key]: '' }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (!f.first.trim()) err.first = 'Ismni kiriting';
    if (!f.last.trim()) err.last = 'Familiyani kiriting';
    if (f.phone.length !== 9) err.phone = 'Telefon raqamni toʻliq kiriting';
    if (f.password.trim().length < 6) err.password = 'Parol kamida 6 belgi boʻlsin';
    if (f.age && (Number(f.age) < 3 || Number(f.age) > 99)) err.age = 'Yosh 3–99 oraligʻida';
    if (!sameParent) {
      if (!p.first.trim()) err.p_first = 'Ota-ona ismini kiriting';
      if (p.phone.length !== 9) err.p_phone = 'Telefon raqamni toʻliq kiriting';
    }
    if (p.phone2 && p.phone2.length !== 9) err.p_phone2 = 'Raqamni toʻliq kiriting yoki boʻsh qoldiring';
    else if (p.phone2 && p.phone2 === (sameParent ? f.phone : p.phone)) err.p_phone2 = 'Birinchi raqam bilan bir xil';
    setErrors(err);
    if (Object.keys(err).length) return toast.error('Maydonlarni tekshiring');

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('first_name', f.first.trim());
      fd.append('last_name', f.last.trim());
      fd.append('phone_number', phoneFull(f.phone));
      fd.append('password', f.password.trim());
      if (f.age) fd.append('age', String(Number(f.age)));
      if (photo) fd.append('photo', photo, photo.name);
      fd.append('parent_first_name', sameParent ? f.first.trim() : p.first.trim());
      fd.append('parent_last_name', sameParent ? f.last.trim() : p.last.trim() || f.last.trim());
      fd.append('parent_phone_number', phoneFull(sameParent ? f.phone : p.phone));
      if (p.phone2) fd.append('parent_phone_number2', phoneFull(p.phone2));
      const st: any = await studentsApi.create(fd, branchId);

      if (group && st?.id) {
        try {
          await groupStudentsApi.addStudent({ group_id: Number(group.id), student_id: Number(st.id), joined_date: joined });
        } catch (e3: any) {
          toast.error(`Oʻquvchi yaratildi, lekin guruhga qoʻshilmadi: ${e3?.response?.data?.message || 'xatolik'}`);
        }
      }
      toast.success('Oʻquvchi qoʻshildi');
      router.push(st?.id ? `/students/${st.id}` : '/students');
    } catch (e2: any) {
      const m = e2?.response?.data?.message;
      toast.error(Array.isArray(m) ? m[0] : m || e2?.message || 'Qoʻshib boʻlmadi');
      setSaving(false);
    }
  };

  return (
    <Layout>
      <PageShell className="max-w-[1080px]">
        <Link href="/students" className="kit-rise inline-flex items-center gap-1.5 rounded-[10px] px-2 py-1.5 text-[13.5px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
          <ArrowLeft className="size-4" /> Studentlar
        </Link>
        <PageHeader title="Yangi oʻquvchi" subtitle="Oʻquvchi ilovaga telefon raqami va shu parol bilan kiradi." />

        <form onSubmit={submit} noValidate className="mt-1 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-4">
            <FormSection step={1} title="Shaxsiy maʼlumotlar" index={1}>
              <PhotoPicker file={photo} onChange={setPhoto} first={f.first} last={f.last} />
              <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_1fr_110px]">
                <FormField label="Ism" htmlFor="s-first" required error={errors.first}>
                  <Input id="s-first" autoFocus value={f.first} onChange={(e) => set('first', e.target.value)} placeholder="Masalan, Zilola" className={cn(errors.first && 'border-[var(--bad)]')} />
                </FormField>
                <FormField label="Familiya" htmlFor="s-last" required error={errors.last}>
                  <Input id="s-last" value={f.last} onChange={(e) => set('last', e.target.value)} placeholder="Masalan, Tursunova" className={cn(errors.last && 'border-[var(--bad)]')} />
                </FormField>
                <FormField label="Yosh" htmlFor="s-age" error={errors.age}>
                  <Input id="s-age" inputMode="numeric" value={f.age} onChange={(e) => set('age', e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="—" className={cn('tabular', errors.age && 'border-[var(--bad)]')} />
                </FormField>
              </div>
            </FormSection>

            <FormSection step={2} title="Kirish maʼlumotlari" sub="Parolni oʻquvchiga bering; keyin uning sahifasidan almashtirsa boʻladi." index={2}>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Telefon (login)" htmlFor="s-phone" required error={errors.phone}>
                  <PhoneInput id="s-phone" value={f.phone} onChange={(v) => set('phone', v)} invalid={!!errors.phone} />
                </FormField>
                <FormField label="Parol" htmlFor="s-pw" required error={errors.password} hint="Avtomatik yaratildi, oʻzgartirsa boʻladi">
                  <PasswordInput id="s-pw" value={f.password} onChange={(v) => set('password', v)} invalid={!!errors.password} />
                </FormField>
              </div>
              <BranchField value={branchId} onChange={(id) => { setBranchId(id); setGroupId('none'); }} className="mt-4" hint="Oʻquvchi shu filialning roʻyxati, guruhlari va toʻlovlarida koʻrinadi." />
            </FormSection>

            <FormSection step={3} title="Ota-ona" sub="Ota-ona ilovasiga shu raqam bilan kiradi va farzandining davomati, toʻlovlarini koʻradi." index={3}>
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-[var(--border)] px-4 py-3">
                <span className="min-w-0">
                  <span className="block text-[14px] font-medium">Oʻquvchining raqami bilan</span>
                  <span className="block text-[12.5px] text-[var(--muted-foreground)]">Ota-ona akkaunti oʻquvchi raqamiga ochiladi</span>
                </span>
                <Switch checked={sameParent} onCheckedChange={setSameParent} aria-label="Oʻquvchining raqami bilan" />
              </label>
              {!sameParent && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <FormField label="Ota-ona ismi" htmlFor="p-first" required error={errors.p_first}>
                    <Input id="p-first" value={p.first} onChange={(e) => setPar('first', e.target.value)} placeholder="Masalan, Dilnoza" className={cn(errors.p_first && 'border-[var(--bad)]')} />
                  </FormField>
                  <FormField label="Familiyasi" htmlFor="p-last">
                    <Input id="p-last" value={p.last} onChange={(e) => setPar('last', e.target.value)} placeholder={f.last || 'Familiya'} />
                  </FormField>
                  <FormField label="Ota-ona telefoni" htmlFor="p-phone" required error={errors.p_phone} className="sm:col-span-2">
                    <PhoneInput id="p-phone" value={p.phone} onChange={(v) => setPar('phone', v)} invalid={!!errors.p_phone} />
                  </FormField>
                </div>
              )}
              <FormField label="Ota-onaning ikkinchi raqami" htmlFor="p-phone2" error={errors.p_phone2} hint="Ixtiyoriy" className="mt-4">
                <PhoneInput id="p-phone2" value={p.phone2} onChange={(v) => setPar('phone2', v)} invalid={!!errors.p_phone2} />
              </FormField>
            </FormSection>

            <FormSection step={4} title="Guruh" sub="Ixtiyoriy: hoziroq guruhga qoʻshish mumkin." index={4}>
              <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
                <FormField label="Guruh" htmlFor="s-group">
                  <Select value={groupId} onValueChange={setGroupId}>
                    <SelectTrigger id="s-group">
                      <SelectValue placeholder={groups === null ? 'Yuklanmoqda…' : 'Guruhni tanlang'} />
                    </SelectTrigger>
                    <SelectContent className="max-h-[320px]">
                      <SelectItem value="none">Hozircha guruhsiz</SelectItem>
                      {shownGroups.map((g: any) => (
                        <SelectItem key={g.id} value={String(g.id)}>
                          {g.name}
                          {g.mainTeacher ? ` · ${g.mainTeacher.first_name} ${g.mainTeacher.last_name || ''}`.trimEnd() : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField label="Qoʻshilgan sana" htmlFor="s-joined">
                  <Input id="s-joined" type="date" value={joined} onChange={(e) => setJoined(e.target.value)} disabled={!group} className="tabular" />
                </FormField>
              </div>
              {group && (
                <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-[var(--muted-foreground)]">
                  <Users className="size-3.5" /> {group.name}
                  {(group.price ?? group.monthly_price) ? <span>· oylik {formatSum(group.price ?? group.monthly_price)} soʻm</span> : null}
                  {group.room?.name ? <span>· {group.room.name}</span> : null}
                </p>
              )}
            </FormSection>
          </div>

          <div className="space-y-3 lg:sticky lg:top-4">
            <PreviewCard
              title="Yangi oʻquvchi"
              first={f.first}
              last={f.last}
              file={photo}
              rows={[
                { label: 'Login', value: prettyPhone(f.phone) },
                { label: 'Parol', value: f.password, mono: true },
                { label: 'Ota-ona', value: sameParent ? prettyPhone(f.phone) : prettyPhone(p.phone) },
                { label: 'Guruh', value: group?.name },
                ...(br.multi && branchId ? [{ label: 'Filial', value: br.nameOf(branchId) }] : []),
              ]}
            >
              {f.age ? <Chip className="mt-1">{f.age} yosh</Chip> : <Chip icon={Heart} className="mt-1">Oʻquvchi</Chip>}
            </PreviewCard>
            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1" onClick={() => router.push('/students')}>Bekor qilish</Button>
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
