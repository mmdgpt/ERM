import React, { useState } from 'react';
import { Clock, Plus } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { SHIFT_LABELS_FA } from '../utils/erpLogic';
import { formatJalaliDate, formatNumberFa } from '../utils/jalali';
import type { ShiftType } from '../types/erp';

export const ShiftsLogbookView: React.FC = () => {
  const { state, addShiftReport, currentUserName } = useErp();
  const [shiftFilter, setShiftFilter] = useState<'all' | ShiftType>('all');

  const [form, setForm] = useState({
    shift: 'morning' as ShiftType,
    unit: 'ورق‌سازی',
    machine: 'خط ورق‌سازی شماره ۱',
    supervisor: currentUserName,
    operators: 'محمود بهرامی، علیرضا شهابی',
    startTime: '07:00',
    endTime: '15:00',
    totalOutput: 12000,
    goodOutput: 11850,
    wasteOutput: 150,
    shortageQty: 0,
    downtimeMinutes: 10,
    technicalIssues: '',
    nextShiftNotes: '',
    handoverFrom: currentUserName,
    handoverTo: 'سلمان راد',
  });

  const filteredReports = state.shiftReports.filter(
    (r) => shiftFilter === 'all' || r.shift === shiftFilter
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addShiftReport({
      date: new Date().toISOString().slice(0, 10),
      shift: form.shift,
      unit: form.unit,
      machine: form.machine,
      supervisor: form.supervisor.trim(),
      operators: form.operators.trim(),
      startTime: form.startTime,
      endTime: form.endTime,
      totalOutput: Number(form.totalOutput),
      goodOutput: Number(form.goodOutput),
      wasteOutput: Number(form.wasteOutput),
      shortageQty: Number(form.shortageQty),
      downtimeMinutes: Number(form.downtimeMinutes),
      technicalIssues: form.technicalIssues.trim(),
      nextShiftNotes: form.nextShiftNotes.trim(),
      handoverFrom: form.handoverFrom.trim(),
      handoverTo: form.handoverTo.trim(),
      handoverStatus: 'completed',
    });
    setForm((p) => ({ ...p, technicalIssues: '', nextShiftNotes: '' }));
  };

  return (
    <div className="space-y-5">
      {/* Daily Plant Logbook Entry Form */}
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
        <div className="flex items-center gap-2 text-[#0D2854]">
          <Clock className="w-5 h-5" />
          <h2 className="text-sm font-extrabold">ثبت دفتر گزارش روزانه کارخانه و تحویل شیفت</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">شیفت کاری</label>
            <select
              value={form.shift}
              onChange={(e) => setForm({ ...form, shift: e.target.value as ShiftType })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              <option value="morning">شیفت صبح (۰۷:۰۰ تا ۱۵:۰۰)</option>
              <option value="evening">شیفت عصر (۱۵:۰۰ تا ۲۳:۰۰)</option>
              <option value="night">شیفت شب (۲۳:۰۰ تا ۰۷:۰۰)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">نام واحد</label>
            <select
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              <option value="ورق‌سازی">ورق‌سازی</option>
              <option value="برش و کات">برش و کات</option>
              <option value="چاپ فلکسو">چاپ فلکسو</option>
              <option value="نصب پوستر">نصب پوستر</option>
              <option value="دایکات">دایکات</option>
              <option value="چسب">چسب</option>
              <option value="بسته‌بندی">بسته‌بندی</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">نام دستگاه</label>
            <input
              type="text"
              value={form.machine}
              onChange={(e) => setForm({ ...form, machine: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">نام سرپرست شیفت</label>
            <input
              type="text"
              value={form.supervisor}
              onChange={(e) => setForm({ ...form, supervisor: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">اپراتورهای شیفت</label>
            <input
              type="text"
              value={form.operators}
              onChange={(e) => setForm({ ...form, operators: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">میزان تولید سالم</label>
            <input
              type="number"
              value={form.goodOutput}
              onChange={(e) => setForm({ ...form, goodOutput: Number(e.target.value), totalOutput: Number(e.target.value) + form.wasteOutput })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">ضایعات / توقف (دقیقه)</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                aria-label="ضایعات شیفت"
                value={form.wasteOutput}
                onChange={(e) => setForm({ ...form, wasteOutput: Number(e.target.value) })}
                className="border border-slate-300 rounded-lg px-2 py-2 tabular-nums"
              />
              <input
                type="number"
                aria-label="مدت توقف شیفت"
                value={form.downtimeMinutes}
                onChange={(e) => setForm({ ...form, downtimeMinutes: Number(e.target.value) })}
                className="border border-slate-300 rounded-lg px-2 py-2 tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">تحویل‌دهنده شیفت</label>
            <input
              type="text"
              value={form.handoverFrom}
              onChange={(e) => setForm({ ...form, handoverFrom: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">تحویل‌گیرنده شیفت بعد</label>
            <input
              type="text"
              value={form.handoverTo}
              onChange={(e) => setForm({ ...form, handoverTo: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">توضیحات فنی و نکات برای شیفت بعد</label>
            <input
              type="text"
              value={form.nextShiftNotes}
              onChange={(e) => setForm({ ...form, nextShiftNotes: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#0D2854] text-white font-bold hover:bg-[#163E7A]"
          >
            <Plus className="w-4 h-4" />
            ثبت در دفتر گزارش روزانه
          </button>
        </div>
      </form>

      {/* Filter & Comparative Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 bg-[#F3F5F9] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-[#0D2854]">مقایسه گزارش روزانه واحدها و شیفت‌های کاری</h3>
          <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200 text-xs">
            {(['all', 'morning', 'evening', 'night'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setShiftFilter(s)}
                className={`px-3 py-1 rounded-md font-semibold ${
                  shiftFilter === s ? 'bg-[#0D2854] text-white' : 'text-slate-600'
                }`}
              >
                {s === 'all' ? 'همه شیفت‌ها' : SHIFT_LABELS_FA[s]}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <th className="py-3 px-3">تاریخ / شیفت</th>
                <th className="py-3 px-3">واحد و دستگاه</th>
                <th className="py-3 px-3">سرپرست و اپراتورها</th>
                <th className="py-3 px-3">تولید سالم / ضایعات</th>
                <th className="py-3 px-3">توقف</th>
                <th className="py-3 px-3">تحویل شیفت</th>
                <th className="py-3 px-3">نکات فنی و شیفت بعد</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredReports.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <p className="font-bold text-[#0D2854]">{SHIFT_LABELS_FA[r.shift]}</p>
                    <p className="text-[11px] text-slate-500 tabular-nums">{formatJalaliDate(r.date)}</p>
                  </td>
                  <td className="py-3 px-3">
                    <p className="font-bold text-slate-800">{r.unit}</p>
                    <p className="text-[11px] text-slate-500">{r.machine}</p>
                  </td>
                  <td className="py-3 px-3">
                    <p className="font-semibold">{r.supervisor}</p>
                    <p className="text-[11px] text-slate-500">{r.operators}</p>
                  </td>
                  <td className="py-3 px-3 tabular-nums whitespace-nowrap">
                    <strong className="text-emerald-700">{formatNumberFa(r.goodOutput)}</strong> · ضایعات:{' '}
                    <span className="text-red-600">{formatNumberFa(r.wasteOutput)}</span>
                  </td>
                  <td className="py-3 px-3 tabular-nums">{formatNumberFa(r.downtimeMinutes)} د</td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    {r.handoverFrom} ← <strong>{r.handoverTo}</strong>
                  </td>
                  <td className="py-3 px-3 text-slate-600">
                    {r.technicalIssues && <span className="block text-amber-800">{r.technicalIssues}</span>}
                    {r.nextShiftNotes || '—'}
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
