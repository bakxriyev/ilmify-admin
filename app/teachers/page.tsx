'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Layout from '@/components/Layout';
import {
  Users, Plus, Search, RefreshCw, ChevronLeft, ChevronRight,
  Eye, Edit, Trash2, MoreVertical, Upload, X, AlertCircle, CheckCircle, XCircle,
  Phone, Mail, Calendar, Building, Loader2, Filter,
  UserPlus, Download, Grid, List, Clock, MapPin, 
  BookOpen, MessageSquare, Settings, BarChart3, ChevronDown, ChevronUp,
  GraduationCap, BookMarked, School, BadgeCheck, Users as UsersIcon, KeyRound, Wallet
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import {
  PageShell, PageHeader, Stats, Panel, PanelBar, SearchField, Segmented, IconButton,
  Chip, Avatar, Person, Meta, EmptyState, TableSkeleton, PageLoader, Pager,
} from '@/components/kit';
import { Checkbox } from '@/components/ui/checkbox';
import { debounce } from 'lodash';
import * as XLSX from 'xlsx';
import { teachersApi, type Teacher, type GetAllTeachersParams, getTeacherGroups } from '@/services/teachersApi';
import toast from 'react-hot-toast';
import { useBranch } from '@/lib/branch';

interface FilterParams {
  page: number;
  limit: number;
  sort_by: string;
  sort_order: 'asc' | 'desc';
  first_name?: string;
  last_name?: string;
  email?: string;
  phone_number?: string;
  group_id?: number | 'notnull' | 0;
  month?: number;
  year?: number;
}

export default function TeachersPage() {
  const router = useRouter();
  const br = useBranch();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // States
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [totalTeachers, setTotalTeachers] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [tableLoading, setTableLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
  const [selectedTeachers, setSelectedTeachers] = useState<string[]>([]);
  const [stats, setStats] = useState({
    total: 0,
    withGroups: 0,
    withoutGroups: 0,
    totalGroups: 0,
    totalStudents: 0,
  });

  // Delete modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [teacherToDelete, setTeacherToDelete] = useState<Teacher | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeletingMultiple, setIsDeletingMultiple] = useState(false);

  // Bulk import
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkData, setBulkData] = useState<Array<{
    first_name: string;
    last_name: string;
    email: string;
    phone_number: string;
    specialization: string;
    password: string;
  }>>([]);
  const [isBulkCreating, setIsBulkCreating] = useState(false);

  // Filters
  const [filters, setFilters] = useState<FilterParams>({
    page: 1,
    limit: 10,
    sort_by: 'id',
    sort_order: 'desc',
  });

  const monthNames = ['Yanvar','Fevral','Mart','Aprel','May','Iyun','Iyul','Avgust','Sentabr','Oktabr','Noyabr','Dekabr'];
  const [reportMonth, setReportMonth] = useState<number>(new Date().getMonth() + 1);
  const [reportYear, setReportYear] = useState<number>(new Date().getFullYear());

  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [showFilters, setShowFilters] = useState(false);

  // Debounced search
  useEffect(() => {
    const handler = setTimeout(() => {
      setFilters(prev => ({
        ...prev,
        page: 1,
        first_name: searchTerm || undefined,
        last_name: searchTerm || undefined,
        email: searchTerm || undefined,
        phone_number: searchTerm || undefined,
      }));
    }, 500);

    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Fetch teachers
  const fetchTeachers = useCallback(async () => {
    try {
      setTableLoading(true);

      const params: GetAllTeachersParams = {
        page: filters.page,
        limit: filters.limit,
        sort_by: filters.sort_by,
        sort_order: filters.sort_order,
      };

      // Search params
      if (filters.first_name) params.first_name = filters.first_name;
      if (filters.last_name) params.last_name = filters.last_name;
      if (filters.email) params.gmail = filters.email;
      if (filters.phone_number) params.phone_number = filters.phone_number;

      // Experience filter
   
      // Tab filter
      if (activeTab === 'with-groups') {
        params.group_id = 'notnull';
      } else if (activeTab === 'without-groups') {
        params.group_id = 0;
      }

      // Month/Year for payment stats
      if (reportMonth) params.month = reportMonth;
      if (reportYear) params.year = reportYear;

      const response = await teachersApi.getAll(params);
      
      setTeachers(response.data ?? []);
      setTotalTeachers(response.total ?? 0);
      setTotalPages(response.totalPages ?? 1);
      
      // Calculate stats
      const withGroupsCount = response.data?.filter((t: Teacher) => getTeacherGroups(t).length > 0).length || 0;
      const totalGroupsCount = response.data?.reduce((acc: number, t: Teacher) => acc + getTeacherGroups(t).length, 0) || 0;
      const totalStudentsCount = response.data?.reduce((acc: number, t: Teacher) => acc + (t.students_count || 0), 0) || 0;
      
      setStats({
        total: response.total || 0,
        withGroups: withGroupsCount,
        withoutGroups: (response.data?.length || 0) - withGroupsCount,
        totalGroups: totalGroupsCount,
        totalStudents: totalStudentsCount,
      });

      // Clear selection on page change
      setSelectedTeachers([]);
    } catch (err: any) {
      console.error('Fetch error:', err);
      toast.error(err.message || 'Oʻqituvchilarni yuklashda xatolik');
    } finally {
      setLoading(false);
      setTableLoading(false);
    }
  }, [filters, activeTab, reportMonth, reportYear]);

  useEffect(() => {
    fetchTeachers();
  }, [fetchTeachers]);

  // Delete single teacher
  const handleDelete = async () => {
    if (!teacherToDelete) return;
    try {
      setIsDeleting(true);
      await teachersApi.delete(teacherToDelete.id);
      toast.success(`${teacherToDelete.first_name} ${teacherToDelete.last_name} oʻchirildi`);
      fetchTeachers();
      setShowDeleteModal(false);
      setTeacherToDelete(null);
    } catch (err: any) {
      toast.error(err.message || 'Oʻchirishda xatolik');
    } finally {
      setIsDeleting(false);
    }
  };

  // Delete multiple teachers
  const handleDeleteMultiple = async () => {
    if (selectedTeachers.length === 0) return;
    try {
      setIsDeletingMultiple(true);
      await Promise.all(selectedTeachers.map(id => teachersApi.delete(id)));
      toast.success(`${selectedTeachers.length} ta oʻqituvchi oʻchirildi`);
      fetchTeachers();
      setSelectedTeachers([]);
    } catch (err: any) {
      toast.error(err.message || 'Oʻchirishda xatolik');
    } finally {
      setIsDeletingMultiple(false);
    }
  };

  // Toggle select all
  const toggleSelectAll = () => {
    if (selectedTeachers.length === teachers.length) {
      setSelectedTeachers([]);
    } else {
      setSelectedTeachers(teachers.map(t => t.id));
    }
  };

  // Bulk import handlers
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet);

        const formattedData = jsonData
          .map((row: any) => ({
            first_name: row.first_name || row.firstName || row['First Name'] || '',
            last_name: row.last_name || row.lastName || row['Last Name'] || '',
            email: row.email || row.Email || '',
            phone_number: row.phone_number || row.phone || row.Phone || '',
            specialization: row.specialization || row.Specialization || row.subject || row.Subject || '',
            password: row.password || '123456',
          }))
          .filter((row) => row.first_name && row.last_name && row.phone_number);

        setBulkData(formattedData);
        setShowBulkModal(true);
      } catch (err) {
        toast.error('Excel faylni oʻqishda xatolik');
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleBulkCreate = async () => {
    if (bulkData.length === 0) return;
    try {
      setIsBulkCreating(true);
      const response = await teachersApi.bulkCreate({ teachers: bulkData.map(d => ({ ...d, gmail: d.email })) });
      setShowBulkModal(false);
      setBulkData([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
      fetchTeachers();
      toast.success(`${response.success_count} ta oʻqituvchi qoʻshildi, ${response.errors.length} ta xatolik.`);
    } catch (err: any) {
      toast.error(err.message || 'Import qilishda xatolik');
    } finally {
      setIsBulkCreating(false);
    }
  };

  // Excel export
  const handleExportExcel = () => {
    try {
      const exportData = teachers.map((t) => ({
        'ID': t.id,
        'Ism': t.first_name,
        'Familiya': t.last_name,
        'Telefon': t.phone_number,
        'Parol': (t as any).password || '-',
        'Email': t.gmail || '-',
        'Yosh': t.age || '-',
        'Mutaxassislik': t.specialization || '-',
        'Oʻquvchilar soni': t.students_count || 0,
        'Guruhlar soni': getTeacherGroups(t).length,
        [`To'langan (${monthNames[reportMonth - 1]})`]: t.paid_count || 0,
        [`To'lanmagan (${monthNames[reportMonth - 1]})`]: t.unpaid_count || 0,
        'Qisman': t.partial_count || 0,
        'To\'lov foizi': t.paid_percent != null ? `${t.paid_percent}%` : '0%',
        "Jami to'langan summa": t.total_paid_amount || 0,
        'Jami qarz': t.total_debt || 0,
      }));
      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Oqituvchilar');
      const colWidths = [
        { wch: 8 }, { wch: 20 }, { wch: 20 }, { wch: 30 },
        { wch: 18 }, { wch: 8 }, { wch: 10 }, { wch: 25 },
        { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 18 }, { wch: 10 }, { wch: 10 }, { wch: 18 }, { wch: 16 },
      ];
      ws['!cols'] = colWidths;
      XLSX.writeFile(wb, `oqituvchilar_${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success('Excel fayl yuklandi');
    } catch (err) {
      toast.error('Eksport qilishda xatolik');
    }
  };

  // Pagination
  const handlePageChange = (page: number) => {
    setFilters((prev) => ({ ...prev, page }));
  };

  const handleLimitChange = (limit: number) => {
    setFilters((prev) => ({ ...prev, limit, page: 1 }));
  };

  const handleSortChange = (sortBy: string) => {
    setFilters((prev) => ({
      ...prev,
      sort_by: sortBy,
      sort_order: prev.sort_by === sortBy && prev.sort_order === 'asc' ? 'desc' : 'asc',
      page: 1,
    }));
  };

  const clearAllFilters = () => {
    setSearchTerm('');
    setActiveTab('all');
    setFilters({
      page: 1,
      limit: 10,
      sort_by: 'id',
      sort_order: 'desc',
    });
    setSelectedTeachers([]);
    if (searchInputRef.current) {
      searchInputRef.current.value = '';
    }
  };

  const formatPhone = (phone: string) => {
    const digits = phone.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('998')) {
      return `+${digits.slice(0, 3)} ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
    }
    return phone;
  };

  // Row click handler
  const handleRowClick = (teacherId: string, e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('a') || target.closest('[role="menuitem"]') || target.closest('.dropdown-trigger') || target.closest('.checkbox-cell')) {
      return;
    }
    router.push(`/teachers/${teacherId}`);
  };

  const tagBranch = (id?: number | string | null) => (br.isAll && br.multi ? br.nameOf(id) : null);
  const teacherPhoto = (t: Teacher) => (t.photo ? `${process.env.NEXT_PUBLIC_BACKEND_URL}/uploads/teachers/${t.photo}` : null);
  const studentsOf = (t: Teacher) =>
    t.students_count ?? getTeacherGroups(t).reduce((acc, g: any) => acc + (g.student_count || 0), 0);
  const from = totalTeachers === 0 ? 0 : (filters.page - 1) * filters.limit + 1;
  const to = Math.min(filters.page * filters.limit, totalTeachers);
  const allSelected = selectedTeachers.length === teachers.length && teachers.length > 0;
  const toggleOne = (id: string) =>
    setSelectedTeachers((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const payCell = (t: Teacher, compact = false) => {
    const pct = Math.max(0, Math.min(100, Math.round(t.paid_percent ?? 0)));
    const owe = (t.unpaid_count ?? 0) + (t.partial_count ?? 0);
    const tone = pct >= 80 ? 'var(--ok)' : pct >= 50 ? 'var(--warn)' : 'var(--bad)';
    return (
      <div className={compact ? 'min-w-0' : 'w-[184px]'}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="tabular text-[13.5px] font-semibold text-[var(--foreground)]">{pct}%</span>
          <span className="tabular whitespace-nowrap text-[11.5px] text-[var(--faint)]">
            {t.paid_count ?? 0} toʻladi{owe > 0 ? ` · ${owe} qarz` : ''}
          </span>
        </div>
        <div className="mt-1.5 h-[5px] overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]">
          <div className="h-full rounded-full transition-[width] duration-500 ease-out" style={{ width: `${pct}%`, background: tone }} />
        </div>
      </div>
    );
  };

  const groupsCell = (t: Teacher, max = 2) => {
    const g = getTeacherGroups(t);
    if (g.length === 0) return <Chip tone="neutral">Guruhsiz</Chip>;
    return (
      <div className="flex min-w-0 flex-wrap gap-1">
        {g.slice(0, max).map((group) => (
          <Chip key={group.id} tone="accent" title={group.name}>
            {group.name}
          </Chip>
        ))}
        {g.length > max && <Chip tone="neutral">+{g.length - max}</Chip>}
      </div>
    );
  };

  const teacherMenu = (teacher: Teacher) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label="Amallar" className="dropdown-trigger kit-icon-btn grid size-8 place-items-center rounded-[10px] text-[var(--muted-foreground)] [&_svg]:size-4">
          <MoreVertical />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[190px]">
        <DropdownMenuItem onClick={() => router.push(`/teachers/${teacher.id}`)}>
          <Eye className="mr-2 h-4 w-4" /> Koʻrish
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push(`/teachers/${teacher.id}/payments`)}>
          <Wallet className="mr-2 h-4 w-4" /> Toʻlovlar hisoboti
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push(`/teachers/${teacher.id}/edit`)}>
          <Edit className="mr-2 h-4 w-4" /> Tahrirlash
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => {
            setTeacherToDelete(teacher);
            setShowDeleteModal(true);
          }}
          className="text-[var(--bad)] focus:text-[var(--bad)]"
        >
          <Trash2 className="mr-2 h-4 w-4" /> Oʻchirish
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (loading && teachers.length === 0) {
    return (
      <Layout>
        <PageLoader />
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="w-full">
        <PageShell>
          <PageHeader
            title="Oʻqituvchilar"
            count={stats.total}
            actions={
              <>
                <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".xlsx,.xls" className="hidden" />
                <Button variant="outline" size="sm" onClick={handleExportExcel}>
                  <Download /> Eksport
                </Button>
                <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                  <Upload /> Import
                </Button>
                <Button size="sm" onClick={() => router.push('/teachers/new')}>
                  <UserPlus /> Yangi oʻqituvchi
                </Button>
              </>
            }
          />

          <Stats
            items={[
              { label: 'Jami', value: stats.total, icon: GraduationCap, tone: 'accent' },
              { label: 'Guruhi bor', value: stats.withGroups, icon: BadgeCheck, tone: 'teal', hint: stats.withoutGroups ? `${stats.withoutGroups} guruhsiz` : undefined },
              { label: 'Guruhlar', value: stats.totalGroups, icon: BookOpen, tone: 'violet' },
              { label: 'Oʻquvchilar', value: stats.totalStudents, icon: UsersIcon, tone: 'ok' },
            ]}
          />

          <Panel>
            <PanelBar>
              <Segmented
                id="teachers-tab"
                value={activeTab as 'all' | 'with-groups' | 'without-groups'}
                onChange={(v) => {
                  setActiveTab(v);
                  handlePageChange(1);
                }}
                options={[
                  { value: 'all', label: 'Hammasi' },
                  { value: 'with-groups', label: 'Guruhli' },
                  { value: 'without-groups', label: 'Guruhsiz' },
                ]}
              />
              <SearchField
                ref={searchInputRef}
                value={searchTerm}
                onChange={setSearchTerm}
                placeholder="Ism, email yoki telefon"
                className="order-last w-full md:order-none md:w-auto md:min-w-[200px] md:max-w-[320px] md:flex-1"
              />
              <div className="ml-auto flex items-center gap-1.5">
                <div className="flex items-center" title="Toʻlov hisoboti oyi">
                  <Select
                    value={reportMonth.toString()}
                    onValueChange={(v) => {
                      setReportMonth(parseInt(v));
                      setFilters((prev) => ({ ...prev, page: 1 }));
                    }}
                  >
                    <SelectTrigger className="h-9 w-[112px] rounded-r-none border-r-0 text-[13px]" aria-label="Hisobot oyi">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {monthNames.map((name, i) => (
                        <SelectItem key={i + 1} value={String(i + 1)}>
                          {name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={reportYear.toString()}
                    onValueChange={(v) => {
                      setReportYear(parseInt(v));
                      setFilters((prev) => ({ ...prev, page: 1 }));
                    }}
                  >
                    <SelectTrigger className="tabular h-9 w-[84px] rounded-l-none text-[13px]" aria-label="Hisobot yili">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[2023, 2024, 2025, 2026, 2027].map((y) => (
                        <SelectItem key={y} value={String(y)}>
                          {y}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Select value={filters.sort_by} onValueChange={handleSortChange}>
                  <SelectTrigger className="hidden h-9 w-[140px] text-[13px] sm:flex" aria-label="Saralash">
                    <SelectValue placeholder="Saralash" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="id">Yangi (ID)</SelectItem>
                    <SelectItem value="first_name">Ism</SelectItem>
                    <SelectItem value="last_name">Familiya</SelectItem>
                    <SelectItem value="groups_count">Guruhlar soni</SelectItem>
                  </SelectContent>
                </Select>
                <Segmented
                  id="teachers-view"
                  size="sm"
                  value={viewMode}
                  onChange={setViewMode}
                  className="hidden sm:flex"
                  options={[
                    { value: 'list', label: <List className="size-4" aria-label="Ro'yxat" /> },
                    { value: 'grid', label: <Grid className="size-4" aria-label="Kartalar" /> },
                  ]}
                />
                <IconButton label="Yangilash" onClick={() => fetchTeachers()} disabled={tableLoading}>
                  <RefreshCw className={tableLoading ? 'animate-spin' : ''} />
                </IconButton>
              </div>
            </PanelBar>

            {selectedTeachers.length > 0 && (
              <div className="lg-materialize flex flex-wrap items-center gap-3 border-b border-[var(--border)] bg-[var(--accent-soft)] px-4 py-2.5 md:px-5">
                <span className="tabular text-[13.5px] font-medium text-[var(--accent-ink)]">{selectedTeachers.length} ta tanlandi</span>
                <div className="ml-auto flex items-center gap-1.5">
                  <Button variant="ghost" size="sm" onClick={() => setSelectedTeachers([])}>
                    Bekor qilish
                  </Button>
                  <Button variant="destructive" size="sm" onClick={handleDeleteMultiple} disabled={isDeletingMultiple}>
                    {isDeletingMultiple ? <Loader2 className="animate-spin" /> : <Trash2 />}
                    Oʻchirish
                  </Button>
                </div>
              </div>
            )}

            {tableLoading && teachers.length === 0 ? (
              <TableSkeleton rows={6} cols={6} />
            ) : teachers.length === 0 ? (
              <EmptyState
                icon={GraduationCap}
                title="Oʻqituvchilar topilmadi"
                text={searchTerm ? `“${searchTerm}” boʻyicha hech kim topilmadi.` : 'Birinchi oʻqituvchini qoʻshing, keyin unga guruh biriktiring.'}
              >
                {(searchTerm || activeTab !== 'all') && (
                  <Button variant="outline" size="sm" onClick={clearAllFilters}>
                    Filtrlarni tozalash
                  </Button>
                )}
                <Button size="sm" onClick={() => router.push('/teachers/new')}>
                  <UserPlus /> Yangi oʻqituvchi
                </Button>
              </EmptyState>
            ) : (
              <div className={tableLoading ? 'pointer-events-none opacity-60 transition-opacity' : 'transition-opacity'}>
                {viewMode === 'list' ? (
                  <>
                    <div className="hidden overflow-x-auto lg:block">
                      <table className="kit-table">
                        <thead>
                          <tr>
                            <th className="checkbox-cell w-[44px]">
                              <Checkbox checked={allSelected} onCheckedChange={toggleSelectAll} aria-label="Hammasini tanlash" />
                            </th>
                            <th className="kit-idx !pl-1">#</th>
                            <th>Oʻqituvchi</th>
                            <th>Aloqa</th>
                            <th>Guruhlar</th>
                            <th className="kit-num">Oʻquvchilar</th>
                            <th>
                              Toʻlov · {monthNames[reportMonth - 1]}
                            </th>
                            <th className="w-[52px]" aria-label="Amallar" />
                          </tr>
                        </thead>
                        <tbody>
                          {teachers.map((teacher, index) => (
                            <tr
                              key={teacher.id}
                              data-clickable
                              onClick={(e) => handleRowClick(teacher.id, e)}
                              className={selectedTeachers.includes(teacher.id) ? 'bg-[var(--accent-soft)]' : undefined}
                            >
                              <td className="checkbox-cell" onClick={(e) => e.stopPropagation()}>
                                <Checkbox
                                  checked={selectedTeachers.includes(teacher.id)}
                                  onCheckedChange={() => toggleOne(teacher.id)}
                                  aria-label={`${teacher.first_name} ${teacher.last_name}ni tanlash`}
                                />
                              </td>
                              <td className="kit-idx !pl-1">{(filters.page - 1) * filters.limit + index + 1}</td>
                              <td className="max-w-[260px]">
                                <Person
                                  src={teacherPhoto(teacher)}
                                  first={teacher.first_name}
                                  last={teacher.last_name}
                                  seed={`t${teacher.id}`}
                                  sub={[teacher.specialization, `ID ${teacher.id}`, tagBranch((teacher as any).branch_id)].filter(Boolean).join(' · ')}
                                />
                              </td>
                              <td className="max-w-[240px]">
                                <div className="space-y-0.5">
                                  <Meta icon={Phone}>{formatPhone(teacher.phone_number)}</Meta>
                                  {teacher.gmail && <Meta icon={Mail}>{teacher.gmail}</Meta>}
                                </div>
                              </td>
                              <td className="max-w-[220px]">{groupsCell(teacher)}</td>
                              <td className="kit-num font-semibold">{studentsOf(teacher)}</td>
                              <td>{payCell(teacher)}</td>
                              <td onClick={(e) => e.stopPropagation()}>
                                <div className="flex justify-end">{teacherMenu(teacher)}</div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="lg:hidden">
                      {teachers.map((teacher) => (
                        <div key={teacher.id} className="kit-row cursor-pointer" onClick={(e) => handleRowClick(teacher.id, e)}>
                          <div className="flex items-start gap-3">
                            <div className="min-w-0 flex-1">
                              <Person
                                src={teacherPhoto(teacher)}
                                first={teacher.first_name}
                                last={teacher.last_name}
                                seed={`t${teacher.id}`}
                                size={40}
                                sub={[formatPhone(teacher.phone_number), tagBranch((teacher as any).branch_id)].filter(Boolean).join(' · ')}
                              />
                            </div>
                            <div onClick={(e) => e.stopPropagation()}>{teacherMenu(teacher)}</div>
                          </div>
                          <div className="mt-3 grid grid-cols-[1fr_auto] items-end gap-4 pl-[52px]">
                            <div className="min-w-0 space-y-2">
                              {groupsCell(teacher, 2)}
                              {payCell(teacher, true)}
                            </div>
                            <div className="text-right">
                              <div className="tabular text-[18px] font-semibold leading-none">{studentsOf(teacher)}</div>
                              <div className="mt-1 text-[11.5px] text-[var(--faint)]">oʻquvchi</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 md:p-4 xl:grid-cols-3 2xl:grid-cols-4">
                    {teachers.map((teacher) => (
                      <div
                        key={teacher.id}
                        onClick={(e) => handleRowClick(teacher.id, e)}
                        className="cursor-pointer rounded-[18px] border border-[var(--border)] bg-[var(--card)] p-4 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-[color-mix(in_oklab,var(--accent)_30%,transparent)] hover:shadow-[0_10px_28px_-14px_rgb(15_23_42/0.3)]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <Avatar src={teacherPhoto(teacher)} first={teacher.first_name} last={teacher.last_name} seed={`t${teacher.id}`} size={48} />
                          <div onClick={(e) => e.stopPropagation()}>{teacherMenu(teacher)}</div>
                        </div>
                        <div className="mt-3 truncate text-[15px] font-semibold tracking-[-0.01em]">
                          {teacher.first_name} {teacher.last_name}
                        </div>
                        <div className="mt-0.5 truncate text-[12px] text-[var(--faint)]">{teacher.specialization || `ID ${teacher.id}`}</div>
                        <div className="mt-3 space-y-1">
                          <Meta icon={Phone}>{formatPhone(teacher.phone_number)}</Meta>
                          {teacher.gmail && <Meta icon={Mail}>{teacher.gmail}</Meta>}
                        </div>
                        <div className="mt-3">{groupsCell(teacher, 2)}</div>
                        <div className="mt-3 flex items-end justify-between gap-4 border-t border-[var(--border)] pt-3">
                          <div className="min-w-0 flex-1">{payCell(teacher, true)}</div>
                          <div className="text-right">
                            <div className="tabular text-[17px] font-semibold leading-none">{studentsOf(teacher)}</div>
                            <div className="mt-1 text-[11.5px] text-[var(--faint)]">oʻquvchi</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <Pager
                  page={filters.page}
                  totalPages={totalPages}
                  onPage={handlePageChange}
                  summary={`${from}–${to} / ${totalTeachers}`}
                  limit={filters.limit}
                  onLimit={handleLimitChange}
                  limits={[5, 10, 20, 50, 100]}
                />
              </div>
            )}
          </Panel>
        </PageShell>

        {/* Delete Confirmation Modal - Blue theme */}
        <Dialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
          <DialogContent className="max-w-md p-0 overflow-hidden">
            <div className="px-6 pt-6 pb-1">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Trash2 className="h-6 w-6" />
                  Oʻqituvchini Oʻchirish
                </DialogTitle>
                <DialogDescription>
                  Bu amalni ortga qaytarib bo'lmaydi
                </DialogDescription>
              </DialogHeader>
            </div>
            <div className="p-6">
              <div className="flex items-center gap-4 mb-6">
                <div className="p-3 bg-red-100 dark:bg-red-900/30 rounded-full">
                  <AlertCircle className="h-8 w-8 text-red-600 dark:text-red-400" />
                </div>
                <div>
                  <p className="text-gray-700 dark:text-gray-300 text-lg">
                    <span className="font-bold text-red-600 dark:text-red-400">
                      {teacherToDelete?.first_name} {teacherToDelete?.last_name}
                    </span>{' '}
                    ni oʻchirishni tasdiqlaysizmi?
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    ID: {teacherToDelete?.id}
                  </p>
                </div>
              </div>
              <DialogFooter className="flex gap-3">
                <Button 
                  variant="outline" 
                  onClick={() => setShowDeleteModal(false)} 
                  className="flex-1 "
                >
                  Bekor qilish
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="flex-1 transition-all duration-300"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Oʻchirilmoqda...
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4 mr-2" />
                      Oʻchirish
                    </>
                  )}
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>

        {/* Bulk Import Modal - Blue theme */}
        <Dialog open={showBulkModal} onOpenChange={setShowBulkModal}>
          <DialogContent className="sm:max-w-[900px] max-h-[85vh] p-0 overflow-hidden">
            <div className="px-6 pt-6 pb-1">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Upload className="h-6 w-6" />
                  Excel dan Import
                </DialogTitle>
                <DialogDescription>
                  {bulkData.length} ta oʻqituvchi topildi. Import qilishdan oldin tekshirib oling.
                </DialogDescription>
              </DialogHeader>
            </div>
            <div className="p-6 overflow-x-auto">
              <div className="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="text-left py-3 px-4 font-medium text-gray-700 dark:text-gray-300">#</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-700 dark:text-gray-300">Ism</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-700 dark:text-gray-300">Familiya</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-700 dark:text-gray-300">Email</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-700 dark:text-gray-300">Telefon</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-700 dark:text-gray-300">Mutaxassislik</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bulkData.slice(0, 8).map((item, index) => (
                      <tr key={index} className="border-b border-gray-100 dark:border-gray-800 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all duration-300">
                        <td className="py-2 px-4 text-gray-800 dark:text-gray-200">{index + 1}</td>
                        <td className="py-2 px-4 text-gray-800 dark:text-gray-200">{item.first_name}</td>
                        <td className="py-2 px-4 text-gray-800 dark:text-gray-200">{item.last_name}</td>
                        <td className="py-2 px-4 text-gray-800 dark:text-gray-200">{item.email}</td>
                        <td className="py-2 px-4 text-gray-800 dark:text-gray-200">{item.phone_number}</td>
                        <td className="py-2 px-4 text-gray-800 dark:text-gray-200">{item.specialization || '-'}</td>
                      </tr>
                    ))}
                    {bulkData.length > 8 && (
                      <tr>
                        <td colSpan={6} className="text-center py-4 text-gray-500 dark:text-gray-400">
                          va yana {bulkData.length - 8} ta ...
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <DialogFooter className="p-6 border-t border-gray-200 dark:border-gray-800">
              <Button
                variant="outline"
                onClick={() => {
                  setShowBulkModal(false);
                  setBulkData([]);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                disabled={isBulkCreating}
               
              >
                Bekor qilish
              </Button>
              <Button
                onClick={handleBulkCreate}
                disabled={isBulkCreating || bulkData.length === 0}
                className="transition-all duration-300"
              >
                {isBulkCreating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Import qilinmoqda...
                  </>
                ) : (
                  `${bulkData.length} ta Oʻqituvchini Import Qilish`
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}