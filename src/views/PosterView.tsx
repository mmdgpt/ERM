import React, { useState } from 'react';
import { CheckCircle2, Clock, Plus } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { formatJalaliDate, formatNumberFa, formatShortTime24 } from '../utils/jalali';

export const PosterView: React.FC = () => {
  const { state, upsertPosterTrack, openOrderDetail } = useErp();
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    orderNumber: state.orders.find((o) => o.needsPoster)?.orderNumber || state.orders[0]?.orderNumber || '',
    posterRequired: true,
    posterOrdered: true,
    posterArrived: true,
    receivedQty: 6000,
    goodPosterQty: 5940,
    defectivePosterQty: 60,
    mountedToSheet: false,
    mountedQty: 0,
    installerName: 'رضا مومنی (اپراتور لمینت)',
    notes: '',
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const order = state.orders.find((o) => o.orderNumber === form.orderNumber);
    const remainingToMountQty = Math.max(0, Number(form.goodPosterQty) - Number(form.mountedQty));
    upsertPosterTrack({
      id: editingId || undefined,
      orderNumber: form.orderNumber,
      customerName: order?.customerName || 'مشتری کارتن محمد',
      posterRequired: form.posterRequired,
      posterOrdered: form.posterOrdered,
      posterArrived: form.posterArrived,
      receivedQty: Number(form.receivedQty),
      goodPosterQty: Number(form.goodPosterQty),
      defectivePosterQty: Number(form.defectivePosterQty),
      mountedToSheet: form.mountedToSheet && Number(form.mountedQty) > 0,
      mountedQty: Number(form.mountedQty),
      remainingToMountQty,
      installerName: form.installerName.trim(),
      notes: form.notes.trim(),
    });
    setEditingId(null);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <h2 className="text-base font-extrabold text-[#0D2854]">
          کنترل دو مرحله‌ای پوستر: تفکیک کامل «دریافت پوستر» از «نصب پوستر روی ورق»
        </h2>
        <p className="text-xs text-slate-600 mt-1">
          برای جلوگیری از اشتباه در گزارش وضعیت سفارش، مرحله سفارش و ورود پوستر به کارخانه به‌صورت مستقل از عملیات نصب و لمینت روی ورق ثبت و نمایش داده می‌شود.
        </p>
      </div>

      {/* Form */}
      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Phase 1: Ordering & Receiving Poster */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-3">
            <h3 className="text-sm font-bold text-[#0D2854]">مرحله ۱: وضعیت سفارش و ورود پوستر به کارخانه</h3>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">شماره سفارش</label>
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
            <div className="flex flex-wrap gap-4 pt-1">
              <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.posterRequired}
                  onChange={(e) => setForm({ ...form, posterRequired: e.target.checked })}
                />
                پوستر موردنیاز است
              </label>
              <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.posterOrdered}
                  onChange={(e) => setForm({ ...form, posterOrdered: e.target.checked })}
                />
                سفارش داده شده
              </label>
              <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.posterArrived}
                  onChange={(e) => setForm({ ...form, posterArrived: e.target.checked })}
                />
                به کارخانه رسیده است
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">تعداد دریافتی</label>
                <input
                  type="number"
                  value={form.receivedQty}
                  onChange={(e) => setForm({ ...form, receivedQty: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-2 bg-white tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">پوستر سالم</label>
                <input
                  type="number"
                  value={form.goodPosterQty}
                  onChange={(e) => setForm({ ...form, goodPosterQty: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-2 bg-white tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">پوستر معیوب</label>
                <input
                  type="number"
                  value={form.defectivePosterQty}
                  onChange={(e) => setForm({ ...form, defectivePosterQty: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-2 bg-white tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Phase 2: Mounting Poster on Board */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-3">
            <h3 className="text-sm font-bold text-[#F57C00]">مرحله ۲: عملیات نصب و لمینت پوستر روی ورق</h3>
            <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                disabled={!form.posterArrived}
                checked={form.mountedToSheet}
                onChange={(e) => setForm({ ...form, mountedToSheet: e.target.checked })}
              />
              پوستر به ورق نصب شده است (فقط پس از ورود پوستر به کارخانه فعال می‌شود)
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">تعداد نصب‌شده روی ورق</label>
                <input
                  type="number"
                  disabled={!form.posterArrived}
                  value={form.mountedQty}
                  onChange={(e) => setForm({ ...form, mountedQty: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white tabular-nums disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">مسئول نصب پوستر</label>
                <input
                  type="text"
                  value={form.installerName}
                  onChange={(e) => setForm({ ...form, installerName: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">توضیحات فنی نصب و چسبندگی</label>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              />
            </div>
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#0D2854] text-white font-bold hover:bg-[#163E7A]"
          >
            <Plus className="w-4 h-4" />
            {editingId ? 'به‌روزرسانی وضعیت پوستر' : 'ثبت وضعیت پوستر و نصب'}
          </button>
        </div>
      </form>

      {/* Poster Tracking Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {state.posterTracks.map((pt) => (
          <div key={pt.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <button
                  type="button"
                  onClick={() => openOrderDetail(pt.orderNumber)}
                  className="font-mono font-extrabold text-sm text-[#0D2854] hover:underline"
                  dir="ltr"
                >
                  {pt.orderNumber}
                </button>
                <span className="mx-2 text-slate-300">·</span>
                <span className="font-semibold text-slate-700">{pt.customerName}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingId(pt.id);
                  setForm({
                    orderNumber: pt.orderNumber,
                    posterRequired: pt.posterRequired,
                    posterOrdered: pt.posterOrdered,
                    posterArrived: pt.posterArrived,
                    receivedQty: pt.receivedQty,
                    goodPosterQty: pt.goodPosterQty,
                    defectivePosterQty: pt.defectivePosterQty,
                    mountedToSheet: pt.mountedToSheet,
                    mountedQty: pt.mountedQty,
                    installerName: pt.installerName,
                    notes: pt.notes || '',
                  });
                }}
                className="px-2.5 py-1 rounded bg-[#1976D2]/10 text-[#1976D2] font-semibold hover:bg-[#1976D2] hover:text-white"
              >
                ویرایش وضعیت
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200">
                <p className="font-bold text-[#0D2854] mb-1.5 flex items-center gap-1.5">
                  <CheckCircle2 className={`w-4 h-4 ${pt.posterArrived ? 'text-emerald-600' : 'text-slate-300'}`} />
                  وضعیت ورود پوستر
                </p>
                <p className="text-slate-600">سفارش داده شده: <strong>{pt.posterOrdered ? 'بله' : 'خیر'}</strong></p>
                <p className="text-slate-600">رسیده به کارخانه: <strong>{pt.posterArrived ? 'بله' : 'خیر'}</strong></p>
                <p className="text-slate-600 tabular-nums mt-1">
                  دریافتی: {formatNumberFa(pt.receivedQty)} · سالم: <strong className="text-emerald-700">{formatNumberFa(pt.goodPosterQty)}</strong> · معیوب: <strong className="text-red-600">{formatNumberFa(pt.defectivePosterQty)}</strong>
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200">
                <p className="font-bold text-[#F57C00] mb-1.5 flex items-center gap-1.5">
                  <Clock className={`w-4 h-4 ${pt.mountedToSheet ? 'text-emerald-600' : 'text-amber-500'}`} />
                  وضعیت نصب روی ورق
                </p>
                <p className="text-slate-600">
                  نصب تکمیل شده؟: <strong>{pt.mountedToSheet ? 'بله، نصب شده' : 'خیر، در حال انجام / مانده'}</strong>
                </p>
                <p className="text-slate-600 tabular-nums mt-1">
                  نصب‌شده: <strong className="text-[#0D2854]">{formatNumberFa(pt.mountedQty)}</strong> · باقی‌مانده: <strong className="text-amber-700">{formatNumberFa(pt.remainingToMountQty)}</strong>
                </p>
                <p className="text-slate-500 mt-1">مسئول نصب: {pt.installerName}</p>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              آخرین ثبت: {formatJalaliDate(pt.operationTimestamp)} ساعت {formatShortTime24(pt.operationTimestamp)} {pt.notes ? `· ${pt.notes}` : ''}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
