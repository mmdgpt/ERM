import React, { useState } from 'react';
import { ShieldCheck, Truck, Plus } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { formatJalaliDate, formatNumberFa } from '../utils/jalali';
import type { QcResult } from '../types/erp';

const QC_ITEMS = [
  { key: 'dimensions', label: 'ابعاد دقیق طول، عرض و ارتفاع' },
  { key: 'sheetQuality', label: 'کیفیت ورق و استحکام فلوت' },
  { key: 'printQuality', label: 'کیفیت چاپ و رجیستر رنگ' },
  { key: 'posterQuality', label: 'کیفیت پوستر و لمینت' },
  { key: 'diecutQuality', label: 'کیفیت دایکات و خط‌تا' },
  { key: 'glueQuality', label: 'کیفیت چسب و لب‌چسب' },
  { key: 'strength', label: 'مقاومت و استحکام فشاری' },
  { key: 'appearance', label: 'سلامت ظاهری و تمیزی' },
  { key: 'packingQuality', label: 'کیفیت بسته‌بندی و تسمه‌کشی' },
] as const;

const QC_RESULT_FA: Record<QcResult, string> = {
  approved: 'تأیید نهایی',
  rejected: 'رد کیفیت',
  rework_needed: 'نیازمند اصلاح',
};

