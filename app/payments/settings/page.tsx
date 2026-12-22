'use client';

import { useEffect, useState } from 'react';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { academySettingsApi, type AcademySettings } from '@/services/academySettingsApi';
import { receiptApi, type ReceiptView } from '@/services/receiptApi';
import { educationCentersApi } from '@/services/educationCentersApi';
import { printReceipt } from '@/lib/printReceipt';
import { ReceiptPaper as Paper } from '@/components/payments/ReceiptPaper';
import {
  Building2,
  Save,
  RefreshCw,
  Printer,
  Smartphone,
  Globe,
  Instagram,
  ShieldCheck,
  Phone,
  Mail,
  Clock,
  MapPin,
  MessageCircle,
  ImageIcon,
  UploadCloud,
  X as XIcon,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  FileText,
} from 'lucide-react';
import toast from 'react-hot-toast';

type SettingsForm = Partial<AcademySettings>;

/** Shrinks a picture: small enough to store, and a PNG the bot's PDF can carry. */
async function toLogo(file: Blob) {
  const url = URL.createObjectURL(file);
  try {
    const img = new window.Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 320 / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

const TABS = [
  { id: 'main', label: 'Asosiy', icon: Building2 },
  { id: 'contact', label: "Aloqa va tarmoqlar", icon: Phone },
  { id: 'receipt', label: 'Chek matni', icon: FileText },
  { id: 'logo', label: 'Logotip', icon: ImageIcon },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function AcademySettingsPage() {
  const [settings, setSettings] = useState<AcademySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<SettingsForm>({});
  const [activeTab, setActiveTab] = useState<TabId>('main');
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [sample, setSample] = useState<ReceiptView | null>(null);
  const [sampleError, setSampleError] = useState('');

  // The sample follows the typing: the server lays it out exactly as it will a real receipt.
  useEffect(() => {
    if (loading) return;
    let stale = false;
    const timer = setTimeout(() => {
      receiptApi
        .preview(form)
        .then((v) => !stale && (setSample(v), setSampleError('')))
        .catch(() => !stale && setSampleError('Namunani yuklab bo‘lmadi'));
    }, 350);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [form, loading]);

  const saveLogo = async (logo: string) => {
    const data = await academySettingsApi.update({ logo });
    setSettings(data);
    setForm((f) => ({ ...f, logo: data.logo }));
  };

  // No receipt logo yet: take the center's own. It is often a .webp, which the bot's PDF cannot
  // draw, so a PNG copy is kept with the receipt settings.
  const adoptCenterLogo = async (centerId: number) => {
    try {
      const center = await educationCentersApi.getById(centerId);
      if (!center.logo) return;
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'https://api.ilmify-edu.uz'}/uploads/centers/${center.logo}`);
      if (!res.ok) return;
      await saveLogo(await toLogo(await res.blob()));
    } catch {
      /* the receipt then shows the first letter; a logo can still be picked by hand */
    }
  };

  const load = async () => {
    try {
      setLoading(true);
      const data = await academySettingsApi.get();
      setSettings(data);
      setForm({ ...data });
      if (!data.logo) void adoptCenterLogo(Number(data.center_id));
    } catch {
      /* noop */
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // Close fullscreen preview with Escape
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setFullscreen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  const save = async () => {
    try {
      setSaving(true);
      const data = await academySettingsApi.update(form as Partial<AcademySettings>);
      setSettings(data);
      toast.success('Sozlamalar saqlandi');
    } catch {
      toast.error('Xatolik yuz berdi');
    } finally {
      setSaving(false);
    }
  };

  const set = <K extends keyof SettingsForm>(key: K, value: SettingsForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleLogoUpload = async (file?: File) => {
    if (!file) return;
    let logo: string;
    try {
      logo = await toLogo(file);
    } catch {
      return void toast.error('Rasmni o‘qib bo‘lmadi');
    }
    // Saved at once: nobody expects to press another button after choosing a picture.
    try {
      await saveLogo(logo);
      toast.success('Logotip saqlandi');
    } catch {
      toast.error('Logotip saqlanmadi');
    }
  };

  const removeLogo = async () => {
    try {
      await saveLogo('');
      toast.success('Logotip o‘chirildi');
    } catch {
      toast.error('O‘chirib bo‘lmadi');
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="p-4 md:p-6 w-full max-w-6xl mx-auto space-y-5">
          <Skeleton className="h-16 rounded-2xl" />
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-5">
            <Skeleton className="h-[520px] rounded-2xl" />
            <Skeleton className="h-[520px] rounded-2xl" />
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-4 md:p-6 w-full max-w-6xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl shadow-sm border border-gray-100 p-4 md:p-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-amber-600 to-amber-700 rounded-xl shadow-sm">
              <Building2 className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Chek ma'lumotlari</h1>
              <p className="text-gray-400 text-xs mt-0.5">Chek va akademiya ma'lumotlarini sozlash</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={load} className="text-xs h-9">
              <RefreshCw className="h-3.5 w-3.5 mr-1" /> Yangilash
            </Button>
            <Button onClick={save} disabled={saving} className="bg-amber-600 hover:bg-amber-700 text-xs h-9">
              <Save className="h-3.5 w-3.5 mr-1" /> {saving ? 'Saqlanmoqda...' : 'Saqlash'}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-5 items-start">
          {/* Left: Tabbed form */}
          <div className="space-y-4">
            {/* Tab bar */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-1.5 flex flex-wrap gap-1.5">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-amber-600 text-white shadow-sm'
                        : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Asosiy */}
            {activeTab === 'main' && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-4">
                <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-amber-600" /> Asosiy ma'lumotlar
                </h3>
                <div>
                  <Label className="text-xs text-gray-500">Akademiya nomi</Label>
                  <textarea
                    value={form.academy_name || ''}
                    onChange={(e) => set('academy_name', e.target.value)}
                    placeholder="Masalan: YES&#10;Learning center"
                    className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 min-h-[60px] resize-y"
                    rows={2}
                  />
                  <p className="text-[9px] text-gray-400 mt-0.5">Enter bilan yangi qatorga o'tishingiz mumkin</p>
                </div>
                <div>
                  <Label className="text-xs text-gray-500 flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> Manzil
                  </Label>
                  <Input
                    value={form.address || ''}
                    onChange={(e) => set('address', e.target.value)}
                    placeholder="Shahar, ko'cha, uy"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs text-gray-500 flex items-center gap-1">
                    <Clock className="h-3 w-3" /> Ish vaqti
                  </Label>
                  <Input
                    value={form.working_hours || ''}
                    onChange={(e) => set('working_hours', e.target.value)}
                    placeholder="Dush-Shan: 09:00 - 20:00"
                    className="mt-1"
                  />
                </div>
              </div>
            )}

            {/* Aloqa va tarmoqlar */}
            {activeTab === 'contact' && (
              <div className="space-y-4">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-4">
                  <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                    <Phone className="h-4 w-4 text-amber-600" /> Aloqa ma'lumotlari
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs text-gray-500">Telefon 1</Label>
                      <Input value={form.phone1 || ''} onChange={(e) => set('phone1', e.target.value)} placeholder="+998 90 123 45 67" className="mt-1" />
                    </div>
                    <div>
                      <Label className="text-xs text-gray-500">Telefon 2</Label>
                      <Input value={form.phone2 || ''} onChange={(e) => set('phone2', e.target.value)} className="mt-1" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs text-gray-500">Telefon 3</Label>
                      <Input value={form.phone3 || ''} onChange={(e) => set('phone3', e.target.value)} className="mt-1" />
                    </div>
                    <div>
                      <Label className="text-xs text-gray-500 flex items-center gap-1">
                        <Mail className="h-3 w-3" /> Email
                      </Label>
                      <Input value={form.email || ''} onChange={(e) => set('email', e.target.value)} placeholder="info@academy.uz" className="mt-1" />
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-4">
                  <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                    <Globe className="h-4 w-4 text-amber-600" /> Ijtimoiy tarmoqlar
                  </h3>
                  <div>
                    <Label className="text-xs text-gray-500 flex items-center gap-1">
                      <Globe className="h-3 w-3" /> Website
                    </Label>
                    <Input value={form.website || ''} onChange={(e) => set('website', e.target.value)} placeholder="https://academy.uz" className="mt-1" />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500 flex items-center gap-1">
                      <MessageCircle className="h-3 w-3" /> Telegram Bot
                    </Label>
                    <Input value={form.telegram_bot_link || ''} onChange={(e) => set('telegram_bot_link', e.target.value)} placeholder="t.me/academy_bot" className="mt-1" />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500 flex items-center gap-1">
                      <Instagram className="h-3 w-3" /> Instagram
                    </Label>
                    <Input value={form.instagram || ''} onChange={(e) => set('instagram', e.target.value)} placeholder="@academy" className="mt-1" />
                  </div>
                </div>
              </div>
            )}

            {/* Chek matni */}
            {activeTab === 'receipt' && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-4">
                <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                  <Printer className="h-4 w-4 text-amber-600" /> Chek sozlamalari
                </h3>
                <div>
                  <Label className="text-xs text-gray-500">Chek sarlavhasi</Label>
                  <Input value={form.receipt_header || ''} onChange={(e) => set('receipt_header', e.target.value)} placeholder="Rasmiy to'lov cheki" className="mt-1" />
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Chek footer (pastki matn)</Label>
                  <Textarea value={form.receipt_footer || ''} onChange={(e) => set('receipt_footer', e.target.value)} rows={2} className="mt-1" />
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Chek izohi</Label>
                  <Textarea value={form.receipt_note || ''} onChange={(e) => set('receipt_note', e.target.value)} rows={2} className="mt-1" />
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Rahmat matni</Label>
                  <Input value={form.receipt_thank_you_text || ''} onChange={(e) => set('receipt_thank_you_text', e.target.value)} placeholder="Xaridingiz uchun rahmat!" className="mt-1" />
                </div>
              <div>
                <Label className="text-xs text-gray-500">Footer text</Label>
                <Textarea value={form.footer_text || ''} onChange={(e) => set('footer_text', e.target.value)} rows={2} className="mt-1" />
              </div>
              <div className="border-t border-gray-100 pt-4 mt-2">
                <h4 className="text-xs font-bold text-gray-800 mb-3">Chek o'lchamlari</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-gray-500">Chek eni (px)</Label>
                    <Input
                      type="number"
                      value={form.receipt_width ?? 320}
                      onChange={(e) => set('receipt_width', Number(e.target.value) || 320)}
                      min={200}
                      max={600}
                      className="mt-1"
                    />
                    <p className="text-[9px] text-gray-400 mt-0.5">200-600 px, standart: 320</p>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Shrift hajmi (px)</Label>
                    <Input
                      type="number"
                      value={form.receipt_font_size ?? 13}
                      onChange={(e) => set('receipt_font_size', Number(e.target.value) || 13)}
                      min={8}
                      max={24}
                      className="mt-1"
                    />
                    <p className="text-[9px] text-gray-400 mt-0.5">8-24 px, standart: 13</p>
                  </div>
                </div>
              </div>
            </div>
          )}

            {/* Logotip */}
            {activeTab === 'logo' && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-4">
                <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                  <ImageIcon className="h-4 w-4 text-amber-600" /> O'quv markaz logotipi
                </h3>
                <p className="text-xs text-gray-400">
                  Logotip chekning yuqori qismida ko'rinadi. PNG yoki SVG, orqa foni shaffof bo'lgani tavsiya etiladi.
                </p>

                {form.logo ? (
                  <div className="flex items-center gap-4">
                    <div className="h-20 w-20 rounded-xl border border-gray-200 bg-gray-50 flex items-center justify-center overflow-hidden">
                      <img src={form.logo} alt="Logo" className="max-h-16 max-w-16 object-contain" />
                    </div>
                    <div className="flex flex-col gap-2">
                      <label className="cursor-pointer">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 border border-amber-200 bg-amber-50 hover:bg-amber-100 rounded-lg px-3 py-1.5 transition-colors">
                          <UploadCloud className="h-3.5 w-3.5" /> Almashtirish
                        </span>
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => { void handleLogoUpload(e.target.files?.[0]); e.target.value = ''; }} />
                      </label>
                      <button
                        onClick={() => void removeLogo()}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:text-red-700"
                      >
                        <XIcon className="h-3.5 w-3.5" /> Logotipni o'chirish
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-gray-200 rounded-xl py-8 cursor-pointer hover:border-amber-300 hover:bg-amber-50/40 transition-colors">
                    <UploadCloud className="h-6 w-6 text-gray-400" />
                    <span className="text-xs text-gray-500 font-medium">Logotipni yuklash uchun bosing</span>
                    <span className="text-[10px] text-gray-400">PNG, JPG yoki SVG — 2MB gacha</span>
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => { void handleLogoUpload(e.target.files?.[0]); e.target.value = ''; }} />
                  </label>
                )}
              </div>
            )}
          </div>

          {/* Right: Live Receipt Preview */}
          <div className="lg:sticky lg:top-6 self-start space-y-2">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                <h4 className="text-xs font-semibold text-gray-600 flex items-center gap-1.5">
                  <Printer className="h-3.5 w-3.5" /> Jonli namuna
                </h4>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.15).toFixed(2)))}
                    className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-50 hover:text-gray-700"
                    title="Kichraytirish"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <span className="text-[10px] text-gray-400 w-8 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
                  <button
                    onClick={() => setZoom((z) => Math.min(1.8, +(z + 0.15).toFixed(2)))}
                    className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-50 hover:text-gray-700"
                    title="Kattalashtirish"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setFullscreen(true)}
                    className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-50 hover:text-gray-700"
                    title="To'liq ekran"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="bg-gradient-to-b from-gray-50 to-gray-100 p-6 flex justify-center overflow-auto max-h-[640px]">
                {sample ? <Paper view={sample} zoom={zoom} /> : <p className="py-10 text-xs text-gray-400">{sampleError || 'Yuklanmoqda…'}</p>}
              </div>

              <div className="px-4 py-3 border-t border-gray-100">
                <Button variant="outline" size="sm" onClick={() => sample && printReceipt(sample)} disabled={!sample} className="w-full text-xs h-8">
                  <Printer className="h-3.5 w-3.5 mr-1.5" /> Sinov chekni chop etish
                </Button>
              </div>
            </div>
            <p className="text-[10px] text-gray-400 text-center px-2">
              Ma'lumotlarni kiritganingizda chek ko'rinishi avtomatik yangilanadi. Bo'sh maydonlar chekda ko'rinmaydi.
            </p>
          </div>
        </div>
      </div>

      {/* Fullscreen zoom modal */}
      {fullscreen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={() => setFullscreen(false)}
        >
          <button
            onClick={() => setFullscreen(false)}
            className="absolute top-5 right-5 p-2 rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <Minimize2 className="h-5 w-5" />
          </button>
          <div className="overflow-auto max-h-full py-8" onClick={(e) => e.stopPropagation()}>
            {sample && <Paper view={sample} zoom={1.5} />}
          </div>
        </div>
      )}
    </Layout>
  );
}