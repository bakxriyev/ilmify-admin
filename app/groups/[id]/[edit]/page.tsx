'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { ArrowLeft, Check, ChevronsUpDown, DoorOpen, Loader2, Save } from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Avatar, EmptyState, PageLoader, PageShell } from '@/components/kit';
import { BranchField } from '@/components/shell/BranchField';
import { GroupTypePicker, groupType, type GroupType } from '@/components/groups/GroupType';
import { LessonsManager } from '@/components/groups/LessonsManager';
import { groupsApi, type Group } from '@/services/groupsApi';
import { teachersApi, type Teacher } from '@/services/teachersApi';
import { roomsApi, type Room } from '@/services/roomsApi';
import { teacherPhoto } from '@/lib/photos';
import { cn } from '@/lib/utils';

const PRICES = [500000, 580000, 600000, 700000];
const money = (n: number) => n.toLocaleString('ru-RU').replace(/,/g, ' ');

type Form = { type: GroupType; name: string; price: string; teacher: string; support: string; room: string; branch: number | null };

const toForm = (g: any): Form => ({
  type: groupType(g.group_type).key,
  name: g.name || '',
  price: Number(g.monthly_price) ? String(Math.round(Number(g.monthly_price))) : '',
  teacher: g.teacher_id ? String(g.teacher_id) : '',
  support: g.support_teacher_id ? String(g.support_teacher_id) : '',
  room: g.room_id ? String(g.room_id) : '',
  branch: g.branch_id ? Number(g.branch_id) : null,
});

