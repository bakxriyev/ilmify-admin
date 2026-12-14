import { CreditCard } from 'lucide-react';
import type { Provider } from '@/services/onlinePaymentsApi';
import { cn } from '@/lib/utils';

export interface Field {
  key: string;
  label: string;
  hint?: string;
  placeholder?: string;
  /** Stored encrypted; never sent back to the browser. */
  secret?: boolean;
  required?: boolean;
  numeric?: boolean;
  multiline?: boolean;
}

export interface ProviderMeta {
  name: string;
  mark: string;
  color: string;
  tint: string;
  blurb: string;
  /** Where the center pastes the webhook URLs. */
  cabinet: string;
  fields: Field[];
  testMode?: boolean;
}

/** Field lists mirror the backend's SPEC; labels are what each provider's cabinet calls them. */
export const PROVIDERS: Record<Provider, ProviderMeta> = {
  payme: {
    name: 'Payme',
    mark: 'P',
    color: '#00a3b4',
    tint: 'rgb(0 186 198 / 0.12)',
    blurb: 'Karta yoki Payme ilovasi orqali. Pul darhol tushadi, qarz o‘zi yopiladi.',
    cabinet: 'business.paycom.uz → Kassa → Sozlamalar → «Endpoint URL» maydoniga kiriting.',
    testMode: true,
    fields: [
      { key: 'merchant_id', label: 'Kassa ID (Merchant ID)', placeholder: '24 belgili ID', required: true },
      { key: 'key', label: 'Kassa kaliti', secret: true, hint: 'Ishchi rejim uchun. Kabinetdagi «Ключ» maydoni.' },
      { key: 'test_key', label: 'Test kaliti', secret: true, hint: 'Sinov rejimida (test.paycom.uz) ishlatiladi.' },
      { key: 'login', label: 'Login', placeholder: 'Paycom', hint: 'Payme boshqacha bermagan bo‘lsa, bo‘sh qoldiring.' },
      { key: 'ikpu', label: 'IKPU kodi', placeholder: '10305008002000000', hint: 'Fiskal chek uchun (soliq.uz → tasnif). Ixtiyoriy.' },
      { key: 'package_code', label: 'Qadoq kodi', placeholder: '1501016', hint: 'IKPU bilan birga. Ixtiyoriy.' },
    ],
  },
  click: {
    name: 'Click',
    mark: 'C',
    color: '#0a6cff',
    tint: 'rgb(10 108 255 / 0.11)',
    blurb: 'Karta yoki Click ilovasi orqali. Pul darhol tushadi, qarz o‘zi yopiladi.',
    cabinet: 'merchant.click.uz → Servis sozlamalari → «Prepare URL» va «Complete URL» maydonlariga kiriting.',
    fields: [
      { key: 'merchant_id', label: 'Merchant ID', numeric: true, required: true },
      { key: 'service_id', label: 'Service ID', numeric: true, required: true },
      { key: 'merchant_user_id', label: 'Merchant user ID', numeric: true, hint: 'Ixtiyoriy.' },
      { key: 'secret_key', label: 'Secret key', secret: true, required: true },
    ],
  },
  uzum: {
    name: 'Uzum Bank',
    mark: 'U',
    color: '#7b2cf5',
    tint: 'rgb(123 44 245 / 0.11)',
    blurb: 'O‘quvchi Uzum Bank ilovasida markazni topib, ID raqamini kiritib to‘laydi.',
    cabinet: 'Uzum Bank bilan shartnomadan keyin bu URL’larni Uzum menejeriga yuboring.',
    fields: [
      { key: 'service_id', label: 'Service ID', numeric: true, required: true },
      { key: 'login', label: 'Login', secret: true, required: true, hint: 'Uzum so‘rovlarida keladigan Basic auth login.' },
      { key: 'password', label: 'Parol', secret: true, required: true },
      { key: 'field', label: 'Hisob maydoni nomi', placeholder: 'account', hint: 'Shartnomada boshqa nom berilmagan bo‘lsa, bo‘sh qoldiring.' },
    ],
  },
  paynet: {
    name: 'Paynet',
    mark: 'PN',
    color: '#0b9a4b',
    tint: 'rgb(18 161 80 / 0.11)',
    blurb: 'O‘quvchi Paynet ilovasida yoki shoxobchada ID raqami bilan to‘laydi.',
    cabinet: 'URL’ni Paynet texnik bo‘limiga yuboring. Server TAS-IX orqali ochiq va Paynet IP’lari ruxsat etilgan bo‘lishi kerak.',
    fields: [
      { key: 'service_id', label: 'Service ID', numeric: true, required: true },
      { key: 'login', label: 'Login', secret: true, required: true },
      { key: 'password', label: 'Parol', secret: true, required: true },
      { key: 'field', label: 'Hisob maydoni nomi', placeholder: 'client_id', hint: 'Shartnomada boshqa nom berilmagan bo‘lsa, bo‘sh qoldiring.' },
    ],
  },
  card: {
    name: 'Karta orqali',
    mark: '',
    color: '#334155',
    tint: 'rgb(51 65 85 / 0.1)',
    blurb: 'O‘quvchi kartaga pul o‘tkazib, chek skrinshotini yuboradi. Siz tasdiqlaysiz.',
    cabinet: '',
    fields: [
      { key: 'card_number', label: 'Karta raqami', placeholder: '8600 0000 0000 0000', required: true },
      { key: 'card_holder', label: 'Karta egasi', placeholder: 'Karta ustidagi ism', required: true },
      { key: 'bank', label: 'Bank', placeholder: 'Masalan, Kapitalbank' },
      { key: 'instructions', label: 'Izoh o‘quvchiga', placeholder: 'Masalan: izohga o‘quvchi ismini yozing', multiline: true },
    ],
  },
};

export const HOOK_LABEL: Record<string, string> = {
  endpoint: 'Endpoint URL',
  prepare: 'Prepare URL',
  complete: 'Complete URL',
  check: 'Check URL',
  create: 'Create URL',
  confirm: 'Confirm URL',
  reverse: 'Reverse URL',
  status: 'Status URL',
};

export function ProviderMark({ provider, size = 40, className }: { provider: Provider; size?: number; className?: string }) {
  const p = PROVIDERS[provider];
  return (
    <span
      aria-hidden
      className={cn('grid shrink-0 place-items-center rounded-[12px] font-bold tracking-tight', className)}
      style={{ width: size, height: size, background: p.tint, color: p.color, fontSize: size * (p.mark.length > 1 ? 0.34 : 0.42) }}
    >
      {provider === 'card' ? <CreditCard style={{ width: size * 0.46, height: size * 0.46 }} /> : p.mark}
    </span>
  );
}

export const som = (n: number) => `${Math.round(n).toLocaleString('ru-RU').replace(/,/g, ' ')} so‘m`;

export const cardGroups = (num?: string | null) => (num || '').replace(/\D/g, '').replace(/(\d{4})(?=\d)/g, '$1 ');
