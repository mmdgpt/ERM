import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  ClipboardList,
  CalendarClock,
  ScrollText,
  Layers,
  Factory,
  Scissors,
  Printer,
  Image as ImageIcon,
  Shapes,
  Droplets,
  PackageCheck,
  ShieldCheck,
  Trash2,
  AlertOctagon,
  Clock,
  BarChart3,
  UserCog,
  Settings,
  Search,
  Menu,
  X,
  LogIn,
  LogOut,
  Cloud,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { NavSectionId } from '../types/erp';
import { canRoleAccessModule, ROLE_LABELS_FA } from '../utils/erpLogic';
import { formatJalaliDate, formatTime24 } from '../utils/jalali';
import { KartonLogo } from './KartonLogo';

interface NavGroup {
  label: string;
  items: { id: NavSectionId; title: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'مدیریت و سفارشات',
    items: [
      { id: 'dashboard', title: 'داشبورد مدیریت', icon: LayoutDashboard },
      { id: 'customers', title: 'مدیریت مشتریان', icon: Users },
      { id: 'orders', title: 'ثبت و رهگیری سفارشات', icon: ClipboardList },
      { id: 'planning', title: 'برنامه‌ریزی تولید', icon: CalendarClock },
    ],
  },
  {
    label: 'انبار و موجودی',
    items: [
      { id: 'paper-warehouse', title: 'مدیریت انبار کاغذ', icon: ScrollText },
      { id: 'sheet-warehouse', title: 'موجودی ورق‌های تولیدشده', icon: Layers },
    ],
  },
  {
    label: 'عملیات خطوط تولید',
    items: [
      { id: 'corrugator', title: 'مدیریت ورق‌سازی', icon: Factory },
      { id: 'cutting', title: 'مدیریت برش و کات', icon: Scissors },
      { id: 'flexo', title: 'مدیریت چاپ فلکسو', icon: Printer },
      { id: 'poster', title: 'پوستر و نصب پوستر', icon: ImageIcon },
      { id: 'diecut', title: 'مدیریت دایکات', icon: Shapes },
      { id: 'gluing', title: 'مدیریت چسب', icon: Droplets },
      { id: 'packing', title: 'مدیریت بسته‌بندی', icon: PackageCheck },
    ],
  },
  {
    label: 'کیفیت، ضایعات و شیفت',
    items: [
      { id: 'qc', title: 'کنترل کیفیت و تحویل', icon: ShieldCheck },
      { id: 'waste', title: 'مدیریت ضایعات و کسری', icon: Trash2 },
      { id: 'downtime', title: 'توقف خطوط و خرابی‌ها', icon: AlertOctagon },
      { id: 'shifts', title: 'شیفت‌ها و گزارش روزانه', icon: Clock },
    ],
  },
  {
    label: 'گزارشات و سامانه',
    items: [
      { id: 'reports', title: 'گزارشات مدیریتی', icon: BarChart3 },
      { id: 'users', title: 'کاربران و سطح دسترسی', icon: UserCog },
      { id: 'settings', title: 'تنظیمات و پشتیبان‌گیری', icon: Settings },
    ],
  },
];

