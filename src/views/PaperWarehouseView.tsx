import React, { useMemo, useState } from 'react';
import { Plus, RefreshCw, ArrowDownToLine } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { PAPER_TYPE_LABELS_FA } from '../utils/erpLogic';
import { formatJalaliDate, formatNumberFa, formatShortTime24 } from '../utils/jalali';
import type { PaperMovementType, PaperSourceType, PaperType } from '../types/erp';

const MOVEMENT_LABELS_FA: Record<PaperMovementType, string> = {
  inbound: 'ورود کاغذ',
  outbound: 'خروج کاغذ',
  allocation: 'تخصیص به سفارش',
  transfer: 'انتقال بین انبارها',
  production_consume: 'مصرف در تولید',
  production_return: 'برگشت از تولید',
  waste: 'ثبت ضایعات',
  partial_balance: 'ثبت مانده رول نیمه‌مصرف',
  manager_adjustment: 'اصلاح موجودی با مجوز مدیر',
};

export const PaperWarehouseView: React.FC = () => {
  const { state, addPaperRoll, recordRollConsumption } = useErp();
  const [activeTab, setActiveTab] = useState<'purchased' | 'in_house' | 'partial' | 'ledger'>('purchased');
  const [showAddForm, setShowAddForm] = useState(false);
  const [consumeTargetId, setConsumeTargetId] = useState<string | null>(null);
  const [consumeKg, setConsumeKg] = useState<number>(300);
  const [consumeOrder, setConsumeOrder] = useState<string>(state.orders[0]?.orderNumber || '');
  const [consumeNotes, setConsumeNotes] = useState<string>('');
  const [consumeError, setConsumeError] = useState<string>('');

  const [rollForm, setRollForm] = useState({
    rollCode: `RL-1405-${Math.floor(110 + Math.random() * 80)}`,
    sourceType: 'purchased' as PaperSourceType,
    paperType: 'fluting' as PaperType,
    grammage: 125,
    widthCm: 160,
    initialWeightKg: 2100,
    batchNumber: 'B-1405-90',
    supplierOrMachine: 'صنایع کاغذ پارس هفت‌تپه',
    entryDate: '2026-12-01',
    warehouseLocation: 'سالن ۱ - ردیف A3',
    invoiceNumber: 'INV-405-940',
  });

  const totals = useMemo(() => {
    const purchased = state.paperRolls
      .filter((r) => r.sourceType === 'purchased')
      .reduce((s, r) => s + r.remainingWeightKg, 0);
    const inHouse = state.paperRolls
      .filter((r) => r.sourceType === 'in_house')
      .reduce((s, r) => s + r.remainingWeightKg, 0);
    const partial = state.paperRolls
      .filter((r) => r.sourceType === 'partial' && r.remainingWeightKg > 0)
      .reduce((s, r) => s + r.remainingWeightKg, 0);
    return { purchased, inHouse, partial, all: purchased + inHouse + partial };
  }, [state.paperRolls]);

  const visibleRolls = useMemo(() => {
    if (activeTab === 'ledger') return [];
    return state.paperRolls.filter((r) => r.sourceType === activeTab);
  }, [state.paperRolls, activeTab]);

  const handleAddRoll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rollForm.rollCode.trim() || rollForm.initialWeightKg <= 0) return;
    addPaperRoll({
      rollCode: rollForm.rollCode.trim(),
      sourceType: rollForm.sourceType,
      paperType: rollForm.paperType,
      grammage: Number(rollForm.grammage),
      widthCm: Number(rollForm.widthCm),
      initialWeightKg: Number(rollForm.initialWeightKg),
      remainingWeightKg: Number(rollForm.initialWeightKg),
      batchNumber: rollForm.batchNumber.trim(),
      supplierOrMachine: rollForm.supplierOrMachine.trim(),
      entryDate: rollForm.entryDate,
      warehouseLocation: rollForm.warehouseLocation.trim(),
      invoiceNumber: rollForm.sourceType === 'purchased' ? rollForm.invoiceNumber.trim() : undefined,
      qcStatus: 'approved',
    });
    setShowAddForm(false);
    setRollForm((prev) => ({ ...prev, rollCode: `RL-1405-${Math.floor(200 + Math.random() * 700)}` }));
  };

  const handleConfirmConsumption = (e: React.FormEvent) => {
    e.preventDefault();
    if (!consumeTargetId) return;
    const res = recordRollConsumption(consumeTargetId, Number(consumeKg), consumeOrder, consumeNotes);
    if (!res.ok) {
      setConsumeError(res.error || 'خطا در ثبت مصرف رول');
      return;
    }
    setConsumeError('');
    setConsumeTargetId(null);
    setConsumeNotes('');
  };

  const consumeRollObj = state.paperRolls.find((r) => r.id === consumeTargetId) || null;

  return (
    <div className="space-y-5">
      {/* Stock KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">موجودی کل انبار کاغذ</p>
          <p className="text-2xl font-extrabold text-[#0D2854] tabular-nums mt-1">
            {formatNumberFa(totals.all)} <span className="text-xs font-normal text-slate-500">کیلوگرم</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">کاغذ ورودی خریداری‌شده</p>
          <p className="text-2xl font-extrabold text-[#1976D2] tabular-nums mt-1">
            {formatNumberFa(totals.purchased)} <span className="text-xs font-normal text-slate-500">کیلوگرم</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">کاغذ تولیدشده در کارخانه</p>
          <p className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
            {formatNumberFa(totals.inHouse)} <span className="text-xs font-normal text-slate-500">کیلوگرم</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">موجودی رول‌های نیمه‌مصرف (حفظ‌شده)</p>
          <p className="text-2xl font-extrabold text-[#F57C00] tabular-nums mt-1">
            {formatNumberFa(totals.partial)} <span className="text-xs font-normal text-slate-500">کیلوگرم</span>
          </p>
        </div>
      </div>

      {/* Tabs + Add Roll Button */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-[#F3F5F9] p-1 rounded-lg overflow-x-auto">
          {[
            { id: 'purchased', label: 'کاغذ ورودی (خریداری‌شده)' },
            { id: 'in_house', label: 'کاغذ تولید کارخانه' },
            { id: 'partial', label: 'رول‌های نصفه و نیمه' },
            { id: 'ledger', label: 'گردش موجودی کاغذ' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-3.5 py-2 rounded-md text-xs font-bold whitespace-nowrap transition-colors ${
                activeTab === tab.id ? 'bg-[#0D2854] text-white' : 'text-slate-600 hover:text-[#0D2854]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setRollForm((p) => ({
              ...p,
              sourceType: activeTab === 'in_house' ? 'in_house' : 'purchased',
            }));
            setShowAddForm((v) => !v);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#F57C00] text-white text-xs font-bold hover:bg-[#E06D00] whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          ثبت رول جدید (ورودی / تولیدی)
        </button>
      </div>

      {/* Add Roll Form */}
      {showAddForm && (
        <form onSubmit={handleAddRoll} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-extrabold text-[#0D2854]">ثبت محموله / رول کاغذ جدید</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <label htmlFor="roll-source" className="block font-semibold text-slate-700 mb-1">
                منشأ کاغذ (تفکیک الزامی)
              </label>
              <select
                id="roll-source"
                value={rollForm.sourceType}
                onChange={(e) => setRollForm({ ...rollForm, sourceType: e.target.value as PaperSourceType })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                <option value="purchased">کاغذ خریداری‌شده (ورودی)</option>
                <option value="in_house">کاغذ تولیدشده در کارخانه</option>
              </select>
            </div>
            <div>
              <label htmlFor="roll-code" className="block font-semibold text-slate-700 mb-1">
                کد شناسه رول *
              </label>
              <input
                id="roll-code"
                type="text"
                dir="ltr"
                value={rollForm.rollCode}
                onChange={(e) => setRollForm({ ...rollForm, rollCode: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-right font-mono"
              />
            </div>
            <div>
              <label htmlFor="roll-type" className="block font-semibold text-slate-700 mb-1">
                نوع کاغذ
              </label>
              <select
                id="roll-type"
                value={rollForm.paperType}
                onChange={(e) => setRollForm({ ...rollForm, paperType: e.target.value as PaperType })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                {(Object.keys(PAPER_TYPE_LABELS_FA) as PaperType[]).map((pt) => (
                  <option key={pt} value={pt}>
                    {PAPER_TYPE_LABELS_FA[pt]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="roll-grammage" className="block font-semibold text-slate-700 mb-1">
                گرماژ (گرم بر مترمربع)
              </label>
              <input
                id="roll-grammage"
                type="number"
                value={rollForm.grammage}
                onChange={(e) => setRollForm({ ...rollForm, grammage: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="roll-width" className="block font-semibold text-slate-700 mb-1">
                عرض رول (سانتی‌متر)
              </label>
              <input
                id="roll-width"
                type="number"
                value={rollForm.widthCm}
                onChange={(e) => setRollForm({ ...rollForm, widthCm: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="roll-weight" className="block font-semibold text-slate-700 mb-1">
                وزن اولیه (کیلوگرم) *
              </label>
              <input
                id="roll-weight"
                type="number"
                min={1}
                value={rollForm.initialWeightKg}
                onChange={(e) => setRollForm({ ...rollForm, initialWeightKg: Number(e.target.value) })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="roll-supplier" className="block font-semibold text-slate-700 mb-1">
                {rollForm.sourceType === 'in_house' ? 'دستگاه تولیدکننده' : 'تأمین‌کننده'}
              </label>
              <input
                id="roll-supplier"
                type="text"
                value={rollForm.supplierOrMachine}
                onChange={(e) => setRollForm({ ...rollForm, supplierOrMachine: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="roll-location" className="block font-semibold text-slate-700 mb-1">
                محل انبار / قفسه
              </label>
              <input
                id="roll-location"
                type="text"
                value={rollForm.warehouseLocation}
                onChange={(e) => setRollForm({ ...rollForm, warehouseLocation: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="roll-batch" className="block font-semibold text-slate-700 mb-1">
                شماره بچ
              </label>
              <input
                id="roll-batch"
                type="text"
                dir="ltr"
                value={rollForm.batchNumber}
                onChange={(e) => setRollForm({ ...rollForm, batchNumber: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-right font-mono"
              />
            </div>
            <div>
              <label htmlFor="roll-invoice" className="block font-semibold text-slate-700 mb-1">
                شماره حواله / فاکتور
              </label>
              <input
                id="roll-invoice"
                type="text"
                dir="ltr"
                value={rollForm.invoiceNumber}
                onChange={(e) => setRollForm({ ...rollForm, invoiceNumber: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-right font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs text-slate-700"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-[#0D2854] text-white text-xs font-bold hover:bg-[#163E7A]"
            >
              ذخیره رول در انبار
            </button>
          </div>
        </form>
      )}

      {/* Consume Roll / Partial Roll Preservation Panel */}
      {consumeRollObj && (
        <form onSubmit={handleConfirmConsumption} className="bg-amber-50/70 border border-amber-300 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#0D2854]">
              ثبت مصرف در تولید و حفظ مانده رول نیمه‌مصرف — <span className="font-mono" dir="ltr">{consumeRollObj.rollCode}</span>
            </h3>
            <span className="text-xs font-bold text-amber-900 tabular-nums">
              مانده فعلی: {formatNumberFa(consumeRollObj.remainingWeightKg)} کیلوگرم
            </span>
          </div>
          <p className="text-xs text-slate-700">
            سیستم رول‌های نیمه‌مصرف را از موجودی حذف نمی‌کند؛ وزن باقی‌مانده با شماره رول مادر در بخش «رول‌های نصفه و نیمه» برای تخصیص مجدد ذخیره می‌شود.
          </p>
          {consumeError && (
            <div className="p-2.5 rounded-lg bg-red-100 text-red-800 text-xs font-semibold" role="alert">
              {consumeError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label htmlFor="consume-kg" className="block font-semibold text-slate-700 mb-1">
                وزن مصرف‌شده در تولید (کیلوگرم) *
              </label>
              <input
                id="consume-kg"
                type="number"
                min={1}
                max={consumeRollObj.remainingWeightKg}
                value={consumeKg}
                onChange={(e) => setConsumeKg(Number(e.target.value))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="consume-order" className="block font-semibold text-slate-700 mb-1">
                تخصیص به سفارش
              </label>
              <select
                id="consume-order"
                value={consumeOrder}
                onChange={(e) => setConsumeOrder(e.target.value)}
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
              <label htmlFor="consume-notes" className="block font-semibold text-slate-700 mb-1">
                توضیحات انباردار
              </label>
              <input
                id="consume-notes"
                type="text"
                value={consumeNotes}
                onChange={(e) => setConsumeNotes(e.target.value)}
                placeholder="مثلاً: مصرف خط ورق‌سازی ۱"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setConsumeTargetId(null);
                setConsumeError('');
              }}
              className="px-4 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-700"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#0D2854] text-white text-xs font-bold hover:bg-[#163E7A]"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              ثبت مصرف و حفظ مانده
            </button>
          </div>
        </form>
      )}

      {/* Rolls Table OR Movement Ledger */}
      {activeTab !== 'ledger' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-[#F3F5F9] text-slate-600 border-b border-slate-200">
                  <th className="py-3 px-3">شناسه رول</th>
                  <th className="py-3 px-3">نوع کاغذ</th>
                  <th className="py-3 px-3">گرماژ / عرض</th>
                  <th className="py-3 px-3">وزن اولیه</th>
                  <th className="py-3 px-3">مصرف‌شده</th>
                  <th className="py-3 px-3">وزن باقی‌مانده</th>
                  <th className="py-3 px-3">
                    {activeTab === 'partial' ? 'شماره رول مادر' : activeTab === 'in_house' ? 'دستگاه تولیدکننده' : 'تأمین‌کننده / فاکتور'}
                  </th>
                  <th className="py-3 px-3">محل نگهداری</th>
                  <th className="py-3 px-3">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleRolls.map((roll) => (
                  <tr key={roll.id} className="hover:bg-blue-50/30">
                    <td className="py-3 px-3 font-mono font-bold text-[#0D2854]" dir="ltr">
                      {roll.rollCode}
                      <span className="block text-[10px] font-normal text-slate-400">بچ: {roll.batchNumber}</span>
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-800">{PAPER_TYPE_LABELS_FA[roll.paperType]}</td>
                    <td className="py-3 px-3 tabular-nums text-slate-600">
                      {formatNumberFa(roll.grammage)} گرم · عرض {formatNumberFa(roll.widthCm)} سم
                    </td>
                    <td className="py-3 px-3 tabular-nums">{formatNumberFa(roll.initialWeightKg)} ک‌گ</td>
                    <td className="py-3 px-3 tabular-nums text-slate-500">{formatNumberFa(roll.consumedWeightKg)} ک‌گ</td>
                    <td className="py-3 px-3 tabular-nums font-extrabold text-[#1976D2]">
                      {formatNumberFa(roll.remainingWeightKg)} ک‌گ
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      {activeTab === 'partial' ? (
                        <span className="font-mono font-semibold text-[#F57C00]" dir="ltr">
                          {roll.parentRollCode || roll.rollCode}
                        </span>
                      ) : (
                        <>
                          <span>{roll.supplierOrMachine}</span>
                          {roll.invoiceNumber && (
                            <span className="block text-[10px] font-mono text-slate-400" dir="ltr">
                              {roll.invoiceNumber}
                            </span>
                          )}
                        </>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-600">{roll.warehouseLocation}</td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {roll.remainingWeightKg > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setConsumeTargetId(roll.id);
                            setConsumeKg(Math.min(350, roll.remainingWeightKg));
                            setConsumeError('');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0D2854] text-white font-semibold hover:bg-[#163E7A]"
                        >
                          <RefreshCw className="w-3 h-3" />
                          {activeTab === 'partial' ? 'تخصیص مجدد / مصرف' : 'مصرف در تولید'}
                        </button>
                      ) : (
                        <span className="text-slate-400">مصرف کامل</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-[#F3F5F9] text-slate-600 border-b border-slate-200">
                  <th className="py-3 px-3">تاریخ و ساعت</th>
                  <th className="py-3 px-3">کد رول</th>
                  <th className="py-3 px-3">نوع عملیات گردش</th>
                  <th className="py-3 px-3">وزن (کیلوگرم)</th>
                  <th className="py-3 px-3">شماره سفارش</th>
                  <th className="py-3 px-3">نام ثبت‌کننده</th>
                  <th className="py-3 px-3">توضیحات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.paperMovements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 px-3 tabular-nums whitespace-nowrap text-slate-600">
                      {formatJalaliDate(m.timestamp)} · {formatShortTime24(m.timestamp)}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-[#0D2854]" dir="ltr">
                      {m.rollCode}
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#1976D2]">{MOVEMENT_LABELS_FA[m.movementType]}</td>
                    <td className="py-3 px-3 tabular-nums font-bold">{formatNumberFa(m.weightKg)}</td>
                    <td className="py-3 px-3 font-mono text-slate-700" dir="ltr">
                      {m.orderNumber || '—'}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-800">{m.recordedBy}</td>
                    <td className="py-3 px-3 text-slate-600">{m.notes || '—'}</td>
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
