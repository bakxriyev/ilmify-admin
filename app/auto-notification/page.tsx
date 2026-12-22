'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Loader2, PhoneOff, Plus, RefreshCw, Save, Send, X, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PageHeader, PageLoader, PageShell } from '@/components/kit';
import { autoNotificationApi, type ReminderConfig, type ReminderLog, type ReminderPreview } from '@/services/autoNotificationApi';
import { PRESETS, VARIABLES, renderReminder, type Stage } from '@/lib/reminderTemplates';
import { smsApi } from '@/services/smsApi';
import { apiError } from '@/services/superApi';
import { cn } from '@/lib/utils';

const STAGES: Array<{ id: Stage; label: string; key: 'template_before' | 'template_due' | 'message_template' }> = [
  { id: 'before', label: 'Oldindan eslatma', key: 'template_before' },
  { id: 'due', label: 'To‘lov kuni', key: 'template_due' },
  { id: 'overdue', label: 'Kechikkanda', key: 'message_template' },
];
const RECIPIENTS = [
  ['to_student', 'O‘quvchining o‘ziga', 'Botga o‘quvchi sifatida kirgan bo‘lsa'],
  ['to_parents', 'Ota-onaga', 'Botga ota-ona sifatida kirgan bo‘lsa'],
  ['to_family', 'Oila guruhiga', 'Bot qo‘shilgan oila guruhlari'],
  ['to_class', 'O‘quv guruhiga', 'Qarzdorlar ro‘yxati bitta xabar bo‘lib boradi — uni guruhdagilar hammasi ko‘radi'],
] as const;
/** Shown in the live preview while nobody owes anything. */
const SAMPLE: Record<string, string> = {
  toliq_ism: 'Aliyev Vali', ism: 'Vali', familiya: 'Aliyev', markaz: 'O‘quv markaz', guruh: 'Ingliz tili A1', summa: '400 000',
  oylar: 'Yanvar 2027', oy: 'Yanvar', kun: '5', muddat: '1-yanvar', qachon: 'ertaga', tel: '+998901234567',
};

const som = (n: number) => `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so‘m`;
const stamp = (d: string) => new Date(d).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', '');

type Form = Omit<ReminderConfig, 'send_times'> & { times: string[] };

function toForm(c: ReminderConfig): Form {
  let times: string[] = [];
  try {
    times = JSON.parse(c.send_times || '[]');
  } catch {
    /* an unreadable list is shown as empty */
  }
  const { send_times: _times, ...rest } = c;
  return { ...rest, contact_phones: c.contact_phones || '', times };
}