const SECTION_TITLES: Record<NavSectionId, string> = {
  dashboard: 'داشبورد جامع مدیریت کارخانه',
  customers: 'بانک اطلاعاتی و مدیریت مشتریان',
  orders: 'ثبت سفارشات و لیست سفارش‌های کارخانه',
  'order-detail': 'صفحه رهگیری یکپارچه سفارش (۳۶۰ درجه)',
  planning: 'برنامه‌ریزی و زمان‌بندی خطوط تولید',
  'paper-warehouse': 'مدیریت انبار کاغذ و رول‌های نیمه‌مصرف',
  'sheet-warehouse': 'انبار شیت و موجودی ورق‌های تولیدشده',
  corrugator: 'مدیریت عملیات ورق‌سازی و پایان شیفت',
  cutting: 'مدیریت برش و کات ورق',
  flexo: 'مدیریت چاپ فلکسو به تفکیک دستگاه',
  poster: 'مدیریت ورود پوستر و نصب پوستر روی ورق',
  diecut: 'مدیریت دایکات و وضعیت قالب‌ها',
  gluing: 'مدیریت عملیات چسب و مونتاژ',
  packing: 'مدیریت بسته‌بندی نهایی کارتن',
  qc: 'کنترل کیفیت (QC) و حواله تحویل سفارش',
  waste: 'مدیریت ضایعات ۸ واحد و کسری تولید',
  downtime: 'مدیریت توقف خطوط و خرابی دستگاه‌ها',
  shifts: 'مدیریت شیفت‌ها و دفتر گزارش روزانه کارخانه',
  reports: 'گزارشات مدیریتی و خروجی Excel / چاپ',
  users: 'مدیریت کاربران و سطوح دسترسی سازمانی',
  settings: 'تنظیمات سامانه، تقویم و پشتیبان‌گیری',
};

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    activeSection,
    setActiveSection,
    openOrderDetail,
    authUser,
    activeRole,
    currentUserName,
    firebaseUser,
    cloudStatus,
    authBusy,
    signInGoogle,
    logout,
    toast,
    showToast,
  } = useErp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickOrderQuery, setQuickOrderQuery] = useState('');
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const handleQuickLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickOrderQuery.trim().toUpperCase();
    if (!cleaned) return;
    const found = state.orders.find(
      (o) =>
        o.orderNumber.toUpperCase() === cleaned ||
        o.orderNumber.toUpperCase().includes(cleaned) ||
        o.customerName.includes(quickOrderQuery.trim())
    );
    if (found) {
      openOrderDetail(found.orderNumber);
      setQuickOrderQuery('');
    } else {
      showToast(`سفارشی با شناسه یا نام «${quickOrderQuery}» یافت نشد.`, 'error');
    }
  };

  const handleSelectNav = (id: NavSectionId) => {
    if (!canRoleAccessModule(activeRole, id)) {
      showToast(`نقش «${ROLE_LABELS_FA[activeRole]}» مجوز دسترسی به این بخش را ندارد.`, 'error');
      return;
    }
    setActiveSection(id);
    setMobileMenuOpen(false);
  };

  const visibleNavGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => canRoleAccessModule(activeRole, item.id)),
  })).filter((group) => group.items.length > 0);

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0D2854] text-white">
      {/* Brand header */}
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
        <KartonLogo size="sm" variant="light" />
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="بستن منو"
          className="lg:hidden p-1.5 rounded-lg text-blue-200 hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Authenticated User Identity & Role Card (strictly read-only, no self-escalation) */}
      <div className="px-3.5 py-3 border-b border-white/10 bg-[#091B3A]/70 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-white truncate">{currentUserName}</p>
            <p className="text-[11px] font-semibold text-[#FFB74D] truncate mt-0.5">
              {ROLE_LABELS_FA[activeRole]}
            </p>
            {authUser?.department && (
              <p className="text-[10px] text-blue-200/80 truncate mt-0.5">{authUser.department}</p>
            )}
          </div>
          <span
            className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-white/10 text-blue-100 shrink-0"
            title="وضعیت نشست"
          >
            {cloudStatus === 'synced' ? 'ابری متصل' : 'نشست امن'}
          </span>
        </div>
      </div>

      {/* Role-Filtered Navigation List */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-2.5" aria-label="منوی اصلی سامانه">
        {visibleNavGroups.map((group) => (
          <div key={group.label}>
            <p className="px-2.5 mb-1 text-[10px] font-semibold text-blue-300/75">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  activeSection === item.id ||
                  (activeSection === 'order-detail' && item.id === 'orders');
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectNav(item.id)}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors text-right ${
                        isActive
                          ? 'bg-[#F57C00] text-white font-semibold shadow-sm'
                          : 'text-blue-100 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{item.title}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Sidebar Logout & Brand Footer */}
      <div className="px-3 py-2.5 border-t border-white/10 bg-[#091B3A]/85 space-y-2">
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-200 hover:text-white text-xs font-bold transition-colors border border-red-400/20"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>خروج از حساب کاربری</span>
        </button>
        <p className="text-[11px] font-medium text-blue-200/80 text-center">
          کیفیت امروز ... اعتماد فردا
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F3F5F9] text-[#0F1E3A]" dir="rtl">
      {/* Desktop Right Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen no-print">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-[276px] max-w-[85vw] h-full shadow-2xl">
            {renderSidebarContent()}
          </div>
          <button
            type="button"
            aria-label="بستن منوی کشویی"
            className="flex-1 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Corporate Header Bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 lg:px-6 h-16 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="باز کردن منوی ناوبری"
              className="lg:hidden p-2 rounded-lg text-[#0D2854] hover:bg-slate-100 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-[#0D2854] truncate">
                {SECTION_TITLES[activeSection]}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {state.settings.factoryName} · {state.settings.plantLocation}
              </p>
            </div>
          </div>

          {/* Quick Order 360 Lookup */}
          <form onSubmit={handleQuickLookup} className="hidden md:flex items-center max-w-xs w-full">
            <div className="relative w-full">
              <input
                type="text"
                value={quickOrderQuery}
                onChange={(e) => setQuickOrderQuery(e.target.value)}
                placeholder="رهگیری سریع سفارش (KM-1405-078)..."
                aria-label="جستجو و رهگیری شماره سفارش"
                className="w-full bg-[#F3F5F9] border border-slate-200 rounded-lg pr-3 pl-9 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#1976D2] focus:ring-2 focus:ring-[#1976D2]/20"
              />
              <button
                type="submit"
                aria-label="رهگیری سفارش"
                className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#0D2854]"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Jalali Date, 24h Clock & Auth */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden xl:flex flex-col items-end text-left leading-tight pl-3 border-l border-slate-200">
              <span className="text-xs font-semibold text-[#0D2854] tabular-nums">
                {formatJalaliDate(now, {
                  includeWeekday: true,
                  showGregorian: state.settings.showGregorianInTechnical,
                })}
              </span>
              <span className="text-xs font-mono text-slate-600 tabular-nums mt-0.5" dir="ltr">
                {formatTime24(now)}
              </span>
            </div>

            {firebaseUser ? (
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 whitespace-nowrap shrink-0">
                <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                <span>{firebaseUser.email?.split('@')[0]}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={signInGoogle}
                disabled={authBusy}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-[#0D2854] text-xs font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5 text-[#1976D2]" />
                <span>{authBusy ? 'در حال اتصال...' : 'اتصال ابری گوگل'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D2854] text-white text-xs font-semibold hover:bg-[#163E7A] transition-colors whitespace-nowrap shrink-0"
              title="خروج از حساب کاربری"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </header>

        {/* Toast feedback banner */}
        {toast && (
          <div className="fixed bottom-5 left-5 z-50 no-print" role="status" aria-live="polite">
            <div
              className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium ${
                toast.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : toast.type === 'info'
                    ? 'bg-blue-50 border-blue-200 text-[#0D2854]'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
            >
              {toast.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
          </div>
        )}

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
