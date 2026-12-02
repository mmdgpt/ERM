import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { FileSpreadsheet, Printer } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  calculateWasteRate,
  ORDER_STATUS_LABELS_FA,
  PAPER_TYPE_LABELS_FA,
  SHIFT_LABELS_FA,
  STAGE_LABELS_FA,
  UNIT_LABELS_FA,
} from '../utils/erpLogic';
import { exportToExcelCsv } from '../utils/exportUtils';
import { formatJalaliDate, formatNumberFa } from '../utils/jalali';

type ReportTab = 'production' | 'downtime' | 'waste' | 'warehouse' | 'orders';

export const ReportsView: React.FC = () => {
  const { state, showToast } = useErp();
  const [tab, setTab] = useState<ReportTab>('production');
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('weekly');

  const unitProductionChart = useMemo(() => {
    const map: Record<string, { name: string; good: number; waste: number }> = {};
    for (const op of state.productionOps) {
      const label = UNIT_LABELS_FA[op.unit] || op.unit;
      if (!map[label]) map[label] = { name: label, good: 0, waste: 0 };
      map[label].good += op.goodQty;
      map[label].waste += op.wasteQty;
    }
    return Object.values(map);
  }, [state.productionOps]);

  const downtimeChart = useMemo(() => {
    const map: Record<string, { name: string; minutes: number; count: number }> = {};
    for (const dt of state.downtimeLogs) {
      if (!map[dt.machine]) map[dt.machine] = { name: dt.machine, minutes: 0, count: 0 };
      map[dt.machine].minutes += dt.durationMinutes;
      map[dt.machine].count += 1;
    }
    return Object.values(map).sort((a, b) => b.minutes - a.minutes);
  }, [state.downtimeLogs]);

  const paperByType = useMemo(() => {
    const map: Record<string, { type: string; kg: number; rolls: number }> = {};
    for (const r of state.paperRolls) {
      const label = PAPER_TYPE_LABELS_FA[r.paperType];
      if (!map[label]) map[label] = { type: label, kg: 0, rolls: 0 };
      map[label].kg += r.remainingWeightKg;
      map[label].rolls += 1;
    }
    return Object.values(map);
  }, [state.paperRolls]);

  const handleExportExcel = () => {
    if (tab === 'production') {
      exportToExcelCsv(
        `karton-mohammad-production-${period}.csv`,
        ['سفارش', 'مشتری', 'واحد', 'دستگاه', 'شیفت', 'اپراتور', 'تولید واقعی', 'سالم', 'ضایعات', 'کسری'],
        state.productionOps.map((o) => [
          o.orderNumber,
          o.customerName,
          UNIT_LABELS_FA[o.unit] || o.unit,
          o.machine,
          SHIFT_LABELS_FA[o.shift],
          o.operator,
          o.actualQty,
          o.goodQty,
          o.wasteQty,
          o.shortageQty,
        ])
      );
    } else if (tab === 'downtime') {
      exportToExcelCsv(
        `karton-mohammad-downtime-${period}.csv`,
        ['واحد', 'دستگاه', 'شیفت', 'علت توقف', 'مدت (دقیقه)', 'وضعیت', 'توضیحات'],
        state.downtimeLogs.map((d) => [
          d.unit,
          d.machine,
          SHIFT_LABELS_FA[d.shift],
          d.cause,
          d.durationMinutes,
          d.resolved ? 'رفع‌شده' : 'توقف فعال',
          d.notes || '',
        ])
      );
    } else if (tab === 'waste') {
      exportToExcelCsv(
        `karton-mohammad-waste-${period}.csv`,
        ['سفارش', 'مشتری', 'واحد', 'تعداد ضایعات', 'وزن (کیلوگرم)', 'علت', 'دستگاه', 'اپراتور'],
        state.wasteLogs.map((w) => [
          w.orderNumber,
          w.customerName,
          UNIT_LABELS_FA[w.unit] || w.unit,
          w.wasteQty,
          w.wasteWeightKg || 0,
          w.cause,
          w.machine,
          w.operator,
        ])
      );
    } else if (tab === 'warehouse') {
      exportToExcelCsv(
        `karton-mohammad-warehouse-${period}.csv`,
        ['شناسه رول', 'منشأ', 'نوع کاغذ', 'گرماژ', 'عرض', 'وزن اولیه', 'مصرف‌شده', 'مانده', 'محل'],
        state.paperRolls.map((r) => [
          r.rollCode,
          r.sourceType === 'purchased' ? 'خریداری‌شده' : r.sourceType === 'in_house' ? 'تولید کارخانه' : 'نیمه‌مصرف',
          PAPER_TYPE_LABELS_FA[r.paperType],
          r.grammage,
          r.widthCm,
          r.initialWeightKg,
          r.consumedWeightKg,
          r.remainingWeightKg,
          r.warehouseLocation,
        ])
      );
    } else {
      exportToExcelCsv(
        `karton-mohammad-orders-${period}.csv`,
        ['شماره سفارش', 'مشتری', 'محصول', 'تعداد', 'مرحله فعلی', 'وضعیت', 'موعد تحویل', 'مسئول'],
        state.orders.map((o) => [
          o.orderNumber,
          o.customerName,
          o.productName,
          o.quantity,
          STAGE_LABELS_FA[o.currentStage],
          ORDER_STATUS_LABELS_FA[o.status],
          formatJalaliDate(o.dueDate),
          o.responsiblePerson,
        ])
      );
    }
    showToast('فایل خروجی اکسل (CSV با پشتیبانی کامل فارسی) دانلود شد.');
  };

  return (
    <div className="space-y-5">
      {/* Toolbar: 5 Report Categories + Period + Excel/Print */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-1 bg-[#F3F5F9] p-1 rounded-lg overflow-x-auto text-xs">
          {(
            [
              { id: 'production', label: 'گزارش تولید' },
              { id: 'downtime', label: 'گزارش توقف دستگاه‌ها' },
              { id: 'waste', label: 'گزارش ضایعات' },
              { id: 'warehouse', label: 'گزارش انبار کاغذ و ورق' },
              { id: 'orders', label: 'عملکرد سفارش‌ها' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 rounded-md font-bold whitespace-nowrap ${
                tab === item.id ? 'bg-[#0D2854] text-white' : 'text-slate-600 hover:text-[#0D2854]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="بازه زمانی گزارش"
            value={period}
            onChange={(e) => setPeriod(e.target.value as typeof period)}
            className="border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white font-semibold"
          >
            <option value="daily">گزارش روزانه</option>
            <option value="weekly">گزارش هفتگی</option>
            <option value="monthly">گزارش ماهانه</option>
            <option value="yearly">گزارش سالانه</option>
          </select>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            خروجی Excel (CSV)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0D2854] text-white text-xs font-bold hover:bg-[#163E7A] whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            چاپ / PDF
          </button>
        </div>
      </div>

      {/* Report Content */}
      {tab === 'production' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-extrabold text-[#0D2854] mb-4">
              مقایسه تولید سالم و ضایعات به تفکیک واحدهای کارخانه
            </h3>
            <div className="h-[260px] w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={unitProductionChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="good" name="تولید سالم" fill="#1976D2" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="waste" name="ضایعات" fill="#F57C00" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F3F5F9] text-slate-600 border-b border-slate-200">
                    <th className="py-3 px-3">سفارش / مشتری</th>
                    <th className="py-3 px-3">واحد / دستگاه</th>
                    <th className="py-3 px-3">شیفت / اپراتور</th>
                    <th className="py-3 px-3">تولید سالم</th>
                    <th className="py-3 px-3">ضایعات</th>
                    <th className="py-3 px-3">درصد ضایعات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.productionOps.map((op) => (
                    <tr key={op.id}>
                      <td className="py-3 px-3">
                        <span className="font-mono font-bold text-[#0D2854]" dir="ltr">{op.orderNumber}</span>
                        <span className="block text-[11px] text-slate-500">{op.customerName}</span>
                      </td>
                      <td className="py-3 px-3">{UNIT_LABELS_FA[op.unit]} · {op.machine}</td>
                      <td className="py-3 px-3">{SHIFT_LABELS_FA[op.shift]} · {op.operator}</td>
                      <td className="py-3 px-3 tabular-nums font-bold text-emerald-700">{formatNumberFa(op.goodQty)}</td>
                      <td className="py-3 px-3 tabular-nums text-red-600">{formatNumberFa(op.wasteQty)}</td>
                      <td className="py-3 px-3 tabular-nums">
                        {formatNumberFa(calculateWasteRate(op.wasteQty, op.actualQty))}٪
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'downtime' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <h3 className="text-sm font-extrabold text-[#0D2854]">دستگاه‌های دارای بیشترین مدت توقف (دقیقه)</h3>
          <div className="h-[250px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={downtimeChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="minutes" name="مدت توقف (دقیقه)" fill="#DC2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-[#F3F5F9] text-slate-600 border-b border-slate-200">
                  <th className="py-2.5 px-3">دستگاه</th>
                  <th className="py-2.5 px-3">تعداد دفعات توقف</th>
                  <th className="py-2.5 px-3">مجموع مدت توقف (دقیقه)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {downtimeChart.map((d) => (
                  <tr key={d.name}>
                    <td className="py-2.5 px-3 font-bold text-[#0D2854]">{d.name}</td>
                    <td className="py-2.5 px-3 tabular-nums">{formatNumberFa(d.count)} مورد</td>
                    <td className="py-2.5 px-3 tabular-nums font-bold text-red-700">{formatNumberFa(d.minutes)} دقیقه</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'waste' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 bg-[#F3F5F9] border-b border-slate-200">
            <h3 className="text-sm font-extrabold text-[#0D2854]">گزارش تفصیلی ضایعات به تفکیک واحد، دستگاه، اپراتور و علت</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <th className="py-3 px-3">سفارش</th>
                  <th className="py-3 px-3">واحد</th>
                  <th className="py-3 px-3">دستگاه / اپراتور</th>
                  <th className="py-3 px-3">تعداد ضایعات</th>
                  <th className="py-3 px-3">وزن (ک‌گ)</th>
                  <th className="py-3 px-3">علت اصلی</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.wasteLogs.map((w) => (
                  <tr key={w.id}>
                    <td className="py-3 px-3 font-mono font-bold text-[#0D2854]" dir="ltr">{w.orderNumber}</td>
                    <td className="py-3 px-3 font-semibold">{UNIT_LABELS_FA[w.unit]}</td>
                    <td className="py-3 px-3">{w.machine} · {w.operator}</td>
                    <td className="py-3 px-3 tabular-nums font-bold text-red-700">{formatNumberFa(w.wasteQty)}</td>
                    <td className="py-3 px-3 tabular-nums">{formatNumberFa(w.wasteWeightKg || 0)}</td>
                    <td className="py-3 px-3">{w.cause}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'warehouse' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-extrabold text-[#0D2854]">موجودی انبار کاغذ به تفکیک نوع کاغذ</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {paperByType.map((p) => (
              <div key={p.type} className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200">
                <p className="text-xs font-bold text-[#0D2854]">{p.type}</p>
                <p className="text-lg font-extrabold text-[#1976D2] tabular-nums mt-1">{formatNumberFa(p.kg)} ک‌گ</p>
                <p className="text-[11px] text-slate-500">{formatNumberFa(p.rolls)} رول</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-[#F3F5F9] text-slate-600 border-b border-slate-200">
                  <th className="py-3 px-3">کد سفارش</th>
                  <th className="py-3 px-3">مشتری</th>
                  <th className="py-3 px-3">محصول</th>
                  <th className="py-3 px-3">تعداد</th>
                  <th className="py-3 px-3">مرحله فعلی</th>
                  <th className="py-3 px-3">وضعیت</th>
                  <th className="py-3 px-3">موعد تحویل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.orders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 px-3 font-mono font-bold text-[#0D2854]" dir="ltr">{o.orderNumber}</td>
                    <td className="py-3 px-3 font-semibold">{o.customerName}</td>
                    <td className="py-3 px-3">{o.productName}</td>
                    <td className="py-3 px-3 tabular-nums font-bold">{formatNumberFa(o.quantity)}</td>
                    <td className="py-3 px-3 text-[#1976D2] font-semibold">{STAGE_LABELS_FA[o.currentStage]}</td>
                    <td className="py-3 px-3">{ORDER_STATUS_LABELS_FA[o.status]}</td>
                    <td className="py-3 px-3 tabular-nums">{formatJalaliDate(o.dueDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
