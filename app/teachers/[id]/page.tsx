'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  ArrowLeft, BookOpen, Building2, CalendarCheck, ChevronLeft, ChevronRight, Clock, Copy, DoorOpen, Edit, Eye,
  EyeOff, GraduationCap, KeyRound, Loader2, Mail, MoreVertical, Percent, Phone, Trash2, UserRound, Users, Wallet,
} from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import {
  PageShell, Stats, Panel, PanelBar, PanelTitle, Segmented, Chip, Avatar, EmptyState, PageLoader, formatSum, formatPhoneUz,
} from '@/components/kit';
import { teachersApi } from '@/services/teachersApi';
import { teacherCommissionsApi, type TeacherCommission, type TeacherSalary } from '@/services/teacherCommissionsApi';
import { teacherAttendanceApi, type TeacherAttendanceRecord } from '@/services/teacherAttendanceApi';
import { useBranch } from '@/lib/branch';
import { cn } from '@/lib/utils';

/* eslint-disable @typescript-eslint/no-explicit-any */

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const WEEKDAY = ['Yak', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];
const PARITY: Record<string, string> = { odd: 'Toq kunlar', even: 'Juft kunlar', everyday: 'Har kuni' };
type Tab = 'overview' | 'salary' | 'attendance' | 'groups';

const som = (n: number) => (
  <>
    {formatSum(n)}
    <span className="ml-0.5 text-[0.8em] font-normal text-[var(--faint)]"> soʻm</span>
  </>
);
const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (v?: string | null) => (v ? new Date(v).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '—');

