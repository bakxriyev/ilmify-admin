'use client';
// The student money card as a dialog, opened from anywhere with openStudentFinance(id, name).
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { StudentFinance } from '@/components/finance/StudentFinance';
import { closeStudentFinance, useFinanceTarget } from '@/lib/studentFinance';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';

export default function StudentFinanceHost() {
  const t = useFinanceTarget();
  return (
    <Dialog open={!!t} onOpenChange={(o) => !o && closeStudentFinance()}>
      <DialogContent className="max-h-[94dvh] max-w-2xl overflow-y-auto overflow-x-hidden [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>{t?.name || 'Oʻquvchi'} — moliya</DialogTitle>
          <DialogDescription className="flex items-center gap-3">
            Qarz, toʻlovlar, individual narx
            {t && (
              <Link href={`/students/${t.id}`} onClick={closeStudentFinance} className="inline-flex items-center gap-1 font-medium text-[var(--accent-ink)] hover:underline">
                Profil <ExternalLink className="size-3" />
              </Link>
            )}
          </DialogDescription>
        </DialogHeader>
        {t && <StudentFinance key={t.id} studentId={t.id} name={t.name} preferGroupId={t.groupId} />}
      </DialogContent>
    </Dialog>
  );
}