export default function EditGroupPage() {
  const router = useRouter();
  const groupId = useParams().id as string;

  const [group, setGroup] = useState<Group | null>(null);
  const [saved, setSaved] = useState<Form | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [moveStudents, setMoveStudents] = useState(true);
  const set = (p: Partial<Form>) => setForm((f) => (f ? { ...f, ...p } : f));

  useEffect(() => {
    (async () => {
      try {
        const [g, t, r] = await Promise.all([groupsApi.getById(groupId), teachersApi.getAll({ limit: 1000 }), roomsApi.getAll()]);
        setGroup(g);
        setSaved(toForm(g));
        setForm(toForm(g));
        setTeachers(t.data);
        setRooms(Array.isArray(r) ? r : (r as any)?.data ?? []);
      } catch (err: any) {
        toast.error(err.message || 'Maʼlumotlarni yuklashda xatolik');
      } finally {
        setLoading(false);
      }
    })();
  }, [groupId]);

  if (loading) return <Layout><PageShell><PageLoader /></PageShell></Layout>;

  if (!group || !form || !saved) {
    return (
      <Layout>
        <PageShell>
          <EmptyState icon={DoorOpen} title="Guruh topilmadi" />
          <div className="text-center"><Button variant="outline" asChild><Link href="/groups"><ArrowLeft /> Guruhlarga qaytish</Link></Button></div>
        </PageShell>
      </Layout>
    );
  }

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const moved = !!form.branch && saved.branch !== form.branch;
  // Teachers and rooms of the chosen branch, always keeping what is already chosen.
  const inBranch = (x: any, id: string) => String(x.id) === id || !form.branch || x.branch_id == null || Number(x.branch_id) === form.branch;
  const mains = teachers.filter((t) => (t.teacher_type === 'MAIN_TEACHER' && inBranch(t, form.teacher)) || String(t.id) === form.teacher);
  const supports = teachers.filter((t) => (t.teacher_type === 'SUPPORT' && inBranch(t, form.support)) || String(t.id) === form.support);
  const branchRooms = rooms.filter((r) => inBranch(r, form.room));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return void toast.error('Guruh nomi majburiy');
    if (!form.teacher) return void toast.error('Asosiy o‘qituvchini tanlang');
    setBusy(true);
    try {
      await groupsApi.update(groupId, {
        name: form.name.trim(),
        group_type: form.type,
        teacher_id: Number(form.teacher),
        support_teacher_id: form.support ? Number(form.support) : null,
        room_id: form.room ? Number(form.room) : null,
        monthly_price: Number(form.price || 0),
        ...(moved ? { branch_id: form.branch, move_students: moveStudents } : {}),
      } as any);
      toast.success(moved ? 'Guruh boshqa filialga o‘tkazildi' : 'Guruh saqlandi');
      router.push(moved ? '/groups' : `/groups/${groupId}`);
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || 'Guruhni saqlashda xatolik');
      setBusy(false);
    }
  };

  const card = 'lg-surface space-y-4 rounded-[22px] p-4 md:p-5';
  const chip = (on: boolean) =>
    cn('rounded-full border px-3 py-1.5 text-[12.5px] font-medium tabular-nums transition-colors',
      on ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]' : 'border-[var(--border)] hover:border-[var(--accent)]');

  return (
    <Layout>
      <PageShell className="space-y-4">
        <header className="kit-rise flex flex-wrap items-center gap-3">
          <Link href={`/groups/${groupId}`} aria-label="Guruhga qaytish" className="grid size-10 shrink-0 place-items-center rounded-full border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--accent-soft)]">
            <ArrowLeft className="size-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[24px] font-semibold tracking-[-0.022em] md:text-[28px]">{saved.name}</h1>
            <p className="text-[13px] text-[var(--muted-foreground)]">Guruhni tahrirlash{dirty && <span className="ml-2 font-medium text-[var(--accent-ink)]">· saqlanmagan o‘zgarishlar bor</span>}</p>
          </div>
          {dirty && <Button type="button" variant="outline" disabled={busy} onClick={() => setForm(saved)}>Bekor qilish</Button>}
          <Button type="submit" form="group-form" disabled={busy || !dirty}>
            {busy ? <Loader2 className="animate-spin" /> : <Save />} Saqlash
          </Button>
        </header>

        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
          <form id="group-form" onSubmit={submit} className="min-w-0 space-y-4">
            <section className={card}>
              <h2 className="text-[16px] font-semibold">Asosiy maʼlumotlar</h2>
              <BranchField value={form.branch} onChange={(branch) => set({ branch })} autoDefault={false} />
              {moved && (
                <label className="flex cursor-pointer items-start gap-2.5 rounded-[14px] bg-[var(--accent-soft)] px-3 py-2.5 text-[13px]">
                  <input type="checkbox" checked={moveStudents} onChange={(e) => setMoveStudents(e.target.checked)} className="mt-0.5 size-4 accent-[var(--accent)]" />
                  <span>Guruhdagi o‘quvchilarni ham shu filialga o‘tkazish<span className="block text-[12px] text-[var(--muted-foreground)]">To‘lovlar guruh bilan birga o‘tadi.</span></span>
                </label>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="name">Guruh nomi</Label>
                <Input id="name" value={form.name} onChange={(e) => set({ name: e.target.value })} className="h-11" />
              </div>
              <div className="space-y-1.5">
                <Label>Guruh turi</Label>
                <GroupTypePicker value={form.type} onChange={(type) => set({ type })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="price">Oylik to‘lov</Label>
                <div className="relative">
                  <Input id="price" inputMode="numeric" value={form.price ? money(Number(form.price)) : ''} onChange={(e) => set({ price: e.target.value.replace(/\D/g, '').slice(0, 9) })} placeholder="600 000" className="h-11 pr-14 tabular-nums" />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-[var(--faint)]">so‘m</span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {PRICES.map((p) => (
                    <button key={p} type="button" className={chip(Number(form.price) === p)} onClick={() => set({ price: String(p) })}>{money(p)}</button>
                  ))}
                </div>
              </div>
            </section>

            <section className={card}>
              <h2 className="text-[16px] font-semibold">O‘qituvchilar</h2>
              <TeacherPicker label="Asosiy o‘qituvchi" list={mains} value={form.teacher} onChange={(teacher) => set({ teacher })} />
              <TeacherPicker label="Yordamchi o‘qituvchi" list={supports} value={form.support} onChange={(support) => set({ support })} optional />
            </section>

            <section className={card}>
              <h2 className="text-[16px] font-semibold">Xona</h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[{ id: '', name: 'Xonasiz', capacity: 0 }, ...branchRooms].map((r) => {
                  const id = String(r.id);
                  const on = form.room === id;
                  return (
                    <button key={id || 'none'} type="button" aria-pressed={on} onClick={() => set({ room: id })}
                      className={cn('rounded-[14px] border px-3 py-2.5 text-left transition-colors', on ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)] hover:border-[var(--accent)]')}>
                      <span className="flex items-center gap-1.5 text-[13.5px] font-semibold">
                        <DoorOpen className="size-3.5 shrink-0 text-[var(--faint)]" />
                        <span className="truncate">{r.name}</span>
                      </span>
                      <span className="block text-[11.5px] text-[var(--faint)]">{id ? `${r.capacity} o‘rin` : 'tanlanmagan'}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </form>

          <div className="min-w-0 space-y-2">
            <LessonsManager groupId={Number(groupId)} parity={(group as any).parity} weekdays={(group as any).weekdays} />
            <p className="px-2 text-[12px] text-[var(--faint)]">Dars qo‘shish va o‘chirish darhol saqlanadi.</p>
          </div>
        </div>
      </PageShell>
    </Layout>
  );
}

function TeacherPicker({ label, list, value, onChange, optional }: {
  label: string; list: Teacher[]; value: string; onChange: (id: string) => void; optional?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const chosen = list.find((t) => String(t.id) === value);
  const pick = (id: string) => {
    onChange(id);
    setOpen(false);
  };
  const face = (t: Teacher, size: number) => <Avatar src={teacherPhoto(t.photo)} first={t.first_name} last={t.last_name} seed={`t${t.id}`} size={size} />;

  return (
    <div className="space-y-1.5">
      <Label>{label}{optional && <span className="ml-1 font-normal text-[var(--faint)]">(ixtiyoriy)</span>}</Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" role="combobox" aria-expanded={open} aria-label={label} className="flex h-14 w-full items-center gap-3 rounded-[14px] border border-[var(--border)] px-3 text-left transition-colors hover:border-[var(--accent)]">
            {chosen ? face(chosen, 36) : <span className="size-9 shrink-0 rounded-full border border-dashed border-[var(--border)]" />}
            <span className={cn('min-w-0 flex-1 truncate text-[14px]', chosen ? 'font-semibold' : 'text-[var(--faint)]')}>
              {chosen ? `${chosen.first_name} ${chosen.last_name}` : 'Tanlang'}
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-[var(--faint)]" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-0">
          <Command>
            <CommandInput placeholder="Qidirish…" />
            <CommandList>
              <CommandEmpty>O‘qituvchi topilmadi</CommandEmpty>
              <CommandGroup>
                {optional && <CommandItem value="tanlanmagan yo‘q" onSelect={() => pick('')}>Tanlanmagan</CommandItem>}
                {list.map((t) => (
                  <CommandItem key={t.id} value={`${t.first_name} ${t.last_name} ${t.id}`} onSelect={() => pick(String(t.id))} className="gap-2.5">
                    {face(t, 28)}
                    <span className="min-w-0 flex-1 truncate">{t.first_name} {t.last_name}</span>
                    {String(t.id) === value && <Check className="size-4 text-[var(--accent)]" />}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
