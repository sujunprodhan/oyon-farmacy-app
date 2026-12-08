'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  FaBoxOpen,
  FaCapsules,
  FaExclamationTriangle,
  FaFileInvoiceDollar,
  FaPlus,
  FaReceipt,
} from 'react-icons/fa';
import { addMedicine, deleteMedicine } from '@/actions/server/medicine';

const DashboardClient = ({ user, initialMedicines = [], initialSales = [] }) => {
  const [medicines, setMedicines] = useState(initialMedicines);
  const [sales] = useState(initialSales);
  const [form, setForm] = useState({
    name: '',
    genericName: '',
    category: 'Tablet',
    unit: 'Pcs',
    price: '',
    stock: '',
    expiryDate: '',
  });
  const [statusMsg, setStatusMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const totalRevenue = sales.reduce((sum, s) => sum + Number(s.total ?? 0), 0);
  const lowStockCount = medicines.filter((m) => Number(m.stock ?? 0) <= 10).length;

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleAddMedicine = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');

    const res = await addMedicine(form);
    setSaving(false);

    if (!res.ok) {
      setStatusMsg(res.message);
      return;
    }

    setMedicines((prev) => [res.medicine, ...prev]);
    setForm({
      name: '',
      genericName: '',
      category: 'Tablet',
      unit: 'Pcs',
      price: '',
      stock: '',
      expiryDate: '',
    });
    setStatusMsg('Medicine added to inventory.');
  };

  const handleDelete = async (id) => {
    const res = await deleteMedicine(id);
    if (res.ok) {
      setMedicines((prev) => prev.filter((m) => m._id !== id));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Hostinger-style Top Banner */}
      <div className="hostinger-gradient rounded-2xl p-6 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
            Pharmacy Dashboard
          </span>
          <h1 className="text-2xl font-bold mt-2">{user.shopName || 'Oyon Pharmacy'}</h1>
          <p className="text-sm text-white/80">
            Signed in as <span className="font-semibold text-white">{user.name}</span> ({user.email})
          </p>
        </div>
        <Link
          href="/pos"
          className="btn bg-white text-[#2F1C6A] hover:bg-[#F4F5FF] border-none rounded-xl font-semibold px-5 shrink-0"
        >
          Open POS Billing
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#E5E7FB] p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#6B7280] uppercase">Total Medicines</p>
            <p className="text-2xl font-bold text-[#2F1C6A] mt-1">{medicines.length}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-[#F4F5FF] text-[#673DE6] flex items-center justify-center">
            <FaCapsules size={20} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E7FB] p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#6B7280] uppercase">Low Stock (&le; 10)</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{lowStockCount}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <FaExclamationTriangle size={20} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E7FB] p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#6B7280] uppercase">Your Total Sales</p>
            <p className="text-2xl font-bold text-[#00B090] mt-1">৳{totalRevenue.toFixed(0)}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-[#00B090] flex items-center justify-center">
            <FaFileInvoiceDollar size={20} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E7FB] p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#6B7280] uppercase">Invoices Issued</p>
            <p className="text-2xl font-bold text-[#2F1C6A] mt-1">{sales.length}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-[#F4F5FF] text-[#673DE6] flex items-center justify-center">
            <FaReceipt size={20} />
          </div>
        </div>
      </div>

      {/* Add Medicine Form */}
      <div className="bg-white rounded-2xl border border-[#E5E7FB] p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <span className="w-8 h-8 rounded-lg bg-[#F4F5FF] text-[#673DE6] flex items-center justify-center">
            <FaBoxOpen size={15} />
          </span>
          <h2 className="text-lg font-bold text-[#2F1C6A]">Add New Medicine</h2>
        </div>

        {statusMsg && (
          <div className="rounded-xl bg-[#F4F5FF] border border-[#E5E7FB] text-[#2F1C6A] px-4 py-2.5 text-sm mb-4">
            {statusMsg}
          </div>
        )}

        <form onSubmit={handleAddMedicine} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <input
            type="text"
            name="name"
            required
            value={form.name}
            onChange={handleChange}
            placeholder="Medicine Name (e.g. Napa 500mg)"
            className="input input-bordered bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-xl"
          />
          <input
            type="text"
            name="genericName"
            value={form.genericName}
            onChange={handleChange}
            placeholder="Generic Name (e.g. Paracetamol)"
            className="input input-bordered bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-xl"
          />
          <select
            name="category"
            value={form.category}
            onChange={handleChange}
            className="select select-bordered bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-xl"
          >
            <option value="Tablet">Tablet</option>
            <option value="Capsule">Capsule</option>
            <option value="Syrup">Syrup</option>
            <option value="Injection">Injection</option>
            <option value="Ointment">Ointment</option>
          </select>
          <input
            type="number"
            name="price"
            required
            min={0}
            step="0.01"
            value={form.price}
            onChange={handleChange}
            placeholder="Price (৳)"
            className="input input-bordered bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-xl"
          />
          <input
            type="number"
            name="stock"
            required
            min={0}
            value={form.stock}
            onChange={handleChange}
            placeholder="Stock Quantity"
            className="input input-bordered bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-xl"
          />
          <input
            type="text"
            name="unit"
            value={form.unit}
            onChange={handleChange}
            placeholder="Unit (e.g. Pcs, Box)"
            className="input input-bordered bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-xl"
          />
          <input
            type="date"
            name="expiryDate"
            value={form.expiryDate}
            onChange={handleChange}
            className="input input-bordered bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-xl"
          />
          <button
            type="submit"
            disabled={saving}
            className="btn bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-xl font-semibold"
          >
            <FaPlus size={13} />
            {saving ? 'Adding...' : 'Add Medicine'}
          </button>
        </form>
      </div>

      {/* Inventory & Recent Sales */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-[#E5E7FB] p-5 shadow-sm">
          <h2 className="text-lg font-bold text-[#2F1C6A] mb-3">Medicine Inventory</h2>
          <div className="overflow-x-auto max-h-96">
            <table className="table table-sm">
              <thead className="text-[#2F1C6A] bg-[#F6F7FE]">
                <tr>
                  <th>Name</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {medicines.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-[#6B7280] py-8">
                      No medicines in stock yet.
                    </td>
                  </tr>
                ) : (
                  medicines.map((med) => (
                    <tr key={med._id} className="hover:bg-[#F6F7FE]/60">
                      <td>
                        <div className="font-semibold text-[#1D1E20]">{med.name || med.title}</div>
                        <div className="text-xs text-[#6B7280]">{med.genericName}</div>
                      </td>
                      <td>{med.category || '-'}</td>
                      <td className="font-medium">৳{Number(med.price ?? 0)}</td>
                      <td>
                        <span
                          className={`badge badge-sm font-medium ${
                            Number(med.stock ?? 0) <= 10
                              ? 'bg-amber-100 text-amber-800 border-none'
                              : 'bg-emerald-100 text-emerald-800 border-none'
                          }`}
                        >
                          {med.stock ?? 0}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => handleDelete(med._id)}
                          className="btn btn-ghost btn-xs text-red-600 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E7FB] p-5 shadow-sm">
          <h2 className="text-lg font-bold text-[#2F1C6A] mb-3">Recent POS Invoices</h2>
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
                {sales.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center text-[#6B7280] py-8">
                      No sales recorded yet.
                    </td>
                  </tr>
                ) : (
                  sales.map((sale) => (
                    <tr key={sale._id} className="hover:bg-[#F6F7FE]/60">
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

export default DashboardClient;
