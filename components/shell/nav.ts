import {
  LayoutGrid, GraduationCap, Users, UserRound, Heart, UsersRound, ClipboardCheck,
  MapPin, CalendarCheck, DoorOpen, Wallet, CalendarDays, Building2, Receipt,
  Link2, Phone, Sparkles, BookOpen, Bell, BellRing, PhoneCall, MessageSquare, Bot, Send,
  FileText, MessagesSquare, History, BarChart3, BadgeDollarSign, ShieldCheck,
  Activity, AudioLines, Newspaper, CircleDot, CreditCard, Smartphone, Layers3, CalendarRange, Table2,
  BookOpenCheck, Coins, Library, Mic, Star, Trophy, type LucideIcon, UserPlus, LogIn, UserRoundPlus, CalendarClock } from 'lucide-react';

/** Center switches the super admin controls (coins, homework mode, ...). */
export type NavFeatures = { coins?: boolean; speaking?: boolean; homework_mode?: 'off' | 'simple' | 'units' } | null;

export interface NavLeaf {
  label: string;
  path: string;
  icon: LucideIcon;
  permKey?: string;
  badge?: 'new';
  roleRequired?: 'director';
  feature?: (f: NonNullable<NavFeatures>) => boolean;
}

export interface NavItem {
  label: string;
  icon: LucideIcon;
  path?: string;
  /** A live counter beside the entry (unread Telegram messages). */
  count?: 'telegram';
  permKey?: string;
  roleRequired?: 'director';
  children?: NavLeaf[];
  feature?: (f: NonNullable<NavFeatures>) => boolean;
}

export interface NavSection {
  label: string;
  items: NavItem[];
  /** The few pages used all day: shown first, larger, without a heading. */
  primary?: boolean;
}

