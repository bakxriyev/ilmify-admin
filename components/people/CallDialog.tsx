'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, Phone, PhoneCall } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PageLoader, formatPhoneUz } from '@/components/kit';
import { STATUS } from '@/components/people/callStatus';
import { autoCallApi, type CallChoice, type CallItem } from '@/services/autoCallApi';
import { apiError } from '@/services/superApi';
import { cn } from '@/lib/utils';

/** Rings one person: the student or a parent, by the number picked, and shows how it ended. */
export function CallDialog({ studentId, onClose }: { studentId: number | null; onClose: () => void }) {
  const [data, setData] = useState<CallChoice | null>(null);
  const [key, setKey] = useState('');
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState('');
  const [busy, setBusy] = useState(false);
  const [jobId, setJobId] = useState<number | null>(null);
  const [item, setItem] = useState<CallItem | null>(null);

  useEffect(() => {
    setData(null);
    setKey('');
    setMessage('');
    setFailed('');
    setBusy(false);
    setJobId(null);
    setItem(null);
    if (!studentId) return;
    let live = true;
    autoCallApi
      .person(studentId)
      .then((d) => {
        if (!live) return;
        setData(d);
        setKey(d.people[0]?.key || '');
        setMessage(d.people[0]?.message || '');
      })
      .catch((e) => live && setFailed(apiError(e, 'Maʼlumotni yuklab boʻlmadi')));
    return () => {
      live = false;
    };
  }, [studentId]);

  // Follow the call until it has an outcome.
  const ringing = !!jobId && (!item || item.status === 'queued' || item.status === 'calling');
  useEffect(() => {
    if (!jobId || !ringing) return;
    const timer = setInterval(() => {
      autoCallApi.items(jobId).then((rows) => setItem(rows[0] || null)).catch(() => undefined);
    }, 2000);
    return () => clearInterval(timer);
  }, [jobId, ringing]);

  const picked = data?.people.find((p) => p.key === key);

  const call = async () => {
    if (!data || !picked || busy) return;
    setBusy(true);
    setFailed('');
    setItem(null);
    try {
      const r = await autoCallApi.callOne({ student_id: data.student_id, key, message });
      setJobId(r.job_id);
    } catch (e) {
      setFailed(apiError(e, 'Qoʻngʻiroq qilib boʻlmadi'));
    } finally {
      setBusy(false);
    }
  };

  const [label, color] = item ? STATUS[item.status] || [item.status, ''] : STATUS.calling;

  return (
    <Dialog open={!!studentId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Qoʻngʻiroq qilish</DialogTitle>
          <DialogDescription>{data ? `${data.student_name}: kimga va nima deyilishini tanlang` : 'Raqamlar yuklanmoqda'}</DialogDescription>
        </DialogHeader>

        {!data && !failed && <PageLoader inline />}
        {data && !data.people.length && <p className="py-4 text-center text-[14px] text-[var(--muted-foreground)]">Telefon raqami yozilmagan.</p>}

        {data && data.people.length > 0 && (
          <div className="space-y-3">
            <div className="space-y-2" role="radiogroup" aria-label="Kimga">
              {data.people.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  role="radio"
                  aria-checked={p.key === key}
                  disabled={ringing}
                  onClick={() => {
                    setKey(p.key);
                    setMessage(p.message);
                    setJobId(null);
                    setItem(null);
                    setFailed('');
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-[14px] border px-3.5 py-2.5 text-left transition-[background-color,border-color] duration-150 disabled:opacity-60',
                    p.key === key ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)]',
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-semibold">{p.name}</span>
                    <span className="block text-[12px] text-[var(--muted-foreground)]">{p.kind === 'parent' ? 'Ota-ona' : 'Oʻquvchi'}</span>
                  </span>
                  <span className="tabular shrink-0 text-[13px]">{formatPhoneUz(p.phone)}</span>
                </button>
              ))}
            </div>

            {data.connected ? (
              <label className="block">
                <span className="mb-1 block text-[13px] font-medium">Ovozda aytiladigan matn</span>
                <Textarea rows={5} maxLength={700} value={message} onChange={(e) => setMessage(e.target.value)} disabled={ringing} className="text-[14px]" />
              </label>
            ) : (
              <p className="rounded-[12px] bg-[var(--accent-soft)] px-3 py-2 text-[13px]">
                Ovozli qoʻngʻiroq uchun avval <Link href="/auto-call" onClick={onClose} className="font-semibold text-[var(--accent-ink)] underline">Telegram akkauntni ulang</Link>.
              </p>
            )}
          </div>
        )}

        {jobId && (
          <p role="status" className={cn('flex items-center gap-2 text-[14px] font-semibold', color)}>
            {ringing && <Loader2 className="size-4 animate-spin" />}
            {label}
            {item?.seconds ? ` · ${item.seconds} s` : ''}
            {item?.detail && item.status !== 'answered' && <span className="font-normal text-[var(--muted-foreground)]">{item.detail}</span>}
          </p>
        )}
        {failed && <p role="alert" className="rounded-[12px] bg-[color-mix(in_oklab,var(--bad)_10%,transparent)] px-3 py-2 text-[13px] text-[var(--bad)]">{failed}</p>}

        <DialogFooter className="gap-2">
          {picked && (
            <Button variant="outline" asChild>
              <a href={`tel:${picked.phone}`}>
                <Phone /> Oʻzim teraman
              </a>
            </Button>
          )}
          <Button onClick={call} disabled={!picked || !data?.connected || busy || ringing || !message.trim()}>
            {busy || ringing ? <Loader2 className="animate-spin" /> : <PhoneCall />} {item && !ringing ? 'Qayta qoʻngʻiroq' : 'Ovozli qoʻngʻiroq'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
