import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  PauseCircle,
  AlertTriangle,
  Printer,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  getOrderTraceSummary,
  ORDER_STATUS_LABELS_FA,
  STAGE_LABELS_FA,
  STAGE_STATUS_LABELS_FA,
} from '../utils/erpLogic';
import { formatJalaliDate, formatNumberFa } from '../utils/jalali';
import type { StageStatus } from '../types/erp';

export const OrderDetailView: React.FC = () => {
  const {
    state,
    selectedOrderNumber,
    openOrderDetail,
    setActiveSection,
    updateOrderStage,
    currentUserName,
  } = useErp();

  const [lookupInput, setLookupInput] = useState(selectedOrderNumber || '');

  const order = useMemo(
    () =>
      state.orders.find((o) => o.orderNumber === selectedOrderNumber) || state.orders[0],
    [state.orders, selectedOrderNumber]
  );

  const trace = useMemo(() => (order ? getOrderTraceSummary(state, order) : null), [state, order]);

  if (!order || !trace) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
        <p className="text-sm text-slate-600">هیچ سفارشی برای رهگیری یافت نشد.</p>
      </div>
    );
  }

  const enabledStages = order.stages.filter((s) => s.enabled);
  const completedCount = enabledStages.filter((s) => s.status === 'completed').length;
  const progressPct = Math.round((completedCount / Math.max(1, enabledStages.length)) * 100);

  return (
    <div className="space-y-5">
      {/* Top Bar: Back + Order Switcher + Print */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveSection('orders')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowRight className="w-4 h-4" />
            بازگشت به لیست سفارشات
          </button>
          <select
            aria-label="انتخاب شماره سفارش برای رهگیری"
            value={order.orderNumber}
            onChange={(e) => {
              setLookupInput(e.target.value);
              openOrderDetail(e.target.value);
            }}
            className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-mono font-bold text-[#0D2854] bg-white"
            dir="ltr"
          >
            {state.orders.map((o) => (
              <option key={o.id} value={o.orderNumber}>
                {o.orderNumber} — {o.customerName}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={lookupInput}
            onChange={(e) => setLookupInput(e.target.value)}
            placeholder="کد سفارش را وارد کنید..."
            className="border border-slate-200 bg-[#F3F5F9] rounded-lg px-3 py-1.5 text-xs font-mono"
            dir="ltr"
          />
          <button
            type="button"
            onClick={() => {
              const found = state.orders.find((o) =>
                o.orderNumber.toUpperCase().includes(lookupInput.trim().toUpperCase())
              );
              if (found) openOrderDetail(found.orderNumber);
            }}
            className="px-3 py-1.5 rounded-lg bg-[#1976D2] text-white text-xs font-semibold hover:bg-[#1565C0]"
          >
            جستجو
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D2854] text-white text-xs font-semibold hover:bg-[#163E7A]"
          >
            <Printer className="w-3.5 h-3.5" />
            چاپ پرونده
          </button>
        </div>
      </div>

      {/* Order Identity & Progress Banner */}
      <section className="bg-[#0D2854] text-white rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-lg font-extrabold text-[#FFB74D]" dir="ltr">
                {order.orderNumber}
              </span>
              <span className="text-sm text-blue-200">·</span>
              <h2 className="text-lg font-extrabold">{order.customerName}</h2>
              <span className="text-sm text-blue-200">·</span>
              <span className="text-sm text-blue-100">{order.productName}</span>
            </div>
            <p className="text-xs text-blue-200 mt-1.5">
              ابعاد: {formatNumberFa(order.lengthCm)}×{formatNumberFa(order.widthCm)}×{formatNumberFa(order.heightCm)} سانتی‌متر ·{' '}
              {order.boardLayers === '5-layer' ? '۵ لایه' : '۳ لایه'} فلوت {order.fluteType} · ترکیب: {order.paperComposition}
            </p>
          </div>
          <div className="text-right lg:text-left shrink-0">
            <p className="text-xs text-blue-200">پیشرفت کل چرخه سفارش</p>
            <p className="text-2xl font-extrabold tabular-nums text-[#FFB74D]">{formatNumberFa(progressPct)}٪</p>
          </div>
        </div>
        <div className="w-full h-2.5 bg-white/15 rounded-full overflow-hidden">
          <div className="h-full bg-[#F57C00] rounded-full transition-all" style={{ width: `${progressPct}%` }} />
        </div>
      </section>

      {/* Instant Answers to All 16 Executive Questions (Section 16) */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-extrabold text-[#0D2854] mb-4">
          پاسخ فوری وضعیت یکپارچه سفارش (گزارش لحظه‌ای مدیر کارخانه)
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
          {[
            { q: 'مشتری سفارش', a: order.customerName },
            { q: 'تعداد درخواستی', a: `${formatNumberFa(order.quantity)} عدد` },
            { q: 'ورق تولیدشده', a: `${formatNumberFa(trace.sheetsProduced)} عدد` },
            { q: 'ارسال‌شده به برش', a: `${formatNumberFa(trace.sentToCutting)} عدد` },
            { q: 'دستگاه چاپ فلکسو', a: trace.flexoMachine },
            { q: 'ورود پوستر به کارخانه', a: trace.posterArrived },
            { q: 'نصب پوستر روی ورق', a: trace.posterMounted },
            { q: 'وضعیت دایکات', a: trace.diecutDone },
            { q: 'وضعیت چسب', a: trace.gluingDone },
            { q: 'تعداد بسته‌بندی‌شده', a: `${formatNumberFa(trace.packedQty)} عدد` },
            { q: 'تعداد سالم نهایی', a: `${formatNumberFa(trace.goodFinalQty)} عدد` },
            { q: 'مجموع ضایعات سفارش', a: `${formatNumberFa(trace.totalWaste)} عدد` },
            { q: 'تعداد باقی‌مانده تا تحویل', a: `${formatNumberFa(trace.remainingQty)} عدد` },
            { q: 'واحد در اختیار فعلی', a: STAGE_LABELS_FA[order.currentStage] },
            { q: 'مسئول مرحله فعلی', a: order.responsiblePerson },
            {
              q: 'علت توقف یا تأخیر',
              a:
                order.pauseReason ||
                (trace.downtimes[0]
                  ? `${trace.downtimes[0].cause} (${formatNumberFa(trace.downtimes[0].durationMinutes)} دقیقه)`
                  : 'بدون توقف فعال'),
            },
          ].map((item) => (
            <div key={item.q} className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200/80">
              <p className="text-[11px] text-slate-500">{item.q}</p>
              <p className="font-bold text-[#0D2854] mt-1">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Dynamic Configurable Workflow Pipeline */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-extrabold text-[#0D2854]">
              گردش مراحل تولید سفارش (مسیر اختصاصی قابل تنظیم)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              مراحل غیرمرتبط با مشخصات این سفارش (مانند پوستر یا دایکات غیرفعال) به‌صورت خودکار حذف شده‌اند. وضعیت هر مرحله مستقل است.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-600">
            وضعیت کل: <strong className="text-[#1976D2]">{ORDER_STATUS_LABELS_FA[order.status]}</strong> · تحویل درخواستی:{' '}
            <strong>
              {formatJalaliDate(order.dueDate, { showGregorian: state.settings.showGregorianInTechnical })}
            </strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {enabledStages.map((st, idx) => {
            const isDone = st.status === 'completed';
            const isActive = st.status === 'in_progress';
            const isPaused = st.status === 'paused' || st.status === 'needs_revision';
            return (
              <div
                key={st.stage}
                className={`p-3.5 rounded-xl border transition-colors ${
                  isDone
                    ? 'bg-emerald-50/50 border-emerald-200'
                    : isActive
                      ? 'bg-blue-50/70 border-[#1976D2]'
                      : isPaused
                        ? 'bg-red-50/60 border-red-200'
                        : 'bg-[#F8FAFC] border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold text-[#0D2854]">
                    {formatNumberFa(idx + 1)}. {STAGE_LABELS_FA[st.stage]}
                  </span>
                  {isDone ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : isPaused ? (
                    <PauseCircle className="w-4 h-4 text-red-600 shrink-0" />
                  ) : isActive ? (
                    <Clock className="w-4 h-4 text-[#1976D2] shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                  )}
                </div>

                <label className="sr-only" htmlFor={`stage-select-${st.stage}`}>
                  تغییر وضعیت مرحله {STAGE_LABELS_FA[st.stage]}
                </label>
                <select
                  id={`stage-select-${st.stage}`}
                  value={st.status}
                  onChange={(e) =>
                    updateOrderStage(order.id, st.stage, e.target.value as StageStatus, currentUserName)
                  }
                  className="w-full text-xs font-semibold bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:border-[#1976D2] focus:outline-none"
                >
                  {(Object.keys(STAGE_STATUS_LABELS_FA) as StageStatus[]).map((statusKey) => (
                    <option key={statusKey} value={statusKey}>
                      {STAGE_STATUS_LABELS_FA[statusKey]}
                    </option>
                  ))}
                </select>
                {st.updatedAt && (
                  <p className="text-[10px] text-slate-500 mt-1.5 tabular-nums">
                    آخرین ثبت: {formatJalaliDate(st.updatedAt)}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Complete Stage Operations & Quality Log for this Order */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 bg-[#F3F5F9] border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#0D2854]">تاریخچه عملیات تولید ثبت‌شده برای این سفارش</h3>
          <span className="text-xs text-slate-500">
            کسری تولید محاسبه‌شده (جدا از ضایعات):{' '}
            <strong className="text-red-700 tabular-nums">{formatNumberFa(trace.shortageQty)} عدد</strong>
          </span>
        </div>
        {trace.ops.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">
            هنوز عملیات تولیدی برای این سفارش در خطوط کارخانه ثبت نشده است.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <th className="py-2.5 px-3">واحد / دستگاه</th>
                  <th className="py-2.5 px-3">اپراتور</th>
                  <th className="py-2.5 px-3">ساعت</th>
                  <th className="py-2.5 px-3">تولید واقعی</th>
                  <th className="py-2.5 px-3">سالم</th>
                  <th className="py-2.5 px-3">ضایعات</th>
                  <th className="py-2.5 px-3">توقف</th>
                  <th className="py-2.5 px-3">توضیحات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trace.ops.map((op) => (
                  <tr key={op.id}>
                    <td className="py-2.5 px-3 font-semibold text-[#0D2854]">{op.machine}</td>
                    <td className="py-2.5 px-3">{op.operator}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums" dir="ltr">
                      {op.startTime} - {op.endTime}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums">{formatNumberFa(op.actualQty)}</td>
                    <td className="py-2.5 px-3 tabular-nums font-bold text-emerald-700">{formatNumberFa(op.goodQty)}</td>
                    <td className="py-2.5 px-3 tabular-nums text-red-600">{formatNumberFa(op.wasteQty)}</td>
                    <td className="py-2.5 px-3 tabular-nums">{formatNumberFa(op.downtimeMinutes)} د</td>
                    <td className="py-2.5 px-3 text-slate-600">{op.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
