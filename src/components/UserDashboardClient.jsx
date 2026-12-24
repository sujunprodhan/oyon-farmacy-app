'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { FaCapsules, FaFileInvoiceDollar, FaReceipt, FaSearch } from 'react-icons/fa';

const UserDashboardClient = ({ user, initialMedicines = [], initialSales = [] }) => {
  const [search, setSearch] = useState('');
  const totalRevenue = initialSales.reduce((sum, s) => sum + Number(s.total ?? 0), 0);

  const filteredMedicines = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return initialMedicines;
    return initialMedicines.filter(
      (m) =>
        m.name?.toLowerCase().includes(q) ||
        m.companyName?.toLowerCase().includes(q) ||
        m.genericName?.toLowerCase().includes(q) ||
        m.category?.toLowerCase().includes(q) ||
        m.mg?.toLowerCase().includes(q)
    );
  }, [initialMedicines, search]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6 text-white">
      {/* Top Employee Banner */}
      <div className="hostinger-gradient rounded-2xl p-6 text-white shadow-xl border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-card">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
            Employee POS Dashboard
          </span>
          <h1 className="text-2xl font-bold mt-2">{user.shopName || 'Oyon Pharmacy'}</h1>
          <p className="text-sm text-white/80">
            Staff: <span className="font-semibold text-white">{user.name}</span> ({user.email})
          </p>
        </div>
        <Link
          href="/pos"
          className="btn bg-white text-[#2F1C6A] hover:bg-[#F4F5FF] border-none rounded-xl font-semibold px-5 shrink-0 shadow-md"
        >
          Start POS Billing
        </Link>
      </div>

      {/* Employee KPI Cards (Colorful Gradient Cards matching Admin Dashboard) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          style={{ animationDelay: '60ms' }}
          className="animate-card rounded-2xl bg-gradient-to-br from-[#0D9488] to-[#115E59] p-5 shadow-lg border border-white/10 flex items-center justify-between hover:-translate-y-1 transition-transform duration-300"
        >
          <div>
            <p className="text-[11px] font-bold tracking-wider text-white/80 uppercase">
              Your Sales Total
            </p>
            <p className="text-2xl font-extrabold text-white mt-1.5">৳{totalRevenue.toFixed(0)}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-white/15 text-white flex items-center justify-center">
            <FaFileInvoiceDollar size={20} />
          </div>
        </div>

        <div
          style={{ animationDelay: '130ms' }}
          className="animate-card rounded-2xl bg-gradient-to-br from-[#4C2AC2] to-[#2F1C6A] p-5 shadow-lg border border-white/10 flex items-center justify-between hover:-translate-y-1 transition-transform duration-300"
        >
          <div>
            <p className="text-[11px] font-bold tracking-wider text-white/80 uppercase">
              Your Invoices
            </p>
            <p className="text-2xl font-extrabold text-white mt-1.5">{initialSales.length}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-white/15 text-white flex items-center justify-center">
            <FaReceipt size={20} />
          </div>
        </div>

        <div
          style={{ animationDelay: '200ms' }}
          className="animate-card rounded-2xl bg-gradient-to-br from-[#1D4ED8] to-[#1E3A8A] p-5 shadow-lg border border-white/10 flex items-center justify-between hover:-translate-y-1 transition-transform duration-300"
        >
          <div>
            <p className="text-[11px] font-bold tracking-wider text-white/80 uppercase">
              Available Medicines
            </p>
            <p className="text-2xl font-extrabold text-white mt-1.5">{initialMedicines.length}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-white/15 text-white flex items-center justify-center">
            <FaCapsules size={20} />
          </div>
        </div>
      </div>

      {/* Read-only Medicine Stock Lookup & Employee Sales */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div
          style={{ animationDelay: '260ms' }}
          className="animate-card bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-5 shadow-xl"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <h2 className="text-lg font-bold text-white">Medicine Stock Lookup</h2>
            <div className="relative">
              <FaSearch
                size={12}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-white/45"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search medicine..."
                className="input input-bordered input-sm pl-8 bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none rounded-lg"
              />
            </div>
          </div>

          <div className="overflow-x-auto max-h-96">
            <table className="table table-sm text-white/90">
              <thead className="text-white/80 bg-[#1F1B38]">
                <tr>
                  <th>Medicine</th>
                  <th>Company</th>
                  <th>Category / MG</th>
                  <th>Price</th>
                  <th>Stock</th>
                </tr>
              </thead>
              <tbody>
                {filteredMedicines.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-white/50 py-8">
                      No medicines found.
                    </td>
                  </tr>
                ) : (
                  filteredMedicines.slice(0, 100).map((med) => (
                    <tr key={med._id} className="border-white/10 hover:bg-white/5">
                      <td>
                        <div className="font-semibold text-white">{med.name || med.title}</div>
                        <div className="text-xs text-white/55">{med.genericName || '-'}</div>
                      </td>
                      <td className="text-xs text-white/75">{med.companyName || '-'}</td>
                      <td className="text-xs text-white/75">
                        {med.category || '-'} {med.mg ? `• ${med.mg}` : ''}
                      </td>
                      <td className="font-semibold text-[#A5B4FC]">৳{Number(med.price ?? 0)}</td>
                      <td>
                        <span
                          className={`badge badge-sm border-none font-semibold ${
                            Number(med.stock ?? 0) <= 10
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {med.stock ?? 0}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div
          style={{ animationDelay: '320ms' }}
          className="animate-card bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-5 shadow-xl"
        >
          <h2 className="text-lg font-bold text-white mb-3">Your Recent POS Invoices</h2>
          <div className="overflow-x-auto max-h-96">
            <table className="table table-sm text-white/90">
              <thead className="text-white/80 bg-[#1F1B38]">
                <tr>
                  <th>Invoice</th>
                  <th>Customer</th>
                  <th>Payment</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {initialSales.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center text-white/50 py-8">
                      You have not issued any invoices yet.
                    </td>
                  </tr>
                ) : (
                  initialSales.map((sale) => (
                    <tr key={sale._id} className="border-white/10 hover:bg-white/5">
                      <td className="font-semibold text-white">{sale.invoiceNo}</td>
                      <td className="text-white/80">{sale.customerName}</td>
                      <td>
                        <span className="badge badge-sm bg-[#673DE6]/30 text-[#C4B5FD] border-none">
                          {sale.paymentMethod}
                        </span>
                      </td>
                      <td className="text-right font-bold text-[#A5B4FC]">
                        ৳{Number(sale.total ?? 0).toFixed(2)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserDashboardClient;
