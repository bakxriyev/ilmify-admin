'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Layout from '@/components/Layout';
import {
  Search, Plus, Edit, Trash2, Users, User, Calendar, Clock, BookOpen,
  Filter, ChevronLeft, ChevronRight, Eye, RefreshCw, X, AlertCircle,
  MoreVertical, GraduationCap, Hash, CalendarDays, Clock3, XCircle,
  UserCheck, BookMarked, Layers, DoorOpen, Loader2, Check, ChevronsUpDown,
  School, MapPin, Phone, Mail, Shield, ChevronDown, ChevronUp,
  List, LayoutGrid,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  PageShell, PageHeader, Stats, Panel, PanelBar, SearchField, IconButton,
  Chip, Avatar, Person, EmptyState, PageLoader, Pager, hueFor,
} from '@/components/kit';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Popover, PopoverContent, PopoverTrigger,
} from '@/components/ui/popover';
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from '@/components/ui/command';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { groupsApi, type Group, type GetAllGroupsParams } from '@/services/groupsApi';
import { teachersApi, type Teacher } from '@/services/teachersApi';
import toast from 'react-hot-toast';
import { GroupTypeChip, groupType } from '@/components/groups/GroupType';
import { GroupCreateSheet } from '@/components/groups/GroupCreateSheet';
import { GroupCalendarSheet } from '@/components/groups/GroupCalendarSheet';
import { DayOffDialog } from '@/components/groups/DayOffDialog';
import { forgetGroups } from '@/components/groups/shared';
import { useBranch } from '@/lib/branch';
import { teacherPhoto } from '@/lib/photos';

const PARITY_OPTIONS = [
  { value: 'all', label: 'Barchasi' },
  { value: 'odd', label: 'Toq' },
  { value: 'even', label: 'Juft' },
  { value: 'everyday', label: 'Har kuni' },
];

const DAY_OPTIONS = [
  { value: 'all', label: 'Barcha kunlar' },
  { value: '1', label: 'Dushanba' },
  { value: '2', label: 'Seshanba' },
  { value: '3', label: 'Chorshanba' },
  { value: '4', label: 'Payshanba' },
  { value: '5', label: 'Juma' },
  { value: '6', label: 'Shanba' },
  { value: '0', label: 'Yakshanba' },
];

const TIME_SLOTS = [
  { value: 'all', label: 'Barcha vaqtlar' },
  { value: '06:00-09:00', label: '06:00 - 09:00' },
  { value: '09:00-12:00', label: '09:00 - 12:00' },
  { value: '12:00-15:00', label: '12:00 - 15:00' },
  { value: '15:00-18:00', label: '15:00 - 18:00' },
  { value: '18:00-21:00', label: '18:00 - 21:00' },
];

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

const monthNames = ['Yanvar','Fevral','Mart','Aprel','May','Iyun','Iyul','Avgust','Sentabr','Oktabr','Noyabr','Dekabr'];

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  return `${date.getDate()} ${monthNames[date.getMonth()]} ${date.getFullYear()}`;
};

