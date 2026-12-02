import React, { useMemo, useState } from 'react';
import { Plus, ClipboardCheck } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  calculateShortage,
  DOWNTIME_CAUSES_FA,
  SHIFT_LABELS_FA,
  SHORTAGE_CAUSES_FA,
  UNIT_LABELS_FA,
} from '../utils/erpLogic';
import { calculateMinutesBetween, formatNumberFa } from '../utils/jalali';
import type { DiecutMoldStatus, ProductionUnitKey, ShiftType } from '../types/erp';

const UNIT_MACHINES: Record<ProductionUnitKey, string[]> = {
  corrugator: ['خط ورق‌سازی شماره ۱ (۲۲۰ سانتی)', 'خط ورق‌سازی شماره ۲ (۱۸۰ سانتی)'],
  cutting: ['برش و خط‌کش اتوماتیک ۱', 'برش و خط‌کش روتاری ۲'],
  flexo: ['فلکسو ۴ رنگ شماره ۱ (FLX-01)', 'فلکسو ۳ رنگ شماره ۲ (FLX-02)', 'فلکسو ۲ رنگ شماره ۳ (FLX-03)'],
  poster_install: ['واحد لمینت و نصب پوستر ۱'],
  diecut: ['دایکات اتوماتیک شماره ۱ (DC-01)', 'دایکات اتوماتیک شماره ۲ (DC-02)', 'دایکات فکی شماره ۳ (DC-03)'],
  gluing: ['لب‌چسب اتوماتیک شماره ۱ (GL-01)', 'لب‌چسب اتوماتیک شماره ۲ (GL-02)'],
  packing: ['خط تسمه‌کش اتوماتیک ۱ (PK-01)', 'خط تسمه‌کش اتوماتیک ۲ (PK-02)'],
};

const MOLD_STATUS_LABELS: Record<DiecutMoldStatus, string> = {
  available: 'قالب موجود است',
  in_fabrication: 'قالب در حال ساخت است',
  ready: 'قالب آماده استفاده است',
  needs_repair: 'قالب نیاز به تعمیر دارد',
};

