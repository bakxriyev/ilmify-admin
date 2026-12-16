'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Layout from '@/components/Layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '@/components/ui/dialog';
import { paymentsApi, type GroupPaymentSummary, type PaymentStats, type Payment } from '@/services/paymentsApi';
import { receiptApi } from '@/services/receiptApi';
import { academySettingsApi } from '@/services/academySettingsApi';
import { printReceipt } from '@/lib/printReceipt';
import type { ReceiptLineItem } from '@/lib/printReceipt';

import { groupsApi, type Group } from '@/services/groupsApi';
import { studentsApi, type Student } from '@/services/studentApi';
import {
  Wallet, CheckCircle, XCircle, Clock, Plus, Search,
  RefreshCw, ChevronRight, ChevronLeft, ChevronDown, Filter, AlertCircle, Users, CalendarDays, Download, Loader2,
  PrinterIcon, Building2, ReceiptIcon, Check, X, Pencil,
} from 'lucide-react';
import {
  PageShell, PageHeader, Stats, Panel, PanelBar, SearchField, Segmented, IconButton,
  Chip, Person, EmptyState, TableSkeleton, Pager, formatPhoneUz, formatDateShort,
} from '@/components/kit';
import toast from 'react-hot-toast';

export default function PaymentsPage() {
  const router = useRouter();
  const [items, setItems] = useState<GroupPaymentSummary[]>([]);
  const [stats, setStats] = useState<PaymentStats | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancelledPayments, setCancelledPayments] = useState<Payment[]>([]);
  const [showCancelled, setShowCancelled] = useState(false);
  const [cancelledLoading, setCancelledLoading] = useState(false);
  const [filterGroup, setFilterGroup] = useState('all');
  const [filterStatus, setFilterStatus] = useState('paid');
  const [filterPaymentType, setFilterPaymentType] = useState('all');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSearch, setFilterSearch] = useState('');
  const [tempSearch, setTempSearch] = useState('');
  const [filterMonth, setFilterMonth] = useState(String(new Date().getMonth() + 1));
  const [filterYear, setFilterYear] = useState(String(new Date().getFullYear()));
  const [tempMonth, setTempMonth] = useState(String(new Date().getMonth() + 1));
  const [tempYear, setTempYear] = useState(String(new Date().getFullYear()));
  const [tempGroup, setTempGroup] = useState('all');
  const [tempStatus, setTempStatus] = useState('paid');
  const [tempPaymentType, setTempPaymentType] = useState('all');
  const [tempDateFrom, setTempDateFrom] = useState('');
  const [tempDateTo, setTempDateTo] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [noteDialog, setNoteDialog] = useState<{ paymentId: number; note: string } | null>(null);
  const [paidAt, setPaidAt] = useState(() => new Date().toISOString().split('T')[0]);
  const [students, setStudents] = useState<Student[]>([]);
  const [studentSearch, setStudentSearch] = useState('');
  
  // Yangi to'lovlar uchun state-lar
  const [selectedStudentDebts, setSelectedStudentDebts] = useState<any>(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState<number | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [paymentType, setPaymentType] = useState('naqt');
  const [cashAmount, setCashAmount] = useState('');
  const [cardAmount, setCardAmount] = useState('');

  // Multi-debt payment
  const [selectedDebtIds, setSelectedDebtIds] = useState<Set<string>>(new Set());
  const [showMultiPayModal, setShowMultiPayModal] = useState(false);
  const [multiPayAmount, setMultiPayAmount] = useState('');
  const [multiPayType, setMultiPayType] = useState('naqt');
  const [multiPayCustomType, setMultiPayCustomType] = useState('');
  const [multiPayNote, setMultiPayNote] = useState('');
  const [multiPayLoading, setMultiPayLoading] = useState(false);
  const [showMultiPayConfirm, setShowMultiPayConfirm] = useState(false);

  // Yangi to'lov qo'shish (prepayment)
  const [showNewPayment, setShowNewPayment] = useState(false);
  const [newPaymentGroupId, setNewPaymentGroupId] = useState<number>(0);
  const [newPaymentMonth, setNewPaymentMonth] = useState(String(new Date().getMonth() + 1));
  const [newPaymentYear, setNewPaymentYear] = useState(String(new Date().getFullYear()));
  const [newPaymentAmount, setNewPaymentAmount] = useState('');
  const [newPaymentNote, setNewPaymentNote] = useState('');
  const [newPaymentType, setNewPaymentType] = useState('naqt');
  const [newCashAmount, setNewCashAmount] = useState('');
  const [newCardAmount, setNewCardAmount] = useState('');
  const [submittingNewPayment, setSubmittingNewPayment] = useState(false);

  const [academySettings, setAcademySettings] = useState<any>(null);

  // Pagination
  const [page, setPage] = useState(1);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const pageSize = 15;

  // Year overview for monthly grid
  const [yearOverview, setYearOverview] = useState<{ month: number; year: number; total: number; paid: number; unpaid: number; partial: number }[]>([]);
  const [yearOverviewLoading, setYearOverviewLoading] = useState(false);
  const [overviewYear, setOverviewYear] = useState(new Date().getFullYear());

  const monthNames = ['Yanvar','Fevral','Mart','Aprel','May','Iyun','Iyul','Avgust','Sentabr','Oktabr','Noyabr','Dekabr'];

  const loadData = async () => {
    try {
      setLoading(true);
      const [overview, s, g, aset] = await Promise.all([
        paymentsApi.getStudentsOverview(Number(filterMonth), Number(filterYear)),
        paymentsApi.getStats(),
        groupsApi.getAll({ limit: 100 }),
        academySettingsApi.get(),
      ]);
      setItems(overview);
      setStats(s);
      setGroups(g.data);
      setAcademySettings(aset);
    } catch { toast.error("Ma'lumotlarni yuklashda xatolik"); }
    finally { setLoading(false); }
  };

  const loadYearOverview = async () => {
    try {
      setYearOverviewLoading(true);
      const data = await paymentsApi.getYearOverview(overviewYear);
      setYearOverview(data);
    } catch {} finally { setYearOverviewLoading(false); }
  };

  const loadCancelledPayments = async () => {
    try {
      setCancelledLoading(true);
      const data = await paymentsApi.getCancelled();
      setCancelledPayments(data);
    } catch {} finally { setCancelledLoading(false); }
  };

  useEffect(() => { loadData(); }, [filterMonth, filterYear]);
  useEffect(() => { loadYearOverview(); }, [overviewYear]);

  const normalizeSearch = (text: string) => text?.toLowerCase().replace(/[''`´"]/g, '').trim() || '';

  const filteredItems = useMemo(() => {
    let result = items;

    result = result.filter(item => {
      if (filterGroup !== 'all' && String(item.group?.id) !== filterGroup) return false;
      if (filterStatus !== 'all' && item.status !== filterStatus) return false;
      if (filterPaymentType !== 'all') {
        const pt = item.payment?.payment_type || '';
        if (pt !== filterPaymentType) return false;
      }
      if (filterDateFrom || filterDateTo) {
        const paidAt = item.payment?.paid_at;
        if (!paidAt) return false;
        if (filterDateFrom && paidAt < filterDateFrom) return false;
        if (filterDateTo && paidAt > filterDateTo) return false;
      }
      if (filterSearch.trim()) {
        const q = filterSearch.trim().toLowerCase();
        const fullName = `${item.student.first_name} ${item.student.last_name}`.toLowerCase();
        const phone = (item.student.phone_number || '').toLowerCase();
        const groupName = (item.group?.name || '').toLowerCase();
        if (!fullName.includes(q) && !phone.includes(q) && !groupName.includes(q)) return false;
      }
      return true;
    });

    if (searchQuery.trim()) {
      const sq = normalizeSearch(searchQuery);
      const sqDigits = sq.replace(/\D/g, '');
      const sqWords = sq.split(/\s+/).filter(Boolean);

      result = result.filter(item => {
        const fn = normalizeSearch(item.student?.first_name);
        const ln = normalizeSearch(item.student?.last_name);
        const fullName = `${fn} ${ln}`;
        const reversedName = `${ln} ${fn}`;
        const phone = (item.student?.phone_number || '').replace(/\D/g, '');

        if (fullName.includes(sq) || reversedName.includes(sq)) return true;

        if (sqWords.length >= 2) {
          const allMatch = sqWords.every(w => fn.includes(w) || ln.includes(w));
          if (allMatch) return true;
          if (
            (fn.startsWith(sqWords[0]) && ln.includes(sqWords.slice(1).join(' '))) ||
            (ln.startsWith(sqWords[0]) && fn.includes(sqWords.slice(1).join(' ')))
          ) return true;
        }

        if (sqWords.length === 1) {
          const w = sqWords[0];
          if (fn.startsWith(w) || ln.startsWith(w)) return true;
          if (fn.includes(w) || ln.includes(w)) return true;
        }

        if (sqDigits && phone.includes(sqDigits)) return true;

        const groupName = normalizeSearch(item.group?.name || '');
        if (groupName && groupName.includes(sq)) return true;

        return false;
      });
    }

    return result.sort((a, b) => {
      const aTime = a.payment?.created_at ? new Date(a.payment.created_at).getTime() : 0;
      const bTime = b.payment?.created_at ? new Date(b.payment.created_at).getTime() : 0;
      if (aTime !== bTime) return bTime - aTime;
      return (a.student?.last_name || '').localeCompare(b.student?.last_name || '');
    });
  }, [items, filterGroup, filterStatus, filterPaymentType, filterDateFrom, filterDateTo, filterSearch, searchQuery]);

  // Group items by student+month so one student with multiple groups shows as one row
  const groupedRows = useMemo(() => {
    const groups = new Map<string, typeof filteredItems>();
    for (const item of filteredItems) {
      const key = `${item.student.id}-${item.month}-${item.year}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(item);
    }
    return Array.from(groups.entries()).map(([, items]) => {
      if (items.length === 1) return items[0];
      return {
        ...items[0],
        group_names: items.map(i => i.group?.name).filter(Boolean),
        monthly_price: items.reduce((s, i) => s + i.monthly_price, 0),
        paid_amount: items.reduce((s, i) => s + i.paid_amount, 0),
        debt: items.reduce((s, i) => s + i.debt, 0),
        status: items.every(i => i.status === 'paid') ? 'paid'
              : items.some(i => i.status === 'paid' || i.status === 'partial') ? 'partial'
              : 'unpaid',
        payment: items.find(i => i.payment)?.payment || items[0].payment,
        overdue_lessons: Math.max(...items.map(i => i.overdue_lessons)),
        _items: items,
      } as any;
    });
  }, [filteredItems]);

  const totalPages = Math.ceil(groupedRows.length / pageSize);
  const paginatedItems = groupedRows.slice((page - 1) * pageSize, page * pageSize);

  const handleApplyFilters = () => {
    setFilterMonth(tempMonth);
    setFilterYear(tempYear);
    setFilterGroup(tempGroup);
    setFilterStatus(tempStatus);
    setFilterPaymentType(tempPaymentType);
    setFilterDateFrom(tempDateFrom);
    setFilterDateTo(tempDateTo);
    setFilterSearch(tempSearch);
  };

  const paidCount = items.filter(i => i.status === 'paid').length;
  const unpaidCount = items.filter(i => i.status === 'unpaid').length;
  const partialCount = items.filter(i => i.status === 'partial').length;
  const totalExpectedAmount = items.reduce((sum, i) => sum + i.monthly_price, 0);
  const totalPaidAmount = items.reduce((sum, i) => sum + i.paid_amount, 0);
  const totalDebt = items.reduce((sum, i) => sum + i.debt, 0);

  const loadStudents = useCallback(async (search?: string) => {
    try {
      const params: any = { limit: 50 };
      if (search && search.trim().length >= 1) params.search = search.trim();
      const s = await studentsApi.getAll(params);
      setStudents(s.data);
    } catch { toast.error("Studentlarni yuklashda xatolik"); }
  }, []);

  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!showCreateModal) return;
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      loadStudents(studentSearch || undefined);
    }, 300);
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, [studentSearch, showCreateModal, loadStudents]);

  // Split payment: when cash or card amount changes, update total
  useEffect(() => {
    if (paymentType === 'yarim_naqt_yarim_karta') {
      const cash = Number(cashAmount) || 0;
      const card = Number(cardAmount) || 0;
      if (cash > 0 || card > 0) {
        setPaymentAmount(String(cash + card));
      }
    }
  }, [cashAmount, cardAmount, paymentType]);

  useEffect(() => {
    if (newPaymentType === 'yarim_naqt_yarim_karta') {
      const cash = Number(newCashAmount) || 0;
      const card = Number(newCardAmount) || 0;
      if (cash > 0 || card > 0) {
        setNewPaymentAmount(String(cash + card));
      }
    }
  }, [newCashAmount, newCardAmount, newPaymentType]);

  // Auto-calculate total amount from selected debts
  useEffect(() => {
    if (selectedDebtIds.size > 0 && selectedStudentDebts?.debts) {
      const total = selectedStudentDebts.debts
        .filter((d: any) => selectedDebtIds.has(`${d.month}-${d.year}-${d.group_id}`))
        .reduce((sum: number, d: any) => sum + Number(d.amount), 0);
      if (total > 0) setPaymentAmount(String(total));
    } else {
      setPaymentAmount('');
    }
  }, [selectedDebtIds, selectedStudentDebts]);

  const openCreateModal = async () => {
    try {
      setStudentSearch('');
      setSelectedStudentDebts(null);
      setSelectedPaymentId(null);
      setSelectedDebtIds(new Set());
      setPaymentAmount('');
      setPaymentNote('');
      setPaymentType('naqt');
      setCashAmount('');
      setCardAmount('');
      setNewCashAmount('');
      setNewCardAmount('');
      setShowNewPayment(false);
      setNewPaymentGroupId(0);
      setNewPaymentAmount('');
      setNewPaymentNote('');
      setNewPaymentType('naqt');
      setPaidAt(new Date().toISOString().split('T')[0]);
      setShowCreateModal(true);
      await loadStudents();
    } catch { toast.error("Studentlarni yuklashda xatolik"); }
  };

  const handleSelectStudent = async (studentId: string) => {
    try {
      const debts = await paymentsApi.getStudentDebts(Number(studentId));
      try {
        const studentData = await studentsApi.getById(studentId);
        if (studentData?.password) {
          debts.student.password = studentData.password;
        }
      } catch {}
      setSelectedStudentDebts(debts);
      setSelectedPaymentId(null);
      setSelectedDebtIds(new Set());
      setPaymentAmount('');
      setPaymentNote('');
      setPaymentType('naqt');
      setCashAmount('');
      setCardAmount('');
      setNewPaymentGroupId(0);
      if (debts.student_groups && debts.student_groups.length > 0) {
        setNewPaymentGroupId(debts.student_groups[0].id);
      }
    } catch { toast.error("Qarzdorliklarni yuklashda xatolik"); }
  };

  const getCenterLogoUrl = (): string | undefined => {
    try {
      const raw = localStorage.getItem('admin');
      if (!raw) return undefined;
      const a = JSON.parse(raw);
      if (a.center?.logo) {
        const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'https://api.ilmify-edu.uz';
        return `${baseUrl}/uploads/centers/${a.center.logo}`;
      }
    } catch {}
    return undefined;
  };

  const printAfterPayment = (student: any, groupName: string, month: number, year: number, amount: number, ptype: string, paymentId?: number) => {
    const adminRaw = typeof window !== 'undefined' ? localStorage.getItem('admin') : '';
    let adminName = 'Admin';
    try { const a = JSON.parse(adminRaw || '{}'); adminName = a.full_name || `${a.first_name || ''} ${a.last_name || ''}`.trim() || 'Admin'; } catch {}
    const settings = academySettings || {};
    const now = new Date();
    const paidAtStr = `${now.getDate().toString().padStart(2, '0')}.${(now.getMonth() + 1).toString().padStart(2, '0')}.${now.getFullYear()} ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
    const studentPassword = student.password || '';
    printReceipt({
      receiptNumber: undefined,
      academyName: settings.academy_name || '',
      academyLogo: getCenterLogoUrl() || settings.academy_logo || undefined,
      academyAddress: settings.address || undefined,
      academyPhones: [settings.phone1, settings.phone2, settings.phone3].filter(Boolean),
      receiptHeader: settings.receipt_header || undefined,
      receiptFooter: settings.receipt_footer || undefined,
      receiptNote: settings.receipt_note || undefined,
      thankYouText: settings.receipt_thank_you_text || 'Rahmat!',
      footerText: settings.footer_text || undefined,
      website: settings.website || undefined,
      instagram: settings.instagram || undefined,
      telegramBot: settings.telegram_bot_link || undefined,
      studentName: `${student.first_name} ${student.last_name}`.trim(),
      studentPhone: student.phone_number || '',
      studentPassword: studentPassword,
      groupName,
      paidMonth: monthNames[month - 1],
      paidYear: String(year),
      paidAt: paidAtStr,
      paymentType: ptype === 'naqt' ? 'Naqd' : ptype === 'karta' ? 'Karta' : ptype === 'click' ? 'Click' : ptype === 'yarim_naqt_yarim_karta' ? 'Yarim naqd/karta' : ptype || 'Naqd',
      amount,
      adminName,
      receiptWidth: settings.receipt_width || 320,
      fontSize: settings.receipt_font_size || 13,
    });
    if (paymentId) {
      receiptApi.print({ payment_id: paymentId }).catch(() => {});
    }
  };

  const handlePaySelectedDebts = () => {
    if (selectedDebtIds.size === 0 || !paymentAmount || Number(paymentAmount) <= 0) {
      toast.error('Qarzdorliklarni tanlang yoki to\'lov summasini kiriting');
      return;
    }

    const resolvedType = paymentType;
    const totalPaidAmount = Number(paymentAmount);

    if (resolvedType === 'yarim_naqt_yarim_karta') {
      const cash = Number(cashAmount) || 0;
      const card = Number(cardAmount) || 0;
      if (cash <= 0 || card <= 0) {
        toast.error('Naqt va karta summalarini kiriting');
        return;
      }
      if (cash + card !== totalPaidAmount) {
        toast.error('Naqt va karta summalari yig\'indisi umumiy summaga teng bo\'lishi kerak');
        return;
      }
    }

    setShowMultiPayConfirm(true);
  };

  const handlePaySelectedDebtsConfirm = async () => {
    if (!selectedStudentDebts || selectedDebtIds.size === 0) return;
    const resolvedType = paymentType;
    const totalPaidAmount = Number(paymentAmount);
    const selectedDebts = selectedStudentDebts.debts.filter((d: any) =>
      selectedDebtIds.has(`${d.month}-${d.year}-${d.group_id}`)
    );

    try {
      const receiptItems: ReceiptLineItem[] = [];
      const allPaymentIds: number[] = [];
      const totalDebtAmount = selectedDebts.reduce((sum: number, d: any) => sum + Number(d.amount), 0);
      let remainingToPay = totalPaidAmount;

      for (const debt of selectedDebts) {
        const debtAmount = Number(debt.amount);
        const paidForThisDebt = Math.min(debtAmount, remainingToPay);
        remainingToPay -= paidForThisDebt;

        if (paidForThisDebt <= 0) continue;

        const isFullyPaid = paidForThisDebt >= debtAmount;
        const status = isFullyPaid ? 'paid' : 'partial';

        let cashPart: number | undefined = undefined;
        let cardPart: number | undefined = undefined;
        if (resolvedType === 'yarim_naqt_yarim_karta') {
          const totalCash = Number(cashAmount) || 0;
          const totalCard = Number(cardAmount) || 0;
          cashPart = Math.round(totalCash * (paidForThisDebt / totalPaidAmount)) || 0;
          cardPart = Math.round(totalCard * (paidForThisDebt / totalPaidAmount)) || 0;
        }

        let result: any;

        if (debt.id) {
          result = await paymentsApi.update(debt.id, {
            amount: paidForThisDebt,
            status,
            paid_at: paidAt,
            payment_type: resolvedType || undefined,
            cash_amount: cashPart,
            card_amount: cardPart,
            note: paymentNote || undefined,
          });
        } else {
          try {
            result = await paymentsApi.create({
              student_id: selectedStudentDebts.student.id,
              group_id: debt.group_id,
              amount: paidForThisDebt,
              month: debt.month,
              year: debt.year,
              status,
              paid_at: paidAt,
              payment_type: resolvedType || undefined,
              cash_amount: cashPart,
              card_amount: cardPart,
              note: paymentNote || undefined,
            });
          } catch (createErr: any) {
            if (createErr.message?.includes?.('allaqachon to\'langan')) {
              const existingPayments = await paymentsApi.findByStudent(selectedStudentDebts.student.id);
              const match = existingPayments.find((p: any) =>
                p.group_id === debt.group_id && p.month === debt.month && p.year === debt.year
              );
              if (match?.id) {
                result = await paymentsApi.update(match.id, {
                  amount: paidForThisDebt,
                  status,
                  paid_at: paidAt,
                  payment_type: resolvedType || undefined,
                  cash_amount: cashPart,
                  card_amount: cardPart,
                  note: paymentNote || undefined,
                });
              } else throw createErr;
            } else throw createErr;
          }
        }

        allPaymentIds.push(result.id);
        receiptItems.push({
          groupName: debt.group_name,
          monthName: monthNames[debt.month - 1],
          year: debt.year,
          amount: paidForThisDebt,
        });
      }

      toast.success("To'lov qabul qilindi");
      setShowCreateModal(false);
      setShowMultiPayConfirm(false);
      setSelectedDebtIds(new Set());
      setPaymentAmount('');
      setPaymentNote('');

      const adminRaw = typeof window !== 'undefined' ? localStorage.getItem('admin') : '';
      let adminName = 'Admin';
      try { const a = JSON.parse(adminRaw || '{}'); adminName = a.full_name || `${a.first_name || ''} ${a.last_name || ''}`.trim() || 'Admin'; } catch {}
      const settings = academySettings || {};
      const now = new Date();
      const paidAtStr = `${now.getDate().toString().padStart(2, '0')}.${(now.getMonth() + 1).toString().padStart(2, '0')}.${now.getFullYear()} ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
      const student = selectedStudentDebts.student;
      const ptypeLabel = resolvedType === 'naqt' ? 'Naqd' : resolvedType === 'karta' ? 'Karta' : resolvedType === 'click' ? 'Click' : resolvedType === 'yarim_naqt_yarim_karta' ? 'Yarim naqd/karta' : resolvedType || 'Naqd';

      printReceipt({
        receiptNumber: undefined,
        academyName: settings.academy_name || '',
        academyLogo: getCenterLogoUrl() || settings.academy_logo || undefined,
        academyAddress: settings.address || undefined,
        academyPhones: [settings.phone1, settings.phone2, settings.phone3].filter(Boolean),
        receiptHeader: settings.receipt_header || undefined,
        receiptFooter: settings.receipt_footer || undefined,
        receiptNote: settings.receipt_note || undefined,
        thankYouText: settings.receipt_thank_you_text || 'Rahmat!',
        footerText: settings.footer_text || undefined,
        website: settings.website || undefined,
        instagram: settings.instagram || undefined,
        telegramBot: settings.telegram_bot_link || undefined,
        studentName: `${student.first_name} ${student.last_name}`.trim(),
        studentPhone: student.phone_number || '',
        studentPassword: student.password || '',
        paidAt: paidAtStr,
        paymentType: ptypeLabel,
        amount: totalPaidAmount,
        adminName,
        receiptWidth: settings.receipt_width || 320,
        fontSize: settings.receipt_font_size || 13,
        items: receiptItems,
      });

      for (const pid of allPaymentIds) {
        receiptApi.print({ payment_id: pid }).catch(() => {});
      }

      loadData();
      loadYearOverview();
    } catch (err: any) { toast.error(err.message || 'Xatolik'); }
  };

  const toggleDebtSelection = (debtKey: string) => {
    setSelectedDebtIds(prev => {
      const next = new Set(prev);
      if (next.has(debtKey)) next.delete(debtKey);
      else next.add(debtKey);
      return next;
    });
  };

  const handleMultiPay = () => {
    if (!selectedStudentDebts || selectedDebtIds.size === 0) {
      toast.error('Hech qanday qarzdorlik tanlanmagan');
      return;
    }
    if (!multiPayAmount || Number(multiPayAmount) <= 0) {
      toast.error('To\'lov summasini kiriting');
      return;
    }
    setShowMultiPayConfirm(true);
  };

  const handleMultiPayConfirm = async () => {
    if (!selectedStudentDebts || selectedDebtIds.size === 0) return;
    const resolvedType = multiPayType === 'boshqa' ? multiPayCustomType : multiPayType;
    try {
      setMultiPayLoading(true);
      const selectedDebts = selectedStudentDebts.debts.filter((d: any) =>
        selectedDebtIds.has(`${d.month}-${d.year}-${d.group_id}`)
      );
      const createdPayments: any[] = [];
      for (const debt of selectedDebts) {
        const amount = Math.round(Number(multiPayAmount) / selectedDebts.length);
        if (debt.id) {
          const res = await paymentsApi.update(debt.id, {
            amount,
            status: 'paid',
            paid_at: paidAt,
            payment_type: resolvedType || undefined,
            note: multiPayNote || undefined,
          });
          createdPayments.push({ ...res, debt });
        } else {
          try {
            const res = await paymentsApi.create({
              student_id: selectedStudentDebts.student.id,
              group_id: debt.group_id,
              amount,
              month: debt.month,
              year: debt.year,
              status: 'paid',
              paid_at: paidAt,
              payment_type: resolvedType || undefined,
              note: multiPayNote || undefined,
            });
            createdPayments.push({ ...res, debt });
          } catch (createErr: any) {
            if (createErr.message?.includes?.('allaqachon to\'langan')) {
              const existingPayments = await paymentsApi.findByStudent(selectedStudentDebts.student.id);
              const match = existingPayments.find((p: any) =>
                p.group_id === debt.group_id && p.month === debt.month && p.year === debt.year
              );
              if (match?.id) {
                const res = await paymentsApi.update(match.id, {
                  amount,
                  status: 'paid',
                  paid_at: paidAt,
                  payment_type: resolvedType || undefined,
                  note: multiPayNote || undefined,
                });
                createdPayments.push({ ...res, debt });
              } else throw createErr;
            } else throw createErr;
          }
        }
      }
      toast.success("To'lov qabul qilindi");
      setShowMultiPayModal(false);
      setShowMultiPayConfirm(false);
      setShowCreateModal(false);
      setSelectedDebtIds(new Set());
      setMultiPayAmount('');
      setMultiPayNote('');
      setMultiPayType('naqt');
      setMultiPayCustomType('');

      // Consolidated receipt
      const adminRaw = typeof window !== 'undefined' ? localStorage.getItem('admin') : '';
      let adminName = 'Admin';
      try { const a = JSON.parse(adminRaw || '{}'); adminName = a.full_name || `${a.first_name || ''} ${a.last_name || ''}`.trim() || 'Admin'; } catch {}
      const settings = academySettings || {};
      const now = new Date();
      const paidAtStr = `${now.getDate().toString().padStart(2, '0')}.${(now.getMonth() + 1).toString().padStart(2, '0')}.${now.getFullYear()} ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
      const studentPassword = selectedStudentDebts.student.password || '';
      const items = createdPayments.map(p => ({
        groupName: p.debt.group_name,
        paidMonth: monthNames[p.debt.month - 1],
        paidYear: String(p.debt.year),
        amount: Math.round(Number(multiPayAmount) / selectedDebts.length),
      }));
      printReceipt({
        receiptNumber: undefined,
        academyName: settings.academy_name || '',
        academyLogo: getCenterLogoUrl() || settings.academy_logo || undefined,
        academyAddress: settings.address || undefined,
        academyPhones: [settings.phone1, settings.phone2, settings.phone3].filter(Boolean),
        receiptHeader: settings.receipt_header || undefined,
        receiptFooter: settings.receipt_footer || undefined,
        receiptNote: settings.receipt_note || undefined,
        thankYouText: settings.receipt_thank_you_text || 'Rahmat!',
        footerText: settings.footer_text || undefined,
        website: settings.website || undefined,
        instagram: settings.instagram || undefined,
        telegramBot: settings.telegram_bot_link || undefined,
        studentName: `${selectedStudentDebts.student.first_name} ${selectedStudentDebts.student.last_name}`.trim(),
        studentPhone: selectedStudentDebts.student.phone_number || '',
        studentPassword: studentPassword,
        groupName: items.map(i => i.groupName).filter((v, i, a) => a.indexOf(v) === i).join(', '),
        paidMonth: '',
        paidYear: '',
        paidAt: paidAtStr,
        paymentType: resolvedType === 'naqt' ? 'Naqd' : resolvedType === 'karta' ? 'Karta' : resolvedType === 'click' ? 'Click' : resolvedType || 'Naqd',
        amount: Number(multiPayAmount),
        adminName,
        receiptWidth: settings.receipt_width || 320,
        fontSize: settings.receipt_font_size || 13,
        consolidatedItems: items,
      });
      createdPayments.forEach(p => {
        if (p.id) receiptApi.print({ payment_id: p.id }).catch(() => {});
      });

      loadData();
      loadYearOverview();
    } catch (err: any) { toast.error(err.message || 'Xatolik'); }
    finally { setMultiPayLoading(false); }
  };

  const handleSubmitNewPayment = async () => {
    if (!newPaymentGroupId || !newPaymentAmount || Number(newPaymentAmount) <= 0 || !selectedStudentDebts) {
      toast.error('Barcha maydonlarni to\'ldiring');
      return;
    }

    const resolvedType = newPaymentType;

    if (resolvedType === 'yarim_naqt_yarim_karta') {
      const cash = Number(newCashAmount) || 0;
      const card = Number(newCardAmount) || 0;
      if (cash <= 0 || card <= 0) {
        toast.error('Naqt va karta summalarini kiriting');
        return;
      }
      if (cash + card !== Number(newPaymentAmount)) {
        toast.error('Naqt va karta summalari yig\'indisi umumiy summaga teng bo\'lishi kerak');
        return;
      }
    }

    try {
      setSubmittingNewPayment(true);
      const res = await paymentsApi.create({
        student_id: selectedStudentDebts.student.id,
        group_id: newPaymentGroupId,
        amount: Number(newPaymentAmount),
        month: Number(newPaymentMonth),
        year: Number(newPaymentYear),
        status: 'paid',
        paid_at: paidAt,
        payment_type: resolvedType || undefined,
        cash_amount: resolvedType === 'yarim_naqt_yarim_karta' ? Number(newCashAmount) || 0 : undefined,
        card_amount: resolvedType === 'yarim_naqt_yarim_karta' ? Number(newCardAmount) || 0 : undefined,
        note: newPaymentNote || undefined,
      });

      toast.success("Yangi to'lov yaratildi");
      setShowCreateModal(false);

      const grp = (selectedStudentDebts.student_groups || []).find((g: any) => g.id === newPaymentGroupId);
      printAfterPayment(
        selectedStudentDebts.student,
        grp?.name || '',
        Number(newPaymentMonth),
        Number(newPaymentYear),
        Number(newPaymentAmount),
        resolvedType || 'naqt',
        res.id,
      );

      loadData();
      loadYearOverview();
    } catch (err: any) { toast.error(err.message || 'Xatolik'); }
    finally { setSubmittingNewPayment(false); }
  };

  const handleMarkPaid = async (item: any) => {
    try {
      const subItems = item._items || [item];
      for (const sub of subItems) {
        if (sub.payment) {
          await paymentsApi.update(sub.payment.id, { status: 'paid' });
        } else {
          await paymentsApi.create({
            student_id: sub.student.id,
            group_id: sub.group?.id || 0,
            amount: sub.monthly_price,
            month: Number(sub.month || filterMonth),
            year: Number(sub.year || filterYear),
            status: 'paid',
            payment_type: 'naqt',
          });
        }
      }
      toast.success("To'lov qo'shildi");
      handlePrintReceipt(subItems[0]);
      loadData();
      loadYearOverview();
    } catch { toast.error('Xatolik'); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("To'lovni bekor qilasizmi?")) return;
    try {
      await paymentsApi.remove(id);
      toast.success("To'lov bekor qilindi");
      loadData();
      loadYearOverview();
      loadCancelledPayments();
    } catch { toast.error('Xatolik'); }
  };

  const handlePrintReceipt = async (item: any) => {
    try {
      const adminRaw = typeof window !== 'undefined' ? localStorage.getItem('admin') : '';
      let adminName = 'Admin';
      try { const a = JSON.parse(adminRaw || '{}'); adminName = a.full_name || `${a.first_name || ''} ${a.last_name || ''}`.trim() || 'Admin'; } catch {}

      let studentPassword = item.student.password || '';
      if (!studentPassword) {
        try {
          const studentData = await studentsApi.getById(String(item.student.id));
          if (studentData?.password) studentPassword = studentData.password;
        } catch {}
      }

      const settings = academySettings || {};
      const now = new Date();
      const paidAtStr = `${now.getDate().toString().padStart(2, '0')}.${(now.getMonth() + 1).toString().padStart(2, '0')}.${now.getFullYear()} ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

      const groupNames: string[] = item.group_names || (item.group?.name ? [item.group.name] : []);

      printReceipt({
        receiptNumber: undefined,
        academyName: settings.academy_name || '',
        academyLogo: getCenterLogoUrl() || settings.academy_logo || undefined,
        academyAddress: settings.address || undefined,
        academyPhones: [settings.phone1, settings.phone2, settings.phone3].filter(Boolean),
        receiptHeader: settings.receipt_header || undefined,
        receiptFooter: settings.receipt_footer || undefined,
        receiptNote: settings.receipt_note || undefined,
        thankYouText: settings.receipt_thank_you_text || 'Rahmat!',
        footerText: settings.footer_text || undefined,
        website: settings.website || undefined,
        instagram: settings.instagram || undefined,
        telegramBot: settings.telegram_bot_link || undefined,
        studentName: `${item.student.first_name} ${item.student.last_name}`.trim(),
        studentPhone: item.student.phone_number || '',
        studentPassword: studentPassword,
        groupName: groupNames.join(', ') || '',
        paidMonth: monthNames[item.month - 1],
        paidYear: String(item.year),
        paidAt: paidAtStr,
        paymentType: (item.payment?.payment_type === 'naqt' ? 'Naqd' : item.payment?.payment_type === 'karta' ? 'Karta' : item.payment?.payment_type === 'click' ? 'Click' : item.payment?.payment_type === 'yarim_naqt_yarim_karta' ? 'Yarim naqd/karta' : item.payment?.payment_type || 'Naqd'),
        amount: item.paid_amount || item.monthly_price,
        adminName,
        receiptWidth: settings.receipt_width || 320,
        fontSize: settings.receipt_font_size || 13,
      });

      if (item.payment?.id) {
        receiptApi.print({ payment_id: item.payment.id }).catch(() => {});
      }
    } catch (err: any) {
      toast.error('Chop etishda xatolik');
    }
  };

  const statusBadge = (status: string) => {
    const map: any = {
      paid: { label: "To'langan", class: 'bg-green-100 text-green-700 border-green-200' },
      unpaid: { label: "To'lanmagan", class: 'bg-red-100 text-red-700 border-red-200' },
      partial: { label: 'Qisman', class: 'bg-amber-100 text-amber-700 border-amber-200' },
    };
    const s = map[status] || map.unpaid;
    return <Badge className={s.class}>{s.label}</Badge>;
  };

  const formatSum = (n: number) => Math.floor(n).toLocaleString();

  const paymentTypeLabel = (type: string | null | undefined) => {
    if (!type) return { label: '-', class: 'text-gray-400' };
    const map: any = {
      naqt: { label: 'Naqd', class: 'text-green-600 bg-green-50 border-green-200' },
      karta: { label: 'Karta', class: 'text-purple-600 bg-purple-50 border-purple-200' },
      click: { label: 'Click', class: 'text-blue-600 bg-blue-50 border-blue-200' },
      payme: { label: 'Payme', class: 'text-cyan-600 bg-cyan-50 border-cyan-200' },
      uzum: { label: 'Uzum Bank', class: 'text-violet-600 bg-violet-50 border-violet-200' },
      paynet: { label: 'Paynet', class: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
      yarim_naqt_yarim_karta: { label: 'Yarim naqd/karta', class: 'text-orange-600 bg-orange-50 border-orange-200' },
    };
    return map[type] || { label: type, class: 'text-gray-600 bg-gray-50 border-gray-200' };
  };

  const formatDate = (d: string | null | undefined) => {
    if (!d) return '-';
    try { const dt = new Date(d); return `${dt.getDate()} ${monthNames[dt.getMonth()]} ${dt.getFullYear()}`; }
    catch { return d; }
  };

  const formatDateTime = (d: string | null | undefined) => {
    if (!d) return '-';
    try {
      const dt = new Date(d);
      const h = String(dt.getHours()).padStart(2, '0');
      const m = String(dt.getMinutes()).padStart(2, '0');
      const s = String(dt.getSeconds()).padStart(2, '0');
      return `${dt.getDate()} ${monthNames[dt.getMonth()]} ${dt.getFullYear()} ${h}:${m}:${s}`;
    }
    catch { return d; }
  };

  const STATUS_TONE: Record<string, 'ok' | 'warn' | 'bad'> = { paid: 'ok', partial: 'warn', unpaid: 'bad' };
  const STATUS_LABEL: Record<string, string> = { paid: "To'langan", partial: 'Qisman', unpaid: "To'lanmagan" };
  const statusChip = (status: string) => (
    <Chip tone={STATUS_TONE[status] ?? 'bad'} dot>
      {STATUS_LABEL[status] ?? STATUS_LABEL.unpaid}
    </Chip>
  );
  const TYPE_LABEL: Record<string, string> = {
    naqt: 'Naqd',
    karta: 'Karta',
    click: 'Click',
    payme: 'Payme',
    uzum: 'Uzum Bank',
    paynet: 'Paynet',
    yarim_naqt_yarim_karta: 'Naqd + karta',
  };
  const typeChip = (pt?: string | null) =>
    pt ? <Chip tone="neutral">{TYPE_LABEL[pt] ?? pt}</Chip> : <span className="text-[var(--faint)]">—</span>;
  const som = (n: number) => (
    <>
      {formatSum(n)}
      <span className="ml-0.5 text-[0.82em] font-normal text-[var(--faint)]"> soʻm</span>
    </>
  );
  const isAdvance = (item: any) => {
    const now = new Date();
    return new Date(item.year, item.month - 1) > new Date(now.getFullYear(), now.getMonth());
  };
  const collectedPct = totalExpectedAmount > 0 ? Math.round((totalPaidAmount / totalExpectedAmount) * 100) : 0;
  const setStatus = (v: string) => {
    setFilterStatus(v);
    setTempStatus(v);
    setPage(1);
  };
  const resetFilters = () => {
    const now = new Date();
    const m = String(now.getMonth() + 1);
    const y = String(now.getFullYear());
    setTempMonth(m); setTempYear(y); setTempGroup('all'); setTempStatus('all');
    setTempPaymentType('all'); setTempDateFrom(''); setTempDateTo(''); setTempSearch('');
    setFilterMonth(m); setFilterYear(y); setFilterGroup('all'); setFilterStatus('all');
    setFilterPaymentType('all'); setFilterDateFrom(''); setFilterDateTo(''); setFilterSearch('');
    setSearchQuery('');
    setPage(1);
  };
  const advancedCount =
    (filterGroup !== 'all' ? 1 : 0) + (filterPaymentType !== 'all' ? 1 : 0) + (filterDateFrom || filterDateTo ? 1 : 0) + (filterSearch ? 1 : 0);
  const nowMonth = new Date().getMonth() + 1;
  const nowYear = new Date().getFullYear();
  const from = groupedRows.length === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, groupedRows.length);

  const rowActions = (item: any) => (
    <div className="flex items-center justify-end gap-0.5">
      {item.status !== 'paid' && (
        <Button size="sm" variant="secondary" onClick={() => handleMarkPaid(item)} className="h-8 px-2.5 text-[12.5px]" title="Toʻlov qabul qilish">
          <CheckCircle className="text-[var(--ok)]" /> Toʻlov
        </Button>
      )}
      <IconButton label="Chek chop etish" tone="accent" onClick={() => handlePrintReceipt(item)}>
        <PrinterIcon />
      </IconButton>
      {item.payment && (
        <IconButton label="Batafsil" onClick={() => router.push(`/payments/students/${item.student.id}`)}>
          <ChevronRight />
        </IconButton>
      )}
      {item.payment && (
        <IconButton label="Toʻlovni bekor qilish" tone="bad" onClick={() => handleDelete(item.payment.id)}>
          <XCircle />
        </IconButton>
      )}
    </div>
  );

  return (
    <Layout>
      <div className="w-full">
        <PageShell>
          <PageHeader
            title="Toʻlovlar"
            subtitle={`${monthNames[Number(filterMonth) - 1]} ${filterYear} · oylik toʻlov holati`}
            actions={
              <>
                <Button variant="outline" size="sm" onClick={() => paymentsApi.exportToExcel(Number(filterMonth), Number(filterYear))}>
                  <Download /> Excel
                </Button>
                <Button size="sm" onClick={openCreateModal}>
                  <Plus /> Qarzdorlikni toʻlash
                </Button>
              </>
            }
          />

          {/* Year at a glance: each month's collection, one tap to open it. */}
          <Panel index={1} className="p-3 md:p-4">
            <div className="mb-3 flex items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-1">
                <IconButton label="Oldingi yil" onClick={() => setOverviewYear((y) => y - 1)}>
                  <ChevronLeft />
                </IconButton>
                <span className="tabular w-12 text-center text-[15px] font-semibold">{overviewYear}</span>
                <IconButton label="Keyingi yil" onClick={() => setOverviewYear((y) => y + 1)} disabled={overviewYear >= nowYear + 1}>
                  <ChevronRight />
                </IconButton>
              </div>
              <div className="hidden items-center gap-3 text-[12px] text-[var(--muted-foreground)] sm:flex">
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-[var(--ok)]" /> Toʻlangan</span>
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-[var(--warn)]" /> Qisman</span>
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-[var(--bad)]" /> Toʻlanmagan</span>
              </div>
            </div>
            <div className="grid grid-cols-6 gap-1 sm:gap-1.5 lg:grid-cols-12">
              {yearOverviewLoading && yearOverview.length === 0
                ? Array.from({ length: 12 }).map((_, i) => <div key={i} className="skeleton h-[74px] rounded-[14px]" />)
                : yearOverview.map((m) => {
                    const isSelected = Number(filterMonth) === m.month && Number(filterYear) === overviewYear;
                    const isCurrent = m.month === nowMonth && overviewYear === nowYear;
                    const isFuture = m.year > nowYear || (m.year === nowYear && m.month > nowMonth);
                    const pPaid = m.total ? (m.paid / m.total) * 100 : 0;
                    const pPart = m.total ? (m.partial / m.total) * 100 : 0;
                    const pUn = m.total ? (m.unpaid / m.total) * 100 : 0;
                    return (
                      <button
                        key={m.month}
                        type="button"
                        onClick={() => {
                          setTempMonth(String(m.month));
                          setFilterMonth(String(m.month));
                          setTempYear(String(overviewYear));
                          setFilterYear(String(overviewYear));
                          setPage(1);
                        }}
                        aria-pressed={isSelected}
                        title={`${monthNames[m.month - 1]}: ${m.paid} toʻlangan, ${m.unpaid} toʻlanmagan, ${m.partial} qisman (jami ${m.total})`}
                        className={[
                          'relative flex min-w-0 flex-col rounded-[14px] px-2 pb-2.5 pt-2 text-left sm:px-2.5 transition-[background-color,box-shadow,transform] duration-200 active:scale-[0.97]',
                          isSelected
                            ? 'lg-lens'
                            : 'hover:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]',
                        ].join(' ')}
                      >
                        <span className={`flex items-center gap-1 text-[12px] font-medium ${isSelected ? 'text-[var(--accent-ink)]' : 'text-[var(--muted-foreground)]'}`}>
                          {['Yan','Fev','Mar','Apr','May','Iyn','Iyl','Avg','Sen','Okt','Noy','Dek'][m.month - 1]}
                          {isCurrent && <span className="size-1.5 rounded-full bg-[var(--accent)]" aria-label="joriy oy" />}
                        </span>
                        <span className="tabular mt-1 whitespace-nowrap text-[14px] font-semibold leading-none text-[var(--foreground)] sm:text-[16px]">
                          {m.total > 0 ? (
                            <>
                              {m.paid}
                              <span className="text-[11px] font-medium text-[var(--faint)] sm:text-[12px]">/{m.total}</span>
                            </>
                          ) : (
                            <span className="text-[var(--faint)]">{isFuture ? 'reja' : '—'}</span>
                          )}
                        </span>
                        <span className="mt-2 flex h-[4px] w-full overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]">
                          <span style={{ width: `${pPaid}%`, background: 'var(--ok)' }} />
                          <span style={{ width: `${pPart}%`, background: 'var(--warn)' }} />
                          <span style={{ width: `${pUn}%`, background: isFuture ? 'color-mix(in oklab, var(--bad) 40%, transparent)' : 'var(--bad)' }} />
                        </span>
                      </button>
                    );
                  })}
            </div>
          </Panel>

          <Stats
            items={[
              { label: 'Kutilgan tushum', value: formatSum(totalExpectedAmount), icon: Wallet, tone: 'accent', hint: "so'm" },
              { label: 'Yigʻildi', value: formatSum(totalPaidAmount), icon: CheckCircle, tone: 'ok', hint: `${collectedPct}%` },
              { label: 'Qarzdorlik', value: formatSum(totalDebt), icon: AlertCircle, tone: totalDebt > 0 ? 'bad' : 'neutral', hint: "so'm" },
              { label: 'Studentlar', value: items.length, icon: Users, tone: 'violet', hint: `${unpaidCount + partialCount} ta qarzdor` },
            ]}
          />

          <Panel index={3}>
            <PanelBar>
              <Segmented
                id="pay-status"
                value={filterStatus as 'all' | 'paid' | 'partial' | 'unpaid'}
                onChange={setStatus}
                options={[
                  { value: 'all', label: 'Hammasi', count: items.length },
                  { value: 'paid', label: 'Toʻlagan', count: paidCount, tone: 'ok' },
                  { value: 'partial', label: 'Qisman', count: partialCount, tone: 'warn' },
                  { value: 'unpaid', label: 'Toʻlamagan', count: unpaidCount, tone: 'bad' },
                ]}
              />
              <SearchField
                value={searchQuery}
                onChange={(v) => {
                  setSearchQuery(v);
                  setPage(1);
                }}
                placeholder="Ism, telefon yoki guruh"
                className="order-last w-full md:order-none md:w-auto md:min-w-[200px] md:max-w-[320px] md:flex-1"
              />
              <div className="ml-auto flex items-center gap-1.5">
                <Button
                  variant={showAdvanced || advancedCount ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setShowAdvanced((v) => !v)}
                  aria-expanded={showAdvanced}
                >
                  <Filter /> Filtr
                  {advancedCount > 0 && (
                    <span className="tabular grid size-[18px] place-items-center rounded-full bg-[var(--accent)] text-[11px] font-semibold text-white">
                      {advancedCount}
                    </span>
                  )}
                </Button>
                <IconButton
                  label="Yangilash"
                  onClick={() => {
                    loadData();
                    loadYearOverview();
                  }}
                  disabled={loading}
                >
                  <RefreshCw className={loading ? 'animate-spin' : ''} />
                </IconButton>
              </div>
            </PanelBar>

            {showAdvanced && (
              <div className="lg-materialize flex flex-wrap items-end gap-2 border-b border-[var(--border)] bg-[color-mix(in_oklab,var(--muted)_40%,transparent)] px-4 py-3.5 md:px-5">
                <div className="flex items-center">
                  <Select value={tempMonth} onValueChange={setTempMonth}>
                    <SelectTrigger className="h-9 w-[112px] rounded-r-none border-r-0 text-[13px]" aria-label="Oy">
                      <SelectValue placeholder="Oy" />
                    </SelectTrigger>
                    <SelectContent>
                      {monthNames.map((name, i) => (
                        <SelectItem key={i + 1} value={String(i + 1)}>
                          {name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={tempYear} onValueChange={setTempYear}>
                    <SelectTrigger className="tabular h-9 w-[84px] rounded-l-none text-[13px]" aria-label="Yil">
                      <SelectValue placeholder="Yil" />
                    </SelectTrigger>
                    <SelectContent>
                      {[2024, 2025, 2026, 2027].map((y) => (
                        <SelectItem key={y} value={String(y)}>
                          {y}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Select value={tempGroup} onValueChange={setTempGroup}>
                  <SelectTrigger className="h-9 w-[170px] text-[13px]" aria-label="Guruh">
                    <SelectValue placeholder="Guruh" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Barcha guruhlar</SelectItem>
                    {groups.map((g) => (
                      <SelectItem key={g.id} value={String(g.id)}>
                        {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={tempPaymentType} onValueChange={setTempPaymentType}>
                  <SelectTrigger className="h-9 w-[160px] text-[13px]" aria-label="Toʻlov turi">
                    <SelectValue placeholder="Toʻlov turi" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Barcha turlar</SelectItem>
                    <SelectItem value="naqt">Naqd</SelectItem>
                    <SelectItem value="karta">Karta</SelectItem>
                    <SelectItem value="click">Click</SelectItem>
                    <SelectItem value="yarim_naqt_yarim_karta">Naqd + karta</SelectItem>
                  </SelectContent>
                </Select>
                <div className="flex items-center gap-1.5">
                  <Input type="date" value={tempDateFrom} onChange={(e) => setTempDateFrom(e.target.value)} className="tabular h-9 w-[146px] text-[13px]" aria-label="Sanadan" />
                  <span className="text-[var(--faint)]">–</span>
                  <Input type="date" value={tempDateTo} onChange={(e) => setTempDateTo(e.target.value)} className="tabular h-9 w-[146px] text-[13px]" aria-label="Sanagacha" />
                </div>
                <div className="ml-auto flex items-center gap-1.5">
                  <Button variant="ghost" size="sm" onClick={resetFilters} className="text-[var(--muted-foreground)]">
                    <X /> Tozalash
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      handleApplyFilters();
                      setPage(1);
                    }}
                  >
                    <Check /> Qoʻllash
                  </Button>
                </div>
              </div>
            )}

            {loading && items.length === 0 ? (
              <TableSkeleton rows={8} cols={7} />
            ) : filteredItems.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title={items.length === 0 ? `${monthNames[Number(filterMonth) - 1]} ${filterYear}: studentlar yoʻq` : 'Mos toʻlov topilmadi'}
                text={items.length === 0 ? 'Bu oy uchun hisoblangan toʻlovlar yoʻq. Boshqa oyni tanlang.' : 'Holat, qidiruv yoki filtrlarni oʻzgartirib koʻring.'}
              >
                {items.length > 0 && (
                  <Button variant="outline" size="sm" onClick={resetFilters}>
                    Filtrlarni tozalash
                  </Button>
                )}
              </EmptyState>
            ) : (
              <div className={loading ? 'pointer-events-none opacity-60 transition-opacity' : 'transition-opacity'}>
                <div className="hidden overflow-x-auto lg:block">
                  <table className="kit-table">
                    <thead>
                      <tr>
                        <th className="kit-idx">#</th>
                        <th>Student</th>
                        <th>Guruh</th>
                        <th className="kit-num">Summa</th>
                        <th className="kit-num">Toʻladi</th>
                        <th className="kit-num">Qarz</th>
                        <th>Holat</th>
                        <th>Toʻlov</th>
                        <th className="hidden xl:table-cell">Izoh</th>
                        <th className="w-[200px]" aria-label="Amallar" />
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedItems.map((item: any, idx) => {
                        const groupNames: string[] = item.group_names || (item.group?.name ? [item.group.name] : []);
                        return (
                          <tr key={`${item.student.id}-${item.month}-${item.year}`}>
                            <td className="kit-idx">{(page - 1) * pageSize + idx + 1}</td>
                            <td className="max-w-[240px]">
                              <Link href={`/students/${item.student.id}`} className="group/name block min-w-0">
                                <Person
                                  first={item.student.first_name}
                                  last={item.student.last_name}
                                  seed={item.student.id}
                                  size={32}
                                  sub={formatPhoneUz(item.student.phone_number)}
                                />
                              </Link>
                            </td>
                            <td className="max-w-[180px]">
                              {groupNames.length > 0 ? (
                                <div className="space-y-0.5">
                                  {groupNames.map((gn, gi) => (
                                    <div key={gi} className="truncate text-[13px] text-[var(--muted-foreground)]">
                                      {gn}
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-[var(--faint)]">—</span>
                              )}
                            </td>
                            <td className="kit-num whitespace-nowrap font-medium">{som(item.monthly_price)}</td>
                            <td className="kit-num whitespace-nowrap">
                              {item.paid_amount > 0 ? (
                                <span className="text-[color-mix(in_oklab,var(--ok)_85%,var(--foreground))]">{som(item.paid_amount)}</span>
                              ) : (
                                <span className="text-[var(--faint)]">0</span>
                              )}
                            </td>
                            <td className="kit-num whitespace-nowrap">
                              {item.debt > 0 ? (
                                <span className="font-semibold text-[var(--bad)]">{som(item.debt)}</span>
                              ) : (
                                <span className="text-[var(--faint)]">—</span>
                              )}
                            </td>
                            <td>
                              <div className="flex flex-col items-start gap-1">
                                {statusChip(item.status)}
                                {item.overdue_lessons > 0 && (
                                  <span className="tabular whitespace-nowrap text-[11.5px] font-medium text-[var(--warn)]">{item.overdue_lessons} dars kechikdi</span>
                                )}
                              </div>
                            </td>
                            <td>
                              {item.payment?.paid_at ? (
                                <div className="flex flex-col items-start gap-1" title={`Toʻlangan: ${formatDateTime(item.payment.paid_at)}${item.payment.updated_at ? `\nYangilangan: ${formatDateTime(item.payment.updated_at)}` : ''}`}>
                                  <div className="flex items-center gap-1.5">
                                    {typeChip(item.payment?.payment_type)}
                                    {isAdvance(item) && <Chip tone="violet">Oldindan</Chip>}
                                  </div>
                                  <span className="tabular whitespace-nowrap text-[12px] text-[var(--faint)]">{formatDateShort(item.payment.paid_at)}</span>
                                </div>
                              ) : (
                                <span className="text-[var(--faint)]">—</span>
                              )}
                            </td>
                            <td className="hidden max-w-[160px] xl:table-cell">
                              {item.payment ? (
                                <button
                                  type="button"
                                  onClick={() => setNoteDialog({ paymentId: item.payment.id, note: item.payment.note || '' })}
                                  title={item.payment.note || 'Izoh qoʻshish'}
                                  className="group/note flex w-full min-w-0 items-center gap-1.5 rounded-[8px] px-1.5 py-1 text-left text-[12.5px] text-[var(--muted-foreground)] transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] hover:text-[var(--foreground)]"
                                >
                                  <span className="truncate">{item.payment.note || <span className="text-[var(--faint)]">Izoh…</span>}</span>
                                  <Pencil className="size-3 shrink-0 opacity-0 transition-opacity group-hover/note:opacity-60" />
                                </button>
                              ) : (
                                <span className="text-[var(--faint)]">—</span>
                              )}
                            </td>
                            <td>{rowActions(item)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="lg:hidden">
                  {paginatedItems.map((item: any) => {
                    const groupNames: string[] = item.group_names || (item.group?.name ? [item.group.name] : []);
                    return (
                      <div key={`${item.student.id}-${item.month}-${item.year}`} className="kit-row">
                        <div className="flex items-start gap-3">
                          <Link href={`/students/${item.student.id}`} className="min-w-0 flex-1">
                            <Person
                              first={item.student.first_name}
                              last={item.student.last_name}
                              seed={item.student.id}
                              size={40}
                              sub={groupNames.join(', ') || formatPhoneUz(item.student.phone_number)}
                            />
                          </Link>
                          <div className="text-right">
                            <div className="tabular text-[15px] font-semibold leading-tight">{som(item.monthly_price)}</div>
                            {item.debt > 0 && <div className="tabular mt-0.5 text-[12px] font-medium text-[var(--bad)]">qarz {formatSum(item.debt)}</div>}
                          </div>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between gap-2 pl-[52px]">
                          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                            {statusChip(item.status)}
                            {item.payment?.payment_type && typeChip(item.payment.payment_type)}
                            {item.payment?.paid_at && (
                              <span className="tabular text-[12px] text-[var(--faint)]">{formatDateShort(item.payment.paid_at, false)}</span>
                            )}
                          </div>
                          <div className="-mr-1 shrink-0">{rowActions(item)}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <Pager
                  page={page}
                  totalPages={totalPages}
                  onPage={(p) => setPage(Math.min(Math.max(1, p), totalPages))}
                  summary={`${from}–${to} / ${groupedRows.length}`}
                />
              </div>
            )}
          </Panel>

          {/* Cancelled payments, folded away until asked for. */}
          <Panel index={4}>
            <div className="flex items-center gap-2 px-4 py-3 md:px-5">
              <button
                type="button"
                onClick={() => {
                  setShowCancelled(!showCancelled);
                  if (!showCancelled && cancelledPayments.length === 0) loadCancelledPayments();
                }}
                aria-expanded={showCancelled}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-[9px] bg-[color-mix(in_oklab,var(--bad)_11%,transparent)] text-[var(--bad)]">
                  <XCircle className="size-4" />
                </span>
                <span className="text-[14px] font-semibold">Bekor qilingan toʻlovlar</span>
                {cancelledPayments.length > 0 && <span className="tabular text-[13px] text-[var(--faint)]">{cancelledPayments.length}</span>}
                <ChevronDown className={`ml-1 size-4 text-[var(--faint)] transition-transform duration-200 ${showCancelled ? 'rotate-180' : ''}`} />
              </button>
              {showCancelled && (
                <IconButton label="Yangilash" onClick={() => loadCancelledPayments()} disabled={cancelledLoading}>
                  <RefreshCw className={cancelledLoading ? 'animate-spin' : ''} />
                </IconButton>
              )}
            </div>
            {showCancelled && (
              <div className="lg-materialize border-t border-[var(--border)]">
                {cancelledLoading ? (
                  <TableSkeleton rows={3} cols={5} />
                ) : cancelledPayments.length === 0 ? (
                  <div className="px-5 py-8 text-center text-[13.5px] text-[var(--faint)]">Bekor qilingan toʻlovlar yoʻq</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="kit-table">
                      <thead>
                        <tr>
                          <th className="kit-idx">#</th>
                          <th>Student</th>
                          <th>Guruh</th>
                          <th>Oy</th>
                          <th className="kit-num">Summa</th>
                          <th>Turi</th>
                          <th>Bekor qilingan</th>
                          <th>Izoh</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cancelledPayments.map((p, idx) => (
                          <tr key={p.id}>
                            <td className="kit-idx">{idx + 1}</td>
                            <td className="max-w-[220px]">
                              <Person first={p.student?.first_name} last={p.student?.last_name} seed={p.id} size={30} sub={formatPhoneUz(p.student?.phone_number)} />
                            </td>
                            <td className="text-[13px] text-[var(--muted-foreground)]">{p.group?.name || '—'}</td>
                            <td className="whitespace-nowrap text-[13px]">
                              {monthNames[p.month - 1]} {p.year}
                            </td>
                            <td className="kit-num whitespace-nowrap font-medium text-[var(--muted-foreground)] line-through decoration-[color-mix(in_oklab,var(--bad)_60%,transparent)]">
                              {som(Number(p.amount))}
                            </td>
                            <td>{typeChip(p.payment_type)}</td>
                            <td className="tabular whitespace-nowrap text-[12.5px] text-[var(--muted-foreground)]">{formatDateTime(p.cancelled_at)}</td>
                            <td className="max-w-[160px] truncate text-[12.5px] text-[var(--muted-foreground)]" title={p.note || ''}>
                              {p.note || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </Panel>
        </PageShell>

          {/* Create Payment Dialog - YANGI SISTEMA */}
          <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
            <DialogContent className="bg-white w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="text-sm md:text-base">
                  {selectedStudentDebts ? `${selectedStudentDebts.student.first_name} ${selectedStudentDebts.student.last_name} - Qarzdorliklarni to'lash` : "Studentni tanlang"}
                </DialogTitle>
              </DialogHeader>

              {!selectedStudentDebts ? (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs md:text-sm">Student ism/familiyasini qidiring</Label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 md:h-4 md:w-4 text-gray-400" />
                      <Input
                        placeholder="Ism yoki familiya bilan qidirish..."
                        value={studentSearch}
                        onChange={e => setStudentSearch(e.target.value)}
                        className="pl-9 h-9 text-sm"
                      />
                    </div>
                  </div>

                  <div className="max-h-72 overflow-y-auto border rounded-lg divide-y">
                    {students.length === 0 && studentSearch ? (
                      <div className="p-4 md:p-6 text-center text-gray-400 text-sm">Student topilmadi</div>
                    ) : students.length === 0 ? (
                      <div className="p-4 md:p-6 text-center text-gray-400 text-sm">Yuklanmoqda...</div>
                    ) : students.map(s => (
                      <div
                        key={s.id}
                        onClick={() => handleSelectStudent(String(s.id))}
                        className="p-2.5 md:p-3 hover:bg-blue-50 cursor-pointer flex justify-between items-center"
                      >
                        <div>
                          <p className="font-medium text-gray-900 text-sm">{s.first_name} {s.last_name}</p>
                          <p className="text-[10px] md:text-xs text-gray-500">{s.phone_number || '-'}</p>
                        </div>
                        <ChevronRight className="h-3.5 w-3.5 md:h-4 md:w-4 text-gray-400" />
                      </div>
                    ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3 md:space-y-4">
                <div className="grid grid-cols-2 gap-2 md:gap-4">
                  <div className="bg-red-50 p-2 md:p-3 rounded-lg border border-red-200">
                    <p className="text-[10px] md:text-xs text-red-600">Jami qarzdorlik</p>
                    <p className="text-lg md:text-2xl font-bold text-red-700">{formatSum(selectedStudentDebts.total_debt)} so'm</p>
                  </div>
                  <div className="bg-green-50 p-2 md:p-3 rounded-lg border border-green-200">
                    <p className="text-[10px] md:text-xs text-green-600">To'lagan summa</p>
                    <p className="text-lg md:text-2xl font-bold text-green-700">{formatSum(selectedStudentDebts.paid_total)} so'm</p>
                  </div>
                </div>

                {selectedStudentDebts.debts && selectedStudentDebts.debts.length > 0 && (
                    <div className="space-y-1.5 md:space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="font-medium text-gray-900 text-xs md:text-sm">Qarzdorliklar</h3>
                      {selectedDebtIds.size > 0 && (
                        <Button size="sm" onClick={() => {
                          const sum = selectedStudentDebts.debts
                            .filter((d: any) => selectedDebtIds.has(`${d.month}-${d.year}-${d.group_id}`))
                            .reduce((acc: number, d: any) => acc + Number(d.amount), 0);
                          setMultiPayAmount(String(sum));
                          setShowMultiPayModal(true);
                        }} className="h-7 text-[10px]">
                          {selectedDebtIds.size} ta to'lash
                        </Button>
                      )}
                    </div>
                    <div className="space-y-1 md:space-y-2 max-h-36 md:max-h-48 overflow-y-auto border rounded-lg p-1.5 md:p-2">
                      {selectedStudentDebts.debts.map((debt: any) => {
                        const debtKey = `${debt.month}-${debt.year}-${debt.group_id}`;
                        const isSelected = selectedDebtIds.has(debtKey);
                        return (
                        <div
                          key={debtKey}
                          onClick={() => toggleDebtSelection(debtKey)}
                          className={`p-2 md:p-3 rounded-lg border-2 cursor-pointer transition ${
                            isSelected
                              ? 'border-blue-500 bg-blue-50'
                              : 'border-gray-200 hover:border-gray-300'
                          }`}
                        >
                          <div className="flex items-start gap-2 pointer-events-none">
                            <input type="checkbox" checked={isSelected}
                              readOnly
                              className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 pointer-events-none"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex justify-between items-start gap-2">
                                <div className="min-w-0">
                                  <p className="font-medium text-gray-900 text-xs md:text-sm">
                                    {debt.month_name} {debt.year} - {debt.group_name}
                                  </p>
                                  <p className="text-[10px] md:text-xs text-gray-500">
                                    {debt.is_auto_generated ? 'Avtomatik' : 'To\'lov qo\'shilgan'}
                                  </p>
                                </div>
                                <p className="font-bold text-red-600 text-xs md:text-sm shrink-0">{formatSum(debt.amount)} so'm</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      )})}
                    </div>
                  </div>
                )}

                {selectedStudentDebts.paid_payments && selectedStudentDebts.paid_payments.length > 0 && (
                  <div className="space-y-1.5 md:space-y-2">
                    <h3 className="font-medium text-gray-900 text-xs md:text-sm">To'langan oylar</h3>
                    <div className="space-y-1 md:space-y-1.5 max-h-32 md:max-h-40 overflow-y-auto border rounded-lg p-1.5 md:p-2 bg-green-50">
                      {selectedStudentDebts.paid_payments.map((payment: any) => (
                        <div key={payment.id} className="p-1.5 md:p-2 rounded bg-white border border-green-200">
                          <div className="flex justify-between items-start gap-2">
                            <div className="min-w-0">
                              <p className="font-medium text-gray-900 text-xs md:text-sm">{payment.month_name} {payment.year}</p>
                              <p className="text-[10px] md:text-xs text-gray-500">{payment.group_name}</p>
                            </div>
                            <p className="font-bold text-green-600 text-xs md:text-sm shrink-0">{formatSum(payment.amount)} so'm</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedStudentDebts.orphaned_payments && selectedStudentDebts.orphaned_payments.length > 0 && (
                  <div className="space-y-1 md:space-y-2 mt-2 md:mt-3 pt-2 md:pt-3 border-t border-gray-200">
                    <h3 className="font-medium text-gray-400 text-[10px] md:text-sm">Guruhi o'chirilgan to'lovlar</h3>
                    <div className="max-h-24 md:max-h-32 overflow-y-auto space-y-0.5 md:space-y-1">
                      {selectedStudentDebts.orphaned_payments.map((p: any) => (
                        <div key={p.id} className="p-1.5 md:p-2 rounded bg-gray-50 border border-gray-200">
                          <div className="flex justify-between gap-2">
                            <span className="text-gray-600 text-xs">{p.month_name} {p.year}</span>
                            <span className={`text-xs font-medium ${p.status === 'paid' ? 'text-green-600' : 'text-red-600'}`}>
                              {formatSum(p.amount)} so'm
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-2 md:pt-3 border-t border-gray-200">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowNewPayment(!showNewPayment)}
                    className="w-full text-blue-600 border-blue-300 hover:bg-blue-50 h-8 text-xs"
                  >
                    <Plus className="h-3 w-3 mr-1.5" />
                    {showNewPayment ? 'Yopish' : 'Yangi to\'lov qo\'shish (avans)'}
                  </Button>

                  {showNewPayment && (
                    <div className="mt-2 md:mt-3 p-3 md:p-4 bg-purple-50 rounded-lg border border-purple-200 space-y-2 md:space-y-3">
                      <div className="grid grid-cols-2 gap-2 md:gap-3">
                        <div className="space-y-1">
                          <Label className="text-[10px] md:text-xs">Oy</Label>
                          <Select value={newPaymentMonth} onValueChange={setNewPaymentMonth}>
                            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {monthNames.map((name, i) => (
                                <SelectItem key={i + 1} value={String(i + 1)} className="text-xs">{name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] md:text-xs">Yil</Label>
                          <Select value={newPaymentYear} onValueChange={setNewPaymentYear}>
                            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {[2024, 2025, 2026, 2027].map(y => (
                                <SelectItem key={y} value={String(y)} className="text-xs">{y}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] md:text-xs">Guruh</Label>
                        <Select value={String(newPaymentGroupId)} onValueChange={v => setNewPaymentGroupId(Number(v))}>
                          <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Guruhni tanlang" /></SelectTrigger>
                          <SelectContent>
                            {(selectedStudentDebts?.student_groups || []).map((g: any) => (
                              <SelectItem key={g.id} value={String(g.id)} className="text-xs">{g.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] md:text-xs">Summa (so'm)</Label>
                        <Input
                          type="number"
                          value={newPaymentAmount}
                          onChange={e => setNewPaymentAmount(e.target.value)}
                          placeholder="To'lov summasini kiriting"
                          className="h-8 text-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] md:text-xs">To'lov turi</Label>
                        <Select value={newPaymentType} onValueChange={v => setNewPaymentType(v)}>
                          <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="naqt" className="text-xs">Naqd</SelectItem>
                            <SelectItem value="karta" className="text-xs">Karta</SelectItem>
                            <SelectItem value="click" className="text-xs">Click</SelectItem>
                            <SelectItem value="yarim_naqt_yarim_karta" className="text-xs">Yarim naqd/karta</SelectItem>
                          </SelectContent>
                        </Select>
                        {newPaymentType === 'yarim_naqt_yarim_karta' && (
                          <div className="grid grid-cols-2 gap-2 mt-1">
                            <div>
                              <Label className="text-[10px] text-gray-500">Naqd qismi (so'm)</Label>
                              <Input
                                type="number"
                                value={newCashAmount}
                                onChange={e => setNewCashAmount(e.target.value)}
                                placeholder="Naqd summa"
                                className="h-8 text-sm"
                              />
                            </div>
                            <div>
                              <Label className="text-[10px] text-gray-500">Karta qismi (so'm)</Label>
                              <Input
                                type="number"
                                value={newCardAmount}
                                onChange={e => setNewCardAmount(e.target.value)}
                                placeholder="Karta summa"
                                className="h-8 text-sm"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] md:text-xs">To'lov sanasi</Label>
                        <Input
                          type="date"
                          value={paidAt}
                          onChange={e => setPaidAt(e.target.value)}
                          className="h-8 text-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] md:text-xs">Izoh (ixtiyoriy)</Label>
                        <Input
                          placeholder="To'lov haqida izoh..."
                          value={newPaymentNote}
                          onChange={e => setNewPaymentNote(e.target.value)}
                          className="h-8 text-sm"
                        />
                      </div>
                      <Button
                        onClick={handleSubmitNewPayment}
                        disabled={submittingNewPayment}
                        className="w-full bg-purple-600 hover:bg-purple-700 text-white h-8 text-xs"
                      >
                        {submittingNewPayment ? (
                          <><Loader2 className="h-3 w-3 mr-1.5 animate-spin" /> Yaratilmoqda...</>
                        ) : (
                          <><Plus className="h-3 w-3 mr-1.5" /> Yangi to'lov yaratish</>
                        )}
                      </Button>
                    </div>
                  )}
                </div>

                {selectedDebtIds.size > 0 && (() => {
                  const selDebts = selectedStudentDebts?.debts.filter((d: any) =>
                    selectedDebtIds.has(`${d.month}-${d.year}-${d.group_id}`)
                  ) || [];
                  return (
                  <div className="bg-blue-50 p-3 md:p-4 rounded-lg border border-blue-200 space-y-2 md:space-y-3">
                    <p className="text-xs md:text-sm font-medium text-blue-800">
                      Tanlangan: {selDebts.length} ta | Jami: {formatSum(selDebts.reduce((s: number, d: any) => s + Number(d.amount), 0))} so'm
                    </p>
                    <div className="space-y-1">
                      <Label className="text-xs">To'lov summas (so'm)</Label>
                      <Input
                        type="number"
                        value={paymentAmount}
                        onChange={e => setPaymentAmount(e.target.value)}
                        className="text-base md:text-lg font-bold h-9"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">To'lov turi</Label>
                      <Select value={paymentType} onValueChange={v => setPaymentType(v)}>
                        <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="naqt" className="text-xs">Naqd</SelectItem>
                          <SelectItem value="karta" className="text-xs">Karta</SelectItem>
                          <SelectItem value="click" className="text-xs">Click</SelectItem>
                          <SelectItem value="yarim_naqt_yarim_karta" className="text-xs">Yarim naqd/karta</SelectItem>
                        </SelectContent>
                      </Select>
                      {paymentType === 'yarim_naqt_yarim_karta' && (
                        <div className="grid grid-cols-2 gap-2 mt-1">
                          <div>
                            <Label className="text-[10px] text-gray-500">Naqd qismi (so'm)</Label>
                            <Input
                              type="number"
                              value={cashAmount}
                              onChange={e => setCashAmount(e.target.value)}
                              placeholder="Naqd summa"
                              className="h-8 text-sm"
                            />
                          </div>
                          <div>
                            <Label className="text-[10px] text-gray-500">Karta qismi (so'm)</Label>
                            <Input
                              type="number"
                              value={cardAmount}
                              onChange={e => setCardAmount(e.target.value)}
                              placeholder="Karta summa"
                              className="h-8 text-sm"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">To'lov sanasi</Label>
                      <Input
                        type="date"
                        value={paidAt}
                        onChange={e => setPaidAt(e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Izoh (ixtiyoriy)</Label>
                      <Input
                        placeholder="To'lov haqida izoh..."
                        value={paymentNote}
                        onChange={e => setPaymentNote(e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>
                  </div>
                )})()}

                <div className="flex gap-1.5 md:gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedStudentDebts(null);
                      setSelectedPaymentId(null);
                      setSelectedDebtIds(new Set());
                    }}
                    className="flex-1 text-xs h-8"
                  >
                    Boshqa student
                  </Button>
                  <Button
                    onClick={() => setShowCreateModal(false)}
                    variant="outline"
                    size="sm"
                    className="flex-1 text-xs h-8"
                  >
                    Bekor qilish
                  </Button>
                  {selectedDebtIds.size > 0 && (
                    <Button
                      onClick={handlePaySelectedDebts}
                      size="sm"
                      className="flex-1  text-xs h-8"
                    >
                      <CheckCircle className="h-3 w-3 mr-1" />
                      To'lovni qabul qilish
                    </Button>
                  )}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Multi-debt Payment Modal */}
        <Dialog open={showMultiPayModal} onOpenChange={setShowMultiPayModal}>
          <DialogContent className="bg-white max-w-md">
            <DialogHeader>
              <DialogTitle className="text-sm flex items-center gap-2">
                <Wallet className="h-4 w-4 text-blue-600" /> Bir nechta qarzdorlikni to'lash
              </DialogTitle>
              <DialogDescription className="text-xs">
                {selectedStudentDebts?.student?.first_name} {selectedStudentDebts?.student?.last_name} - {selectedDebtIds.size} ta qarzdorlik
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
                <p className="text-xs font-medium text-blue-700 mb-1.5">Tanlangan qarzdorliklar:</p>
                <div className="space-y-1">
                  {selectedStudentDebts?.debts.filter((d: any) =>
                    selectedDebtIds.has(`${d.month}-${d.year}-${d.group_id}`)
                  ).map((d: any) => (
                    <div key={`${d.month}-${d.year}-${d.group_id}`} className="flex justify-between items-center text-[11px]">
                      <span className="text-blue-600">• {d.month_name} {d.year} - {d.group_name}</span>
                      <span className="font-medium text-blue-700">{formatSum(d.amount)} so'm</span>
                    </div>
                  ))}
                </div>
                <div className="mt-2 pt-2 border-t border-blue-200 flex justify-between items-center">
                  <span className="text-xs font-bold text-blue-800">Jami:</span>
                  <span className="text-sm font-bold text-blue-800">
                    {formatSum(
                      (selectedStudentDebts?.debts.filter((d: any) =>
                        selectedDebtIds.has(`${d.month}-${d.year}-${d.group_id}`)
                      ) || []).reduce((s: number, d: any) => s + Number(d.amount), 0)
                    )} so'm
                  </span>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">To'lov summasi (so'm)</Label>
                <Input
                  type="number"
                  value={multiPayAmount}
                  onChange={e => setMultiPayAmount(e.target.value)}
                  placeholder="Umumiy to'lov summasini kiriting"
                  className="h-9 text-sm font-bold"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">To'lov turi</Label>
                <Select value={multiPayType} onValueChange={v => { setMultiPayType(v); if (v !== 'boshqa') setMultiPayCustomType(''); }}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="naqt" className="text-xs">Naqd</SelectItem>
                    <SelectItem value="karta" className="text-xs">Karta</SelectItem>
                    <SelectItem value="click" className="text-xs">Click</SelectItem>
                    <SelectItem value="boshqa" className="text-xs">Boshqa</SelectItem>
                  </SelectContent>
                </Select>
                {multiPayType === 'boshqa' && (
                  <Input
                    value={multiPayCustomType}
                    onChange={e => setMultiPayCustomType(e.target.value)}
                    placeholder="To'lov turini yozing..."
                    className="h-8 text-sm mt-1"
                  />
                )}
              </div>
              <div className="space-y-1">
                <Label className="text-xs">To'lov sanasi</Label>
                <Input
                  type="date"
                  value={paidAt}
                  onChange={e => setPaidAt(e.target.value)}
                  className="h-8 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Izoh (ixtiyoriy)</Label>
                <Input
                  placeholder="To'lov haqida izoh..."
                  value={multiPayNote}
                  onChange={e => setMultiPayNote(e.target.value)}
                  className="h-8 text-sm"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setShowMultiPayModal(false)} className="h-8 text-xs">
                Bekor qilish
              </Button>
              <Button size="sm" onClick={handleMultiPay} className="h-8 text-xs ">
                <CheckCircle className="h-3 w-3 mr-1" /> To'lovni qabul qilish
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Multi-debt Confirmation Dialog */}
        <Dialog open={showMultiPayConfirm} onOpenChange={setShowMultiPayConfirm}>
          <DialogContent className="bg-white max-w-md">
            <DialogHeader>
              <DialogTitle className="text-sm flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-600" /> To'lovni tasdiqlash
              </DialogTitle>
              <DialogDescription className="text-xs">
                Quyidagi ma'lumotlarni tekshiring va tasdiqlang
              </DialogDescription>
            </DialogHeader>
            {(() => {
              const isMultiPay = !!multiPayAmount;
              const confirmAmount = isMultiPay ? multiPayAmount : paymentAmount;
              const confirmType = isMultiPay ? (multiPayType === 'boshqa' ? multiPayCustomType : multiPayType) : paymentType;
              const confirmNote = isMultiPay ? multiPayNote : paymentNote;
              const confirmHandler = isMultiPay ? handleMultiPayConfirm : handlePaySelectedDebtsConfirm;
              return (<>
              <div className="space-y-3 py-2">
              <div className="bg-gray-50 rounded-lg p-3 space-y-2 border">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <p className="text-[10px] text-gray-500">Student</p>
                    <p className="font-medium text-gray-900">
                      {selectedStudentDebts?.student?.first_name} {selectedStudentDebts?.student?.last_name}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-gray-500">Telefon</p>
                    <p className="font-medium text-gray-900">{selectedStudentDebts?.student?.phone_number || '-'}</p>
                  </div>
                </div>
                <div className="border-t pt-2">
                  <p className="text-[10px] text-gray-500 mb-1">To'lanadigan qarzdorliklar</p>
                  <div className="space-y-0.5">
                    {selectedStudentDebts?.debts.filter((d: any) =>
                      selectedDebtIds.has(`${d.month}-${d.year}-${d.group_id}`)
                    ).map((d: any) => (
                      <div key={`${d.month}-${d.year}-${d.group_id}`} className="flex justify-between text-xs">
                        <span className="text-gray-700">{d.month_name} {d.year} - {d.group_name}</span>
                        <span className="font-medium text-red-600">{formatSum(d.amount)} so'm</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between text-sm font-bold mt-2 pt-2 border-t border-gray-200">
                    <span>Jami summa:</span>
                    <span className="text-green-600">{formatSum(Number(confirmAmount))} so'm</span>
                  </div>
                </div>
                <div className="border-t pt-2 grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <p className="text-[10px] text-gray-500">To'lov turi</p>
                    <p className="font-medium text-gray-900">
                      {confirmType === 'naqt' ? 'Naqd' : confirmType === 'karta' ? 'Karta' : confirmType === 'click' ? 'Click' : confirmType === 'yarim_naqt_yarim_karta' ? 'Yarim naqd/karta' : confirmType || 'Naqd'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-gray-500">Har biriga</p>
                    <p className="font-medium text-gray-900">
                      {formatSum(Math.round(Number(confirmAmount) / Math.max(1, selectedDebtIds.size)))} so'm
                    </p>
                  </div>
                </div>
                {isMultiPay && multiPayType === 'boshqa' && multiPayCustomType && (
                  <div className="border-t pt-2">
                    <p className="text-[10px] text-gray-500">Maxsus to'lov turi</p>
                    <p className="text-sm text-gray-700">{multiPayCustomType}</p>
                  </div>
                )}
                {confirmNote && (
                  <div className="border-t pt-2">
                    <p className="text-[10px] text-gray-500">Izoh</p>
                    <p className="text-sm text-gray-700">{confirmNote}</p>
                  </div>
                )}
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowMultiPayConfirm(false)} className="h-8 text-xs">
                Bekor qilish
              </Button>
              <Button size="sm" onClick={confirmHandler} disabled={multiPayLoading} className="h-8 text-xs ">
                {multiPayLoading ? (
                  <><Loader2 className="h-3 w-3 mr-1 animate-spin" /> To'lanmoqda...</>
                ) : (
                  <><CheckCircle className="h-3 w-3 mr-1" /> Tasdiqlash</>
                )}
              </Button>
            </DialogFooter>
            </>);
            })()}
          </DialogContent>
        </Dialog>

        {/* Note Edit Dialog */}
        <Dialog open={noteDialog !== null} onOpenChange={(open) => { if (!open) setNoteDialog(null); }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>To'lov izohini tahrirlash</DialogTitle>
              <DialogDescription />
            </DialogHeader>
            <div className="space-y-3 py-2">
              <textarea
                className="w-full min-h-[80px] p-2 border border-gray-200 rounded-lg text-sm resize-y focus:outline-none focus:ring-2 focus:ring-blue-200"
                value={noteDialog?.note || ''}
                onChange={(e) => setNoteDialog(prev => prev ? { ...prev, note: e.target.value } : null)}
                placeholder="To'lov haqida izoh..."
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => setNoteDialog(null)} className="h-8 text-xs">
                  Bekor qilish
                </Button>
                <Button size="sm" onClick={async () => {
                  if (!noteDialog) return;
                  try {
                    await paymentsApi.update(noteDialog.paymentId, { note: noteDialog.note || '' });
                    toast.success("Izoh saqlandi");
                    setNoteDialog(null);
                    loadData();
                  } catch { toast.error("Xatolik"); }
                }} className="h-8 text-xs">
                  Saqlash
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
