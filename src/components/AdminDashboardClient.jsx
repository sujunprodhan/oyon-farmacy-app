'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  FaBoxOpen,
  FaCapsules,
  FaEdit,
  FaExclamationTriangle,
  FaFileInvoiceDollar,
  FaPlus,
  FaUsers,
} from 'react-icons/fa';
import {
  addMedicine,
  adjustMedicineStock,
  deleteMedicine,
  updateMedicine,
} from '@/actions/server/medicine';
import { deleteUser, updateUserRole } from '@/actions/server/auth';
import AdminSalesCharts from '@/components/AdminSalesCharts';
import { useToast } from '@/components/ui/ToastProvider';

const EMPTY_FORM = {
  name: '',
  companyName: '',
  genericName: '',
  category: 'Tablet',
  mg: '',
  unit: 'Pcs',
  price: '',
  stock: '',
  expiryDate: '',
};

const AdminDashboardClient = ({
  user,
  initialMedicines = [],
  initialSales = [],
  initialUsers = [],
}) => {
  const toast = useToast();
  const [medicines, setMedicines] = useState(initialMedicines);
  const [sales] = useState(initialSales);
  const [users, setUsers] = useState(initialUsers);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const totalRevenue = sales.reduce((sum, s) => sum + Number(s.total ?? 0), 0);
  const lowStockCount = medicines.filter((m) => Number(m.stock ?? 0) <= 10).length;

  const filteredMedicines = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return medicines;
    return medicines.filter(
      (m) =>
        m.name?.toLowerCase().includes(q) ||
        m.companyName?.toLowerCase().includes(q) ||
        m.genericName?.toLowerCase().includes(q) ||
        m.category?.toLowerCase().includes(q) ||
        m.mg?.toLowerCase().includes(q)
    );
  }, [medicines, search]);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmitMedicine = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');

    if (editingId) {
      const res = await updateMedicine(editingId, form);
      setSaving(false);
      if (!res.ok) {
        setStatusMsg(res.message);
        toast.error('Update failed', res.message);
        return;
      }
      setMedicines((prev) =>
        prev.map((m) => (m._id === editingId ? { ...m, ...res.medicine } : m))
      );
      setEditingId(null);
      setForm(EMPTY_FORM);
      setStatusMsg('Medicine updated successfully.');
      toast.success('Medicine updated', 'Changes saved to inventory.');
      return;
    }

    const res = await addMedicine(form);
    setSaving(false);

    if (!res.ok) {
      setStatusMsg(res.message);
      toast.error('Failed to add medicine', res.message);
      return;
    }

    setMedicines((prev) => [res.medicine, ...prev]);
    setForm(EMPTY_FORM);
    setStatusMsg('Medicine added to inventory.');
    toast.success('Medicine added', `${res.medicine.name} is now in stock.`);
  };

  const handleStartEdit = (med) => {
    setEditingId(med._id);
    setForm({
      name: med.name || med.title || '',
      companyName: med.companyName || '',
      genericName: med.genericName || '',
      category: med.category || 'Tablet',
      mg: med.mg || '',
      unit: med.unit || 'Pcs',
      price: String(med.price ?? ''),
      stock: String(med.stock ?? ''),
      expiryDate: med.expiryDate || '',
    });
    setStatusMsg(`Editing "${med.name || med.title}"`);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setStatusMsg('');
  };

  const handleStockStep = async (med, delta) => {
    const nextStock = Math.max(0, Number(med.stock ?? 0) + delta);
    const res = await adjustMedicineStock(med._id, nextStock);
    if (res.ok) {
      setMedicines((prev) =>
        prev.map((m) => (m._id === med._id ? { ...m, stock: res.stock } : m))
      );
    }
  };

  const handleDeleteMedicine = async (id) => {
    const res = await deleteMedicine(id);
    if (res.ok) {
      setMedicines((prev) => prev.filter((m) => m._id !== id));
      if (editingId === id) handleCancelEdit();
    }
  };

  const handleToggleRole = async (targetUser) => {
    const nextRole = targetUser.role === 'admin' ? 'user' : 'admin';
    const res = await updateUserRole(targetUser._id, nextRole);
    if (!res.ok) {
      toast.error('Role update failed', res.message);
      return;
    }
    setUsers((prev) =>
      prev.map((u) => (u._id === targetUser._id ? { ...u, role: res.role } : u))
    );
    toast.success('Role updated', `${targetUser.name} is now ${res.role}.`);
  };

  const handleRemoveUser = async (targetUser) => {
    const res = await deleteUser(targetUser._id);
    if (!res.ok) {
      toast.error('Remove failed', res.message);
      return;
    }
    setUsers((prev) => prev.filter((u) => u._id !== targetUser._id));
    toast.info('User removed', `${targetUser.name} has been removed.`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Top Admin Banner */}
      <div className="hostinger-gradient rounded-2xl p-6 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
            Admin Control Panel
          </span>
          <h1 className="text-2xl font-bold mt-2">{user.shopName || 'Oyon Pharmacy'}</h1>
          <p className="text-sm text-white/80">
            Admin: <span className="font-semibold text-white">{user.name}</span> ({user.email})
          </p>
        </div>
        <Link
          href="/pos"
          className="btn bg-white text-[#2F1C6A] hover:bg-[#F4F5FF] border-none rounded-xl font-semibold px-5 shrink-0"
        >
          Open POS Billing
        </Link>
      </div>

      {/* KPI Cards */}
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
            <p className="text-xs font-medium text-[#6B7280] uppercase">Total Shop Sales</p>
            <p className="text-2xl font-bold text-[#00B090] mt-1">৳{totalRevenue.toFixed(0)}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-[#00B090] flex items-center justify-center">
            <FaFileInvoiceDollar size={20} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E7FB] p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#6B7280] uppercase">Registered Users</p>
            <p className="text-2xl font-bold text-[#2F1C6A] mt-1">{users.length}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-[#F4F5FF] text-[#673DE6] flex items-center justify-center">
            <FaUsers size={20} />
          </div>
        </div>
      </div>

      {/* Sales Bar Chart & Payment Breakdown */}
      <AdminSalesCharts sales={sales} />

      {/* Add / Edit Medicine Form */}
      <div className="bg-white rounded-2xl border border-[#E5E7FB] p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-[#F4F5FF] text-[#673DE6] flex items-center justify-center">
              {editingId ? <FaEdit size={15} /> : <FaBoxOpen size={15} />}
            </span>
            <h2 className="text-lg font-bold text-[#2F1C6A]">
              {editingId ? 'Edit Medicine Product' : 'Add New Medicine Product'}
            </h2>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="btn btn-sm btn-ghost text-[#6B7280]"
            >
              Cancel Edit
            </button>
          )}
        </div>

        {statusMsg && (
          <div className="rounded-xl bg-[#F4F5FF] border border-[#E5E7FB] text-[#2F1C6A] px-4 py-2.5 text-sm mb-4">
            {statusMsg}
          </div>
        )}

        <form onSubmit={handleSubmitMedicine} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <input
            type="text"
            name="name"
            required
            value={form.name}
            onChange={handleChange}
            placeholder="Medicine Name (e.g. Napa)"
            className="input input-bordered bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-xl"
          />
          <input
            type="text"
            name="companyName"
            value={form.companyName}
            onChange={handleChange}
            placeholder="Company (e.g. Beximco)"
            className="input input-bordered bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-xl"
          />
          <input
            type="text"
            name="genericName"
            value={form.genericName}
            onChange={handleChange}
            placeholder="Generic (e.g. Paracetamol)"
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
            <option value="Drops">Drops</option>
            <option value="Inhaler">Inhaler</option>
          </select>
          <input
            type="text"
            name="mg"
            value={form.mg}
            onChange={handleChange}
            placeholder="MG / Strength (e.g. 500mg)"
            className="input input-bordered bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-xl"
          />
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
            placeholder="Unit (Pcs, Box, Strip)"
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
            {editingId ? <FaEdit size={13} /> : <FaPlus size={13} />}
            {saving ? 'Saving...' : editingId ? 'Update Medicine' : 'Add Medicine'}
          </button>
        </form>
      </div>

      {/* Stock Management Table */}
      <div className="bg-white rounded-2xl border border-[#E5E7FB] p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h2 className="text-lg font-bold text-[#2F1C6A]">Stock &amp; Medicine Management</h2>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, company, category, mg..."
            className="input input-bordered input-sm w-full sm:w-72 bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-lg"
          />
        </div>

        <div className="overflow-x-auto max-h-[420px]">
          <table className="table table-sm">
            <thead className="text-[#2F1C6A] bg-[#F6F7FE]">
              <tr>
                <th>Medicine</th>
                <th>Company</th>
                <th>Category / MG</th>
                <th>Price</th>
                <th>Stock Control</th>
                <th>Expiry</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredMedicines.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-[#6B7280] py-8">
                    No medicines found.
                  </td>
                </tr>
              ) : (
                filteredMedicines.map((med) => (
                  <tr key={med._id} className="hover:bg-[#F6F7FE]/60">
                    <td>
                      <div className="font-semibold text-[#1D1E20]">{med.name || med.title}</div>
                      <div className="text-xs text-[#6B7280]">{med.genericName || '-'}</div>
                    </td>
                    <td className="text-sm">{med.companyName || '-'}</td>
                    <td>
                      <span className="badge badge-sm bg-[#F4F5FF] text-[#673DE6] border-none mr-1">
                        {med.category || 'Tablet'}
                      </span>
                      {med.mg && <span className="text-xs text-[#6B7280]">{med.mg}</span>}
                    </td>
                    <td className="font-semibold text-[#2F1C6A]">৳{Number(med.price ?? 0)}</td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStockStep(med, -1)}
                          className="btn btn-xs bg-white border-[#E5E7FB] hover:border-[#673DE6]"
                        >
                          -
                        </button>
                        <span
                          className={`badge badge-sm font-semibold min-w-[3rem] justify-center border-none ${
                            Number(med.stock ?? 0) <= 10
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {med.stock ?? 0}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleStockStep(med, 10)}
                          title="Add 10 to stock"
                          className="btn btn-xs bg-white border-[#E5E7FB] hover:border-[#673DE6]"
                        >
                          +10
                        </button>
                      </div>
                    </td>
                    <td className="text-xs text-[#6B7280]">{med.expiryDate || '-'}</td>
                    <td className="text-right space-x-1">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(med)}
                        className="btn btn-ghost btn-xs text-[#673DE6] hover:bg-[#F4F5FF]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMedicine(med._id)}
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

      {/* Users & Role Management & All Shop Invoices */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-[#E5E7FB] p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-bold text-[#2F1C6A]">
              User &amp; Role Management ({users.length})
            </h2>
          </div>
          <div className="overflow-x-auto max-h-72">
            <table className="table table-sm">
              <thead className="text-[#2F1C6A] bg-[#F6F7FE]">
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="text-center text-[#6B7280] py-6">
                      No users found.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const isSelf = u._id === user.id;
                    const isAdmin = u.role === 'admin';
                    return (
                      <tr key={u._id}>
                        <td>
                          <div className="font-semibold text-[#1D1E20]">{u.name}</div>
                          <div className="text-xs text-[#6B7280]">{u.email}</div>
                        </td>
                        <td>
                          <span
                            className={`badge badge-sm border-none font-semibold uppercase ${
                              isAdmin
                                ? 'bg-[#673DE6] text-white'
                                : 'bg-[#F4F5FF] text-[#2F1C6A]'
                            }`}
                          >
                            {u.role || 'user'}
                          </span>
                        </td>
                        <td className="text-right space-x-1">
                          {!isSelf ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleToggleRole(u)}
                                className="btn btn-ghost btn-xs text-[#673DE6] hover:bg-[#F4F5FF]"
                              >
                                {isAdmin ? 'Make User' : 'Make Admin'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveUser(u)}
                                className="btn btn-ghost btn-xs text-red-600 hover:bg-red-50"
                              >
                                Remove
                              </button>
                            </>
                          ) : (
                            <span className="text-xs text-[#6B7280] italic">You</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E7FB] p-5 shadow-sm">
          <h2 className="text-lg font-bold text-[#2F1C6A] mb-3">All Shop POS Invoices</h2>
          <div className="overflow-x-auto max-h-72">
            <table className="table table-sm">
              <thead className="text-[#2F1C6A] bg-[#F6F7FE]">
                <tr>
                  <th>Invoice</th>
                  <th>Cashier</th>
                  <th>Customer</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {sales.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center text-[#6B7280] py-6">
                      No sales recorded yet.
                    </td>
                  </tr>
                ) : (
                  sales.map((sale) => (
                    <tr key={sale._id}>
                      <td className="font-semibold text-[#2F1C6A]">{sale.invoiceNo}</td>
                      <td className="text-xs">{sale.cashierName || '-'}</td>
                      <td className="text-xs text-[#6B7280]">{sale.customerName}</td>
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

export default AdminDashboardClient;
