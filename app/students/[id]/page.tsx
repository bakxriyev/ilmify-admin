'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Building2, Calendar, CalendarDays, Check, CheckCircle, ChevronLeft, ChevronRight, Clock, Coins,
  Copy, DoorOpen, Edit, Eye, EyeOff, GraduationCap, Heart, KeyRound, Loader2, MoreVertical, Phone, Send,
  Trash2, UserRound, Users, Wallet, X, XCircle, AlertCircle, BookOpen,
} from 'lucide-react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import {
  PageShell, Stats, Panel, PanelBar, Segmented, Chip, Status, Avatar, Person, EmptyState, PageLoader,
  IconButton, formatSum, formatPhoneUz, formatDateShort,
} from '@/components/kit';
import { studentsApi } from '@/services/studentApi';
import { paymentsApi } from '@/services/paymentsApi';
import { CallDialog } from '@/components/people/CallDialog';
import { ParentDialog } from '@/components/people/ParentDialog';
import { PayDebtDialog } from '@/components/payments/PayDebtDialog';
import { StudentFinance } from '@/components/finance/StudentFinance';
import { StudentReferral } from '@/components/referral/StudentReferral';
import { attendanceApi } from '@/services/attendanceApi';
import { useBranch } from '@/lib/branch';
import api from '@/lib/api';
import { tgAdminApi, apiMessage } from '@/services/tgAdminApi';
import { LOGIN_TEMPLATE } from '@/lib/tgStarters';
import { cn } from '@/lib/utils';
import { studentPhoto } from '@/lib/photos';

/* eslint-disable @typescript-eslint/no-explicit-any */

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const WEEK = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];
const PARITY: Record<string, string> = { odd: 'Toq kunlar · Du/Ch/Ju', even: 'Juft kunlar · Se/Pa/Sh', everyday: 'Har kuni' };

type Tab = 'overview' | 'payments' | 'attendance' | 'groups' | 'parents' | 'referral';
type Debt = { id?: number | string; month: number; year: number; group_id: number; group_name: string; amount: number; month_name: string };

/** Coins come as a number or as { coins, scores }. */
const coinsOf = (c: any) => Number(typeof c === 'object' && c ? c.coins : c) || 0;

const dayKey = (v: string | Date) => {
  const d = typeof v === 'string' ? new Date(v) : v;
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
};
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const som = (n: number) => (
  <>
    {formatSum(n)}
    <span className="ml-0.5 text-[0.8em] font-normal text-[var(--faint)]"> soʻm</span>
  </>
);

