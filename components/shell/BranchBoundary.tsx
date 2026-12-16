'use client';

import { Fragment } from 'react';
import { useBranch } from '@/lib/branch';
import { BranchVeil } from './BranchSwitcher';

/**
 * Re-mounts the whole page on a branch switch. Pages keep their data in their own state
 * (above the shell), so only a fresh mount guarantees every list, number and chart is
 * fetched again for the new branch. The veil covers the moment it happens.
 */
export function BranchBoundary({ children }: { children: React.ReactNode }) {
  const { epoch } = useBranch();
  return (
    <>
      <Fragment key={epoch}>{children}</Fragment>
      <BranchVeil />
    </>
  );
}