export default function TeacherDetailPage() {
  const router = useRouter();
  const br = useBranch();
  const id = String(useParams().id);

  const [teacher, setTeacher] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('overview');

  const now = new Date();
  const [ym, setYm] = useState({ m: now.getMonth() + 1, y: now.getFullYear() });
  const [salary, setSalary] = useState<TeacherSalary | null | undefined>(undefined);
  const [commission, setCommission] = useState<TeacherCommission | null>(null);
  const [visits, setVisits] = useState<TeacherAttendanceRecord[] | null>(null);
  const [openGroup, setOpenGroup] = useState<number | null>(null);

  const [pctOpen, setPctOpen] = useState(false);
  const [pct, setPct] = useState('');
  const [pctBusy, setPctBusy] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [pw, setPw] = useState('');
  const [pwShow, setPwShow] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [delOpen, setDelOpen] = useState(false);
  const [delBusy, setDelBusy] = useState(false);

  useEffect(() => {
    let live = true;
    setLoading(true);
    teachersApi
      .getById(id)
      .then((t) => live && setTeacher(t))
      .catch(() => live && setTeacher(null))
      .finally(() => live && setLoading(false));
    teacherCommissionsApi
      .getAll()
      .then((list) => live && setCommission(list.find((c) => String(c.teacher_id) === id) || null))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [id]);

  // The month's salary (attendance-weighted) and the teacher's check-ins at the center.
  const loadMonth = useCallback(async () => {
    setSalary(undefined);
    setVisits(null);
    const last = new Date(ym.y, ym.m, 0).getDate();
    const [s, v] = await Promise.allSettled([
      teacherCommissionsApi.getSalaries(ym.m, ym.y),
      teacherAttendanceApi.getAllRecords({ teacher_id: Number(id), start_date: `${ym.y}-${pad(ym.m)}-01`, end_date: `${ym.y}-${pad(ym.m)}-${last}`, limit: 100 }),
    ]);
    setSalary(s.status === 'fulfilled' ? s.value.find((t) => String(t.teacher_id) === id) || null : null);
    setVisits(v.status === 'fulfilled' ? ((v.value as any)?.data ?? (Array.isArray(v.value) ? v.value : [])) : []);
  }, [id, ym]);
  useEffect(() => {
    void loadMonth();
  }, [loadMonth]);

  const groups = useMemo(() => {
    if (!teacher) return [] as any[];
    return [
      ...(teacher.mainGroups || []).map((g: any) => ({ ...g, role: 'main' })),
      ...(teacher.supportGroups || []).map((g: any) => ({ ...g, role: 'support' })),
    ];
  }, [teacher]);
  const studentsTotal = groups.reduce((s: number, g: any) => s + (Number(g.student_count) || 0), 0);

  const upcoming = useMemo(() => {
    const t0 = Date.now();
    return groups
      .flatMap((g: any) => (g.lessons || []).map((l: any) => ({ ...l, group: g.name, gid: g.id, room: g.room?.name })))
      .filter((l: any) => new Date(`${String(l.date).slice(0, 10)}T${(l.time || '23:59').slice(0, 5)}`).getTime() >= t0 - 3600_000)
      .sort((a: any, b: any) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
      .slice(0, 6);
  }, [groups]);

  const shiftMonth = (d: number) => setYm(({ m, y }) => {
    const n = m + d;
    return n < 1 ? { m: 12, y: y - 1 } : n > 12 ? { m: 1, y: y + 1 } : { m: n, y };
  });

  const copy = (v: string, what: string) => {
    void navigator.clipboard?.writeText(v);
    toast.success(`${what} nusxalandi`);
  };

  const savePct = async () => {
    const n = Number(pct.replace(',', '.'));
    if (!Number.isFinite(n) || n < 0 || n > 100) return toast.error('0 dan 100 gacha foiz kiriting');
    setPctBusy(true);
    try {
      const c = commission ? await teacherCommissionsApi.update(commission.id, { percentage: n }) : await teacherCommissionsApi.create({ teacher_id: Number(id), percentage: n });
      setCommission(c);
      setPctOpen(false);
      toast.success('Foiz saqlandi');
      void loadMonth();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Saqlab boʻlmadi');
    } finally {
      setPctBusy(false);
    }
  };

  const savePw = async () => {
    if (pw.trim().length < 6) return toast.error('Parol kamida 6 belgi boʻlsin');
    setPwBusy(true);
    try {
      await teachersApi.update(id, { password: pw.trim() } as any);
      setTeacher((t: any) => ({ ...t, password: pw.trim() }));
      setPwOpen(false);
      setPw('');
      toast.success('Parol yangilandi');
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Saqlab boʻlmadi');
    } finally {
      setPwBusy(false);
    }
  };

  const remove = async () => {
    setDelBusy(true);
    try {
      await teachersApi.delete(id);
      toast.success('Oʻqituvchi oʻchirildi');
      router.push('/teachers');
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Oʻchirib boʻlmadi');
      setDelBusy(false);
    }
  };

  if (loading)
    return (
      <Layout>
        <PageLoader />
      </Layout>
    );

  if (!teacher)
    return (
      <Layout>
        <PageShell>
          <EmptyState icon={UserRound} title="Oʻqituvchi topilmadi" text="U oʻchirilgan boʻlishi yoki boshqa markazga tegishli boʻlishi mumkin.">
            <Button variant="outline" size="sm" onClick={() => router.push('/teachers')}>
              <ArrowLeft /> Roʻyxatga qaytish
            </Button>
          </EmptyState>
        </PageShell>
      </Layout>
    );

  const fullName = `${teacher.first_name || ''} ${teacher.last_name || ''}`.trim();
  const photo = teacher.photo ? (/^https?:/.test(teacher.photo) ? teacher.photo : `${process.env.NEXT_PUBLIC_API_URL}/uploads/teachers/${teacher.photo}`) : null;
  const branchName = br.multi ? br.nameOf(teacher.branch_id) : null;
  const monthLabel = `${MONTHS[ym.m - 1]} ${ym.y}`;
  const percentage = salary?.percentage ?? commission?.percentage ?? null;
  const workedDays = new Set((visits || []).map((v) => String(v.date || v.check_in).slice(0, 10))).size;

  return (
    <Layout>
      <PageShell>
        {/* Back + actions */}
        <div className="kit-rise flex items-center justify-between gap-2" style={{ ['--i' as string]: 0 }}>
          <Link href="/teachers" className="inline-flex items-center gap-1.5 rounded-[10px] px-2 py-1.5 text-[13.5px] font-medium text-[var(--muted-foreground)] transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] hover:text-[var(--foreground)]">
            <ArrowLeft className="size-4" /> Oʻqituvchilar
          </Link>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={() => router.push(`/teachers/${id}/edit`)}>
              <Edit /> <span className="hidden sm:inline">Tahrirlash</span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" aria-label="Boshqa amallar">
                  <MoreVertical />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[210px]">
                <DropdownMenuItem onClick={() => { setPct(percentage != null ? String(percentage) : ''); setPctOpen(true); }}>
                  <Percent className="mr-2 h-4 w-4" /> Oylik foizini belgilash
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setPwOpen(true)}>
                  <KeyRound className="mr-2 h-4 w-4" /> Parolni oʻzgartirish
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push(`/teachers/${id}/payments`)}>
                  <Wallet className="mr-2 h-4 w-4" /> Batafsil toʻlovlar hisoboti
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setDelOpen(true)} className="text-[var(--bad)] focus:text-[var(--bad)]">
                  <Trash2 className="mr-2 h-4 w-4" /> Oʻchirish
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Hero */}
        <section className="kit-rise lg-surface relative mt-3 overflow-hidden rounded-[24px] p-5 md:p-6" style={{ ['--i' as string]: 1 }}>
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full opacity-60 blur-3xl" style={{ background: 'radial-gradient(closest-side, var(--accent-soft), transparent)' }} />
          <div className="relative flex flex-col gap-5 md:flex-row md:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <Avatar src={photo} first={teacher.first_name} last={teacher.last_name} seed={teacher.id} size={72} />
              <div className="min-w-0">
                <h1 className="truncate text-[24px] font-semibold leading-tight tracking-[-0.022em] md:text-[28px]">{fullName}</h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--muted-foreground)]">
                  <span className="tabular">ID {teacher.id}</span>
                  {teacher.phone_number && (
                    <button type="button" onClick={() => copy(teacher.phone_number, 'Telefon')} className="tabular inline-flex items-center gap-1 hover:text-[var(--foreground)]" title="Nusxalash">
                      <Phone className="size-3.5" /> {formatPhoneUz(teacher.phone_number)}
                    </button>
                  )}
                  {teacher.gmail && (
                    <span className="inline-flex min-w-0 items-center gap-1">
                      <Mail className="size-3.5 shrink-0" /> <span className="truncate">{teacher.gmail}</span>
                    </span>
                  )}
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <Chip tone={teacher.teacher_type === 'MAIN_TEACHER' ? 'accent' : 'neutral'} icon={GraduationCap}>
                    {teacher.teacher_type === 'MAIN_TEACHER' ? 'Asosiy oʻqituvchi' : 'Yordamchi oʻqituvchi'}
                  </Chip>
                  {branchName && <Chip icon={Building2}>{branchName}</Chip>}
                  {percentage != null && <Chip tone="violet" icon={Percent}>{percentage}% oylik</Chip>}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-2 sm:flex-row md:flex-col md:items-stretch">
              <div className="rounded-[16px] bg-[color-mix(in_oklab,var(--ok)_10%,transparent)] px-4 py-3">
                <p className="text-[12px] font-medium text-[var(--muted-foreground)]">{monthLabel} oyligi</p>
                <p className="tabular mt-1 text-[24px] font-semibold leading-none tracking-[-0.02em] text-[var(--foreground)]">
                  {salary === undefined ? <Loader2 className="size-5 animate-spin text-[var(--faint)]" /> : som(salary?.salary || 0)}
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="mt-3">
          <Stats
            items={[
              { label: 'Guruhlar', value: groups.length, icon: BookOpen, tone: 'accent', hint: `${(teacher.mainGroups || []).length} asosiy` },
              { label: 'Oʻquvchilar', value: studentsTotal, icon: Users, tone: 'teal' },
              { label: 'Tushgan toʻlov', value: salary ? formatSum(salary.groups.reduce((t, g: any) => t + (Number(g.paid_total) || 0), 0)) : '—', icon: Wallet, tone: 'ok', hint: salary ? `${salary.paid_students}/${salary.total_students} toʻlagan` : undefined },
              { label: 'Markazga kelgan', value: visits ? workedDays : '—', icon: CalendarCheck, tone: 'violet', hint: 'kun' },
            ]}
          />
        </div>

        {/* Tabs */}
        <div className="kit-rise mt-4" style={{ ['--i' as string]: 2 }}>
          <Segmented<Tab>
            id="teacher-tabs"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'overview', label: 'Umumiy' },
              { value: 'salary', label: 'Oylik va toʻlovlar' },
              { value: 'attendance', label: 'Davomat', count: visits?.length },
              { value: 'groups', label: 'Guruhlar', count: groups.length },
            ]}
          />
        </div>

        {(tab === 'salary' || tab === 'attendance') && (
          <div className="mt-3 flex items-center gap-1.5">
            <Button variant="outline" size="icon" aria-label="Oldingi oy" onClick={() => shiftMonth(-1)}><ChevronLeft /></Button>
            <span className="tabular min-w-[132px] text-center text-[14px] font-semibold">{monthLabel}</span>
            <Button variant="outline" size="icon" aria-label="Keyingi oy" onClick={() => shiftMonth(1)}><ChevronRight /></Button>
          </div>
        )}

        <div className="mt-3">
          {tab === 'overview' && (
            <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <Panel index={3}>
                <PanelBar><PanelTitle title="Maʼlumotlar" /></PanelBar>
                <dl className="divide-y divide-[var(--border)]">
                  <InfoRow label="Ism familiya">{fullName}</InfoRow>
                  <InfoRow label="Telefon (login)"><span className="tabular">{formatPhoneUz(teacher.phone_number) || '—'}</span></InfoRow>
                  <InfoRow label="Email">{teacher.gmail || '—'}</InfoRow>
                  <InfoRow label="Parol">
                    {teacher.password ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-mono text-[13px]">{pwShow ? teacher.password : '••••••••'}</span>
                        <button type="button" aria-label={pwShow ? 'Yashirish' : 'Koʻrsatish'} onClick={() => setPwShow((v) => !v)} className="text-[var(--faint)] hover:text-[var(--foreground)]">
                          {pwShow ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                        <button type="button" aria-label="Nusxalash" onClick={() => copy(teacher.password, 'Parol')} className="text-[var(--faint)] hover:text-[var(--foreground)]"><Copy className="size-4" /></button>
                      </span>
                    ) : '—'}
                  </InfoRow>
                  <InfoRow label="Lavozim">{teacher.teacher_type === 'MAIN_TEACHER' ? 'Asosiy oʻqituvchi' : 'Yordamchi oʻqituvchi'}</InfoRow>
                  {branchName && <InfoRow label="Filial">{branchName}</InfoRow>}
                  <InfoRow label="Oylik foizi">
                    <button type="button" onClick={() => { setPct(percentage != null ? String(percentage) : ''); setPctOpen(true); }} className="font-semibold text-[var(--accent)] hover:underline">
                      {percentage != null ? `${percentage}%` : 'Belgilash'}
                    </button>
                  </InfoRow>
                </dl>
              </Panel>

              <Panel index={4}>
                <PanelBar><PanelTitle title="Yaqin darslar" meta={upcoming.length ? `${upcoming.length} ta` : undefined} /></PanelBar>
                {upcoming.length === 0 ? (
                  <p className="px-5 py-10 text-center text-[13.5px] text-[var(--muted-foreground)]">Rejalashtirilgan dars yoʻq</p>
                ) : (
                  <ul className="divide-y divide-[var(--border)]">
                    {upcoming.map((l: any) => {
                      const d = new Date(String(l.date).slice(0, 10));
                      return (
                        <li key={`${l.gid}-${l.id}`}>
                          <Link href={`/groups/${l.gid}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)]">
                            <span className="grid w-12 shrink-0 place-items-center rounded-[12px] bg-[color-mix(in_oklab,var(--accent)_10%,transparent)] py-1.5 text-center leading-tight">
                              <span className="text-[11px] font-medium text-[var(--accent)]">{WEEKDAY[d.getDay()]}</span>
                              <span className="tabular text-[17px] font-semibold">{d.getDate()}</span>
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-medium">{l.group}</span>
                              <span className="block truncate text-[12.5px] text-[var(--muted-foreground)]">
                                {MONTHS[d.getMonth()]} · {(l.time || '').slice(0, 5)}{l.room ? ` · ${l.room}` : ''}
                              </span>
                            </span>
                            <Clock className="size-4 shrink-0 text-[var(--faint)]" />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Panel>
            </div>
          )}

          {tab === 'salary' && (
            <div className="space-y-3">
              {salary === undefined ? (
                <Panel><PageLoader inline /></Panel>
              ) : !salary || salary.groups.length === 0 ? (
                <Panel>
                  <EmptyState icon={Wallet} title="Bu oy uchun hisob yoʻq" text="Oʻqituvchining guruhida oʻquvchi yoki bu oyda dars boʻlmagan." />
                </Panel>
              ) : (
                <>
                  <Panel index={3}>
                    <div className="grid gap-px bg-[var(--border)] sm:grid-cols-3">
                      <Sum label="Oʻquvchilar toʻlagan" value={som(salary.groups.reduce((s, g: any) => s + (Number(g.paid_total) || 0), 0))} />
                      <Sum label="Davomat boʻyicha hisobga olingan" value={som(salary.total_payments)} hint="kelgan darslar ulushi" />
                      <Sum label={`Oylik · ${salary.percentage}%`} value={som(salary.salary)} strong />
                    </div>
                    <p className="border-t border-[var(--border)] px-4 py-2.5 text-[12.5px] text-[var(--muted-foreground)]">
                      Har bir oʻquvchining toʻlovi oyda kelgan darslari ulushida hisobga olinadi: masalan, 12 darsdan 9 tasiga kelgan boʻlsa, toʻlovining 9/12 qismi.
                    </p>
                  </Panel>

                  {salary.groups.map((g: any, gi) => {
                    const open = openGroup === g.group_id || salary.groups.length === 1;
                    return (
                      <Panel key={g.group_id} index={4 + gi}>
                        <button type="button" onClick={() => setOpenGroup(open && salary.groups.length > 1 ? null : g.group_id)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 text-left transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)]">
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[15px] font-semibold">{g.group_name}</span>
                            <span className="block text-[12.5px] text-[var(--muted-foreground)]">
                              {g.lessons ?? '—'} dars · {g.paid_students}/{g.total_students} toʻlagan · narx {formatSum(g.monthly_price)}
                            </span>
                          </span>
                          <span className="text-right">
                            <span className="tabular block text-[15px] font-semibold">{som(Math.round((Number(g.total) || 0) * (salary.percentage / 100)))}</span>
                            <span className="block text-[12px] text-[var(--faint)]">ustozga</span>
                          </span>
                          <ChevronRight className={cn('size-4 text-[var(--faint)] transition-transform', open && 'rotate-90')} />
                        </button>
                        {open && (
                          <div className="overflow-x-auto border-t border-[var(--border)]">
                            <table className="w-full min-w-[560px] text-[13.5px]">
                              <thead>
                                <tr className="text-left text-[12px] text-[var(--muted-foreground)]">
                                  <th className="px-4 py-2 font-medium">Oʻquvchi</th>
                                  <th className="px-3 py-2 text-center font-medium">Davomat</th>
                                  <th className="px-3 py-2 text-right font-medium">Toʻlagan</th>
                                  <th className="px-3 py-2 text-right font-medium">Hisobga olingan</th>
                                  <th className="px-4 py-2 text-right font-medium">Ustozga</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--border)]">
                                {g.students.map((st: any) => {
                                  const ratio = st.lessons ? Math.round(((st.attended || 0) / st.lessons) * 100) : 0;
                                  return (
                                    <tr key={st.id}>
                                      <td className="px-4 py-2.5">
                                        <Link href={`/students/${st.id}`} className="font-medium hover:text-[var(--accent)]">{st.first_name} {st.last_name}</Link>
                                      </td>
                                      <td className="px-3 py-2.5">
                                        <div className="mx-auto flex w-[110px] items-center gap-2">
                                          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]">
                                            <span className="block h-full rounded-full bg-[var(--ok)]" style={{ width: `${Math.min(100, ratio)}%` }} />
                                          </span>
                                          <span className="tabular w-[42px] text-right text-[12.5px] text-[var(--muted-foreground)]">{st.attended ?? 0}/{st.lessons ?? 0}</span>
                                        </div>
                                      </td>
                                      <td className="tabular px-3 py-2.5 text-right">
                                        {st.paid_amount ? formatSum(st.paid_amount) : <span className="text-[var(--bad)]">toʻlamagan</span>}
                                      </td>
                                      <td className="tabular px-3 py-2.5 text-right text-[var(--muted-foreground)]">{formatSum(st.counted || 0)}</td>
                                      <td className="tabular px-4 py-2.5 text-right font-semibold">{formatSum(st.share || 0)}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </Panel>
                    );
                  })}
                  <div className="flex justify-end">
                    <Button variant="outline" size="sm" onClick={() => router.push(`/teachers/${id}/payments`)}>
                      <Wallet /> Batafsil toʻlovlar hisoboti
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'attendance' && (
            <Panel index={3}>
              <PanelBar><PanelTitle title="Markazga kelib-ketish" meta={visits ? `${workedDays} kun` : undefined} /></PanelBar>
              {visits === null ? (
                <PageLoader inline />
              ) : visits.length === 0 ? (
                <p className="px-5 py-12 text-center text-[13.5px] text-[var(--muted-foreground)]">Bu oyda kelib-ketish belgilanmagan</p>
              ) : (
                <ul className="divide-y divide-[var(--border)]">
                  {[...visits].sort((a, b) => String(b.check_in).localeCompare(String(a.check_in))).map((v) => {
                    const d = new Date(v.check_in);
                    const mins = v.check_out ? Math.round((new Date(v.check_out).getTime() - d.getTime()) / 60000) : null;
                    return (
                      <li key={v.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                        <span className="grid w-12 shrink-0 place-items-center rounded-[12px] bg-[color-mix(in_oklab,var(--violet)_10%,transparent)] py-1.5 text-center leading-tight">
                          <span className="text-[11px] font-medium text-[var(--violet)]">{WEEKDAY[d.getDay()]}</span>
                          <span className="tabular text-[17px] font-semibold">{d.getDate()}</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="tabular block font-medium">{hhmm(v.check_in)} – {v.check_out ? hhmm(v.check_out) : '…'}</span>
                          <span className="block text-[12.5px] text-[var(--muted-foreground)]">
                            {mins != null ? `${Math.floor(mins / 60)} soat ${mins % 60} daqiqa` : 'Hali chiqmagan'}
                          </span>
                        </span>
                        <Chip tone={v.status === 'checked_out' ? 'ok' : 'warn'} dot>{v.status === 'checked_out' ? 'Ketdi' : 'Markazda'}</Chip>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          )}

          {tab === 'groups' && (
            groups.length === 0 ? (
              <Panel><EmptyState icon={BookOpen} title="Guruh biriktirilmagan" text="Oʻqituvchini guruh sahifasidan biriktirish mumkin." /></Panel>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {groups.map((g: any, i: number) => {
                  const cap = Number(g.room?.capacity) || 0;
                  const count = Number(g.student_count) || 0;
                  return (
                    <Link key={`${g.role}-${g.id}`} href={`/groups/${g.id}`} className="kit-rise lg-surface group block rounded-[20px] p-4 transition-[transform,box-shadow] duration-200 hover:-translate-y-px hover:shadow-[0_12px_28px_-18px_rgb(15_23_42/0.35)]" style={{ ['--i' as string]: 3 + i }}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[15px] font-semibold group-hover:text-[var(--accent)]">{g.name}</p>
                          {g.level && <p className="truncate text-[12.5px] text-[var(--muted-foreground)]">{g.level.name}{g.level.title ? ` · ${g.level.title}` : ''}</p>}
                        </div>
                        <Chip tone={g.role === 'main' ? 'accent' : 'neutral'}>{g.role === 'main' ? 'Asosiy' : 'Yordamchi'}</Chip>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-2 text-[13px]">
                        <Mini icon={Users} label="Oʻquvchi">{count}{cap ? <span className="text-[var(--faint)]"> / {cap}</span> : null}</Mini>
                        <Mini icon={Wallet} label="Narx">{g.kp ? formatSum(g.kp) : '—'}</Mini>
                        <Mini icon={DoorOpen} label="Xona">{g.room?.name || '—'}</Mini>
                        <Mini icon={Clock} label="Jadval">{g.lessons?.[0] ? `${PARITY[g.lessons[0].parity] || ''} ${(g.lessons[0].time || '').slice(0, 5)}`.trim() : '—'}</Mini>
                      </div>
                      {cap > 0 && (
                        <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]">
                          <span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${Math.min(100, (count / cap) * 100)}%` }} />
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            )
          )}
        </div>
      </PageShell>

      {/* Salary percentage */}
      <Dialog open={pctOpen} onOpenChange={setPctOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Oylik foizi</DialogTitle>
            <DialogDescription>Oʻquvchilar toʻlovining (davomat ulushida) necha foizi {fullName}ga oylik boʻladi.</DialogDescription>
          </DialogHeader>
          <div className="relative">
            <Input autoFocus inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value.replace(/[^\d.,]/g, '').slice(0, 5))} placeholder="Masalan, 40" className="tabular pr-9 text-[16px]" onKeyDown={(e) => e.key === 'Enter' && savePct()} />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--faint)]">%</span>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPctOpen(false)}>Bekor qilish</Button>
            <Button onClick={savePct} disabled={pctBusy}>{pctBusy && <Loader2 className="animate-spin" />} Saqlash</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Password */}
      <Dialog open={pwOpen} onOpenChange={(o) => { setPwOpen(o); if (!o) setPw(''); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Yangi parol</DialogTitle>
            <DialogDescription>{fullName} ilovaga shu parol bilan kiradi.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="t-pw">Parol</Label>
            <Input id="t-pw" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Kamida 6 belgi" onKeyDown={(e) => e.key === 'Enter' && savePw()} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPwOpen(false)}>Bekor qilish</Button>
            <Button onClick={savePw} disabled={pwBusy}>{pwBusy && <Loader2 className="animate-spin" />} Saqlash</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete */}
      <Dialog open={delOpen} onOpenChange={setDelOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Oʻqituvchini oʻchirasizmi?</DialogTitle>
            <DialogDescription>{fullName} tizimdan oʻchiriladi. Uning guruhlari oʻqituvchisiz qoladi.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDelOpen(false)}>Bekor qilish</Button>
            <Button variant="destructive" onClick={remove} disabled={delBusy}>{delBusy ? <Loader2 className="animate-spin" /> : <Trash2 />} Oʻchirish</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <dt className="shrink-0 text-[13px] text-[var(--muted-foreground)]">{label}</dt>
      <dd className="min-w-0 truncate text-right text-[14px] font-medium">{children}</dd>
    </div>
  );
}

function Sum({ label, value, hint, strong }: { label: string; value: React.ReactNode; hint?: string; strong?: boolean }) {
  return (
    <div className={cn('bg-[var(--card)] px-4 py-3.5', strong && 'bg-[color-mix(in_oklab,var(--ok)_8%,var(--card))]')}>
      <p className="text-[12.5px] font-medium text-[var(--muted-foreground)]">{label}</p>
      <p className={cn('tabular mt-1.5 text-[20px] font-semibold leading-none tracking-[-0.02em]', strong && 'text-[var(--ok)]')}>{value}</p>
      {hint && <p className="mt-1 text-[11.5px] text-[var(--faint)]">{hint}</p>}
    </div>
  );
}

function Mini({ icon: Icon, label, children }: { icon: React.ComponentType<{ className?: string }>; label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-[12px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-3 py-2">
      <p className="flex items-center gap-1 text-[11.5px] text-[var(--muted-foreground)]"><Icon className="size-3" /> {label}</p>
      <p className="tabular mt-0.5 truncate font-medium">{children}</p>
    </div>
  );
}