const getInitials = (firstName: string, lastName: string) =>
  `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();

const getDayName = (dayNum: number) => {
  const names = ['Yakshanba','Dushanba','Seshanba','Chorshanba','Payshanba','Juma','Shanba'];
  return names[dayNum] || '';
};

const getParityBadge = (parity: string) => {
  if (parity === 'odd') return <Badge className="bg-amber-50 text-amber-700 border-amber-200 text-[11px] px-2 py-0.5">Toq</Badge>;
  if (parity === 'even') return <Badge className="bg-gray-100 text-gray-600 border-gray-200 text-[11px] px-2 py-0.5">Juft</Badge>;
  if (parity === 'everyday') return <Badge className="bg-green-50 text-green-700 border-green-200 text-[11px] px-2 py-0.5">Har kuni</Badge>;
  return null;
};

const formatPhone = (phone?: string) => {
  if (!phone) return '';
  return phone.replace(/[^\d]/g, '').replace(/(\d{3})(\d{2})(\d{3})(\d{2})(\d{2})/, '+$1 $2 $3 $4 $5');
};

export default function GroupsListPage() {
  const router = useRouter();
  const br = useBranch();
  const [showFilters, setShowFilters] = useState(true);

  const [groups, setGroups] = useState<Group[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [teachersLoading, setTeachersLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('groups_filter_page');
      return saved ? parseInt(saved) : 1;
    }
    return 1;
  });
  const [limit, setLimit] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('groups_filter_limit');
      return saved ? parseInt(saved) : 10;
    }
    return 10;
  });
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [refreshKey, setRefreshKey] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [dayOffOpen, setDayOffOpen] = useState(false);
  const [calGroup, setCalGroup] = useState<{ id: number; name: string } | null>(null);
  const changed = () => { forgetGroups(); setRefreshKey(k => k + 1); };

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [groupToDelete, setGroupToDelete] = useState<Group | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadFilterState = (key: string, def: string) => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(`groups_filter_${key}`);
      return saved !== null ? saved : def;
    }
    return def;
  };

  const [pSearch, setPSearch] = useState(() => loadFilterState('search', ''));
  const [pTeacherId, setPTeacherId] = useState<string>(() => loadFilterState('teacherId', ''));
  const [pParity, setPParity] = useState(() => loadFilterState('parity', 'all'));
  const [pDay, setPDay] = useState(() => loadFilterState('day', 'all'));
  const [pTime, setPTime] = useState(() => loadFilterState('time', 'all'));

  const [aSearch, setASearch] = useState(() => loadFilterState('aSearch', ''));
  const [aTeacherId, setATeacherId] = useState<string>(() => loadFilterState('aTeacherId', ''));
  const [aParity, setAParity] = useState(() => loadFilterState('aParity', 'all'));
  const [aDay, setADay] = useState(() => loadFilterState('aDay', 'all'));
  const [aTime, setATime] = useState(() => loadFilterState('aTime', 'all'));

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('groups_filter_search', pSearch);
      localStorage.setItem('groups_filter_teacherId', pTeacherId);
      localStorage.setItem('groups_filter_parity', pParity);
      localStorage.setItem('groups_filter_day', pDay);
      localStorage.setItem('groups_filter_time', pTime);
      localStorage.setItem('groups_filter_aSearch', aSearch);
      localStorage.setItem('groups_filter_aTeacherId', aTeacherId);
      localStorage.setItem('groups_filter_aParity', aParity);
      localStorage.setItem('groups_filter_aDay', aDay);
      localStorage.setItem('groups_filter_aTime', aTime);
      localStorage.setItem('groups_filter_page', String(page));
      localStorage.setItem('groups_filter_limit', String(limit));
    }
  }, [pSearch, pTeacherId, pParity, pDay, pTime, aSearch, aTeacherId, aParity, aDay, aTime, page, limit]);

  const applyFilters = () => {
    setASearch(pSearch);
    setATeacherId(pTeacherId);
    setAParity(pParity);
    setADay(pDay);
    setATime(pTime);
    setPage(1);
  };

  const clearFilters = () => {
    setPSearch('');
    setPTeacherId('');
    setPParity('all');
    setPDay('all');
    setPTime('all');
    setASearch('');
    setATeacherId('');
    setAParity('all');
    setADay('all');
    setATime('all');
    setPage(1);
  };

  const hasActiveFilters = !!(aSearch || aTeacherId || aDay !== 'all' || aParity !== 'all' || aTime !== 'all');
  const hasPendingChanges = !!(pSearch !== aSearch || pTeacherId !== aTeacherId || pParity !== aParity || pDay !== aDay || pTime !== aTime);

  useEffect(() => {
    const fetchTeachers = async () => {
      try {
        setTeachersLoading(true);
        const res = await teachersApi.getAll({ limit: 1000 });
        setTeachers(res.data || []);
      } catch {
      } finally {
        setTeachersLoading(false);
      }
    };
    fetchTeachers();
  }, []);

  useEffect(() => {
    const params: GetAllGroupsParams = {
      page,
      limit,
      include: 'mainTeacher,supportTeacher,lessons,room',
    };
    if (aSearch) params.name = aSearch;
    if (aTeacherId) params.teacher_id = aTeacherId;
    if (aParity && aParity !== 'all') params.parity = aParity;
    if (aDay && aDay !== 'all') {
      const dayNum = parseInt(aDay);
      if (!isNaN(dayNum) && dayNum >= 0 && dayNum <= 6) params.day = String(dayNum);
    }
    if (aTime && aTime !== 'all') {
      const [from, to] = aTime.split('-');
      if (from) params.start_time_from = from;
      if (to) params.start_time_to = to;
    }

    let cancelled = false;
    const doFetch = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await groupsApi.getAll(params);
        if (!cancelled) {
          setGroups(response.data);
          setTotal(response.pagination.total);
          setTotalPages(response.pagination.totalPages);
          setPage(response.pagination.page);
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err.message || 'Guruhlarni yuklashda xatolik');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    doFetch();
    return () => { cancelled = true; };
  }, [page, limit, aSearch, aTeacherId, aParity, aDay, aTime, refreshKey]);

  const handleDelete = async () => {
    if (!groupToDelete) return;
    try {
      setDeleteLoading(true);
      setDeleteError(null);
      await groupsApi.delete(groupToDelete.id);
      toast.success('Guruh o\'chirildi');
      setRefreshKey(k => k + 1);
      setShowDeleteModal(false);
      setGroupToDelete(null);
    } catch (err: any) {
      setDeleteError(err.message || 'Guruhni o\'chirishda xatolik');
    } finally {
      setDeleteLoading(false);
    }
  };

  const getLessonDay = (lesson: any) => {
    if (!lesson?.date) return -1;
    return new Date(lesson.date).getDay();
  };

  const getLessonDayName = (lesson: any) => {
    const day = getLessonDay(lesson);
    return day >= 0 ? getDayName(day) : '';
  };

  const getLessonTimes = (group: Group) => {
    if (!group.lessons || group.lessons.length === 0) return null;
    const first = group.lessons[0];
    return first.start_time?.slice(0, 5) || first.time || '';
  };

  const studentCount = groups.reduce((s, g) => s + (g.student_count || 0), 0);
  const trialCount = groups.reduce((s, g) => s + (g.trial_count || 0), 0);
  const roomCount = groups.filter(g => g.room).length;

  const tagBranch = (id?: number | string | null) => (br.isAll && br.multi ? br.nameOf(id) : null);
  const pickTeacher = (id: string) => {
    const next = pTeacherId === id ? '' : id;
    setPTeacherId(next);
    setATeacherId(next);
    setPage(1);
  };
  const activeFilterCount =
    (aSearch ? 1 : 0) + (aParity !== 'all' ? 1 : 0) + (aDay !== 'all' ? 1 : 0) + (aTime !== 'all' ? 1 : 0);
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  const parityChip = (parity: string) => {
    if (parity === 'odd') return <Chip tone="warn">Toq kunlar</Chip>;
    if (parity === 'even') return <Chip tone="violet">Juft kunlar</Chip>;
    if (parity === 'everyday') return <Chip tone="ok">Har kuni</Chip>;
    return null;
  };

  const roomCell = (group: Group) => {
    if (!group.room) return <span className="text-[var(--faint)]">—</span>;
    const seats = group.room.available_seats;
    return (
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 text-[13.5px] font-medium">
          <DoorOpen className="size-3.5 shrink-0 text-[var(--faint)]" />
          <span className="truncate">{group.room.name}</span>
        </div>
        <div className="tabular mt-0.5 text-[12px] text-[var(--faint)]">
          {group.room.capacity} oʻrin
          {seats !== undefined && (
            <>
              {' · '}
              <span className={seats > 0 ? 'text-[var(--ok)]' : 'text-[var(--bad)]'}>{seats} boʻsh</span>
            </>
          )}
        </div>
      </div>
    );
  };

  const groupMenu = (group: Group) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label="Amallar" className="kit-icon-btn grid size-8 place-items-center rounded-[10px] text-[var(--muted-foreground)] [&_svg]:size-4">
          <MoreVertical />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[180px]">
        <DropdownMenuItem asChild>
          <Link href={`/groups/${group.id}`}>
            <Eye className="mr-2 h-4 w-4" /> Batafsil
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setCalGroup({ id: Number(group.id), name: group.name })}>
          <CalendarDays className="mr-2 h-4 w-4" /> Dars kalendari
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/groups/${group.id}/edit`}>
            <Edit className="mr-2 h-4 w-4" /> Tahrirlash
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => {
            setGroupToDelete(group);
            setShowDeleteModal(true);
            setDeleteError(null);
          }}
          className="text-[var(--bad)] focus:text-[var(--bad)]"
        >
          <Trash2 className="mr-2 h-4 w-4" /> Oʻchirish
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (loading && groups.length === 0 && !error)
    return (
      <Layout>
        <PageLoader />
      </Layout>
    );

  return (
    <Layout>
      <PageShell>
        <PageHeader
          title="Guruhlar"
          count={total}
          subtitle={`${teachers.length} ta oʻqituvchi · ${studentCount} ta student`}
          actions={
            <>
              <Button variant="outline" size="sm" onClick={() => setDayOffOpen(true)}>
                <CalendarDays /> Bayram / dam kuni
              </Button>
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus /> Guruh yaratish
              </Button>
            </>
          }
        />

        <Stats
          items={[
            { label: 'Guruhlar', value: total, icon: School, tone: 'accent' },
            { label: 'Studentlar', value: studentCount, icon: Users, tone: 'ok', hint: trialCount ? `+${trialCount} proba` : 'shu sahifada' },
            { label: 'Oʻqituvchilar', value: teachers.length, icon: UserCheck, tone: 'violet' },
            { label: 'Xonasi bor', value: roomCount, icon: DoorOpen, tone: 'teal', hint: 'shu sahifada' },
          ]}
        />

        {error && (
          <div className="kit-rise flex items-center gap-2.5 rounded-[14px] border border-[color-mix(in_oklab,var(--bad)_25%,transparent)] bg-[color-mix(in_oklab,var(--bad)_8%,var(--card))] px-4 py-3 text-[13.5px] text-[var(--bad)]">
            <AlertCircle className="size-4 shrink-0" />
            <span className="min-w-0 flex-1">{error}</span>
            <Button variant="outline" size="sm" onClick={() => setRefreshKey((k) => k + 1)}>
              Qayta urinish
            </Button>
          </div>
        )}

        <Panel>
          <PanelBar>
            <form
              className="contents"
              onSubmit={(e) => {
                e.preventDefault();
                applyFilters();
              }}
            >
              <SearchField value={pSearch} onChange={setPSearch} placeholder="Guruh nomi" className="w-full sm:w-[220px]" />
              <Select value={pParity} onValueChange={setPParity}>
                <SelectTrigger className="h-9 w-[124px] text-[13px]" aria-label="Juftlik">
                  <SelectValue placeholder="Juftlik" />
                </SelectTrigger>
                <SelectContent>
                  {PARITY_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={pDay} onValueChange={setPDay}>
                <SelectTrigger className="h-9 w-[140px] text-[13px]" aria-label="Kun">
                  <SelectValue placeholder="Kun" />
                </SelectTrigger>
                <SelectContent>
                  {DAY_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={pTime} onValueChange={setPTime}>
                <SelectTrigger className="tabular h-9 w-[146px] text-[13px]" aria-label="Vaqt">
                  <SelectValue placeholder="Vaqt" />
                </SelectTrigger>
                <SelectContent>
                  {TIME_SLOTS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {hasPendingChanges && (
                <Button type="submit" size="sm" className="lg-materialize">
                  <Check /> Qoʻllash
                </Button>
              )}
              {hasActiveFilters && !hasPendingChanges && (
                <Button type="button" variant="ghost" size="sm" onClick={clearFilters} className="text-[var(--muted-foreground)]">
                  <X /> Tozalash
                  {activeFilterCount > 0 && <span className="tabular text-[var(--faint)]">{activeFilterCount}</span>}
                </Button>
              )}
            </form>
            <div className="ml-auto flex items-center gap-1.5">
              {loading && <Loader2 className="size-4 animate-spin text-[var(--faint)]" aria-label="Yuklanmoqda" />}
              <IconButton label="Yangilash" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
                <RefreshCw />
              </IconButton>
            </div>
          </PanelBar>

          {/* Teacher filter: one tap scopes the list to a teacher. */}
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--border)] px-3 py-2.5 [scrollbar-width:none] md:px-4">
            <span className="mr-1 shrink-0 pl-1 text-[12px] font-medium text-[var(--faint)]">Oʻqituvchi</span>
            {teachersLoading
              ? [1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton h-8 w-32 shrink-0 rounded-full" />)
              : teachers.map((t) => {
                  const on = aTeacherId === t.id;
                  const groupCount = (t.mainGroups?.length || 0) + (t.supportGroups?.length || 0);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => pickTeacher(t.id)}
                      aria-pressed={on}
                      className={cn(
                        'flex h-8 shrink-0 items-center gap-2 rounded-full border pl-1 pr-3 text-[13px] font-medium transition-[background-color,border-color,color] duration-150',
                        on
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                          : 'border-[var(--border)] text-[var(--muted-foreground)] hover:border-[var(--border-strong)] hover:text-[var(--foreground)]',
                      )}
                    >
                      <Avatar src={teacherPhoto(t.photo)} first={t.first_name} last={t.last_name} seed={`t${t.id}`} size={24} />
                      <span className="whitespace-nowrap">
                        {t.first_name} {t.last_name}
                      </span>
                      {groupCount > 0 && <span className="tabular text-[11.5px] text-[var(--faint)]">{groupCount}</span>}
                    </button>
                  );
                })}
          </div>

          {groups.length === 0 ? (
            <EmptyState
              icon={School}
              title="Guruhlar topilmadi"
              text={
                hasActiveFilters || aTeacherId
                  ? 'Filtrga mos guruh yoʻq. Shartlarni oʻzgartirib koʻring.'
                  : 'Birinchi guruhni yarating: oʻqituvchi, xona va dars kunlarini tanlaysiz.'
              }
            >
              {hasActiveFilters || aTeacherId ? (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  <X /> Filtrlarni tozalash
                </Button>
              ) : (
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus /> Guruh yaratish
                </Button>
              )}
            </EmptyState>
          ) : (
            <div className={loading ? 'pointer-events-none opacity-60 transition-opacity' : 'transition-opacity'}>
              <div className="hidden overflow-x-auto md:block">
                <table className="kit-table">
                  <thead>
                    <tr>
                      <th className="kit-idx">#</th>
                      <th>Guruh</th>
                      <th>Oʻqituvchi</th>
                      <th>Dars</th>
                      <th>Xona</th>
                      <th className="kit-num">Studentlar</th>
                      <th className="w-[84px]" aria-label="Amallar" />
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map((group, index) => {
                      const parity = group.lessons?.[0]?.parity || '';
                      const lessonDay = group.lessons?.[0] ? getLessonDayName(group.lessons[0]) : '';
                      const lessonTime = getLessonTimes(group);
                      return (
                        <tr key={group.id} data-clickable onClick={() => router.push(`/groups/${group.id}`)}>
                          <td className="kit-idx">{(page - 1) * limit + index + 1}</td>
                          <td className="max-w-[240px]">
                            <div className="flex min-w-0 items-center gap-3">
                              <span
                                className="kit-avatar grid size-9 shrink-0 place-items-center rounded-[11px]"
                                style={{ ['--h' as string]: hueFor(`g${group.level?.name || group.name}`) }}
                              >
                                <School className="size-4" />
                              </span>
                              <div className="min-w-0">
                                <div className="truncate text-[14px] font-semibold tracking-[-0.005em]">{group.name}</div>
                                {(group.level || groupType(group.group_type).seats || tagBranch((group as any).branch_id)) && (
                                  <div className="truncate text-[12px] text-[var(--faint)]">
                                    {[groupType(group.group_type).seats ? groupType(group.group_type).label : null, group.level?.name, tagBranch((group as any).branch_id)].filter(Boolean).join(' · ')}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="max-w-[230px]">
                            {group.mainTeacher ? (
                              <Person
                                src={teacherPhoto(group.mainTeacher.photo)}
                                first={group.mainTeacher.first_name}
                                last={group.mainTeacher.last_name}
                                seed={`t${group.mainTeacher.id}`}
                                size={32}
                                sub={formatPhone(group.mainTeacher.phone_number) || group.mainTeacher.gmail || undefined}
                              />
                            ) : (
                              <span className="text-[var(--faint)]">—</span>
                            )}
                          </td>
                          <td>
                            {lessonDay || lessonTime ? (
                              <div className="space-y-1">
                                <div className="tabular whitespace-nowrap text-[13.5px]">
                                  {lessonDay}
                                  {lessonTime && <span className="text-[var(--muted-foreground)]"> · {lessonTime}</span>}
                                </div>
                                {parity && parityChip(parity)}
                              </div>
                            ) : (
                              <span className="text-[13px] text-[var(--faint)]">Dars yoʻq</span>
                            )}
                          </td>
                          <td className="max-w-[180px]">{roomCell(group)}</td>
                          <td className="kit-num">
                            <div className="text-[15px] font-semibold">{group.student_count || 0}</div>
                            {(group.trial_count || 0) > 0 && (
                              <div className="text-[11.5px] font-medium text-[var(--warn)]">+{group.trial_count} proba</div>
                            )}
                          </td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-0.5">
                              <IconButton label="Dars kalendari" tone="accent" onClick={() => setCalGroup({ id: Number(group.id), name: group.name })}>
                                <CalendarDays />
                              </IconButton>
                              {groupMenu(group)}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden">
                {groups.map((group) => {
                  const parity = group.lessons?.[0]?.parity || '';
                  const lessonDay = group.lessons?.[0] ? getLessonDayName(group.lessons[0]) : '';
                  const lessonTime = getLessonTimes(group);
                  return (
                    <div key={group.id} className="kit-row cursor-pointer" onClick={() => router.push(`/groups/${group.id}`)}>
                      <div className="flex items-start gap-3">
                        <span
                          className="kit-avatar grid size-10 shrink-0 place-items-center rounded-[12px]"
                          style={{ ['--h' as string]: hueFor(`g${group.level?.name || group.name}`) }}
                        >
                          <School className="size-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[15px] font-semibold">{group.name}</div>
                          <div className="truncate text-[12.5px] text-[var(--faint)]">
                            {group.mainTeacher ? `${group.mainTeacher.first_name} ${group.mainTeacher.last_name}` : 'Oʻqituvchi yoʻq'}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="tabular text-[17px] font-semibold leading-none">{group.student_count || 0}</div>
                          <div className="mt-1 text-[11px] text-[var(--faint)]">student</div>
                        </div>
                        <div onClick={(e) => e.stopPropagation()}>{groupMenu(group)}</div>
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pl-[52px]">
                        {(lessonDay || lessonTime) && (
                          <Chip tone="neutral" icon={Clock}>
                            {[lessonDay, lessonTime].filter(Boolean).join(' · ')}
                          </Chip>
                        )}
                        <GroupTypeChip type={group.group_type} students={group.student_count || 0} />
                        {parity && parityChip(parity)}
                        {group.room && <Chip tone="neutral" icon={DoorOpen}>{group.room.name}</Chip>}
                        {(group.trial_count || 0) > 0 && <Chip tone="warn">+{group.trial_count} proba</Chip>}
                      </div>
                    </div>
                  );
                })}
              </div>

              <Pager
                page={page}
                totalPages={totalPages}
                onPage={(p) => setPage(Math.min(Math.max(1, p), totalPages))}
                summary={`${from}–${to} / ${total}`}
                limit={limit}
                onLimit={(n) => {
                  setLimit(n);
                  setPage(1);
                }}
                limits={PAGE_SIZE_OPTIONS}
              />
            </div>
          )}
        </Panel>
      </PageShell>

      {/* Delete Modal */}
      <Dialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <DialogContent className="max-w-md p-0 overflow-hidden">
          <div className="px-6 pt-6 pb-1">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Trash2 className="h-5 w-5" /> Guruhni o'chirish
              </DialogTitle>
              <DialogDescription className="mt-1">
                Bu amalni ortga qaytarib bo'lmaydi
              </DialogDescription>
            </DialogHeader>
          </div>
          <div className="p-6">
            <div className="flex items-start gap-4 mb-6">
              <div className="p-2.5 bg-red-100 rounded-full flex-shrink-0">
                <AlertCircle className="h-6 w-6 text-red-600" />
              </div>
              <div>
                <p className="text-gray-700 text-sm leading-relaxed">
                  <span className="font-bold text-red-600">{groupToDelete?.name}</span> guruhini o'chirishga ishonchingiz komilmi?
                </p>
                <p className="text-gray-500 text-xs mt-1">Bu guruhdagi barcha ma'lumotlar o'chiriladi</p>
              </div>
            </div>
            {deleteError && (
              <Alert variant="destructive" className="mb-4 bg-red-50 border-red-200 rounded-xl">
                <AlertCircle className="h-4 w-4 text-red-600" />
                <AlertDescription className="text-red-700 text-sm">{deleteError}</AlertDescription>
              </Alert>
            )}
            <DialogFooter className="flex gap-3 sm:gap-3">
              <Button variant="outline" onClick={() => setShowDeleteModal(false)}
                disabled={deleteLoading}
                className="flex-1 border-gray-300 hover:bg-gray-100 h-10 text-sm rounded-xl">
                Bekor qilish
              </Button>
              <Button variant="destructive" onClick={handleDelete}
                disabled={deleteLoading}
                className="flex-1 h-10 text-sm rounded-xl shadow-red-200/50">
                {deleteLoading ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    O'chirilmoqda...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Trash2 className="h-4 w-4" /> Guruhni o'chirish
                  </span>
                )}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <GroupCreateSheet open={createOpen} onOpenChange={setCreateOpen} onCreated={changed} />
      <GroupCalendarSheet group={calGroup} onOpenChange={(o) => !o && setCalGroup(null)} />
      <DayOffDialog open={dayOffOpen} onOpenChange={setDayOffOpen} onDone={changed} />
    </Layout>
  );
}
