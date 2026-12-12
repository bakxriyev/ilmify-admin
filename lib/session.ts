/**
 * Two sessions can live in one browser: a center admin's and the super admin's. The super admin
 * panel (/super-admin) keeps its tokens under its own keys so signing in there never signs a
 * center admin out, and the other way round.
 */
export type SessionKey = 'access_token' | 'refresh_token' | 'admin';

export function isSuperPath(): boolean {
  return typeof window !== 'undefined' && window.location.pathname.startsWith('/super-admin');
}

export function sessionKey(k: SessionKey): string {
  return isSuperPath() ? `sa_${k}` : k;
}

export function getSession(k: SessionKey): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(sessionKey(k));
}

export function setSession(k: SessionKey, v: string) {
  localStorage.setItem(sessionKey(k), v);
}

export function clearSession() {
  if (typeof window === 'undefined') return;
  if (isSuperPath()) {
    ['sa_access_token', 'sa_refresh_token', 'sa_admin'].forEach((k) => localStorage.removeItem(k));
  } else {
    ['access_token', 'refresh_token', 'admin', 'teacher'].forEach((k) => localStorage.removeItem(k));
  }
}
