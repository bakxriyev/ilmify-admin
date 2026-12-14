'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { AlertCircle, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';
import { setSession } from '@/lib/session';
import { apiError } from '@/services/superApi';

export default function SuperAdminLoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim() || !password) {
      setError('Telefon raqam va parolni kiriting');
      return;
    }
    setLoading(true);
    setError('');
    try {
      // The server refuses any account that is not a super admin for this login type.
      const { data } = await api.post('/admin/login/phone', { phone_number: phone.trim(), password, type: 'super_admin' });
      if (!data?.access_token) throw new Error('no token');
      setSession('access_token', data.access_token);
      if (data.refresh_token) setSession('refresh_token', data.refresh_token);
      setSession('admin', JSON.stringify(data.admin || data.user || {}));
      router.replace('/super-admin');
    } catch (err) {
      setError(apiError(err, 'Telefon raqam yoki parol noto‘g‘ri'));
      setLoading(false);
    }
  };

  return (
    <div className="relative grid min-h-dvh place-items-center p-4">
      <div className="lg-ground" aria-hidden />
      <motion.div
        initial={{ opacity: 0, y: 8, filter: 'blur(6px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        transition={{ duration: 0.32, ease: [0.2, 0.9, 0.25, 1] }}
        className="lg-panel relative w-full max-w-[400px] rounded-[28px] p-6 sm:p-8"
      >
        <div className="mb-7 flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-[14px] bg-[var(--foreground)] text-[var(--background)] shadow-[0_8px_20px_-8px_rgb(15_23_42/0.5)]">
            <ShieldCheck className="size-[22px]" strokeWidth={1.9} />
          </div>
          <div>
            <h1 className="text-[22px] font-bold leading-tight tracking-[-0.02em]">Platformaga kirish</h1>
            <p className="text-sm text-[var(--muted-foreground)]">Ilmify super admin paneli</p>
          </div>
        </div>

        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="sa-phone">Telefon raqam</Label>
            <Input
              id="sa-phone"
              type="tel"
              inputMode="tel"
              autoComplete="username"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+998 90 123 45 67"
              className="h-11"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sa-pass">Parol</Label>
            <div className="relative">
              <Input
                id="sa-pass"
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 pr-11"
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
                className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-[9px] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="flex items-start gap-2 rounded-[12px] bg-[color-mix(in_oklab,var(--bad)_10%,transparent)] px-3 py-2.5 text-sm text-[var(--bad)]">
              <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
            </p>
          )}

          <Button type="submit" disabled={loading} className="h-11 w-full text-[15px]">
            {loading ? <Loader2 className="animate-spin" /> : null}
            {loading ? 'Tekshirilmoqda…' : 'Kirish'}
          </Button>
        </form>
        <p className="mt-5 text-center text-xs text-[var(--faint)]">Markaz administratori? <a href="/login" className="text-[var(--accent-ink)] underline-offset-4 hover:underline">Markaz paneliga kiring</a></p>
      </motion.div>
    </div>
  );
}