function Card({ step, title, hint, children }: { step?: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="lg-surface rounded-[22px] p-4 md:p-5">
      <div className="mb-3 flex items-start gap-3">
        {step != null && <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[13px] font-semibold text-[var(--accent)]">{step}</span>}
        <div>
          <h2 className="text-[16px] font-semibold leading-7">{title}</h2>
          {hint && <p className="text-[13px] text-[var(--muted-foreground)]">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2.5">
      <span className="min-w-0">
        <span className="block text-[14px] font-medium">{label}</span>
        {hint && <span className="block text-[12.5px] text-[var(--muted-foreground)]">{hint}</span>}
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

function NumberField({ label, hint, value, min, max, onChange }: { label: string; hint: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-medium">{label}</span>
      <Input
        type="number"
        min={min}
        max={max}
        value={Number.isNaN(value) ? '' : value}
        onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))}
      />
      <span className="mt-1 block text-[12px] text-[var(--muted-foreground)]">{hint}</span>
    </label>
  );
}

export default function AutoNotificationPage() {
  const [centerId, setCenterId] = useState(0);
  const [form, setForm] = useState<Form | null>(null);
  const [saved, setSaved] = useState('');
  const [preview, setPreview] = useState<ReminderPreview | null>(null);
  const [previewFailed, setPreviewFailed] = useState('');
  const [tab, setTab] = useState<'setup' | 'who' | 'history'>('setup');
  const [stage, setStage] = useState<Stage>('overdue');
  const [time, setTime] = useState('');
  const [busy, setBusy] = useState<'' | 'save' | 'send'>('');
  const [confirm, setConfirm] = useState(false);
  const [failed, setFailed] = useState('');
  const [smsTemplates, setSmsTemplates] = useState<Array<{ id: string; title: string }>>([]);
  const [logs, setLogs] = useState<{ data: ReminderLog[]; total: number } | null>(null);
  const [stats, setStats] = useState<Awaited<ReturnType<typeof autoNotificationApi.getStats>> | null>(null);
  const [page, setPage] = useState(1);
  const area = useRef<HTMLTextAreaElement>(null);

  const loadPreview = useCallback(async (cid: number) => {
    setPreview(null);
    setPreviewFailed('');
    try {
      setPreview(await autoNotificationApi.preview(cid));
    } catch (e) {
      setPreviewFailed(apiError(e, 'Qarzdorlar ro‘yxatini hisoblab bo‘lmadi'));
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const cid = Number(JSON.parse(localStorage.getItem('admin') || '{}').center_id) || 0;
      if (!cid) return setFailed('Markaz aniqlanmadi');
      setCenterId(cid);
      const f = toForm(await autoNotificationApi.getConfig(cid));
      setForm(f);
      setSaved(JSON.stringify(f));
      setFailed('');
      void loadPreview(cid);
      smsApi.getTemplates().then((t) => setSmsTemplates(t || [])).catch(() => undefined);
    } catch (e) {
      setFailed(apiError(e, 'Sozlamalarni yuklab bo‘lmadi'));
    }
  }, [loadPreview]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadHistory = useCallback(async (cid: number, p: number) => {
    try {
      const [l, s] = await Promise.all([autoNotificationApi.getLogs(cid, p), autoNotificationApi.getStats(cid)]);
      setLogs(l);
      setStats(s);
    } catch (e) {
      toast.error(apiError(e, 'Tarixni yuklab bo‘lmadi'));
    }
  }, []);

  useEffect(() => {
    if (tab === 'history' && centerId) void loadHistory(centerId, page);
  }, [tab, centerId, page, loadHistory]);

  if (!form) {
    return (
      <Layout>
        {failed ? (
          <PageShell>
            <p className="py-16 text-center text-[14px] text-[var(--bad)]">{failed}</p>
          </PageShell>
        ) : (
          <PageLoader />
        )}
      </Layout>
    );
  }

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const dirty = JSON.stringify(form) !== saved;
  const current = STAGES.find((s) => s.id === stage)!;
  const text = form[current.key] || '';
  const example = preview?.debtors.find((d) => d.stage === stage)?.vars ?? {
    ...SAMPLE,
    markaz: preview?.center || SAMPLE.markaz,
    admin_tel: form.contact_phones || preview?.contacts || '+998901112233',
  };
  const connected = (r: ReminderPreview['debtors'][number]['recipients']) => r.student + r.parent + r.family > 0;
  const unconnected = preview?.debtors.filter((d) => !connected(d.recipients)).length ?? 0;

  const save = async () => {
    setBusy('save');
    try {
      const { times, ...rest } = form;
      const f = toForm(await autoNotificationApi.updateConfig(centerId, { ...rest, send_times: times }));
      setForm(f);
      setSaved(JSON.stringify(f));
      toast.success('Saqlandi');
      void loadPreview(centerId);
    } catch (e) {
      toast.error(apiError(e, 'Saqlashda xatolik'));
    } finally {
      setBusy('');
    }
  };

  const sendNow = async () => {
    setConfirm(false);
    setBusy('send');
    try {
      const r = await autoNotificationApi.triggerManual(centerId);
      toast.success(r.message, { duration: 8000 });
      setPage(1);
      if (tab === 'history') void loadHistory(centerId, 1);
    } catch (e) {
      toast.error(apiError(e, 'Yuborishda xatolik'));
    } finally {
      setBusy('');
    }
  };

  const addTime = () => {
    if (!time) return;
    if (form.times.includes(time)) return void toast.error('Bu vaqt qo‘shilgan');
    set('times', [...form.times, time].sort());
    setTime('');
  };

  const insert = (name: string) => {
    const el = area.current;
    const at = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? at;
    set(current.key, `${text.slice(0, at)}{${name}}${text.slice(end)}`);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + name.length + 2, at + name.length + 2);
    });
  };

  const dueDay = form.due_day || 1;
  const summary = !form.enabled
    ? 'O‘chirilgan: xabarlar o‘zi ketmaydi.'
    : !form.times.length
      ? 'Vaqt qo‘shilmagan: xabar ketmaydi.'
      : `Har oyning ${dueDay}-kuni to‘lov kuni. ${form.days_before ? `${form.days_before} kun oldin eslatiladi, ` : ''}to‘lov kuni va kechikkandan keyin ${
          form.repeat_days > 1 ? `har ${form.repeat_days} kunda` : 'har kuni'
        } soat ${form.times.join(', ')} da yuboriladi — qarz to‘languncha.`;

  return (
    <Layout>
      <PageShell>
        <PageHeader
          title="Avto bildirishnomalar"
          subtitle="To‘lov haqida o‘quvchi, ota-ona va guruhlarga Telegram orqali eslatma"
          actions={
            <Button variant="outline" disabled={!!busy || !preview?.debtors.length || dirty} onClick={() => setConfirm(true)}>
              {busy === 'send' ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              {busy === 'send' ? 'Yuborilmoqda…' : 'Hozir yuborish'}
            </Button>
          }
        />

        <div className={cn('mt-4 rounded-[16px] px-4 py-3 text-[13.5px]', form.enabled && form.times.length ? 'bg-[var(--accent-soft)]' : 'bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]')}>
          {summary}
          {dirty && <span className="ml-1 font-semibold text-[var(--bad)]">O‘zgarishlar hali saqlanmagan.</span>}
        </div>

        <div className="mt-4 flex gap-1 overflow-x-auto">
          {(
            [
              ['setup', 'Sozlash'],
              ['who', `Kimga ketadi${preview ? ` (${preview.debtors.length})` : ''}`],
              ['history', 'Tarix'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={cn('h-9 shrink-0 rounded-full px-4 text-[13.5px] font-medium', tab === id ? 'bg-[var(--accent)] text-white' : 'text-[var(--muted-foreground)] hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]')}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'setup' && (
          <div className="mt-4 space-y-4">
            <div className="grid gap-4 lg:grid-cols-2">
              <Card step={1} title="Qachon yuborilsin">
                <Toggle label="Avtomatik yuborish" checked={form.enabled} onChange={(v) => set('enabled', v)} />
                <div className="mt-2 grid gap-3 sm:grid-cols-3">
                  <NumberField label="To‘lov kuni" hint="Oyning nechanchi kuni" min={1} max={28} value={form.due_day} onChange={(n) => set('due_day', n)} />
                  <NumberField label="Oldindan" hint="Necha kun oldin (0 — yo‘q)" min={0} max={10} value={form.days_before} onChange={(n) => set('days_before', n)} />
                  <NumberField label="Kechiksa" hint="Har necha kunda (1 — har kuni)" min={1} max={30} value={form.repeat_days} onChange={(n) => set('repeat_days', n)} />
                </div>
                <p className="mt-4 mb-2 text-[13px] font-medium">Yuborish vaqtlari (Toshkent)</p>
                <div className="flex flex-wrap items-center gap-2">
                  {form.times.map((t) => (
                    <span key={t} className="tabular inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--accent-soft)] pl-3 pr-1.5 text-[13.5px] font-semibold">
                      {t}
                      <button type="button" aria-label={`${t} ni o‘chirish`} className="grid size-5 place-items-center rounded-full hover:bg-black/10" onClick={() => set('times', form.times.filter((x) => x !== t))}>
                        <X className="size-3.5" />
                      </button>
                    </span>
                  ))}
                  <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="w-32" aria-label="Yangi vaqt" />
                  <Button variant="outline" size="sm" onClick={addTime} disabled={!time}>
                    <Plus className="size-4" /> Qo‘shish
                  </Button>
                </div>
              </Card>

              <Card step={2} title="Kimga yuborilsin" hint="Faqat Telegram botga ulanganlarga yetib boradi">
                <div className="divide-y divide-[var(--border)]">
                  <Toggle label="Telegram orqali" checked={form.send_telegram} onChange={(v) => set('send_telegram', v)} />
                  {form.send_telegram && RECIPIENTS.map(([k, label, hint]) => <Toggle key={k} label={label} hint={hint} checked={form[k]} onChange={(v) => set(k, v)} />)}
                  <Toggle label="SMS ham yuborilsin" hint="Faqat to‘lov kuni va kechikkanda, o‘quvchi raqamiga" checked={form.send_sms} onChange={(v) => set('send_sms', v)} />
                </div>
                {form.send_sms && (
                  <select
                    className="mt-2 h-10 w-full rounded-[10px] border border-[var(--border)] bg-[var(--card)] px-3 text-[14px]"
                    value={form.sms_template_category || ''}
                    onChange={(e) => set('sms_template_category', e.target.value)}
                    aria-label="SMS shabloni"
                  >
                    <option value="debt_reminder">SMS shabloni: qarz eslatmasi</option>
                    {smsTemplates.filter((t) => t.id !== 'debt_reminder').map((t) => (
                      <option key={t.id} value={t.id}>{t.title}</option>
                    ))}
                  </select>
                )}
                <label className="mt-3 block">
                  <span className="mb-1 block text-[13px] font-medium">Administrator telefonlari (xabarda chiqadi)</span>
                  <Input value={form.contact_phones || ''} onChange={(e) => set('contact_phones', e.target.value)} placeholder={preview?.contacts || '+998 90 123 45 67, +998 91 123 45 67'} />
                  <span className="mt-1 block text-[12px] text-[var(--muted-foreground)]">Bo‘sh qoldirilsa, markaz raqami olinadi</span>
                </label>
              </Card>
            </div>

            <Card step={3} title="Xabar matni" hint="Tayyor shablonni tanlang yoki o‘zingiz yozing">
              <div className="mb-3 flex flex-wrap gap-1">
                {STAGES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStage(s.id)}
                    className={cn('h-8 rounded-full px-3.5 text-[13px] font-medium', stage === s.id ? 'bg-[var(--foreground)] text-[var(--background)]' : 'bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]')}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[12.5px] text-[var(--muted-foreground)]">Shablonlar:</span>
                    {PRESETS[stage].map((p) => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => set(current.key, p.text)}
                        className={cn('h-7 rounded-full border px-3 text-[12.5px]', text === p.text ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold' : 'border-[var(--border)]')}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                  <Textarea ref={area} value={text} onChange={(e) => set(current.key, e.target.value)} rows={11} maxLength={3000} className="text-[14px]" />
                  <div className="flex flex-wrap gap-1.5">
                    {VARIABLES.map(([k, label]) => (
                      <button key={k} type="button" onClick={() => insert(k)} className="h-7 rounded-full bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] px-2.5 text-[12px] hover:bg-[var(--accent-soft)]">
                        + {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="min-w-0 rounded-[16px] bg-[color-mix(in_oklab,#2aabee_14%,transparent)] p-4">
                  <p className="mb-2 text-[12.5px] text-[var(--muted-foreground)]">Telegramda shunday ko‘rinadi</p>
                  {/* renderReminder escapes everything but <b> and <i> */}
                  <div
                    className="whitespace-pre-wrap break-words rounded-[14px] rounded-bl-[4px] bg-[var(--card)] p-3 text-[14px] leading-relaxed shadow-sm"
                    dangerouslySetInnerHTML={{ __html: renderReminder(text || PRESETS[stage][0].text, example) }}
                  />
                </div>
              </div>
            </Card>

            <div className="flex justify-end pb-16">
              <Button onClick={save} disabled={!!busy || !dirty}>
                {busy === 'save' ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
                Saqlash
              </Button>
            </div>
          </div>
        )}

        {tab === 'who' && (
          <div className="mt-4">
            <Card title="Hozir eslatma oladigan o‘quvchilar" hint="Saqlangan sozlamalar bo‘yicha hisoblanadi">
              <Button variant="outline" size="sm" className="mb-3" onClick={() => void loadPreview(centerId)}>
                <RefreshCw className="size-4" /> Qayta hisoblash
              </Button>
              {previewFailed ? (
                <p className="py-8 text-center text-[14px] text-[var(--bad)]">{previewFailed}</p>
              ) : !preview ? (
                <PageLoader inline label="Hisoblanmoqda" />
              ) : !preview.debtors.length ? (
                <p className="py-8 text-center text-[14px] text-[var(--muted-foreground)]">Hozir qarzdor yo‘q.</p>
              ) : (
                <>
                  {unconnected > 0 && (
                    <p className="mb-2 flex items-center gap-2 text-[13px] text-[var(--bad)]">
                      <AlertTriangle className="size-4 shrink-0" /> {unconnected} ta o‘quvchi botga ulanmagan — ularga Telegram xabar bormaydi.
                    </p>
                  )}
                  <ul className="divide-y divide-[var(--border)]">
                    {preview.debtors.map((d) => (
                      <li key={d.student_id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-[14.5px] font-semibold">{d.vars.toliq_ism}</p>
                          <p className="text-[12.5px] text-[var(--muted-foreground)]">{d.vars.guruh} · {d.phone || 'raqamsiz'}</p>
                        </div>
                        <div className="text-right">
                          <p className="tabular text-[14.5px] font-semibold">{som(d.amount)}</p>
                          <p className={cn('text-[12.5px]', d.days > 0 ? 'text-[var(--bad)]' : 'text-[var(--muted-foreground)]')}>
                            {d.days > 0 ? `${d.days} kun kechikdi` : `muddat ${d.vars.qachon}`}
                          </p>
                        </div>
                        <p className="w-full text-[12.5px] text-[var(--muted-foreground)]">
                          {connected(d.recipients)
                            ? `Boradi: ${[d.recipients.student && 'o‘quvchiga', d.recipients.parent && 'ota-onaga', d.recipients.family && 'oila guruhiga'].filter(Boolean).join(', ')}`
                            : 'Botga ulanmagan'}
                        </p>
                      </li>
                    ))}
                  </ul>
                  {preview.class_chats > 0 && <p className="mt-2 text-[13px] text-[var(--muted-foreground)]">Yana {preview.class_chats} ta o‘quv guruhiga qarzdorlar ro‘yxati boradi.</p>}
                </>
              )}
            </Card>
          </div>
        )}

        {tab === 'history' && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                ['Bugun', stats?.todayLogs],
                ['Yetib bordi', stats?.totalSent],
                ['Yetib bormadi', stats?.totalFailed],
                ['Botga ulanmagan', stats?.noTelegram],
              ].map(([label, n]) => (
                <div key={String(label)} className="lg-surface rounded-[18px] p-4">
                  <p className="tabular text-[22px] font-semibold">{n ?? '—'}</p>
                  <p className="text-[12.5px] text-[var(--muted-foreground)]">{label}</p>
                </div>
              ))}
            </div>
            <Card title="Yuborilgan xabarlar">
              {!logs ? (
                <PageLoader inline />
              ) : !logs.data.length ? (
                <p className="py-8 text-center text-[14px] text-[var(--muted-foreground)]">Hali xabar yuborilmagan.</p>
              ) : (
                <ul className="divide-y divide-[var(--border)]">
                  {logs.data.map((l) => (
                    <li key={l.id}>
                      <details className="py-2.5">
                        <summary className="flex cursor-pointer list-none items-center gap-3">
                          {l.telegram_sent ? <CheckCircle2 className="size-4 shrink-0 text-[#16a34a]" /> : l.telegram_chat_id ? <XCircle className="size-4 shrink-0 text-[var(--bad)]" /> : <PhoneOff className="size-4 shrink-0 text-[var(--faint)]" />}
                          <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{l.student_name || `O‘quvchi #${l.student_id}`}</span>
                          <span className="tabular shrink-0 text-[12px] text-[var(--muted-foreground)]">{stamp(l.createdAt)}</span>
                        </summary>
                        <p className="mt-2 whitespace-pre-wrap break-words pl-7 text-[13px] text-[var(--muted-foreground)]">{l.message_text.replace(/<\/?[bi]>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')}</p>
                        {l.telegram_error && <p className="mt-1 pl-7 text-[12.5px] text-[var(--bad)]">{l.telegram_error}</p>}
                      </details>
                    </li>
                  ))}
                </ul>
              )}
              {logs && logs.total > 30 && (
                <div className="mt-3 flex items-center justify-center gap-3">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Oldingi"><ChevronLeft className="size-4" /></Button>
                  <span className="tabular text-[13px]">{page} / {Math.ceil(logs.total / 30)}</span>
                  <Button variant="outline" size="sm" disabled={page >= Math.ceil(logs.total / 30)} onClick={() => setPage(page + 1)} aria-label="Keyingi"><ChevronRight className="size-4" /></Button>
                </div>
              )}
            </Card>
          </div>
        )}

        <Dialog open={confirm} onOpenChange={setConfirm}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Hozir yuborilsinmi?</DialogTitle>
              <DialogDescription>
                {preview?.debtors.length ?? 0} ta qarzdor bo‘yicha xabar darhol ketadi{preview?.class_chats ? ` va ${preview.class_chats} ta o‘quv guruhiga ro‘yxat boradi` : ''}. Yuborilgan xabarni qaytarib bo‘lmaydi.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirm(false)}>Bekor qilish</Button>
              <Button onClick={sendNow}>Yuborish</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </PageShell>
    </Layout>
  );
}
