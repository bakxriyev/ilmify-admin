'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { CircleDot, ExternalLink, Eye, Heart, ImagePlus, Instagram, Link2, Loader2, MoreHorizontal, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import Layout from '@/components/Layout';
import { EmptyState, PageHeader, PageShell, Pager, Panel, PanelBar, PanelTitle, Segmented } from '@/components/kit';
import { dayOf, fail, inputCls } from '@/components/referral/shared';
import { patchCenterFeatures, useCenterFeatures } from '@/components/shell/useCenterFeatures';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { storiesApi, type StoriesResponse, type Story } from '@/services/stories';

const API = process.env.NEXT_PUBLIC_API_URL || 'https://api.ilmify-edu.uz';
const PER = 12;
const MAX_MB = 50;
const IG_BG = 'linear-gradient(45deg, #F9A03F, #E1306C 50%, #8A3AC8)';

const mediaOf = (s: Story) => `${API}/uploads/stories/${s.media_url}`;
const isVideo = (s: Story) => /\.(mp4|webm|ogg|mov|m4v|3gp)$/i.test(s.media_url || '');
const igUrl = (path: string) => `https://www.instagram.com/${path}/`;

export default function StoriesPage() {
  return (
    <Layout>
      <Stories />
    </Layout>
  );
}

