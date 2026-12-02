import React, { useMemo, useState } from 'react';
import { Plus, Layers, AlertTriangle } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { SHIFT_LABELS_FA, STAGE_LABELS_FA } from '../utils/erpLogic';
import { formatJalaliDate, formatNumberFa, formatShortTime24 } from '../utils/jalali';
import type { SheetAllocationType, ShiftType, WorkflowStageKey } from '../types/erp';

const ALLOC_LABELS: Record<SheetAllocationType, string> = {
  allocated: 'تخصیص‌یافته به سفارش',
  stock_ready: 'ورق آماده مصرف (آزاد)',
  semi_finished: 'نیمه‌ساخته / مانده قابل استفاده',
};

export const SheetWarehouseView: React.FC = () => {
  const { state, addSheetBatch, updateSheetStage, openOrderDetail } = useErp();
  const [filterType, setFilterType] = useState<'all' | SheetAllocationType | 'unassigned'>('all');
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    batchCode: `SH-1405-${Math.floor(410 + Math.random() * 80)}`,
    orderNumber: state.orders[0]?.orderNumber || 'STOCK-STD',
    sheetType: '۵ لایه BC کرافت',
    allocationType: 'allocated' as SheetAllocationType,
    widthCm: 115,
    lengthCm: 170,
    producedQty: 4000,
    wasteQty: 80,
    machine: 'خط ورق‌سازی شماره ۱',
    shift: 'morning' as ShiftType,
    operator: 'محمود بهرامی',
    location: 'انبار ورق - زون A2',
    currentStage: 'cutting' as WorkflowStageKey | 'unassigned',
  });

  const filtered = useMemo(() => {
    return state.sheetBatches.filter((b) => {
      if (filterType === 'unassigned') return b.currentStage === 'unassigned';
      if (filterType !== 'all' && b.allocationType !== filterType) return false;
      return true;
    });
  }, [state.sheetBatches, filterType]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const order = state.orders.find((o) => o.orderNumber === form.orderNumber);
    const goodQty = Math.max(0, Number(form.producedQty) - Number(form.wasteQty));
    addSheetBatch({
      batchCode: form.batchCode.trim(),
      orderNumber: form.allocationType === 'stock_ready' ? 'STOCK-STD' : form.orderNumber,
      customerName:
        form.allocationType === 'stock_ready'
          ? 'موجودی آزاد کارخانه (ورق آماده مصرف)'
          : order?.customerName || 'مشتری کارتن محمد',
      sheetType: form.sheetType.trim(),
      allocationType: form.allocationType,
      widthCm: Number(form.widthCm),
      lengthCm: Number(form.lengthCm),
      producedQty: Number(form.producedQty),
      goodQty,
      wasteQty: Number(form.wasteQty),
      remainingQty: goodQty,
      machine: form.machine,
      shift: form.shift,
      operator: form.operator.trim(),
      location: form.location.trim(),
      currentStage: form.currentStage,
    });
    setShowForm(false);
  };

  return (
    <div className="space-y-5">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">ورق تخصیص‌یافته به سفارشات</p>
          <p className="text-2xl font-extrabold text-[#0D2854] tabular-nums mt-1">
            {formatNumberFa(
              state.sheetBatches
                .filter((b) => b.allocationType === 'allocated')
                .reduce((s, b) => s + b.remainingQty, 0)
            )}{' '}
            <span className="text-xs font-normal text-slate-500">عدد</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">ورق آماده مصرف (آزاد)</p>
          <p className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
            {formatNumberFa(
              state.sheetBatches
                .filter((b) => b.allocationType === 'stock_ready')
                .reduce((s, b) => s + b.remainingQty, 0)
            )}{' '}
            <span className="text-xs font-normal text-slate-500">عدد</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">ورق نیمه‌ساخته / بدون تعیین مرحله بعد</p>
          <p className="text-2xl font-extrabold text-[#F57C00] tabular-nums mt-1">
            {formatNumberFa(
              state.sheetBatches
                .filter((b) => b.allocationType === 'semi_finished' || b.currentStage === 'unassigned')
                .reduce((s, b) => s + b.remainingQty, 0)
            )}{' '}
            <span className="text-xs font-normal text-slate-500">عدد</span>
          </p>
        </div>
      </div>

      {/* Filters & Action */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-[#F3F5F9] p-1 rounded-lg overflow-x-auto text-xs">
          {[
            { id: 'all', label: 'همه دسته‌ورق‌ها' },
            { id: 'allocated', label: 'تخصیص‌یافته به سفارش' },
            { id: 'stock_ready', label: 'ورق آماده مصرف' },
            { id: 'semi_finished', label: 'نیمه‌ساخته / مانده' },
            { id: 'unassigned', label: 'بدون تعیین مرحله بعد' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilterType(t.id as typeof filterType)}
              className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap ${
                filterType === t.id ? 'bg-[#0D2854] text-white' : 'text-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#F57C00] text-white text-xs font-bold hover:bg-[#E06D00] whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          ثبت دسته ورق جدید
        </button>
      </div>

      {/* Add Sheet Batch Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
          <h3 className="text-sm font-extrabold text-[#0D2854] flex items-center gap-2">
            <Layers className="w-4 h-4" />
            ثبت دسته ورق تولیدشده در انبار شیت
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">شناسه دسته ورق</label>
              <input
                type="text"
                dir="ltr"
                value={form.batchCode}
                onChange={(e) => setForm({ ...form, batchCode: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-right font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">نوع موجودی ورق</label>
              <select
                value={form.allocationType}
                onChange={(e) => setForm({ ...form, allocationType: e.target.value as SheetAllocationType })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                <option value="allocated">تخصیص‌یافته به سفارش</option>
                <option value="stock_ready">ورق آماده مصرف (آزاد)</option>
                <option value="semi_finished">نیمه‌ساخته / مانده قابل استفاده</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">شماره سفارش مرتبط</label>
              <select
                value={form.orderNumber}
                onChange={(e) => setForm({ ...form, orderNumber: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white font-mono"
              >
                {state.orders.map((o) => (
                  <option key={o.id} value={o.orderNumber}>
                    {o.orderNumber} — {o.customerName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">نوع ورق</label>
              <input
                type="text"
                value={form.sheetType}
                onChange={(e) => setForm({ ...form, sheetType: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">تعداد تولیدشده</label>
              <input
                type="number"
                value={form.producedQty}
                onChange={(e) => setForm({ ...form, producedQty: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">تعداد ضایعات</label>
              <input
                type="number"
                value={form.wasteQty}
                onChange={(e) => setForm({ ...form, wasteQty: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">اپراتور و شیفت</label>
              <input
                type="text"
                value={form.operator}
                onChange={(e) => setForm({ ...form, operator: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">محل نگهداری در انبار</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-lg border border-slate-300">
              انصراف
            </button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#0D2854] text-white font-bold">
              ثبت در انبار ورق
            </button>
          </div>
        </form>
      )}

      {/* Sheet Batches Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-[#F3F5F9] text-slate-600 border-b border-slate-200">
                <th className="py-3 px-3">شناسه دسته</th>
                <th className="py-3 px-3">سفارش و مشتری</th>
                <th className="py-3 px-3">نوع ورق و ابعاد</th>
                <th className="py-3 px-3">تولید / سالم / ضایعات</th>
                <th className="py-3 px-3">مانده قابل مصرف</th>
                <th className="py-3 px-3">دستگاه / شیفت / اپراتور</th>
                <th className="py-3 px-3">محل نگهداری</th>
                <th className="py-3 px-3">مرحله فعلی / بعدی</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((b) => (
                <tr key={b.id} className={b.currentStage === 'unassigned' ? 'bg-amber-50/40' : 'hover:bg-blue-50/30'}>
                  <td className="py-3 px-3 font-mono font-bold text-[#0D2854]" dir="ltr">
                    {b.batchCode}
                    <span className="block text-[10px] font-sans font-normal text-slate-500">
                      {formatJalaliDate(b.producedAt)} · {formatShortTime24(b.producedAt)}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    {b.orderNumber !== 'STOCK-STD' ? (
                      <button
                        type="button"
                        onClick={() => openOrderDetail(b.orderNumber)}
                        className="font-mono font-bold text-[#1976D2] hover:underline"
                        dir="ltr"
                      >
                        {b.orderNumber}
                      </button>
                    ) : (
                      <span className="font-bold text-emerald-700">آزاد (استوک)</span>
                    )}
                    <p className="text-[11px] text-slate-600">{b.customerName}</p>
                    <p className="text-[10px] text-slate-400">{ALLOC_LABELS[b.allocationType]}</p>
                  </td>
                  <td className="py-3 px-3">
                    <p className="font-semibold text-slate-800">{b.sheetType}</p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {formatNumberFa(b.lengthCm)} × {formatNumberFa(b.widthCm)} سانتی‌متر
                    </p>
                  </td>
                  <td className="py-3 px-3 tabular-nums whitespace-nowrap">
                    <span>کل: {formatNumberFa(b.producedQty)}</span>
                    <span className="mx-1 text-slate-300">/</span>
                    <span className="text-emerald-700 font-bold">سالم: {formatNumberFa(b.goodQty)}</span>
                    <span className="mx-1 text-slate-300">/</span>
                    <span className="text-red-600">ضایعات: {formatNumberFa(b.wasteQty)}</span>
                  </td>
                  <td className="py-3 px-3 tabular-nums font-extrabold text-[#0D2854]">
                    {formatNumberFa(b.remainingQty)} عدد
                  </td>
                  <td className="py-3 px-3 text-slate-600">
                    <p className="font-semibold">{b.machine}</p>
                    <p className="text-[11px]">{SHIFT_LABELS_FA[b.shift]} · {b.operator}</p>
                  </td>
                  <td className="py-3 px-3 text-slate-600">{b.location}</td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-1.5">
                      {b.currentStage === 'unassigned' && (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      )}
                      <select
                        aria-label={`مرحله بعدی دسته ورق ${b.batchCode}`}
                        value={b.currentStage}
                        onChange={(e) =>
                          updateSheetStage(b.id, e.target.value as WorkflowStageKey | 'unassigned')
                        }
                        className="border border-slate-200 rounded-md px-2 py-1 text-xs bg-white font-semibold"
                      >
                        <option value="unassigned">{STAGE_LABELS_FA.unassigned}</option>
                        <option value="sheet_warehouse">انبار ورق</option>
                        <option value="cutting">ارسال به برش و کات</option>
                        <option value="flexo">ارسال به چاپ فلکسو</option>
                        <option value="poster_mounted">ارسال به نصب پوستر</option>
                        <option value="diecut">ارسال به دایکات</option>
                        <option value="gluing">ارسال به چسب</option>
                      </select>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
