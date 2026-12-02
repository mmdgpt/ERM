import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Lock,
  User,
  Eye,
  EyeOff,
  LogIn,
  KeyRound,
  AlertCircle,
  Cloud,
  Factory,
  Warehouse,
  UserCog,
  ClipboardCheck,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { KartonLogo } from '../components/KartonLogo';
import { ROLE_DESCRIPTIONS_FA, ROLE_LABELS_FA } from '../utils/erpLogic';
import { formatJalaliDate, formatTime24 } from '../utils/jalali';
import type { UserRole } from '../types/erp';

const ROLE_ICONS: Record<UserRole, React.ComponentType<{ className?: string }>> = {
  system_admin: UserCog,
  factory_manager: ClipboardCheck,
  production_operator: Factory,
  warehouse_keeper: Warehouse,
};

export const LoginView: React.FC = () => {
  const {
    state,
    needsAdminSetup,
    authBusy,
    loginWithCredentials,
    bootstrapAdminAccount,
    signInGoogle,
  } = useErp();

  const [mode, setMode] = useState<'login' | 'setup'>(needsAdminSetup ? 'setup' : 'login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-run admin setup fields
  const [adminFullName, setAdminFullName] = useState('محمدرضا نقدی‌پور');
  const [adminUsername, setAdminUsername] = useState('admin');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [showSetupPwd, setShowSetupPwd] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    setMode(needsAdminSetup ? 'setup' : 'login');
  }, [needsAdminSetup]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!identifier.trim() || !password) {
      setErrorMsg('لطفاً نام کاربری (یا ایمیل) و رمز عبور خود را وارد کنید.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await loginWithCredentials(identifier.trim(), password);
      if (!res.ok) {
        setErrorMsg(res.error || 'ورود ناموفق بود.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (setupPassword.length < 8) {
      setErrorMsg('رمز عبور مدیر کل باید حداقل ۸ کاراکتر باشد.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setErrorMsg('رمز عبور و تکرار آن یکسان نیستند.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await bootstrapAdminAccount({
        username: adminUsername.trim(),
        fullName: adminFullName.trim(),
        password: setupPassword,
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'خطا در راه‌اندازی اولیه حساب مدیر کل.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full bg-[#F3F5F9] text-[#0F1E3A] flex flex-col-reverse lg:flex-row"
      dir="rtl"
    >
      {/* Right Corporate Brand & RBAC Identity Panel */}
      <aside className="relative lg:w-[46%] xl:w-[44%] bg-gradient-to-br from-[#0D2854] via-[#0B2248] to-[#081733] text-white p-6 sm:p-10 lg:p-12 flex flex-col justify-between overflow-hidden">
        {/* Subtle industrial corrugated diagonal line texture */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(-45deg, #ffffff 0px, #ffffff 1px, transparent 1px, transparent 18px)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-[#1976D2]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-[#F57C00]/15 blur-3xl"
        />

        <div className="relative z-10 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <KartonLogo size="lg" variant="light" />
            <div className="hidden sm:flex flex-col items-end text-left text-xs text-blue-200/90 tabular-nums">
              <span className="font-semibold text-white">
                {formatJalaliDate(now, { includeWeekday: true })}
              </span>
              <span className="font-mono text-blue-200 mt-0.5" dir="ltr">
                {formatTime24(now)}
              </span>
            </div>
          </div>

          <div className="pt-2 space-y-2.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#FFB74D]">
              <ShieldCheck className="w-4 h-4" />
              <span>ورود امن مبتنی بر نقش و سطح دسترسی سازمانی</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold leading-snug tracking-tight">
              سامانه یکپارچه مدیریت تولید، انبار و سفارشات کارخانه
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/85 leading-relaxed max-w-xl">
              هر یک از کارکنان کارتن محمد دزفول با حساب کاربری اختصاصی خود وارد سامانه شده و متناسب با
              سطح دسترسی تعریف‌شده، عملیات بخش خود را ثبت و پیگیری می‌کند.
            </p>
          </div>

          {/* 4 Organizational Access Levels Overview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {(['system_admin', 'factory_manager', 'production_operator', 'warehouse_keeper'] as UserRole[]).map(
              (roleKey) => {
                const Icon = ROLE_ICONS[roleKey];
                return (
                  <div
                    key={roleKey}
                    className="rounded-xl bg-white/[0.06] border border-white/10 p-3.5 backdrop-blur-[2px]"
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="w-7 h-7 rounded-lg bg-[#F57C00]/20 text-[#FFB74D] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="text-xs font-bold text-white">{ROLE_LABELS_FA[roleKey]}</span>
                    </div>
                    <p className="text-[11px] text-blue-200/85 leading-relaxed">
                      {ROLE_DESCRIPTIONS_FA[roleKey]}
                    </p>
                  </div>
                );
              }
            )}
          </div>
        </div>

        <div className="relative z-10 mt-8 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-200/85">
          <span>{state.settings.factoryName} · {state.settings.plantLocation}</span>
          <span className="font-semibold text-[#FFB74D]">کیفیت امروز ... اعتماد فردا</span>
        </div>
      </aside>

      {/* Left Authentication Form Area */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8 lg:p-12">
        {/* Compact mobile brand strip so login inputs appear immediately above the fold */}
        <div className="w-full max-w-md mb-4 lg:hidden rounded-2xl bg-[#0D2854] text-white px-4 py-3.5 flex items-center justify-between shadow-xs">
          <KartonLogo size="sm" variant="light" />
          <span className="text-[11px] font-mono text-blue-200 tabular-nums" dir="ltr">
            {formatTime24(now)}
          </span>
        </div>
        <div className="w-full max-w-md space-y-5">
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-sm p-6 sm:p-8 space-y-6">
            {/* Header & Mode Switch (only visible when first-run setup is still open) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-10 h-10 rounded-xl bg-[#0D2854] text-white flex items-center justify-center shrink-0">
                    {mode === 'setup' ? <KeyRound className="w-5 h-5 text-[#FFB74D]" /> : <Lock className="w-5 h-5 text-[#FFB74D]" />}
                  </span>
                  <div>
                    <h2 className="text-lg font-extrabold text-[#0D2854]">
                      {mode === 'setup' ? 'راه‌اندازی اولیه مدیر کل سیستم' : 'ورود کارکنان به سامانه ERP'}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {mode === 'setup'
                        ? 'رمز عبور اختصاصی حساب مدیر کل را برای اولین بار تنظیم کنید'
                        : 'با نام کاربری یا ایمیل سازمانی خود وارد شوید'}
                    </p>
                  </div>
                </div>
              </div>

              {needsAdminSetup && (
                <div className="flex rounded-xl bg-[#F3F5F9] p-1 border border-slate-200 text-xs font-bold mt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('setup');
                      setErrorMsg(null);
                    }}
                    className={`flex-1 py-2 rounded-lg transition-colors ${
                      mode === 'setup'
                        ? 'bg-[#0D2854] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#0D2854]'
                    }`}
                  >
                    راه‌اندازی اولیه مدیر کل
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setErrorMsg(null);
                    }}
                    className={`flex-1 py-2 rounded-lg transition-colors ${
                      mode === 'login'
                        ? 'bg-[#0D2854] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#0D2854]'
                    }`}
                  >
                    ورود کاربری
                  </button>
                </div>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {mode === 'setup' && needsAdminSetup ? (
              <form onSubmit={handleSetupSubmit} className="space-y-4">
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/80 text-[11px] text-amber-900 leading-relaxed">
                  این فرم تنها یک‌بار جهت تعیین رمز عبور مدیر کل سیستم نمایش داده می‌شود. پس از ورود
                  می‌توانید از بخش <strong>کاربران و سطح دسترسی</strong> برای مدیر کارخانه، اپراتورهای
                  تولید و انباردار رمز و حساب اختصاصی ایجاد کنید.
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="setup-fullname"
                      className="block text-xs font-bold text-slate-700 mb-1.5"
                    >
                      نام مدیر کل
                    </label>
                    <input
                      id="setup-fullname"
                      type="text"
                      required
                      value={adminFullName}
                      onChange={(e) => setAdminFullName(e.target.value)}
                      className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-[#1976D2] focus:ring-2 focus:ring-[#1976D2]/20"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="setup-username"
                      className="block text-xs font-bold text-slate-700 mb-1.5"
                    >
                      نام کاربری مدیر کل
                    </label>
                    <input
                      id="setup-username"
                      type="text"
                      required
                      dir="ltr"
                      value={adminUsername}
                      onChange={(e) => setAdminUsername(e.target.value)}
                      className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3 py-2.5 text-sm font-mono text-slate-900 text-left focus:outline-none focus:bg-white focus:border-[#1976D2] focus:ring-2 focus:ring-[#1976D2]/20"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="setup-password"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    رمز عبور مدیر کل (حداقل ۸ کاراکتر)
                  </label>
                  <div className="relative">
                    <input
                      id="setup-password"
                      type={showSetupPwd ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      dir="ltr"
                      value={setupPassword}
                      onChange={(e) => setSetupPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-left focus:outline-none focus:bg-white focus:border-[#1976D2] focus:ring-2 focus:ring-[#1976D2]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSetupPwd((v) => !v)}
                      aria-label={showSetupPwd ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showSetupPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="setup-confirm"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    تکرار رمز عبور
                  </label>
                  <input
                    id="setup-confirm"
                    type={showSetupPwd ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    dir="ltr"
                    value={setupConfirm}
                    onChange={(e) => setSetupConfirm(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-left focus:outline-none focus:bg-white focus:border-[#1976D2] focus:ring-2 focus:ring-[#1976D2]/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#F57C00] hover:bg-[#E65100] text-white text-sm font-extrabold shadow-sm transition-colors disabled:opacity-60"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{submitting ? 'در حال ثبت و ورود...' : 'تنظیم رمز و ورود به سامانه'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-identifier"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    نام کاربری یا ایمیل سازمانی
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-identifier"
                      type="text"
                      required
                      autoComplete="username"
                      dir="ltr"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="admin یا akbari@kartonmohammad.ir"
                      className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl pr-10 pl-3.5 py-2.5 text-sm text-left text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#1976D2] focus:ring-2 focus:ring-[#1976D2]/20"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    رمز عبور
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      dir="ltr"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-[#F8FAFC] border border-slate-300 rounded-xl pr-10 pl-10 py-2.5 text-sm text-left text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#1976D2] focus:ring-2 focus:ring-[#1976D2]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#F57C00] hover:bg-[#E65100] text-white text-sm font-extrabold shadow-sm transition-colors disabled:opacity-60"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{submitting ? 'در حال بررسی اعتبار...' : 'ورود به سامانه'}</span>
                </button>
              </form>
            )}

            {/* Divider */}
            <div className="relative flex items-center justify-center">
              <div className="w-full border-t border-slate-200" />
              <span className="bg-white px-3 text-[11px] font-semibold text-slate-400 whitespace-nowrap">
                یا ورود با حساب ابری
              </span>
              <div className="w-full border-t border-slate-200" />
            </div>

            {/* Google Firebase Auth Sign-In */}
            <button
              type="button"
              onClick={signInGoogle}
              disabled={authBusy}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#0D2854] hover:bg-[#163E7A] text-white text-xs sm:text-sm font-bold transition-colors disabled:opacity-60"
            >
              <Cloud className="w-4 h-4 text-[#64B5F6]" />
              <span>{authBusy ? 'در حال اتصال به گوگل...' : 'ورود با حساب گوگل (اتصال ابری Firebase)'}</span>
            </button>
          </div>

          <p className="text-center text-[11px] text-slate-500 leading-relaxed">
            برای دریافت یا بازیابی رمز عبور اختصاصی واحد خود با مدیر کل سیستم تماس بگیرید.
          </p>
        </div>
      </main>
    </div>
  );
};
