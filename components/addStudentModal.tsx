'use client';

import { useEffect, useState } from 'react';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchField, Avatar, Chip, Meta, EmptyState, formatPhoneUz } from '@/components/kit';
import {
  CalendarDays, ChevronDown, Loader2, Mail, Phone, Plus, UserPlus, Users, X,
} from 'lucide-react';
import { studentsApi, type Student } from '@/services/studentApi';
import { groupStudentsApi } from '@/services/groupStudentApi';
import { cn } from '@/lib/utils';
import toast from 'react-hot-toast';
import { studentPhoto } from '@/lib/photos';

interface AddStudentsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groupId: number;
  groupName: string;
  onSuccess?: () => void;
}

function tashkentToday() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .replace(/[’'`´"]/g, '')
    .trim();
}

export default function AddStudentsModal({
  open,
  onOpenChange,
  groupId,
  groupName,
  onSuccess,
}: AddStudentsModalProps) {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStudents, setSelectedStudents] = useState<Set<string>>(new Set());
  const [joinDate, setJoinDate] = useState(() => tashkentToday());

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newFirstName, setNewFirstName] = useState('');
  const [newLastName, setNewLastName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPassword, setNewPassword] = useState('123456');
  const [creatingStudent, setCreatingStudent] = useState(false);

  useEffect(() => {
    if (open) {
      void fetchAllStudents();
      setJoinDate(tashkentToday());
    } else {
      setSelectedStudents(new Set());
      setSearchTerm('');
      setJoinDate(tashkentToday());
      setShowCreateForm(false);
      setNewFirstName('');
      setNewLastName('');
      setNewPhone('');
      setNewPassword('123456');
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const fetchAllStudents = async () => {
    try {
      setLoading(true);
      const response = await studentsApi.getAll({ limit: 10000 });
      setStudents(Array.isArray(response?.data) ? response.data : []);
    } catch {
      toast.error('Studentlarni yuklashda xatolik');
    } finally {
      setLoading(false);
    }
  };

  const filteredStudents = students.filter((student) => {
    if (!searchTerm.trim()) return true;

    const search = normalizeText(searchTerm);
    const firstName = normalizeText(student.first_name || '');
    const lastName = normalizeText(student.last_name || '');
    const fullName = `${firstName} ${lastName}`;
    const reversedName = `${lastName} ${firstName}`;
    const email = (student.email || '').toLowerCase();
    const phone = (student.phone_number || '').replace(/\D/g, '');

    const searchDigits = search.replace(/\D/g, '');
    const searchWords = search.split(/\s+/).filter(Boolean);

    if (fullName.includes(search) || reversedName.includes(search)) return true;

    if (searchWords.length >= 2) {
      const allWordsMatch = searchWords.every((word) => firstName.includes(word) || lastName.includes(word));
      if (allWordsMatch) return true;

      const firstWord = searchWords[0];
      const restWords = searchWords.slice(1).join(' ');
      if (
        (firstName.startsWith(firstWord) && lastName.includes(restWords)) ||
        (lastName.startsWith(firstWord) && firstName.includes(restWords))
      ) {
        return true;
      }
    }

    if (searchWords.length === 1) {
      const word = searchWords[0];
      if (firstName.startsWith(word) || lastName.startsWith(word)) return true;
      if (firstName.includes(word) || lastName.includes(word)) return true;
    }

    if (searchDigits && phone.includes(searchDigits)) return true;
    if (email.includes(search)) return true;

    return false;
  });

  const allFilteredSelected = filteredStudents.length > 0 && filteredStudents.every((s) => selectedStudents.has(s.id));

  const toggleStudent = (studentId: string) => {
    setSelectedStudents((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const toggleAll = () => {
    setSelectedStudents((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) filteredStudents.forEach((s) => next.delete(s.id));
      else filteredStudents.forEach((s) => next.add(s.id));
      return next;
    });
  };

  const handleAddStudents = async () => {
    if (selectedStudents.size === 0) {
      toast.error('Hech qanday student tanlanmagan');
      return;
    }
    if (!joinDate) {
      toast.error("Qo'shilgan sanani kiriting");
      return;
    }
    try {
      setSubmitting(true);
      const studentIds = Array.from(selectedStudents).map((id) => Number(id));
      await groupStudentsApi.bulkAddStudents(groupId, {
        student_ids: studentIds,
        joined_date: joinDate,
      });
      toast.success(`${selectedStudents.size} ta student guruhga qo'shildi`);
      setSelectedStudents(new Set());
      onOpenChange(false);
      if (onSuccess) onSuccess();
    } catch (error) {
      const msg = (error as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message
        || (error as { message?: string })?.message
        || "Studentlarni qo'shishda xatolik";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateAndAdd = async () => {
    if (!newFirstName.trim() || !newLastName.trim()) {
      toast.error('Ism va familiya majburiy');
      return;
    }
    if (!joinDate) {
      toast.error("Qo'shilgan sanani kiriting");
      return;
    }
    try {
      setCreatingStudent(true);
      const newStudent = await studentsApi.create({
        first_name: newFirstName.trim(),
        last_name: newLastName.trim(),
        phone_number: newPhone.trim() || undefined,
        password: newPassword,
        age: 0,
      });
      await groupStudentsApi.bulkAddStudents(groupId, {
        student_ids: [Number(newStudent.id)],
        joined_date: joinDate,
      });
      toast.success(`${newFirstName.trim()} ${newLastName.trim()} yaratildi va guruhga qo'shildi`);
      setShowCreateForm(false);
      setNewFirstName('');
      setNewLastName('');
      setNewPhone('');
      setNewPassword('123456');
      onOpenChange(false);
      if (onSuccess) onSuccess();
    } catch (error) {
      const msg = (error as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message
        || (error as { message?: string })?.message
        || 'Xatolik';
      toast.error(msg);
    } finally {
      setCreatingStudent(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-[var(--border)] px-5 pb-4 pt-5 pr-12 md:px-6">
          <DialogTitle className="flex items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[color-mix(in_oklab,var(--accent)_12%,transparent)] text-[var(--accent-ink)]">
              <UserPlus className="size-4" />
            </span>
            Guruhga studentlarni qo'shish
          </DialogTitle>
          <DialogDescription>
            Guruh: <span className="font-medium text-[var(--foreground)]">{groupName}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3.5 px-5 py-4 md:px-6">
          <div>
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              aria-expanded={showCreateForm}
              className="flex w-full items-center justify-between gap-3 rounded-[12px] border border-dashed border-[var(--border-strong)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--foreground)] transition-colors hover:border-[var(--accent)] hover:bg-[color-mix(in_oklab,var(--accent)_4%,transparent)]"
            >
              <span className="flex items-center gap-2">
                <Plus className="size-4 text-[var(--accent-ink)]" />
                Yangi student yaratish
              </span>
              <ChevronDown className={cn('size-4 text-[var(--muted-foreground)] transition-transform duration-200', showCreateForm && 'rotate-180')} />
            </button>

            {showCreateForm && (
              <div className="mt-2.5 rounded-[14px] border border-[var(--border)] bg-[color-mix(in_oklab,var(--foreground)_2.5%,transparent)] p-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="new-first-name" className="text-[12.5px]">Ism *</Label>
                    <Input
                      id="new-first-name"
                      value={newFirstName}
                      onChange={(e) => setNewFirstName(e.target.value)}
                      placeholder="Ism"
                      className="mt-1.5 h-9 text-[13px]"
                    />
                  </div>
                  <div>
                    <Label htmlFor="new-last-name" className="text-[12.5px]">Familiya *</Label>
                    <Input
                      id="new-last-name"
                      value={newLastName}
                      onChange={(e) => setNewLastName(e.target.value)}
                      placeholder="Familiya"
                      className="mt-1.5 h-9 text-[13px]"
                    />
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="new-phone" className="text-[12.5px]">Telefon</Label>
                    <Input
                      id="new-phone"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="+998901234567"
                      className="mt-1.5 h-9 text-[13px]"
                    />
                  </div>
                  <div>
                    <Label htmlFor="new-password" className="text-[12.5px]">Parol</Label>
                    <Input
                      id="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="123456"
                      className="mt-1.5 h-9 text-[13px]"
                    />
                  </div>
                </div>
                <div className="mt-3 flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowCreateForm(false)}
                    disabled={creatingStudent}
                    className="h-8 rounded-[10px] px-3 text-[12.5px]"
                  >
                    Bekor qilish
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => void handleCreateAndAdd()}
                    disabled={creatingStudent || !newFirstName.trim() || !newLastName.trim()}
                    className="h-8 rounded-[10px] px-3 text-[12.5px]"
                  >
                    {creatingStudent ? <Loader2 className="animate-spin" /> : <UserPlus />}
                    Yaratish va qo'shish
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <SearchField
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Ism, familiya, email yoki telefon…"
              className="h-10 flex-1"
            />
            <Label className="flex h-10 shrink-0 items-center gap-2 rounded-[12px] border border-[var(--border-strong)] bg-[color-mix(in_oklab,var(--card)_88%,transparent)] px-3 text-[12.5px] font-medium text-[var(--muted-foreground)]">
              <CalendarDays className="size-4 text-[var(--faint)]" />
              <span className="whitespace-nowrap">Qo'shilgan sana</span>
              <input
                type="date"
                value={joinDate}
                onChange={(e) => setJoinDate(e.target.value)}
                aria-label="Qo'shilgan sana"
                className="h-7 w-[126px] bg-transparent px-1 text-[12.5px] tabular text-[var(--foreground)] outline-none"
              />
            </Label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-[var(--foreground)]">
              <input
                type="checkbox"
                checked={allFilteredSelected}
                onChange={toggleAll}
                disabled={filteredStudents.length === 0}
                className="size-4 cursor-pointer rounded border-[var(--border-strong)] accent-[var(--accent)] disabled:cursor-not-allowed"
              />
              Hammasini tanlash
              <span className="tabular font-normal text-[var(--faint)]">({filteredStudents.length})</span>
            </label>
            <Chip tone={selectedStudents.size > 0 ? 'accent' : 'neutral'} icon={Users}>
              Tanlangan: {selectedStudents.size}
            </Chip>
          </div>

          <div className="max-h-[360px] overflow-y-auto rounded-[14px] border border-[var(--border)]">
            {loading ? (
              <div className="flex items-center justify-center gap-2.5 py-16 text-[13.5px] text-[var(--muted-foreground)]">
                <Loader2 className="size-4 animate-spin" /> Studentlar yuklanmoqda…
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <span className="kit-empty-mark mx-auto grid size-12 place-items-center rounded-[16px] text-[var(--accent)]">
                  <Users className="size-5" />
                </span>
                <p className="mt-3 text-[14px] font-semibold text-[var(--foreground)]">Studentlar topilmadi</p>
                <p className="mt-1 text-[12.5px] text-[var(--muted-foreground)]">
                  {searchTerm.trim() ? "Qidiruv bo'yicha hech narsa topilmadi." : "Hozircha studentlar mavjud emas."}
                </p>
                {searchTerm && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSearchTerm('')}
                    className="mt-4 h-8 rounded-[10px] px-3 text-[12.5px]"
                  >
                    <X /> Qidiruvni tozalash
                  </Button>
                )}
              </div>
            ) : (
              filteredStudents.map((student) => {
                const selected = selectedStudents.has(student.id);
                const activeGroups = (student.group_students || []).filter((gs) => !gs.left_date);
                return (
                  <label
                    key={student.id}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 border-b border-[var(--border)] px-3 py-2.5 transition-colors last:border-b-0',
                      selected
                        ? 'bg-[color-mix(in_oklab,var(--accent)_7%,transparent)]'
                        : 'hover:bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)]',
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleStudent(student.id)}
                      className="mt-2 size-4 shrink-0 cursor-pointer accent-[var(--accent)]"
                    />
                    <Avatar
                      src={studentPhoto(student.photo)}
                      first={student.first_name}
                      last={student.last_name}
                      seed={student.id}
                      size={36}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-semibold tracking-[-0.005em] text-[var(--foreground)]">
                        {student.first_name} {student.last_name}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                        {student.phone_number && (
                          <Meta icon={Phone}>{formatPhoneUz(student.phone_number)}</Meta>
                        )}
                        {student.email && (
                          <Meta icon={Mail}>{student.email}</Meta>
                        )}
                        {!student.phone_number && !student.email && (
                          <span className="text-[12px] text-[var(--faint)]">Kontakt kiritilmagan</span>
                        )}
                      </div>
                      {activeGroups.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {activeGroups.map((gs) => (
                            <Chip key={gs.id} tone="neutral">
                              {gs.group?.name || "Noma'lum guruh"}
                            </Chip>
                          ))}
                        </div>
                      )}
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </div>

        <DialogFooter className="border-t border-[var(--border)] bg-[color-mix(in_oklab,var(--foreground)_2%,transparent)] px-5 py-3.5 md:px-6">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting || creatingStudent}
            className="h-10"
          >
            Bekor qilish
          </Button>
          <Button
            onClick={() => void handleAddStudents()}
            disabled={selectedStudents.size === 0 || submitting || creatingStudent}
            className="h-10"
          >
            {submitting ? <Loader2 className="animate-spin" /> : <UserPlus />}
            {selectedStudents.size > 0 ? `${selectedStudents.size} ta student qo'shish` : "Studentlarni qo'shish"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
