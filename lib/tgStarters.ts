/** A saved template with this name replaces the ready one on the student's page too. */
export const LOGIN_TEMPLATE = {
  name: 'Kirish maʼlumotlari',
  content: 'Assalomu alaykum, {ism}! {markaz} ilovasiga kirish maʼlumotlaringiz:\n\n🌐 Sayt: {havola}\n📱 Login: {login}\n🔑 Parol: {parol}\n\nBu maʼlumotlarni boshqalarga bermang.',
};

/** Ready texts for the usual cases; saved templates come first. */
export const STARTER_TEMPLATES = [
  LOGIN_TEMPLATE,
  { name: 'Toʻlov eslatmasi', content: 'Assalomu alaykum, {ism}! Shu oy uchun toʻlovni oy boshida amalga oshirishingizni soʻraymiz. Savollar boʻlsa, shu chatga yozing. — {markaz}' },
  { name: 'Dars bekor qilindi', content: 'Hurmatli {ism}, bugungi dars sababli bekor qilindi. Qoʻshimcha dars vaqtini alohida xabar qilamiz. — {markaz}' },
  { name: 'Mock imtihon', content: '{ism}, shu shanba kuni soat 10:00 da IELTS mock imtihoni boʻladi. Pasport va ruchka olib keling. Omad! — {markaz}' },
  { name: 'Ota-onalar majlisi', content: 'Hurmatli ota-ona! Shu juma soat 18:00 da markazimizda ota-onalar majlisi boʻlib oʻtadi. Ishtirokingizni kutamiz. — {markaz}' },
  { name: 'Bayram tabrigi', content: 'Aziz {ism}! Sizni bayram bilan chin qalbdan tabriklaymiz. Oilangizga tinchlik va omad tilaymiz! — {markaz}' },
];
