/** Outcome of one call: label and text colour. */
export const STATUS: Record<string, [string, string]> = {
  queued: ['Navbatda', 'text-[var(--muted-foreground)]'],
  calling: ['Qo‘ng‘iroq ketmoqda…', 'text-[var(--accent)]'],
  answered: ['Ko‘tardi', 'text-[#16a34a]'],
  no_answer: ['Javob bermadi', 'text-[#d97706]'],
  declined: ['Rad etdi', 'text-[var(--bad)]'],
  busy: ['Band', 'text-[#d97706]'],
  privacy: ['Qo‘ng‘iroq yopiq', 'text-[var(--bad)]'],
  not_found: ['Topilmadi', 'text-[var(--bad)]'],
  flood: ['Telegram chekladi', 'text-[var(--bad)]'],
  signed_out: ['Akkaunt uzilgan', 'text-[var(--bad)]'],
  failed: ['Xatolik', 'text-[var(--bad)]'],
  cancelled: ['Bekor qilindi', 'text-[var(--faint)]'],
};
