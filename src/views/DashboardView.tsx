import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  CheckCircle2,
  ShoppingCart,
  ScrollText,
  Layers,
  Trash2,
  AlertTriangle,
  Clock,
  BarChart3,
  ArrowLeft,
  Plus,
  Factory,
  FileSpreadsheet,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  buildManagementAlerts,
  canRoleAccessModule,
  computeDashboardMetrics,
  ORDER_STATUS_LABELS_FA,
  SHIFT_LABELS_FA,
  STAGE_LABELS_FA,
  UNIT_LABELS_FA,
} from '../utils/erpLogic';
import { formatJalaliDate, formatNumberFa } from '../utils/jalali';
import type { NavSectionId } from '../types/erp';

const WEEKLY_PAPER_TREND = [
  { day: 'شنبه', stock: 14200, consumption: 3400 },
  { day: 'یکشنبه', stock: 13800, consumption: 4100 },
  { day: 'دوشنبه', stock: 15100, consumption: 3950 },
  { day: 'سه‌شنبه', stock: 13950, consumption: 4600 },
  { day: 'چهارشنبه', stock: 13100, consumption: 4250 },
  { day: 'پنج‌شنبه', stock: 14800, consumption: 3800 },
  { day: 'جمعه', stock: 13950, consumption: 2100 },
];