export const NAV_SECTIONS: NavSection[] = [
  {
    label: 'Koʻp ishlatiladigan',
    primary: true,
    items: [
      { label: 'Studentlar', path: '/students', icon: GraduationCap, permKey: 'students' },
      { label: "To'lovlar", path: '/payments', icon: Wallet, permKey: 'payments' },
      { label: 'Davomat', path: '/attendance', icon: ClipboardCheck, permKey: 'attendance' },
      { label: "O'qituvchilar", path: '/teachers', icon: UserRound, permKey: 'teachers' },
    ],
  },
  {
    label: 'Asosiy',
    items: [
      { label: 'Dashboard', path: '/dashboard', icon: LayoutGrid, permKey: 'dashboard' },
      { label: 'Guruhlar', path: '/groups', icon: UsersRound, permKey: 'groups' },
      { label: 'Ota-onalar', path: '/parents', icon: Heart, permKey: 'parents' },
      { label: 'Yangi o‘quvchilar', path: '/students/intake', icon: UserPlus, permKey: 'students' },
      { label: 'Referal', path: '/referrals', icon: UserRoundPlus, permKey: 'students' },
      { label: 'Kirishlar', path: '/visits', icon: LogIn, permKey: 'students' },
      { label: 'Telegram chatlar', path: '/telegram-bot', icon: MessagesSquare, permKey: 'telegram', count: 'telegram' },
      {
        label: 'Telegram bot', icon: Bot, permKey: 'telegram',
        children: [
          { label: 'Xabar yuborish', path: '/telegram-bot/send', icon: Send, permKey: 'telegram' },
          { label: 'Shablonlar', path: '/telegram-bot/templates', icon: FileText, permKey: 'telegram' },
          { label: 'Bot va guruhlar', path: '/telegram-bot/settings', icon: Building2, permKey: 'telegram' },
          { label: 'Oila guruhlari', path: '/telegram-bot/families', icon: UsersRound, permKey: 'telegram' },
          { label: 'Tarix', path: '/telegram-bot/history', icon: History, permKey: 'telegram' },
        ],
      },
    ],
  },
  {
    label: 'Moliya',
    items: [
      { label: "Bugungi to'lovlar", path: '/payments/today', icon: CalendarDays, permKey: 'payments' },
      { label: 'Hisobotlar', path: '/reports', icon: BarChart3, permKey: 'reports' },
      { label: 'Ustoz oyliklari', path: '/teacher-salaries', icon: BadgeDollarSign, permKey: 'reports', roleRequired: 'director' },
      {
        label: "To'lov sozlamalari", icon: Receipt, permKey: 'payments',
        children: [
          { label: 'Onlayn to‘lovlar', path: '/payments/online', icon: Smartphone, permKey: 'payments' },
          { label: 'Cheklar tarixi', path: '/payments/receipts', icon: Receipt, permKey: 'payments' },
          { label: "Chek ma'lumotlari", path: '/payments/settings', icon: Building2, permKey: 'payments' },
          { label: 'To‘lov turlari', path: '/payments/methods', icon: CreditCard, permKey: 'payments' },
        ],
      },
    ],
  },
  {
    label: "O'quv jarayoni",
    items: [
      { label: 'Dars jadvali', path: '/lms/schedule', icon: CalendarRange, permKey: 'groups' },
      { label: 'Uy vazifalari', path: '/homework', icon: BookOpenCheck, permKey: 'groups', feature: (f) => f.homework_mode === 'simple' },
      { label: 'Baholar', path: '/lms/marks', icon: Table2, permKey: 'groups', feature: (f) => f.homework_mode !== 'off' },
      { label: 'Coin market', path: '/coins/orders', icon: Coins, permKey: 'groups', feature: (f) => !!f.coins },
      { label: 'Ustozlar reytingi', path: '/teacher-survey', icon: Star, permKey: 'teachers' },
      { label: 'Support bron', path: '/support-booking', icon: CalendarClock, permKey: 'teachers' },
      { label: 'Speaking xonalari', path: '/speaking', icon: AudioLines, permKey: 'groups', feature: (f) => !!f.speaking },
      {
        label: 'IELTS mock', icon: Trophy, permKey: 'groups',
        children: [
          { label: 'Mock kunlari', path: '/mock', icon: CalendarDays, permKey: 'groups' },
          { label: 'Testlar bazasi', path: '/mock/tests', icon: Library, permKey: 'groups' },
          { label: 'Speaking', path: '/mock/speaking', icon: Mic, permKey: 'groups' },
          { label: 'Tekshirish', path: '/mock/review', icon: ClipboardCheck, permKey: 'groups' },
          { label: 'Natijalar', path: '/mock/results', icon: Trophy, permKey: 'groups' },
        ],
      },
      {
        label: 'CRM', icon: Link2, permKey: 'crm',
        children: [
          { label: 'Leadlar', path: '/leads', icon: Users, permKey: 'crm' },
          { label: 'Call Center', path: '/leads/call-center', icon: Phone, permKey: 'crm' },
          { label: 'Probniy darslar', path: '/leads/trial', icon: Sparkles, permKey: 'crm' },
          { label: 'Kurslar', path: '/leads/courses', icon: BookOpen, permKey: 'crm' },
          { label: 'Manbalar', path: '/leads/sources', icon: Link2, permKey: 'crm' },
        ],
      },
    ],
  },
  {
    // Pages opened now and then: each behind one folded row.
    label: 'Sozlamalar',
    items: [
      {
        label: "O'qituvchi davomati", icon: CalendarCheck, permKey: 'attendance',
        children: [
          { label: 'Davomat yozuvlari', path: '/teacher-attendance/records', icon: ClipboardCheck, permKey: 'attendance' },
          { label: 'Markaz lokatsiyasi', path: '/teacher-attendance/locations', icon: MapPin, permKey: 'attendance' },
        ],
      },
      {
        label: 'Xabarlar', icon: Bell, permKey: 'notifications',
        children: [
          { label: 'Bildirishnomalar', path: '/notifications', icon: Bell, permKey: 'notifications' },
          { label: 'Avto bildirishnoma', path: '/auto-notification', icon: BellRing, permKey: 'notifications' },

          { label: 'Avto qo‘ng‘iroq', path: '/auto-call', icon: PhoneCall, permKey: 'notifications' },
          { label: 'SMS xabarnoma', path: '/sms', icon: MessageSquare, permKey: 'notifications' },
          { label: 'Yangiliklar', path: '/news', icon: Newspaper, permKey: 'notifications' },
          { label: 'Storylar', path: '/stories', icon: CircleDot, permKey: 'notifications' },
        ],
      },
      {
        // Mixed permissions inside: the row shows when any of its pages is allowed.
        label: 'Markaz', icon: Building2,
        children: [
          { label: 'Xonalar', path: '/rooms', icon: DoorOpen, permKey: 'rooms' },
          { label: 'Unitlar', path: '/lms/units', icon: Layers3, permKey: 'groups', feature: (f) => f.homework_mode === 'units' },
          { label: 'Filiallar', path: '/branches', icon: Building2, permKey: 'rooms', roleRequired: 'director' },
          { label: 'Adminlar', path: '/admins', icon: ShieldCheck, permKey: 'admins' },
          { label: 'Monitoring', path: '/monitoring', icon: Activity, permKey: 'monitoring' },
        ],
      },
    ],
  },
];

