'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Layout from '@/components/Layout';
import {
  Heart, Plus, Search, RefreshCw, ChevronLeft, ChevronRight,
  Eye, Edit, Trash2, MoreVertical, X, AlertCircle, CheckCircle,
  Phone, Mail, Calendar, Building, Loader2, Filter, Power,
  Users, UserPlus, Download, Grid, List, Star, TrendingUp, Activity,
  Award, Clock, MapPin, Globe, BookOpen, MessageSquare, Bell,
  Settings, BarChart3, PieChart, Zap, Shield, Target,
  ChevronDown, ChevronUp, Link2, Unlink, UserCircle, KeyRound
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
  PageShell, PageHeader, Stats, Panel, PanelBar, PanelTitle, SearchField, IconButton,
  Chip, Avatar, Person, Meta, EmptyState, TableSkeleton, PageLoader, Pager, formatDateShort,
} from '@/components/kit';
import { debounce } from 'lodash';
import { parentsApi, type Parent, type ParentStudent } from '../../services/parentsApi';
import { studentsApi, type Student } from '../../services/studentApi';
import toast from 'react-hot-toast';

/** The children endpoint returns students directly; older shapes wrap them in `student`. */
type Kid = { id: string; first_name: string; last_name: string; phone_number?: string; age?: number; group?: { name: string } | null };
function kidOf(pc: ParentStudent): Kid {
  const raw = pc as unknown as Record<string, unknown>;
  if (pc.student) return { ...pc.student, id: String(pc.student.id ?? pc.student_id) };
  return {
    id: String(pc.student_id ?? raw.id),
    first_name: String(raw.first_name ?? ''),
    last_name: String(raw.last_name ?? ''),
    phone_number: raw.phone_number as string | undefined,
    age: raw.age as number | undefined,
    group: (raw.group as Kid['group']) ?? null,
  };
}

