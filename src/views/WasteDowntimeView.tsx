import React, { useState } from 'react';
import { Trash2, AlertOctagon, CheckCircle2, Plus } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  calculateShortage,
  DOWNTIME_CAUSES_FA,
  SHIFT_LABELS_FA,
  SHORTAGE_CAUSES_FA,
  UNIT_LABELS_FA,
} from '../utils/erpLogic';
import { formatJalaliDate, formatNumberFa, formatShortTime24 } from '../utils/jalali';
import type { ShiftType, WasteUnitKey } from '../types/erp';

const WASTE_UNITS: WasteUnitKey[] = [
  'corrugator',
  'cutting',
  'flexo',
  'poster',
  'poster_install',
  'diecut',
  'gluing',
  'packing',
];

export const WasteView: React.FC = () => {
  const { state, addWasteLog, addShortageLog, currentUserName } = useErp();
  const [tab, setTab] = useState<'waste' | 'shortage'>('waste');

  const [wasteForm, setWasteForm] = useState({
    orderNumber: state.orders[0]?.orderNumber || '',
    unit: 'corrugator' as WasteUnitKey,
    wasteQty: 100,
    wasteWeightKg: 75,
    cause: 'تنظیم اولیه سرعت و رطوبت',
    operator: currentUserName,
    machine: 'خط ورق‌سازی شماره ۱',
    notes: '',
  });

  const [shortageForm, setShortageForm] = useState({
    orderNumber: state.orders[0]?.orderNumber || '',
    requestedQty: state.orders[0]?.quantity || 5000,
    goodProducedQty: 4850,
    cause: SHORTAGE_CAUSES_FA[0] as string,
    unit: 'چاپ فلکسو',
    notes: '',
  });

  const handleAddWaste = (e: React.FormEvent) => {
    e.preventDefault();
    const order = state.orders.find((o) => o.orderNumber === wasteForm.orderNumber);
    addWasteLog({
      orderNumber: wasteForm.orderNumber,
      customerName: order?.customerName || 'مشتری کارتن محمد',
      unit: wasteForm.unit,
      wasteQty: Number(wasteForm.wasteQty),
      wasteWeightKg: Number(wasteForm.wasteWeightKg),
      cause: wasteForm.cause.trim(),
      operator: wasteForm.operator.trim(),
      machine: wasteForm.machine.trim(),
      notes: wasteForm.notes.trim(),
    });
    setWasteForm((p) => ({ ...p, notes: '' }));
  };

  const handleAddShortage = (e: React.FormEvent) => {
    e.preventDefault();
    const order = state.orders.find((o) => o.orderNumber === shortageForm.orderNumber);
    const shortageQty = calculateShortage(shortageForm.requestedQty, shortageForm.goodProducedQty);
    addShortageLog({
      orderNumber: shortageForm.orderNumber,
      customerName: order?.customerName || 'مشتری کارتن محمد',
      requestedQty: Number(shortageForm.requestedQty),
      goodProducedQty: Number(shortageForm.goodProducedQty),
      shortageQty,
      cause: shortageForm.cause,
      unit: shortageForm.unit,
      notes: shortageForm.notes.trim(),
    });
    setShortageForm((p) => ({ ...p, notes: '' }));
  };

  const totalWasteQty = state.wasteLogs.reduce((s, w) => s + w.wasteQty, 0);
  const totalWasteKg = state.wasteLogs.reduce((s, w) => s + (w.wasteWeightKg || 0), 0);
  const totalShortageQty = state.shortageLogs.reduce((s, x) => s + x.shortageQty, 0);

  return (
    <div className="space-y-5">
      {/* Separation Principle Banner & KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">مجموع ضایعات ۸ واحد تولید</p>
          <p className="text-2xl font-extrabold text-red-700 tabular-nums mt-1">
            {formatNumberFa(totalWasteQty)} عدد{' '}
            <span className="text-xs font-semibold text-slate-500">({formatNumberFa(totalWasteKg)} ک‌گ)</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">مجموع کسری تولید (جدا از ضایعات)</p>
          <p className="text-2xl font-extrabold text-amber-700 tabular-nums mt-1">
            {formatNumberFa(totalShortageQty)} <span className="text-xs font-normal text-slate-500">عدد</span>
          </p>
        </div>
        <div className="bg-[#0D2854] text-white rounded-xl p-4 flex flex-col justify-center">
          <p className="text-xs font-bold text-[#FFB74D]">اصل تفکیک ضایعات از کسری تولید</p>
          <p className="text-[11px] text-blue-100 mt-1 leading-relaxed">
            کسری تولید (اختلاف تعداد درخواستی مشتری با تولید سالم) هرگز با ضایعات یکسان در نظر گرفته نمی‌شود و به‌صورت مستقل گزارش می‌شود.
          </p>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab('waste')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold ${
            tab === 'waste' ? 'bg-[#0D2854] text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Trash2 className="w-4 h-4" />
          ثبت و گزارش ضایعات (۸ واحد)
        </button>
        <button
          type="button"
          onClick={() => setTab('shortage')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold ${
            tab === 'shortage' ? 'bg-[#F57C00] text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <AlertOctagon className="w-4 h-4" />
          ثبت و تحلیل کسری تولید
        </button>
      </div>

      {tab === 'waste' ? (
        <>
          <form onSubmit={handleAddWaste} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
            <h3 className="text-sm font-extrabold text-[#0D2854]">ثبت ضایعات جدید به تفکیک واحد</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">سفارش مربوطه</label>
                <select
                  value={wasteForm.orderNumber}
                  onChange={(e) => setWasteForm({ ...wasteForm, orderNumber: e.target.value })}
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
                <label className="block font-semibold text-slate-700 mb-1">واحد تولیدی (۸ بخش)</label>
                <select
                  value={wasteForm.unit}
                  onChange={(e) => setWasteForm({ ...wasteForm, unit: e.target.value as WasteUnitKey })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                >
                  {WASTE_UNITS.map((u) => (
                    <option key={u} value={u}>
                      ضایعات {UNIT_LABELS_FA[u]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">تعداد ضایعات</label>
                <input
                  type="number"
                  min={1}
                  value={wasteForm.wasteQty}
                  onChange={(e) => setWasteForm({ ...wasteForm, wasteQty: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">وزن ضایعات (کیلوگرم)</label>
                <input
                  type="number"
                  min={0}
                  value={wasteForm.wasteWeightKg}
                  onChange={(e) => setWasteForm({ ...wasteForm, wasteWeightKg: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">علت ضایعات</label>
                <input
                  type="text"
                  value={wasteForm.cause}
                  onChange={(e) => setWasteForm({ ...wasteForm, cause: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">دستگاه</label>
                <input
                  type="text"
                  value={wasteForm.machine}
                  onChange={(e) => setWasteForm({ ...wasteForm, machine: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">اپراتور</label>
                <input
                  type="text"
                  value={wasteForm.operator}
                  onChange={(e) => setWasteForm({ ...wasteForm, operator: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">توضیحات</label>
                <input
                  type="text"
                  value={wasteForm.notes}
                  onChange={(e) => setWasteForm({ ...wasteForm, notes: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#0D2854] text-white font-bold">
                <Plus className="w-4 h-4" />
                ثبت ضایعات
              </button>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F3F5F9] text-slate-600 border-b border-slate-200">
                    <th className="py-3 px-3">تاریخ و ساعت</th>
                    <th className="py-3 px-3">سفارش</th>
                    <th className="py-3 px-3">واحد تولیدی</th>
                    <th className="py-3 px-3">تعداد / وزن</th>
                    <th className="py-3 px-3">علت ضایعات</th>
                    <th className="py-3 px-3">دستگاه / اپراتور</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.wasteLogs.map((w) => (
                    <tr key={w.id}>
                      <td className="py-3 px-3 tabular-nums whitespace-nowrap">
                        {formatJalaliDate(w.timestamp)} · {formatShortTime24(w.timestamp)}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-[#0D2854]" dir="ltr">
                        {w.orderNumber}
                      </td>
                      <td className="py-3 px-3 font-semibold text-red-700">ضایعات {UNIT_LABELS_FA[w.unit]}</td>
                      <td className="py-3 px-3 tabular-nums font-bold">
                        {formatNumberFa(w.wasteQty)} عدد ({formatNumberFa(w.wasteWeightKg || 0)} ک‌گ)
                      </td>
                      <td className="py-3 px-3">{w.cause}</td>
                      <td className="py-3 px-3 text-slate-600">
                        {w.machine} · {w.operator}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <>
          <form onSubmit={handleAddShortage} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
            <h3 className="text-sm font-extrabold text-[#0D2854]">ثبت کسری تولید (اختلاف درخواستی با تولید سالم)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">شماره سفارش</label>
                <select
                  value={shortageForm.orderNumber}
                  onChange={(e) => {
                    const ord = state.orders.find((o) => o.orderNumber === e.target.value);
                    setShortageForm({
                      ...shortageForm,
                      orderNumber: e.target.value,
                      requestedQty: ord?.quantity || 5000,
                    });
                  }}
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
                <label className="block font-semibold text-slate-700 mb-1">تعداد درخواستی سفارش</label>
                <input
                  type="number"
                  value={shortageForm.requestedQty}
                  onChange={(e) => setShortageForm({ ...shortageForm, requestedQty: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">تعداد تولید سالم</label>
                <input
                  type="number"
                  value={shortageForm.goodProducedQty}
                  onChange={(e) => setShortageForm({ ...shortageForm, goodProducedQty: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">علت کسری تولید</label>
                <select
                  value={shortageForm.cause}
                  onChange={(e) => setShortageForm({ ...shortageForm, cause: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                >
                  {SHORTAGE_CAUSES_FA.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">واحد مرتبط</label>
                <input
                  type="text"
                  value={shortageForm.unit}
                  onChange={(e) => setShortageForm({ ...shortageForm, unit: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  مقدار کسری محاسبه‌شده:{' '}
                  <strong className="text-amber-700 tabular-nums">
                    {formatNumberFa(calculateShortage(shortageForm.requestedQty, shortageForm.goodProducedQty))} عدد
                  </strong>
                </label>
                <input
                  type="text"
                  value={shortageForm.notes}
                  onChange={(e) => setShortageForm({ ...shortageForm, notes: e.target.value })}
                  placeholder="توضیح تکمیلی..."
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button type="submit" className="px-5 py-2 rounded-lg bg-[#F57C00] text-white font-bold">
                ثبت رکورد کسری تولید
              </button>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F3F5F9] text-slate-600 border-b border-slate-200">
                    <th className="py-3 px-3">سفارش / مشتری</th>
                    <th className="py-3 px-3">درخواستی</th>
                    <th className="py-3 px-3">تولید سالم</th>
                    <th className="py-3 px-3">مقدار کسری</th>
                    <th className="py-3 px-3">علت کسری</th>
                    <th className="py-3 px-3">واحد و توضیحات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.shortageLogs.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 px-3">
                        <span className="font-mono font-bold text-[#0D2854]" dir="ltr">{s.orderNumber}</span>
                        <span className="block text-[11px] text-slate-500">{s.customerName}</span>
                      </td>
                      <td className="py-3 px-3 tabular-nums">{formatNumberFa(s.requestedQty)}</td>
                      <td className="py-3 px-3 tabular-nums text-emerald-700 font-bold">{formatNumberFa(s.goodProducedQty)}</td>
                      <td className="py-3 px-3 tabular-nums font-extrabold text-amber-700">{formatNumberFa(s.shortageQty)}</td>
                      <td className="py-3 px-3 font-semibold">{s.cause}</td>
                      <td className="py-3 px-3 text-slate-600">{s.unit} {s.notes ? `· ${s.notes}` : ''}</td>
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

export const DowntimeView: React.FC = () => {
  const { state, addDowntimeLog, resolveDowntime, currentUserName } = useErp();

  const [form, setForm] = useState({
    unit: 'ورق‌سازی',
    machine: 'خط ورق‌سازی شماره ۱',
    shift: 'morning' as ShiftType,
    cause: DOWNTIME_CAUSES_FA[0] as string,
    startTime: '10:15',
    durationMinutes: 30,
    orderNumber: state.orders[0]?.orderNumber || '',
    notes: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addDowntimeLog({
      unit: form.unit,
      machine: form.machine,
      shift: form.shift,
      cause: form.cause,
      startTime: form.startTime,
      durationMinutes: Number(form.durationMinutes),
      resolved: false,
      operator: currentUserName,
      orderNumber: form.orderNumber || undefined,
      date: new Date().toISOString().slice(0, 10),
      notes: form.notes.trim(),
    });
    setForm((p) => ({ ...p, notes: '' }));
  };

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
        <h2 className="text-sm font-extrabold text-[#0D2854]">ثبت خرابی دستگاه و توقف خط تولید</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">واحد تولیدی</label>
            <select
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              <option value="ورق‌سازی">ورق‌سازی</option>
              <option value="برش و کات">برش و کات</option>
              <option value="چاپ فلکسو">چاپ فلکسو</option>
              <option value="دایکات">دایکات</option>
              <option value="چسب">چسب</option>
              <option value="بسته‌بندی">بسته‌بندی</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">دستگاه</label>
            <input
              type="text"
              value={form.machine}
              onChange={(e) => setForm({ ...form, machine: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">علت توقف خط</label>
            <select
              value={form.cause}
              onChange={(e) => setForm({ ...form, cause: e.target.value })}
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
            <label className="block font-semibold text-slate-700 mb-1">مدت توقف (دقیقه)</label>
            <input
              type="number"
              min={1}
              value={form.durationMinutes}
              onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">شیفت</label>
            <select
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
            <label className="block font-semibold text-slate-700 mb-1">زمان شروع توقف</label>
            <input
              type="time"
              value={form.startTime}
              onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 font-mono"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">توضیحات فنی خرابی</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="شرح دقیق قطعه معیوب یا اقدام واحد تعمیرات..."
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" className="px-5 py-2 rounded-lg bg-red-700 text-white font-bold hover:bg-red-800">
            ثبت توقف خط تولید
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-[#F3F5F9] text-slate-600 border-b border-slate-200">
                <th className="py-3 px-3">واحد / دستگاه</th>
                <th className="py-3 px-3">شیفت</th>
                <th className="py-3 px-3">علت توقف</th>
                <th className="py-3 px-3">مدت توقف</th>
                <th className="py-3 px-3">وضعیت خط</th>
                <th className="py-3 px-3">توضیحات</th>
                <th className="py-3 px-3">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.downtimeLogs.map((dt) => (
                <tr key={dt.id} className={!dt.resolved ? 'bg-red-50/50' : ''}>
                  <td className="py-3 px-3">
                    <p className="font-bold text-[#0D2854]">{dt.machine}</p>
                    <p className="text-[11px] text-slate-500">{dt.unit}</p>
                  </td>
                  <td className="py-3 px-3">{SHIFT_LABELS_FA[dt.shift]}</td>
                  <td className="py-3 px-3 font-semibold text-red-700">{dt.cause}</td>
                  <td className="py-3 px-3 tabular-nums font-bold">{formatNumberFa(dt.durationMinutes)} دقیقه</td>
                  <td className="py-3 px-3">
                    <span className={`font-bold ${dt.resolved ? 'text-emerald-700' : 'text-red-700'}`}>
                      {dt.resolved ? `راه‌اندازی مجدد (${dt.restartTime || 'تکمیل'})` : 'توقف فعال'}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-slate-600">{dt.notes || '—'}</td>
                  <td className="py-3 px-3">
                    {!dt.resolved ? (
                      <button
                        type="button"
                        onClick={() => resolveDowntime(dt.id, new Date().toTimeString().slice(0, 5))}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        رفع خرابی
                      </button>
                    ) : (
                      <span className="text-slate-400">بسته‌شده</span>
                    )}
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