function Stories() {
  const [r, setR] = useState<StoriesResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<{ story?: Story } | null>(null);
  const [view, setView] = useState<Story | null>(null);
  const [gone, setGone] = useState<Story | null>(null);

  const load = useCallback(() => {
    storiesApi
      .getAll({ page, limit: PER })
      .then((x) => (setR(x), setFailed(false)))
      .catch(() => setFailed(true));
  }, [page]);
  useEffect(load, [load]);

  const remove = async (s: Story) => {
    try {
      await storiesApi.delete(s.id);
      toast.success('Story o‘chirildi');
      if (r?.data.length === 1 && page > 1) setPage(page - 1);
      else load();
    } catch (e) {
      fail(e, 'O‘chirib bo‘lmadi');
    }
  };

  return (
    <PageShell>
      <PageHeader
        title="Storylar"
        count={r?.total || undefined}
        subtitle="O‘quvchi va ota-onalarning ilovasi hamda saytida bosh sahifaning tepasida chiqadi."
        actions={<Button onClick={() => setForm({})}><Plus /> Story qo‘shish</Button>}
      />

      <div className="mt-5 grid gap-4">
        <InstagramPanel />

        <Panel index={2}>
          <PanelBar><PanelTitle title="Qo‘shilgan storylar" meta={r?.total ? `${r.total} ta` : undefined} /></PanelBar>
          {failed && !r ? (
            <EmptyState icon={CircleDot} title="Storylar yuklanmadi" text="Internetni tekshirib, qayta urinib ko‘ring."><Button variant="outline" onClick={load}>Qayta urinish</Button></EmptyState>
          ) : !r ? (
            <div className="grid place-items-center py-24"><Loader2 className="size-6 animate-spin text-[var(--faint)]" aria-label="Yuklanmoqda" /></div>
          ) : !r.data.length ? (
            <EmptyState icon={CircleDot} title="Hali story yo‘q" text="Rasm yoki video yuklang, yoki Instagramdagi postning havolasini qo‘ying."><Button onClick={() => setForm({})}><Plus /> Story qo‘shish</Button></EmptyState>
          ) : (
            <ul className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 md:p-4 lg:grid-cols-4 2xl:grid-cols-6">
              {r.data.map((s) => <Card key={s.id} s={s} onOpen={() => setView(s)} onEdit={() => setForm({ story: s })} onDelete={() => setGone(s)} />)}
            </ul>
          )}
          {r && r.totalPages > 1 ? <Pager page={page} totalPages={r.totalPages} onPage={setPage} summary={`Jami ${r.total} ta`} /> : null}
        </Panel>
      </div>

      {form ? <StoryForm story={form.story} onClose={() => setForm(null)} onDone={() => (setForm(null), load())} /> : null}
      {view ? <Viewer s={view} onClose={() => setView(null)} /> : null}
      <AlertDialog open={!!gone} onOpenChange={(o) => !o && setGone(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Story o‘chirilsinmi?</AlertDialogTitle>
            <AlertDialogDescription className="[overflow-wrap:anywhere]">«{gone?.title}» ilova va saytdan yo‘qoladi. {gone?.instagram ? 'Instagramdagi postning o‘zi qoladi.' : 'Uni qaytarib bo‘lmaydi.'}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Bekor qilish</AlertDialogCancel>
            <AlertDialogAction className="bg-[#d63a4c] text-white hover:bg-[#bf2f40]" onClick={() => gone && remove(gone)}>O‘chirish</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageShell>
  );
}

function Card({ s, onOpen, onEdit, onDelete }: { s: Story; onOpen: () => void; onEdit: () => void; onDelete: () => void }) {
  return (
    <li className="group relative min-w-0 overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--card)]">
      <button type="button" onClick={onOpen} className="block w-full text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]" aria-label={`${s.title}: ko‘rish`}>
        <span className="relative block aspect-[4/5] w-full overflow-hidden bg-[var(--muted)]">
          {s.instagram ? (
            <span className="grid size-full place-items-center text-white" style={{ background: IG_BG }}><Instagram className="size-14" strokeWidth={1.6} /></span>
          ) : isVideo(s) ? (
            <video src={`${mediaOf(s)}#t=0.1`} muted playsInline preload="metadata" className="size-full object-cover" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaOf(s)} alt="" loading="lazy" className="size-full object-cover" />
          )}
          {isVideo(s) || s.instagram?.startsWith('reel/') ? <span className="absolute bottom-2 left-2 grid size-8 place-items-center rounded-full bg-black/55 text-white"><Play className="size-4 fill-current" /></span> : null}
        </span>
        <span className="block p-3">
          <span className="block truncate text-[14px] font-semibold text-[var(--foreground)]" title={s.title}>{s.title || 'Nomsiz'}</span>
          <span className="tabular mt-1 flex items-center gap-3 text-[12.5px] text-[var(--muted-foreground)]">
            <span className="flex items-center gap-1"><Eye className="size-3.5" aria-label="Ko‘rganlar" /> {s.views || 0}</span>
            <span className="flex items-center gap-1"><Heart className="size-3.5" aria-label="Yoqtirganlar" /> {s.likes || 0}</span>
            <span className="ml-auto hidden truncate sm:block">{s.created_at ? dayOf(s.created_at) : ''}</span>
          </span>
        </span>
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label={`${s.title}: amallar`} className="absolute right-2 top-2 grid size-9 place-items-center rounded-full bg-black/55 text-white outline-none transition-colors hover:bg-black/70 focus-visible:ring-2 focus-visible:ring-white"><MoreHorizontal className="size-4" /></button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onEdit}><Pencil /> Tahrirlash</DropdownMenuItem>
          {s.instagram ? <DropdownMenuItem asChild><a href={igUrl(s.instagram)} target="_blank" rel="noreferrer"><ExternalLink /> Instagramda ochish</a></DropdownMenuItem> : null}
          <DropdownMenuItem className="text-[var(--bad)]" onSelect={onDelete}><Trash2 /> O‘chirish</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

/* ------------------------------------------------------------- instagram */

/** Instagram's own frame of a public profile or post; nobody signs in for it. */
function IgFrame({ path, title }: { path: string; title: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [h, setH] = useState(0);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== 'https://www.instagram.com' || e.source !== ref.current?.contentWindow) return;
      try {
        const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        if (d.type === 'MEASURE' && d.details.height > 0) setH(Math.ceil(d.details.height));
      } catch {}
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);
  return (
    <div className="relative overflow-hidden rounded-[18px] bg-white">
      <iframe ref={ref} src={`${igUrl(path)}${path.includes('/') ? 'embed/captioned/' : 'embed/'}`} title={title} allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen className="block w-full border-0" style={{ height: h || 430 }} />
      {!h ? <div className="pointer-events-none absolute inset-0 grid place-items-center"><Loader2 className="size-6 animate-spin text-[#8a93a5]" /></div> : null}
    </div>
  );
}

function InstagramPanel() {
  const f = useCenterFeatures();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(false);
  const current = f?.instagram ?? null;

  const save = async (username: string) => {
    setBusy(true);
    try {
      const r = await storiesApi.setInstagram(username);
      patchCenterFeatures(r);
      setEdit(false);
      toast.success(r.instagram ? `@${r.instagram} ulandi` : 'Instagram uzildi');
    } catch (e) {
      fail(e, 'Saqlab bo‘lmadi');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel index={1}>
      <div className="grid gap-6 p-4 md:p-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0">
          <span className="grid size-12 place-items-center rounded-[15px] text-white" style={{ background: IG_BG }}><Instagram className="size-6" /></span>
          <h2 className="mt-4 text-[19px] font-semibold tracking-[-0.015em] text-[var(--foreground)] [overflow-wrap:anywhere]">{current ? `@${current} ulangan` : 'Instagramni ulang'}</h2>
          <p className="mt-1.5 max-w-[62ch] text-[14px] leading-[1.55] text-[var(--muted-foreground)]">
            {current
              ? 'Storylar qatorida birinchi bo‘lib Instagram doirasi chiqadi. Instagramga yangi post qo‘ysangiz, u shu yerda o‘zi yangilanadi.'
              : 'Akkaunt nomini yozish kifoya, parol yoki login kerak emas. Oxirgi postlaringiz storylar qatorida va yangiliklarda chiqadi.'}
          </p>
          {f && (!current || edit) ? (
            <form className="mt-4 flex max-w-md flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (name.trim() && !busy) save(name.trim()); }}>
              <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="@akkaunt yoki profil havolasi" aria-label="Instagram akkaunti" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={200} disabled={busy} />
              <Button type="submit" className="h-11" disabled={busy || !name.trim()}>{busy ? <Loader2 className="animate-spin" /> : null} Ulash</Button>
            </form>
          ) : null}
          {current ? (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => { setName(current); setEdit(!edit); }} disabled={busy}>{edit ? 'Bekor qilish' : <><Pencil /> Almashtirish</>}</Button>
              <Button variant="outline" onClick={() => save('')} disabled={busy}>Uzish</Button>
            </div>
          ) : null}
          <p className="mt-4 max-w-[62ch] text-[13px] leading-[1.5] text-[var(--muted-foreground)]">
            {current ? 'Bu yerda postlar ko‘rinmasa, akkaunt yopiq yoki Instagram sozlamalarida saytlarda ko‘rsatish (embed) o‘chirilgan.' : 'Akkaunt ochiq (public) bo‘lishi kerak. Instagramning 24 soatlik storylari emas, post va reelslar chiqadi.'}
          </p>
        </div>
        {current ? <IgFrame key={current} path={current} title={`@${current} Instagramda`} /> : null}
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------- add / edit */

function StoryForm({ story, onClose, onDone }: { story?: Story; onClose: () => void; onDone: () => void }) {
  const [from, setFrom] = useState<'file' | 'instagram'>(story?.instagram ? 'instagram' : 'file');
  const [title, setTitle] = useState(story?.title ?? '');
  const [text, setText] = useState(story?.description ?? '');
  const [link, setLink] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ig = from === 'instagram';

  useEffect(() => {
    if (!file) return setPreview(null);
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const ready = !!title.trim() && (!!story || (ig ? !!link.trim() : !!file));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    try {
      if (story) await storiesApi.update(story.id, { title: title.trim(), description: text.trim(), file: file ?? undefined });
      else if (ig) await storiesApi.addInstagram({ title: title.trim(), instagram_url: link.trim() });
      else await storiesApi.upload({ title: title.trim(), description: text.trim(), file: file! });
      toast.success(story ? 'Story saqlandi' : 'Story qo‘shildi');
      onDone();
    } catch (err) {
      fail(err, 'Saqlab bo‘lmadi');
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <form onSubmit={save} className="grid min-w-0 gap-5">
          <DialogHeader>
            <DialogTitle>{story ? 'Storyni tahrirlash' : 'Yangi story'}</DialogTitle>
            <DialogDescription>{ig ? 'Instagramdagi ochiq post yoki reels ilova va saytda ochiladi.' : 'Rasm yoki video ilova va saytda to‘liq ekranda ochiladi.'}</DialogDescription>
          </DialogHeader>
          {!story ? (
            <Segmented value={from} onChange={(v) => setFrom(v as typeof from)} id="story-from" options={[{ value: 'file', label: 'Rasm yoki video' }, { value: 'instagram', label: 'Instagram post' }]} />
          ) : null}
          {ig && !story ? (
            <label className="grid gap-1.5 text-[13px] font-medium">
              Post havolasi
              <input value={link} onChange={(e) => setLink(e.target.value)} className={inputCls} placeholder="https://www.instagram.com/p/..." inputMode="url" autoCapitalize="none" spellCheck={false} disabled={busy} />
              <span className="font-normal text-[var(--muted-foreground)]">Instagramda postni oching: Ulashish, keyin Havolani nusxalash.</span>
            </label>
          ) : !ig ? (
            <label className="group grid cursor-pointer gap-1.5 text-[13px] font-medium">
              {story ? 'Rasm yoki video (almashtirish shart emas)' : 'Rasm yoki video'}
              <span className="kit-field relative grid h-44 place-items-center overflow-hidden rounded-[14px] text-[var(--muted-foreground)] group-focus-within:ring-2 group-focus-within:ring-[var(--accent)]">
                {preview && file ? (
                  file.type.startsWith('video') ? <video src={preview} muted playsInline className="size-full object-contain" /> : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={preview} alt="" className="size-full object-contain" />
                  )
                ) : (
                  <span className="flex flex-col items-center gap-2 px-4 text-center font-normal"><ImagePlus className="size-6" /> Fayl tanlash, {MAX_MB} MB gacha</span>
                )}
              </span>
              <input
                type="file" accept="image/*,video/*" className="sr-only" disabled={busy}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  if (f.size > MAX_MB * 1024 * 1024) return void toast.error(`Fayl ${MAX_MB} MB dan katta`);
                  setFile(f);
                }}
              />
              {file ? <span className="truncate font-normal text-[var(--muted-foreground)]">{file.name}</span> : null}
            </label>
          ) : null}
          <label className="grid gap-1.5 text-[13px] font-medium">
            Nomi
            <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} placeholder="Doira ostida chiqadi" maxLength={120} disabled={busy} />
          </label>
          {!ig ? (
            <label className="grid gap-1.5 text-[13px] font-medium">
              Matn (ixtiyoriy)
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} className={`${inputCls} h-auto resize-y py-2.5`} disabled={busy} />
            </label>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Bekor qilish</Button>
            <Button type="submit" disabled={!ready || busy}>{busy ? <Loader2 className="animate-spin" /> : ig && !story ? <Link2 /> : null} {story ? 'Saqlash' : 'Qo‘shish'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Viewer({ s, onClose }: { s: Story; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="pr-6 [overflow-wrap:anywhere]">{s.title || 'Story'}</DialogTitle>
          <DialogDescription className="tabular">{s.views || 0} marta ko‘rilgan, {s.likes || 0} ta yoqtirgan</DialogDescription>
        </DialogHeader>
        {s.instagram ? (
          <IgFrame path={s.instagram} title={s.title} />
        ) : isVideo(s) ? (
          <video src={mediaOf(s)} controls autoPlay playsInline className="max-h-[62dvh] w-full rounded-[14px] bg-black" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mediaOf(s)} alt={s.title} className="max-h-[62dvh] w-full rounded-[14px] object-contain" />
        )}
        {s.description ? <p className="whitespace-pre-line text-[14px] text-[var(--muted-foreground)] [overflow-wrap:anywhere]">{s.description}</p> : null}
      </DialogContent>
    </Dialog>
  );
}
