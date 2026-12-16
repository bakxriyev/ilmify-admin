'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Building2, Check, ChevronsUpDown, Layers, Lock, Settings2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { loadBranches, switchBranch, useBranch } from '@/lib/branch';
import { branchesApi } from '@/services/branchesApi';
import { BrandLoader } from './BrandLoader';

/** Loads the branch list once the shell mounts (admins only; the super admin has no center). */
export function useBranchBootstrap(enabled: boolean) {
  useEffect(() => {
    if (enabled) loadBranches(branchesApi.context);
  }, [enabled]);
}

export const refreshBranches = () => loadBranches(branchesApi.context, true);

const fmt = (n?: number) => new Intl.NumberFormat('ru-RU').format(Number(n) || 0);

/** The header control: which branch the whole panel is showing. */
export function BranchSwitcher({ compact = false }: { compact?: boolean }) {
  const b = useBranch();
  const [open, setOpen] = useState(false);
  if (!b.loaded || b.branches.length === 0) return null;

  const label = b.current?.name ?? (b.canViewAll ? 'Barcha filiallar' : b.branches[0]?.name);
  const totalStudents = b.branches.reduce((s, x) => s + (Number(x.students) || 0), 0);

  if (b.locked) {
    return (
      <div
        className={cn('lg-control flex h-10 min-w-0 items-center gap-2 rounded-[13px] px-3 text-[13px]', compact && 'h-9 px-2.5')}
        title="Siz shu filialga biriktirilgansiz"
      >
        <Lock className="size-3.5 shrink-0 text-[var(--muted-foreground)]" />
        <span className="truncate font-semibold">{label}</span>
      </div>
    );
  }

  const pick = (id: number | null) => {
    setOpen(false);
    switchBranch(id);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Filialni tanlash"
          className={cn(
            'lg-control flex h-10 min-w-0 max-w-[230px] items-center gap-2 rounded-[13px] pl-2 pr-2.5 text-left',
            compact && 'h-9 max-w-[180px] pl-1.5 pr-2',
          )}
        >
          <span
            className={cn(
              'grid size-7 shrink-0 place-items-center rounded-[9px]',
              b.isAll ? 'bg-[var(--foreground)] text-[var(--card)]' : 'bg-[var(--accent)] text-white',
              compact && 'size-6 rounded-[8px]',
            )}
          >
            {b.isAll ? <Layers className="size-[15px]" strokeWidth={2} /> : <Building2 className="size-[15px]" strokeWidth={2} />}
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            {!compact && <span className="block text-[11px] font-medium text-[var(--faint)]">Filial</span>}
            <span className="block truncate text-[13.5px] font-semibold text-[var(--foreground)]">{label}</span>
          </span>
          <ChevronsUpDown className="size-3.5 shrink-0 text-[var(--faint)]" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={8} className="w-[300px] p-1.5">
        <div className="px-2.5 pb-1.5 pt-1 text-[12px] font-medium text-[var(--faint)]">Qaysi filialni koʻrasiz?</div>
        <div className="space-y-0.5">
          {b.canViewAll && (
            <Option
              active={b.isAll}
              onClick={() => pick(null)}
              icon={<Layers className="size-4" />}
              iconTone="ink"
              title="Barcha filiallar"
              sub={`${b.branches.length} ta filial · ${fmt(totalStudents)} oʻquvchi`}
            />
          )}
          {b.branches.map((x) => (
            <Option
              key={x.id}
              active={b.currentId === x.id}
              onClick={() => pick(x.id)}
              icon={<Building2 className="size-4" />}
              title={x.name}
              badge={x.is_main ? 'Asosiy' : undefined}
              sub={`${fmt(x.students)} oʻquvchi · ${fmt(x.teachers)} oʻqituvchi · ${fmt(x.groups)} guruh`}
            />
          ))}
        </div>
        {b.canManage && (
          <>
            <div className="mx-2 my-1.5 h-px bg-[var(--border)]" />
            <Link
              href="/branches"
              onClick={() => setOpen(false)}
              className="flex h-9 items-center gap-2.5 rounded-[10px] px-2.5 text-[13px] font-medium text-[var(--muted-foreground)] transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] hover:text-[var(--foreground)]"
            >
              <Settings2 className="size-4" /> Filiallarni boshqarish
            </Link>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}

function Option({
  active,
  onClick,
  icon,
  iconTone = 'accent',
  title,
  sub,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  iconTone?: 'accent' | 'ink';
  title: string;
  sub: string;
  badge?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="relative flex w-full items-center gap-3 rounded-[12px] px-2.5 py-2 text-left transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)]"
    >
      {active && (
        <motion.span
          layoutId="branch-option-lens"
          className="lg-lens absolute inset-0 rounded-[12px]"
          transition={{ type: 'spring', stiffness: 520, damping: 40 }}
        />
      )}
      <span
        className={cn(
          'relative grid size-8 shrink-0 place-items-center rounded-[10px]',
          iconTone === 'ink'
            ? 'bg-[color-mix(in_oklab,var(--foreground)_9%,transparent)] text-[var(--foreground)]'
            : 'bg-[var(--accent-soft)] text-[var(--accent)]',
        )}
      >
        {icon}
      </span>
      <span className="relative min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[13.5px] font-semibold text-[var(--foreground)]">{title}</span>
          {badge && (
            <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-1.5 py-px text-[10.5px] font-semibold text-[var(--accent-ink)]">
              {badge}
            </span>
          )}
        </span>
        <span className="tabular block truncate text-[11.5px] text-[var(--muted-foreground)]">{sub}</span>
      </span>
      {active && <Check className="relative size-4 shrink-0 text-[var(--accent)]" strokeWidth={2.4} />}
    </button>
  );
}

/** Glass sheet with the center's mark while the panel moves to another branch. */
export function BranchVeil() {
  const b = useBranch();
  const name = b.targetName ?? 'Filial';
  return (
    <AnimatePresence>
      {b.switching && (
        <motion.div
          key="veil"
          className="branch-veil fixed inset-0 z-[60] grid place-items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          >
            <BrandLoader label={name} sub="maʼlumotlari yuklanmoqda" />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
