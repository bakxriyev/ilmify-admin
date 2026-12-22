'use client';
// The coin-market product editor, shared by the super admin (any center) and a center's own admin.
import { useState } from 'react';
import toast from 'react-hot-toast';
import { ImagePlus, Loader2, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { apiError, fileUrl, type MarketProduct, type ProductInput } from '@/services/superApi';
import { useObjectUrl } from '@/components/super/useObjectUrl';

export const SUGGESTED_CATEGORIES = ['Apple', 'Samsung', 'Kitoblar', 'Maxsus takliflar', 'Merch'];

export interface ProductOps {
  create: (p: ProductInput) => Promise<MarketProduct>;
  update: (id: number, p: Partial<ProductInput>) => Promise<MarketProduct>;
  remove: (id: number) => Promise<{ deleted: boolean; hidden?: boolean }>;
}

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

export function ProductDialog({
  ops, product, categories, onClose, onSaved, onDeleted,
}: {
  ops: ProductOps;
  product: MarketProduct | 'new' | null;
  categories: string[];
  onClose: () => void;
  onSaved: (p: MarketProduct) => void;
  onDeleted: (id: number, hidden: boolean) => void;
}) {
  const p = product && product !== 'new' ? product : null;
  const [f, setF] = useState({ name: '', category: '', description: '', price: '', stock: '', active: true });
  const [img, setImg] = useState<File | null>(null);
  const [removeImg, setRemoveImg] = useState(false);
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState<string>('');

  // Fill the form when a new product is opened.
  const openKey = product === 'new' ? 'new' : p ? `p${p.id}` : '';
  if (openKey !== key) {
    setKey(openKey);
    setF({ name: p?.name || '', category: p?.category || '', description: p?.description || '', price: p ? String(p.price) : '', stock: p ? String(p.stock) : '1', active: p ? p.active : true });
    setImg(null);
    setRemoveImg(false);
  }
  const preview = useObjectUrl(img);

  const current = preview || (!removeImg && p?.image ? fileUrl(p.image) : null);
  const valid = f.name.trim() && Number(f.price) > 0 && Number(f.stock) >= 0 && f.stock !== '';

  const save = async () => {
    setBusy(true);
    try {
      const body = { name: f.name.trim(), category: f.category.trim(), description: f.description.trim(), price: Number(f.price), stock: Number(f.stock), active: f.active, image: img, remove_image: removeImg && !img ? true : undefined };
      const saved = p ? await ops.update(p.id, body) : await ops.create(body);
      onSaved(saved);
      toast.success(p ? 'Mahsulot yangilandi' : 'Mahsulot qo‘shildi');
      onClose();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!product} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto outline-none [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>{p ? 'Mahsulotni tahrirlash' : 'Yangi mahsulot'}</DialogTitle>
          <DialogDescription>Narx coinda. «Soni» tugasa, mahsulot «Tugagan» bo‘lib ko‘rinadi.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-[132px_1fr]">
          <div className="relative">
            <label className="grid aspect-square w-full cursor-pointer place-items-center overflow-hidden rounded-[18px] border border-dashed border-[var(--border-strong)] text-[var(--faint)] hover:border-[var(--accent)] hover:text-[var(--accent-ink)] max-sm:w-32">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {current ? <img src={current} alt="" className="size-full object-cover" /> : <span className="flex flex-col items-center gap-1 text-[12px]"><ImagePlus className="size-5" /> Rasm</span>}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { setImg(e.target.files?.[0] || null); setRemoveImg(false); }} />
            </label>
            {current && (
              <button type="button" aria-label="Rasmni olib tashlash" onClick={() => { setImg(null); setRemoveImg(true); }} className="lg-control absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full max-sm:left-[116px] max-sm:right-auto">
                <X className="size-3.5" />
              </button>
            )}
          </div>
          <div className="grid gap-3">
            <Field label="Nomi" id="p-n"><Input id="p-n" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Masalan, AirPods Pro" /></Field>
            <Field label="Kategoriya" id="p-c">
              <Input id="p-c" list="p-cats" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} placeholder="Apple, Kitoblar, Merch…" />
              <datalist id="p-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Narx, coin" id="p-pr"><Input id="p-pr" inputMode="numeric" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value.replace(/\D/g, '') })} /></Field>
              <Field label="Soni" id="p-st"><Input id="p-st" inputMode="numeric" value={f.stock} onChange={(e) => setF({ ...f, stock: e.target.value.replace(/\D/g, '') })} /></Field>
            </div>
          </div>
        </div>
        <Field label="Tavsif" id="p-d"><Textarea id="p-d" rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Ixtiyoriy" /></Field>
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-[var(--border)] px-4 py-3">
          <span className="text-[14px] font-medium">Marketda ko‘rinsin</span>
          <Switch checked={f.active} onCheckedChange={(v) => setF({ ...f, active: v })} aria-label="Marketda ko‘rinsin" />
        </label>
        <DialogFooter className="flex-row gap-2 sm:justify-between">
          {p ? (
            <Button
              variant="ghost"
              className="mr-auto text-[var(--bad)] hover:text-[var(--bad)]"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await ops.remove(p.id);
                  onDeleted(p.id, !!r.hidden);
                  toast.success(r.hidden ? 'Buyurtmalari bor, shuning uchun yashirildi' : 'O‘chirildi');
                  onClose();
                } catch (e) {
                  toast.error(apiError(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Trash2 /> O‘chirish
            </Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
            <Button disabled={!valid || busy} onClick={save}>{busy && <Loader2 className="animate-spin" />} Saqlash</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