export const QualityDeliveryView: React.FC = () => {
  const { state, addQualityInspection, addDeliveryRecord, openOrderDetail, currentUserName } = useErp();
  const [tab, setTab] = useState<'qc' | 'delivery'>('qc');

  const [qcForm, setQcForm] = useState({
    orderNumber: state.orders[0]?.orderNumber || '',
    inspector: currentUserName,
    result: 'approved' as QcResult,
    notes: '',
    checks: {
      dimensions: true,
      sheetQuality: true,
      printQuality: true,
      posterQuality: true,
      diecutQuality: true,
      glueQuality: true,
      strength: true,
      appearance: true,
      packingQuality: true,
    },
  });

  const [delForm, setDelForm] = useState({
    orderNumber: state.orders.find((o) => o.status === 'completed')?.orderNumber || state.orders[0]?.orderNumber || '',
    deliveredQty: 9000,
    voucherNumber: `H-1405-${Math.floor(320 + Math.random() * 80)}`,
    deliveredBy: 'کاظم جعفری',
    receivedBy: '',
    notes: '',
  });

  const handleQcSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const order = state.orders.find((o) => o.orderNumber === qcForm.orderNumber);
    addQualityInspection({
      orderNumber: qcForm.orderNumber,
      customerName: order?.customerName || 'مشتری کارتن محمد',
      inspector: qcForm.inspector.trim() || currentUserName,
      checks: qcForm.checks,
      result: qcForm.result,
      notes: qcForm.notes.trim(),
    });
    setQcForm((p) => ({ ...p, notes: '' }));
  };

  const handleDeliverySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const order = state.orders.find((o) => o.orderNumber === delForm.orderNumber);
    if (!order || !delForm.receivedBy.trim()) return;
    const remainingQty = Math.max(0, order.quantity - Number(delForm.deliveredQty));
    addDeliveryRecord({
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      requestedQty: order.quantity,
      goodProducedQty: Number(delForm.deliveredQty),
      deliveredQty: Number(delForm.deliveredQty),
      remainingQty,
      voucherNumber: delForm.voucherNumber.trim(),
      deliveredBy: delForm.deliveredBy.trim(),
      receivedBy: delForm.receivedBy.trim(),
      notes: delForm.notes.trim(),
    });
    setDelForm((p) => ({
      ...p,
      receivedBy: '',
      notes: '',
      voucherNumber: `H-1405-${Math.floor(400 + Math.random() * 500)}`,
    }));
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-[#F3F5F9] p-1 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setTab('qc')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-md font-bold ${
              tab === 'qc' ? 'bg-[#0D2854] text-white' : 'text-slate-600'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            کنترل کیفیت (QC)
          </button>
          <button
            type="button"
            onClick={() => setTab('delivery')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-md font-bold ${
              tab === 'delivery' ? 'bg-[#0D2854] text-white' : 'text-slate-600'
            }`}
          >
            <Truck className="w-4 h-4" />
            تحویل سفارش و حواله خروج
          </button>
        </div>
      </div>

      {tab === 'qc' ? (
        <>
          <form onSubmit={handleQcSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
            <h2 className="text-sm font-extrabold text-[#0D2854]">ثبت چک‌لیست کنترل کیفیت ۹گانه سفارش</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">شماره سفارش</label>
                <select
                  value={qcForm.orderNumber}
                  onChange={(e) => setQcForm({ ...qcForm, orderNumber: e.target.value })}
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
                <label className="block font-semibold text-slate-700 mb-1">نام بازرس کنترل کیفیت</label>
                <input
                  type="text"
                  value={qcForm.inspector}
                  onChange={(e) => setQcForm({ ...qcForm, inspector: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">نتیجه کنترل کیفیت</label>
                <select
                  value={qcForm.result}
                  onChange={(e) => setQcForm({ ...qcForm, result: e.target.value as QcResult })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white font-bold"
                >
                  <option value="approved">تأیید</option>
                  <option value="rework_needed">نیازمند اصلاح</option>
                  <option value="rejected">رد</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200">
              {QC_ITEMS.map((item) => (
                <label key={item.key} className="inline-flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={qcForm.checks[item.key]}
                    onChange={(e) =>
                      setQcForm({
                        ...qcForm,
                        checks: { ...qcForm.checks, [item.key]: e.target.checked },
                      })
                    }
                  />
                  {item.label}
                </label>
              ))}
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">توضیحات بازرس</label>
              <input
                type="text"
                value={qcForm.notes}
                onChange={(e) => setQcForm({ ...qcForm, notes: e.target.value })}
                placeholder="نتیجه تست مقاومت، خط‌تا، چاپ و بسته‌بندی..."
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#0D2854] text-white font-bold hover:bg-[#163E7A]"
              >
                <Plus className="w-4 h-4" />
                ثبت گواهی کنترل کیفیت
              </button>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F3F5F9] text-slate-600 border-b border-slate-200">
                    <th className="py-3 px-3">سفارش</th>
                    <th className="py-3 px-3">مشتری</th>
                    <th className="py-3 px-3">بازرس</th>
                    <th className="py-3 px-3">تاریخ بازرسی</th>
                    <th className="py-3 px-3">نتیجه کنترل</th>
                    <th className="py-3 px-3">توضیحات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.qualityInspections.map((q) => (
                    <tr key={q.id}>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => openOrderDetail(q.orderNumber)}
                          className="font-mono font-bold text-[#1976D2] hover:underline"
                          dir="ltr"
                        >
                          {q.orderNumber}
                        </button>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-800">{q.customerName}</td>
                      <td className="py-3 px-3">{q.inspector}</td>
                      <td className="py-3 px-3 tabular-nums">{formatJalaliDate(q.inspectedAt)}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`font-bold ${
                            q.result === 'approved'
                              ? 'text-emerald-700'
                              : q.result === 'rejected'
                                ? 'text-red-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {QC_RESULT_FA[q.result]}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600">{q.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <>
          <form onSubmit={handleDeliverySubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
            <h2 className="text-sm font-extrabold text-[#0D2854]">صدور حواله تحویل سفارش به مشتری</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">شماره سفارش</label>
                <select
                  value={delForm.orderNumber}
                  onChange={(e) => {
                    const ord = state.orders.find((o) => o.orderNumber === e.target.value);
                    setDelForm({ ...delForm, orderNumber: e.target.value, deliveredQty: ord?.quantity || 1000 });
                  }}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white font-mono"
                >
                  {state.orders.map((o) => (
                    <option key={o.id} value={o.orderNumber}>
                      {o.orderNumber} — {o.customerName} ({formatNumberFa(o.quantity)} عدد)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">تعداد تحویل‌شده</label>
                <input
                  type="number"
                  value={delForm.deliveredQty}
                  onChange={(e) => setDelForm({ ...delForm, deliveredQty: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">شماره حواله خروج</label>
                <input
                  type="text"
                  dir="ltr"
                  value={delForm.voucherNumber}
                  onChange={(e) => setDelForm({ ...delForm, voucherNumber: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-right font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">نام تحویل‌دهنده (کارخانه)</label>
                <input
                  type="text"
                  value={delForm.deliveredBy}
                  onChange={(e) => setDelForm({ ...delForm, deliveredBy: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">نام تحویل‌گیرنده (مشتری / راننده) *</label>
                <input
                  type="text"
                  required
                  value={delForm.receivedBy}
                  onChange={(e) => setDelForm({ ...delForm, receivedBy: e.target.value })}
                  placeholder="نام و نام خانوادگی تحویل‌گیرنده"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">توضیحات بارگیری و ارسال</label>
                <input
                  type="text"
                  value={delForm.notes}
                  onChange={(e) => setDelForm({ ...delForm, notes: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#F57C00] text-white font-bold hover:bg-[#E06D00]"
              >
                <Truck className="w-4 h-4" />
                ثبت تحویل و صدور حواله
              </button>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F3F5F9] text-slate-600 border-b border-slate-200">
                    <th className="py-3 px-3">شماره حواله</th>
                    <th className="py-3 px-3">سفارش / مشتری</th>
                    <th className="py-3 px-3">درخواستی / تحویل‌شده / مانده</th>
                    <th className="py-3 px-3">تحویل‌دهنده / گیرنده</th>
                    <th className="py-3 px-3">تاریخ تحویل</th>
                    <th className="py-3 px-3">توضیحات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.deliveries.map((d) => (
                    <tr key={d.id}>
                      <td className="py-3 px-3 font-mono font-bold text-[#0D2854]" dir="ltr">
                        {d.voucherNumber}
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-mono font-bold text-[#1976D2]" dir="ltr">{d.orderNumber}</span>
                        <span className="block text-[11px] text-slate-600">{d.customerName}</span>
                      </td>
                      <td className="py-3 px-3 tabular-nums">
                        {formatNumberFa(d.requestedQty)} / <strong className="text-emerald-700">{formatNumberFa(d.deliveredQty)}</strong> / مانده: {formatNumberFa(d.remainingQty)}
                      </td>
                      <td className="py-3 px-3">
                        {d.deliveredBy} ← <strong>{d.receivedBy}</strong>
                      </td>
                      <td className="py-3 px-3 tabular-nums">{formatJalaliDate(d.deliveryDate)}</td>
                      <td className="py-3 px-3 text-slate-600">{d.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
