'use client';

import { useCallback, useEffect, useState } from 'react';
import Layout from '@/components/Layout';
import toast from 'react-hot-toast';
import {
  Building2, Plus, MapPin, Phone, Pencil, Trash2, Star, Users, GraduationCap, School, Wallet, ArrowRight, Loader2, AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PageShell, PageHeader, Stats, EmptyState, PageLoader, Chip, IconButton, formatSum } from '@/components/kit';
import { branchesApi, type BranchSummaryRow } from '@/services/branchesApi';
import { refreshBranches } from '@/components/shell/BranchSwitcher';
import { switchBranch, useBranch, type Branch } from '@/lib/branch';

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const COUNT_LABEL: Record<string, string> = {
  students: 'oʻquvchi', teachers: 'oʻqituvchi', groups: 'guruh', rooms: 'xona', payments: 'toʻlov', expenses: 'xarajat', leads: 'lid', admin: 'admin',
};

type Form = { id?: number; name: string; location: string; phone: string };
const EMPTY: Form = { name: '', location: '', phone: '' };

export default function BranchesPage() {
  const b = useBranch();
  const [rows, setRows] = useState<Branch[] | null>(null);
  const [summary, setSummary] = useState<BranchSummaryRow[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [del, setDel] = useState<{ branch: Branch; counts?: Record<string, number>; moveTo?: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const now = new Date();

  const load = useCallback(async () => {
    try {
      const [list, sum] = await Promise.all([
        branchesApi.list(),
        branchesApi.summary(now.getMonth() + 1, now.getFullYear()).catch(() => null),
      ]);
      setRows(list);
      setSummary((sum?.branches || []).map((r) => ({ ...r, id: Number(r.id) })));
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Filiallarni yuklab boʻlmadi');
      setRows([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const after = async () => {
    await Promise.all([load(), refreshBranches()]);
  };

  const save = async () => {
    if (!form) return;
    if (!form.name.trim()) return toast.error('Filial nomini kiriting');
    setSaving(true);
    try {
      const dto = { name: form.name.trim(), location: form.location.trim() || null, phone: form.phone.trim() || null };
      if (form.id) await branchesApi.update(form.id, dto);
      else await branchesApi.create(dto);
      toast.success(form.id ? 'Filial yangilandi' : 'Filial qoʻshildi');
      setForm(null);
      await after();
    } catch (err) {
      const e = err as { message?: string; status?: number };
      toast.error(e?.message || 'Saqlab boʻlmadi');
    } finally {
      setSaving(false);
    }
  };

  const makeMain = async (x: Branch) => {
    try {
      await branchesApi.update(x.id, { is_main: true });
      toast.success(`${x.name} endi asosiy filial`);
      await after();
    } catch (err) {
      const e = err as { message?: string; status?: number };
      toast.error(e?.message || 'Xatolik');
    }
  };

  const remove = async () => {
    if (!del) return;
    setDeleting(true);
    try {
      await branchesApi.remove(del.branch.id, del.moveTo ? Number(del.moveTo) : undefined);
      toast.success('Filial oʻchirildi');
      if (b.currentId === del.branch.id) await switchBranch(null);
      setDel(null);
      await after();
    } catch (err) {
      const e = err as { message?: string; status?: number };
      if (e?.status === 409 && e?.message === 'FILIAL_BOSH_EMAS') {
        // Money records (payments, expenses, leads) still point at it: ask where they go.
        setDel((d) => (d ? { ...d, counts: { ...(d.counts || {}), payments: Math.max(1, Number(d.counts?.payments) || 0) } } : d));
      } else {
        toast.error(typeof e?.message === 'string' ? e.message : 'Oʻchirib boʻlmadi');
      }
    } finally {
      setDeleting(false);
    }
  };

  if (!rows) {
    return (
      <Layout>
        <PageLoader />
      </Layout>
    );
  }

  const sumOf = (id: number) => summary.find((s) => s.id === id);
  const totals = summary.reduce(
    (t, s) => ({ students: t.students + s.active_students, teachers: t.teachers + s.teachers, groups: t.groups + s.groups, revenue: t.revenue + s.revenue }),
    { students: 0, teachers: 0, groups: 0, revenue: 0 },
  );
  const others = del ? rows.filter((r) => r.id !== del.branch.id) : [];
  const usedCounts = del?.counts ? Object.entries(del.counts).filter(([, n]) => Number(n) > 0) : [];

  return (
    <Layout>
      <div className="w-full">
        <PageShell>
          <PageHeader
            title="Filiallar"
            count={rows.length}
            subtitle="Har bir oʻquvchi, oʻqituvchi, guruh va xona bitta filialga tegishli. Tepadagi tanlagich butun panelni shu filialga oʻtkazadi."
            actions={
              b.canManage ? (
                <Button size="sm" onClick={() => setForm({ ...EMPTY })}>
                  <Plus /> Filial qoʻshish
                </Button>
              ) : undefined
            }
          />

          {summary.length > 0 && (
            <Stats
              items={[
                { label: 'Faol oʻquvchilar', value: totals.students, icon: Users, tone: 'accent', hint: 'jami' },
                { label: 'Oʻqituvchilar', value: totals.teachers, icon: GraduationCap, tone: 'violet' },
                { label: 'Guruhlar', value: totals.groups, icon: School, tone: 'teal' },
                { label: `Tushum · ${MONTHS[now.getMonth()]}`, value: formatSum(totals.revenue), icon: Wallet, tone: 'ok', hint: "soʻm" },
              ]}
            />
          )}

          {rows.length === 0 ? (
            <EmptyState icon={Building2} title="Filiallar yoʻq" text="Birinchi filialni qoʻshing." />
          ) : (
            <div className="kit-rise grid gap-3 md:grid-cols-2 2xl:grid-cols-3" style={{ ['--i' as string]: 2 }}>
              {rows.map((x) => {
                const s = sumOf(x.id);
                const share = totals.revenue > 0 && s ? Math.round((s.revenue / totals.revenue) * 100) : null;
                const active = b.currentId === x.id;
                return (
                  <article
                    key={x.id}
                    className={`lg-surface flex flex-col rounded-[22px] p-4 md:p-5 ${active ? 'ring-2 ring-[var(--accent)]' : ''}`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-[var(--accent-soft)] text-[var(--accent)]">
                        <Building2 className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h2 className="truncate text-[16px] font-semibold tracking-[-0.012em]">{x.name}</h2>
                          {x.is_main && <Chip tone="accent" icon={Star}>Asosiy</Chip>}
                        </div>
                        <div className="mt-1 space-y-0.5 text-[12.5px] text-[var(--muted-foreground)]">
                          {x.location && (
                            <div className="flex items-center gap-1.5 truncate">
                              <MapPin className="size-3.5 shrink-0 text-[var(--faint)]" /> {x.location}
                            </div>
                          )}
                          {x.phone && (
                            <div className="tabular flex items-center gap-1.5">
                              <Phone className="size-3.5 shrink-0 text-[var(--faint)]" /> {x.phone}
                            </div>
                          )}
                          {!x.location && !x.phone && <span className="text-[var(--faint)]">Manzil kiritilmagan</span>}
                        </div>
                      </div>
                      {b.canManage && (
                        <div className="-mr-1 -mt-1 flex">
                          {!x.is_main && (
                            <IconButton label="Asosiy filial qilish" tone="accent" onClick={() => makeMain(x)}>
                              <Star />
                            </IconButton>
                          )}
                          <IconButton
                            label="Tahrirlash"
                            onClick={() => setForm({ id: x.id, name: x.name, location: x.location || '', phone: x.phone || '' })}
                          >
                            <Pencil />
                          </IconButton>
                          {rows.length > 1 && (
                            <IconButton
                              label="Oʻchirish"
                              tone="bad"
                              onClick={() =>
                                setDel({
                                  branch: x,
                                  counts: { students: x.students, teachers: x.teachers, groups: x.groups, rooms: x.rooms ?? 0, admin: x.admins ?? 0 },
                                })
                              }
                            >
                              <Trash2 />
                            </IconButton>
                          )}
                        </div>
                      )}
                    </div>

                    <dl className="mt-4 grid grid-cols-3 gap-2">
                      {[
                        ['Oʻquvchi', x.students],
                        ['Oʻqituvchi', x.teachers],
                        ['Guruh', x.groups],
                      ].map(([k, v]) => (
                        <div key={k as string} className="rounded-[14px] bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)] px-3 py-2.5">
                          <dt className="text-[11.5px] text-[var(--muted-foreground)]">{k}</dt>
                          <dd className="tabular mt-0.5 text-[19px] font-semibold leading-none">{v as number}</dd>
                        </div>
                      ))}
                    </dl>

                    {s && (
                      <div className="mt-3">
                        <div className="flex items-baseline justify-between text-[12.5px]">
                          <span className="text-[var(--muted-foreground)]">Tushum · {MONTHS[now.getMonth()]}</span>
                          <span className="tabular font-semibold">
                            {formatSum(s.revenue)} <span className="font-normal text-[var(--faint)]">soʻm</span>
                          </span>
                        </div>
                        {share != null && (
                          <div className="mt-1.5 h-[5px] overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]">
                            <div className="h-full rounded-full bg-[var(--ok)] transition-[width] duration-500" style={{ width: `${share}%` }} />
                          </div>
                        )}
                      </div>
                    )}

                    <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3">
                      <span className="text-[12px] text-[var(--faint)]">
                        {x.rooms ?? 0} xona · {x.admins ?? 0} admin
                      </span>
                      {active ? (
                        <span className="text-[12.5px] font-medium text-[var(--accent-ink)]">Hozir koʻrilmoqda</span>
                      ) : (
                        !b.locked && (
                          <Button variant="ghost" size="sm" onClick={() => switchBranch(x.id)}>
                            Shu filialga oʻtish <ArrowRight />
                          </Button>
                        )
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </PageShell>

        <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{form?.id ? 'Filialni tahrirlash' : 'Yangi filial'}</DialogTitle>
              <DialogDescription>Nom panelning tepasidagi tanlagichda va hisobotlarda koʻrinadi.</DialogDescription>
            </DialogHeader>
            {form && (
              <form
                className="space-y-3.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  save();
                }}
              >
                <div>
                  <Label htmlFor="b-name">Nomi</Label>
                  <Input id="b-name" autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Masalan: Chilonzor filiali" className="mt-1.5" />
                </div>
                <div>
                  <Label htmlFor="b-loc">Manzil</Label>
                  <Input id="b-loc" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Tuman, koʻcha, moʻljal" className="mt-1.5" />
                </div>
                <div>
                  <Label htmlFor="b-phone">Telefon</Label>
                  <Input id="b-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+998 71 200 00 00" className="tabular mt-1.5" />
                </div>
                <DialogFooter className="pt-2">
                  <Button type="button" variant="outline" onClick={() => setForm(null)}>
                    Bekor qilish
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving && <Loader2 className="animate-spin" />} Saqlash
                  </Button>
                </DialogFooter>
              </form>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>“{del?.branch.name}” filialini oʻchirish</DialogTitle>
              <DialogDescription>
                {usedCounts.length > 0
                  ? 'Bu filialda maʼlumotlar bor. Ular yoʻqolmaydi: qaysi filialga koʻchirilishini tanlang.'
                  : 'Filial oʻchiriladi. Agar unda maʼlumot boʻlsa, koʻchirish soʻraladi.'}
              </DialogDescription>
            </DialogHeader>
            {usedCounts.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {usedCounts.map(([k, n]) => (
                    <Chip key={k} tone="warn">
                      {n} {COUNT_LABEL[k] || k}
                    </Chip>
                  ))}
                </div>
                <div>
                  <Label>Qaysi filialga koʻchirilsin?</Label>
                  <Select value={del?.moveTo} onValueChange={(v) => setDel((d) => (d ? { ...d, moveTo: v } : d))}>
                    <SelectTrigger className="mt-1.5">
                      <SelectValue placeholder="Filialni tanlang" />
                    </SelectTrigger>
                    <SelectContent>
                      {others.map((o) => (
                        <SelectItem key={o.id} value={String(o.id)}>
                          {o.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <p className="flex items-start gap-2 text-[12.5px] text-[var(--muted-foreground)]">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-[var(--warn)]" />
                  Oʻquvchilar, oʻqituvchilar, guruhlar, xonalar, toʻlovlar va xarajatlar tanlangan filialga oʻtadi.
                </p>
              </div>
            )}
            <DialogFooter className="pt-2">
              <Button variant="outline" onClick={() => setDel(null)}>
                Bekor qilish
              </Button>
              <Button variant="destructive" onClick={remove} disabled={deleting || (usedCounts.length > 0 && !del?.moveTo)}>
                {deleting && <Loader2 className="animate-spin" />}
                {usedCounts.length > 0 ? 'Koʻchirib oʻchirish' : 'Oʻchirish'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
