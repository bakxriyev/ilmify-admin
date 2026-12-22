'use client';
// One place to open a student's money card from anywhere (attendance, lists, groups, payments):
// call openStudentFinance(id, name); the card itself is mounted once in the layout.
import { useSyncExternalStore } from 'react';

export type FinanceTarget = { id: number; name: string; groupId?: number } | null;

let target: FinanceTarget = null;
let version = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function openStudentFinance(id: number | string, name = '', groupId?: number) {
  target = { id: Number(id), name, groupId };
  emit();
}
export function closeStudentFinance() {
  target = null;
  emit();
}
/** Bumped after any money change, so open lists can refresh. */
export function financeChanged() {
  version++;
  emit();
}

export function useFinanceTarget() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => target,
    () => null,
  );
}
export function useFinanceVersion() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
    () => 0,
  );
}