export const DashboardView: React.FC = () => {
  const { state, activeRole, setActiveSection, openOrderDetail } = useErp();
  const [perfTab, setPerfTab] = useState<'lines' | 'shifts' | 'units' | 'machines'>('lines');

  const metrics = useMemo(() => computeDashboardMetrics(state), [state]);
  const alerts = useMemo(() => buildManagementAlerts(state), [state]);

  // Production line utilization bars matching Karton Mohammad floor lines
  const lineStatuses = useMemo(() => {
    const units: { key: string; label: string; pct: number; color: string; section: NavSectionId }[] = [
      { key: 'corrugator', label: 'ورق‌سازی', pct: 90, color: '#16A34A', section: 'corrugator' },
      { key: 'cutting', label: 'برش و کات', pct: 75, color: '#1976D2', section: 'cutting' },
      { key: 'flexo', label: 'چاپ فلکسو', pct: 64, color: '#F57C00', section: 'flexo' },
      { key: 'diecut', label: 'دایکات', pct: 85, color: '#16A34A', section: 'diecut' },
      { key: 'gluing', label: 'چسب و مونتاژ', pct: 52, color: '#1976D2', section: 'gluing' },
      { key: 'packing', label: 'بسته‌بندی', pct: 78, color: '#7C3AED', section: 'packing' },
    ];
    return units;
  }, []);

  // Shift output aggregation
  const shiftStats = useMemo(() => {
    const map = { morning: 0, evening: 0, night: 0 };
    for (const op of state.productionOps) {
      map[op.shift] += op.goodQty;
    }
    for (const sr of state.shiftReports) {
      if (map[sr.shift] === 0) map[sr.shift] += sr.goodOutput;
    }
    return [
      { key: 'morning', label: SHIFT_LABELS_FA.morning, qty: map.morning },
      { key: 'evening', label: SHIFT_LABELS_FA.evening, qty: map.evening },
      { key: 'night', label: SHIFT_LABELS_FA.night, qty: map.night },
    ];
  }, [state.productionOps, state.shiftReports]);

  // Unit production & waste summary
  const unitStats = useMemo(() => {
    const acc: Record<string, { output: number; waste: number; downtime: number }> = {};
    for (const op of state.productionOps) {
      if (!acc[op.unit]) acc[op.unit] = { output: 0, waste: 0, downtime: 0 };
      acc[op.unit].output += op.goodQty;
      acc[op.unit].waste += op.wasteQty;
      acc[op.unit].downtime += op.downtimeMinutes;
    }
    return Object.entries(acc).map(([unit, vals]) => ({
      unit,
      label: UNIT_LABELS_FA[unit] || unit,
      ...vals,
    }));
  }, [state.productionOps]);

  // Machine output & downtime summary
  const machineStats = useMemo(() => {
    const acc: Record<string, { output: number; downtime: number }> = {};
    for (const op of state.productionOps) {
      if (!acc[op.machine]) acc[op.machine] = { output: 0, downtime: 0 };
      acc[op.machine].output += op.goodQty;
    }
    for (const dt of state.downtimeLogs) {
      if (!acc[dt.machine]) acc[dt.machine] = { output: 0, downtime: 0 };
      acc[dt.machine].downtime += dt.durationMinutes;
    }
    return Object.entries(acc).map(([machine, vals]) => ({ machine, ...vals }));
  }, [state.productionOps, state.downtimeLogs]);

  // Primary 5 hero KPI tiles (matching Karton Mohammad corporate palette & reference strip)
  const heroTiles: {
    label: string;
    value: string;
    unit: string;
    bg: string;
    icon: React.ComponentType<{ className?: string }>;
    target: NavSectionId;
  }[] = [
    {
      label: 'آماده تحویل',
      value: formatNumberFa(metrics.readyForDeliveryOrders),
      unit: 'سفارش',
      bg: 'bg-[#1E8E3E]',
      icon: CheckCircle2,
      target: 'qc',
    },
    {
      label: 'سفارش در حال تولید',
      value: formatNumberFa(metrics.inProductionOrders),
      unit: 'فقره',
      bg: 'bg-[#F57C00]',
      icon: ShoppingCart,
      target: 'orders',
    },
    {
      label: 'موجودی کل کاغذ',
      value: formatNumberFa(metrics.totalPaperStockKg),
      unit: 'کیلوگرم',
      bg: 'bg-[#1976D2]',
      icon: ScrollText,
      target: 'paper-warehouse',
    },
    {
      label: 'موجودی کل ورق',
      value: formatNumberFa(metrics.totalSheetsProduced),
      unit: 'عدد',
      bg: 'bg-[#0D2854]',
      icon: Layers,
      target: 'sheet-warehouse',
    },
    {
      label: 'ضایعات ثبت‌شده',
      value: formatNumberFa(metrics.dailyWasteWeightKg),
      unit: 'کیلوگرم',
      bg: 'bg-[#5B2E91]',
      icon: Trash2,
      target: 'waste',
    },
  ];

  // Full 16 executive management metrics (every metric in Section 3 is clickable)
  const allExecutiveMetrics: { label: string; value: string; target: NavSectionId; alert?: boolean }[] = [
    { label: 'کل سفارش‌های ثبت‌شده', value: `${formatNumberFa(metrics.totalOrders)} سفارش`, target: 'orders' },
    { label: 'سفارش‌های در حال تولید', value: `${formatNumberFa(metrics.inProductionOrders)} سفارش`, target: 'planning' },
    { label: 'سفارش‌های تکمیل‌شده', value: `${formatNumberFa(metrics.completedOrders)} سفارش`, target: 'qc' },
    { label: 'سفارش‌های تأخیردار', value: `${formatNumberFa(metrics.delayedOrders)} سفارش`, target: 'orders', alert: metrics.delayedOrders > 0 },
    { label: 'ورق آماده برش', value: `${formatNumberFa(metrics.sheetsReadyForCutting)} عدد`, target: 'cutting' },
    { label: 'ورق در انتظار چاپ', value: `${formatNumberFa(metrics.sheetsWaitingFlexo)} عدد`, target: 'flexo' },
    { label: 'در مرحله دایکات', value: `${formatNumberFa(metrics.ordersInDiecut)} سفارش`, target: 'diecut' },
    { label: 'در مرحله چسب', value: `${formatNumberFa(metrics.ordersInGluing)} سفارش`, target: 'gluing' },
    { label: 'آماده بسته‌بندی', value: `${formatNumberFa(metrics.ordersReadyForPacking)} سفارش`, target: 'packing' },
    { label: 'کارتن تولیدشده (بسته‌بندی)', value: `${formatNumberFa(metrics.totalCartonsProduced)} عدد`, target: 'packing' },
    { label: 'رول‌های نیمه‌مصرف', value: `${formatNumberFa(metrics.partialRollsStockKg)} ک‌گ (${formatNumberFa(metrics.partialRollsCount)} رول)`, target: 'paper-warehouse' },
    { label: 'ورق آماده مصرف (آزاد)', value: `${formatNumberFa(metrics.readySheetsStockQty)} عدد`, target: 'sheet-warehouse' },
    { label: 'تعداد ضایعات روزانه', value: `${formatNumberFa(metrics.dailyWasteQty)} عدد`, target: 'waste' },
    { label: 'میزان توقف خطوط تولید', value: `${formatNumberFa(metrics.totalDowntimeMinutes)} دقیقه`, target: 'downtime', alert: metrics.activeDowntimeCount > 0 },
  ];

  return (
    <div className="space-y-5">
      {/* Executive Welcome + Primary CTA */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#0D2854]">
            نمای یکپارچه عملیات کارخانه کارتن محمد دزفول
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            کنترل لحظه‌ای سفارشات، انبار کاغذ و رول‌های نیمه‌مصرف، خطوط ورق‌سازی تا بسته‌بندی و کنترل کیفیت
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {canRoleAccessModule(activeRole, 'orders') && (
            <button
              type="button"
              onClick={() => setActiveSection('orders')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#F57C00] text-white text-sm font-bold hover:bg-[#E06D00] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              ثبت سفارش جدید
            </button>
          )}
          {canRoleAccessModule(activeRole, 'corrugator') ? (
            <button
              type="button"
              onClick={() => setActiveSection('corrugator')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0D2854] text-white text-sm font-semibold hover:bg-[#163E7A] transition-colors whitespace-nowrap"
            >
              <Factory className="w-4 h-4" />
              ثبت تولید خط
            </button>
          ) : (
            canRoleAccessModule(activeRole, 'paper-warehouse') && (
              <button
                type="button"
                onClick={() => setActiveSection('paper-warehouse')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0D2854] text-white text-sm font-semibold hover:bg-[#163E7A] transition-colors whitespace-nowrap"
              >
                <ScrollText className="w-4 h-4" />
                مدیریت انبار کاغذ
              </button>
            )
          )}
        </div>
      </div>

      {/* Hero 5 KPI Strip */}
      <section aria-label="شاخص‌های کلیدی کارخانه" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {heroTiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.label}
              type="button"
              onClick={() => setActiveSection(tile.target)}
              className={`${tile.bg} text-white rounded-xl p-4 flex items-center justify-between text-right hover:brightness-110 transition-all shadow-sm cursor-pointer`}
            >
              <div>
                <p className="text-2xl font-extrabold tabular-nums leading-none">{tile.value}</p>
                <p className="text-sm font-bold mt-2">{tile.label}</p>
                <p className="text-xs text-white/80 mt-0.5">{tile.unit}</p>
              </div>
              <div className="w-11 h-11 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                <Icon className="w-6 h-6 text-white" />
              </div>
            </button>
          );
        })}
      </section>

      {/* Compact Secondary Executive Indicators Grid (Clickable Drill-Down) */}
      <section aria-label="شاخص‌های تفصیلی واحدها" className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[#0D2854]">
            شاخص‌های مدیریتی و وضعیت لحظه‌ای مراحل تولید
          </h3>
          <span className="text-xs text-slate-500">برای مشاهده جزئیات روی هر شاخص کلیک کنید</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7 gap-2.5">
          {allExecutiveMetrics.map((m) => (
            <button
              key={m.label}
              type="button"
              onClick={() => setActiveSection(m.target)}
              className={`text-right p-3 rounded-lg border transition-colors ${
                m.alert
                  ? 'bg-red-50/70 border-red-200 hover:bg-red-50'
                  : 'bg-[#F8FAFC] border-slate-200/80 hover:border-[#1976D2] hover:bg-blue-50/30'
              }`}
            >
              <p className="text-[11px] text-slate-600 truncate">{m.label}</p>
              <p
                className={`text-sm font-bold tabular-nums mt-1 ${
                  m.alert ? 'text-red-700' : 'text-[#0D2854]'
                }`}
              >
                {m.value}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Main 2-Column Split: Recent Orders + Production Line & Shift Performance */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Recent Orders Table (8 cols) */}
        <section className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="bg-[#0D2854] text-white px-4 py-3 flex items-center justify-between">
            <h3 className="text-sm font-bold">آخرین سفارشات مشتریان (رهگیری ۳۶۰ درجه)</h3>
            <button
              type="button"
              onClick={() => setActiveSection('orders')}
              className="inline-flex items-center gap-1 text-xs text-blue-200 hover:text-white"
            >
              مشاهده همه سفارشات
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-[#F3F5F9] text-slate-600 text-xs border-b border-slate-200">
                  <th className="py-2.5 px-2.5 font-semibold">کد سفارش</th>
                  <th className="py-2.5 px-2.5 font-semibold">مشتری</th>
                  <th className="py-2.5 px-2.5 font-semibold">تعداد</th>
                  <th className="py-2.5 px-2.5 font-semibold">مرحله فعلی</th>
                  <th className="py-2.5 px-2.5 font-semibold">تحویل</th>
                  <th className="py-2.5 px-2.5 font-semibold text-center">رهگیری</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {state.orders.slice(0, 6).map((order) => (
                  <tr
                    key={order.id}
                    className="hover:bg-blue-50/40 transition-colors"
                  >
                    <td className="py-2.5 px-2.5 font-mono font-bold text-[#0D2854] whitespace-nowrap" dir="ltr">
                      {order.orderNumber}
                    </td>
                    <td className="py-2.5 px-2.5">
                      <p className="font-semibold text-slate-800 truncate max-w-[175px]">{order.customerName}</p>
                      <p className="text-[11px] text-slate-500 truncate max-w-[175px]">{order.productName}</p>
                    </td>
                    <td className="py-2.5 px-2.5 tabular-nums font-semibold text-slate-700 whitespace-nowrap">
                      {formatNumberFa(order.quantity)}
                    </td>
                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                      <p
                        className={`text-xs font-semibold ${
                          order.status === 'delivered' || order.status === 'completed'
                            ? 'text-emerald-700'
                            : order.status === 'paused'
                              ? 'text-red-700'
                              : 'text-[#1976D2]'
                        }`}
                      >
                        {STAGE_LABELS_FA[order.currentStage]}
                      </p>
                      <p className="text-[10px] text-slate-500">{ORDER_STATUS_LABELS_FA[order.status]}</p>
                    </td>
                    <td className="py-2.5 px-2.5 tabular-nums text-slate-600 whitespace-nowrap">
                      {formatJalaliDate(order.dueDate)}
                    </td>
                    <td className="py-2.5 px-2.5 whitespace-nowrap text-center">
                      <button
                        type="button"
                        onClick={() => openOrderDetail(order.orderNumber)}
                        className="px-2.5 py-1 rounded-md bg-[#0D2854]/10 text-[#0D2854] font-semibold hover:bg-[#0D2854] hover:text-white transition-colors"
                      >
                        رهگیری
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Production Lines & Daily Performance Tabs (4 cols) */}
        <section className="xl:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="bg-[#0D2854] text-white px-4 py-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold">عملکرد روزانه و وضعیت خطوط تولید</h3>
            <div className="flex items-center gap-1 bg-white/10 p-0.5 rounded-lg text-[11px]">
              {(
                [
                  { id: 'lines', label: 'خطوط' },
                  { id: 'shifts', label: 'شیفت‌ها' },
                  { id: 'units', label: 'واحدها' },
                  { id: 'machines', label: 'دستگاه‌ها' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPerfTab(tab.id)}
                  className={`px-2 py-1 rounded-md font-medium transition-colors ${
                    perfTab === tab.id ? 'bg-[#F57C00] text-white' : 'text-blue-100 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 flex-1">
            {perfTab === 'lines' && (
              <div className="space-y-3.5">
                {lineStatuses.map((line) => (
                  <button
                    key={line.key}
                    type="button"
                    onClick={() => setActiveSection(line.section)}
                    className="w-full text-right group"
                  >
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-slate-800 group-hover:text-[#1976D2]">
                        {line.label}
                      </span>
                      <span className="font-bold tabular-nums text-[#0D2854]">
                        {formatNumberFa(line.pct)}٪
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${line.pct}%`, backgroundColor: line.color }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            )}

            {perfTab === 'shifts' && (
              <div className="space-y-3">
                {shiftStats.map((sh) => (
                  <div
                    key={sh.key}
                    className="flex items-center justify-between p-3 rounded-lg bg-[#F8FAFC] border border-slate-200"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#0D2854]">{sh.label}</p>
                      <p className="text-xs text-slate-500">تولید سالم ثبت‌شده در شیفت</p>
                    </div>
                    <p className="text-lg font-extrabold tabular-nums text-[#1976D2]">
                      {formatNumberFa(sh.qty)} <span className="text-xs font-normal text-slate-500">عدد</span>
                    </p>
                  </div>
                ))}
              </div>
            )}

            {perfTab === 'units' && (
              <div className="divide-y divide-slate-100 text-xs">
                {unitStats.map((u) => (
                  <div key={u.unit} className="py-2.5 flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-800">{u.label}</span>
                    <div className="flex items-center gap-3 tabular-nums text-slate-600">
                      <span>سالم: <strong className="text-emerald-700">{formatNumberFa(u.output)}</strong></span>
                      <span>ضایعات: <strong className="text-red-600">{formatNumberFa(u.waste)}</strong></span>
                      <span>توقف: <strong>{formatNumberFa(u.downtime)} د</strong></span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {perfTab === 'machines' && (
              <div className="divide-y divide-slate-100 text-xs max-h-[250px] overflow-y-auto">
                {machineStats.map((m) => (
                  <div key={m.machine} className="py-2.5 flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800 truncate">{m.machine}</span>
                    <div className="flex items-center gap-3 tabular-nums shrink-0">
                      <span className="text-[#0D2854] font-bold">{formatNumberFa(m.output)} عدد</span>
                      <span className={m.downtime > 0 ? 'text-red-600 font-semibold' : 'text-slate-400'}>
                        توقف: {formatNumberFa(m.downtime)} دقیقه
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Bottom 3-Part Row: Alerts + Quick Reports + Paper Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Management Alerts (4 cols) */}
        <section className="xl:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="bg-[#0D2854] text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#F57C00]" />
              <h3 className="text-sm font-bold">هشدارهای مدیریتی ({formatNumberFa(alerts.length)})</h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('downtime')}
              className="text-xs text-blue-200 hover:text-white"
            >
              جزئیات توقف‌ها
            </button>
          </div>
          <div className="divide-y divide-slate-100 max-h-[280px] overflow-y-auto">
            {alerts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                هیچ هشدار فعالی در خطوط کارخانه ثبت نشده است.
              </div>
            ) : (
              alerts.map((alert) => (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => {
                    if (alert.orderNumber && alert.targetSection === 'order-detail') {
                      openOrderDetail(alert.orderNumber);
                    } else {
                      setActiveSection(alert.targetSection);
                    }
                  }}
                  className="w-full text-right p-3.5 hover:bg-slate-50 transition-colors flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-bold ${
                        alert.severity === 'critical' ? 'text-red-700' : 'text-amber-700'
                      }`}
                    >
                      {alert.category}
                    </span>
                    <ArrowLeft className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                  <p className="text-xs font-bold text-slate-800">{alert.title}</p>
                  <p className="text-[11px] text-slate-500">{alert.detail}</p>
                </button>
              ))
            )}
          </div>
        </section>

        {/* Quick Reports (3 cols) */}
        <section className="xl:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="bg-[#0D2854] text-white px-4 py-3">
            <h3 className="text-sm font-bold">گزارش سریع مدیریتی</h3>
          </div>
          <div className="p-3.5 grid grid-cols-2 gap-2.5 flex-1">
            {[
              { title: 'گزارش تولید شیفت جاری', icon: Clock, section: 'shifts' as NavSectionId, color: 'text-emerald-700 bg-emerald-50' },
              { title: 'موجودی کاغذ و رول نیمه‌مصرف', icon: ScrollText, section: 'paper-warehouse' as NavSectionId, color: 'text-[#1976D2] bg-blue-50' },
              { title: 'گزارش عملکرد سفارشات', icon: FileSpreadsheet, section: 'reports' as NavSectionId, color: 'text-[#F57C00] bg-orange-50' },
              { title: 'ضایعات و توقف دستگاه‌ها', icon: BarChart3, section: 'waste' as NavSectionId, color: 'text-purple-700 bg-purple-50' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => setActiveSection(item.section)}
                  className="p-3 rounded-lg border border-slate-200 hover:border-[#1976D2] hover:bg-slate-50 transition-colors flex flex-col items-center justify-center text-center gap-2"
                >
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${item.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold text-slate-700 leading-snug">{item.title}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Paper Stock vs Consumption Chart (5 cols) */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="bg-[#0D2854] text-white px-4 py-3 flex items-center justify-between">
            <h3 className="text-sm font-bold">روند مصرف و موجودی کاغذ (هفته جاری - کیلوگرم)</h3>
            <span className="text-[11px] text-blue-200">آبی: موجودی · نارنجی: مصرف</span>
          </div>
          <div className="p-4 h-[250px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={WEEKLY_PAPER_TREND} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="stockFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1976D2" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#1976D2" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="consFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F57C00" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#F57C00" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  formatter={(value, name) => [
                    `${formatNumberFa(Number(value ?? 0))} کیلوگرم`,
                    name === 'stock' ? 'موجودی کاغذ' : 'مصرف روزانه',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="stock"
                  stroke="#1976D2"
                  strokeWidth={2.5}
                  fill="url(#stockFill)"
                />
                <Area
                  type="monotone"
                  dataKey="consumption"
                  stroke="#F57C00"
                  strokeWidth={2.5}
                  fill="url(#consFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
};
