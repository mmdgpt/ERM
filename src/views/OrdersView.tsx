import React, { useMemo, useState } from 'react';
import { Plus, Search, ArrowLeft } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  generateNextOrderNumber,
  isOrderDelayed,
  ORDER_STATUS_LABELS_FA,
  STAGE_LABELS_FA,
} from '../utils/erpLogic';
import { formatJalaliDate, formatNumberFa } from '../utils/jalali';
import type { OrderPriority } from '../types/erp';

export const OrdersView: React.FC = () => {
  const { state, addOrder, openOrderDetail } = useErp();
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [formError, setFormError] = useState('');

  const nextOrderPreview = useMemo(() => generateNextOrderNumber(state.orders, 1405), [state.orders]);

  const [form, setForm] = useState({
    customerId: state.customers[0]?.id || '',
    productName: '',
    cartonType: 'کارتن آمریکایی (RSC)',
    lengthCm: 45,
    widthCm: 32,
    heightCm: 28,
    quantity: 5000,
    boardLayers: '5-layer' as '3-layer' | '5-layer',
    fluteType: 'BC',
    paperComposition: 'کرافت ۱۷۵ / فلوتینگ ۱۲۵ / تست‌لاینر ۱۳۰ / فلوتینگ ۱۲۵ / کرافت ۱۵۰',
    printType: 'چاپ فلکسو ۲ رنگ',
    printColors: 2,
    needsPoster: false,
    needsDiecut: false,
    needsGluing: true,
    packingType: 'تسمه‌کشی ۲۰ تایی',
    dueDate: '2026-12-10',
    priority: 'high' as OrderPriority,
    responsiblePerson: 'مهندس علی اکبری (برنامه‌ریزی)',
    technicalNotes: '',
    artworkFileName: '',
  });

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.orders.filter((o) => {
      if (statusFilter === 'delayed' && !isOrderDelayed(o, new Date().toISOString())) return false;
      if (statusFilter !== 'all' && statusFilter !== 'delayed' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.productName.toLowerCase().includes(q)
      );
    });
  }, [state.orders, search, statusFilter]);

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const customer = state.customers.find((c) => c.id === form.customerId);
    if (!customer) {
      setFormError('لطفاً مشتری را انتخاب کنید.');
      return;
    }
    if (!form.productName.trim() || form.quantity <= 0) {
      setFormError('نام محصول و تعداد درخواستی (بیشتر از صفر) الزامی است.');
      return;
    }
    const created = addOrder({
      customerId: customer.id,
      customerName: customer.companyName,
      productName: form.productName.trim(),
      cartonType: form.cartonType,
      lengthCm: Number(form.lengthCm),
      widthCm: Number(form.widthCm),
      heightCm: Number(form.heightCm),
      quantity: Number(form.quantity),
      boardLayers: form.boardLayers,
      fluteType: form.fluteType,
      paperComposition: form.paperComposition.trim(),
      printType: form.printType,
      printColors: Number(form.printColors),
      needsPoster: form.needsPoster,
      needsDiecut: form.needsDiecut,
      needsGluing: form.needsGluing,
      packingType: form.packingType,
      dueDate: new Date(form.dueDate).toISOString(),
      priority: form.priority,
      responsiblePerson: form.responsiblePerson.trim() || 'واحد برنامه‌ریزی',
      technicalNotes: form.technicalNotes.trim(),
      artworkFileName: form.artworkFileName.trim() || undefined,
    });
    setFormError('');
    setShowForm(false);
    setForm((prev) => ({ ...prev, productName: '', technicalNotes: '', artworkFileName: '' }));
    openOrderDetail(created.orderNumber);
  };

  return (
    <div className="space-y-5">
      {/* Top Filters & Primary Action */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی شماره سفارش، مشتری یا محصول..."
              aria-label="جستجوی سفارشات"
              className="w-full bg-[#F3F5F9] border border-slate-200 rounded-lg pr-3 pl-9 py-2 text-sm focus:outline-none focus:bg-white focus:border-[#1976D2]"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          </div>
          <div className="flex items-center gap-1 bg-[#F3F5F9] p-1 rounded-lg overflow-x-auto">
            {[
              { id: 'all', label: 'همه' },
              { id: 'in_production', label: 'در حال تولید' },
              { id: 'paused', label: 'متوقف' },
              { id: 'delayed', label: 'تأخیردار' },
              { id: 'completed', label: 'آماده تحویل' },
              { id: 'delivered', label: 'تحویل‌شده' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-white text-[#0D2854] shadow-sm'
                    : 'text-slate-600 hover:text-[#0D2854]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#F57C00] text-white text-sm font-bold hover:bg-[#E06D00] transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          {showForm ? 'بستن فرم سفارش' : 'ثبت سفارش مشتری جدید'}
        </button>
      </div>

      {/* New Order Form (All Section 4 fields) */}
      {showForm && (
        <form onSubmit={handleCreateOrder} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-extrabold text-[#0D2854]">فرم ثبت سفارش جدید مشتری</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                مسیر تولید سفارش بر اساس انتخاب‌های پوستر، دایکات، چسب و چاپ به‌صورت خودکار تنظیم می‌شود.
              </p>
            </div>
            <span className="font-mono text-sm font-bold text-[#1976D2] bg-blue-50 px-3 py-1 rounded-lg" dir="ltr">
              {nextOrderPreview}
            </span>
          </div>

          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700" role="alert">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="ord-customer" className="block text-xs font-semibold text-slate-700 mb-1">
                مشتری *
              </label>
              <select
                id="ord-customer"
                value={form.customerId}
                onChange={(e) => setForm({ ...form, customerId: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                {state.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ord-product" className="block text-xs font-semibold text-slate-700 mb-1">
                نام محصول *
              </label>
              <input
                id="ord-product"
                type="text"
                value={form.productName}
                onChange={(e) => setForm({ ...form, productName: e.target.value })}
                placeholder="مثلاً: کارتن خرما ۵ کیلویی صادراتی"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ord-type" className="block text-xs font-semibold text-slate-700 mb-1">
                نوع کارتن
              </label>
              <select
                id="ord-type"
                value={form.cartonType}
                onChange={(e) => setForm({ ...form, cartonType: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="کارتن آمریکایی (RSC)">کارتن آمریکایی (RSC)</option>
                <option value="کارتن تلسکوپی صادراتی">کارتن تلسکوپی صادراتی</option>
                <option value="جعبه دایکاتی لمینتی">جعبه دایکاتی لمینتی</option>
                <option value="سینی صادراتی دایکاتی">سینی صادراتی دایکاتی</option>
                <option value="کارتن مقاوم رطوبتی">کارتن مقاوم رطوبتی</option>
              </select>
            </div>
            <div>
              <label htmlFor="ord-qty" className="block text-xs font-semibold text-slate-700 mb-1">
                تعداد درخواستی *
              </label>
              <input
                id="ord-qty"
                type="number"
                min={1}
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm tabular-nums"
              />
            </div>

            {/* Dimensions */}
            <div>
              <label htmlFor="ord-len" className="block text-xs font-semibold text-slate-700 mb-1">
                طول (سانتی‌متر)
              </label>
              <input
                id="ord-len"
                type="number"
                value={form.lengthCm}
                onChange={(e) => setForm({ ...form, lengthCm: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="ord-wid" className="block text-xs font-semibold text-slate-700 mb-1">
                عرض (سانتی‌متر)
              </label>
              <input
                id="ord-wid"
                type="number"
                value={form.widthCm}
                onChange={(e) => setForm({ ...form, widthCm: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="ord-hei" className="block text-xs font-semibold text-slate-700 mb-1">
                ارتفاع (سانتی‌متر)
              </label>
              <input
                id="ord-hei"
                type="number"
                value={form.heightCm}
                onChange={(e) => setForm({ ...form, heightCm: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="ord-layers" className="block text-xs font-semibold text-slate-700 mb-1">
                نوع ورق و فلوت
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  id="ord-layers"
                  value={form.boardLayers}
                  onChange={(e) => setForm({ ...form, boardLayers: e.target.value as '3-layer' | '5-layer' })}
                  className="border border-slate-300 rounded-lg px-2 py-2 text-xs bg-white"
                >
                  <option value="3-layer">سه‌لایه</option>
                  <option value="5-layer">پنج‌لایه</option>
                </select>
                <select
                  aria-label="نوع فلوت"
                  value={form.fluteType}
                  onChange={(e) => setForm({ ...form, fluteType: e.target.value })}
                  className="border border-slate-300 rounded-lg px-2 py-2 text-xs bg-white"
                >
                  <option value="B">فلوت B</option>
                  <option value="C">فلوت C</option>
                  <option value="E">فلوت E</option>
                  <option value="BC">فلوت BC</option>
                  <option value="EB">فلوت EB</option>
                </select>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="ord-comp" className="block text-xs font-semibold text-slate-700 mb-1">
                گرماژ و ترکیب کاغذ
              </label>
              <input
                id="ord-comp"
                type="text"
                value={form.paperComposition}
                onChange={(e) => setForm({ ...form, paperComposition: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ord-print" className="block text-xs font-semibold text-slate-700 mb-1">
                نوع چاپ و تعداد رنگ
              </label>
              <div className="grid grid-cols-3 gap-2">
                <input
                  id="ord-print"
                  type="text"
                  value={form.printType}
                  onChange={(e) => setForm({ ...form, printType: e.target.value })}
                  className="col-span-2 border border-slate-300 rounded-lg px-2.5 py-2 text-xs"
                />
                <input
                  aria-label="تعداد رنگ چاپ"
                  type="number"
                  min={0}
                  max={6}
                  value={form.printColors}
                  onChange={(e) => setForm({ ...form, printColors: Number(e.target.value) })}
                  className="border border-slate-300 rounded-lg px-2 py-2 text-xs tabular-nums"
                />
              </div>
            </div>
            <div>
              <label htmlFor="ord-packing" className="block text-xs font-semibold text-slate-700 mb-1">
                نوع بسته‌بندی
              </label>
              <input
                id="ord-packing"
                type="text"
                value={form.packingType}
                onChange={(e) => setForm({ ...form, packingType: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="ord-due" className="block text-xs font-semibold text-slate-700 mb-1">
                تاریخ تحویل درخواستی
              </label>
              <input
                id="ord-due"
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ord-priority" className="block text-xs font-semibold text-slate-700 mb-1">
                اولویت سفارش
              </label>
              <select
                id="ord-priority"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as OrderPriority })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="normal">عادی</option>
                <option value="high">بالا</option>
                <option value="urgent">فوری</option>
              </select>
            </div>
            <div>
              <label htmlFor="ord-artwork" className="block text-xs font-semibold text-slate-700 mb-1">
                فایل طرح / نمونه مشتری
              </label>
              <input
                id="ord-artwork"
                type="text"
                dir="ltr"
                value={form.artworkFileName}
                onChange={(e) => setForm({ ...form, artworkFileName: e.target.value })}
                placeholder="design_sample.pdf"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-right"
              />
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-5">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.needsPoster}
                  onChange={(e) => setForm({ ...form, needsPoster: e.target.checked })}
                  className="rounded border-slate-300"
                />
                نیاز به پوستر
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.needsDiecut}
                  onChange={(e) => setForm({ ...form, needsDiecut: e.target.checked })}
                  className="rounded border-slate-300"
                />
                نیاز به دایکات
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.needsGluing}
                  onChange={(e) => setForm({ ...form, needsGluing: e.target.checked })}
                  className="rounded border-slate-300"
                />
                نیاز به چسب
              </label>
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <label htmlFor="ord-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                توضیحات فنی سفارش
              </label>
              <textarea
                id="ord-notes"
                rows={2}
                value={form.technicalNotes}
                onChange={(e) => setForm({ ...form, technicalNotes: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                placeholder="الزامات رطوبت، چسبندگی، نوع تسمه، استاندارد بسته‌بندی..."
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-50"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-[#0D2854] text-white text-sm font-bold hover:bg-[#163E7A]"
            >
              ثبت سفارش و باز کردن صفحه رهگیری
            </button>
          </div>
        </form>
      )}

      {/* Orders Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-[#F3F5F9] text-slate-600 text-xs border-b border-slate-200">
                <th className="py-3 px-3 font-semibold">شماره سفارش</th>
                <th className="py-3 px-3 font-semibold">مشتری و محصول</th>
                <th className="py-3 px-3 font-semibold">مشخصات ورق و ابعاد</th>
                <th className="py-3 px-3 font-semibold">تعداد</th>
                <th className="py-3 px-3 font-semibold">مراحل خاص</th>
                <th className="py-3 px-3 font-semibold">مرحله فعلی و وضعیت</th>
                <th className="py-3 px-3 font-semibold">موعد تحویل</th>
                <th className="py-3 px-3 font-semibold">رهگیری</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredOrders.map((o) => {
                const delayed = isOrderDelayed(o, new Date().toISOString());
                return (
                  <tr key={o.id} className="hover:bg-blue-50/40">
                    <td className="py-3 px-3 font-mono font-bold text-[#0D2854] whitespace-nowrap" dir="ltr">
                      {o.orderNumber}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-800">{o.customerName}</p>
                      <p className="text-[11px] text-slate-500">{o.productName}</p>
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                      <span>{o.boardLayers === '5-layer' ? '۵ لایه' : '۳ لایه'} فلوت {o.fluteType}</span>
                      <span className="mx-1 text-slate-300">·</span>
                      <span className="tabular-nums">
                        {formatNumberFa(o.lengthCm)}×{formatNumberFa(o.widthCm)}×{formatNumberFa(o.heightCm)}
                      </span>
                    </td>
                    <td className="py-3 px-3 tabular-nums font-bold text-slate-800 whitespace-nowrap">
                      {formatNumberFa(o.quantity)}
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                      {[
                        o.printColors > 0 ? `چاپ ${formatNumberFa(o.printColors)} رنگ` : null,
                        o.needsPoster ? 'پوستر' : null,
                        o.needsDiecut ? 'دایکات' : null,
                        o.needsGluing ? 'چسب' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <p className="font-bold text-[#1976D2]">{STAGE_LABELS_FA[o.currentStage]}</p>
                      <p className={`text-[11px] ${delayed || o.status === 'paused' ? 'text-red-600 font-semibold' : 'text-slate-500'}`}>
                        {ORDER_STATUS_LABELS_FA[o.status]} {delayed ? '· تأخیردار' : ''}
                      </p>
                    </td>
                    <td className="py-3 px-3 tabular-nums whitespace-nowrap text-slate-600">
                      {formatJalaliDate(o.dueDate, {
                        showGregorian: state.settings.showGregorianInTechnical,
                      })}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openOrderDetail(o.orderNumber)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0D2854] text-white font-semibold hover:bg-[#163E7A]"
                      >
                        صفحه سفارش
                        <ArrowLeft className="w-3.5 h-3.5" />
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
