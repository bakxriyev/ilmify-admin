'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Layout from '@/components/Layout';
import { openStudentFinance } from '@/lib/studentFinance';
import {
  Users, Plus, Search, RefreshCw, ChevronLeft, ChevronRight,
  Eye, Edit, Trash2, MoreVertical, Upload, X, AlertCircle, CheckCircle,
  Phone, Mail, Calendar, Building, Loader2, Filter, Power,
  UserPlus, Download, Grid, List, Star, TrendingUp, Activity,
  Award, Clock, MapPin, Globe, BookOpen, MessageSquare, Bell,
  Settings, BarChart3, PieChart, Zap, Heart, Shield, Target,
  ChevronDown, ChevronUp, Maximize2, Minimize2, KeyRound, XCircle, Wallet,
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
import { Switch } from '@/components/ui/switch';
import {
  PageShell, PageHeader, Stats, Panel, PanelBar, SearchField, Segmented, IconButton,
  Chip, Status, Avatar, Person, Meta, EmptyState, TableSkeleton, PageLoader, Pager,
} from '@/components/kit';
import { debounce } from 'lodash';
import * as XLSX from 'xlsx';
import { studentsApi, type Student, type GetAllStudentsParams } from '../../services/studentApi';
import toast from 'react-hot-toast';
import { useBranch } from '@/lib/branch';

interface FilterParams {
  page: number;
  limit: number;
  sort_by: string;
  sort_order: 'asc' | 'desc';
  search?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone_number?: string;
  phone_number_empty?: 'true';
  group_id?: number | 'notnull' | 0;
  min_age?: number;
  max_age?: number;
}

export default function StudentsPage() {
  const router = useRouter();
  const br = useBranch();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // States
  const [students, setStudents] = useState<Student[]>([]);
  const [totalStudents, setTotalStudents] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [tableLoading, setTableLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    withGroup: 0,
    withoutGroup: 0,
    averageAge: 0,
  });

  // Bulk password
  const [bulkPasswordDialogOpen, setBulkPasswordDialogOpen] = useState(false);
  const [bulkPasswordValue, setBulkPasswordValue] = useState('');
  const [bulkPasswordLoading, setBulkPasswordLoading] = useState(false);

  // Delete modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Activate modal
  const [showActivateModal, setShowActivateModal] = useState(false);
  const [studentToActivate, setStudentToActivate] = useState<Student | null>(null);
  const [isActivating, setIsActivating] = useState(false);

  // Bulk import
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkData, setBulkData] = useState<Array<{
    first_name: string;
    last_name: string;
    age: number;
    email?: string;
    phone_number: string;
    password: string;
  }>>([]);
  const [isBulkCreating, setIsBulkCreating] = useState(false);

  // Tariff limit modal
  const [showTariffLimitModal, setShowTariffLimitModal] = useState(false);
  const [tariffLimitMessage, setTariffLimitMessage] = useState('');

  // Bulk confirm modal
  const [showBulkConfirmModal, setShowBulkConfirmModal] = useState(false);
  const [bulkConfirmAction, setBulkConfirmAction] = useState<'activate' | 'deactivate'>('activate');
  const [bulkResultMessage, setBulkResultMessage] = useState('');
  const [showBulkResultModal, setShowBulkResultModal] = useState(false);

  // Bulk import result modal
  const [showImportResultModal, setShowImportResultModal] = useState(false);
  const [importResult, setImportResult] = useState<{
    success: number;
    duplicatePhones: number;
    otherErrors: number;
    total: number;
  }>({ success: 0, duplicatePhones: 0, otherErrors: 0, total: 0 });

  // Filters
  const [filters, setFilters] = useState<FilterParams>({
    page: 1,
    limit: 10,
    sort_by: 'id',
    sort_order: 'desc',
  });
  const [ageFilter, setAgeFilter] = useState<{ min?: number; max?: number }>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [phoneFilterEmpty, setPhoneFilterEmpty] = useState(false);

  useEffect(() => {
    const handler = setTimeout(() => {
      setFilters(prev => ({
        ...prev,
        page: 1,
        search: searchTerm.trim() || undefined,
      }));
    }, 400);

    return () => clearTimeout(handler);
  }, [searchTerm]);

  const fetchStats = useCallback(async () => {
    try {
      const statsData = await studentsApi.getStats();
      setStats(prev => ({
        ...prev,
        total: statsData.total,
        active: statsData.active,
        inactive: statsData.inactive,
        withGroup: statsData.withGroup,
        withoutGroup: statsData.withoutGroup,
      }));
    } catch {}
  }, []);

  const fetchStudents = useCallback(async () => {
    try {
      setTableLoading(true);

      const params: GetAllStudentsParams = {
        page: filters.page,
        limit: filters.limit,
        sort_by: filters.sort_by,
        sort_order: filters.sort_order,
      };

      if (filters.search) params.search = filters.search;

      if (ageFilter.min) params.min_age = ageFilter.min;
      if (ageFilter.max) params.max_age = ageFilter.max;

      if (phoneFilterEmpty) params.phone_number_empty = 'true';

      if (activeTab === 'without-group') {
        params.group_id = 0;
      } else if (activeTab === 'with-group') {
        params.group_id = 'notnull';
      }

      const response = await studentsApi.getAll(params);

      setStudents(response.data ?? []);
      setTotalStudents(response.pagination?.total ?? 0);
      setTotalPages(response.pagination?.total_pages ?? 1);

      const avgAge = (response.data || []).length > 0
        ? Math.round((response.data || []).reduce((acc: number, s: Student) => acc + (s.age || 0), 0) / (response.data || []).length)
        : 0;

      setStats(prev => ({ ...prev, averageAge: avgAge }));
    } catch (err: any) {
      toast.error(err.message || 'Studentlarni yuklashda xatolik');
    } finally {
      setLoading(false);
      setTableLoading(false);
    }
  }, [filters, ageFilter, activeTab, phoneFilterEmpty]);

  useEffect(() => {
    fetchStudents();
    fetchStats();
  }, [fetchStudents, fetchStats]);

  // Delete
  const handleDelete = async () => {
    if (!studentToDelete) return;
    try {
      setIsDeleting(true);
      await studentsApi.delete(studentToDelete.id);
      toast.success(`Student ${studentToDelete.first_name} ${studentToDelete.last_name} o'chirildi`);
      fetchStudents();
      setShowDeleteModal(false);
      setStudentToDelete(null);
    } catch (err: any) {
      toast.error(err.message || 'Oʻchirishda xatolik');
    } finally {
      setIsDeleting(false);
    }
  };

  // Toggle active
  const handleToggleActive = async (student: Student, newState: boolean) => {
    try {
      await studentsApi.update(student.id, { isActive: newState });
      toast.success(`${student.first_name} ${student.last_name} ${newState ? 'faollashtirildi' : 'nofaollashtirildi'}`);
      fetchStudents();
    } catch (err: any) {
      toast.error(err.message || 'Xatolik');
    }
  };

  // Bulk activate / deactivate
  const [bulkActionLoading, setBulkActionLoading] = useState(false);
  const openBulkConfirm = (action: 'activate' | 'deactivate') => {
    setBulkConfirmAction(action);
    setShowBulkConfirmModal(true);
  };
  const handleBulkToggle = async () => {
    try {
      setBulkActionLoading(true);
      setShowBulkConfirmModal(false);
      const newState = bulkConfirmAction === 'activate';
      const res = await studentsApi.bulkToggleActive(newState);
      setBulkResultMessage(res.message);
      setShowBulkResultModal(true);
      fetchStudents();
      fetchStats();
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Xatolik';
      if (msg.includes('Talabalar soni chegarasiga yetdingiz')) {
        setTariffLimitMessage(msg);
        setShowTariffLimitModal(true);
        return;
      }
      toast.error(msg);
    } finally {
      setBulkActionLoading(false);
    }
  };

  // Activate (modal confirmation for old flow - keeping for backward compat)
  const handleActivate = async () => {
    if (!studentToActivate) return;
    try {
      setIsActivating(true);
      await studentsApi.update(studentToActivate.id, { isActive: true });
      toast.success(`${studentToActivate.first_name} ${studentToActivate.last_name} faollashtirildi`);
      fetchStudents();
      setShowActivateModal(false);
      setStudentToActivate(null);
    } catch (err: any) {
      toast.error(err.message || 'Faollashtirishda xatolik');
    } finally {
      setIsActivating(false);
    }
  };

  // Bulk import handlers
  const normalizePhone = (phone: string): string => {
    if (!phone) return '';
    const cleaned = phone.trim().replace(/[\s\-]/g, '');
    const numbers = cleaned.split(/[,;]/).map(s => s.trim()).filter(Boolean);
    const first = numbers[0] || '';
    if (!first) return '';
    const digits = first.replace(/\D/g, '');
    if (digits.length === 9) return `+998${digits}`;
    if (!digits.startsWith('998')) return `+998${digits}`;
    return `+${digits.replace(/^\+/, '')}`;
  };

  const findColumn = (row: any, aliases: string[]): string | undefined => {
    const keys = Object.keys(row);
    for (const alias of aliases) {
      const match = keys.find(k => k.trim().toLowerCase() === alias.toLowerCase());
      if (match) return row[match];
    }
    for (const alias of aliases) {
      const match = keys.find(k => k.trim().toLowerCase().includes(alias.toLowerCase()));
      if (match) return row[match];
    }
    return undefined;
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

        if (jsonData.length === 0) {
          toast.error('Excel faylda ma\'lumot topilmadi');
          return;
        }

        const firstRow = jsonData[0] as any;
        const keys = Object.keys(firstRow);
        const hasCombinedName = keys.some(k => /familiya.*ism|ism.*familiya|f\.i\.sh|fio|full.?name|fish/i.test(k));

        const formattedData = jsonData
          .map((row: any) => {
            let first_name = '';
            let last_name = '';

            if (hasCombinedName) {
              const fullName = findColumn(row, ['Familiya Ism', 'Familiya va Ism', 'F.I.Sh', 'FIO', 'Full Name', 'Ism Familiya', 'Name'])
                || findColumn(row, keys.filter(k => /familiya|familya/i.test(k)).map(k => k))
                || '';
              if (fullName) {
                const parts = fullName.trim().split(/\s+/);
                last_name = parts[0] || '';
                first_name = parts.slice(1).join(' ') || '';
              }
            } else {
              first_name = findColumn(row, ['Ism', 'First Name', 'first_name', 'firstName', 'Name'])
                || '';
              last_name = findColumn(row, ['Familiya', 'Last Name', 'last_name', 'lastName', 'Familya'])
                || '';
            }

            let phone_number = findColumn(row, ['Telefon', 'Phone', 'phone_number', 'phone', 'Tel', 'Telefon raqam'])
              || '';
            phone_number = normalizePhone(phone_number);

            const email = findColumn(row, ['Email', 'email', 'E-mail', 'Elektron pochta']) || '';
            const parentPhone = phone_number || findColumn(row, ['Ota-ona telefoni', 'Parent phone', 'parent_phone', 'ona telefoni']) || '';
            return {
              first_name,
              last_name,
              age: parseInt(findColumn(row, ['Yosh', 'Age', 'age']) || '') || 0,
              email: email || undefined,
              phone_number,
              password: row.password || '123456',
              parent_first_name: first_name,
              parent_last_name: last_name,
              parent_phone_number: parentPhone || undefined,
              parent_password: '123456',
            };
          })
          .filter((row) => row.first_name && row.last_name);

        if (formattedData.length === 0) {
          toast.error(`Hech qanday student topilmadi. Fayldagi ustun nomlarini tekshiring: ${keys.join(', ')}`);
          return;
        }

        setBulkData(formattedData);
        setShowBulkModal(true);
      } catch (err) {
        toast.error('Excel faylni oʻqishda xatolik');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleBulkCreate = async () => {
    if (bulkData.length === 0) return;
    try {
      setIsBulkCreating(true);
      const response = await studentsApi.bulkCreate({ students: bulkData });
      const tariffError = response.errors?.find(e =>
        e.error?.includes('Talabalar soni chegarasiga yetdingiz')
      );
      if (tariffError) {
        setTariffLimitMessage(tariffError.error);
        setShowTariffLimitModal(true);
        return;
      }
      setShowBulkModal(false);
      setBulkData([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
      fetchStudents();
      fetchStats();
      const dupPhones = response.errors?.filter(e => e.error?.includes('Bu telefon nomer bilan student allaqachon mavjud')).length || 0;
      setImportResult({
        success: response.success_count || 0,
        duplicatePhones: dupPhones,
        otherErrors: (response.error_count || 0) - dupPhones,
        total: (response.success_count || 0) + (response.error_count || 0),
      });
      setShowImportResultModal(true);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || '';
      if (msg.includes('Talabalar soni chegarasiga yetdingiz')) {
        setTariffLimitMessage(msg);
        setShowTariffLimitModal(true);
        return;
      }
      toast.error('Import qilishda xatolik. Server juda ko\'p so\'rovni qayta ishlay olmadi. Kamroq student bilan urinib ko\'ring.');
    } finally {
      setIsBulkCreating(false);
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

  const applyAgeFilter = () => {
    setFilters((prev) => ({ ...prev, page: 1 }));
  };

  const clearAgeFilter = () => {
    setAgeFilter({});
    setFilters((prev) => ({ ...prev, page: 1 }));
  };

  const clearAllFilters = () => {
    setSearchTerm('');
    setAgeFilter({});
    setActiveTab('all');
    setPhoneFilterEmpty(false);
    setFilters({
      page: 1,
      limit: 10,
      sort_by: 'id',
      sort_order: 'desc',
    });
    // Search inputni ham tozalash
    if (searchInputRef.current) {
      searchInputRef.current.value = '';
    }
  };

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail) {
        setTariffLimitMessage(detail);
        setShowTariffLimitModal(true);
      }
    };
    window.addEventListener('tariff-limit-error', handler);
    return () => window.removeEventListener('tariff-limit-error', handler);
  }, []);

  const formatPhone = (phone: string | null | undefined) => {
    if (!phone) return '—';
    const digits = phone.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('998')) {
      return `+${digits.slice(0, 3)} ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
    }
    return phone;
  };

  // Row click handler
  const handleRowClick = (studentId: string, e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('a') || target.closest('[role="menuitem"]') || target.closest('.dropdown-trigger')) {
      return;
    }
    router.push(`/students/${studentId}`);
  };

  const ageActive = ageFilter.min != null || ageFilter.max != null;
  const tagBranch = (id?: number | string | null) => (br.isAll && br.multi ? br.nameOf(id) : null);
  const extraFilters = (ageActive ? 1 : 0) + (phoneFilterEmpty ? 1 : 0);
  const photoUrl = (s: Student) =>
    s.photo ? `${process.env.NEXT_PUBLIC_BACKEND_URL}/uploads/students/${s.photo}` : null;
  const activeGroups = (s: Student) =>
    ((s as any).group_students || []).filter((gs: any) => !gs.left_date);
  const from = totalStudents === 0 ? 0 : (filters.page - 1) * filters.limit + 1;
  const to = Math.min(filters.page * filters.limit, totalStudents);

  const rowMenu = (student: Student) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label="Amallar" className="dropdown-trigger kit-icon-btn grid size-8 place-items-center rounded-[10px] text-[var(--muted-foreground)] [&_svg]:size-4">
          <MoreVertical />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[180px]">
        <DropdownMenuItem onClick={() => router.push(`/students/${student.id}`)}>
          <Eye className="mr-2 h-4 w-4" /> Koʻrish
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => openStudentFinance(student.id, `${student.first_name} ${student.last_name || ''}`.trim())}>
          <Wallet className="mr-2 h-4 w-4" /> Moliya: qarz va narx
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push(`/students/${student.id}/edit`)}>
          <Edit className="mr-2 h-4 w-4" /> Tahrirlash
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleToggleActive(student, !student.isActive)}>
          <Power className="mr-2 h-4 w-4" /> {student.isActive ? 'Nofaollashtirish' : 'Faollashtirish'}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => {
            setStudentToDelete(student);
            setShowDeleteModal(true);
          }}
          className="text-[var(--bad)] focus:text-[var(--bad)]"
        >
          <Trash2 className="mr-2 h-4 w-4" /> Oʻchirish
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const groupChips = (student: Student, max = 2) => {
    const gs = activeGroups(student);
    if (gs.length === 0) return <Chip tone="neutral">Guruhsiz</Chip>;
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-1">
        {gs.slice(0, max).map((g: any) => (
          <Chip key={g.id} tone="accent" title={g.group?.name}>
            {g.group?.name || "Noma'lum"}
          </Chip>
        ))}
        {gs.length > max && <Chip tone="neutral">+{gs.length - max}</Chip>}
      </div>
    );
  };

  if (loading && students.length === 0) {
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
            title="Studentlar"
            count={stats.total}
            actions={
              <>
                <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".xlsx,.xls" className="hidden" />
                <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                  <Upload /> Excel import
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" aria-label="Ommaviy amallar" disabled={bulkActionLoading}>
                      {bulkActionLoading ? <Loader2 className="animate-spin" /> : <MoreVertical />}
                      <span className="hidden sm:inline">Ommaviy</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-[220px]">
                    <DropdownMenuItem onClick={() => openBulkConfirm('activate')}>
                      <CheckCircle className="mr-2 h-4 w-4 text-[var(--ok)]" /> Barchasini faollashtirish
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => openBulkConfirm('deactivate')}>
                      <XCircle className="mr-2 h-4 w-4 text-[var(--bad)]" /> Barchasini nofaollashtirish
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => {
                        setBulkPasswordDialogOpen(true);
                        setBulkPasswordValue('');
                      }}
                    >
                      <KeyRound className="mr-2 h-4 w-4" /> Ommaviy parol
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button size="sm" onClick={() => router.push('/students/new')}>
                  <UserPlus /> Yangi student
                </Button>
              </>
            }
          />

          <Stats
            items={[
              { label: 'Faol', value: stats.active, icon: Activity, tone: 'ok' },
              { label: 'Nofaol', value: stats.inactive, icon: Power, tone: 'bad' },
              { label: 'Guruhda', value: stats.withGroup, icon: Building, tone: 'accent', hint: stats.withoutGroup ? `${stats.withoutGroup} guruhsiz` : undefined },
              { label: "O'rtacha yosh", value: stats.averageAge || '—', icon: Calendar, tone: 'violet', hint: 'shu sahifada' },
            ]}
          />

          <Panel>
            <PanelBar>
              <Segmented
                id="students-tab"
                value={activeTab as 'all' | 'with-group' | 'without-group'}
                onChange={(v) => {
                  setActiveTab(v);
                  handlePageChange(1);
                }}
                options={[
                  { value: 'all', label: 'Hammasi', count: stats.total },
                  { value: 'with-group', label: 'Guruhda', count: stats.withGroup },
                  { value: 'without-group', label: 'Guruhsiz', count: stats.withoutGroup },
                ]}
              />
              <SearchField
                ref={searchInputRef}
                value={searchTerm}
                onChange={setSearchTerm}
                placeholder="Ism, familiya, email yoki telefon"
                className="order-last w-full md:order-none md:w-auto md:min-w-[200px] md:max-w-[320px] md:flex-1"
              />
              <div className="ml-auto flex items-center gap-1.5">
                <Button
                  variant={showFilters || extraFilters ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setShowFilters(!showFilters)}
                  aria-expanded={showFilters}
                >
                  <Filter /> Filtr
                  {extraFilters > 0 && (
                    <span className="tabular grid size-[18px] place-items-center rounded-full bg-[var(--accent)] text-[11px] font-semibold text-white">
                      {extraFilters}
                    </span>
                  )}
                </Button>
                <Select value={filters.sort_by} onValueChange={handleSortChange}>
                  <SelectTrigger className="h-9 w-[132px] text-[13px]" aria-label="Saralash">
                    <SelectValue placeholder="Saralash" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="id">Yangi (ID)</SelectItem>
                    <SelectItem value="first_name">Ism</SelectItem>
                    <SelectItem value="last_name">Familiya</SelectItem>
                    <SelectItem value="age">Yosh</SelectItem>
                    <SelectItem value="group_id">Guruh</SelectItem>
                  </SelectContent>
                </Select>
                <Segmented
                  id="students-view"
                  size="sm"
                  value={viewMode}
                  onChange={setViewMode}
                  className="hidden sm:flex"
                  options={[
                    { value: 'list', label: <List className="size-4" aria-label="Ro'yxat" /> },
                    { value: 'grid', label: <Grid className="size-4" aria-label="Kartalar" /> },
                  ]}
                />
                <IconButton label="Yangilash" onClick={() => fetchStudents()} disabled={tableLoading}>
                  <RefreshCw className={tableLoading ? 'animate-spin' : ''} />
                </IconButton>
              </div>
            </PanelBar>

            {showFilters && (
              <div className="lg-materialize flex flex-wrap items-end gap-x-6 gap-y-3 border-b border-[var(--border)] bg-[color-mix(in_oklab,var(--muted)_40%,transparent)] px-4 py-3.5 md:px-5">
                <div>
                  <Label className="mb-1.5 block text-[12px] font-medium text-[var(--muted-foreground)]">Yosh oraligʻi</Label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      placeholder="dan"
                      value={ageFilter.min ?? ''}
                      onChange={(e) => setAgeFilter((p) => ({ ...p, min: e.target.value ? parseInt(e.target.value) : undefined }))}
                      className="tabular h-9 w-20"
                      min="1"
                      max="100"
                    />
                    <span className="text-[var(--faint)]">–</span>
                    <Input
                      type="number"
                      placeholder="gacha"
                      value={ageFilter.max ?? ''}
                      onChange={(e) => setAgeFilter((p) => ({ ...p, max: e.target.value ? parseInt(e.target.value) : undefined }))}
                      className="tabular h-9 w-20"
                      min="1"
                      max="100"
                    />
                    <Button size="sm" onClick={applyAgeFilter}>
                      Qoʻllash
                    </Button>
                    {ageActive && (
                      <IconButton label="Yosh filtrini tozalash" onClick={clearAgeFilter}>
                        <X />
                      </IconButton>
                    )}
                  </div>
                </div>
                <label className="flex h-9 cursor-pointer select-none items-center gap-2.5 text-[13.5px] text-[var(--foreground)]">
                  <Switch checked={phoneFilterEmpty} onCheckedChange={(v) => setPhoneFilterEmpty(v)} />
                  Telefon raqami yoʻq
                </label>
                <Button variant="ghost" size="sm" onClick={clearAllFilters} className="ml-auto text-[var(--muted-foreground)]">
                  <X /> Hammasini tozalash
                </Button>
              </div>
            )}

            {tableLoading && students.length === 0 ? (
              <TableSkeleton rows={8} cols={6} />
            ) : students.length === 0 ? (
              <EmptyState
                icon={Users}
                title="Studentlar topilmadi"
                text={searchTerm ? `“${searchTerm}” boʻyicha hech kim topilmadi.` : 'Birinchi studentni qoʻshing yoki Excel orqali import qiling.'}
              >
                {(searchTerm || extraFilters > 0 || activeTab !== 'all') && (
                  <Button variant="outline" size="sm" onClick={clearAllFilters}>
                    Filtrlarni tozalash
                  </Button>
                )}
                <Button size="sm" onClick={() => router.push('/students/new')}>
                  <UserPlus /> Yangi student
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
                            <th className="kit-idx">#</th>
                            <th>Student</th>
                            <th>Aloqa</th>
                            <th>Parol</th>
                            <th>Yosh</th>
                            <th>Guruh</th>
                            <th>Holat</th>
                            <th className="w-[84px]" aria-label="Amallar" />
                          </tr>
                        </thead>
                        <tbody>
                          {students.map((student, index) => (
                            <tr key={student.id} data-clickable onClick={(e) => handleRowClick(student.id, e)}>
                              <td className="kit-idx">{(filters.page - 1) * filters.limit + index + 1}</td>
                              <td className="max-w-[260px]">
                                <Person
                                  src={photoUrl(student)}
                                  first={student.first_name}
                                  last={student.last_name}
                                  seed={student.id}
                                  online={student.isActive}
                                  sub={[`ID ${student.id}`, tagBranch((student as any).branch_id)].filter(Boolean).join(' · ')}
                                />
                              </td>
                              <td className="max-w-[230px]">
                                <div className="space-y-0.5">
                                  <Meta icon={Phone}>{formatPhone(student.phone_number)}</Meta>
                                  {student.email && <Meta icon={Mail}>{student.email}</Meta>}
                                </div>
                              </td>
                              <td>
                                <span className="font-mono text-[12.5px] text-[var(--muted-foreground)]">{student.password || '—'}</span>
                              </td>
                              <td className="text-[var(--muted-foreground)]">{student.age ?? '—'}</td>
                              <td className="max-w-[240px]">{groupChips(student)}</td>
                              <td>
                                <Status on={!!student.isActive} />
                              </td>
                              <td onClick={(e) => e.stopPropagation()}>
                                <div className="flex items-center justify-end gap-0.5">
                                  <IconButton
                                    label={student.isActive ? 'Nofaollashtirish' : 'Faollashtirish'}
                                    tone={student.isActive ? 'warn' : 'ok'}
                                    onClick={() => handleToggleActive(student, !student.isActive)}
                                  >
                                    <Power />
                                  </IconButton>
                                  {rowMenu(student)}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="lg:hidden">
                      {students.map((student) => (
                        <div key={student.id} className="kit-row cursor-pointer" onClick={(e) => handleRowClick(student.id, e)}>
                          <div className="flex items-start gap-3">
                            <div className="min-w-0 flex-1">
                              <Person
                                src={photoUrl(student)}
                                first={student.first_name}
                                last={student.last_name}
                                seed={student.id}
                                online={student.isActive}
                                size={40}
                                sub={[`ID ${student.id}`, student.age ? `${student.age} yosh` : null, tagBranch((student as any).branch_id)].filter(Boolean).join(' · ')}
                              />
                            </div>
                            <div onClick={(e) => e.stopPropagation()}>{rowMenu(student)}</div>
                          </div>
                          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 pl-[52px]">
                            <Meta icon={Phone}>{formatPhone(student.phone_number)}</Meta>
                            {student.password && <Meta icon={KeyRound} mono>{student.password}</Meta>}
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-[52px]">
                            {groupChips(student, 3)}
                            {!student.isActive && <Chip tone="bad" dot>Nofaol</Chip>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 md:p-4 xl:grid-cols-3 2xl:grid-cols-4">
                    {students.map((student) => (
                      <div
                        key={student.id}
                        onClick={(e) => handleRowClick(student.id, e)}
                        className="group cursor-pointer rounded-[18px] border border-[var(--border)] bg-[var(--card)] p-4 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-[color-mix(in_oklab,var(--accent)_30%,transparent)] hover:shadow-[0_10px_28px_-14px_rgb(15_23_42/0.3)]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <Avatar src={photoUrl(student)} first={student.first_name} last={student.last_name} seed={student.id} size={48} online={student.isActive} />
                          <div onClick={(e) => e.stopPropagation()}>{rowMenu(student)}</div>
                        </div>
                        <div className="mt-3 truncate text-[15px] font-semibold tracking-[-0.01em] text-[var(--foreground)]">
                          {student.first_name} {student.last_name}
                        </div>
                        <div className="tabular mt-0.5 text-[12px] text-[var(--faint)]">
                          ID {student.id}
                          {student.age ? ` · ${student.age} yosh` : ''}
                        </div>
                        <div className="mt-3 space-y-1">
                          <Meta icon={Phone}>{formatPhone(student.phone_number)}</Meta>
                          {student.email && <Meta icon={Mail}>{student.email}</Meta>}
                          {student.password && <Meta icon={KeyRound} mono>{student.password}</Meta>}
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                          {groupChips(student, 1)}
                          <Status on={!!student.isActive} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <Pager
                  page={filters.page}
                  totalPages={totalPages}
                  onPage={handlePageChange}
                  summary={`${from}–${to} / ${totalStudents}`}
                  limit={filters.limit}
                  onLimit={handleLimitChange}
                  limits={[10, 20, 50, 100]}
                />
              </div>
            )}
          </Panel>
        </PageShell>

        {/* Delete Confirmation Modal */}
        <Dialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
          <DialogContent className="max-w-md p-0 overflow-hidden">
            <div className="px-6 pt-6 pb-1">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Trash2 className="h-6 w-6" />
                  Studentni Oʻchirish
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
                      {studentToDelete?.first_name} {studentToDelete?.last_name}
                    </span>{' '}
                    ni oʻchirishni tasdiqlaysizmi?
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    ID: {studentToDelete?.id} • {studentToDelete?.age} yosh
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

        {/* Activate Confirmation Modal */}
        <Dialog open={showActivateModal} onOpenChange={setShowActivateModal}>
          <DialogContent className="max-w-md p-0 overflow-hidden">
            <div className="px-6 pt-6 pb-1">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Power className="h-6 w-6" />
                  Studentni Faollashtirish
                </DialogTitle>
                <DialogDescription>
                  Student tizimga qayta kirishi mumkin bo'ladi
                </DialogDescription>
              </DialogHeader>
            </div>
            <div className="p-6">
              <div className="flex items-center gap-4 mb-6">
                <div className="p-3 bg-green-100 dark:bg-green-900/30 rounded-full">
                  <CheckCircle className="h-8 w-8 text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <p className="text-gray-700 dark:text-gray-300 text-lg">
                    <span className="font-bold text-green-600 dark:text-green-400">
                      {studentToActivate?.first_name} {studentToActivate?.last_name}
                    </span>{' '}
                    ni faollashtirishni tasdiqlaysizmi?
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    ID: {studentToActivate?.id} • {studentToActivate?.age} yosh
                  </p>
                </div>
              </div>
              <DialogFooter className="flex gap-3">
                <Button 
                  variant="outline" 
                  onClick={() => setShowActivateModal(false)} 
                  className="flex-1 "
                >
                  Bekor qilish
                </Button>
                <Button
                  onClick={handleActivate}
                  disabled={isActivating}
                  className="flex-1 transition-all duration-300"
                >
                  {isActivating ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Faollashtirilmoqda...
                    </>
                  ) : (
                    <>
                      <Power className="h-4 w-4 mr-2" />
                      Faollashtirish
                    </>
                  )}
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>

        {/* Bulk Import Modal */}
        <Dialog open={showBulkModal} onOpenChange={setShowBulkModal}>
          <DialogContent className="sm:max-w-[900px] max-h-[85vh] p-0 overflow-hidden">
            <div className="px-6 pt-6 pb-1">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Upload className="h-6 w-6" />
                  Excel dan Import
                </DialogTitle>
                <DialogDescription>
                  {bulkData.length} ta student topildi. Import qilishdan oldin tekshirib oling.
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
                      <th className="text-left py-3 px-4 font-medium text-gray-700 dark:text-gray-300">Yosh</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-700 dark:text-gray-300">Email</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-700 dark:text-gray-300">Telefon</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bulkData.slice(0, 8).map((item, index) => (
                      <tr key={index} className="border-b border-gray-100 dark:border-gray-800 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all duration-300">
                        <td className="py-2 px-4 text-gray-800 dark:text-gray-200">{index + 1}</td>
                        <td className="py-2 px-4 text-gray-800 dark:text-gray-200">{item.first_name}</td>
                        <td className="py-2 px-4 text-gray-800 dark:text-gray-200">{item.last_name}</td>
                        <td className="py-2 px-4 text-gray-800 dark:text-gray-200">{item.age}</td>
                        <td className="py-2 px-4 text-gray-800 dark:text-gray-200">{item.email}</td>
                        <td className="py-2 px-4 text-gray-800 dark:text-gray-200">{item.phone_number}</td>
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
                  `${bulkData.length} ta Studentni Import Qilish`
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Tariff limit modal */}
        <Dialog open={showTariffLimitModal} onOpenChange={setShowTariffLimitModal}>
          <DialogContent className="sm:max-w-[450px] p-0 overflow-hidden">
            <div className="p-6 text-center">
              <div className="mx-auto mb-3 grid size-14 place-items-center rounded-[18px] bg-[var(--accent-soft)] text-[var(--accent)]">
                <AlertCircle className="h-8 w-8" />
              </div>
              <DialogHeader>
                <DialogTitle className="text-center">Cheklov mavjud</DialogTitle>
              </DialogHeader>
            </div>
            <div className="p-6 text-center">
              <p className="text-[14px] text-[var(--muted-foreground)] mb-2">
                {tariffLimitMessage}
              </p>
              <p className="text-gray-500 text-sm">
                Ko'proq student qo'shish uchun tarifingizni yangilang.
              </p>
            </div>
            <DialogFooter className="p-4 border-t border-gray-100 flex justify-center">
              <Button
                onClick={() => setShowTariffLimitModal(false)}
                className="px-8"
              >
                Tushunarli
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Bulk confirm modal */}
        <Dialog open={showBulkConfirmModal} onOpenChange={setShowBulkConfirmModal}>
          <DialogContent className="sm:max-w-[420px] p-0 overflow-hidden">
            <div className="px-6 pt-7 text-center">
              <div className={`mx-auto mb-3 grid size-14 place-items-center rounded-[18px] ${bulkConfirmAction === 'activate' ? 'bg-[color-mix(in_oklab,var(--ok)_14%,transparent)] text-[var(--ok)]' : 'bg-[color-mix(in_oklab,var(--bad)_12%,transparent)] text-[var(--bad)]'}`}>
                {bulkConfirmAction === 'activate' ? <CheckCircle className="h-7 w-7" /> : <XCircle className="h-7 w-7" />}
              </div>
              <DialogHeader>
                <DialogTitle className="text-center">
                  {bulkConfirmAction === 'activate' ? 'Barchasini faollashtirish' : 'Barchasini nofaollashtirish'}
                </DialogTitle>
              </DialogHeader>
            </div>
            <div className="px-6 pb-2 text-center">
              <p className="text-[14px] text-[var(--muted-foreground)]">
                {bulkConfirmAction === 'activate'
                  ? `Markazdagi barcha nofaol studentlarni faollashtirishni tasdiqlaysizmi?`
                  : `Markazdagi barcha faol studentlarni nofaollashtirishni tasdiqlaysizmi?`}
              </p>
            </div>
            <DialogFooter className="p-4 border-t border-gray-100 gap-2">
              <Button
                variant="outline"
                onClick={() => setShowBulkConfirmModal(false)}
                className="flex-1"
              >
                Bekor qilish
              </Button>
              <Button
                onClick={handleBulkToggle}
                disabled={bulkActionLoading}
                variant={bulkConfirmAction === 'activate' ? 'default' : 'destructive'}
                className="flex-1"
              >
                {bulkActionLoading ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Bajarilmoqda...</>
                ) : (
                  'Tasdiqlash'
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Bulk result modal */}
        <Dialog open={showBulkResultModal} onOpenChange={setShowBulkResultModal}>
          <DialogContent className="sm:max-w-[420px] p-0 overflow-hidden">
            <div className="p-6 text-center">
              <div className="mx-auto mb-3 grid size-14 place-items-center rounded-[18px] bg-[var(--accent-soft)] text-[var(--accent)]">
                <CheckCircle className="h-8 w-8" />
              </div>
              <DialogHeader>
                <DialogTitle className="text-center">Amal bajarildi</DialogTitle>
              </DialogHeader>
            </div>
            <div className="p-6 text-center">
              <p className="text-[14px] text-[var(--muted-foreground)]">{bulkResultMessage}</p>
            </div>
            <DialogFooter className="p-4 border-t border-gray-100 flex justify-center">
              <Button
                onClick={() => setShowBulkResultModal(false)}
                className="px-8"
              >
               Tushunarli
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Import result modal */}
        <Dialog open={showImportResultModal} onOpenChange={setShowImportResultModal}>
          <DialogContent className="sm:max-w-[460px] p-0 overflow-hidden">
            <div className="p-6 text-center">
              <div className="mx-auto mb-3 grid size-14 place-items-center rounded-[18px] bg-[var(--accent-soft)] text-[var(--accent)]">
                <CheckCircle className="h-8 w-8" />
              </div>
              <DialogHeader>
                <DialogTitle className="text-center">Import natijasi</DialogTitle>
              </DialogHeader>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between p-4 bg-green-50 rounded-xl">
                <span className="text-green-800 font-medium">Muvaffaqiyatli qo'shildi</span>
                <span className="text-2xl font-bold text-green-600">{importResult.success}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-amber-50 rounded-xl">
                <span className="text-amber-800 font-medium">Telefon raqam dublikat</span>
                <span className="text-2xl font-bold text-amber-600">{importResult.duplicatePhones}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-red-50 rounded-xl">
                <span className="text-red-800 font-medium">Boshqa xatoliklar</span>
                <span className="text-2xl font-bold text-red-600">{importResult.otherErrors}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-gray-100 rounded-xl">
                <span className="text-gray-800 font-medium">Jami</span>
                <span className="text-2xl font-bold text-gray-700">{importResult.total}</span>
              </div>
            </div>
            <DialogFooter className="p-4 border-t border-gray-100 flex justify-center">
              <Button
                onClick={() => setShowImportResultModal(false)}
                className="px-8"
              >
               Tushunarli
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Bulk Password Dialog */}
        <Dialog open={bulkPasswordDialogOpen} onOpenChange={setBulkPasswordDialogOpen}>
          <DialogContent className="bg-white max-w-sm">
            <DialogHeader>
              <DialogTitle className="text-sm flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-purple-600" /> Ommaviy parol o'zgartirish
              </DialogTitle>
              <DialogDescription className="text-xs">
                Barcha studentlar uchun yangi parol o'rnating
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <div className="space-y-1">
                <Label className="text-xs">Yangi parol</Label>
                <Input
                  value={bulkPasswordValue}
                  onChange={e => setBulkPasswordValue(e.target.value)}
                  placeholder="Yangi parolni kiriting"
                  className="h-9 text-sm"
                />
              </div>
              <p className="text-[11px] text-amber-600 bg-amber-50 p-2 rounded">
                <AlertCircle className="h-3 w-3 inline mr-1" />
                Bu amal barcha studentlarning parolini o'zgartiradi.
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setBulkPasswordDialogOpen(false)} className="h-8 text-xs">
                Bekor qilish
              </Button>
              <Button size="sm" onClick={async () => {
                if (!bulkPasswordValue.trim()) { toast.error('Parolni kiriting'); return; }
                try {
                  setBulkPasswordLoading(true);
                  await studentsApi.bulkUpdatePassword(bulkPasswordValue.trim());
                  toast.success("Barcha studentlar paroli o'zgartirildi");
                  setBulkPasswordDialogOpen(false);
                } catch { toast.error('Xatolik yuz berdi'); }
                finally { setBulkPasswordLoading(false); }
              }} disabled={bulkPasswordLoading} className="h-8 text-xs">
                {bulkPasswordLoading ? <><Loader2 className="h-3 w-3 mr-1 animate-spin" /> Saqlanmoqda</> : 'Saqlash'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}