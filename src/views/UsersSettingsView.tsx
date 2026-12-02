import React, { useRef, useState } from 'react';
import {
  UserPlus,
  Download,
  Upload,
  RotateCcw,
  Shield,
  KeyRound,
  Check,
  Database,
  AlertCircle,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ROLE_DESCRIPTIONS_FA, ROLE_LABELS_FA, SHIFT_LABELS_FA } from '../utils/erpLogic';
import { exportJsonBackup } from '../utils/exportUtils';
import { formatJalaliDate } from '../utils/jalali';
import { STAFF_LOGIN_DOMAIN } from '../utils/authHelpers';
import type { ErpState, ShiftType, UserRole } from '../types/erp';

export const UsersView: React.FC = () => {
  const { state, authUser, createStaffUser, updateStaffUser } = useErp();

  const [form, setForm] = useState({
    username: '',
    fullName: '',
    email: '',
    phone: '',
    role: 'production_operator' as UserRole,
    department: 'واحد ورق‌سازی',
    shift: 'morning' as ShiftType,
    password: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pwdEditId, setPwdEditId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!form.username.trim() || !form.fullName.trim() || form.password.length < 6) {
      setFormError('نام کاربری، نام کامل و رمز عبور (حداقل ۶ کاراکتر) الزامی است.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createStaffUser({
        username: form.username.trim(),
        fullName: form.fullName.trim(),
        email: form.email.trim() || undefined,
        phone: form.phone.trim() || '0916-000-0000',
        role: form.role,
        department: form.department.trim(),
        shift: form.shift,
        password: form.password,
      });
      if (res.ok) {
        setForm({
          username: '',
          fullName: '',
          email: '',
          phone: '',
          role: 'production_operator',
          department: 'واحد تولید',
          shift: 'morning',
          password: '',
        });
      } else {
        setFormError(res.error || 'خطا در ایجاد حساب کاربری.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSavePassword = async (id: string) => {
    if (newPassword.length < 6) return;
    const res = await updateStaffUser(id, { password: newPassword });
    if (res.ok) {
      setPwdEditId(null);
      setNewPassword('');
    }
  };

  return (
    <div className="space-y-5">
      {/* Role Permissions Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[#0D2854] mb-3">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            <h2 className="text-sm font-extrabold">ماتریس سطوح دسترسی سازمانی (RBAC)</h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
            <Database className="w-3.5 h-3.5 text-emerald-600" />
            ذخیره‌شده در دیتابیس داخلی آفلاین (IndexedDB)
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {(['system_admin', 'factory_manager', 'production_operator', 'warehouse_keeper'] as UserRole[]).map(
            (roleKey) => (
              <div key={roleKey} className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200">
                <p className="font-extrabold text-[#0D2854]">{ROLE_LABELS_FA[roleKey]}</p>
                <p className="text-slate-600 mt-1.5 leading-relaxed">{ROLE_DESCRIPTIONS_FA[roleKey]}</p>
              </div>
            )
          )}
        </div>
      </section>

      {/* Add Employee Account directly into Local IndexedDB */}
      <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
        <div>
          <h3 className="text-sm font-extrabold text-[#0D2854]">
            ثبت نام کاربری، رمز عبور و سطح دسترسی کارمند جدید در دیتابیس داخلی
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            رمز عبور با الگوریتم رمزنگاری امن (PBKDF2) و به‌همراه نام کاربری و نقش فرد مستقیماً در
            دیتابیس داخلی سامانه ذخیره می‌شود.
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label htmlFor="staff-username" className="block font-semibold text-slate-700 mb-1">
              نام کاربری ورود (انگلیسی) *
            </label>
            <input
              id="staff-username"
              type="text"
              required
              dir="ltr"
              placeholder="e.g. karimi"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 font-mono text-left"
            />
          </div>
          <div>
            <label htmlFor="staff-password" className="block font-semibold text-slate-700 mb-1">
              رمز عبور ورود (حداقل ۶ کاراکتر) *
            </label>
            <input
              id="staff-password"
              type="password"
              required
              minLength={6}
              dir="ltr"
              placeholder="••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-left"
            />
          </div>
          <div>
            <label htmlFor="staff-fullname" className="block font-semibold text-slate-700 mb-1">
              نام و نام خانوادگی *
            </label>
            <input
              id="staff-fullname"
              type="text"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="staff-email" className="block font-semibold text-slate-700 mb-1">
              ایمیل سازمانی (اختیاری)
            </label>
            <input
              id="staff-email"
              type="email"
              dir="ltr"
              placeholder={`${form.username.trim().toLowerCase() || 'username'}@${STAFF_LOGIN_DOMAIN}`}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-left"
            />
          </div>
          <div>
            <label htmlFor="staff-phone" className="block font-semibold text-slate-700 mb-1">
              شماره تماس
            </label>
            <input
              id="staff-phone"
              type="text"
              dir="ltr"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-left"
            />
          </div>
          <div>
            <label htmlFor="staff-role" className="block font-semibold text-slate-700 mb-1">
              سطح دسترسی (نقش) *
            </label>
            <select
              id="staff-role"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              {(Object.keys(ROLE_LABELS_FA) as UserRole[]).map((roleKey) => (
                <option key={roleKey} value={roleKey}>
                  {ROLE_LABELS_FA[roleKey]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="staff-department" className="block font-semibold text-slate-700 mb-1">
              واحد سازمانی
            </label>
            <input
              id="staff-department"
              type="text"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="staff-shift" className="block font-semibold text-slate-700 mb-1">
              شیفت کاری
            </label>
            <select
              id="staff-shift"
              value={form.shift}
              onChange={(e) => setForm({ ...form, shift: e.target.value as ShiftType })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              <option value="morning">شیفت صبح</option>
              <option value="evening">شیفت عصر</option>
              <option value="night">شیفت شب</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#0D2854] hover:bg-[#163E7A] text-white font-bold disabled:opacity-60"
          >
            <UserPlus className="w-4 h-4" />
            {submitting ? 'در حال ذخیره در دیتابیس...' : 'ایجاد حساب در دیتابیس داخلی'}
          </button>
        </div>
      </form>

      {/* Employees Directory & Password / Role Management Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-[#F3F5F9] text-slate-600 border-b border-slate-200">
                <th className="py-3 px-3">کارمند / نام کاربری</th>
                <th className="py-3 px-3">ایمیل / تلفن</th>
                <th className="py-3 px-3">سطح دسترسی (نقش)</th>
                <th className="py-3 px-3">واحد و شیفت</th>
                <th className="py-3 px-3">رمز عبور (دیتابیس داخلی)</th>
                <th className="py-3 px-3">آخرین ورود</th>
                <th className="py-3 px-3">وضعیت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.employees.map((emp) => {
                const isSelf = authUser?.id === emp.id;
                return (
                  <tr key={emp.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3">
                      <p className="font-bold text-[#0D2854]">{emp.fullName}</p>
                      <p className="text-[11px] font-mono text-slate-500" dir="ltr">
                        @{emp.username || emp.email.split('@')[0]}
                      </p>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-600 text-left" dir="ltr">
                      {emp.email}
                      <span className="block text-[11px] text-slate-400">{emp.phone}</span>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        aria-label={`نقش ${emp.fullName}`}
                        disabled={isSelf}
                        value={emp.role}
                        onChange={(e) => void updateStaffUser(emp.id, { role: e.target.value as UserRole })}
                        className="border border-slate-200 rounded-lg px-2 py-1 text-xs font-semibold text-[#1976D2] bg-white disabled:bg-slate-50 disabled:text-slate-500"
                      >
                        {(Object.keys(ROLE_LABELS_FA) as UserRole[]).map((roleKey) => (
                          <option key={roleKey} value={roleKey}>
                            {ROLE_LABELS_FA[roleKey]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-3">
                      {emp.department} · {SHIFT_LABELS_FA[emp.shift]}
                    </td>
                    <td className="py-3 px-3">
                      {pwdEditId === emp.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="password"
                            minLength={6}
                            dir="ltr"
                            placeholder="رمز جدید (۶+)"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            className="w-28 border border-slate-300 rounded px-2 py-1 text-[11px] text-left"
                          />
                          <button
                            type="button"
                            onClick={() => void handleSavePassword(emp.id)}
                            disabled={newPassword.length < 6}
                            className="p-1.5 rounded bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40"
                            title="ذخیره رمز در دیتابیس"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPwdEditId(null);
                              setNewPassword('');
                            }}
                            className="px-1.5 py-1 rounded bg-slate-100 text-slate-600 text-[11px]"
                          >
                            لغو
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                              emp.hasPassword
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {emp.hasPassword ? 'فعال (رمزنگاری‌شده)' : 'تعیین نشده'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setPwdEditId(emp.id);
                              setNewPassword('');
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1976D2] hover:underline"
                          >
                            <KeyRound className="w-3 h-3" />
                            <span>{emp.hasPassword ? 'تغییر رمز' : 'تعیین رمز'}</span>
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 tabular-nums text-slate-500">{formatJalaliDate(emp.lastLogin)}</td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => void updateStaffUser(emp.id, { active: !emp.active })}
                        className={`px-2.5 py-1 rounded font-bold disabled:opacity-50 ${
                          emp.active ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {emp.active ? 'فعال' : 'غیرفعال'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const SettingsView: React.FC = () => {
  const {
    state,
    updateSettings,
    importBackupState,
    resetDemoData,
    showToast,
  } = useErp();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as ErpState;
        if (parsed && Array.isArray(parsed.orders) && Array.isArray(parsed.paperRolls)) {
          importBackupState(parsed);
        } else {
          showToast('ساختار فایل پشتیبان معتبر نیست.', 'error');
        }
      } catch {
        showToast('خطا در خواندن فایل پشتیبان JSON.', 'error');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5">
      {/* General & Calendar Settings */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
        <h2 className="text-sm font-extrabold text-[#0D2854]">تنظیمات عمومی، تقویم و آستانه هشدارها</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">نام رسمی کارخانه</label>
            <input
              type="text"
              value={state.settings.factoryName}
              onChange={(e) => updateSettings({ factoryName: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">نشانی کارخانه</label>
            <input
              type="text"
              value={state.settings.plantLocation}
              onChange={(e) => updateSettings({ plantLocation: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">آستانه هشدار کمبود موجودی کاغذ (کیلوگرم)</label>
            <input
              type="number"
              value={state.settings.lowPaperThresholdKg}
              onChange={(e) => updateSettings({ lowPaperThresholdKg: Number(e.target.value) })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">آستانه هشدار افزایش غیرعادی ضایعات (درصد)</label>
            <input
              type="number"
              step="0.5"
              value={state.settings.highWasteThresholdPct}
              onChange={(e) => updateSettings({ highWasteThresholdPct: Number(e.target.value) })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm tabular-nums"
            />
          </div>
        </div>
        <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-slate-700 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={state.settings.showGregorianInTechnical}
            onChange={(e) => updateSettings({ showGregorianInTechnical: e.target.checked })}
          />
          نمایش تاریخ میلادی در کنار تقویم شمسی در اطلاعات فنی و سفارشات
        </label>
      </section>

      {/* Internal Offline Database Backup / Restore */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-[#0D2854]">
          <Database className="w-5 h-5 text-[#1976D2]" />
          <h3 className="text-sm font-extrabold">پشتیبان‌گیری و بازیابی پایگاه داده داخلی (حالت آفلاین)</h3>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          تمامی اطلاعات مشتریان، سفارشات، انبار کاغذ و ورق، گزارش‌های تولید و حساب‌های کاربری به‌صورت
          آفلاین در دیتابیس داخلی (IndexedDB) ذخیره می‌شوند. می‌توانید در هر لحظه فایل پشتیبان JSON دریافت
          یا بازیابی کنید.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() =>
              exportJsonBackup(
                `karton-mohammad-erp-backup-${new Date().toISOString().slice(0, 10)}.json`,
                state
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800"
          >
            <Download className="w-4 h-4" />
            دریافت نسخه پشتیبان کامل (JSON)
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-bold hover:bg-slate-50"
          >
            <Upload className="w-4 h-4" />
            بازیابی از فایل پشتیبان
          </button>

          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-bold hover:bg-red-100"
          >
            <RotateCcw className="w-4 h-4" />
            بازنشانی داده‌های نمونه کارخانه
          </button>
        </div>
      </section>
    </div>
  );
};
