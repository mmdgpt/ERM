import React, { useState } from 'react';
import { CalendarClock, ArrowLeft, PlayCircle, PauseCircle } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ORDER_STATUS_LABELS_FA, SHIFT_LABELS_FA, STAGE_LABELS_FA } from '../utils/erpLogic';
import { formatJalaliDate, formatNumberFa } from '../utils/jalali';
import type { OrderPriority, ShiftType } from '../types/erp';

const MACHINES = [
  'خط ورق‌سازی شماره ۱ (۲۲۰ سانتی)',
  'خط ورق‌سازی شماره ۲ (۱۸۰ سانتی)',
  'برش و خط‌کش اتوماتیک ۱',
  'فلکسو ۴ رنگ شماره ۱',
  'فلکسو ۳ رنگ شماره ۲',
  'دایکات اتوماتیک شماره ۱',
  'دایکات اتوماتیک شماره ۲',
  'لب‌چسب اتوماتیک شماره ۱',
  'لب‌چسب اتوماتیک شماره ۲',
  'خط تسمه‌کش اتوماتیک ۱',
];

export const PlanningView: React.FC = () => {
  const { state, updateOrderPlan, openOrderDetail } = useErp();
  const [shiftFilter, setShiftFilter] = useState<'all' | ShiftType>('all');

  const activeOrders = state.orders.filter(
    (o) =>
      o.status !== 'delivered' &&
      (shiftFilter === 'all' || o.assignedShift === shiftFilter)
  );

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <CalendarClock className="w-5 h-5 text-[#0D2854]" />
          <div>
            <h2 className="text-sm font-extrabold text-[#0D2854]">
              تابلوی برنامه‌ریزی و تخصیص سفارشات به خطوط و شیفت‌ها
            </h2>
            <p className="text-xs text-slate-500">
              تغییر اولویت، دستگاه، شیفت کاری یا توقف موقت سفارش بلافاصله در خطوط کارخانه اعمال می‌شود.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 bg-[#F3F5F9] p-1 rounded-lg text-xs">
          {(['all', 'morning', 'evening', 'night'] as const).map((sh) => (
            <button
              key={sh}
              type="button"
              onClick={() => setShiftFilter(sh)}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                shiftFilter === sh ? 'bg-white text-[#0D2854] shadow-sm' : 'text-slate-600'
              }`}
            >
              {sh === 'all' ? 'همه شیفت‌ها' : SHIFT_LABELS_FA[sh]}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-[#F3F5F9] text-slate-600 border-b border-slate-200">
                <th className="py-3 px-3">کد سفارش</th>
                <th className="py-3 px-3">مشتری و محصول</th>
                <th className="py-3 px-3">تعداد</th>
                <th className="py-3 px-3">مرحله فعلی</th>
                <th className="py-3 px-3">اولویت</th>
                <th className="py-3 px-3">دستگاه تخصیص‌یافته</th>
                <th className="py-3 px-3">شیفت</th>
                <th className="py-3 px-3">موعد تحویل</th>
                <th className="py-3 px-3">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeOrders.map((ord) => (
                <tr key={ord.id} className="hover:bg-blue-50/30">
                  <td className="py-3 px-3 font-mono font-bold text-[#0D2854] whitespace-nowrap" dir="ltr">
                    {ord.orderNumber}
                  </td>
                  <td className="py-3 px-3">
                    <p className="font-bold text-slate-800">{ord.customerName}</p>
                    <p className="text-[11px] text-slate-500">{ord.productName}</p>
                  </td>
                  <td className="py-3 px-3 tabular-nums font-bold">{formatNumberFa(ord.quantity)}</td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className="font-semibold text-[#1976D2]">{STAGE_LABELS_FA[ord.currentStage]}</span>
                    <span className="block text-[11px] text-slate-500">{ORDER_STATUS_LABELS_FA[ord.status]}</span>
                  </td>
                  <td className="py-3 px-3">
                    <select
                      aria-label={`اولویت سفارش ${ord.orderNumber}`}
                      value={ord.priority}
                      onChange={(e) => updateOrderPlan(ord.id, { priority: e.target.value as OrderPriority })}
                      className="border border-slate-200 rounded-md px-2 py-1 text-xs bg-white font-semibold"
                    >
                      <option value="normal">عادی</option>
                      <option value="high">بالا</option>
                      <option value="urgent">فوری</option>
                    </select>
                  </td>
                  <td className="py-3 px-3">
                    <select
                      aria-label={`دستگاه سفارش ${ord.orderNumber}`}
                      value={ord.assignedMachine || MACHINES[0]}
                      onChange={(e) => updateOrderPlan(ord.id, { assignedMachine: e.target.value })}
                      className="border border-slate-200 rounded-md px-2 py-1 text-xs bg-white max-w-[190px]"
                    >
                      {MACHINES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 px-3">
                    <select
                      aria-label={`شیفت سفارش ${ord.orderNumber}`}
                      value={ord.assignedShift || 'morning'}
                      onChange={(e) => updateOrderPlan(ord.id, { assignedShift: e.target.value as ShiftType })}
                      className="border border-slate-200 rounded-md px-2 py-1 text-xs bg-white"
                    >
                      <option value="morning">صبح</option>
                      <option value="evening">عصر</option>
                      <option value="night">شب</option>
                    </select>
                  </td>
                  <td className="py-3 px-3 tabular-nums whitespace-nowrap">{formatJalaliDate(ord.dueDate)}</td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      {ord.status === 'paused' ? (
                        <button
                          type="button"
                          onClick={() => updateOrderPlan(ord.id, { status: 'in_production', pauseReason: undefined })}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                        >
                          <PlayCircle className="w-3.5 h-3.5" />
                          ادامه
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            updateOrderPlan(ord.id, {
                              status: 'paused',
                              pauseReason: 'توقف برنامه‌ریزی‌شده توسط مدیر تولید',
                            })
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-100 text-amber-800 font-semibold hover:bg-amber-200"
                        >
                          <PauseCircle className="w-3.5 h-3.5" />
                          توقف
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openOrderDetail(ord.orderNumber)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0D2854]/10 text-[#0D2854] font-semibold hover:bg-[#0D2854] hover:text-white"
                      >
                        رهگیری
                        <ArrowLeft className="w-3 h-3" />
                      </button>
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
