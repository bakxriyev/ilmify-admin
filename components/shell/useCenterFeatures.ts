'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import type { CenterFeatures } from '@/services/superApi';

let cached: { at: number; v: CenterFeatures } | null = null;
let inflight: Promise<CenterFeatures | null> | null = null;
const listeners = new Set<(f: CenterFeatures) => void>();

function load(): Promise<CenterFeatures | null> {
  if (cached && Date.now() - cached.at < 60_000) return Promise.resolve(cached.v);
  if (!inflight) {
    inflight = api
      .get<CenterFeatures>('/features/me')
      .then((r) => {
        cached = { at: Date.now(), v: r.data };
        listeners.forEach((l) => l(r.data));
        return r.data;
      })
      .catch(() => null)
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

/** Puts a switch the page has just saved into the shared copy. */
export function patchCenterFeatures(p: Partial<CenterFeatures>) {
  if (!cached) return;
  cached = { at: Date.now(), v: { ...cached.v, ...p } };
  listeners.forEach((l) => l(cached!.v));
}

/** The signed-in center's switches (coins, homework mode, ...), shared by the whole shell. */
export function useCenterFeatures(): CenterFeatures | null {
  const [f, setF] = useState<CenterFeatures | null>(cached?.v ?? null);
  useEffect(() => {
    listeners.add(setF);
    load();
    return () => {
      listeners.delete(setF);
    };
  }, []);
  return f;
}
