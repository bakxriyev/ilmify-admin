import { permissionTree } from '@/components/shell/nav';

/** Module switches the backend and older screens still read: on when any of its entries is on. */
export function withModuleKeys(perms: Record<string, boolean>) {
  const out = { ...perms };
  const modules = new Map<string, boolean>();
  for (const s of permissionTree()) for (const i of s.items) if (i.permKey) modules.set(i.permKey, (modules.get(i.permKey) || false) || !!perms[i.key]);
  modules.forEach((v, k) => (out[k] = v));
  return out;
}

/** Reads old module-only permissions into per-entry switches. */
export function expandPermissions(perms: Record<string, boolean> | null | undefined) {
  const out: Record<string, boolean> = {};
  for (const s of permissionTree())
    for (const i of s.items) out[i.key] = perms && i.key in perms ? !!perms[i.key] : !!(perms && i.permKey && perms[i.permKey]);
  return out;
}
