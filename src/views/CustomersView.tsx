import React, { useMemo, useState } from 'react';
import { Plus, Search, Phone, MapPin, Building2, Eye, X } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ORDER_STATUS_LABELS_FA, STAGE_LABELS_FA } from '../utils/erpLogic';
import { formatJalaliDate, formatNumberFa } from '../utils/jalali';

export const CustomersView: React.FC = () => {
  const { state, addCustomer, openOrderDetail } = useErp();
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    companyName: '',
    contactName: '',
    phone: '',
    address: '',
    activityType: '',
    notes: '',
  });

  const filteredCustomers = useMemo(() => {
    const q = search.trim();
    if (!q) return state.customers;
    return state.customers.filter(
      (c) =>
        c.companyName.includes(q) ||
        c.contactName.includes(q) ||
        c.phone.includes(q) ||
        c.activityType.includes(q)
    );
  }, [state.customers, search]);

  const selectedCustomer = state.customers.find((c) => c.id === selectedCustomerId) || null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.companyName.trim() || !form.contactName.trim() || !form.phone.trim()) {
      setFormError('وارد کردن نام شرکت/مشتری، نام مسئول خرید و شماره تماس الزامی است.');
      return;
    }
    addCustomer({
      companyName: form.companyName.trim(),
      contactName: form.contactName.trim(),
      phone: form.phone.trim(),
      address: form.address.trim() || 'دزفول',
      activityType: form.activityType.trim() || 'صنایع و بسته‌بندی',
      notes: form.notes.trim(),
    });
    setForm({ companyName: '', contactName: '', phone: '', address: '', activityType: '', notes: '' });
    setFormError('');
    setShowForm(false);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو بر اساس نام شرکت، مسئول خرید، تلفن یا نوع فعالیت..."
            aria-label="جستجوی مشتریان"
            className="w-full bg-[#F3F5F9] border border-slate-200 rounded-lg pr-3 pl-9 py-2 text-sm focus:outline-none focus:bg-white focus:border-[#1976D2]"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#F57C00] text-white text-sm font-bold hover:bg-[#E06D00] transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          {showForm ? 'بستن فرم ثبت مشتری' : 'افزودن مشتری جدید'}
        </button>
      </div>

      {/* Add Customer Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-base font-bold text-[#0D2854]">ثبت اطلاعات مشتری جدید در بانک مشتریان</h2>
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700" role="alert">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="cust-company" className="block text-xs font-semibold text-slate-700 mb-1">
                نام مشتری یا شرکت *
              </label>
              <input
                id="cust-company"
                type="text"
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:border-[#1976D2] focus:outline-none"
                placeholder="مثلاً: صنایع بسته‌بندی خوزستان"
              />
            </div>
            <div>
              <label htmlFor="cust-contact" className="block text-xs font-semibold text-slate-700 mb-1">
                نام مدیر یا مسئول خرید *
              </label>
              <input
                id="cust-contact"
                type="text"
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:border-[#1976D2] focus:outline-none"
                placeholder="مثلاً: مهندس احمدی"
              />
            </div>
            <div>
              <label htmlFor="cust-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                شماره تماس *
              </label>
              <input
                id="cust-phone"
                type="text"
                dir="ltr"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-right focus:border-[#1976D2] focus:outline-none"
                placeholder="061-42240000"
              />
            </div>
            <div>
              <label htmlFor="cust-activity" className="block text-xs font-semibold text-slate-700 mb-1">
                نوع فعالیت مشتری
              </label>
              <input
                id="cust-activity"
                type="text"
                value={form.activityType}
                onChange={(e) => setForm({ ...form, activityType: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:border-[#1976D2] focus:outline-none"
                placeholder="صنایع غذایی، کشاورزی، شوینده..."
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="cust-address" className="block text-xs font-semibold text-slate-700 mb-1">
                نشانی
              </label>
              <input
                id="cust-address"
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:border-[#1976D2] focus:outline-none"
                placeholder="آدرس کارخانه یا انبار مشتری"
              />
            </div>
            <div className="md:col-span-3">
              <label htmlFor="cust-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                توضیحات فنی و تجاری
              </label>
              <textarea
                id="cust-notes"
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:border-[#1976D2] focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-50"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-[#0D2854] text-white text-sm font-bold hover:bg-[#163E7A]"
            >
              ذخیره مشتری
            </button>
          </div>
        </form>
      )}

      {/* Customers Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-[#F3F5F9] text-slate-600 text-xs border-b border-slate-200">
                <th className="py-3 px-4 font-semibold">شرکت / مشتری</th>
                <th className="py-3 px-4 font-semibold">مسئول خرید</th>
                <th className="py-3 px-4 font-semibold">شماره تماس</th>
                <th className="py-3 px-4 font-semibold">نوع فعالیت</th>
                <th className="py-3 px-4 font-semibold">سفارش‌های جاری</th>
                <th className="py-3 px-4 font-semibold">کل سوابق سفارش</th>
                <th className="py-3 px-4 font-semibold">سوابق و جزئیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredCustomers.map((c) => {
                const orders = state.orders.filter((o) => o.customerId === c.id);
                const activeCount = orders.filter((o) => o.status !== 'delivered').length;
                const totalQty = orders.reduce((s, o) => s + o.quantity, 0);
                return (
                  <tr key={c.id} className="hover:bg-blue-50/40">
                    <td className="py-3 px-4">
                      <p className="font-bold text-[#0D2854]">{c.companyName}</p>
                      <p className="text-xs text-slate-500 truncate max-w-[260px]">{c.address}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{c.contactName}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700" dir="ltr">
                      {c.phone}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{c.activityType}</td>
                    <td className="py-3 px-4 tabular-nums font-bold text-[#F57C00]">
                      {formatNumberFa(activeCount)} سفارش
                    </td>
                    <td className="py-3 px-4 tabular-nums text-xs text-slate-700">
                      {formatNumberFa(orders.length)} سفارش · {formatNumberFa(totalQty)} عدد
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => setSelectedCustomerId(c.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D2854]/10 text-[#0D2854] text-xs font-semibold hover:bg-[#0D2854] hover:text-white transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        پرونده مشتری
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Profile Drawer / Panel */}
      {selectedCustomer && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2 text-[#0D2854]">
                <Building2 className="w-5 h-5" />
                <h3 className="text-base font-extrabold">{selectedCustomer.companyName}</h3>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 mt-2">
                <span>مسئول خرید: <strong>{selectedCustomer.contactName}</strong></span>
                <span className="inline-flex items-center gap-1" dir="ltr">
                  <Phone className="w-3.5 h-3.5" /> {selectedCustomer.phone}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {selectedCustomer.address}
                </span>
              </div>
              {selectedCustomer.notes && (
                <p className="text-xs text-slate-500 mt-2">توضیحات: {selectedCustomer.notes}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelectedCustomerId(null)}
              aria-label="بستن پرونده مشتری"
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Orders & Production History */}
            <div>
              <h4 className="text-xs font-bold text-[#0D2854] mb-2">سوابق سفارشات و تولید</h4>
              <div className="space-y-2">
                {state.orders
                  .filter((o) => o.customerId === selectedCustomer.id)
                  .map((ord) => (
                    <div
                      key={ord.id}
                      className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#0D2854]">
                          <span className="font-mono" dir="ltr">{ord.orderNumber}</span> — {ord.productName}
                        </p>
                        <p className="text-slate-500 mt-0.5">
                          تعداد: {formatNumberFa(ord.quantity)} · مرحله: {STAGE_LABELS_FA[ord.currentStage]} ·{' '}
                          {ORDER_STATUS_LABELS_FA[ord.status]}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openOrderDetail(ord.orderNumber)}
                        className="px-2.5 py-1 rounded bg-[#1976D2] text-white font-semibold hover:bg-[#1565C0] shrink-0"
                      >
                        رهگیری
                      </button>
                    </div>
                  ))}
              </div>
            </div>

            {/* Delivery History */}
            <div>
              <h4 className="text-xs font-bold text-[#0D2854] mb-2">سوابق تحویل و حواله‌ها</h4>
              <div className="space-y-2">
                {state.deliveries.filter((d) => d.customerName === selectedCustomer.companyName).length === 0 ? (
                  <p className="text-xs text-slate-500 p-3 bg-[#F8FAFC] rounded-lg">
                    هنوز حواله تحویل نهایی برای این مشتری ثبت نشده است.
                  </p>
                ) : (
                  state.deliveries
                    .filter((d) => d.customerName === selectedCustomer.companyName)
                    .map((del) => (
                      <div key={del.id} className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-200 text-xs">
                        <p className="font-bold text-emerald-900">
                          حواله {del.voucherNumber} · سفارش {del.orderNumber}
                        </p>
                        <p className="text-emerald-800 mt-0.5">
                          تحویل‌شده: {formatNumberFa(del.deliveredQty)} عدد · تاریخ: {formatJalaliDate(del.deliveryDate)} · تحویل‌گیرنده: {del.receivedBy}
                        </p>
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