/** Bottom tab bar on phones: four destinations plus "Yana". */
export const MOBILE_PRIMARY = ['Dashboard', 'Studentlar', 'Davomat', "To'lovlar"];

/** Per-item permission key: every menu entry can be switched on or off for an admin. */
export const navKey = (path: string) => `nav:${path}`;

export function canSee(
  item: { permKey?: string; roleRequired?: 'director'; path?: string },
  role: string | undefined,
  perms: Record<string, boolean> | null,
): boolean {
  if (item.roleRequired === 'director' && role !== 'director') return false;
  if (role === 'director') return true;
  // A switch set for this very entry wins; otherwise the module switch decides (older admins).
  if (item.path && perms && navKey(item.path) in perms) return perms[navKey(item.path)] === true;
  if (!item.permKey || !perms) return true;
  return perms[item.permKey] === true;
}

/** Every switchable entry, section by section, for the admin permissions screen. */
export function permissionTree() {
  return NAV_SECTIONS.map((s) => ({
    label: s.label,
    items: s.items
      .filter((i) => i.roleRequired !== 'director')
      .flatMap((i) =>
        i.children
          ? i.children.filter((c) => c.roleRequired !== 'director').map((c) => ({ key: navKey(c.path), label: c.label, group: i.label, icon: c.icon, permKey: c.permKey ?? i.permKey }))
          : i.path
            ? [{ key: navKey(i.path), label: i.label, group: null as string | null, icon: i.icon, permKey: i.permKey }]
            : [],
      ),
  })).filter((s) => s.items.length > 0);
}

/** Items behind a switch stay hidden until the switches are known. */
const featureOk = (i: { feature?: (f: NonNullable<NavFeatures>) => boolean }, f: NavFeatures) => !i.feature || (!!f && i.feature(f));

export function filterSections(
  role: string | undefined,
  perms: Record<string, boolean> | null,
  features: NavFeatures = null,
): NavSection[] {
  return NAV_SECTIONS
    .map((s) => ({
      ...s,
      items: s.items
        .filter((i) => canSee(i, role, perms) && featureOk(i, features))
        .map((i) => (i.children ? { ...i, children: i.children.filter((c) => canSee(c, role, perms) && featureOk(c, features)) } : i))
        .filter((i) => !i.children || i.children.length > 0),
    }))
    .filter((s) => s.items.length > 0);
}

export const itemHref = (item: NavItem) => item.path ?? item.children?.[0]?.path ?? '#';

const matches = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(path + '/');

/** Most specific leaf whose path prefixes the current pathname. */
export function findActive(pathname: string): { section?: NavSection; item?: NavItem; leaf?: NavLeaf } {
  let best: { section?: NavSection; item?: NavItem; leaf?: NavLeaf; len: number } = { len: -1 };
  for (const section of NAV_SECTIONS) {
    for (const item of section.items) {
      if (item.path && matches(pathname, item.path) && item.path.length > best.len) {
        best = { section, item, len: item.path.length };
      }
      for (const leaf of item.children ?? []) {
        if (matches(pathname, leaf.path) && leaf.path.length > best.len) {
          best = { section, item, leaf, len: leaf.path.length };
        }
      }
    }
  }
  return best;
}

/** Extra titles for routes that live outside the sidebar. */
export const EXTRA_TITLES: Array<[string, string]> = [
  ['/me', 'Mening profilim'],
  ['/lesson', 'Darajalar va darslar'],
];
