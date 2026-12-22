'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { FileText, Loader2, Pencil, Plus, Send, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Panel, PageLoader } from '@/components/kit';
import { tgAdminApi, apiMessage, type TgTemplate } from '@/services/tgAdminApi';
import { STARTER_TEMPLATES } from '@/lib/tgStarters';

export default function TemplatesPage() {
  const [list, setList] = useState<TgTemplate[] | null>(null);
  const [edit, setEdit] = useState<{ id?: number; name: string; content: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    tgAdminApi.templates().then(setList).catch((e) => {
      setList([]);
      toast.error(apiMessage(e));
    });
  }, []);

  const save = async () => {
    if (!edit) return;
    if (!edit.name.trim() || !edit.content.trim()) return toast.error('Nom va matnni yozing');
    setBusy(true);
    try {
      setList(await tgAdminApi.saveTemplate({ id: edit.id, name: edit.name.trim(), content: edit.content.trim() }));
      toast.success(edit.id ? 'Shablon yangilandi' : 'Shablon qoʻshildi');
      setEdit(null);
    } catch (e) {
      toast.error(apiMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (t: TgTemplate) => {
    if (!window.confirm(`«${t.name}» shablonini oʻchirasizmi?`)) return;
    try {
      setList(await tgAdminApi.deleteTemplate(t.id));
      toast.success('Oʻchirildi');
    } catch (e) {
      toast.error(apiMessage(e));
    }
  };

  const addStarters = async () => {
    setBusy(true);
    try {
      let next = list || [];
      for (const s of STARTER_TEMPLATES.filter((s) => !next.some((t) => t.name === s.name))) next = await tgAdminApi.saveTemplate(s);
      setList(next);
      toast.success('Tayyor shablonlar qoʻshildi');
    } catch (e) {
      toast.error(apiMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!list) return <Panel><PageLoader inline /></Panel>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-[13.5px] text-[var(--muted-foreground)]">Tez-tez yuboriladigan xabarlar. <code className="text-[#1e96c8]">{'{ism}'}</code> oʻrniga har kimning ismi qoʻyiladi.</p>
        {STARTER_TEMPLATES.some((s) => !list.some((t) => t.name === s.name)) && (
          <Button variant="outline" size="sm" onClick={addStarters} disabled={busy}><Sparkles /> Tayyor shablonlar</Button>
        )}
        <Button size="sm" onClick={() => setEdit({ name: '', content: '' })}><Plus /> Yangi shablon</Button>
      </div>

      {list.length === 0 ? (
        <Panel>
          <div className="px-6 py-14 text-center">
            <FileText className="mx-auto size-8 text-[var(--faint)]" strokeWidth={1.6} />
            <p className="mt-3 font-semibold">Shablon yoʻq</p>
            <p className="mx-auto mt-1 max-w-sm text-[13.5px] text-[var(--muted-foreground)]">«Tayyor shablonlar»ni bosing yoki oʻzingiznikini yozing.</p>
          </div>
        </Panel>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((t, i) => (
            <li key={t.id} className="kit-rise lg-surface flex flex-col rounded-[20px] p-4" style={{ ['--i' as string]: 2 + i }}>
              <div className="flex items-start gap-2">
                <p className="min-w-0 flex-1 truncate text-[15px] font-semibold">{t.name}</p>
                <button type="button" aria-label="Tahrirlash" onClick={() => setEdit(t)} className="grid size-8 place-items-center rounded-[10px] text-[var(--muted-foreground)] hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]"><Pencil className="size-4" /></button>
                <button type="button" aria-label="Oʻchirish" onClick={() => remove(t)} className="grid size-8 place-items-center rounded-[10px] text-[var(--bad)] hover:bg-[color-mix(in_oklab,var(--bad)_8%,transparent)]"><Trash2 className="size-4" /></button>
              </div>
              <p className="mt-2 line-clamp-4 flex-1 whitespace-pre-wrap text-[13.5px] leading-relaxed text-[var(--muted-foreground)]">{t.content}</p>
              <Button asChild variant="outline" size="sm" className="mt-3 self-start">
                <Link href={`/telegram-bot/send?tpl=${t.id}`}><Send /> Shu bilan yuborish</Link>
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{edit?.id ? 'Shablonni tahrirlash' : 'Yangi shablon'}</DialogTitle>
            <DialogDescription>{'{ism}'}, {'{familiya}'}, {'{markaz}'}, {'{login}'}, {'{parol}'}, {'{havola}'} oʻrniga yuborishda tegishli maʼlumot qoʻyiladi.</DialogDescription>
          </DialogHeader>
          {edit && (
            <div className="space-y-3">
              <Input autoFocus value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="Nomi, masalan: Toʻlov eslatmasi" />
              <textarea
                value={edit.content}
                onChange={(e) => setEdit({ ...edit, content: e.target.value.slice(0, 3500) })}
                rows={7}
                placeholder="Assalomu alaykum, {ism}! …"
                className="w-full resize-y rounded-[12px] border border-[var(--border)] bg-[var(--card)] px-3 py-2.5 text-[14px] leading-relaxed outline-none focus:border-[#2aabee] focus:ring-[3px] focus:ring-[#2aabee22]"
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEdit(null)}>Bekor qilish</Button>
            <Button onClick={save} disabled={busy}>{busy && <Loader2 className="animate-spin" />} Saqlash</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
