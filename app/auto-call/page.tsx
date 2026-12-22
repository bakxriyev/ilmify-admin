'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, LogOut, PhoneCall, PhoneOff, RefreshCw, Save, Square } from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PageHeader, PageLoader, PageShell } from '@/components/kit';
import { autoCallApi, type CallAccount, type CallItem, type CallJob, type CallSettings, type CallTarget } from '@/services/autoCallApi';
import { apiError } from '@/services/superApi';
import { cn } from '@/lib/utils';
import { STATUS } from '@/components/people/callStatus';
import { CallDialog } from '@/components/people/CallDialog';
import { CallPicker } from '@/components/people/CallPicker';

const VARS = ['kimga', 'toliq_ism', 'markaz', 'guruh', 'summa', 'holat', 'kun', 'muddat', 'admin_tel'];
const stamp = (d: string) => new Date(d).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '');
const who = (k: 'student' | 'parent') => (k === 'parent' ? 'Ota-ona' : 'O‘quvchi');

function Card({ title, hint, children, action }: { title: string; hint?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="lg-surface rounded-[22px] p-4 md:p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[16px] font-semibold">{title}</h2>
          {hint && <p className="text-[13px] text-[var(--muted-foreground)]">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-[var(--muted-foreground)]">{hint}</span>}
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2">
      <span className="text-[14px] font-medium">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

/** Sign the center's calling account in: keys → code from Telegram → two-step password. */
function Connect({ phone, onDone }: { phone?: string; onDone: (a: CallAccount) => void }) {
  const [step, setStep] = useState<'keys' | 'code' | 'password'>('keys');
  const [form, setForm] = useState({ api_id: '', api_hash: '', phone: phone || '+998', code: '', password: '' });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (step === 'keys') {
        await autoCallApi.sendCode({ api_id: form.api_id.trim(), api_hash: form.api_hash.trim(), phone: form.phone });
        setStep('code');
        toast.success('Kod Telegramga yuborildi');
      } else {
        const r = await autoCallApi.signIn(step === 'code' ? { code: form.code } : { password: form.password });
        if (r.need_password) setStep('password');
        else {
          toast.success('Akkaunt ulandi');
          onDone(r);
        }
      }
    } catch (err) {
      toast.error(apiError(err, 'Ulab bo‘lmadi'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Qo‘ng‘iroq qiladigan akkauntni ulang" hint="Alohida raqamli Telegram akkaunt ishlating, shaxsiy raqamingizni emas">
      <form onSubmit={submit} className="max-w-md space-y-3">
        {step === 'keys' && (
          <>
            <ol className="list-decimal space-y-1 pl-5 text-[13px] text-[var(--muted-foreground)]">
              <li>
                <a className="font-medium text-[var(--accent)] underline" href="https://my.telegram.org" target="_blank" rel="noreferrer">my.telegram.org</a> ga shu raqam bilan kiring
              </li>
              <li>«API development tools» bo‘limida ilova yarating</li>
              <li>api_id va api_hash ni pastga yozing</li>
            </ol>
            <Field label="api_id"><Input inputMode="numeric" required value={form.api_id} onChange={set('api_id')} autoComplete="off" /></Field>
            <Field label="api_hash"><Input required value={form.api_hash} onChange={set('api_hash')} autoComplete="off" /></Field>
            <Field label="Telefon raqami"><Input type="tel" required value={form.phone} onChange={set('phone')} /></Field>
          </>
        )}
        {step === 'code' && (
          <Field label="Telegramga kelgan kod" hint={`${form.phone} akkauntiga yuborildi`}>
            <Input inputMode="numeric" required autoFocus value={form.code} onChange={set('code')} autoComplete="one-time-code" />
          </Field>
        )}
        {step === 'password' && (
          <Field label="Ikki bosqichli parol" hint="Parol saqlanmaydi">
            <Input type="password" required autoFocus value={form.password} onChange={set('password')} autoComplete="off" />
          </Field>
        )}
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>
            {busy && <Loader2 className="size-4 animate-spin" />}
            {step === 'keys' ? 'Kod olish' : 'Tasdiqlash'}
          </Button>
          {step !== 'keys' && <Button type="button" variant="outline" onClick={() => setStep('keys')}>Orqaga</Button>}
        </div>
      </form>
    </Card>
  );
}

export default function AutoCallPage() {
  const [account, setAccount] = useState<CallAccount | null>(null);
  const [settings, setSettings] = useState<CallSettings | null>(null);
  const [saved, setSaved] = useState('');
  const [failed, setFailed] = useState('');
  const [targets, setTargets] = useState<CallTarget[] | null>(null);
  const [targetsFailed, setTargetsFailed] = useState('');
  const [jobs, setJobs] = useState<CallJob[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [items, setItems] = useState<CallItem[]>([]);
  const [busy, setBusy] = useState<'' | 'save' | 'start' | 'stop'>('');
  const [confirm, setConfirm] = useState<'' | 'start' | 'disconnect'>('');

  const [callFor, setCallFor] = useState<number | null>(null);

  const loadTargets = useCallback(async () => {
    setTargets(null);
    setTargetsFailed('');
    try {
      setTargets((await autoCallApi.preview()).targets);
    } catch (e) {
      setTargetsFailed(apiError(e, 'Ro‘yxatni hisoblab bo‘lmadi'));
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const [a, s, j] = await Promise.all([autoCallApi.account(), autoCallApi.settings(), autoCallApi.jobs()]);
      setAccount(a);
      setSettings(s);
      setSaved(JSON.stringify(s));
      setJobs(j);
      setOpen(j[0]?.id ?? null);
      void loadTargets();
    } catch (e) {
      setFailed(apiError(e, 'Sahifani yuklab bo‘lmadi'));
    }
  }, [loadTargets]);

  useEffect(() => {
    void load();
  }, [load]);

  const running = jobs.some((j) => j.status === 'running');

  // The results refresh by themselves while calls are being made.
  useEffect(() => {
    let live = true;
    const read = async () => {
      try {
        const [j, i] = await Promise.all([autoCallApi.jobs(), open ? autoCallApi.items(open) : Promise.resolve([] as CallItem[])]);
        if (!live) return;
        setJobs(j);
        setItems(i);
      } catch {
        /* the next tick tries again */
      }
    };
    void read();
    const id = setInterval(read, running ? 4000 : 30000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [open, running]);

  if (!account || !settings) {
    return (
      <Layout>
        {failed ? <PageShell><p className="py-16 text-center text-[14px] text-[var(--bad)]">{failed}</p></PageShell> : <PageLoader />}
      </Layout>
    );
  }

  const set = <K extends keyof CallSettings>(k: K, v: CallSettings[K]) => setSettings((s) => (s ? { ...s, [k]: v } : s));
  const dirty = JSON.stringify(settings) !== saved;
  const num = (k: 'min_days' | 'repeat_days' | 'daily_limit', min: number, max: number) => (
    <Input type="number" min={min} max={max} value={Number.isNaN(settings[k]) ? '' : settings[k]} onChange={(e) => set(k, e.target.value === '' ? NaN : Number(e.target.value))} />
  );

  const save = async () => {
    setBusy('save');
    try {
      const s = await autoCallApi.save(settings);
      setSettings(s);
      setSaved(JSON.stringify(s));
      toast.success('Saqlandi');
      void loadTargets();
    } catch (e) {
      toast.error(apiError(e, 'Saqlashda xatolik'));
    } finally {
      setBusy('');
    }
  };

  const start = async () => {
    setConfirm('');
    setBusy('start');
    try {
      const r = await autoCallApi.start();
      toast.success(`${r.total} ta qo‘ng‘iroq navbatga qo‘yildi`);
      setJobs(await autoCallApi.jobs());
      setOpen(r.job_id);
    } catch (e) {
      toast.error(apiError(e, 'Boshlab bo‘lmadi'));
    } finally {
      setBusy('');
    }
  };

  const stop = async () => {
    setBusy('stop');
    try {
      await autoCallApi.stop();
      setJobs(await autoCallApi.jobs());
      toast.success('To‘xtatildi');
    } catch (e) {
      toast.error(apiError(e, 'To‘xtatib bo‘lmadi'));
    } finally {
      setBusy('');
    }
  };

  const disconnect = async () => {
    setConfirm('');
    try {
      setAccount(await autoCallApi.disconnect());
      toast.success('Akkaunt uzildi');
    } catch (e) {
      toast.error(apiError(e, 'Uzib bo‘lmadi'));
    }
  };

  return (
    <Layout>
      <PageShell>
        <PageHeader
          title="Avto qo‘ng‘iroq"
          subtitle="Qarzdorlarga Telegram orqali qo‘ng‘iroq qilib, ma’lumotni ovozda o‘qib beradi"
          actions={
            account.connected &&
            (running ? (
              <Button variant="outline" onClick={stop} disabled={busy === 'stop'}>
                <Square className="size-4" /> To‘xtatish
              </Button>
            ) : (
              <Button onClick={() => setConfirm('start')} disabled={!!busy || dirty || !targets?.length}>
                {busy === 'start' ? <Loader2 className="size-4 animate-spin" /> : <PhoneCall className="size-4" />}
                Qo‘ng‘iroqni boshlash
              </Button>
            ))
          }
        />

        <div className="mt-4 space-y-4">
          {account.connected ? (
            <div className="lg-surface flex flex-wrap items-center justify-between gap-3 rounded-[18px] px-4 py-3">
              <p className="text-[14px]">
                <span className="mr-2 inline-block size-2 rounded-full bg-[#16a34a]" />
                Ulangan akkaunt: <b>{account.name || account.phone}</b>
                {account.username ? ` · @${account.username}` : ''} · {account.phone}
              </p>
              <Button variant="outline" size="sm" onClick={() => setConfirm('disconnect')}>
                <LogOut className="size-4" /> Uzish
              </Button>
            </div>
          ) : (
            <Connect phone={account.phone} onDone={setAccount} />
          )}

          <Card title="Bitta odamga qo‘ng‘iroq" hint="O‘quvchini tanlang: o‘ziga yoki ota-onasiga qo‘ng‘iroq qilasiz">
            <CallPicker onPick={setCallFor} />
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Kimga va qachon">
              <Toggle label="Har kuni o‘zi qo‘ng‘iroq qilsin" checked={settings.enabled} onChange={(v) => set('enabled', v)} />
              <Toggle label="O‘quvchiga" checked={settings.to_student} onChange={(v) => set('to_student', v)} />
              <Toggle label="Ota-onaga" checked={settings.to_parents} onChange={(v) => set('to_parents', v)} />
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <Field label="Qo‘ng‘iroq vaqti" hint="08:00 – 21:00"><Input type="time" value={settings.run_time} onChange={(e) => set('run_time', e.target.value)} /></Field>
                <Field label="Necha kun kechiksa" hint="0 — to‘lov kunidan boshlab">{num('min_days', 0, 90)}</Field>
                <Field label="Qayta qo‘ng‘iroq (kun)" hint="Ko‘targan odamga necha kunda">{num('repeat_days', 1, 30)}</Field>
                <Field label="Kunlik chegara" hint="Ko‘p qo‘ng‘iroq akkauntni bloklatadi">{num('daily_limit', 1, 200)}</Field>
                <Field label="Bir vaqtda" hint="Nechta qo‘ng‘iroq birga">
                  <select className="h-10 w-full rounded-[10px] border border-[var(--border)] bg-[var(--card)] px-3 text-[14px]" value={settings.parallel} onChange={(e) => set('parallel', Number(e.target.value))}>
                    {[1, 2, 3].map((n) => <option key={n} value={n}>{n} ta</option>)}
                  </select>
                </Field>
                <Field label="Ovoz">
                  <select className="h-10 w-full rounded-[10px] border border-[var(--border)] bg-[var(--card)] px-3 text-[14px]" value={settings.voice} onChange={(e) => set('voice', e.target.value as CallSettings['voice'])}>
                    <option value="female">Ayol ovozi</option>
                    <option value="male">Erkak ovozi</option>
                  </select>
                </Field>
              </div>
            </Card>

            <Card title="Ovozda nima deyiladi" hint="Boshiga «Assalomu alaykum» qo‘shiladi, matn ikki marta o‘qiladi">
              <Textarea rows={9} maxLength={700} value={settings.template} onChange={(e) => set('template', e.target.value)} className="text-[14px]" />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {VARS.map((v) => (
                  <button key={v} type="button" onClick={() => set('template', `${settings.template} {${v}}`)} className="h-7 rounded-full bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] px-2.5 text-[12px] hover:bg-[var(--accent-soft)]">
                    {`{${v}}`}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[12px] text-[var(--muted-foreground)]">To‘lov kuni «Avto bildirishnoma» sahifasidagi sozlamadan olinadi.</p>
            </Card>
          </div>

          <div className="flex justify-end">
            <Button onClick={save} disabled={!!busy || !dirty}>
              {busy === 'save' ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Saqlash
            </Button>
          </div>

          <Card
            title={`Qo‘ng‘iroq qilinadiganlar${targets ? ` (${targets.length})` : ''}`}
            hint="Faqat botga ulangan qarzdorlar va ota-onalar"
            action={<Button variant="outline" size="sm" onClick={() => void loadTargets()}><RefreshCw className="size-4" /> Qayta hisoblash</Button>}
          >
            {targetsFailed ? (
              <p className="py-6 text-center text-[14px] text-[var(--bad)]">{targetsFailed}</p>
            ) : !targets ? (
              <PageLoader inline label="Hisoblanmoqda" />
            ) : !targets.length ? (
              <p className="flex items-center justify-center gap-2 py-6 text-[14px] text-[var(--muted-foreground)]"><PhoneOff className="size-4" /> Hozir qo‘ng‘iroq qilinadigan odam yo‘q.</p>
            ) : (
              <ul className="max-h-[320px] divide-y divide-[var(--border)] overflow-y-auto">
                {targets.map((t, i) => (
                  <li key={i}>
                    <details className="py-2.5">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                        <span className="min-w-0 truncate text-[14px]"><b>{t.person_name}</b> · {who(t.kind)}{t.kind === 'parent' ? ` (${t.student_name})` : ''}</span>
                        <span className="tabular shrink-0 text-[12.5px] text-[var(--muted-foreground)]">{t.phone}</span>
                      </summary>
                      <p className="mt-1.5 text-[13px] text-[var(--muted-foreground)]">{t.message}</p>
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Natijalar" hint={running ? 'Qo‘ng‘iroqlar ketmoqda, ro‘yxat o‘zi yangilanadi' : undefined}>
            {!jobs.length ? (
              <p className="py-6 text-center text-[14px] text-[var(--muted-foreground)]">Hali qo‘ng‘iroq qilinmagan.</p>
            ) : (
              <>
                <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
                  {jobs.map((j) => (
                    <button key={j.id} type="button" onClick={() => setOpen(j.id)} className={cn('shrink-0 rounded-[14px] border px-3 py-2 text-left', open === j.id ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)]')}>
                      <span className="tabular block text-[13px] font-semibold">{stamp(j.created_at)} {j.source === 'auto' ? '· avto' : ''}</span>
                      <span className="tabular block text-[12px] text-[var(--muted-foreground)]">
                        {j.answered}/{j.total} ko‘tardi · {j.missed} yetmadi{j.status === 'running' ? ` · ${j.waiting} qoldi` : ''}
                      </span>
                    </button>
                  ))}
                </div>
                {jobs.find((j) => j.id === open)?.note && <p className="mb-2 text-[13px] text-[var(--bad)]">{jobs.find((j) => j.id === open)!.note}</p>}
                <ul className="divide-y divide-[var(--border)]">
                  {items.map((i) => {
                    const [label, color] = STATUS[i.status] || [i.status, ''];
                    return (
                      <li key={i.id} className="flex flex-wrap items-center justify-between gap-x-3 py-2.5">
                        <span className="min-w-0 truncate text-[14px]"><b>{i.person_name}</b> · {who(i.kind)} · {i.phone}</span>
                        <span className={cn('text-[13px] font-semibold', color)}>{label}{i.seconds ? ` · ${i.seconds} s` : ''}</span>
                        {i.detail && i.status !== 'answered' && <span className="w-full text-[12.5px] text-[var(--muted-foreground)]">{i.detail}</span>}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </Card>
        </div>

        <CallDialog
          studentId={callFor}
          onClose={() => {
            setCallFor(null);
            void autoCallApi.jobs().then((j) => {
              setJobs(j);
              setOpen(j[0]?.id ?? null);
            }).catch(() => undefined);
          }}
        />

        <Dialog open={!!confirm} onOpenChange={(v) => !v && setConfirm('')}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{confirm === 'start' ? 'Qo‘ng‘iroq boshlansinmi?' : 'Akkaunt uzilsinmi?'}</DialogTitle>
              <DialogDescription>
                {confirm === 'start'
                  ? `${targets?.length ?? 0} ta odamga navbat bilan qo‘ng‘iroq qilinadi (kunlik chegara ${settings.daily_limit}). Ko‘p qo‘ng‘iroq qilgan akkauntni Telegram bloklashi mumkin.`
                  : 'Qo‘ng‘iroqlar to‘xtaydi va panel bu akkauntdan chiqadi.'}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirm('')}>Bekor qilish</Button>
              <Button onClick={confirm === 'start' ? start : disconnect}>{confirm === 'start' ? 'Boshlash' : 'Uzish'}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </PageShell>
    </Layout>
  );
}
