'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import Layout from '@/components/Layout';
import { openStudentFinance } from '@/lib/studentFinance';
import {
  ArrowLeft, ArrowRightLeft, AlertCircle, BarChart3, Bell, BookOpen,
  CalendarClock, CalendarDays, CalendarOff, CalendarRange, Check,
  CheckCircle2, ChevronLeft, ChevronRight, CircleDollarSign, Clock,
  DoorOpen, Hash, Loader2, Mail, MapPin, Pencil, Phone, RefreshCw,
  Trash2, UserMinus, UserPlus, Users, Wallet, X, XCircle,
} from 'lucide-react';
import {
  PageShell, PageHeader, Stats, Panel, PanelBar, PanelTitle, SearchField,
  Segmented, IconButton, Chip, Person, Avatar, Meta, EmptyState,
  PageLoader, Pager, formatSum, formatPhoneUz,
} from '@/components/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useBranch } from '@/lib/branch';
import { GroupTypeChip } from '@/components/groups/GroupType';
import { groupsApi, type Group } from '@/services/groupsApi';
import { groupStudentsApi, type GroupStudent } from '@/services/groupStudentApi';
import { attendanceApi, type AttendanceCell, type MonthlyStats } from '@/services/attendanceApi';
import { paymentsApi, type GroupPaymentSummary } from '@/services/paymentsApi';
import { lessonsApi } from '@/services/lessonsApi';
import { lmsApi, THEME_BG, type Lesson as LmsLesson } from '@/services/lmsApi';
import { GroupUnitsDialog, LessonUnitPicker } from '@/components/lms/LessonUnitPicker';
import { studentsApi } from '@/services/studentApi';
import { teachersApi, type Teacher } from '@/services/teachersApi';
import AddStudentsModal from '@/components/addStudentModal';
import GenerateLessonsModal from '@/components/generateLessonsModal';
import toast from 'react-hot-toast';
import { studentPhoto, teacherPhoto } from '@/lib/photos';

const UZ_MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const UZ_MONTHS_SHORT = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
const UZ_WEEKDAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
const UZ_WEEKDAYS_SHORT = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'];
const PARITY_LABEL: Record<string, string> = { odd: 'Toq hafta', even: 'Juft hafta', everyday: 'Har kuni' };
const MONTH_OPTIONS = UZ_MONTHS.map((label, i) => ({ value: i + 1, label }));
const PAGE_SIZE = 50;

type TabKey = 'overview' | 'students' | 'lessons' | 'attendance';
const TAB_VALUES: TabKey[] = ['overview', 'students', 'lessons', 'attendance'];
type StudentScope = 'active' | 'left';
type PayState = 'paid' | 'partial' | 'unpaid' | 'none';
type PaymentFilter = 'all' | PayState;

type GroupX = Group & {
  branch_id?: string | number | null;
  day_type?: string | null;
  day_note?: string | null;
  parity?: string | null;
};
type LessonX = NonNullable<Group['lessons']>[number] & {
  day_type?: string | null;
  day_note?: string | null;
  room?: { id?: string | number; name: string; capacity?: number } | null;
};
type RosterRow = GroupStudent;


function tashkentToday() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function ymdFromString(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return /^\d{4}-\d{2}-\d{2}/.test(trimmed) ? trimmed.slice(0, 10) : null;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function formatDate(value?: string | null) {
  const ymd = ymdFromString(value);
  if (!ymd) return '—';
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(5, 7));
  const d = Number(ymd.slice(8, 10));
  if (!y || !m || !d) return '—';
  return `${d} ${UZ_MONTHS[m - 1]} ${y}`;
}

