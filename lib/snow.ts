'use client';

import { useSyncExternalStore } from 'react';

// Falling snow, switched on or off by each viewer on their own device.
const KEY = 'ilmify.snow';
const listeners = new Set<() => void>();
let on: boolean | null = null;

function read(): boolean {
  if (on !== null) return on;
  let stored: string | null = null;
  try { stored = localStorage.getItem(KEY); } catch {}
  // Someone who asked their system for less motion gets it only by switching it on.
  on = stored != null ? stored === '1' : !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return on;
}

function subscribe(fn: () => void) {
  const other = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    on = null;
    fn();
  };
  listeners.add(fn);
  window.addEventListener('storage', other);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('storage', other);
  };
}

export function toggleSnow() {
  on = !read();
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch {}
  listeners.forEach((fn) => fn());
}

export const useSnow = () => useSyncExternalStore(subscribe, read, () => false);
