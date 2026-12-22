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
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Top Employee Banner */}
      <div className="hostinger-gradient rounded-2xl p-6 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
          className="btn bg-white text-[#2F1C6A] hover:bg-[#F4F5FF] border-none rounded-xl font-semibold px-5 shrink-0"
        >
          Start POS Billing
        </Link>
      </div>

      {/* Employee KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#6B7280] uppercase">Your Sales Total</p>
            <p className="text-2xl font-bold text-[#00B090] mt-1">৳{totalRevenue.toFixed(0)}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-[#00B090] flex items-center justify-center">
            <FaFileInvoiceDollar size={20} />
          </div>
        </div>

        <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#6B7280] uppercase">Your Invoices</p>
            <p className="text-2xl font-bold text-[#2F1C6A] mt-1">{initialSales.length}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-[#F4F5FF] text-[#673DE6] flex items-center justify-center">
            <FaReceipt size={20} />
          </div>
        </div>

        <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#6B7280] uppercase">Available Medicines</p>
            <p className="text-2xl font-bold text-[#2F1C6A] mt-1">{initialMedicines.length}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-[#F4F5FF] text-[#673DE6] flex items-center justify-center">
            <FaCapsules size={20} />
          </div>
        </div>
      </div>

      {/* Read-only Medicine Stock Lookup & Employee Sales */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <h2 className="text-lg font-bold text-[#2F1C6A]">Medicine Stock Lookup</h2>
            <div className="relative">
              <FaSearch
                size={12}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search medicine..."
                className="input input-bordered input-sm pl-8 bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-lg"
              />
            </div>
          </div>

          <div className="overflow-x-auto max-h-96">
            <table className="table table-sm">
              <thead className="text-[#2F1C6A] bg-[#F6F7FE]">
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
                    <td colSpan={5} className="text-center text-[#6B7280] py-8">
                      No medicines found.
                    </td>
                  </tr>
                ) : (
                  filteredMedicines.slice(0, 100).map((med) => (
                    <tr key={med._id}>
                      <td>
                        <div className="font-semibold text-[#1D1E20]">{med.name || med.title}</div>
                        <div className="text-xs text-[#6B7280]">{med.genericName || '-'}</div>
                      </td>
                      <td className="text-xs">{med.companyName || '-'}</td>
                      <td className="text-xs">
                        {med.category || '-'} {med.mg ? `• ${med.mg}` : ''}
                      </td>
                      <td className="font-semibold text-[#673DE6]">৳{Number(med.price ?? 0)}</td>
                      <td>
                        <span
                          className={`badge badge-sm border-none ${
                            Number(med.stock ?? 0) <= 10
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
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

        <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-5 shadow-sm">
          <h2 className="text-lg font-bold text-[#2F1C6A] mb-3">Your Recent POS Invoices</h2>
          <div className="overflow-x-auto max-h-96">
            <table className="table table-sm">
              <thead className="text-[#2F1C6A] bg-[#F6F7FE]">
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
                    <td colSpan={4} className="text-center text-[#6B7280] py-8">
                      You have not issued any invoices yet.
                    </td>
                  </tr>
                ) : (
                  initialSales.map((sale) => (
                    <tr key={sale._id}>
                      <td className="font-semibold text-[#2F1C6A]">{sale.invoiceNo}</td>
                      <td>{sale.customerName}</td>
                      <td>
                        <span className="badge badge-sm bg-[#F4F5FF] text-[#673DE6] border-none">
                          {sale.paymentMethod}
                        </span>
                      </td>
                      <td className="text-right font-bold text-[#673DE6]">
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