function formatDateTime(value?: string | null) {
  const ymd = ymdFromString(value);
  if (!ymd) return '—';
  if (!value || /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return formatDate(ymd);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return formatDate(ymd);
  const t = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tashkent', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(d);
  return `${formatDate(ymd)}, ${t}`;
}

function weekdayFromYmd(ymd: string) {
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(5, 7));
  const d = Number(ymd.slice(8, 10));
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function normText(value?: string | null) {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`´"]/g, '')
    .trim();
}

function levelLabelOf(g?: { level?: { name?: string | null; title?: string | null } | null } | null) {
  const l = g?.level;
  const parts = [l?.title, l?.name].filter((v): v is string => !!v);
  return Array.from(new Set(parts)).join(' · ') || null;
}

function teacherName(t?: { first_name?: string | null; last_name?: string | null } | null) {
  return [t?.last_name, t?.first_name].filter(Boolean).join(' ') || '—';
}

function lessonTime(l: LessonX) {
  const s = (l.start_time || l.time || '').slice(0, 5);
  const e = (l.end_time || '').slice(0, 5);
  if (!s) return '—';
  return e ? `${s}–${e}` : s;
}

function studentIdOf(r: RosterRow) {
  return Number(r.student_id ?? r.student?.id);
}

function studentNameOf(r: RosterRow) {
  return [r.student?.last_name, r.student?.first_name].filter(Boolean).join(' ') || '—';
}

function sortRelations(a: RosterRow, b: RosterRow) {
  const al = normText(a.student?.last_name);
  const bl = normText(b.student?.last_name);
  if (al !== bl) return al < bl ? -1 : 1;
  const af = normText(a.student?.first_name);
  const bf = normText(b.student?.first_name);
  if (af !== bf) return af < bf ? -1 : 1;
  return studentIdOf(a) - studentIdOf(b);
}

function getErr(err: unknown, fallback: string) {
  const e = err as { response?: { data?: { message?: string | string[] } }; message?: string };
  const m = e?.response?.data?.message;
  if (Array.isArray(m)) return m.join(', ');
  return m || e?.message || fallback;
}

function paymentState(pay?: GroupPaymentSummary | null): PayState {
  if (!pay) return 'none';
  const effective = pay.effective_price ?? pay.monthly_price ?? 0;
  if (!(Number(effective) > 0)) return 'none';
  const status = String(pay.status || pay.payment?.status || '').toLowerCase();
  if (status === 'paid' || (pay.payment && Number(pay.debt || 0) <= 0)) return 'paid';
  if (status === 'partial' || Number(pay.paid_amount || 0) > 0) return 'partial';
  return 'unpaid';
}

function PaymentStatusView({ summary, loading }: { summary?: GroupPaymentSummary | null; loading?: boolean }) {
  if (loading) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--faint)]">
        <Loader2 className="size-3.5 animate-spin" /> Hisoblanmoqda…
      </span>
    );
  }
  const state = paymentState(summary);
  if (state === 'none') return <Chip tone="neutral">Hisoblanmagan</Chip>;
  const debt = Number(summary?.debt || 0);
  const overdueDays = Number(summary?.overdue_days || 0);
  if (state === 'paid') {
    return <Chip tone="ok" icon={CheckCircle2}>To‘lagan</Chip>;
  }
  if (state === 'partial') {
    return (
      <div className="flex flex-col items-start gap-1">
        <Chip tone="warn" icon={CircleDollarSign}>Qisman</Chip>
        {debt > 0 && (
          <span className="tabular text-[11.5px] text-[var(--muted-foreground)]">
            Qarz: {formatSum(debt)} so‘m{overdueDays > 0 ? ` · ${overdueDays} kun` : ''}
          </span>
        )}
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <Chip tone="bad" icon={AlertCircle}>To‘lamagan</Chip>
      {(debt > 0 || overdueDays > 0) && (
        <span className="tabular text-[11.5px] text-[var(--muted-foreground)]">
          {debt > 0 ? `${formatSum(debt)} so‘m` : ''}{debt > 0 && overdueDays > 0 ? ' · ' : ''}{overdueDays > 0 ? `${overdueDays} kun` : ''}
        </span>
      )}
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--foreground)]">{children}</h2>;
}

export default function GroupDetailPage() {
  const params = useParams();
  const groupId = Number(params?.id);
  const br = useBranch();
  const today = useMemo(() => tashkentToday(), []);
  const todayYear = Number(today.slice(0, 4));
  const initialMonth = Number(today.slice(5, 7));
  const yearOptions = useMemo(() => Array.from({ length: 5 }, (_, i) => todayYear - 2 + i), [todayYear]);

  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [group, setGroup] = useState<GroupX | null>(null);
  const [groupStudents, setGroupStudents] = useState<RosterRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [rosterBusy, setRosterBusy] = useState(false);

  const [showAddModal, setShowAddModal] = useState(false);
  const [showGenerateLessons, setShowGenerateLessons] = useState(false);
  const [showDeleteLessons, setShowDeleteLessons] = useState(false);
  const [deletingLessons, setDeletingLessons] = useState(false);

  const [scope, setScope] = useState<StudentScope>('active');
  const [studentSearch, setStudentSearch] = useState('');
  const [payFilter, setPayFilter] = useState<PaymentFilter>('all');
  const [page, setPage] = useState(1);
  const [payMonth, setPayMonth] = useState(() => initialMonth);
  const [payYear, setPayYear] = useState(() => todayYear);
  const [paymentData, setPaymentData] = useState<GroupPaymentSummary[]>([]);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentsVersion, setPaymentsVersion] = useState(0);
  const [reminderLoading, setReminderLoading] = useState(false);

  const [editingDateStudentId, setEditingDateStudentId] = useState<number | null>(null);
  const [editingDateValue, setEditingDateValue] = useState('');
  const [savingDate, setSavingDate] = useState(false);
  const [bulkJoinDate, setBulkJoinDate] = useState(() => today);
  const [bulkJoinDateLoading, setBulkJoinDateLoading] = useState(false);
  const [confirmDateStudent, setConfirmDateStudent] = useState<{ relationId: number; studentId: number; studentName: string; firstLessonDate: string } | null>(null);

  const [removeTarget, setRemoveTarget] = useState<{ relationId: number; studentId: number; studentName: string } | null>(null);
  const [removing, setRemoving] = useState(false);

  const [showCloseGroup, setShowCloseGroup] = useState(false);
  const [closeDate, setCloseDate] = useState(() => today);
  const [closingGroup, setClosingGroup] = useState(false);

  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferStudentData, setTransferStudentData] = useState<{ id: number; first_name: string; last_name: string } | null>(null);
  const [transferTargetGroupId, setTransferTargetGroupId] = useState('');
  const [transferTeacherId, setTransferTeacherId] = useState('all');
  const [transferTargetGroups, setTransferTargetGroups] = useState<Group[]>([]);
  const [transferTeachers, setTransferTeachers] = useState<Teacher[]>([]);
  const [transferLoading, setTransferLoading] = useState(false);
  const [targetGroupsLoading, setTargetGroupsLoading] = useState(false);

  const [gridYear, setGridYear] = useState(() => todayYear);
  const [gridMonth, setGridMonth] = useState(() => initialMonth);
  // Units on the lesson days of the shown month (shown under the dates; the admin assigns them).
  const [unitDays, setUnitDays] = useState<Record<number, LmsLesson>>({});
  const [unitsMode, setUnitsMode] = useState(false);
  const [unitPick, setUnitPick] = useState<LmsLesson | null>(null);
  const [unitsOpen, setUnitsOpen] = useState(false);
  const [unitVersion, setUnitVersion] = useState(0);
  const [gridLessons, setGridLessons] = useState<Array<{ id: number; date: string; start_time: string; end_time: string }>>([]);
  const [gridAttendance, setGridAttendance] = useState<Record<number, Record<number, AttendanceCell>>>({});
  const [studentJoinDates, setStudentJoinDates] = useState<Record<number, string>>({});
  const [gridLoading, setGridLoading] = useState(false);
  const [gridVersion, setGridVersion] = useState(0);
  const [monthlyStats, setMonthlyStats] = useState<MonthlyStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [activeCell, setActiveCell] = useState<{ lessonId: number; studentId: number } | null>(null);
  const [cellReason, setCellReason] = useState('');
  const [showReasonInput, setShowReasonInput] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const gridReqRef = useRef(0);
  const statsReqRef = useRef(0);
  const payReqRef = useRef(0);

  const activeRelations = useMemo(
    () => groupStudents.filter((r) => !r.left_date && r.student).sort(sortRelations),
    [groupStudents],
  );
  const leftRelations = useMemo(
    () => groupStudents.filter((r) => !!r.left_date && r.student).sort(sortRelations),
    [groupStudents],
  );
  const sortedLessons = useMemo<LessonX[]>(() => {
    const list = ((group?.lessons || []) as LessonX[]).slice();
    return list.sort((a, b) => {
      const ad = ymdFromString(a.date) || '';
      const bd = ymdFromString(b.date) || '';
      if (ad !== bd) return ad < bd ? -1 : 1;
      return lessonTime(a).localeCompare(lessonTime(b));
    });
  }, [group]);
  const upcomingLessons = useMemo(
    () => sortedLessons.filter((l) => {
      const ymd = ymdFromString(l.date);
      return !!ymd && ymd >= today && l.day_type !== 'holiday';
    }),
    [sortedLessons, today],
  );
  const nextUpcomingLesson = upcomingLessons[0];

  const paymentByStudent = useMemo(() => {
    const map = new Map<number, GroupPaymentSummary>();
    for (const p of paymentData || []) {
      const id = Number(p.student?.id);
      if (Number.isFinite(id)) map.set(id, p);
    }
    return map;
  }, [paymentData]);

  const query = normText(studentSearch);
  const queryTokens = query.split(/\s+/).filter(Boolean);
  const queryDigits = (studentSearch.match(/\d/g) || []).join('');

  const matchesSearch = (rel: RosterRow) => {
    const s = rel.student;
    if (!s) return false;
    if (!query) return true;
    const full = normText(`${s.first_name} ${s.last_name}`);
    const reversed = normText(`${s.last_name} ${s.first_name}`);
    const email = normText(s.email || '');
    const hay = `${full} ${reversed} ${email}`;
    const textMatch = hay.includes(query) || queryTokens.every((t) => hay.includes(t));
    if (textMatch) return true;
    const phone = (s.phone_number || '').replace(/\D/g, '');
    return queryDigits.length > 0 && phone.includes(queryDigits);
  };

  const filteredActive = useMemo(() => activeRelations.filter((rel) => {
    if (!matchesSearch(rel)) return false;
    if (payFilter !== 'all' && !paymentLoading) {
      const state = paymentState(paymentByStudent.get(studentIdOf(rel)));
      if (state !== payFilter) return false;
    }
    return true;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [activeRelations, query, queryDigits, payFilter, paymentByStudent, paymentLoading]);

  const filteredLeft = useMemo(
    () => leftRelations.filter(matchesSearch),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [leftRelations, query, queryDigits],
  );

  const paidCount = useMemo(
    () => activeRelations.filter((rel) => paymentState(paymentByStudent.get(studentIdOf(rel))) === 'paid').length,
    [activeRelations, paymentByStudent],
  );
  const prorationActive = useMemo(
    () => paymentData.some((p) => p.effective_price != null && Number(p.monthly_price || 0) > 0 && Number(p.effective_price) !== Number(p.monthly_price)),
    [paymentData],
  );

  const transferGroupOptions = useMemo(
    () => transferTargetGroups.filter((g) => {
      if (String(g.id) === String(groupId) || g.closed_at) return false;
      if (!transferTeacherId || transferTeacherId === 'all') return true;
      return String(g.teacher_id) === transferTeacherId || String(g.support_teacher_id) === transferTeacherId;
    }),
    [transferTargetGroups, transferTeacherId, groupId],
  );
  const transferTargetPreview = transferGroupOptions.find((g) => String(g.id) === transferTargetGroupId) || null;

  const closeCell = () => {
    setActiveCell(null);
    setShowReasonInput(false);
    setCellReason('');
  };

  const fetchStats = async () => {
    const req = ++statsReqRef.current;
    setStatsLoading(true);
    try {
      const stats = await attendanceApi.getStats(groupId, gridYear, gridMonth);
      if (req === statsReqRef.current) setMonthlyStats(stats);
    } catch {
      if (req === statsReqRef.current) setMonthlyStats(null);
    } finally {
      if (req === statsReqRef.current) setStatsLoading(false);
    }
  };

  const markGridAttendance = async (lessonId: number, studentId: number, isPresent: boolean, reason?: string) => {
    closeCell();
    try {
      await attendanceApi.markLesson({
        lesson_id: lessonId,
        attendance: [{ student_id: studentId, is_present: isPresent, reason: isPresent ? undefined : reason }],
      });
      setGridAttendance((prev) => ({
        ...prev,
        [lessonId]: {
          ...(prev[lessonId] || {}),
          [studentId]: { is_present: isPresent, reason: isPresent ? undefined : (reason || undefined) },
        },
      }));
      void fetchStats();
    } catch (err) {
      toast.error(getErr(err, 'Davomatni saqlashda xatolik'));
    }
  };

  const reloadAll = async (notifyError = true): Promise<boolean> => {
    setRefreshing(true);
    try {
      const [g, rels] = await Promise.all([
        groupsApi.getById(String(groupId)),
        groupStudentsApi.getStudentsByGroup(groupId),
      ]);
      setGroup(g as GroupX);
      setGroupStudents(Array.isArray(rels) ? rels : []);
      setPaymentsVersion((v) => v + 1);
      setGridVersion((v) => v + 1);
      return true;
    } catch (err) {
      if (notifyError) toast.error(getErr(err, "Ma'lumotlarni yangilashda xatolik"));
      return false;
    } finally {
      setRefreshing(false);
    }
  };

  const fetchRoster = async () => {
    setRosterBusy(true);
    try {
      const rels = await groupStudentsApi.getStudentsByGroup(groupId);
      setGroupStudents(Array.isArray(rels) ? rels : []);
      setPaymentsVersion((v) => v + 1);
      setGridVersion((v) => v + 1);
    } catch (err) {
      toast.error(getErr(err, 'Studentlarni yuklashda xatolik'));
    } finally {
      setRosterBusy(false);
    }
  };

  const handleManualRefresh = async () => {
    const ok = await reloadAll(true);
    if (ok) toast.success("Ma'lumotlar yangilandi");
  };

  const handleTabChange = (v: TabKey) => {
    setActiveTab(v);
    try {
      localStorage.setItem(`group_tab_${groupId}`, v);
    } catch {}
  };

  const handleSaveJoinedDate = async (relationId: number, studentId: number) => {
    if (!editingDateValue) {
      toast.error('Sanani kiriting');
      return;
    }
    setSavingDate(true);
    try {
      await groupStudentsApi.update(Number(relationId), { joined_date: editingDateValue });
      toast.success("Qo'shilgan sana yangilandi");
      setEditingDateStudentId(null);
      await fetchRoster();
    } catch (err) {
      toast.error(getErr(err, 'Xatolik yuz berdi'));
    } finally {
      setSavingDate(false);
    }
  };

  const handleBulkSetJoinDate = async () => {
    if (!bulkJoinDate) {
      toast.error('Sanani kiriting');
      return;
    }
    setBulkJoinDateLoading(true);
    try {
      const res = await groupStudentsApi.bulkUpdateJoinDate(groupId, bulkJoinDate);
      toast.success(`${res.updated} ta studentning qo'shilgan sanasi yangilandi`);
      await fetchRoster();
    } catch (err) {
      toast.error(getErr(err, 'Xatolik yuz berdi'));
    } finally {
      setBulkJoinDateLoading(false);
    }
  };

  const handleSetJoinedToFirstLesson = async () => {
    if (!confirmDateStudent) return;
    setSavingDate(true);
    try {
      await groupStudentsApi.update(Number(confirmDateStudent.relationId), { joined_date: confirmDateStudent.firstLessonDate });
      toast.success("Qo'shilgan sana birinchi dars sanasiga o'rnatildi");
      setConfirmDateStudent(null);
      await fetchRoster();
    } catch (err) {
      toast.error(getErr(err, 'Xatolik yuz berdi'));
    } finally {
      setSavingDate(false);
    }
  };

  const confirmRemoveStudent = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await groupStudentsApi.removeStudentFromGroup(groupId, removeTarget.studentId);
      toast.success(`${removeTarget.studentName} guruhdan chiqarildi`);
      setRemoveTarget(null);
      await reloadAll(false);
    } catch (err) {
      toast.error(getErr(err, "Studentni chiqarishda xatolik"));
    } finally {
      setRemoving(false);
    }
  };

  const loadTransferOptions = async () => {
    setTargetGroupsLoading(true);
    try {
      const [teachersRes, groupsRes] = await Promise.all([
        teachersApi.getAll({ limit: 1000 }),
        groupsApi.getAll({ include: 'mainTeacher', limit: 1000 }),
      ]);
      setTransferTeachers(Array.isArray(teachersRes?.data) ? teachersRes.data : []);
      setTransferTargetGroups(Array.isArray(groupsRes?.data) ? groupsRes.data : []);
    } catch (err) {
      toast.error(getErr(err, "Ko'chirish uchun guruhlarni yuklashda xatolik"));
    } finally {
      setTargetGroupsLoading(false);
    }
  };

  const openTransfer = (rel: RosterRow) => {
    const s = rel.student;
    if (!s) return;
    setTransferStudentData({ id: studentIdOf(rel), first_name: s.first_name, last_name: s.last_name });
    setTransferTargetGroupId('');
    setTransferTeacherId('all');
    setShowTransferModal(true);
    void loadTransferOptions();
  };

  const closeTransferModal = () => {
    setShowTransferModal(false);
    setTransferStudentData(null);
    setTransferTargetGroupId('');
    setTransferTeacherId('all');
  };

  const handleTransferStudent = async () => {
    if (!transferStudentData || !transferTargetGroupId) {
      toast.error('Guruhni tanlang');
      return;
    }
    setTransferLoading(true);
    try {
      await studentsApi.transferStudent({
        student_id: transferStudentData.id,
        from_group_id: groupId,
        to_group_id: Number(transferTargetGroupId),
      });
      toast.success(`${transferStudentData.first_name} ${transferStudentData.last_name} muvaffaqiyatli ko'chirildi`);
      closeTransferModal();
      await reloadAll(false);
    } catch (err) {
      toast.error(getErr(err, 'Xatolik yuz berdi'));
    } finally {
      setTransferLoading(false);
    }
  };

  const openCloseDialog = () => {
    setCloseDate(today);
    setShowCloseGroup(true);
  };

  const handleCloseGroup = async () => {
    if (!closeDate) {
      toast.error('Yopilish sanasini kiriting');
      return;
    }
    setClosingGroup(true);
    try {
      await groupsApi.closeGroup(String(groupId), closeDate);
      toast.success('Guruh yopildi');
      setShowCloseGroup(false);
      await reloadAll(false);
    } catch (err) {
      toast.error(getErr(err, 'Xatolik yuz berdi'));
    } finally {
      setClosingGroup(false);
    }
  };

  const handleDeleteAllLessons = async () => {
    setDeletingLessons(true);
    try {
      const res = await lessonsApi.deleteAllByGroup(groupId);
      toast.success(res.message || `${res.deleted_count} ta dars o'chirildi`);
      setShowDeleteLessons(false);
      await reloadAll(false);
    } catch (err) {
      toast.error(getErr(err, "Darslarni o'chirishda xatolik"));
    } finally {
      setDeletingLessons(false);
    }
  };

  const handleCheckReminders = async () => {
    setReminderLoading(true);
    try {
      const res = await paymentsApi.checkReminders(groupId);
      toast.success(`${res.sent} ta studentga eslatma yuborildi`);
      if (res.total_unpaid > 0 && res.sent === 0) toast("Hamma to'lov qilgan");
    } catch (err) {
      toast.error(getErr(err, 'Eslatma yuborishda xatolik'));
    } finally {
      setReminderLoading(false);
    }
  };

  const startEditDate = (rel: RosterRow) => {
    setEditingDateStudentId(studentIdOf(rel));
    setEditingDateValue(ymdFromString(rel.joined_date) || today);
  };

  const requestSetFirstLesson = (rel: RosterRow) => {
    const firstLesson = sortedLessons[0];
    if (!firstLesson) {
      toast.error('Darslar mavjud emas');
      return;
    }
    setConfirmDateStudent({
      relationId: Number(rel.id),
      studentId: studentIdOf(rel),
      studentName: studentNameOf(rel),
      firstLessonDate: ymdFromString(firstLesson.date) || today,
    });
  };

  const shiftGridMonth = (delta: number) => {
    let m = gridMonth + delta;
    let y = gridYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setGridMonth(m);
    setGridYear(y);
  };

  const resetFilters = () => {
    setStudentSearch('');
    setPayFilter('all');
    setPayMonth(initialMonth);
    setPayYear(todayYear);
    setPage(1);
  };

  useEffect(() => {
    let alive = true;
    if (!Number.isFinite(groupId)) {
      setError("Noto'g'ri guruh ID");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setGroup(null);
    setGroupStudents([]);
    setPaymentData([]);
    setGridLessons([]);
    setGridAttendance({});
    setStudentJoinDates({});
    setMonthlyStats(null);
    closeCell();
    Promise.all([
      groupsApi.getById(String(groupId)),
      groupStudentsApi.getStudentsByGroup(groupId),
    ])
      .then(([g, rels]) => {
        if (!alive) return;
        setGroup(g as GroupX);
        setGroupStudents(Array.isArray(rels) ? rels : []);
      })
      .catch((err) => {
        if (!alive) return;
        const msg = getErr(err, "Ma'lumotlarni yuklashda xatolik");
        setError(msg);
        toast.error('Guruh ma\'lumotlarini yuklashda xatolik');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, br.epoch]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`group_tab_${groupId}`);
      if (saved && TAB_VALUES.includes(saved as TabKey)) setActiveTab(saved as TabKey);
    } catch {}
    setScope('active');
    setStudentSearch('');
    setPayFilter('all');
    setPage(1);
    setEditingDateStudentId(null);
    setShowTransferModal(false);
    setShowCloseGroup(false);
    setShowDeleteLessons(false);
    setConfirmDateStudent(null);
    setRemoveTarget(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);

  useEffect(() => {
    if (!group || activeTab !== 'students') return;
    let alive = true;
    const req = ++payReqRef.current;
    setPaymentLoading(true);
    paymentsApi.findByGroup(groupId, payMonth, payYear)
      .then((data) => {
        if (!alive || req !== payReqRef.current) return;
        setPaymentData(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!alive || req !== payReqRef.current) return;
        setPaymentData([]);
      })
      .finally(() => {
        if (alive && req === payReqRef.current) setPaymentLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [activeTab, group?.id, groupId, payMonth, payYear, br.epoch, paymentsVersion]);

  // The month's lesson days with their units.
  useEffect(() => {
    if (activeTab !== 'attendance' || !groupId) return;
    let alive = true;
    lmsApi
      .schedule(groupId, `${gridYear}-${String(gridMonth).padStart(2, '0')}`)
      .then((m) => {
        if (!alive) return;
        setUnitsMode(m.homework_mode === 'units');
        setUnitDays(Object.fromEntries(m.lessons.map((l) => [l.id, l])));
      })
      .catch(() => {
        if (alive) setUnitsMode(false);
      });
    return () => {
      alive = false;
    };
  }, [activeTab, groupId, gridYear, gridMonth, unitVersion, gridVersion, br.epoch]);

  useEffect(() => {
    if (!group || activeTab !== 'attendance') return;
    let alive = true;
    const req = ++gridReqRef.current;
    setGridLoading(true);
    closeCell();
    setMonthlyStats(null);
    void fetchStats();
    attendanceApi.getMonthlyGrid(groupId, gridYear, gridMonth)
      .then((data) => {
        if (!alive || req !== gridReqRef.current) return;
        setGridLessons(Array.isArray(data?.lessons) ? data.lessons : []);
        setGridAttendance(data?.attendance || {});
        setStudentJoinDates(data?.student_join_dates || {});
      })
      .catch(() => {
        if (!alive || req !== gridReqRef.current) return;
        setGridLessons([]);
        setGridAttendance({});
        setStudentJoinDates({});
      })
      .finally(() => {
        if (alive && req === gridReqRef.current) setGridLoading(false);
      });
    return () => {
      alive = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, group?.id, groupId, gridYear, gridMonth, br.epoch, gridVersion]);

  useEffect(() => {
    if (!activeCell) return;
    const handler = (e: MouseEvent) => {
      if (gridRef.current && !gridRef.current.contains(e.target as Node)) {
        closeCell();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCell]);

  useEffect(() => {
    setPage(1);
  }, [scope, studentSearch, payFilter, payMonth, payYear]);

  if (loading) {
    return (
      <Layout>
        <PageLoader label="Guruh yuklanmoqda" />
      </Layout>
    );
  }

  if (error || !group) {
    return (
      <Layout>
        <PageShell>
          <Panel>
            <EmptyState
              icon={AlertCircle}
              title="Guruh topilmadi"
              text={error || "Guruh ma'lumotlari mavjud emas"}
            >
              <Button asChild size="sm" variant="outline">
                <Link href="/groups">
                  <ArrowLeft /> Guruhlar ro'yxati
                </Link>
              </Button>
            </EmptyState>
          </Panel>
        </PageShell>
      </Layout>
    );
  }

  const closed = !!group.closed_at;
  const levelLabel = levelLabelOf(group);
  const branchLabel = br.nameOf(group.branch_id) || '—';
  const room = group.room || null;
  const capacity = Number(room?.capacity || 0);
  const occupied = Number(room?.occupied_seats ?? group.student_count ?? activeRelations.length ?? 0);
  const available = room?.available_seats != null ? Number(room.available_seats) : Math.max(0, capacity - occupied);
  const occupancyPct = capacity > 0 ? Math.min(100, Math.round((occupied / capacity) * 100)) : 0;
  const totalLessons = sortedLessons.length;
  const activeTotal = activeRelations.length;
  const leftTotal = leftRelations.length;
  const parityOfGroup = group.parity || (sortedLessons[0]?.parity ?? null);
  const dayType = group.day_type ? (group.day_type === 'holiday' ? 'Dam kuni' : group.day_type) : null;
  const statStudentHint = leftTotal > 0 ? `${leftTotal} chiqgan` : 'faol';
  const nextLessonLabel = nextUpcomingLesson
    ? `${UZ_WEEKDAYS[weekdayFromYmd(ymdFromString(nextUpcomingLesson.date) || today)]}, ${formatDate(nextUpcomingLesson.date)} · ${lessonTime(nextUpcomingLesson)}`
    : null;

  const filteredRows = scope === 'active' ? filteredActive : filteredLeft;
  const totalFiltered = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const pagedRows = filteredRows.slice(startIndex, startIndex + PAGE_SIZE);
  const isFiltered = !!studentSearch.trim() || (scope === 'active' && payFilter !== 'all');

  const tabOptions = [
    { value: 'overview' as TabKey, label: 'Umumiy' },
    { value: 'students' as TabKey, label: 'Studentlar', count: activeTotal },
    { value: 'lessons' as TabKey, label: 'Darslar', count: totalLessons },
    { value: 'attendance' as TabKey, label: 'Davomat' },
  ];
  const scopeOptions = [
    { value: 'active' as StudentScope, label: 'Faol', count: activeTotal, tone: 'ok' as const },
    { value: 'left' as StudentScope, label: 'Chiqib ketgan', count: leftTotal },
  ];
  const payFilterOptions: Array<{ value: PaymentFilter; label: string }> = [
    { value: 'all', label: "Barcha to'lovlar" },
    { value: 'paid', label: "To'lagan" },
    { value: 'partial', label: 'Qisman' },
    { value: 'unpaid', label: "To'lamagan" },
    { value: 'none', label: 'Hisoblanmagan' },
  ];

  const renderJoinedDate = (rel: RosterRow) => {
    const sid = studentIdOf(rel);
    if (editingDateStudentId === sid) {
      return (
        <div className="flex flex-wrap items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Input
            type="date"
            value={editingDateValue}
            onChange={(e) => setEditingDateValue(e.target.value)}
            className="h-8 w-[136px] px-2 text-[12.5px]"
            aria-label="Qo'shilgan sana"
          />
          <IconButton
            label="Saqlash"
            tone="ok"
            onClick={() => void handleSaveJoinedDate(Number(rel.id), sid)}
            disabled={savingDate || !editingDateValue}
          >
            {savingDate ? <Loader2 className="animate-spin" /> : <Check />}
          </IconButton>
          <IconButton
            label="Bekor qilish"
            onClick={() => {
              setEditingDateStudentId(null);
              setEditingDateValue('');
            }}
            disabled={savingDate}
          >
            <X />
          </IconButton>
        </div>
      );
    }
    return (
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => startEditDate(rel)}
          title="Qo'shilgan sanani tahrirlash"
          className="tabular rounded-md px-1 py-0.5 text-[13px] text-[var(--foreground)] underline-offset-4 hover:underline"
        >
          {formatDate(rel.joined_date)}
        </button>
        {sortedLessons.length > 0 && (
          <IconButton
            label="Birinchi dars sanasiga o'rnatish"
            onClick={() => requestSetFirstLesson(rel)}
          >
            <CalendarClock />
          </IconButton>
        )}
      </div>
    );
  };

  const renderRowActions = (rel: RosterRow) => {
    const s = rel.student;
    if (!s) return null;
    return (
      <>
        <IconButton label="Boshqa guruhga ko'chirish" onClick={() => openTransfer(rel)}>
          <ArrowRightLeft />
        </IconButton>
        <IconButton
          label="Guruhdan chiqarish"
          tone="bad"
          onClick={() => setRemoveTarget({
            relationId: Number(rel.id),
            studentId: studentIdOf(rel),
            studentName: `${s.first_name} ${s.last_name}`,
          })}
        >
          <UserMinus />
        </IconButton>
      </>
    );
  };

  const renderPayment = (rel: RosterRow) => (
    <PaymentStatusView summary={paymentByStudent.get(studentIdOf(rel))} loading={paymentLoading} />
  );

  const teacherBlocks = [
    { label: "Asosiy o'qituvchi", teacher: group.mainTeacher },
    { label: "Yordamchi o'qituvchi", teacher: group.supportTeacher },
  ].filter((x) => !!x.teacher);

  const renderPager = () => (
    totalFiltered > PAGE_SIZE ? (
      <Pager
        page={safePage}
        totalPages={totalPages}
        onPage={(p) => setPage(p)}
        summary={`${startIndex + 1}–${Math.min(startIndex + PAGE_SIZE, totalFiltered)} / ${totalFiltered}`}
      />
    ) : null
  );

  return (
    <Layout>
      <PageShell>
        <PageHeader
          title={group.name}
          count={`#${group.id}`}
          subtitle={(
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Link href="/groups" className="inline-flex items-center gap-1 font-medium text-[var(--accent-ink)] hover:underline">
                <ArrowLeft className="size-3.5" /> Guruhlar
              </Link>
              {levelLabel && (<><span className="text-[var(--faint)]">·</span><span>{levelLabel}</span></>)}
              <span className="text-[var(--faint)]">·</span>
              <span>{branchLabel}</span>
              <span className="text-[var(--faint)]">·</span>
              <span>{formatDate(group.created_at)}</span>
            </span>
          )}
          actions={(
            <>
              <GroupTypeChip type={group.group_type} students={activeTotal} />
              {closed && <Chip tone="neutral" dot>Yopilgan</Chip>}
              {!closed && (
                <Button size="sm" onClick={() => setShowAddModal(true)}>
                  <UserPlus /> Student qo'shish
                </Button>
              )}
              <Button size="sm" variant="outline" asChild>
                <Link href={`/groups/${groupId}/edit`}>
                  <Pencil /> Tahrirlash
                </Link>
              </Button>
              {!closed && (
                <Button size="sm" variant="outline" onClick={openCloseDialog} className="text-[var(--bad)]">
                  <XCircle /> Guruhni yopish
                </Button>
              )}
            </>
          )}
        />

        <Stats
          items={[
            { label: 'Studentlar', value: activeTotal, icon: Users, tone: 'ok', hint: statStudentHint },
            { label: 'Darslar', value: totalLessons, icon: BookOpen, tone: 'accent', hint: `${upcomingLessons.length} kelgusi` },
            {
              label: 'Guruh narxi',
              value: Number(group.monthly_price || 0) > 0 ? formatSum(group.monthly_price) : '—',
              icon: Wallet,
              tone: 'violet',
              hint: Number(group.monthly_price || 0) > 0 ? "so'm / oy" : 'Belgilanmagan',
            },
            {
              label: 'Xona',
              value: room ? `${occupied}${capacity > 0 ? `/${capacity}` : ''}` : '—',
              icon: DoorOpen,
              tone: 'teal',
              hint: room ? (capacity > 0 ? "band / sig'im" : "sig'im belgilanmagan") : 'Biriktirilmagan',
            },
          ]}
        />

        <Panel>
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] px-3 py-3 md:px-4">
            <Segmented<TabKey>
              id={`group-tab-${groupId}`}
              value={activeTab}
              onChange={handleTabChange}
              options={tabOptions}
              className="min-w-0 max-w-full"
            />
            <div className="ml-auto flex items-center gap-1">
              {refreshing && <Loader2 className="size-4 animate-spin text-[var(--faint)]" />}
              <IconButton label="Guruhni yangilash" onClick={() => void handleManualRefresh()} disabled={refreshing}>
                <RefreshCw className={refreshing ? 'animate-spin' : ''} />
              </IconButton>
            </div>
          </div>

          {activeTab === 'overview' && (
            <div className="divide-y divide-[var(--border)]">
              <div className="grid gap-6 p-4 sm:grid-cols-2 md:p-5">
                <section>
                  <SectionTitle>O'qituvchilar</SectionTitle>
                  {teacherBlocks.length === 0 ? (
                    <p className="mt-3 text-[13px] text-[var(--muted-foreground)]">O'qituvchi biriktirilmagan</p>
                  ) : (
                    <div className="mt-4 space-y-5">
                      {teacherBlocks.map(({ label, teacher }) => {
                        const t = teacher!;
                        return (
                          <div key={`${label}-${t.id}`}>
                            <p className="mb-2 text-[12.5px] font-medium text-[var(--muted-foreground)]">{label}</p>
                            <Person
                              src={teacherPhoto(t.photo)}
                              first={t.first_name}
                              last={t.last_name}
                              seed={t.id}
                              size={40}
                              sub={`ID #${t.id}`}
                            />
                            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 pl-[52px]">
                              <Meta icon={Mail}>{t.gmail || '—'}</Meta>
                              <Meta icon={Phone}>{formatPhoneUz(t.phone_number)}</Meta>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                <section>
                  <SectionTitle>Xona</SectionTitle>
                  {!room ? (
                    <div className="mt-4 flex items-center gap-3 rounded-[14px] border border-dashed border-[var(--border)] px-3.5 py-4 text-[13px] text-[var(--muted-foreground)]">
                      <DoorOpen className="size-4 text-[var(--faint)]" />
                      Xona biriktirilmagan
                    </div>
                  ) : (
                    <div className="mt-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-[15px] font-semibold text-[var(--foreground)]">{room.name}</p>
                          <div className="mt-1"><Meta icon={Hash}>Xona ID {room.id}</Meta></div>
                        </div>
                        <Chip tone={capacity > 0 && occupied > capacity ? 'bad' : 'neutral'}>
                          {capacity > 0 ? `${occupied}/${capacity} band` : `${occupied} student`}
                        </Chip>
                      </div>
                      <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--muted)]">
                        <div
                          className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-500"
                          style={{ width: `${occupancyPct}%` }}
                        />
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-[var(--muted-foreground)]">
                        <span>Sig'imi: <span className="tabular font-medium text-[var(--foreground)]">{capacity || '—'}</span></span>
                        <span>Band: <span className="tabular font-medium text-[var(--foreground)]">{occupied}</span></span>
                        <span>Bo'sh: <span className="tabular font-medium text-[var(--foreground)]">{available}</span></span>
                      </div>
                    </div>
                  )}
                </section>
              </div>

              <div className="p-4 md:p-5">
                <SectionTitle>Guruh ma'lumotlari</SectionTitle>
                <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-4">
                  <div>
                    <dt className="text-[12.5px] text-[var(--muted-foreground)]">Daraja</dt>
                    <dd className="mt-1 text-[14px] font-medium text-[var(--foreground)]">{levelLabel || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-[12.5px] text-[var(--muted-foreground)]">Filial</dt>
                    <dd className="mt-1 text-[14px] font-medium text-[var(--foreground)]">{branchLabel}</dd>
                  </div>
                  <div>
                    <dt className="text-[12.5px] text-[var(--muted-foreground)]">Yaratilgan</dt>
                    <dd className="mt-1 text-[14px] font-medium tabular text-[var(--foreground)]">{formatDateTime(group.created_at)}</dd>
                  </div>
                  <div>
                    <dt className="text-[12.5px] text-[var(--muted-foreground)]">Yangilangan</dt>
                    <dd className="mt-1 text-[14px] font-medium tabular text-[var(--foreground)]">{formatDateTime(group.updated_at)}</dd>
                  </div>
                  <div>
                    <dt className="text-[12.5px] text-[var(--muted-foreground)]">Holat</dt>
                    <dd className="mt-1"><Chip tone={closed ? 'neutral' : 'ok'} dot>{closed ? 'Yopilgan' : 'Faol'}</Chip></dd>
                  </div>
                  {closed && (
                    <div>
                      <dt className="text-[12.5px] text-[var(--muted-foreground)]">Yopilgan sana</dt>
                      <dd className="mt-1 text-[14px] font-medium tabular text-[var(--foreground)]">{formatDate(group.closed_at)}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-[12.5px] text-[var(--muted-foreground)]">Studentlar</dt>
                    <dd className="mt-1 text-[14px] font-medium text-[var(--foreground)]">
                      <span className="tabular">{activeTotal}</span> faol<span className="text-[var(--faint)]"> · </span><span className="tabular">{leftTotal}</span> chiqgan
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[12.5px] text-[var(--muted-foreground)]">Darslar</dt>
                    <dd className="mt-1 text-[14px] font-medium text-[var(--foreground)]"><span className="tabular">{totalLessons}</span> ta</dd>
                  </div>
                  {parityOfGroup && (
                    <div>
                      <dt className="text-[12.5px] text-[var(--muted-foreground)]">Kun tartibi</dt>
                      <dd className="mt-1 text-[14px] font-medium text-[var(--foreground)]">{PARITY_LABEL[parityOfGroup] || parityOfGroup}</dd>
                    </div>
                  )}
                  {dayType && (
                    <div>
                      <dt className="text-[12.5px] text-[var(--muted-foreground)]">Kun turi</dt>
                      <dd className="mt-1 text-[14px] font-medium text-[var(--foreground)]">
                        {dayType}{group.day_note ? ` · ${group.day_note}` : ''}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            </div>
          )}

          {activeTab === 'students' && (
            <>
              <div className="space-y-2.5 border-b border-[var(--border)] px-3 py-3 md:px-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Segmented<StudentScope>
                    id={`student-scope-${groupId}`}
                    value={scope}
                    onChange={setScope}
                    options={scopeOptions}
                  />
                  <SearchField
                    value={studentSearch}
                    onChange={setStudentSearch}
                    placeholder="Ism, familiya, telefon, email…"
                    className="w-full sm:w-[228px]"
                  />
                  {scope === 'active' && (
                    <>
                      <Select value={payFilter} onValueChange={(v) => setPayFilter(v as PaymentFilter)}>
                        <SelectTrigger className="h-9 w-[152px] rounded-[11px] px-3 text-[13px]" aria-label="To'lov holati">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {payFilterOptions.map((o) => (
                            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select value={String(payMonth)} onValueChange={(v) => setPayMonth(Number(v))}>
                        <SelectTrigger className="h-9 w-[116px] rounded-[11px] px-3 text-[13px]" aria-label="Oy">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {MONTH_OPTIONS.map((m) => (
                            <SelectItem key={m.value} value={String(m.value)}>{m.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select value={String(payYear)} onValueChange={(v) => setPayYear(Number(v))}>
                        <SelectTrigger className="h-9 w-[92px] rounded-[11px] px-3 text-[13px]" aria-label="Yil">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {yearOptions.map((y) => (
                            <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleCheckReminders()}
                        disabled={reminderLoading || activeTotal === 0}
                        className="h-9 rounded-[11px] text-[12.5px]"
                      >
                        {reminderLoading ? <Loader2 className="animate-spin" /> : <Bell />}
                        3 dars eslatmasi
                      </Button>
                    </>
                  )}
                  <span className="tabular ml-auto flex items-center gap-1.5 text-[12.5px] text-[var(--muted-foreground)]">
                    {rosterBusy && <Loader2 className="size-3.5 animate-spin" />}
                    {scope === 'active' && !paymentLoading && (
                      <>
                        To'lov: <span className="font-medium text-[var(--foreground)]">{paidCount}/{activeTotal}</span> to'lagan
                        {prorationActive && <><span className="text-[var(--faint)]">·</span> Proratsiya faol</>}
                      </>
                    )}
                    {scope === 'active' && paymentLoading && <><Loader2 className="size-3.5 animate-spin" /> To'lov yuklanmoqda…</>}
                  </span>
                </div>
                {scope === 'active' && activeTotal > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--muted-foreground)]">
                      <CalendarRange className="size-3.5 text-[var(--faint)]" />
                      Qo'shilgan sana (barchasi):
                    </span>
                    <Input
                      type="date"
                      value={bulkJoinDate}
                      onChange={(e) => setBulkJoinDate(e.target.value)}
                      className="h-8 w-[140px] px-2 text-[12.5px]"
                      aria-label="Barcha studentlar uchun qo'shilgan sana"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleBulkSetJoinDate()}
                      disabled={bulkJoinDateLoading || !bulkJoinDate}
                      className="h-8 rounded-[10px] px-3 text-[12.5px]"
                    >
                      {bulkJoinDateLoading && <Loader2 className="animate-spin" />}
                      Qo'llash
                    </Button>
                  </div>
                )}
              </div>

              {totalFiltered === 0 ? (
                isFiltered ? (
                  <EmptyState
                    icon={Users}
                    title="Student topilmadi"
                    text="Qidiruv yoki filtrlarni o'zgartirib ko'ring."
                  >
                    <Button size="sm" variant="outline" onClick={resetFilters}>
                      <X /> Filtrlarni tozalash
                    </Button>
                  </EmptyState>
                ) : scope === 'active' ? (
                  <EmptyState
                    icon={Users}
                    title="Hali student qo'shilmagan"
                    text={closed ? "Guruh yopilgan, yangi student qo'shib bo'lmaydi." : "Guruhga birinchi studentni qo'shing."}
                  >
                    {!closed && (
                      <Button size="sm" onClick={() => setShowAddModal(true)}>
                        <UserPlus /> Student qo'shish
                      </Button>
                    )}
                  </EmptyState>
                ) : (
                  <EmptyState
                    icon={Users}
                    title="Chiqib ketgan studentlar yo'q"
                    text="Bu guruhdan chiqib ketgan studentlar topilmadi."
                  />
                )
              ) : (
                <div className={cn(rosterBusy && 'opacity-60 transition-opacity')}>
                  {scope === 'active' ? (
                    <>
                      <div className="hidden overflow-x-auto lg:block">
                        <table className="w-full min-w-[920px] text-left">
                          <thead>
                            <tr className="border-b border-[var(--border)] text-[12px] font-medium text-[var(--muted-foreground)]">
                              <th className="w-12 px-4 py-2.5 font-medium">#</th>
                              <th className="px-4 py-2.5 font-medium">Student</th>
                              <th className="w-16 px-4 py-2.5 font-medium">Yosh</th>
                              <th className="px-4 py-2.5 font-medium">Telefon</th>
                              <th className="px-4 py-2.5 font-medium">To'lov</th>
                              <th className="px-4 py-2.5 font-medium">Qo'shilgan sana</th>
                              <th className="w-[104px] px-4 py-2.5 text-right font-medium">Amallar</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--border)]">
                            {pagedRows.map((rel, i) => {
                              const s = rel.student!;
                              const sid = studentIdOf(rel);
                              return (
                                <tr key={String(rel.id)} className="transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_2.5%,transparent)]">
                                  <td className="tabular px-4 py-3 text-[12.5px] text-[var(--faint)]">{startIndex + i + 1}</td>
                                  <td className="px-4 py-3">
                                    <Link href={`/students/${sid}`} className="group flex min-w-0 items-center gap-3">
                                      <Avatar src={studentPhoto(s.photo)} first={s.first_name} last={s.last_name} seed={sid} size={34} />
                                      <span className="min-w-0">
                                        <span className="block truncate text-[13.5px] font-semibold text-[var(--foreground)] group-hover:underline">
                                          {s.first_name} {s.last_name}
                                        </span>
                                        <span className="tabular mt-0.5 block text-[12px] text-[var(--faint)]">ID {sid}</span>
                                      </span>
                                    </Link>
                                  </td>
                                  <td className="tabular px-4 py-3 text-[13px] text-[var(--muted-foreground)]">{s.age ?? '—'}</td>
                                  <td className="whitespace-nowrap px-4 py-3 text-[13px] tabular text-[var(--muted-foreground)]">
                                    {formatPhoneUz(s.phone_number)}
                                  </td>
                                  <td className="px-4 py-3">{renderPayment(rel)}</td>
                                  <td className="px-4 py-3">{renderJoinedDate(rel)}</td>
                                  <td className="px-4 py-3">
                                    <div className="flex items-center justify-end gap-1">{renderRowActions(rel)}</div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div className="divide-y divide-[var(--border)] lg:hidden">
                        {pagedRows.map((rel) => {
                          const s = rel.student!;
                          const sid = studentIdOf(rel);
                          return (
                            <div key={String(rel.id)} className="p-4">
                              <div className="flex items-start gap-3">
                                <Avatar src={studentPhoto(s.photo)} first={s.first_name} last={s.last_name} seed={sid} size={38} />
                                <div className="min-w-0 flex-1">
                                  <Link href={`/students/${sid}`} className="block truncate text-[14px] font-semibold text-[var(--foreground)] hover:underline">
                                    {s.first_name} {s.last_name}
                                  </Link>
                                  <p className="tabular mt-0.5 text-[12px] text-[var(--faint)]">ID {sid} · {s.age ?? '—'} yosh</p>
                                </div>
                                <div className="flex shrink-0 items-center gap-1">{renderRowActions(rel)}</div>
                              </div>
                              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 pl-[50px]">
                                <Meta icon={Phone}>{formatPhoneUz(s.phone_number)}</Meta>
                                {renderPayment(rel)}
                              </div>
                              <div className="mt-2.5 flex flex-wrap items-center gap-2 pl-[50px]">
                                <span className="text-[12px] text-[var(--faint)]">Qo'shilgan:</span>
                                {renderJoinedDate(rel)}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="hidden overflow-x-auto lg:block">
                        <table className="w-full min-w-[760px] text-left">
                          <thead>
                            <tr className="border-b border-[var(--border)] text-[12px] font-medium text-[var(--muted-foreground)]">
                              <th className="w-12 px-4 py-2.5 font-medium">#</th>
                              <th className="px-4 py-2.5 font-medium">Student</th>
                              <th className="px-4 py-2.5 font-medium">Telefon</th>
                              <th className="px-4 py-2.5 font-medium">Qo'shilgan</th>
                              <th className="px-4 py-2.5 font-medium">Chiqgan</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--border)]">
                            {pagedRows.map((rel, i) => {
                              const s = rel.student!;
                              const sid = studentIdOf(rel);
                              return (
                                <tr key={String(rel.id)} className="transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_2.5%,transparent)]">
                                  <td className="tabular px-4 py-3 text-[12.5px] text-[var(--faint)]">{startIndex + i + 1}</td>
                                  <td className="px-4 py-3">
                                    <Link href={`/students/${sid}`} className="group flex min-w-0 items-center gap-3">
                                      <Avatar src={studentPhoto(s.photo)} first={s.first_name} last={s.last_name} seed={sid} size={34} />
                                      <span className="min-w-0">
                                        <span className="block truncate text-[13.5px] font-semibold text-[var(--foreground)] group-hover:underline">
                                          {s.first_name} {s.last_name}
                                        </span>
                                        <span className="tabular mt-0.5 block text-[12px] text-[var(--faint)]">ID {sid}</span>
                                      </span>
                                    </Link>
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3 text-[13px] tabular text-[var(--muted-foreground)]">
                                    {formatPhoneUz(s.phone_number)}
                                  </td>
                                  <td className="px-4 py-3 text-[13px] tabular text-[var(--muted-foreground)]">{formatDate(rel.joined_date)}</td>
                                  <td className="px-4 py-3 text-[13px] tabular text-[var(--muted-foreground)]">{formatDate(rel.left_date)}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div className="divide-y divide-[var(--border)] lg:hidden">
                        {pagedRows.map((rel) => {
                          const s = rel.student!;
                          const sid = studentIdOf(rel);
                          return (
                            <div key={String(rel.id)} className="p-4">
                              <div className="flex items-start gap-3">
                                <Avatar src={studentPhoto(s.photo)} first={s.first_name} last={s.last_name} seed={sid} size={38} />
                                <div className="min-w-0 flex-1">
                                  <Link href={`/students/${sid}`} className="block truncate text-[14px] font-semibold text-[var(--foreground)] hover:underline">
                                    {s.first_name} {s.last_name}
                                  </Link>
                                  <p className="tabular mt-0.5 text-[12px] text-[var(--faint)]">ID {sid}</p>
                                </div>
                              </div>
                              <div className="mt-3 space-y-1.5 pl-[50px]">
                                <Meta icon={Phone}>{formatPhoneUz(s.phone_number)}</Meta>
                                <p className="text-[12.5px] text-[var(--muted-foreground)]">
                                  Qo'shilgan: <span className="tabular text-[var(--foreground)]">{formatDate(rel.joined_date)}</span>
                                  <span className="mx-1.5 text-[var(--faint)]">·</span>
                                  Chiqgan: <span className="tabular text-[var(--foreground)]">{formatDate(rel.left_date)}</span>
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                  {renderPager()}
                </div>
              )}
            </>
          )}

          {activeTab === 'lessons' && (
            <>
              <PanelBar>
                <PanelTitle title="Darslar" meta={`${totalLessons} ta`} />
                {totalLessons > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowDeleteLessons(true)}
                    className="h-9 rounded-[11px] text-[12.5px] text-[var(--bad)]"
                  >
                    <Trash2 /> Darslarni o'chirish
                  </Button>
                )}
                <Button
                  size="sm"
                  onClick={() => setShowGenerateLessons(true)}
                  disabled={closed}
                  className="h-9 rounded-[11px] text-[12.5px]"
                >
                  <CalendarDays /> Darslar yaratish
                </Button>
              </PanelBar>

              {nextUpcomingLesson && (
                <div className="flex flex-wrap items-center gap-4 border-b border-[var(--border)] bg-[color-mix(in_oklab,var(--accent)_6%,transparent)] px-4 py-4 md:px-5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-[color-mix(in_oklab,var(--accent)_14%,transparent)] text-[var(--accent-ink)]">
                    <CalendarClock className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-medium text-[var(--muted-foreground)]">Keyingi dars</p>
                    <p className="mt-1 text-[15px] font-semibold tracking-[-0.01em] text-[var(--foreground)]">
                      {nextLessonLabel}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {nextUpcomingLesson.parity && (
                      <Chip tone="neutral">{PARITY_LABEL[nextUpcomingLesson.parity] || nextUpcomingLesson.parity}</Chip>
                    )}
                    {(nextUpcomingLesson.room?.name || room?.name) && (
                      <Meta icon={MapPin}>{nextUpcomingLesson.room?.name || room?.name}</Meta>
                    )}
                  </div>
                </div>
              )}

              {totalLessons === 0 ? (
                <EmptyState
                  icon={CalendarDays}
                  title="Darslar mavjud emas"
                  text={closed ? "Guruh yopilgan." : "Guruh uchun darslarni avtomatik yaratishingiz mumkin."}
                >
                  {!closed && (
                    <Button size="sm" onClick={() => setShowGenerateLessons(true)}>
                      <CalendarDays /> Darslar yaratish
                    </Button>
                  )}
                </EmptyState>
              ) : (
                <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 md:p-5">
                  {sortedLessons.map((lesson) => {
                    const ymd = ymdFromString(lesson.date) || '';
                    const isToday = ymd === today;
                    const isPast = !!ymd && ymd < today;
                    const isHoliday = lesson.day_type === 'holiday';
                    const weekday = ymd ? UZ_WEEKDAYS[weekdayFromYmd(ymd)] : '—';
                    const dayNum = ymd ? Number(ymd.slice(8, 10)) : '—';
                    const monthShort = ymd ? UZ_MONTHS_SHORT[Number(ymd.slice(5, 7)) - 1] : '';
                    const roomName = lesson.room?.name || room?.name || null;
                    const pLabel = lesson.parity ? (PARITY_LABEL[lesson.parity] || lesson.parity) : null;
                    return (
                      <article
                        key={String(lesson.id)}
                        className={cn(
                          'rounded-[16px] border p-4 transition-colors',
                          isToday
                            ? 'border-[color-mix(in_oklab,var(--accent)_35%,var(--border))] bg-[color-mix(in_oklab,var(--accent)_5%,transparent)]'
                            : 'border-[var(--border)] bg-[color-mix(in_oklab,var(--card)_55%,transparent)]',
                          isPast && !isToday && 'opacity-75',
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={cn(
                              'grid w-12 shrink-0 place-items-center rounded-[12px] py-1.5 leading-none',
                              isToday
                                ? 'bg-[var(--accent)] text-white'
                                : 'bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-[var(--foreground)]',
                            )}
                          >
                            <span className="tabular text-[18px] font-semibold">{dayNum}</span>
                            <span className="mt-0.5 text-[10.5px] font-medium opacity-80">{monthShort}</span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-[14px] font-semibold text-[var(--foreground)]">{weekday}</p>
                                <p className="mt-0.5 text-[12.5px] tabular text-[var(--muted-foreground)]">{formatDate(lesson.date)}</p>
                              </div>
                              {isToday ? (
                                <Chip tone="accent">Bugun</Chip>
                              ) : isPast ? (
                                <Chip tone="neutral">O'tgan</Chip>
                              ) : (
                                <Chip tone="neutral">Kelasi</Chip>
                              )}
                            </div>
                            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                              <Meta icon={Clock}>{lessonTime(lesson)}</Meta>
                              {roomName && <Meta icon={MapPin}>{roomName}</Meta>}
                              {pLabel && <Chip tone="neutral">{pLabel}</Chip>}
                            </div>
                            {isHoliday && (
                              <div className="mt-2.5">
                                <Chip tone="warn" icon={CalendarOff}>
                                  Dam kuni{lesson.day_note ? ` · ${lesson.day_note}` : ''}
                                </Chip>
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {activeTab === 'attendance' && (
            <>
              <PanelBar className="justify-between">
                <PanelTitle title="Davomat jadvali" meta={`${UZ_MONTHS[gridMonth - 1]} ${gridYear}`} />
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="flex items-center gap-0.5 rounded-[11px] border border-[var(--border)] bg-[color-mix(in_oklab,var(--card)_75%,transparent)] p-0.5">
                    <IconButton label="Oldingi oy" onClick={() => shiftGridMonth(-1)}>
                      <ChevronLeft />
                    </IconButton>
                    <span className="min-w-[104px] px-1 text-center text-[13px] font-medium text-[var(--foreground)]">
                      {UZ_MONTHS[gridMonth - 1]} {gridYear}
                    </span>
                    <IconButton label="Keyingi oy" onClick={() => shiftGridMonth(1)}>
                      <ChevronRight />
                    </IconButton>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const y = Number(today.slice(0, 4));
                      const m = Number(today.slice(5, 7));
                      setGridYear(y);
                      setGridMonth(m);
                    }}
                    className="h-9 rounded-[11px] text-[12.5px]"
                  >
                    Bugun
                  </Button>
                  {unitsMode && (
                    <Button size="sm" variant="outline" onClick={() => setUnitsOpen(true)} className="h-9 rounded-[11px] text-[12.5px]">
                      <BookOpen /> Kitobni biriktirish
                    </Button>
                  )}
                  <IconButton
                    label="Jadvalni yangilash"
                    onClick={() => setGridVersion((v) => v + 1)}
                    disabled={gridLoading}
                  >
                    <RefreshCw className={gridLoading ? 'animate-spin' : ''} />
                  </IconButton>
                </div>
              </PanelBar>

              {gridLoading ? (
                <div className="flex items-center justify-center gap-2.5 px-4 py-16 text-[13.5px] text-[var(--muted-foreground)]">
                  <Loader2 className="size-4 animate-spin" /> Davomat jadvali yuklanmoqda…
                </div>
              ) : activeTotal === 0 ? (
                <EmptyState
                  icon={Users}
                  title="Studentlar mavjud emas"
                  text="Davomat jadvalini ko'rish uchun guruhga student qo'shing."
                />
              ) : gridLessons.length === 0 ? (
                <EmptyState
                  icon={CalendarDays}
                  title="Bu oyda darslar mavjud emas"
                  text={`${UZ_MONTHS[gridMonth - 1]} ${gridYear} uchun darslar topilmadi.`}
                />
              ) : (
                <div ref={gridRef} className="max-h-[70vh] overflow-auto">
                  <table className="w-full min-w-max border-separate border-spacing-0 text-[13px]">
                    <thead>
                      <tr>
                        <th style={{ height: 48 }} className="sticky left-0 top-0 z-30 min-w-[176px] border-b border-r border-[var(--border)] bg-[var(--card)] px-4 py-2.5 text-left text-[12px] font-medium text-[var(--muted-foreground)]">
                          Student
                        </th>
                        {gridLessons.map((lesson) => {
                          const ymd = ymdFromString(lesson.date) || '';
                          const isToday = ymd === today;
                          const dayNum = ymd ? Number(ymd.slice(8, 10)) : '—';
                          const wd = ymd ? UZ_WEEKDAYS_SHORT[weekdayFromYmd(ymd)] : '';
                          return (
                            <th
                              key={lesson.id}
                              title={`${formatDate(lesson.date)}${lesson.start_time ? ` · ${lesson.start_time.slice(0, 5)}` : ''}`}
                              style={{ height: 48 }}
                              className={cn(
                                'sticky top-0 z-20 min-w-[72px] border-b border-r border-[var(--border)] px-2 py-2 text-center align-middle text-[12px] font-medium',
                                isToday
                                  ? 'bg-[color-mix(in_oklab,var(--accent)_10%,var(--card))] text-[var(--accent-ink)]'
                                  : 'bg-[var(--card)] text-[var(--muted-foreground)]',
                              )}
                            >
                              <span className="tabular block text-[13px] font-semibold leading-none">{dayNum}</span>
                              <span className="mt-1 block text-[10.5px] font-normal leading-none opacity-80">{wd}</span>
                            </th>
                          );
                        })}
                        <th style={{ height: 48 }} className="sticky right-0 top-0 z-30 min-w-[64px] border-b border-l border-[var(--border)] bg-[var(--card)] px-2 py-2.5 text-center text-[12px] font-medium text-[var(--muted-foreground)]">
                          %
                        </th>
                      </tr>
                      {unitsMode && (
                        <tr>
                          <th style={{ top: 48 }} className="sticky left-0 z-30 border-b border-r border-[var(--border)] bg-[var(--card)] px-4 py-1.5 text-left text-[12px] font-medium text-[var(--muted-foreground)]">
                            <span className="flex items-center gap-1.5">
                              <BookOpen className="size-3.5" /> Unit
                            </span>
                          </th>
                          {gridLessons.map((lesson) => {
                            const d = unitDays[lesson.id];
                            const off = d && d.day_type === 'holiday';
                            const u = d?.unit;
                            return (
                              <th key={lesson.id} style={{ top: 48 }} className="sticky z-20 border-b border-r border-[var(--border)] bg-[var(--card)] p-1 align-middle">
                                {!d ? (
                                  <span className="block h-9" />
                                ) : off ? (
                                  <span className="grid h-9 place-items-center rounded-[9px] bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] text-[11px] font-medium text-[var(--faint)]">Dam</span>
                                ) : u ? (
                                  <button
                                    type="button"
                                    onClick={() => setUnitPick(d)}
                                    title={`${u.code ? `${u.code} · ` : ''}${u.title}. Almashtirish uchun bosing`}
                                    className="flex h-9 w-full min-w-[64px] flex-col items-start justify-center gap-px overflow-hidden rounded-[9px] px-1.5 text-left text-white transition-[filter,transform] hover:brightness-110 active:scale-[0.97]"
                                    style={{ background: THEME_BG[u.theme] || '#1f9d6b' }}
                                  >
                                    <span className="w-full truncate text-[11px] font-bold leading-none">{u.code || 'Unit'}</span>
                                    <span className="w-full truncate text-[10px] font-medium leading-none opacity-85">{u.title}</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setUnitPick(d)}
                                    title={d.day_type === 'exam' ? 'Imtihon kuni: unit biriktirish' : 'Unit biriktirish'}
                                    className="grid h-9 w-full min-w-[64px] place-items-center rounded-[9px] border border-dashed border-[var(--border-strong)] text-[11px] font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-soft)]"
                                  >
                                    {d.day_type === 'exam' ? 'Imtihon' : d.day_type === 'revision' ? 'Takror' : '＋ Unit'}
                                  </button>
                                )}
                              </th>
                            );
                          })}
                          <th style={{ top: 48 }} className="sticky right-0 z-30 border-b border-l border-[var(--border)] bg-[var(--card)]" />
                        </tr>
                      )}
                    </thead>
                    <tbody>
                      {activeRelations.map((rel) => {
                        const s = rel.student!;
                        const sid = studentIdOf(rel);
                        const fallbackJoin = ymdFromString(rel.joined_date);
                        const joinYmd = ymdFromString(studentJoinDates[sid]) || fallbackJoin;
                        let presentCount = 0;
                        let markedCount = 0;
                        for (const l of gridLessons) {
                          const c = gridAttendance[l.id]?.[sid];
                          if (c !== undefined) {
                            markedCount += 1;
                            if (c.is_present) presentCount += 1;
                          }
                        }
                        const pct = markedCount > 0 ? Math.round((presentCount / markedCount) * 100) : null;
                        const pctColor = pct == null
                          ? 'text-[var(--faint)]'
                          : pct >= 80
                            ? 'text-[var(--ok)]'
                            : pct >= 50
                              ? 'text-[var(--warn)]'
                              : 'text-[var(--bad)]';
                        return (
                          <tr key={String(rel.id)}>
                            <td className="sticky left-0 z-10 border-b border-r border-[var(--border)] bg-[var(--card)] px-4 py-2">
                              <div className="flex items-center gap-1">
                                <Link href={`/students/${sid}`} className="flex min-w-0 flex-1 items-center gap-2.5 hover:underline">
                                  <Avatar src={studentPhoto(s.photo)} first={s.first_name} last={s.last_name} seed={sid} size={28} />
                                  <span className="min-w-0">
                                    <span className="block max-w-[130px] truncate text-[13px] font-medium text-[var(--foreground)]">
                                      {s.last_name} {s.first_name}
                                    </span>
                                  </span>
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => openStudentFinance(sid, `${s.first_name} ${s.last_name || ''}`.trim(), Number(group?.id) || undefined)}
                                  aria-label="Moliya: qarz, toʻlovlar, individual narx"
                                  title="Moliya: qarz, toʻlovlar, individual narx"
                                  className="grid size-7 shrink-0 place-items-center rounded-[8px] text-[var(--faint)] transition-colors hover:bg-[color-mix(in_oklab,var(--accent)_10%,transparent)] hover:text-[var(--accent)]"
                                >
                                  <Wallet className="size-3.5" />
                                </button>
                              </div>
                            </td>
                            {gridLessons.map((lesson) => {
                              const ymd = ymdFromString(lesson.date) || '';
                              const joinKey = studentJoinDates[sid] ? ymdFromString(studentJoinDates[sid]) : ymdFromString(rel.joined_date);
                              const beforeJoin = !!joinKey && !!ymd && ymd < joinKey;
                              const isFuture = !!ymd && ymd > today;
                              const isActive = activeCell?.lessonId === lesson.id && activeCell?.studentId === sid;
                              const cell = gridAttendance[lesson.id]?.[sid];
                              const baseTd = 'border-b border-r border-[var(--border)] p-1 text-center align-middle';
                              if (beforeJoin) {
                                return <td key={lesson.id} className={cn(baseTd, 'text-[var(--faint)]')}>—</td>;
                              }
                              if (isActive) {
                                return (
                                  <td key={lesson.id} className={cn(baseTd, 'relative z-20')}>
                                    <div className="mx-auto w-[112px] rounded-[10px] border border-[var(--border-strong)] bg-[var(--card)] p-1.5 text-left shadow-sm">
                                      <div className="flex gap-1">
                                        <button
                                          type="button"
                                          onClick={() => void markGridAttendance(lesson.id, sid, true)}
                                          className="h-7 flex-1 rounded-[7px] border border-[color-mix(in_oklab,var(--ok)_35%,transparent)] bg-[color-mix(in_oklab,var(--ok)_12%,transparent)] text-[12px] font-semibold text-[var(--ok)] transition-colors hover:bg-[color-mix(in_oklab,var(--ok)_20%,transparent)]"
                                          title="Keldi"
                                        >
                                          B
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setShowReasonInput(true)}
                                          className={cn(
                                            'h-7 flex-1 rounded-[7px] border text-[12px] font-semibold transition-colors',
                                            showReasonInput
                                              ? 'border-[color-mix(in_oklab,var(--bad)_45%,transparent)] bg-[color-mix(in_oklab,var(--bad)_18%,transparent)] text-[var(--bad)]'
                                              : 'border-[color-mix(in_oklab,var(--bad)_28%,transparent)] bg-[color-mix(in_oklab,var(--bad)_8%,transparent)] text-[var(--bad)] hover:bg-[color-mix(in_oklab,var(--bad)_16%,transparent)]',
                                          )}
                                          title="Kelmadi"
                                        >
                                          Y
                                        </button>
                                      </div>
                                      {showReasonInput && (
                                        <>
                                          <input
                                            autoFocus
                                            value={cellReason}
                                            onChange={(e) => setCellReason(e.target.value)}
                                            onKeyDown={(e) => {
                                              if (e.key === 'Enter') {
                                                e.preventDefault();
                                                void markGridAttendance(lesson.id, sid, false, cellReason.trim() || undefined);
                                              } else if (e.key === 'Escape') {
                                                closeCell();
                                              }
                                            }}
                                            placeholder="Sababi…"
                                            aria-label="Kelmaganlik sababi"
                                            className="mt-1.5 h-7 w-full rounded-[7px] border border-[var(--border-strong)] bg-[var(--background)] px-1.5 text-[12px] text-[var(--foreground)] outline-none placeholder:text-[var(--faint)] focus:border-[var(--accent)]"
                                          />
                                          <div className="mt-1 flex items-center justify-end gap-1">
                                            <button
                                              type="button"
                                              onClick={() => void markGridAttendance(lesson.id, sid, false, cellReason.trim() || undefined)}
                                              className="grid size-6 place-items-center rounded-[7px] text-[var(--ok)] transition-colors hover:bg-[color-mix(in_oklab,var(--ok)_14%,transparent)]"
                                              aria-label="Saqlash"
                                              title="Saqlash"
                                            >
                                              <Check className="size-3.5" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={closeCell}
                                              className="grid size-6 place-items-center rounded-[7px] text-[var(--muted-foreground)] transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]"
                                              aria-label="Bekor qilish"
                                              title="Bekor qilish"
                                            >
                                              <X className="size-3.5" />
                                            </button>
                                          </div>
                                        </>
                                      )}
                                    </div>
                                  </td>
                                );
                              }
                              if (isFuture) {
                                return (
                                  <td key={lesson.id} className={baseTd}>
                                    <button
                                      type="button"
                                      disabled
                                      title="Kelgusi dars"
                                      className="mx-auto grid size-9 cursor-not-allowed place-items-center rounded-[10px] bg-[var(--muted)] text-[13px] text-[var(--faint)] opacity-60"
                                    >
                                      –
                                    </button>
                                  </td>
                                );
                              }
                              return (
                                <td key={lesson.id} className={baseTd}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveCell({ lessonId: lesson.id, studentId: sid });
                                      setShowReasonInput(false);
                                      setCellReason('');
                                    }}
                                    title={cell
                                      ? (cell.is_present ? 'Keldi' : `Kelmadi${cell.reason ? `: ${cell.reason}` : ''}`)
                                      : 'Belgilanmagan'}
                                    aria-label={cell
                                      ? (cell.is_present ? 'Keldi' : `Kelmadi${cell.reason ? `: ${cell.reason}` : ''}`)
                                      : 'Belgilanmagan'}
                                    className={cn(
                                      'mx-auto grid size-9 place-items-center rounded-[10px] border text-[14px] font-semibold transition-colors',
                                      cell?.is_present
                                        ? 'border-[color-mix(in_oklab,var(--ok)_30%,transparent)] bg-[color-mix(in_oklab,var(--ok)_12%,transparent)] text-[var(--ok)] hover:bg-[color-mix(in_oklab,var(--ok)_18%,transparent)]'
                                        : cell
                                          ? 'border-[color-mix(in_oklab,var(--bad)_30%,transparent)] bg-[color-mix(in_oklab,var(--bad)_12%,transparent)] text-[var(--bad)] hover:bg-[color-mix(in_oklab,var(--bad)_18%,transparent)]'
                                          : 'border-[var(--border)] bg-transparent text-[var(--faint)] hover:border-[var(--border-strong)] hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]',
                                    )}
                                  >
                                    {cell ? (cell.is_present ? '✓' : '✗') : '–'}
                                  </button>
                                </td>
                              );
                            })}
                            <td
                              className={cn(
                                'sticky right-0 z-10 border-b border-l border-[var(--border)] bg-[var(--card)] px-2 py-2 text-center text-[12.5px] font-semibold tabular',
                                pctColor,
                              )}
                              title={`${presentCount}/${markedCount}`}
                            >
                              {pct == null ? '—' : `${pct}%`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="border-t border-[var(--border)] p-4 md:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <SectionTitle>Oylik statistika</SectionTitle>
                    <p className="mt-0.5 text-[12.5px] text-[var(--muted-foreground)]">{UZ_MONTHS[gridMonth - 1]} {gridYear}</p>
                  </div>
                  <IconButton
                    label="Statistikani yangilash"
                    onClick={() => void fetchStats()}
                    disabled={statsLoading}
                  >
                    {statsLoading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
                  </IconButton>
                </div>

                {statsLoading ? (
                  <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="space-y-2">
                        <div className="skeleton h-3 w-20 rounded" />
                        <div className="skeleton h-7 w-16 rounded" />
                      </div>
                    ))}
                  </div>
                ) : monthlyStats ? (
                  <div className="mt-4 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
                    <div className="flex flex-wrap gap-x-8 gap-y-4">
                      <div>
                        <p className="text-[12.5px] text-[var(--muted-foreground)]">Davomat</p>
                        <p className="tabular mt-1 text-[26px] font-semibold leading-none tracking-[-0.02em] text-[var(--foreground)]">
                          {Math.round(Number(monthlyStats.presentPercent) || 0)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-[12.5px] text-[var(--muted-foreground)]">Keldi</p>
                        <p className="tabular mt-1 text-[22px] font-semibold leading-none text-[var(--ok)]">{monthlyStats.present}</p>
                      </div>
                      <div>
                        <p className="text-[12.5px] text-[var(--muted-foreground)]">Kelmadi</p>
                        <p className="tabular mt-1 text-[22px] font-semibold leading-none text-[var(--bad)]">{monthlyStats.absent}</p>
                      </div>
                      <div>
                        <p className="text-[12.5px] text-[var(--muted-foreground)]">Darslar</p>
                        <p className="tabular mt-1 text-[22px] font-semibold leading-none text-[var(--foreground)]">{monthlyStats.lessons}</p>
                      </div>
                    </div>
                    <div className="w-full max-w-sm">
                      <div className="h-2 overflow-hidden rounded-full bg-[var(--muted)]">
                        <div
                          className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-500"
                          style={{ width: `${Math.max(0, Math.min(100, Number(monthlyStats.presentPercent) || 0))}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-right text-[12px] tabular text-[var(--faint)]">
                        Jami {monthlyStats.totalAttendance || 0} belgi
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-[13px] text-[var(--muted-foreground)]">Bu oy uchun statistika mavjud emas.</p>
                )}
              </div>
            </>
          )}
        </Panel>

        <AddStudentsModal
          open={showAddModal}
          onOpenChange={setShowAddModal}
          groupId={groupId}
          groupName={group.name}
          onSuccess={() => { void reloadAll(false); }}
        />

        <GenerateLessonsModal
          open={showGenerateLessons}
          onOpenChange={setShowGenerateLessons}
          groupId={groupId}
          onSuccess={() => { void reloadAll(false); }}
        />

        <Dialog open={showDeleteLessons} onOpenChange={setShowDeleteLessons}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[color-mix(in_oklab,var(--bad)_12%,transparent)] text-[var(--bad)]">
                  <Trash2 className="size-4" />
                </span>
                Darslarni o'chirish
              </DialogTitle>
              <DialogDescription>
                Bu amalni ortga qaytarib bo'lmaydi. <span className="font-medium text-[var(--foreground)]">{group.name}</span> guruhidagi barcha {totalLessons} ta dars va ulardagi davomat yozuvlari o'chiriladi.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowDeleteLessons(false)} disabled={deletingLessons}>
                Bekor qilish
              </Button>
              <Button variant="destructive" onClick={() => void handleDeleteAllLessons()} disabled={deletingLessons}>
                {deletingLessons ? <><Loader2 className="animate-spin" /> O'chirilmoqda…</> : <><Trash2 /> Ha, o'chirish</>}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!confirmDateStudent} onOpenChange={(o) => { if (!o) setConfirmDateStudent(null); }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[color-mix(in_oklab,var(--accent)_12%,transparent)] text-[var(--accent-ink)]">
                  <CalendarClock className="size-4" />
                </span>
                Sanani o'zgartirish
              </DialogTitle>
              <DialogDescription>
                <span className="font-medium text-[var(--foreground)]">{confirmDateStudent?.studentName}</span> ning qo'shilgan sanasi birinchi dars sanasiga — <span className="font-medium text-[var(--foreground)]">{formatDate(confirmDateStudent?.firstLessonDate)}</span> ga o'rnatiladi.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirmDateStudent(null)} disabled={savingDate}>
                Bekor qilish
              </Button>
              <Button onClick={() => void handleSetJoinedToFirstLesson()} disabled={savingDate}>
                {savingDate ? <><Loader2 className="animate-spin" /> Saqlanmoqda…</> : <><Check /> Ha, o'rnatish</>}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!removeTarget} onOpenChange={(o) => { if (!o && !removing) setRemoveTarget(null); }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[color-mix(in_oklab,var(--bad)_12%,transparent)] text-[var(--bad)]">
                  <UserMinus className="size-4" />
                </span>
                Guruhdan chiqarish
              </DialogTitle>
              <DialogDescription>
                <span className="font-medium text-[var(--foreground)]">{removeTarget?.studentName}</span> ni guruhdan chiqarishni tasdiqlaysizmi? Student arxivga o'tkaziladi va faol ro'yxatdan olib tashlanadi.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setRemoveTarget(null)} disabled={removing}>
                Bekor qilish
              </Button>
              <Button variant="destructive" onClick={() => void confirmRemoveStudent()} disabled={removing}>
                {removing ? <><Loader2 className="animate-spin" /> Chiqarilmoqda…</> : <><UserMinus /> Chiqarish</>}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={showCloseGroup} onOpenChange={(o) => { if (!closingGroup) setShowCloseGroup(o); }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[color-mix(in_oklab,var(--bad)_12%,transparent)] text-[var(--bad)]">
                  <XCircle className="size-4" />
                </span>
                Guruhni yopish
              </DialogTitle>
              <DialogDescription>
                Guruh yopilganda barcha <span className="font-medium text-[var(--foreground)]">faol studentlar</span> guruhdan chiqariladi va yopilish sanasidan keyin qarzdorlik hisoblanmaydi. Bu amaldan keyin guruhga student qo'shib bo'lmaydi.
              </DialogDescription>
            </DialogHeader>
            <div>
              <Label htmlFor="close-date">Yopilish sanasi</Label>
              <Input
                id="close-date"
                type="date"
                value={closeDate}
                onChange={(e) => setCloseDate(e.target.value)}
                className="mt-1.5"
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowCloseGroup(false)} disabled={closingGroup}>
                Bekor qilish
              </Button>
              <Button variant="destructive" onClick={() => void handleCloseGroup()} disabled={closingGroup}>
                {closingGroup ? <><Loader2 className="animate-spin" /> Yopilmoqda…</> : <><XCircle /> Ha, yopish</>}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={showTransferModal} onOpenChange={(o) => { if (!o) closeTransferModal(); }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[color-mix(in_oklab,var(--accent)_12%,transparent)] text-[var(--accent-ink)]">
                  <ArrowRightLeft className="size-4" />
                </span>
                Studentni ko'chirish
              </DialogTitle>
              <DialogDescription>
                <span className="font-medium text-[var(--foreground)]">{transferStudentData ? `${transferStudentData.first_name} ${transferStudentData.last_name}` : ''}</span> ni boshqa guruhga ko'chiring.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5">
              <div>
                <Label htmlFor="transfer-teacher">O'qituvchi bo'yicha filtr</Label>
                <Select
                  value={transferTeacherId || 'all'}
                  onValueChange={(v) => {
                    setTransferTeacherId(v);
                    setTransferTargetGroupId('');
                  }}
                  disabled={targetGroupsLoading}
                >
                  <SelectTrigger id="transfer-teacher" className="mt-1.5">
                    <SelectValue placeholder="Barcha o'qituvchilar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Barcha o'qituvchilar</SelectItem>
                    {transferTeachers.map((t) => (
                      <SelectItem key={String(t.id)} value={String(t.id)}>
                        {teacherName(t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="transfer-target">Maqsad guruh</Label>
                  {targetGroupsLoading && (
                    <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--muted-foreground)]">
                      <Loader2 className="size-3.5 animate-spin" /> Yuklanmoqda…
                    </span>
                  )}
                </div>
                <Select
                  value={transferTargetGroupId || undefined}
                  onValueChange={(v) => setTransferTargetGroupId(v)}
                  disabled={targetGroupsLoading || transferGroupOptions.length === 0}
                >
                  <SelectTrigger id="transfer-target" className="mt-1.5">
                    <SelectValue placeholder={targetGroupsLoading ? 'Yuklanmoqda…' : "Guruhni tanlang"} />
                  </SelectTrigger>
                  <SelectContent>
                    {transferGroupOptions.map((g) => (
                      <SelectItem key={String(g.id)} value={String(g.id)}>
                        {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {!targetGroupsLoading && transferGroupOptions.length === 0 && (
                  <p className="mt-1.5 text-[12.5px] text-[var(--muted-foreground)]">
                    Bu filtr bo'yicha mos guruh topilmadi.
                  </p>
                )}
              </div>

              {transferTargetPreview && (
                <div className="rounded-[12px] border border-[var(--border)] bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)] px-3 py-2.5">
                  <p className="text-[13.5px] font-semibold text-[var(--foreground)]">{transferTargetPreview.name}</p>
                  <p className="mt-0.5 text-[12px] text-[var(--muted-foreground)]">
                    {[transferTargetPreview.mainTeacher ? teacherName(transferTargetPreview.mainTeacher) : null, `${Number(transferTargetPreview.student_count || 0)} student`].filter(Boolean).join(' · ')}
                  </p>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={closeTransferModal} disabled={transferLoading}>
                Bekor qilish
              </Button>
              <Button onClick={() => void handleTransferStudent()} disabled={transferLoading || targetGroupsLoading || !transferTargetGroupId}>
                {transferLoading ? <><Loader2 className="animate-spin" /> Ko'chirilmoqda…</> : <><ArrowRightLeft /> Ko'chirish</>}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </PageShell>
      {/* Units on lesson days: pick one for a day, or put a whole book on the group's days. */}
      <LessonUnitPicker
        lesson={unitPick}
        groupId={groupId}
        usedOn={(() => {
          const m: Record<number, string[]> = {};
          for (const l of Object.values(unitDays)) if (l.unit && l.id !== unitPick?.id) (m[l.unit.id] ||= []).push(`${Number(l.date.slice(8, 10))}-${UZ_MONTHS_SHORT[Number(l.date.slice(5, 7)) - 1]}`);
          return m;
        })()}
        onClose={() => setUnitPick(null)}
        onChanged={() => setUnitVersion((v) => v + 1)}
      />
      <GroupUnitsDialog
        open={unitsOpen}
        groupId={groupId}
        groupName={group?.name || ''}
        defaultFrom={today}
        onClose={() => setUnitsOpen(false)}
        onChanged={() => setUnitVersion((v) => v + 1)}
      />
    </Layout>
  );
}
