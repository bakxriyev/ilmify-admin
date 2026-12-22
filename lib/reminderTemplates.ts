// Ready-made reminder texts an administrator can start from, and how a text reads once filled.
export type Stage = 'before' | 'due' | 'overdue';

export const VARIABLES: Array<[string, string]> = [
  ['toliq_ism', 'Ism familiya'],
  ['ism', 'Ism'],
  ['familiya', 'Familiya'],
  ['markaz', 'Markaz nomi'],
  ['guruh', 'Guruh nomi'],
  ['summa', 'Qarz summasi'],
  ['oylar', 'Qaysi oylar'],
  ['kun', 'Kechikkan kun'],
  ['muddat', 'To‘lov sanasi'],
  ['qachon', 'Ertaga / bugun'],
  ['admin_tel', 'Admin telefonlari'],
  ['tel', 'O‘quvchi telefoni'],
];

const HEAD = 'Assalomu alaykum!\n👤 <b>{toliq_ism}</b>\n🏫 {markaz} · {guruh}\n\n';

export const PRESETS: Record<Stage, Array<{ name: string; text: string }>> = {
  before: [
    { name: 'Batafsil', text: `⏰ <b>Toʻlov eslatmasi</b>\n\n${HEAD}Toʻlov muddati <b>{qachon}</b> ({muddat}).\n💰 Toʻlanadigan summa: <b>{summa} soʻm</b> ({oylar})\n\n☎️ Savollar boʻlsa, administratorga murojaat qiling: {admin_tel}` },
    { name: 'Qisqa', text: '⏰ {toliq_ism}, {qachon} ({muddat}) toʻlov kuni. Summa: <b>{summa} soʻm</b>.\n{markaz} · {guruh}\n☎️ {admin_tel}' },
    { name: 'Ota-onaga', text: '⏰ <b>Hurmatli ota-ona!</b>\n\nFarzandingiz <b>{toliq_ism}</b> ({guruh}) uchun toʻlov {qachon} ({muddat}) qilinishi kerak.\n💰 <b>{summa} soʻm</b>\n\n{markaz}\n☎️ {admin_tel}' },
  ],
  due: [
    { name: 'Batafsil', text: `📅 <b>Bugun toʻlov kuni</b>\n\n${HEAD}💰 Toʻlanadigan summa: <b>{summa} soʻm</b> ({oylar})\nIltimos, bugun toʻlovni amalga oshiring.\n\n☎️ Administrator: {admin_tel}` },
    { name: 'Qisqa', text: '📅 {toliq_ism}, bugun toʻlov kuni. Summa: <b>{summa} soʻm</b>.\n{markaz} · {guruh}\n☎️ {admin_tel}' },
    { name: 'Ota-onaga', text: '📅 <b>Hurmatli ota-ona!</b>\n\nBugun <b>{toliq_ism}</b> ({guruh}) uchun toʻlov kuni.\n💰 <b>{summa} soʻm</b>\n\n{markaz}\n☎️ {admin_tel}' },
  ],
  overdue: [
    { name: 'Batafsil', text: `⚠️ <b>Toʻlov kechikmoqda</b>\n\n${HEAD}💰 Qarzdorlik: <b>{summa} soʻm</b> ({oylar})\n⏳ Kechikkan: <b>{kun} kun</b> (muddat {muddat})\n\nIltimos, toʻlovni amalga oshiring yoki administratorga murojaat qiling.\n☎️ {admin_tel}` },
    { name: 'Qisqa', text: '⚠️ {toliq_ism}, qarzingiz <b>{summa} soʻm</b>, {kun} kun kechikdi.\n{markaz} · {guruh}\n☎️ {admin_tel}' },
    { name: 'Qatʼiy', text: `❗️ <b>Muhim ogohlantirish</b>\n\n${HEAD}Toʻlov muddati <b>{muddat}</b> edi, <b>{kun} kun</b> oʻtdi.\n💰 Qarz: <b>{summa} soʻm</b> ({oylar})\n\nIltimos, zudlik bilan administratorga murojaat qiling: {admin_tel}` },
    { name: 'Ota-onaga', text: '⚠️ <b>Hurmatli ota-ona!</b>\n\nFarzandingiz <b>{toliq_ism}</b> ({guruh}) uchun toʻlov {kun} kun kechikdi.\n💰 Qarz: <b>{summa} soʻm</b> ({oylar})\n\n{markaz}\n☎️ {admin_tel}' },
  ],
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The same rule as the server: everything escaped, only <b> and <i> stay. Safe to put in the page. */
export function renderReminder(template: string, vars: Record<string, string>): string {
  const safe = esc(template).replace(/&lt;(\/?)([bi])&gt;/g, '<$1$2>');
  return safe.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? esc(vars[k]) : m));
}