export default function StudentDetailPage() {
  const router = useRouter();
  const br = useBranch();
  const { id } = useParams() as { id: string };

  const [student, setStudent] = useState<any>(null);
  const [debtData, setDebtData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [tab, setTab] = useState<Tab>('overview');

  // Dialogs
  const [delOpen, setDelOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [calling, setCalling] = useState(false);
  // null = closed; { parent: null } = adding a new one.
  const [parentDlg, setParentDlg] = useState<{ parent: any } | null>(null);
  const [tgChats, setTgChats] = useState<Awaited<ReturnType<typeof tgAdminApi.studentChats>>>([]);
  const [loginTo, setLoginTo] = useState<(typeof tgChats)[number] | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);
  const [pw, setPw] = useState('');
  const [pwShow, setPwShow] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [phoneEdit, setPhoneEdit] = useState<string | null>(null);
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [pay, setPay] = useState<{ groupId?: number } | null>(null);
  const [priceFor, setPriceFor] = useState<{ group: any; value: string } | null>(null);
  const [priceBusy, setPriceBusy] = useState(false);
  const [coinDlg, setCoinDlg] = useState<{ amount: string; sign: 1 | -1; reason: string } | null>(null);
  const [coinBusy, setCoinBusy] = useState(false);

  // Attendance
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() + 1 });
  const [markDate, setMarkDate] = useState(localToday());
  const [markBusy, setMarkBusy] = useState<null | 'in' | 'out'>(null);

  const loadMoney = useCallback(async () => {
    setDebtData(await paymentsApi.getStudentDebts(Number(id)));
  }, [id]);

  // The bot's part of the page is extra: without it (or without the right) the page stays as it was.
  useEffect(() => {
    let live = true;
    tgAdminApi.studentChats(String(id)).then((c) => live && setTgChats(c)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [id]);

  const sendLogin = async () => {
    if (!loginTo) return;
    setLoginBusy(true);
    try {
      const saved = await tgAdminApi.templates().catch(() => []);
      await tgAdminApi.send(loginTo.chat_id, saved.find((t) => t.name === LOGIN_TEMPLATE.name)?.content || LOGIN_TEMPLATE.content);
      toast.success('Login va parol Telegramga yuborildi');
      setLoginTo(null);
    } catch (e) {
      toast.error(apiMessage(e, 'Yuborib boʻlmadi'));
    } finally {
      setLoginBusy(false);
    }
  };

  const loadStudent = useCallback(async () => {
    const s = await studentsApi.getById(id);
    setStudent(s);
  }, [id]);

  useEffect(() => {
    Promise.all([loadStudent(), loadMoney()])
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [loadStudent, loadMoney]);

  /* ----------------------------------------------------------------------- */
  const activeGs = useMemo(() => (student?.group_students || []).filter((gs: any) => !gs.left_date), [student]);
  const groups = useMemo(
    () => activeGs.map((gs: any) => ({ ...gs.group, joined_date: gs.joined_date, is_trial: gs.is_trial, custom_price: gs.custom_price })).filter((g: any) => g?.id),
    [activeGs],
  );
  const lessons = useMemo(
    () =>
      groups
        .flatMap((g: any) => (g.lessons || []).map((l: any) => ({ ...l, group_id: Number(g.id), groupName: g.name })))
        .filter((l: any) => (l.day_type || 'lesson') !== 'holiday')
        .sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime()),
    [groups],
  );
  const attendances: any[] = useMemo(() => student?.attendances || [], [student]);
  const attByDay = useMemo(() => {
    const m = new Map<string, any>();
    for (const a of attendances) m.set(`${a.group_id}:${String(a.date).slice(0, 10)}`, a);
    return m;
  }, [attendances]);

  const today = localToday();
  const nextLesson = lessons.find((l: any) => dayKey(l.date) >= today);
  const monthKey = `${ym.y}-${String(ym.m).padStart(2, '0')}`;
  const monthLessons = lessons.filter((l: any) => dayKey(l.date).startsWith(monthKey));
  const monthStats = useMemo(() => {
    let present = 0, absent = 0, unmarked = 0;
    for (const l of monthLessons) {
      const k = dayKey(l.date);
      if (k > today) continue;
      const a = attByDay.get(`${l.group_id}:${k}`);
      if (!a) unmarked++;
      else if (a.is_present) present++;
      else absent++;
    }
    const marked = present + absent;
    return { present, absent, unmarked, rate: marked ? Math.round((present / marked) * 100) : null };
  }, [monthLessons, attByDay, today]);
  const curMonthRate = useMemo(() => {
    const ck = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    let p = 0, t = 0;
    for (const a of attendances) if (String(a.date).startsWith(ck)) { t++; if (a.is_present) p++; }
    return { p, t, rate: t ? Math.round((p / t) * 100) : null };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attendances]);
  const recent = useMemo(
    () => [...attendances].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 14).reverse(),
    [attendances],
  );

  const debts: Debt[] = debtData?.debts || [];
  const totalDebt = Number(debtData?.total_debt || 0);
  const paidTotal = Number(debtData?.paid_total || 0);
  const parents = (student?.parent_links || []).map((pl: any) => pl.parent).filter(Boolean);
  const joinedAt = activeGs.map((g: any) => g.joined_date).filter(Boolean).sort()[0];
  const photo = studentPhoto(student?.photo);
  const branchName = br.nameOf(student?.branch_id);

  /* ----------------------------------------------------------------------- */
  const copy = (text: string, what: string) => {
    navigator.clipboard?.writeText(text).then(() => toast.success(`${what} nusxalandi`)).catch(() => {});
  };

  const savePhone = async () => {
    if (phoneEdit == null) return;
    setPhoneBusy(true);
    try {
      await studentsApi.update(String(student.id), { phone_number: phoneEdit.trim() } as any);
      setStudent((s: any) => ({ ...s, phone_number: phoneEdit.trim() || null }));
      setPhoneEdit(null);
      toast.success('Telefon raqam yangilandi');
    } catch (e: any) {
      toast.error(e?.message || 'Saqlab boʻlmadi');
    } finally {
      setPhoneBusy(false);
    }
  };

  const savePassword = async () => {
    if (pw.trim().length < 4) return toast.error('Parol kamida 4 ta belgi');
    setPwBusy(true);
    try {
      // The API checks the current password; the admin already has it on this page.
      await studentsApi.updatePassword(student.id, { old_password: student.password ?? '', new_password: pw.trim() } as any);
      setStudent((s: any) => ({ ...s, password: pw.trim() }));
      setPwOpen(false);
      setPw('');
      toast.success('Parol yangilandi');
    } catch (e: any) {
      toast.error(e?.message || 'Saqlab boʻlmadi');
    } finally {
      setPwBusy(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await studentsApi.delete(student.id);
      toast.success('Student oʻchirildi');
      router.push('/students');
    } catch (e: any) {
      toast.error(e?.message || 'Oʻchirib boʻlmadi');
      setDeleting(false);
    }
  };

  const toggleActive = async () => {
    try {
      await studentsApi.update(String(student.id), { isActive: !student.isActive } as any);
      setStudent((s: any) => ({ ...s, isActive: !s.isActive }));
      toast.success(student.isActive ? 'Nofaol qilindi' : 'Faollashtirildi');
    } catch (e: any) {
      toast.error(e?.message || 'Xatolik');
    }
  };

  const openPay = (debt: Debt | null) => setPay({ groupId: debt ? Number(debt.group_id) : undefined });

  /** The student's own monthly price in a group; empty = back to the group's price. */
  const savePrice = async (reset = false) => {
    if (!priceFor) return;
    const v = reset ? null : priceFor.value.trim() === '' ? null : Number(priceFor.value);
    if (v !== null && (!Number.isFinite(v) || v < 0)) return toast.error('Narxni toʻgʻri kiriting');
    setPriceBusy(true);
    try {
      await api.patch(`/groups/${priceFor.group.id}/students/${student.id}/price`, { custom_price: v });
      toast.success(v === null ? 'Guruh narxi qoʻllanadi' : 'Individual narx saqlandi');
      setPriceFor(null);
      await Promise.all([loadStudent(), loadMoney()]);
    } catch (e: any) {
      toast.error(e?.message || 'Saqlab boʻlmadi');
    } finally {
      setPriceBusy(false);
    }
  };

  const saveCoins = async () => {
    if (!coinDlg) return;
    const n = Number(coinDlg.amount);
    if (!Number.isInteger(n) || n <= 0 || n > 1000) return toast.error('1 dan 1000 gacha son kiriting');
    setCoinBusy(true);
    try {
      const r: any = await api.post('/coins/grant', { student_id: Number(student.id), amount: n * coinDlg.sign, reason: coinDlg.reason.trim() || undefined });
      setStudent((s: any) => ({ ...s, coins: typeof s.coins === 'object' && s.coins ? { ...s.coins, coins: r.data?.balance } : r.data?.balance }));
      toast.success(coinDlg.sign > 0 ? `${n} coin qoʻshildi` : `${n} coin olib qoʻyildi`);
      setCoinDlg(null);
    } catch (e: any) {
      toast.error(e?.message || 'Saqlab boʻlmadi');
    } finally {
      setCoinBusy(false);
    }
  };

  const mark = async (present: boolean) => {
    const lesson = lessons.find((l: any) => dayKey(l.date) === markDate);
    if (!lesson) return toast.error('Bu sanada dars yoʻq');
    setMarkBusy(present ? 'in' : 'out');
    try {
      await attendanceApi.markLesson({
        lesson_id: Number(lesson.id),
        attendance: [{ student_id: Number(student.id), is_present: present }],
      } as any);
      toast.success(present ? 'Keldi deb belgilandi' : 'Kelmadi deb belgilandi');
      await loadStudent();
    } catch (e: any) {
      toast.error(e?.message || 'Belgilab boʻlmadi');
    } finally {
      setMarkBusy(null);
    }
  };

  /* ----------------------------------------------------------------------- */
  if (loading) {
    return (
      <Layout>
        <PageLoader label="Oʻquvchi maʼlumotlari" />
      </Layout>
    );
  }
  if (notFound || !student) {
    return (
      <Layout>
        <PageShell>
          <EmptyState icon={UserRound} title="Oʻquvchi topilmadi" text="U oʻchirilgan boʻlishi yoki boshqa markazga tegishli boʻlishi mumkin.">
            <Button variant="outline" size="sm" onClick={() => router.push('/students')}>
              <ArrowLeft /> Roʻyxatga qaytish
            </Button>
          </EmptyState>
        </PageShell>
      </Layout>
    );
  }

  const fullName = `${student.first_name} ${student.last_name}`.trim();

  return (
    <Layout>
      <PageShell>
        {/* Back + actions */}
        <div className="kit-rise flex items-center justify-between gap-2" style={{ ['--i' as string]: 0 }}>
          <Link href="/students" className="inline-flex items-center gap-1.5 rounded-[10px] px-2 py-1.5 text-[13.5px] font-medium text-[var(--muted-foreground)] transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] hover:text-[var(--foreground)]">
            <ArrowLeft className="size-4" /> Studentlar
          </Link>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={() => router.push(`/students/${student.id}/edit`)}>
              <Edit /> <span className="hidden sm:inline">Tahrirlash</span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" aria-label="Boshqa amallar">
                  <MoreVertical />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[200px]">
                <DropdownMenuItem onClick={() => setCoinDlg({ amount: '', sign: 1, reason: '' })}>
                  <Coins className="mr-2 h-4 w-4" /> Coin qoʻshish / olish
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setPwOpen(true)}>
                  <KeyRound className="mr-2 h-4 w-4" /> Parolni oʻzgartirish
                </DropdownMenuItem>
                <DropdownMenuItem onClick={toggleActive}>
                  {student.isActive ? <XCircle className="mr-2 h-4 w-4" /> : <CheckCircle className="mr-2 h-4 w-4" />}
                  {student.isActive ? 'Nofaol qilish' : 'Faollashtirish'}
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
        <section className="kit-rise lg-surface relative overflow-hidden rounded-[24px] p-5 md:p-6" style={{ ['--i' as string]: 1 }}>
          <div
            aria-hidden
            className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full opacity-60 blur-3xl"
            style={{ background: 'radial-gradient(closest-side, var(--accent-soft), transparent)' }}
          />
          <div className="relative flex flex-col gap-5 md:flex-row md:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <Avatar src={photo} first={student.first_name} last={student.last_name} seed={student.id} size={72} online={!!student.isActive} />
              <div className="min-w-0">
                <h1 className="truncate text-[24px] font-semibold leading-tight tracking-[-0.022em] md:text-[28px]">{fullName}</h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--muted-foreground)]">
                  <span className="tabular">ID {student.id}</span>
                  {student.age ? <span>{student.age} yosh</span> : null}
                  {student.phone_number && (
                    <button type="button" onClick={() => copy(student.phone_number, 'Telefon')} className="tabular inline-flex items-center gap-1 hover:text-[var(--foreground)]" title="Nusxalash">
                      <Phone className="size-3.5" /> {formatPhoneUz(student.phone_number)}
                    </button>
                  )}
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <Status on={!!student.isActive} />
                  {br.multi && branchName && <Chip tone="neutral" icon={Building2}>{branchName}</Chip>}
                  {groups.map((g: any) => (
                    <Link key={g.id} href={`/groups/${g.id}`}>
                      <Chip tone="accent" icon={Users}>{g.name}</Chip>
                    </Link>
                  ))}
                  {groups.length === 0 && <Chip tone="warn">Guruhsiz</Chip>}
                  {tgChats.find((c) => c.kind === 'student')?.username && (
                    <a href={`https://t.me/${tgChats.find((c) => c.kind === 'student')!.username}`} target="_blank" rel="noreferrer">
                      <Chip tone="accent">@{tgChats.find((c) => c.kind === 'student')!.username}</Chip>
                    </a>
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 md:flex-col md:items-stretch">
              <Button onClick={() => openPay(null)} className="flex-1 md:flex-none md:min-w-[190px]">
                <Wallet /> Toʻlov qabul qilish
              </Button>
              {tgChats.some((c) => c.kind === 'student') && (
                <Button asChild className="flex-1 bg-[#2aabee] hover:bg-[#229ed9] md:flex-none md:min-w-[190px]">
                  <Link href={`/telegram-bot?chat=${tgChats.find((c) => c.kind === 'student')!.chat_id}`}>
                    <Send /> Telegram chat
                  </Link>
                </Button>
              )}
              <Button variant="outline" onClick={() => setCalling(true)} className="flex-1 md:flex-none md:min-w-[190px]">
                <Phone /> Qoʻngʻiroq qilish
              </Button>
            </div>
          </div>
        </section>

        <Stats
          items={[
            { label: 'Qarzdorlik', value: formatSum(totalDebt), icon: AlertCircle, tone: totalDebt > 0 ? 'bad' : 'ok', hint: totalDebt > 0 ? `${debts.length} oy` : 'yoʻq' },
            { label: 'Jami toʻlagan', value: formatSum(paidTotal), icon: CheckCircle, tone: 'ok', hint: "soʻm" },
            {
              label: `Davomat · ${MONTHS[now.getMonth()]}`,
              value: curMonthRate.rate == null ? '—' : `${curMonthRate.rate}%`,
              icon: CalendarDays,
              tone: curMonthRate.rate == null ? 'neutral' : curMonthRate.rate >= 80 ? 'ok' : curMonthRate.rate >= 50 ? 'warn' : 'bad',
              hint: curMonthRate.t ? `${curMonthRate.p}/${curMonthRate.t} dars` : 'belgilanmagan',
            },
            { label: 'Coinlar', value: coinsOf(student.coins), icon: Coins, tone: 'violet' },
          ]}
        />

        <Panel index={3}>
          <PanelBar>
            <Segmented
              id="student-tab"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'overview', label: 'Umumiy' },
                { value: 'payments', label: 'Toʻlovlar', count: debts.length || undefined, tone: debts.length ? 'bad' : undefined },
                { value: 'attendance', label: 'Davomat' },
                { value: 'groups', label: 'Guruhlar', count: groups.length },
                { value: 'parents', label: 'Ota-ona', count: parents.length },
                { value: 'referral', label: 'Referal' },
              ]}
            />
          </PanelBar>

          <div key={tab} className="lg-materialize p-4 md:p-5">
            {tab === 'overview' && (
              <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
                <section className="rounded-[18px] border border-[var(--border)] p-4">
                  <h3 className="mb-3 text-[14.5px] font-semibold">Maʼlumotlar</h3>
                  <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                    <Field label="Ism">{student.first_name}</Field>
                    <Field label="Familiya">{student.last_name}</Field>
                    <Field label="Telefon">
                      {phoneEdit == null ? (
                        <span className="flex items-center gap-1.5">
                          <span className="tabular">{formatPhoneUz(student.phone_number)}</span>
                          <IconButton label="Tahrirlash" onClick={() => setPhoneEdit(student.phone_number || '')} className="size-7">
                            <Edit />
                          </IconButton>
                        </span>
                      ) : (
                        <span className="flex items-center gap-1">
                          <Input
                            autoFocus
                            value={phoneEdit}
                            onChange={(e) => setPhoneEdit(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') savePhone();
                              if (e.key === 'Escape') setPhoneEdit(null);
                            }}
                            className="tabular h-8 w-[170px] text-[13.5px]"
                          />
                          <IconButton label="Saqlash" tone="ok" onClick={savePhone} disabled={phoneBusy} className="size-7">
                            {phoneBusy ? <Loader2 className="animate-spin" /> : <Check />}
                          </IconButton>
                          <IconButton label="Bekor qilish" onClick={() => setPhoneEdit(null)} className="size-7">
                            <X />
                          </IconButton>
                        </span>
                      )}
                    </Field>
                    <Field label="Parol">
                      <span className="flex items-center gap-1.5">
                        <span className="font-mono text-[13px]">{student.password || '—'}</span>
                        {student.password && (
                          <IconButton label="Nusxalash" onClick={() => copy(student.password, 'Parol')} className="size-7">
                            <Copy />
                          </IconButton>
                        )}
                        <IconButton label="Oʻzgartirish" onClick={() => setPwOpen(true)} className="size-7">
                          <KeyRound />
                        </IconButton>
                      </span>
                    </Field>
                    <div className="sm:col-span-2">
                      <Field label="Telegram bot">
                        {!tgChats.length ? (
                          <span className="text-[var(--faint)]">Botga ulanmagan</span>
                        ) : (
                          <span className="mt-1 block space-y-1.5">
                            {tgChats.map((c) => (
                              <span key={c.chat_id} className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-[12px] border border-[var(--border)] px-3 py-2">
                                <span className="min-w-0 flex-1 text-[13.5px]">
                                  <span className="text-[var(--muted-foreground)]">{c.kind === 'student' ? 'Oʻquvchi' : `Ota-ona${c.name ? ` · ${c.name}` : ''}`} </span>
                                  {c.username ? (
                                    <a href={`https://t.me/${c.username}`} target="_blank" rel="noreferrer" className="font-semibold text-[#1c8fc4] hover:underline">@{c.username}</a>
                                  ) : (
                                    <span className="text-[var(--faint)]">username yoʻq</span>
                                  )}
                                  {!c.active && <span className="text-[var(--bad)]"> · botni bloklagan</span>}
                                </span>
                                <Button asChild size="sm" variant="outline">
                                  <Link href={`/telegram-bot?chat=${c.chat_id}`}><Send /> Chat</Link>
                                </Button>
                                <Button size="sm" variant="outline" disabled={!c.active} onClick={() => setLoginTo(c)}>
                                  <KeyRound /> Login yuborish
                                </Button>
                              </span>
                            ))}
                          </span>
                        )}
                      </Field>
                    </div>
                    <Field label="Email">{student.email || <span className="text-[var(--faint)]">Kiritilmagan</span>}</Field>
                    <Field label="Yosh">{student.age ? `${student.age} yosh` : '—'}</Field>
                    {br.multi && <Field label="Filial">{branchName || '—'}</Field>}
                    <Field label="Qoʻshilgan">{joinedAt ? formatDateShort(joinedAt) : '—'}</Field>
                  </dl>
                </section>

                <div className="space-y-4">
                  <section className="rounded-[18px] border border-[var(--border)] p-4">
                    <h3 className="mb-3 flex items-center gap-2 text-[14.5px] font-semibold">
                      <Clock className="size-4 text-[var(--accent)]" /> Keyingi dars
                    </h3>
                    {nextLesson ? (
                      <div className="flex items-center gap-3">
                        <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-[var(--accent-soft)] text-center leading-none text-[var(--accent-ink)]">
                          <span>
                            <span className="tabular block text-[17px] font-semibold">{new Date(nextLesson.date).getUTCDate()}</span>
                            <span className="block text-[10.5px] font-medium">{MONTHS[new Date(nextLesson.date).getUTCMonth()].slice(0, 3).toLowerCase()}</span>
                          </span>
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-[14px] font-semibold">{nextLesson.groupName}</div>
                          <div className="tabular text-[13px] text-[var(--muted-foreground)]">
                            {dayKey(nextLesson.date) === today ? 'Bugun' : WEEK[(new Date(nextLesson.date).getUTCDay() + 6) % 7]} ·{' '}
                            {(nextLesson.start_time || nextLesson.time || '').slice(0, 5)}
                            {nextLesson.end_time ? `–${nextLesson.end_time.slice(0, 5)}` : ''}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[13px] text-[var(--faint)]">Rejadagi dars yoʻq</p>
                    )}
                  </section>

                  <section className="rounded-[18px] border border-[var(--border)] p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="flex items-center gap-2 text-[14.5px] font-semibold">
                        <CalendarDays className="size-4 text-[var(--accent)]" /> Oxirgi davomat
                      </h3>
                      <button type="button" onClick={() => setTab('attendance')} className="text-[12.5px] font-medium text-[var(--accent-ink)]">
                        Hammasi
                      </button>
                    </div>
                    {recent.length ? (
                      <div className="flex flex-wrap gap-1.5">
                        {recent.map((a: any) => (
                          <span
                            key={a.id}
                            title={`${formatDateShort(a.date)} · ${a.is_present ? 'keldi' : 'kelmadi'}${a.reason ? ` (${a.reason})` : ''}`}
                            className={cn(
                              'tabular grid size-9 place-items-center rounded-[10px] text-[12px] font-semibold',
                              a.is_present
                                ? 'bg-[color-mix(in_oklab,var(--ok)_15%,transparent)] text-[color-mix(in_oklab,var(--ok)_85%,var(--foreground))]'
                                : 'bg-[color-mix(in_oklab,var(--bad)_14%,transparent)] text-[var(--bad)]',
                            )}
                          >
                            {Number(String(a.date).slice(8, 10))}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[13px] text-[var(--faint)]">Hali davomat belgilanmagan</p>
                    )}
                  </section>

                  <section className="rounded-[18px] border border-[var(--border)] p-4">
                    <h3 className="mb-3 flex items-center gap-2 text-[14.5px] font-semibold">
                      <BookOpen className="size-4 text-[var(--accent)]" /> Oʻquv faolligi
                    </h3>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        ['Topshiriq', student.student_answers?.length || 0],
                        ['Mashq', student.exercise_results?.length || 0],
                        ['Unit', student.unit_results?.length || 0],
                        ['Soʻzlar', student.vocab_results?.length || 0],
                      ].map(([k, v]) => (
                        <div key={k as string} className="rounded-[12px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-2 py-2.5 text-center">
                          <div className="tabular text-[17px] font-semibold leading-none">{v as number}</div>
                          <div className="mt-1 text-[11px] text-[var(--muted-foreground)]">{k}</div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              </div>
            )}

            {tab === 'payments' && (
              <StudentFinance studentId={Number(student.id)} name={fullName} onChanged={() => void Promise.all([loadStudent(), loadMoney()])} />
            )}

            {tab === 'referral' && <StudentReferral studentId={Number(student.id)} name={fullName} />}

            {tab === 'attendance' && (
              <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
                <section className="rounded-[18px] border border-[var(--border)] p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-[15px] font-semibold">
                        {MONTHS[ym.m - 1]} {ym.y}
                      </h3>
                      <p className="tabular text-[12.5px] text-[var(--muted-foreground)]">
                        {monthStats.present} keldi · {monthStats.absent} kelmadi
                        {monthStats.unmarked ? ` · ${monthStats.unmarked} belgilanmagan` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <IconButton label="Oldingi oy" onClick={() => setYm(({ y, m }) => (m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 }))}>
                        <ChevronLeft />
                      </IconButton>
                      <IconButton label="Keyingi oy" onClick={() => setYm(({ y, m }) => (m === 12 ? { y: y + 1, m: 1 } : { y, m: m + 1 }))}>
                        <ChevronRight />
                      </IconButton>
                    </div>
                  </div>
                  <MonthGrid y={ym.y} m={ym.m} lessons={monthLessons} attByDay={attByDay} today={today} onPick={setMarkDate} picked={markDate} />
                  <div className="mt-3 flex flex-wrap gap-3 text-[12px] text-[var(--muted-foreground)]">
                    <Legend c="var(--ok)">Keldi</Legend>
                    <Legend c="var(--bad)">Kelmadi</Legend>
                    <Legend c="var(--faint)">Belgilanmagan</Legend>
                    <Legend c="var(--accent)" ring>Rejadagi dars</Legend>
                  </div>
                </section>

                <div className="space-y-4">
                  <section className="rounded-[18px] border border-[var(--border)] p-4">
                    <h3 className="mb-1 text-[14.5px] font-semibold">Oy natijasi</h3>
                    <div className="tabular text-[34px] font-semibold leading-none tracking-[-0.02em]">
                      {monthStats.rate == null ? '—' : `${monthStats.rate}%`}
                    </div>
                    <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]">
                      {monthStats.present + monthStats.absent > 0 && (
                        <>
                          <span style={{ width: `${(monthStats.present / (monthStats.present + monthStats.absent + monthStats.unmarked)) * 100}%`, background: 'var(--ok)' }} />
                          <span style={{ width: `${(monthStats.absent / (monthStats.present + monthStats.absent + monthStats.unmarked)) * 100}%`, background: 'var(--bad)' }} />
                        </>
                      )}
                    </div>
                  </section>

                  <section className="rounded-[18px] border border-[var(--border)] p-4">
                    <h3 className="mb-3 text-[14.5px] font-semibold">Davomat belgilash</h3>
                    <Label htmlFor="mark-date" className="text-[12px] text-[var(--muted-foreground)]">
                      Sana (kalendardan ham tanlash mumkin)
                    </Label>
                    <Input id="mark-date" type="date" value={markDate} onChange={(e) => setMarkDate(e.target.value)} className="tabular mt-1.5 h-10" />
                    {(() => {
                      const l = lessons.find((x: any) => dayKey(x.date) === markDate);
                      const a = l ? attByDay.get(`${l.group_id}:${markDate}`) : null;
                      return (
                        <p className="mt-2 text-[12.5px] text-[var(--muted-foreground)]">
                          {l ? (
                            <>
                              {l.groupName} · {(l.start_time || l.time || '').slice(0, 5)}
                              {a ? (a.is_present ? ' · hozir: keldi' : ' · hozir: kelmadi') : ' · belgilanmagan'}
                            </>
                          ) : (
                            <span className="text-[var(--warn)]">Bu sanada dars yoʻq</span>
                          )}
                        </p>
                      );
                    })()}
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <Button onClick={() => mark(true)} disabled={!!markBusy} className="bg-[var(--ok)] hover:brightness-95">
                        {markBusy === 'in' ? <Loader2 className="animate-spin" /> : <Check />} Keldi
                      </Button>
                      <Button variant="outline" onClick={() => mark(false)} disabled={!!markBusy} className="text-[var(--bad)]">
                        {markBusy === 'out' ? <Loader2 className="animate-spin" /> : <X />} Kelmadi
                      </Button>
                    </div>
                  </section>
                </div>
              </div>
            )}

            {tab === 'groups' &&
              (groups.length ? (
                <div className="grid gap-3 md:grid-cols-2">
                  {groups.map((g: any) => (
                    <Link
                      key={g.id}
                      href={`/groups/${g.id}`}
                      className="group block rounded-[18px] border border-[var(--border)] p-4 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-[color-mix(in_oklab,var(--accent)_35%,transparent)] hover:shadow-[0_10px_28px_-14px_rgb(15_23_42/0.3)]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="truncate text-[16px] font-semibold tracking-[-0.01em]">{g.name}</div>
                          <div className="mt-0.5 text-[12.5px] text-[var(--muted-foreground)]">
                            {[g.level?.name, br.multi ? br.nameOf(g.branch_id) : null].filter(Boolean).join(' · ') || '—'}
                          </div>
                        </div>
                        {g.is_trial ? <Chip tone="warn">Proba</Chip> : <Chip tone="ok" dot>Faol</Chip>}
                      </div>
                      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
                        <Row icon={Calendar} label="Kunlar">{PARITY[g.parity] || '—'}</Row>
                        <Row icon={Clock} label="Vaqt">
                          {(() => {
                            const l = (g.lessons || [])[0];
                            return l ? `${(l.start_time || l.time || '').slice(0, 5)}${l.end_time ? `–${l.end_time.slice(0, 5)}` : ''}` : '—';
                          })()}
                        </Row>
                        <Row icon={GraduationCap} label="Oʻqituvchi">
                          {g.mainTeacher ? `${g.mainTeacher.first_name} ${g.mainTeacher.last_name}` : '—'}
                        </Row>
                        <Row icon={DoorOpen} label="Xona">{g.room?.name || '—'}</Row>
                        <Row icon={Wallet} label={g.custom_price != null ? 'Oylik · individual' : 'Oylik'}>
                          {g.custom_price != null ? (
                            <span className="text-[var(--accent-ink)]">{som(Number(g.custom_price))}</span>
                          ) : Number(g.monthly_price) ? (
                            som(Number(g.monthly_price))
                          ) : (
                            '—'
                          )}
                        </Row>
                        <Row icon={CalendarDays} label="Qoʻshilgan">{g.joined_date ? formatDateShort(g.joined_date) : '—'}</Row>
                      </dl>
                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                        <span className="text-[12px] text-[var(--muted-foreground)]">
                          Guruh narxi: <span className="tabular font-medium">{formatSum(Number(g.monthly_price) || 0)}</span> soʻm
                        </span>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={(e) => {
                            e.preventDefault();
                            setPriceFor({ group: g, value: g.custom_price != null ? String(Math.round(Number(g.custom_price))) : '' });
                          }}
                        >
                          <Wallet /> {g.custom_price != null ? 'Narxni oʻzgartirish' : 'Individual narx'}
                        </Button>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <EmptyState icon={Users} title="Guruhga biriktirilmagan" text="Oʻquvchini guruh sahifasidan qoʻshishingiz mumkin.">
                  <Button size="sm" variant="outline" onClick={() => router.push('/groups')}>
                    Guruhlar
                  </Button>
                </EmptyState>
              ))}

            {tab === 'parents' &&
              (parents.length ? (
                <div className="space-y-3">
                  <div className="grid gap-3 md:grid-cols-2">
                    {parents.map((p: any) => (
                      <div key={p.id} className="rounded-[18px] border border-[var(--border)] p-4">
                        <div className="flex items-center gap-3">
                          <div className="min-w-0 flex-1">
                            <Person first={p.first_name} last={p.last_name} seed={`p${p.id}`} size={44} sub="Ota-ona" />
                          </div>
                          <Button variant="outline" size="sm" onClick={() => setParentDlg({ parent: p })}>
                            <Edit /> Tahrirlash
                          </Button>
                        </div>
                        {[p.phone_number, p.phone_number2].filter(Boolean).map((n: string) => (
                          <div key={n} className="mt-2 flex items-center gap-2">
                            <span className="tabular min-w-0 flex-1 truncate text-[14px]">{formatPhoneUz(n)}</span>
                            <IconButton label="Nusxalash" onClick={() => copy(n, 'Telefon')}>
                              <Copy />
                            </IconButton>
                            <Button variant="outline" size="sm" asChild>
                              <a href={`tel:${n}`}>
                                <Phone /> Qoʻngʻiroq
                              </a>
                            </Button>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setParentDlg({ parent: null })}>
                    <Heart /> Yana ota-ona qoʻshish
                  </Button>
                </div>
              ) : (
                <EmptyState icon={Heart} title="Ota-ona bogʻlanmagan" text="Ota-onani shu yerda qoʻshing: u ilovada davomat va toʻlovlarni koʻradi.">
                  <Button size="sm" onClick={() => setParentDlg({ parent: null })}>
                    Ota-ona qoʻshish
                  </Button>
                </EmptyState>
              ))}
          </div>
        </Panel>
      </PageShell>

      <CallDialog studentId={calling ? Number(id) : null} onClose={() => setCalling(false)} />

      <ParentDialog
        open={!!parentDlg}
        parent={parentDlg?.parent}
        studentId={Number(id)}
        onClose={() => setParentDlg(null)}
        onSaved={() => void loadStudent()}
      />

      {/* Payment */}
      <PayDebtDialog
        student={pay ? { id: Number(student.id), name: fullName } : null}
        preferGroupId={pay?.groupId}
        onClose={() => setPay(null)}
        onPaid={() => void Promise.all([loadStudent(), loadMoney()])}
      />

      {/* Coins */}
      <Dialog open={!!coinDlg} onOpenChange={(o) => !o && setCoinDlg(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Coin</DialogTitle>
            <DialogDescription>
              {fullName} · hozir <span className="tabular font-semibold text-[var(--foreground)]">{coinsOf(student.coins)}</span> coin
            </DialogDescription>
          </DialogHeader>
          {coinDlg && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1.5">
                {([[1, 'Qoʻshish'], [-1, 'Olib qoʻyish']] as const).map(([v, l]) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setCoinDlg({ ...coinDlg, sign: v })}
                    className={cn(
                      'h-10 rounded-[11px] border text-[13.5px] font-semibold transition-colors',
                      coinDlg.sign === v
                        ? v > 0 ? 'border-[var(--ok)] bg-[var(--ok)] text-white' : 'border-[var(--bad)] bg-[var(--bad)] text-white'
                        : 'border-[var(--border)] hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]',
                    )}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[5, 10, 20, 50, 100].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCoinDlg({ ...coinDlg, amount: String(n) })}
                    className={cn(
                      'tabular h-8 min-w-[52px] rounded-full border px-3 text-[13px] font-medium',
                      coinDlg.amount === String(n) ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[var(--border)]',
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <Input
                autoFocus
                inputMode="numeric"
                value={coinDlg.amount}
                onChange={(e) => setCoinDlg({ ...coinDlg, amount: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                placeholder="Miqdor"
                className="tabular"
              />
              <Input value={coinDlg.reason} onChange={(e) => setCoinDlg({ ...coinDlg, reason: e.target.value })} placeholder="Sabab (ixtiyoriy)" />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCoinDlg(null)}>
              Bekor qilish
            </Button>
            <Button onClick={saveCoins} disabled={coinBusy}>
              {coinBusy ? <Loader2 className="animate-spin" /> : <Coins />} Saqlash
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Individual price */}
      <Dialog open={!!priceFor} onOpenChange={(o) => !o && setPriceFor(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Individual oylik narx</DialogTitle>
            <DialogDescription>
              {fullName} · {priceFor?.group?.name}. Faqat shu oʻquvchi uchun; guruh narxi:{' '}
              {formatSum(Number(priceFor?.group?.monthly_price) || 0)} soʻm.
            </DialogDescription>
          </DialogHeader>
          {priceFor && (
            <div className="space-y-2">
              <div className="flex h-11 items-center rounded-[12px] border border-[var(--border)] px-3.5 focus-within:border-[var(--accent)] focus-within:shadow-[0_0_0_3px_var(--accent-soft)]">
                <input
                  autoFocus
                  inputMode="numeric"
                  value={priceFor.value ? Number(priceFor.value).toLocaleString('ru-RU') : ''}
                  onChange={(e) => setPriceFor({ ...priceFor, value: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                  onKeyDown={(e) => e.key === 'Enter' && savePrice()}
                  placeholder={formatSum(Number(priceFor.group.monthly_price) || 0)}
                  className="tabular h-full min-w-0 flex-1 bg-transparent text-[16px] font-semibold outline-none"
                />
                <span className="text-[13px] text-[var(--muted-foreground)]">soʻm / oy</span>
              </div>
              <p className="text-[12px] text-[var(--muted-foreground)]">Qarzdorlik, toʻlovlar va hisobotlar shu narx boʻyicha hisoblanadi.</p>
            </div>
          )}
          <DialogFooter className="gap-2 sm:justify-between">
            {priceFor?.group?.custom_price != null ? (
              <Button variant="ghost" onClick={() => savePrice(true)} disabled={priceBusy}>
                Guruh narxiga qaytarish
              </Button>
            ) : (
              <span />
            )}
            <Button onClick={() => savePrice()} disabled={priceBusy}>
              {priceBusy ? <Loader2 className="animate-spin" /> : <Check />} Saqlash
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Password */}
      <Dialog open={!!loginTo} onOpenChange={(v) => !v && setLoginTo(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Login va parol yuborilsinmi?</DialogTitle>
            <DialogDescription>
              {loginTo?.kind === 'parent' ? `Ota-onaning${loginTo.name ? ` (${loginTo.name})` : ''} oʻz login-paroli uning` : 'Oʻquvchining login-paroli uning'} Telegram chatiga yuboriladi.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLoginTo(null)}>Bekor qilish</Button>
            <Button onClick={sendLogin} disabled={loginBusy}>
              {loginBusy ? <Loader2 className="animate-spin" /> : <Send />} Yuborish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={pwOpen} onOpenChange={setPwOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Parolni oʻzgartirish</DialogTitle>
            <DialogDescription>{fullName} ilovaga shu parol bilan kiradi.</DialogDescription>
          </DialogHeader>
          <div className="relative">
            <Input autoFocus type={pwShow ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Yangi parol" className="pr-10" onKeyDown={(e) => e.key === 'Enter' && savePassword()} />
            <button type="button" onClick={() => setPwShow(!pwShow)} aria-label={pwShow ? 'Yashirish' : 'Koʻrsatish'} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--faint)]">
              {pwShow ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPwOpen(false)}>
              Bekor qilish
            </Button>
            <Button onClick={savePassword} disabled={pwBusy}>
              {pwBusy && <Loader2 className="animate-spin" />} Saqlash
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete */}
      <Dialog open={delOpen} onOpenChange={setDelOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Oʻquvchini oʻchirish</DialogTitle>
            <DialogDescription>
              <span className="font-semibold text-[var(--foreground)]">{fullName}</span> va uning maʼlumotlari oʻchiriladi. Bu amalni qaytarib boʻlmaydi.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDelOpen(false)}>
              Bekor qilish
            </Button>
            <Button variant="destructive" onClick={remove} disabled={deleting}>
              {deleting && <Loader2 className="animate-spin" />} Oʻchirish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}

/* ------------------------------------------------------------------------- */

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-[var(--muted-foreground)]">{label}</dt>
      <dd className="mt-1 min-h-7 text-[14px] font-medium text-[var(--foreground)]">{children}</dd>
    </div>
  );
}

function Row({ icon: Icon, label, children }: { icon: React.ComponentType<{ className?: string }>; label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-[11.5px] text-[var(--faint)]">
        <Icon className="size-3.5" /> {label}
      </dt>
      <dd className="mt-0.5 truncate font-medium text-[var(--foreground)]">{children}</dd>
    </div>
  );
}

function Legend({ c, ring, children }: { c: string; ring?: boolean; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="size-2.5 rounded-[4px]" style={ring ? { boxShadow: `inset 0 0 0 1.5px ${c}` } : { background: c }} />
      {children}
    </span>
  );
}

/** The month as a calendar: each lesson day coloured by the student's own attendance. */
function MonthGrid({
  y, m, lessons, attByDay, today, onPick, picked,
}: {
  y: number; m: number; lessons: any[]; attByDay: Map<string, any>; today: string; onPick: (d: string) => void; picked: string;
}) {
  const first = new Date(Date.UTC(y, m - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const byDay = new Map<string, any>();
  for (const l of lessons) byDay.set(dayKey(l.date), l);
  const cells: (string | null)[] = [
    ...Array(lead).fill(null),
    ...Array.from({ length: total }, (_, k) => `${y}-${String(m).padStart(2, '0')}-${String(k + 1).padStart(2, '0')}`),
  ];
  return (
    <div className="grid grid-cols-7 gap-1.5 text-center">
      {WEEK.map((w) => (
        <span key={w} className="pb-1 text-[11px] font-medium text-[var(--faint)]">
          {w}
        </span>
      ))}
      {cells.map((c, i) => {
        if (!c) return <span key={`e${i}`} />;
        const l = byDay.get(c);
        const a = l ? attByDay.get(`${l.group_id}:${c}`) : null;
        const future = c > today;
        const state = !l ? 'none' : a ? (a.is_present ? 'in' : 'out') : future ? 'plan' : 'unmarked';
        return (
          <button
            key={c}
            type="button"
            disabled={!l}
            onClick={() => onPick(c)}
            title={l ? `${l.groupName}${a ? (a.is_present ? ' · keldi' : ' · kelmadi') : ''}` : undefined}
            className={cn(
              'tabular relative grid aspect-square place-items-center rounded-[10px] text-[13px] transition-transform duration-150 enabled:active:scale-95',
              state === 'none' && 'text-[var(--faint)]',
              state === 'in' && 'bg-[color-mix(in_oklab,var(--ok)_18%,transparent)] font-semibold text-[color-mix(in_oklab,var(--ok)_85%,var(--foreground))]',
              state === 'out' && 'bg-[color-mix(in_oklab,var(--bad)_16%,transparent)] font-semibold text-[var(--bad)]',
              state === 'unmarked' && 'bg-[color-mix(in_oklab,var(--foreground)_7%,transparent)] font-medium',
              state === 'plan' && 'font-medium text-[var(--accent-ink)] shadow-[inset_0_0_0_1.5px_var(--accent)]',
              c === picked && l && 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--card)]',
              c === today && 'underline decoration-2 underline-offset-4',
            )}
          >
            {Number(c.slice(8))}
          </button>
        );
      })}
    </div>
  );
}