export default function ParentsPage() {
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [parents, setParents] = useState<Parent[]>([]);
  const [loading, setLoading] = useState(true);
  const [tableLoading, setTableLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Pagination
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  // Restore search from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('parents_search');
      if (saved) setSearchTerm(saved);
    } catch {}
  }, []);

  // Add parent modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [addForm, setAddForm] = useState({
    first_name: '',
    last_name: '',
    phone_number: '',
    password: '',
  });
  const [addError, setAddError] = useState<string | null>(null);

  // Children stats
  const [childrenData, setChildrenData] = useState<Record<string, ParentStudent[]>>({});
  const [totalLinkedStudents, setTotalLinkedStudents] = useState(0);

  // View children modal
  const [selectedParent, setSelectedParent] = useState<Parent | null>(null);
  const [showChildrenModal, setShowChildrenModal] = useState(false);
  const [parentChildren, setParentChildren] = useState<ParentStudent[]>([]);
  const [loadingChildren, setLoadingChildren] = useState(false);

  // Link student modal
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [availableStudents, setAvailableStudents] = useState<Student[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [isLinking, setIsLinking] = useState(false);

  // Unlink confirm
  const [showUnlinkModal, setShowUnlinkModal] = useState(false);
  const [unlinkData, setUnlinkData] = useState<{ parentId: number; studentId: number; studentName: string } | null>(null);
  const [isUnlinking, setIsUnlinking] = useState(false);

  // Search — persist in localStorage, trigger server-side fetch
  useEffect(() => {
    const handler = setTimeout(() => {
      const q = searchTerm.trim();
      try { localStorage.setItem('parents_search', q); } catch {}
      setPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  const fetchParents = useCallback(async () => {
    try {
      setTableLoading(true);
      const params: any = { page, limit };
      if (searchTerm.trim()) params.search = searchTerm.trim();
      const response = await parentsApi.getAll(params);
      setParents(response.data || []);
      setTotal(response.total || 0);
      setTotalPages(response.total_pages || 0);

      // Fetch children for all parents in parallel
      let linkedCount = 0;
      const childrenMap: Record<string, ParentStudent[]> = {};
      const results = await Promise.allSettled(
        (response.data || []).map(parent =>
          parentsApi.getChildren(Number(parent.id)).then(children => ({ parentId: parent.id, children }))
        )
      );
      for (const result of results) {
        if (result.status === 'fulfilled') {
          childrenMap[result.value.parentId] = result.value.children;
          linkedCount += result.value.children.length;
        }
      }
      setChildrenData(childrenMap);
      setTotalLinkedStudents(linkedCount);
    } catch (err: any) {
      toast.error(err.message || 'Parentlarni yuklashda xatolik');
    } finally {
      setLoading(false);
      setTableLoading(false);
    }
  }, [page, limit, searchTerm]);

  useEffect(() => {
    fetchParents();
  }, [fetchParents]);

  const getChildrenCount = (parentId: string): number => {
    return childrenData[parentId]?.length || 0;
  };

  // Add parent
  const handleAddParent = async () => {
    try {
      setIsAdding(true);
      setAddError(null);

      if (!addForm.first_name.trim()) throw new Error('Ism kiritilishi shart');
      if (!addForm.last_name.trim()) throw new Error('Familiya kiritilishi shart');
      if (!addForm.phone_number.trim()) throw new Error('Telefon raqam kiritilishi shart');
      if (!addForm.password || addForm.password.length < 6) throw new Error('Parol kamida 6 belgidan iborat boʻlishi kerak');

      await parentsApi.create(addForm);
      toast.success('Parent muvaffaqiyatli qoʻshildi');
      setShowAddModal(false);
      setAddForm({ first_name: '', last_name: '', phone_number: '', password: '' });
      fetchParents();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Parent qoʻshishda xatolik';
      setAddError(msg);
    } finally {
      setIsAdding(false);
    }
  };

  // View children
  const handleViewChildren = async (parent: Parent) => {
    setSelectedParent(parent);
    setShowChildrenModal(true);
    setLoadingChildren(true);
    try {
      const children = await parentsApi.getChildren(Number(parent.id));
      setParentChildren(children);
    } catch (err: any) {
      toast.error(err.message || 'Bolalarni yuklashda xatolik');
      setParentChildren([]);
    } finally {
      setLoadingChildren(false);
    }
  };

  // Link student
  const handleOpenLinkModal = async (parent: Parent) => {
    setSelectedParent(parent);
    setShowLinkModal(true);
    setSelectedStudentId('');
    try {
      const response = await studentsApi.getNoGroup({ limit: 50 });
      setAvailableStudents(response.data || []);
    } catch {
      try {
        const response = await studentsApi.getAll({ limit: 50 });
        const existingIds = childrenData[parent.id]?.map((c) => Number(kidOf(c).id)) || [];
        setAvailableStudents((response.data || []).filter((s) => !existingIds.includes(Number(s.id))));
      } catch {
        setAvailableStudents([]);
      }
    }
  };

  const handleLinkStudent = async () => {
    if (!selectedParent || !selectedStudentId) return;
    try {
      setIsLinking(true);
      await parentsApi.linkStudent(Number(selectedParent.id), Number(selectedStudentId));
      toast.success('Student muvaffaqiyatli bogʻlandi');
      setShowLinkModal(false);
      setSelectedStudentId('');
      fetchParents();
    } catch (err: any) {
      toast.error(err.message || 'Bogʻlashda xatolik');
    } finally {
      setIsLinking(false);
    }
  };

  // Unlink student
  const handleOpenUnlinkModal = (parentId: number, studentId: number, studentName: string) => {
    setUnlinkData({ parentId, studentId, studentName });
    setShowUnlinkModal(true);
  };

  const handleUnlinkStudent = async () => {
    if (!unlinkData) return;
    try {
      setIsUnlinking(true);
      await parentsApi.unlinkStudent(unlinkData.parentId, unlinkData.studentId);
      toast.success('Student bogʻlanishi uzildi');
      setShowUnlinkModal(false);
      setUnlinkData(null);
      fetchParents();
      // Refresh children modal if open
      if (selectedParent) {
        const children = await parentsApi.getChildren(Number(selectedParent.id));
        setParentChildren(children);
      }
    } catch (err: any) {
      toast.error(err.message || 'Uzishda xatolik');
    } finally {
      setIsUnlinking(false);
    }
  };

  const formatPhone = (phone: string) => {
    const digits = phone.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('998')) {
      return `+${digits.slice(0, 3)} ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
    }
    return phone;
  };

  const getInitials = (first: string, last: string) => {
    return `${first[0] || ''}${last[0] || ''}`.toUpperCase();
  };

  const unlinkedOnPage = parents.filter((p) => getChildrenCount(p.id) === 0).length;
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  const parentPhoto = (p: Parent) => (p.photo ? `${process.env.NEXT_PUBLIC_BACKEND_URL}/uploads/parents/${p.photo}` : null);

  const kidsCell = (parent: Parent) => {
    const kids = childrenData[parent.id] || [];
    if (kids.length === 0) return <Chip tone="warn" dot>Bogʻlanmagan</Chip>;
    return (
      <div className="flex min-w-0 items-center gap-2">
        <div className="flex -space-x-2">
          {kids.slice(0, 3).map(kidOf).map((k) => (
            <span key={k.id} className="rounded-full ring-2 ring-[var(--card)]">
              <Avatar first={k.first_name} last={k.last_name} seed={k.id} size={26} />
            </span>
          ))}
        </div>
        <span className="truncate text-[13px] text-[var(--muted-foreground)]">
          {kids.length === 1
            ? `${kidOf(kids[0]).first_name} ${kidOf(kids[0]).last_name}`.trim() || '1 ta farzand'
            : `${kids.length} ta farzand`}
        </span>
      </div>
    );
  };

  const parentMenu = (parent: Parent) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label="Amallar" className="kit-icon-btn grid size-8 place-items-center rounded-[10px] text-[var(--muted-foreground)] [&_svg]:size-4">
          <MoreVertical />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[190px]">
        <DropdownMenuItem onClick={() => handleViewChildren(parent)}>
          <Eye className="mr-2 h-4 w-4" /> Farzandlarini koʻrish
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleOpenLinkModal(parent)}>
          <Link2 className="mr-2 h-4 w-4" /> Student bogʻlash
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (loading) {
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
            title="Ota-onalar"
            count={total}
            actions={
              <Button size="sm" onClick={() => setShowAddModal(true)}>
                <UserPlus /> Yangi ota-ona
              </Button>
            }
          />

          <Stats
            items={[
              { label: 'Jami', value: total, icon: Heart, tone: 'accent' },
              { label: 'Bogʻlangan farzandlar', value: totalLinkedStudents, icon: Link2, tone: 'ok', hint: 'shu sahifada' },
              {
                label: 'Oʻrtacha farzand',
                value: parents.length > 0 ? (totalLinkedStudents / parents.length).toFixed(1) : '0',
                icon: Users,
                tone: 'violet',
              },
              { label: 'Bogʻlanmagan', value: unlinkedOnPage, icon: UserCircle, tone: unlinkedOnPage ? 'warn' : 'neutral', hint: 'shu sahifada' },
            ]}
          />

          <Panel>
            <PanelBar>
              <PanelTitle title="Roʻyxat" meta={total ? `${from}–${to} / ${total}` : undefined} />
              <SearchField
                ref={searchInputRef}
                value={searchTerm}
                onChange={setSearchTerm}
                placeholder="Ism, familiya yoki telefon"
                className="order-last w-full sm:order-none sm:w-[300px]"
              />
              <IconButton label="Yangilash" onClick={() => fetchParents()} disabled={tableLoading}>
                <RefreshCw className={tableLoading ? 'animate-spin' : ''} />
              </IconButton>
            </PanelBar>

            {tableLoading && parents.length === 0 ? (
              <TableSkeleton rows={8} cols={5} />
            ) : parents.length === 0 ? (
              <EmptyState
                icon={Heart}
                title="Ota-onalar topilmadi"
                text={searchTerm ? `“${searchTerm}” boʻyicha hech kim topilmadi.` : 'Ota-onani qoʻshing va farzandiga bogʻlang: u ilovada davomat va toʻlovlarni koʻradi.'}
              >
                {searchTerm && (
                  <Button variant="outline" size="sm" onClick={() => setSearchTerm('')}>
                    Qidiruvni tozalash
                  </Button>
                )}
                <Button size="sm" onClick={() => setShowAddModal(true)}>
                  <UserPlus /> Yangi ota-ona
                </Button>
              </EmptyState>
            ) : (
              <div className={tableLoading ? 'pointer-events-none opacity-60 transition-opacity' : 'transition-opacity'}>
                <div className="hidden overflow-x-auto md:block">
                  <table className="kit-table">
                    <thead>
                      <tr>
                        <th className="kit-idx">#</th>
                        <th>Ota-ona</th>
                        <th>Telefon</th>
                        <th>Parol</th>
                        <th>Farzandlari</th>
                        <th>Qoʻshilgan</th>
                        <th className="w-[96px]" aria-label="Amallar" />
                      </tr>
                    </thead>
                    <tbody>
                      {parents.map((parent, index) => (
                        <tr key={parent.id} data-clickable onClick={() => handleViewChildren(parent)}>
                          <td className="kit-idx">{(page - 1) * limit + index + 1}</td>
                          <td className="max-w-[260px]">
                            <Person src={parentPhoto(parent)} first={parent.first_name} last={parent.last_name} seed={`p${parent.id}`} sub={`ID ${parent.id}`} />
                          </td>
                          <td>
                            <Meta icon={Phone}>{formatPhone(parent.phone_number)}</Meta>
                          </td>
                          <td>
                            <span className="font-mono text-[12.5px] text-[var(--muted-foreground)]">{parent.password || '—'}</span>
                          </td>
                          <td className="max-w-[240px]">{kidsCell(parent)}</td>
                          <td className="whitespace-nowrap text-[var(--muted-foreground)]">{formatDateShort(parent.created_at)}</td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-0.5">
                              <IconButton label="Student bogʻlash" tone="accent" onClick={() => handleOpenLinkModal(parent)}>
                                <Link2 />
                              </IconButton>
                              {parentMenu(parent)}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden">
                  {parents.map((parent) => (
                    <div key={parent.id} className="kit-row cursor-pointer" onClick={() => handleViewChildren(parent)}>
                      <div className="flex items-start gap-3">
                        <div className="min-w-0 flex-1">
                          <Person
                            src={parentPhoto(parent)}
                            first={parent.first_name}
                            last={parent.last_name}
                            seed={`p${parent.id}`}
                            size={40}
                            sub={formatPhone(parent.phone_number)}
                          />
                        </div>
                        <div onClick={(e) => e.stopPropagation()}>{parentMenu(parent)}</div>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-3 pl-[52px]">
                        {kidsCell(parent)}
                        {parent.password && <Meta icon={KeyRound} mono>{parent.password}</Meta>}
                      </div>
                    </div>
                  ))}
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
                />
              </div>
            )}
          </Panel>
        </PageShell>

        {/* Add Parent Modal */}
        <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
          <DialogContent className="max-w-md p-0 overflow-hidden">
            <div className="px-6 pt-6 pb-1">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <UserPlus className="h-6 w-6" />
                  Yangi Parent Qoʻshish
                </DialogTitle>
                <DialogDescription>
                  Parent maʼlumotlarini toʻldiring
                </DialogDescription>
              </DialogHeader>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddParent();
              }}
              className="p-6 space-y-4"
            >
              {addError && (
                <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 rounded-lg border border-red-200 dark:border-red-800">
                  <AlertCircle className="h-5 w-5 flex-shrink-0" />
                  <p className="text-sm">{addError}</p>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="add_first_name" className="text-gray-700 dark:text-gray-300 font-medium">
                  Ism <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="add_first_name"
                  value={addForm.first_name}
                  onChange={(e) => setAddForm((prev) => ({ ...prev, first_name: e.target.value }))}
                  placeholder="Ism"
                  className="border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="add_last_name" className="text-gray-700 dark:text-gray-300 font-medium">
                  Familiya <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="add_last_name"
                  value={addForm.last_name}
                  onChange={(e) => setAddForm((prev) => ({ ...prev, last_name: e.target.value }))}
                  placeholder="Familiya"
                  className="border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="add_phone" className="text-gray-700 dark:text-gray-300 font-medium">
                  Telefon raqam <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="add_phone"
                  value={addForm.phone_number}
                  onChange={(e) => setAddForm((prev) => ({ ...prev, phone_number: e.target.value }))}
                  placeholder="+998901234567"
                  className="border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="add_password" className="text-gray-700 dark:text-gray-300 font-medium">
                  Parol <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="add_password"
                  type="password"
                  value={addForm.password}
                  onChange={(e) => setAddForm((prev) => ({ ...prev, password: e.target.value }))}
                  placeholder="Kamida 6 belgi"
                  className="border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                />
              </div>
              <DialogFooter className="flex gap-3 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowAddModal(false);
                    setAddError(null);
                    setAddForm({ first_name: '', last_name: '', phone_number: '', password: '' });
                  }}
                  className="flex-1 "
                >
                  Bekor qilish
                </Button>
                <Button
                  type="submit"
                  disabled={isAdding}
                  className="flex-1 transition-all duration-300"
                >
                  {isAdding ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Qoʻshilmoqda...
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4 mr-2" />
                      Qoʻshish
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* View Children Modal */}
        <Dialog open={showChildrenModal} onOpenChange={setShowChildrenModal}>
          <DialogContent className="sm:max-w-[700px] max-h-[85vh] p-0 overflow-hidden">
            <div className="px-6 pt-6 pb-1">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Users className="h-6 w-6" />
                  {selectedParent?.first_name} {selectedParent?.last_name} ning bolalari
                </DialogTitle>
                <DialogDescription>
                  {parentChildren.length} ta student bogʻlangan
                </DialogDescription>
              </DialogHeader>
            </div>
            <div className="p-6 overflow-y-auto max-h-[50vh]">
              {loadingChildren ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
                </div>
              ) : parentChildren.length === 0 ? (
                <div className="text-center py-12">
                  <div className="kit-empty-mark mb-4 inline-grid size-14 place-items-center rounded-[18px] text-[var(--accent)]">
                    <Unlink className="h-6 w-6" />
                  </div>
                  <p className="text-gray-500 dark:text-gray-400 text-lg">Hali student bogʻlanmagan</p>
                  <Button
                    onClick={() => {
                      setShowChildrenModal(false);
                      if (selectedParent) handleOpenLinkModal(selectedParent);
                    }}
                    className="mt-4"
                  >
                    <Link2 className="h-4 w-4 mr-2" />
                    Student bogʻlash
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {parentChildren.map((pc) => ({ pc, k: kidOf(pc) })).map(({ pc, k }) => (
                    <div
                      key={pc.id}
                      className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)] transition-all duration-300 group"
                    >
                      <div className="flex items-center gap-4">
                        <Avatar first={k.first_name} last={k.last_name} seed={k.id} size={40} />
                        <div>
                          <p className="font-semibold text-gray-900 dark:text-white">
                            {`${k.first_name} ${k.last_name}`.trim() || `Student #${k.id}`}
                          </p>
                          {k && (
                            <div className="flex items-center gap-3 text-sm text-gray-500 dark:text-gray-400 mt-1">
                              <span className="flex items-center gap-1">
                                <Phone className="h-3 w-3" />
                                {formatPhone(k.phone_number || '')}
                              </span>
                              {!!k.age && (
                                <span className="flex items-center gap-1">
                                  <Calendar className="h-3 w-3" />
                                  {k.age} yosh
                                </span>
                              )}
                              {k.group && (
                                <Chip tone="accent">{k.group.name}</Chip>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          handleOpenUnlinkModal(
                            Number(selectedParent?.id ?? pc.parent_id),
                            Number(k.id),
                            `${k.first_name} ${k.last_name}`.trim() || `Student #${k.id}`
                          )
                        }
                        className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/30"
                        title="Bogʻlashni uzish"
                      >
                        <Unlink className="h-4 w-4 mr-1" />
                        Uzish
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <DialogFooter className="p-6 border-t border-gray-200 dark:border-gray-800">
              <div className="flex gap-3 w-full">
                {!loadingChildren && parentChildren.length > 0 && selectedParent && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowChildrenModal(false);
                      handleOpenLinkModal(selectedParent);
                    }}
                   
                  >
                    <Link2 className="h-4 w-4 mr-2" />
                    Student bogʻlash
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => setShowChildrenModal(false)}
                  className="ml-auto "
                >
                  Yopish
                </Button>
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Link Student Modal */}
        <Dialog open={showLinkModal} onOpenChange={setShowLinkModal}>
          <DialogContent className="max-w-md p-0 overflow-hidden">
            <div className="px-6 pt-6 pb-1">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Link2 className="h-6 w-6" />
                  Student bogʻlash
                </DialogTitle>
                <DialogDescription>
                  {selectedParent?.first_name} {selectedParent?.last_name} ga student bogʻlash
                </DialogDescription>
              </DialogHeader>
            </div>
            <div className="p-6 space-y-4">
              {availableStudents.length === 0 ? (
                <div className="text-center py-6">
                  <p className="text-gray-500 dark:text-gray-400">Bogʻlash uchun studentlar mavjud emas</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label className="text-gray-700 dark:text-gray-300 font-medium">Studentni tanlang</Label>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {availableStudents.map((student) => (
                      <div
                        key={student.id}
                        className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all duration-300 ${
                          selectedStudentId === student.id
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--border)] hover:border-[var(--border-strong)] hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)]'
                        }`}
                        onClick={() => setSelectedStudentId(student.id)}
                      >
                        <Avatar first={student.first_name} last={student.last_name} seed={student.id} size={40} />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900 dark:text-white truncate">
                            {student.first_name} {student.last_name}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-2">
                            <Phone className="h-3 w-3" />
                            {formatPhone(student.phone_number)}
                            {student.group && (
                              <>
                                <span className="w-1 h-1 bg-gray-300 rounded-full"></span>
                                <Building className="h-3 w-3" />
                                {student.group.name}
                              </>
                            )}
                          </p>
                        </div>
                        <div
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                            selectedStudentId === student.id
                              ? 'bg-[var(--accent)] border-[var(--accent)]'
                              : 'border-gray-300 dark:border-gray-600'
                          }`}
                        >
                          {selectedStudentId === student.id && (
                            <CheckCircle className="h-3.5 w-3.5 text-white" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <DialogFooter className="flex gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowLinkModal(false);
                    setSelectedStudentId('');
                  }}
                  className="flex-1 "
                >
                  Bekor qilish
                </Button>
                <Button
                  onClick={handleLinkStudent}
                  disabled={isLinking || !selectedStudentId}
                  className="flex-1 transition-all duration-300"
                >
                  {isLinking ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Bogʻlanmoqda...
                    </>
                  ) : (
                    <>
                      <Link2 className="h-4 w-4 mr-2" />
                      Bogʻlash
                    </>
                  )}
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>

        {/* Unlink Confirm Modal */}
        <Dialog open={showUnlinkModal} onOpenChange={setShowUnlinkModal}>
          <DialogContent className="max-w-md p-0 overflow-hidden">
            <div className="px-6 pt-6 pb-1">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Unlink className="h-6 w-6" />
                  Bogʻlashni Uzish
                </DialogTitle>
                <DialogDescription>
                  Student bilan bogʻlanish uziladi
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
                      {unlinkData?.studentName}
                    </span>{' '}
                    ni uzishni tasdiqlaysizmi?
                  </p>
                </div>
              </div>
              <DialogFooter className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowUnlinkModal(false);
                    setUnlinkData(null);
                  }}
                  className="flex-1 "
                >
                  Bekor qilish
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleUnlinkStudent}
                  disabled={isUnlinking}
                  className="flex-1 transition-all duration-300"
                >
                  {isUnlinking ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Uzilmoqda...
                    </>
                  ) : (
                    <>
                      <Unlink className="h-4 w-4 mr-2" />
                      Uzish
                    </>
                  )}
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