export const ProductionUnitView: React.FC<{ unit: ProductionUnitKey }> = ({ unit }) => {
  const { state, addProductionOp, addShiftReport, openOrderDetail, currentUserName } = useErp();
  const [showEndShiftForm, setShowEndShiftForm] = useState(false);

  const unitOps = useMemo(
    () => state.productionOps.filter((op) => op.unit === unit),
    [state.productionOps, unit]
  );

  const machines = UNIT_MACHINES[unit];

  const [form, setForm] = useState({
    orderNumber: state.orders[0]?.orderNumber || '',
    machine: machines[0],
    shift: 'morning' as ShiftType,
    operator: currentUserName,
    supervisor: 'مهندس علی اکبری',
    inputQty: 5000,
    plannedQty: 5000,
    actualQty: 4950,
    goodQty: 4860,
    wasteQty: 90,
    shortageReason: SHORTAGE_CAUSES_FA[0] as string,
    startTime: '08:00',
    endTime: '12:30',
    downtimeMinutes: 0,
    downtimeReason: DOWNTIME_CAUSES_FA[0] as string,
    restartTime: '10:20',
    // Unit specifics
    paperComposition: 'کرافت ۱۷۵ / فلوتینگ ۱۲۵ / تست‌لاینر ۱۳۰',
    linerGrammage: '۱۷۵-۱۳۰',
    flutingGrammage: '۱۲۵',
    sheetWidthCm: 115,
    sheetLengthCm: 170,
    cutDimensions: '150×105 سانتی‌متر',
    deliveredToNextQty: 4860,
    printColors: 2,
    clicheType: 'کلیشه ژلاتینی دیجیتال',
    wasteReason: 'تنظیم اولیه دستگاه',
    moldCode: 'DC-412',
    moldStatus: 'ready' as DiecutMoldStatus,
    packingType: 'تسمه‌کشی ۲۰ تایی',
    cartonsPerBundle: 20,
    finalPackingStatus: 'آماده کنترل کیفیت',
    notes: '',
  });

  const [shiftEnd, setShiftEnd] = useState({
    shift: 'morning' as ShiftType,
    totalOutput: 14000,
    goodOutput: 13780,
    wasteOutput: 220,
    shortageQty: 0,
    shortageReason: '',
    downtimeMinutes: 15,
    downtimeReason: DOWNTIME_CAUSES_FA[0] as string,
    technicalIssues: '',
    nextShiftNotes: '',
    handoverFrom: currentUserName,
    handoverTo: 'سلمان راد',
  });

  const computedShortage = calculateShortage(form.plannedQty, form.goodQty);

  const handleSubmitOp = (e: React.FormEvent) => {
    e.preventDefault();
    const order = state.orders.find((o) => o.orderNumber === form.orderNumber);
    addProductionOp({
      unit,
      date: new Date().toISOString().slice(0, 10),
      orderNumber: form.orderNumber,
      customerName: order?.customerName || 'مشتری کارتن محمد',
      machine: form.machine,
      shift: form.shift,
      operator: form.operator.trim() || currentUserName,
      supervisor: form.supervisor.trim(),
      inputQty: Number(form.inputQty),
      plannedQty: Number(form.plannedQty),
      actualQty: Number(form.actualQty),
      goodQty: Number(form.goodQty),
      wasteQty: Number(form.wasteQty),
      shortageQty: computedShortage,
      shortageReason: computedShortage > 0 ? form.shortageReason : undefined,
      remainingQty: Math.max(0, Number(form.inputQty) - Number(form.actualQty)),
      startTime: form.startTime,
      endTime: form.endTime,
      durationMinutes: calculateMinutesBetween(form.startTime, form.endTime),
      downtimeMinutes: Number(form.downtimeMinutes),
      downtimeReason: Number(form.downtimeMinutes) > 0 ? form.downtimeReason : undefined,
      restartTime: Number(form.downtimeMinutes) > 0 ? form.restartTime : undefined,
      paperComposition: unit === 'corrugator' ? form.paperComposition : undefined,
      linerGrammage: unit === 'corrugator' ? form.linerGrammage : undefined,
      flutingGrammage: unit === 'corrugator' ? form.flutingGrammage : undefined,
      sheetWidthCm: unit === 'corrugator' ? Number(form.sheetWidthCm) : undefined,
      sheetLengthCm: unit === 'corrugator' ? Number(form.sheetLengthCm) : undefined,
      cutDimensions: unit === 'cutting' ? form.cutDimensions : undefined,
      deliveredToNextQty: unit === 'cutting' ? Number(form.deliveredToNextQty) : undefined,
      printColors: unit === 'flexo' ? Number(form.printColors) : undefined,
      clicheType: unit === 'flexo' ? form.clicheType : undefined,
      wasteReason: form.wasteReason,
      moldCode: unit === 'diecut' ? form.moldCode : undefined,
      moldStatus: unit === 'diecut' ? form.moldStatus : undefined,
      packingType: unit === 'packing' ? form.packingType : undefined,
      cartonsPerBundle: unit === 'packing' ? Number(form.cartonsPerBundle) : undefined,
      finalPackingStatus: unit === 'packing' ? form.finalPackingStatus : undefined,
      notes: form.notes.trim(),
    });
    setForm((p) => ({ ...p, notes: '' }));
  };

  const handleShiftEndSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addShiftReport({
      date: new Date().toISOString().slice(0, 10),
      shift: shiftEnd.shift,
      unit: UNIT_LABELS_FA[unit] || unit,
      machine: machines[0],
      supervisor: form.supervisor,
      operators: shiftEnd.handoverFrom,
      startTime: shiftEnd.shift === 'morning' ? '07:00' : shiftEnd.shift === 'evening' ? '15:00' : '23:00',
      endTime: shiftEnd.shift === 'morning' ? '15:00' : shiftEnd.shift === 'evening' ? '23:00' : '07:00',
      totalOutput: Number(shiftEnd.totalOutput),
      goodOutput: Number(shiftEnd.goodOutput),
      wasteOutput: Number(shiftEnd.wasteOutput),
      shortageQty: Number(shiftEnd.shortageQty),
      shortageReason: shiftEnd.shortageReason || undefined,
      downtimeMinutes: Number(shiftEnd.downtimeMinutes),
      downtimeReason: shiftEnd.downtimeReason,
      technicalIssues: shiftEnd.technicalIssues,
      nextShiftNotes: shiftEnd.nextShiftNotes,
      handoverFrom: shiftEnd.handoverFrom,
      handoverTo: shiftEnd.handoverTo,
      handoverStatus: 'completed',
    });
    setShowEndShiftForm(false);
  };

  return (
    <div className="space-y-5">
      {/* Unit Header & End-of-Shift Handover Button */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-[#0D2854]">
            ثبت عملیات واحد {UNIT_LABELS_FA[unit]}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            قابل ثبت سریع با موبایل یا کامپیوتر اپراتور؛ ضایعات، کسری تولید و توقف خط به‌صورت تفکیک‌شده همگام می‌شوند.
          </p>
        </div>
        {unit === 'corrugator' && (
          <button
            type="button"
            onClick={() => setShowEndShiftForm((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0D2854] text-white text-xs font-bold hover:bg-[#163E7A] whitespace-nowrap"
          >
            <ClipboardCheck className="w-4 h-4" />
            {showEndShiftForm ? 'بستن گزارش پایان شیفت' : 'ثبت گزارش پایان شیفت ورق‌سازی'}
          </button>
        )}
      </div>

      {/* Corrugator End-of-Shift Handover Report (Section 7) */}
      {unit === 'corrugator' && showEndShiftForm && (
        <form onSubmit={handleShiftEndSubmit} className="bg-blue-50/70 border border-blue-200 rounded-xl p-5 space-y-4 text-xs">
          <h3 className="text-sm font-extrabold text-[#0D2854]">فرم گزارش پایان شیفت و تحویل به شیفت بعد</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">شیفت</label>
              <select
                value={shiftEnd.shift}
                onChange={(e) => setShiftEnd({ ...shiftEnd, shift: e.target.value as ShiftType })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                <option value="morning">شیفت صبح</option>
                <option value="evening">شیفت عصر</option>
                <option value="night">شیفت شب</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">کل تولید شیفت</label>
              <input
                type="number"
                value={shiftEnd.totalOutput}
                onChange={(e) => setShiftEnd({ ...shiftEnd, totalOutput: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">تعداد سالم</label>
              <input
                type="number"
                value={shiftEnd.goodOutput}
                onChange={(e) => setShiftEnd({ ...shiftEnd, goodOutput: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">تعداد ضایعات</label>
              <input
                type="number"
                value={shiftEnd.wasteOutput}
                onChange={(e) => setShiftEnd({ ...shiftEnd, wasteOutput: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">مدت توقف (دقیقه)</label>
              <input
                type="number"
                value={shiftEnd.downtimeMinutes}
                onChange={(e) => setShiftEnd({ ...shiftEnd, downtimeMinutes: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">نام تحویل‌دهنده شیفت</label>
              <input
                type="text"
                value={shiftEnd.handoverFrom}
                onChange={(e) => setShiftEnd({ ...shiftEnd, handoverFrom: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">نام تحویل‌گیرنده شیفت بعد</label>
              <input
                type="text"
                value={shiftEnd.handoverTo}
                onChange={(e) => setShiftEnd({ ...shiftEnd, handoverTo: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">مشکلات فنی و توضیحات برای شیفت بعد</label>
              <input
                type="text"
                value={shiftEnd.nextShiftNotes}
                onChange={(e) => setShiftEnd({ ...shiftEnd, nextShiftNotes: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                placeholder="نکات فنی، فشار بخار، رول بعدی..."
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#0D2854] text-white font-bold">
              ثبت گزارش پایان شیفت
            </button>
          </div>
        </form>
      )}

      {/* Operation Entry Form */}
      <form onSubmit={handleSubmitOp} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
        <h3 className="text-sm font-extrabold text-[#0D2854]">
          ثبت عملیات جدید — {UNIT_LABELS_FA[unit]}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label htmlFor="op-order" className="block font-semibold text-slate-700 mb-1">
              شماره سفارش
            </label>
            <select
              id="op-order"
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
            <label htmlFor="op-machine" className="block font-semibold text-slate-700 mb-1">
              نام و شماره دستگاه
            </label>
            <select
              id="op-machine"
              value={form.machine}
              onChange={(e) => setForm({ ...form, machine: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              {machines.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="op-shift" className="block font-semibold text-slate-700 mb-1">
              شیفت کاری
            </label>
            <select
              id="op-shift"
              value={form.shift}
              onChange={(e) => setForm({ ...form, shift: e.target.value as ShiftType })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              <option value="morning">شیفت صبح</option>
              <option value="evening">شیفت عصر</option>
              <option value="night">شیفت شب</option>
            </select>
          </div>

          <div>
            <label htmlFor="op-operator" className="block font-semibold text-slate-700 mb-1">
              نام اپراتور
            </label>
            <input
              id="op-operator"
              type="text"
              value={form.operator}
              onChange={(e) => setForm({ ...form, operator: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>

          {/* Quantities */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">تعداد برنامه‌ریزی‌شده / ورودی</label>
            <input
              type="number"
              value={form.plannedQty}
              onChange={(e) => setForm({ ...form, plannedQty: Number(e.target.value), inputQty: Number(e.target.value) })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">مقدار واقعی انجام‌شده</label>
            <input
              type="number"
              value={form.actualQty}
              onChange={(e) => setForm({ ...form, actualQty: Number(e.target.value) })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">تعداد سالم</label>
            <input
              type="number"
              value={form.goodQty}
              onChange={(e) => setForm({ ...form, goodQty: Number(e.target.value) })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">تعداد ضایعات (جدا از کسری)</label>
            <input
              type="number"
              value={form.wasteQty}
              onChange={(e) => setForm({ ...form, wasteQty: Number(e.target.value) })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
            />
          </div>

          {/* Timing & Downtime */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">ساعت شروع / پایان</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="border border-slate-300 rounded-lg px-2 py-2 font-mono"
              />
              <input
                type="time"
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="border border-slate-300 rounded-lg px-2 py-2 font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">مدت توقف (دقیقه)</label>
            <input
              type="number"
              min={0}
              value={form.downtimeMinutes}
              onChange={(e) => setForm({ ...form, downtimeMinutes: Number(e.target.value) })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">علت توقف / خرابی</label>
            <select
              value={form.downtimeReason}
              onChange={(e) => setForm({ ...form, downtimeReason: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              {DOWNTIME_CAUSES_FA.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              کسری محاسبه‌شده: <strong className="text-red-700 tabular-nums">{formatNumberFa(computedShortage)}</strong>
            </label>
            <select
              value={form.shortageReason}
              onChange={(e) => setForm({ ...form, shortageReason: e.target.value })}
              disabled={computedShortage === 0}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white disabled:bg-slate-100"
            >
              {SHORTAGE_CAUSES_FA.map((c) => (
                <option key={c} value={c}>
                  علت کسری: {c}
                </option>
              ))}
            </select>
          </div>

          {/* Unit-Specific Technical Fields */}
          {unit === 'corrugator' && (
            <>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">ترکیب کاغذ و گرماژ لاینر/فلوتینگ</label>
                <input
                  type="text"
                  value={form.paperComposition}
                  onChange={(e) => setForm({ ...form, paperComposition: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">عرض ورق (سانتی‌متر)</label>
                <input
                  type="number"
                  value={form.sheetWidthCm}
                  onChange={(e) => setForm({ ...form, sheetWidthCm: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">طول ورق (سانتی‌متر)</label>
                <input
                  type="number"
                  value={form.sheetLengthCm}
                  onChange={(e) => setForm({ ...form, sheetLengthCm: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
                />
              </div>
            </>
          )}

          {unit === 'cutting' && (
            <>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">ابعاد برش نهایی</label>
                <input
                  type="text"
                  value={form.cutDimensions}
                  onChange={(e) => setForm({ ...form, cutDimensions: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">تعداد تحویل به مرحله بعد</label>
                <input
                  type="number"
                  value={form.deliveredToNextQty}
                  onChange={(e) => setForm({ ...form, deliveredToNextQty: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
                />
              </div>
            </>
          )}

          {unit === 'flexo' && (
            <>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">تعداد رنگ چاپ</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={form.printColors}
                  onChange={(e) => setForm({ ...form, printColors: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">نوع کلیشه</label>
                <input
                  type="text"
                  value={form.clicheType}
                  onChange={(e) => setForm({ ...form, clicheType: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
            </>
          )}

          {unit === 'diecut' && (
            <>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">شماره قالب دایکات</label>
                <input
                  type="text"
                  dir="ltr"
                  value={form.moldCode}
                  onChange={(e) => setForm({ ...form, moldCode: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-right font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">وضعیت قالب دایکات</label>
                <select
                  value={form.moldStatus}
                  onChange={(e) => setForm({ ...form, moldStatus: e.target.value as DiecutMoldStatus })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                >
                  {(Object.keys(MOLD_STATUS_LABELS) as DiecutMoldStatus[]).map((k) => (
                    <option key={k} value={k}>
                      {MOLD_STATUS_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {unit === 'packing' && (
            <>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">نوع بسته‌بندی</label>
                <input
                  type="text"
                  value={form.packingType}
                  onChange={(e) => setForm({ ...form, packingType: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">تعداد کارتن در هر بسته</label>
                <input
                  type="number"
                  value={form.cartonsPerBundle}
                  onChange={(e) => setForm({ ...form, cartonsPerBundle: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
                />
              </div>
            </>
          )}

          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">توضیحات فنی اپراتور</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="شرح مشکلات، کیفیت خروجی یا تحویل به واحد بعدی..."
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F57C00] text-white font-bold hover:bg-[#E06D00]"
          >
            <Plus className="w-4 h-4" />
            ثبت عملیات {UNIT_LABELS_FA[unit]}
          </button>
        </div>
      </form>

      {/* Operations History Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 bg-[#F3F5F9] border-b border-slate-200">
          <h3 className="text-sm font-bold text-[#0D2854]">
            سوابق ثبت‌شده واحد {UNIT_LABELS_FA[unit]} ({formatNumberFa(unitOps.length)} رکورد)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <th className="py-2.5 px-3">سفارش</th>
                <th className="py-2.5 px-3">دستگاه / شیفت</th>
                <th className="py-2.5 px-3">اپراتور</th>
                <th className="py-2.5 px-3">ساعت</th>
                <th className="py-2.5 px-3">تولید / سالم</th>
                <th className="py-2.5 px-3">ضایعات</th>
                <th className="py-2.5 px-3">کسری</th>
                <th className="py-2.5 px-3">توقف</th>
                <th className="py-2.5 px-3">جزئیات فنی</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {unitOps.map((op) => (
                <tr key={op.id} className="hover:bg-blue-50/30">
                  <td className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => openOrderDetail(op.orderNumber)}
                      className="font-mono font-bold text-[#1976D2] hover:underline"
                      dir="ltr"
                    >
                      {op.orderNumber}
                    </button>
                    <p className="text-[11px] text-slate-500">{op.customerName}</p>
                  </td>
                  <td className="py-3 px-3">
                    <p className="font-semibold text-slate-800">{op.machine}</p>
                    <p className="text-[11px] text-slate-500">{SHIFT_LABELS_FA[op.shift]}</p>
                  </td>
                  <td className="py-3 px-3">{op.operator}</td>
                  <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap" dir="ltr">
                    {op.startTime} - {op.endTime}
                  </td>
                  <td className="py-3 px-3 tabular-nums whitespace-nowrap">
                    <span>{formatNumberFa(op.actualQty)}</span> ·{' '}
                    <strong className="text-emerald-700">{formatNumberFa(op.goodQty)} سالم</strong>
                  </td>
                  <td className="py-3 px-3 tabular-nums font-semibold text-red-600">
                    {formatNumberFa(op.wasteQty)}
                  </td>
                  <td className="py-3 px-3 tabular-nums font-semibold text-amber-700">
                    {formatNumberFa(op.shortageQty)}
                  </td>
                  <td className="py-3 px-3 tabular-nums">
                    {op.downtimeMinutes > 0 ? `${formatNumberFa(op.downtimeMinutes)} د (${op.downtimeReason})` : '۰'}
                  </td>
                  <td className="py-3 px-3 text-slate-600">
                    {op.moldCode && <span>قالب {op.moldCode} ({op.moldStatus ? MOLD_STATUS_LABELS[op.moldStatus] : ''}) · </span>}
                    {op.clicheType && <span>{op.clicheType} · </span>}
                    {op.cutDimensions && <span>برش {op.cutDimensions} · </span>}
                    {op.packingType && <span>{op.packingType} · </span>}
                    {op.notes || '—'}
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
