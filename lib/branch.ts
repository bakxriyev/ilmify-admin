'use client';

/**
 * Branch (filial) the admin is looking at. Kept in localStorage so every request (lib/api.ts
 * sends it as `x-branch-id`) and every page agrees on it; "all" means the whole center.
 * An account tied to one branch is always in that branch, whatever is stored.
 */
import { useSyncExternalStore } from 'react';

export interface Branch {
  id: number;
  name: string;
  location?: string | null;
  phone?: string | null;
  is_main: boolean;
  sort_order?: number;
  students: number;
  active_students?: number;
  teachers: number;
  groups: number;
  rooms?: number;
  admins?: number;
}

export interface BranchContext {
  branches: Branch[];
  locked_branch_id: number | null;
  can_view_all: boolean;
  can_manage: boolean;
}

const KEY = 'ilmify.branch';

interface State {
  loaded: boolean;
  ctx: BranchContext | null;
  /** Selected branch id, or null for "Barchasi". */
  current: number | null;
  /** Bumped on every switch: pages keyed by it re-mount and fetch again. */
  epoch: number;
  switching: boolean;
  /** Where an in-flight switch is going (null = all). */
  target: number | null;
}

let state: State = { loaded: false, ctx: null, current: readStored(), epoch: 0, switching: false, target: null };
/** What the server renders: no branch known yet. The client takes over right after hydration. */
const SERVER_STATE: State = { loaded: false, ctx: null, current: null, epoch: 0, switching: false, target: null };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  emit();
};

function readStored(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const v = localStorage.getItem(KEY);
    const n = Number(v);
    return v && v !== 'all' && Number.isInteger(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

function writeStored(id: number | null) {
  try {
    localStorage.setItem(KEY, id ? String(id) : 'all');
  } catch {}
}

/** Branch id for the `x-branch-id` header (read synchronously by the axios interceptor). */
export function branchHeader(): string | null {
  const locked = state.ctx?.locked_branch_id;
  if (locked) return String(locked);
  const id = state.current ?? readStored();
  return id ? String(id) : null;
}

/** Stable key for client caches that must not leak across branches. */
export function branchKey(): string {
  return branchHeader() ?? 'all';
}

/** Called when the server says the stored branch no longer exists. */
export function resetBranch() {
  writeStored(null);
  set({ current: null, epoch: state.epoch + 1 });
}

let inflight: Promise<void> | null = null;

/** Loads the switcher's data once per session; `force` after creating or deleting a branch. */
export function loadBranches(fetcher: () => Promise<BranchContext>, force = false): Promise<void> {
  if (inflight && !force) return inflight;
  if (state.loaded && !force) return Promise.resolve();
  inflight = fetcher()
    .then((ctx) => {
      const ids = new Set(ctx.branches.map((b) => Number(b.id)));
      let current = state.current;
      if (ctx.locked_branch_id) current = Number(ctx.locked_branch_id);
      else if (current && !ids.has(current)) current = null;
      else if (!current && !ctx.can_view_all && ctx.branches[0]) current = Number(ctx.branches[0].id);
      if (current !== state.current) writeStored(current);
      const normalized: BranchContext = {
        ...ctx,
        locked_branch_id: ctx.locked_branch_id ? Number(ctx.locked_branch_id) : null,
        branches: ctx.branches.map((b) => ({ ...b, id: Number(b.id) })),
      };
      set({ loaded: true, ctx: normalized, current });
    })
    .catch(() => set({ loaded: true }))
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

const MIN_SWITCH_MS = 650;

/**
 * Switches branch: the overlay comes up, the page underneath re-mounts (so every list,
 * number and chart is fetched again for the new branch), then the overlay leaves.
 */
export async function switchBranch(id: number | null) {
  if (state.ctx?.locked_branch_id) return;
  if (id === state.current || state.switching) return;
  const started = Date.now();
  set({ switching: true, target: id });
  await new Promise((r) => setTimeout(r, 180)); // let the overlay cover the old numbers first
  writeStored(id);
  set({ current: id, epoch: state.epoch + 1 });
  const wait = MIN_SWITCH_MS - (Date.now() - started);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  set({ switching: false });
}

export function useBranch() {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => SERVER_STATE,
  );
  const branches = s.ctx?.branches ?? [];
  const current = s.current != null ? branches.find((b) => b.id === s.current) ?? null : null;
  return {
    loaded: s.loaded,
    branches,
    current,
    currentId: s.current,
    isAll: s.current == null,
    locked: !!s.ctx?.locked_branch_id,
    canViewAll: s.ctx?.can_view_all ?? true,
    canManage: s.ctx?.can_manage ?? false,
    multi: branches.length > 1,
    epoch: s.epoch,
    switching: s.switching,
    targetName: s.target != null ? branches.find((b) => b.id === s.target)?.name ?? null : 'Barcha filiallar',
    nameOf: (id?: number | string | null) => branches.find((b) => b.id === Number(id))?.name ?? null,
    /** Branch new records go to by default: the selected one, else the main one. */
    defaultId: s.current ?? branches.find((b) => b.is_main)?.id ?? branches[0]?.id ?? null,
  };
}
