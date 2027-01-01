'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  FaBook,
  FaMapMarkerAlt,
  FaMinusCircle,
  FaPhoneAlt,
  FaPlus,
  FaPrint,
  FaSearch,
  FaSyncAlt,
  FaTrash,
  FaUserPlus,
  FaWhatsapp,
} from 'react-icons/fa';
import {
  addLedgerCustomer,
  addLedgerTransaction,
  deleteLedgerCustomer,
  getCustomerLedgers,
} from '@/actions/server/ledger';
import { useToast } from '@/components/ui/ToastProvider';
import { matchesBilingual } from '@/lib/banglaSearch';

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const HalkhataSection = ({ initialLedgers = [], shopName = 'Oyon Pharmacy' }) => {
  const toast = useToast();
  const [ledgers, setLedgers] = useState(initialLedgers);
  const [selectedId, setSelectedId] = useState(initialLedgers[0]?._id || '');
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('all');
  const [refreshing, setRefreshing] = useState(false);

  const refreshLedgers = async () => {
    setRefreshing(true);
    try {
      const fresh = await getCustomerLedgers();
      if (Array.isArray(fresh)) {
        setLedgers(fresh);
      }
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let active = true;
    const loadLatest = async () => {
      const fresh = await getCustomerLedgers();
      if (active && Array.isArray(fresh)) {
        setLedgers(fresh);
      }
    };
    const timer = setTimeout(loadLatest, 0);
    const onFocus = () => loadLatest();
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  // Add customer form
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custAddress, setCustAddress] = useState('');
  const [openingDue, setOpeningDue] = useState('');
  const [addingCustomer, setAddingCustomer] = useState(false);

  // Day-wise due / payment form
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [txAmount, setTxAmount] = useState('');
  const [txNote, setTxNote] = useState('');
  const [savingTx, setSavingTx] = useState(false);

  const selectedCustomer = useMemo(
    () => ledgers.find((c) => c._id === selectedId) || ledgers[0] || null,
    [ledgers, selectedId]
  );

  const summary = useMemo(() => {
    let totalDue = 0;
    let totalPaid = 0;
    let totalBalance = 0;
    for (const c of ledgers) {
      totalDue += Number(c.totalDue || 0);
      totalPaid += Number(c.totalPaid || 0);
      totalBalance += Number(c.balanceDue || 0);
    }
    return { totalDue, totalPaid, totalBalance };
  }, [ledgers]);

  const filteredLedgers = useMemo(() => {
    return ledgers.filter((c) => {
      const bal = Number(c.balanceDue || 0);
      if (filterMode === 'due' && bal <= 0) return false;
      if (filterMode === 'cleared' && bal > 0) return false;
      return matchesBilingual(search, c.name, c.nameBn, c.phone, c.address);
    });
  }, [ledgers, search, filterMode]);

  const handleAddCustomer = async (e) => {
    e.preventDefault();
    if (!custName.trim()) {
      toast.error('নাম দিন', 'কাস্টমারের নাম লিখুন (বাংলা বা English)।');
      return;
    }
    setAddingCustomer(true);
    const res = await addLedgerCustomer({
      name: custName,
      phone: custPhone,
      address: custAddress,
      initialDue: openingDue || 0,
    });
    setAddingCustomer(false);

    if (!res.ok) {
      toast.error('Failed', res.message);
      return;
    }

    setLedgers((prev) => [res.customer, ...prev]);
    setSelectedId(res.customer._id);
    setCustName('');
    setCustPhone('');
    setCustAddress('');
    setOpeningDue('');
    toast.success('কাস্টমার যোগ হয়েছে', res.message);
  };

  const handleTransaction = async (type) => {
    if (!selectedCustomer) return;
    const amt = Number(txAmount);
    if (!amt || amt <= 0) {
      toast.error('সঠিক টাকা লিখুন', '০ এর বেশি টাকার পরিমাণ দিন।');
      return;
    }

    setSavingTx(true);
    const res = await addLedgerTransaction({
      customerId: selectedCustomer._id,
      type,
      amount: amt,
      date: txDate,
      note: txNote,
    });
    setSavingTx(false);

    if (!res.ok) {
      toast.error('Failed', res.message);
      return;
    }

    setLedgers((prev) =>
      prev.map((c) => (c._id === selectedCustomer._id ? res.customer : c))
    );
    setTxAmount('');
    setTxNote('');
    toast.success(
      type === 'payment' ? 'টাকা পরিশোধ হয়েছে!' : 'বাকি যোগ হয়েছে!',
      res.message
    );
  };

  const handleDeleteCustomer = async (c) => {
    const res = await deleteLedgerCustomer(c._id);
    if (!res.ok) {
      toast.error('Delete failed', res.message);
      return;
    }
    setLedgers((prev) => prev.filter((item) => item._id !== c._id));
    if (selectedId === c._id) setSelectedId('');
    toast.info('Removed', `${c.name} হালখাতা থেকে সরানো হয়েছে।`);
  };

  const buildWhatsappLink = (customer) => {
    const digits = String(customer?.phone || '').replace(/\D/g, '');
    if (!digits) return '';
    const waNum = digits.startsWith('880')
      ? digits
      : digits.startsWith('0')
        ? `88${digits}`
        : `880${digits}`;
    const recentItems = (customer.entries || [])
      .filter((e) => Array.isArray(e.items) && e.items.length > 0)
      .slice(0, 3)
      .map(
        (e) =>
          `• ${e.date}: ${e.items.map((it) => `${it.name} ×${it.qty}`).join(', ')} (৳${Number(e.amount).toFixed(0)})`
      )
      .join('\n');

    const msg = [
      `আসসালামু আলাইকুম ${customer.name},`,
      `${shopName} থেকে আপনার হিসাব বিবরণী:`,
      `মোট বাকি: ৳${Number(customer.totalDue || 0).toFixed(2)}`,
      `মোট পরিশোধ: ৳${Number(customer.totalPaid || 0).toFixed(2)}`,
      `বর্তমান বাকি: ৳${Number(customer.balanceDue || 0).toFixed(2)}`,
      recentItems ? `\nসাম্প্রতিক অর্ডার:\n${recentItems}` : '',
      '\nধন্যবাদ।',
    ]
      .filter(Boolean)
      .join('\n');

    return `https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`;
  };

  const handlePrintHalkhata = (customer) => {
    if (!customer) return;
    const win = window.open('', '_blank', 'width=860,height=720');
    if (!win) {
      toast.error('Popup Blocked', 'প্রিন্ট করার জন্য ব্রাউজারে পপআপ অনুমতি দিন।');
      return;
    }

    const rowsHtml = (customer.entries || [])
      .map((ent, idx) => {
        const itemsHtml =
          Array.isArray(ent.items) && ent.items.length > 0
            ? `<div style="margin-top:3px;font-size:11px;color:#4b5563;">${ent.items
                .map(
                  (it) =>
                    `• ${escapeHtml(it.name)} ×${Number(it.qty)} (৳${Number(it.lineTotal ?? it.price * it.qty).toFixed(2)})`
                )
                .join('<br/>')}</div>`
            : '';
        return `
        <tr>
          <td>${idx + 1}</td>
          <td>${escapeHtml(ent.date || '')}</td>
          <td>${escapeHtml(ent.note || (ent.type === 'payment' ? 'Paid' : 'Due'))}${itemsHtml}</td>
          <td style="text-align:right;color:#b45309;font-weight:600;">
            ${ent.type === 'due' ? `৳${Number(ent.amount).toFixed(2)}` : '-'}
          </td>
          <td style="text-align:right;color:#047857;font-weight:600;">
            ${ent.type === 'payment' ? `৳${Number(ent.amount).toFixed(2)}` : '-'}
          </td>
        </tr>
      `;
      })
      .join('');

    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>হিসাব বিবরণী - ${escapeHtml(customer.name)}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 28px; color: #111827; }
            .header { text-align: center; border-bottom: 2px solid #4c1d95; padding-bottom: 12px; margin-bottom: 18px; }
            .header h1 { margin: 0; font-size: 22px; color: #2e1065; }
            .header p { margin: 4px 0 0; font-size: 13px; color: #4b5563; }
            .info-grid { display: flex; justify-content: space-between; gap: 16px; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px; font-size: 13px; }
            .summary { display: flex; gap: 12px; margin-bottom: 18px; }
            .box { flex: 1; border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px 14px; }
            .box small { display: block; color: #6b7280; font-size: 11px; }
            .box strong { font-size: 17px; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; }
            th, td { border: 1px solid #e5e7eb; padding: 8px 10px; text-align: left; }
            th { background: #f3f4f6; font-weight: 700; }
            .footer { margin-top: 28px; display: flex; justify-content: space-between; font-size: 12px; color: #6b7280; }
            @media print { body { padding: 10px; } }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>${escapeHtml(shopName)} — কাস্টমার হিসাব বিবরণী</h1>
            <p>বাকি ও পরিশোধের বিস্তারিত বিবরণী • তারিখ: ${new Date().toLocaleDateString('en-GB')}</p>
          </div>
          <div class="info-grid">
            <div>
              <div><strong>কাস্টমারের নাম:</strong> ${escapeHtml(customer.name)}${customer.nameBn && customer.nameBn !== customer.name ? ` (${escapeHtml(customer.nameBn)})` : ''}</div>
              <div><strong>ফোন নম্বর:</strong> ${escapeHtml(customer.phone || 'উল্লেখ নেই')}</div>
              <div><strong>ঠিকানা:</strong> ${escapeHtml(customer.address || 'উল্লেখ নেই')}</div>
            </div>
            <div style="text-align:right;">
              <div><strong>মোট এন্ট্রি:</strong> ${(customer.entries || []).length} টি</div>
              <div><strong>অবস্থা:</strong> ${Number(customer.balanceDue || 0) > 0 ? 'বাকি আছে' : 'পরিশোধিত'}</div>
            </div>
          </div>
          <div class="summary">
            <div class="box"><small>মোট বাকি (Total Due)</small><strong>৳${Number(customer.totalDue || 0).toFixed(2)}</strong></div>
            <div class="box"><small>মোট পরিশোধ (Total Paid)</small><strong style="color:#047857;">৳${Number(customer.totalPaid || 0).toFixed(2)}</strong></div>
            <div class="box"><small>বর্তমান বাকি (Current Due)</small><strong style="color:#b91c1c;">৳${Number(customer.balanceDue || 0).toFixed(2)}</strong></div>
          </div>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>তারিখ</th>
                <th>বিবরণ</th>
                <th style="text-align:right;">বাকি (+)</th>
                <th style="text-align:right;">পরিশোধ (-)</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || '<tr><td colspan="5" style="text-align:center;">কোনো লেনদেন নেই</td></tr>'}
            </tbody>
          </table>
          <div style="margin-top:18px;border-radius:10px;padding:12px 16px;background:linear-gradient(90deg,#fff7ed,#fef3c7);border:1px dashed #f59e0b;font-size:13px;line-height:1.8;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
            ✅ <strong style="color:#b45309;">বিক্রিত ওষুধ ৭ দিনের মধ্যে রিপ্লেসমেন্ট</strong> করা যাবে (রসিদ সঙ্গে আনতে হবে)।<br/>
            🙏 <strong style="color:#b45309;">বাকি চেয়ে লজ্জা দিবেন না।</strong>
          </div>
          <div class="footer">
            <span>গ্রাহকের স্বাক্ষর: ____________________</span>
            <span>দোকানদারের স্বাক্ষর: ____________________</span>
          </div>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div
      id="sec-halkhata"
      className="animate-card bg-[#17142B]/95 backdrop-blur-sm text-white rounded-2xl border border-white/10 p-5 shadow-xl space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-[#673DE6]/25 text-[#A5B4FC] flex items-center justify-center">
            <FaBook size={18} />
          </span>
          <div>
            <h2 className="text-lg font-bold text-white">
              কাস্টমার হালখাতা / বাকি খাতা ({ledgers.length})
            </h2>
            <p className="text-xs text-white/60">
              মোট বাকি: <span className="text-amber-300 font-semibold">৳{summary.totalDue.toFixed(0)}</span> •
              মোট পরিশোধ: <span className="text-emerald-300 font-semibold">৳{summary.totalPaid.toFixed(0)}</span> •
              বর্তমান পাওনা: <span className="text-rose-300 font-bold">৳{summary.totalBalance.toFixed(0)}</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={refreshLedgers}
          disabled={refreshing}
          className="btn btn-xs bg-white/10 hover:bg-white/20 text-white border-none rounded-lg gap-1.5 self-start lg:self-auto"
        >
          <FaSyncAlt size={10} className={refreshing ? 'animate-spin' : ''} />
          {refreshing ? 'আপডেট হচ্ছে...' : 'রিফ্রেশ'}
        </button>
      </div>

      {/* Add Customer Form */}
      <form
        onSubmit={handleAddCustomer}
        className="bg-[#0E0C1D]/80 border border-white/10 rounded-2xl p-4 space-y-3"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-[#C4B5FD]">
          <FaUserPlus size={14} />
          নতুন কাস্টমার যোগ করুন (হালখাতা)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <input
            type="text"
            required
            value={custName}
            onChange={(e) => setCustName(e.target.value)}
            placeholder="কাস্টমারের নাম (বাংলা / English) *"
            className="input input-bordered input-sm bg-[#17142B] border-white/15 text-white placeholder:text-white/40 rounded-lg"
          />
          <input
            type="tel"
            value={custPhone}
            onChange={(e) => setCustPhone(e.target.value)}
            placeholder="ফোন নম্বর"
            className="input input-bordered input-sm bg-[#17142B] border-white/15 text-white placeholder:text-white/40 rounded-lg"
          />
          <input
            type="text"
            value={custAddress}
            onChange={(e) => setCustAddress(e.target.value)}
            placeholder="ঠিকানা"
            className="input input-bordered input-sm bg-[#17142B] border-white/15 text-white placeholder:text-white/40 rounded-lg"
          />
          <input
            type="number"
            min={0}
            value={openingDue}
            onChange={(e) => setOpeningDue(e.target.value)}
            placeholder="শুরুর বাকি ৳ (ঐচ্ছিক)"
            className="input input-bordered input-sm bg-[#17142B] border-white/15 text-white placeholder:text-white/40 rounded-lg"
          />
          <button
            type="submit"
            disabled={addingCustomer}
            className="btn btn-sm bg-gradient-to-r from-[#5025D1] to-[#673DE6] hover:from-[#673DE6] hover:to-[#8C85FF] text-white border-none rounded-lg font-semibold"
          >
            <FaPlus size={11} />
            {addingCustomer ? 'যোগ হচ্ছে...' : 'কাস্টমার যোগ করুন'}
          </button>
        </div>
      </form>

      {/* Customer List + Selected Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Customer List */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[160px]">
              <FaSearch
                size={12}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="নাম (বাংলা/English), ফোন বা ঠিকানা..."
                className="input input-bordered input-sm w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 pl-8 rounded-lg"
              />
            </div>
            <div className="flex gap-1">
              {[
                { key: 'all', label: 'All' },
                { key: 'due', label: 'বাকি আছে' },
                { key: 'cleared', label: 'পরিশোধ' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilterMode(tab.key)}
                  className={`btn btn-xs border-none rounded-lg px-2.5 ${
                    filterMode === tab.key
                      ? 'bg-[#673DE6] text-white'
                      : 'bg-white/10 text-white/75 hover:bg-white/20'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {filteredLedgers.length === 0 ? (
              <div className="text-center py-8 text-xs text-white/50 bg-[#0E0C1D]/60 rounded-xl border border-white/10">
                কোনো কাস্টমার পাওয়া যায়নি।
              </div>
            ) : (
              filteredLedgers.map((c) => {
                const active = selectedCustomer?._id === c._id;
                const bal = Number(c.balanceDue || 0);
                return (
                  <div
                    key={c._id}
                    onClick={() => setSelectedId(c._id)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-[#673DE6]/25 border-[#8C85FF]'
                        : 'bg-[#0E0C1D]/80 border-white/10 hover:bg-white/5'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-white truncate">
                        {c.name}
                        {c.nameBn && c.nameBn !== c.name ? (
                          <span className="ml-1.5 text-xs font-normal text-[#C4B5FD]">({c.nameBn})</span>
                        ) : null}
                      </div>
                      <div className="text-[11px] text-white/60 flex flex-wrap gap-2 mt-0.5">
                        {c.phone && <span>📞 {c.phone}</span>}
                        {c.address && <span className="truncate">📍 {c.address}</span>}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-sm font-extrabold ${
                          bal > 0 ? 'text-amber-300' : 'text-emerald-300'
                        }`}
                      >
                        ৳{bal.toFixed(0)}
                      </div>
                      <div className="text-[10px] text-white/50">
                        {bal > 0 ? 'বাকি' : 'পরিশোধ'}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Selected Customer Day-wise Ledger */}
        <div className="lg:col-span-7 bg-[#0E0C1D]/85 border border-white/10 rounded-2xl p-4 space-y-4">
          {!selectedCustomer ? (
            <div className="text-center py-12 text-xs text-white/50">
              বাম পাশ থেকে কাস্টমার সিলেক্ট করুন অথবা নতুন কাস্টমার যোগ করুন।
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/10">
                <div>
                  <h3 className="text-base font-bold text-white">
                    {selectedCustomer.name}
                    {selectedCustomer.nameBn && selectedCustomer.nameBn !== selectedCustomer.name ? (
                      <span className="ml-2 text-sm font-medium text-[#C4B5FD]">
                        ({selectedCustomer.nameBn})
                      </span>
                    ) : null}
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-white/65 mt-1">
                    <span className="flex items-center gap-1">
                      <FaPhoneAlt size={10} className="text-[#A5B4FC]" />
                      {selectedCustomer.phone || 'ফোন নম্বর নেই'}
                    </span>
                    <span className="flex items-center gap-1">
                      <FaMapMarkerAlt size={10} className="text-[#A5B4FC]" />
                      {selectedCustomer.address || 'ঠিকানা নেই'}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedCustomer.phone && (
                    <a
                      href={buildWhatsappLink(selectedCustomer)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-xs bg-emerald-600 hover:bg-emerald-500 text-white border-none rounded-lg font-semibold px-3"
                    >
                      <FaWhatsapp size={12} />
                      WhatsApp
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => handlePrintHalkhata(selectedCustomer)}
                    className="btn btn-xs bg-white text-[#2F1C6A] hover:bg-[#F4F5FF] border-none rounded-lg font-semibold px-3"
                  >
                    <FaPrint size={11} />
                    PDF / প্রিন্ট
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomer(selectedCustomer)}
                    className="btn btn-xs btn-ghost text-rose-400 hover:bg-rose-500/15 rounded-lg"
                    title="Delete Customer"
                  >
                    <FaTrash size={11} />
                  </button>
                </div>
              </div>

              {/* Balance Summary */}
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl bg-[#17142B] border border-white/10 p-2.5">
                  <div className="text-[11px] text-white/55">মোট বাকি</div>
                  <div className="text-sm font-bold text-amber-300">
                    ৳{Number(selectedCustomer.totalDue || 0).toFixed(2)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#17142B] border border-white/10 p-2.5">
                  <div className="text-[11px] text-white/55">মোট পরিশোধ</div>
                  <div className="text-sm font-bold text-emerald-300">
                    ৳{Number(selectedCustomer.totalPaid || 0).toFixed(2)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#17142B] border border-white/10 p-2.5">
                  <div className="text-[11px] text-white/55">বর্তমান বাকি</div>
                  <div className="text-sm font-extrabold text-rose-300">
                    ৳{Number(selectedCustomer.balanceDue || 0).toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Add Daily Due / Payment Form */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="date"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="input input-bordered input-sm bg-[#17142B] border-white/15 text-white rounded-lg"
                />
                <input
                  type="number"
                  min={1}
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  placeholder="টাকার পরিমাণ (৳)"
                  className="input input-bordered input-sm bg-[#17142B] border-white/15 text-white placeholder:text-white/40 rounded-lg"
                />
                <input
                  type="text"
                  value={txNote}
                  onChange={(e) => setTxNote(e.target.value)}
                  placeholder="বিবরণ (যেমন: নাপা / ক্যাশ জমা)"
                  className="input input-bordered input-sm bg-[#17142B] border-white/15 text-white placeholder:text-white/40 rounded-lg"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={savingTx}
                  onClick={() => handleTransaction('due')}
                  className="btn btn-sm flex-1 bg-amber-600 hover:bg-amber-500 text-white border-none rounded-lg font-semibold"
                >
                  <FaPlus size={11} />
                  বাকি যোগ করুন (Add Due)
                </button>
                <button
                  type="button"
                  disabled={savingTx}
                  onClick={() => handleTransaction('payment')}
                  className="btn btn-sm flex-1 bg-emerald-600 hover:bg-emerald-500 text-white border-none rounded-lg font-semibold"
                >
                  <FaMinusCircle size={12} />
                  টাকা পরিশোধ (Pay Due)
                </button>
              </div>

              {/* Day-wise Ledger History */}
              <div className="overflow-x-auto max-h-60">
                <table className="table table-xs text-white/90">
                  <thead className="bg-[#1F1B38] text-white/80">
                    <tr>
                      <th>তারিখ</th>
                      <th>বিবরণ</th>
                      <th className="text-right">বাকি (+)</th>
                      <th className="text-right">পরিশোধ (-)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedCustomer.entries || []).length === 0 ? (
                      <tr>
                        <td colSpan={4} className="text-center text-white/50 py-4">
                          এখনো কোনো দৈনিক লেনদেন যোগ করা হয়নি।
                        </td>
                      </tr>
                    ) : (
                      selectedCustomer.entries.map((ent) => (
                        <tr key={ent.id} className="border-white/10">
                          <td className="text-white/75 whitespace-nowrap align-top">{ent.date}</td>
                          <td>
                            <div>{ent.note}</div>
                            {Array.isArray(ent.items) && ent.items.length > 0 && (
                              <ul className="mt-1 space-y-0.5 text-[10px] text-[#C4B5FD]">
                                {ent.items.map((it, idx) => (
                                  <li key={`${ent.id}_i_${idx}`}>
                                    • {it.name} ×{it.qty} = ৳
                                    {Number(it.lineTotal ?? it.price * it.qty).toFixed(2)}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </td>
                          <td className="text-right text-amber-300 font-semibold">
                            {ent.type === 'due' ? `৳${Number(ent.amount).toFixed(2)}` : '-'}
                          </td>
                          <td className="text-right text-emerald-300 font-semibold">
                            {ent.type === 'payment' ? `৳${Number(ent.amount).toFixed(2)}` : '-'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default HalkhataSection;
