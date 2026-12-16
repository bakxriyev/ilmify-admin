'use client';

import { useEffect } from 'react';
import { Building2 } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useBranch } from '@/lib/branch';
import { cn } from '@/lib/utils';

/**
 * Which branch a record belongs to. Hidden when the center has one branch or the admin is tied
 * to one (the server places the record then). A new record starts in the branch being viewed,
 * or the main one under "Barchasi".
 */
export function BranchField({
  value,
  onChange,
  label = 'Filial',
  hint,
  className,
  autoDefault = true,
}: {
  value: number | string | null | undefined;
  onChange: (id: number) => void;
  label?: string;
  hint?: string;
  className?: string;
  autoDefault?: boolean;
}) {
  const b = useBranch();
  const show = b.loaded && b.multi && !b.locked;

  useEffect(() => {
    if (autoDefault && show && (value == null || value === '') && b.defaultId) onChange(b.defaultId);
  }, [autoDefault, show, value, b.defaultId, onChange]);

  if (!show) return null;
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label className="flex items-center gap-1.5">
        <Building2 className="size-3.5 text-[var(--faint)]" /> {label}
      </Label>
      <Select value={value != null && value !== '' ? String(value) : undefined} onValueChange={(v) => onChange(Number(v))}>
        <SelectTrigger>
          <SelectValue placeholder="Filialni tanlang" />
        </SelectTrigger>
        <SelectContent>
          {b.branches.map((x) => (
            <SelectItem key={x.id} value={String(x.id)}>
              {x.name}
              {x.is_main ? ' · asosiy' : ''}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hint && <p className="text-[12px] text-[var(--muted-foreground)]">{hint}</p>}
    </div>
  );
}
