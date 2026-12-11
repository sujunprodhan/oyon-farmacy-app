'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  FaBoxOpen,
  FaCamera,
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
import { deleteUser, updateMyProfile, updateUserRole } from '@/actions/server/auth';
import {
  addShopEmployee,
  deleteShopEmployee,
  updateShopEmployee,
} from '@/actions/server/employee';
import AdminSalesCharts from '@/components/AdminSalesCharts';
import AvatarCircle from '@/components/ui/AvatarCircle';
import { useToast } from '@/components/ui/ToastProvider';
import { compressImageToDataUrl } from '@/lib/compressImage';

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

const DEFAULT_CATEGORIES = [
  'Tablet',
  'Capsule',
  'Syrup',
  'Injection',
  'Ointment',
  'Drops',
  'Inhaler',
];

const AdminDashboardClient = ({
  user,
  initialMedicines = [],
  initialSales = [],
  initialUsers = [],
  initialEmployees = [],
}) => {
  const toast = useToast();
  const { update: updateSession } = useSession();
  const [adminImage, setAdminImage] = useState(user.image || '');
  const [medicines, setMedicines] = useState(initialMedicines);
  const [sales] = useState(initialSales);
  const [users, setUsers] = useState(initialUsers);
  const [employees, setEmployees] = useState(initialEmployees);
  const [empName, setEmpName] = useState('');
  const [empPhone, setEmpPhone] = useState('');
  const [empImage, setEmpImage] = useState('');
  const [editingEmpId, setEditingEmpId] = useState(null);
  const [addingEmp, setAddingEmp] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [keepCompany, setKeepCompany] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCompany, setSelectedCompany] = useState('All');
  const [selectedCashier, setSelectedCashier] = useState('All');
  const [customCompanies, setCustomCompanies] = useState([]);
  const [addingCompany, setAddingCompany] = useState(false);
  const [newCompany, setNewCompany] = useState('');
  const [customCategories, setCustomCategories] = useState([]);
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const totalRevenue = sales.reduce((sum, s) => sum + Number(s.total ?? 0), 0);
  const lowStockCount = medicines.filter((m) => Number(m.stock ?? 0) <= 10).length;

  const existingCompanies = useMemo(() => {
    const set = new Set();
    medicines.forEach((m) => {
      if (m.companyName?.trim()) set.add(m.companyName.trim());
    });
    return Array.from(set).sort();
  }, [medicines]);

  const categoryOptions = useMemo(() => {
    const fromMedicines = medicines.map((m) => m.category?.trim()).filter(Boolean);
    return Array.from(new Set([...DEFAULT_CATEGORIES, ...customCategories, ...fromMedicines]));
  }, [customCategories, medicines]);

  const handleAddCustomCategory = () => {
    const clean = newCategory.trim();
    if (!clean) return;
    setCustomCategories((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setForm((prev) => ({ ...prev, category: clean }));
    setNewCategory('');
    setAddingCategory(false);
  };

  const companySuggestions = useMemo(() => {
    const defaults = [
      'Square',
      'Beximco',
      'Incepta',
      'Renata',
      'Opsonin',
      'Eskayef',
      'Aristopharma',
      'ACI',
      'Healthcare',
    ];
    return Array.from(new Set([...existingCompanies, ...customCompanies, ...defaults])).sort();
  }, [existingCompanies, customCompanies]);

  const handleAddCustomCompany = () => {
    const clean = newCompany.trim();
    if (!clean) return;
    setCustomCompanies((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setForm((prev) => ({ ...prev, companyName: clean }));
    setNewCompany('');
    setAddingCompany(false);
  };

  const filteredMedicines = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medicines.filter((m) => {
      const matchesCompany =
        selectedCompany === 'All' ||
        (m.companyName || '').trim().toLowerCase() === selectedCompany.toLowerCase();
      if (!matchesCompany) return false;
      if (!q) return true;
      return (
        m.name?.toLowerCase().includes(q) ||
        m.companyName?.toLowerCase().includes(q) ||
        m.genericName?.toLowerCase().includes(q) ||
        m.category?.toLowerCase().includes(q) ||
        m.mg?.toLowerCase().includes(q)
      );
    });
  }, [medicines, search, selectedCompany]);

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
    setForm({
      ...EMPTY_FORM,
      companyName: keepCompany ? form.companyName : '',
    });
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

  const handleAdminPhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 128);
      const res = await updateMyProfile({ image: dataUrl });
      if (!res.ok) {
        toast.error('Photo update failed', res.message);
        return;
      }
      setAdminImage(dataUrl);
      setUsers((prev) =>
        prev.map((u) => (u._id === user.id ? { ...u, image: dataUrl } : u))
      );
      await updateSession();
      toast.success('Profile photo updated', 'Your new photo is live.');
    } catch {
      toast.error('Invalid image', 'Please choose a valid image file.');
    }
  };

  const handleEmpFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 128);
      setEmpImage(dataUrl);
    } catch {
      toast.error('Invalid image', 'Please choose a valid image file.');
    }
  };

  const handleStartEditEmp = (emp) => {
    setEditingEmpId(emp._id);
    setEmpName(emp.name || '');
    setEmpPhone(emp.phone || '');
    setEmpImage(emp.image || '');
  };

  const handleCancelEditEmp = () => {
    setEditingEmpId(null);
    setEmpName('');
    setEmpPhone('');
    setEmpImage('');
  };

  const handleAddEmployee = async (e) => {
    e.preventDefault();
    if (!empName.trim()) return;
    setAddingEmp(true);

    if (editingEmpId) {
      const res = await updateShopEmployee(editingEmpId, {
        name: empName,
        phone: empPhone,
        image: empImage,
      });
      setAddingEmp(false);
      if (!res.ok) {
        toast.error('Failed to update employee', res.message);
        return;
      }
      setEmployees((prev) =>
        prev.map((item) => (item._id === editingEmpId ? { ...item, ...res.employee } : item))
      );
      handleCancelEditEmp();
      toast.success('Employee updated', 'Employee info saved.');
      return;
    }

    const res = await addShopEmployee({ name: empName, phone: empPhone, image: empImage });
    setAddingEmp(false);
    if (!res.ok) {
      toast.error('Failed to add employee', res.message);
      return;
    }
    setEmployees((prev) => [...prev, res.employee]);
    handleCancelEditEmp();
    toast.success('Employee added', `${res.employee.name} is ready for POS billing.`);
  };

  const handleRemoveShopEmployee = async (emp) => {
    const res = await deleteShopEmployee(emp._id);
    if (!res.ok) {
      toast.error('Remove failed', res.message);
      return;
    }
    setEmployees((prev) => prev.filter((item) => item._id !== emp._id));
    if (editingEmpId === emp._id) handleCancelEditEmp();
    toast.info('Employee removed', `${emp.name} removed from shop staff.`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Top Admin Banner */}
      <div className="hostinger-gradient rounded-2xl p-6 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="relative group shrink-0">
            <AvatarCircle
              name={user.name}
              image={adminImage}
              size="lg"
              className="border-2 border-white/60 shadow"
            />
            <label
              title="Change Admin Photo"
              className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-white text-[#673DE6] flex items-center justify-center shadow cursor-pointer hover:bg-[#F4F5FF]"
            >
              <FaCamera size={11} />
              <input
                type="file"
                accept="image/*"
                onChange={handleAdminPhotoChange}
                className="hidden"
              />
            </label>
          </div>

          <div>
            <span className="text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
              Admin Control Panel
            </span>
            <h1 className="text-2xl font-bold mt-2">{user.shopName || 'Oyon Pharmacy'}</h1>
            <p className="text-sm text-white/80">
              Admin: <span className="font-semibold text-white">{user.name}</span> ({user.email})
            </p>
          </div>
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
        <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#6B7280] uppercase">Total Medicines</p>
            <p className="text-2xl font-bold text-[#2F1C6A] mt-1">{medicines.length}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-[#F4F5FF] text-[#673DE6] flex items-center justify-center">
            <FaCapsules size={20} />
          </div>
        </div>

        <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#6B7280] uppercase">Low Stock (&le; 10)</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{lowStockCount}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <FaExclamationTriangle size={20} />
          </div>
        </div>

        <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#6B7280] uppercase">Total Shop Sales</p>
            <p className="text-2xl font-bold text-[#00B090] mt-1">৳{totalRevenue.toFixed(0)}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-[#00B090] flex items-center justify-center">
            <FaFileInvoiceDollar size={20} />
          </div>
        </div>

        <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#6B7280] uppercase">Registered Users</p>
            <p className="text-2xl font-bold text-[#2F1C6A] mt-1">{users.length}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-[#F4F5FF] text-[#673DE6] flex items-center justify-center">
            <FaUsers size={20} />
          </div>
        </div>
      </div>

      {/* Sales Bar Chart & Employee Performance */}
      <AdminSalesCharts sales={sales} users={users} employees={employees} />

      {/* Add / Edit Medicine Form */}
      <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-[#F4F5FF] text-[#673DE6] flex items-center justify-center">
              {editingId ? <FaEdit size={15} /> : <FaBoxOpen size={15} />}
            </span>
            <h2 className="text-lg font-bold text-[#2F1C6A]">
              {editingId ? 'Edit Medicine Product' : 'Add New Medicine Product'}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {!editingId && (
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#2F1C6A] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={keepCompany}
                  onChange={(e) => setKeepCompany(e.target.checked)}
                  className="checkbox checkbox-xs checkbox-primary"
                />
                Keep Company Selected
              </label>
            )}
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
          {addingCompany ? (
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
                placeholder="New Company (e.g. Acme)"
                className="input input-bordered w-full bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-xl"
              />
              <button
                type="button"
                onClick={handleAddCustomCompany}
                className="btn bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-xl px-3"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingCompany(false);
                  setNewCompany('');
                }}
                className="btn btn-ghost rounded-xl px-2 text-[#6B7280]"
              >
                ✕
              </button>
            </div>
          ) : (
            <div className="flex gap-1.5">
              <select
                name="companyName"
                value={form.companyName}
                onChange={handleChange}
                className="select select-bordered w-full bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-xl"
              >
                <option value="">Select Company</option>
                {companySuggestions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setAddingCompany(true)}
                title="Create New Company"
                className="btn bg-[#F4F5FF] hover:bg-[#673DE6] text-[#673DE6] hover:text-white border border-[#E5E7FB] rounded-xl px-3 shrink-0 font-semibold"
              >
                + New
              </button>
            </div>
          )}
          <input
            type="text"
            name="genericName"
            value={form.genericName}
            onChange={handleChange}
            placeholder="Generic (e.g. Paracetamol)"
            className="input input-bordered bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-xl"
          />
          {addingCategory ? (
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="New Category (e.g. Cream)"
                className="input input-bordered w-full bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-xl"
              />
              <button
                type="button"
                onClick={handleAddCustomCategory}
                className="btn bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-xl px-3"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingCategory(false);
                  setNewCategory('');
                }}
                className="btn btn-ghost rounded-xl px-2 text-[#6B7280]"
              >
                ✕
              </button>
            </div>
          ) : (
            <div className="flex gap-1.5">
              <select
                name="category"
                value={form.category}
                onChange={handleChange}
                className="select select-bordered w-full bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-xl"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setAddingCategory(true)}
                title="Create New Category"
                className="btn bg-[#F4F5FF] hover:bg-[#673DE6] text-[#673DE6] hover:text-white border border-[#E5E7FB] rounded-xl px-3 shrink-0 font-semibold"
              >
                + New
              </button>
            </div>
          )}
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
      <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h2 className="text-lg font-bold text-[#2F1C6A]">Stock &amp; Medicine Management</h2>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <select
              value={selectedCompany}
              onChange={(e) => setSelectedCompany(e.target.value)}
              className="select select-bordered select-sm bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-lg sm:w-44"
            >
              <option value="All">All Companies</option>
              {existingCompanies.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, category, mg..."
              className="input input-bordered input-sm w-full sm:w-64 bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-lg"
            />
          </div>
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

      {/* Shop Employees (No Login Needed) */}
      <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold text-[#2F1C6A]">
              Shop Employees ({employees.length})
            </h2>
            <p className="text-xs text-[#6B7280]">
              Add employees by name (no login/password needed) to select them on POS bills
            </p>
          </div>
          <form onSubmit={handleAddEmployee} className="flex flex-wrap items-center gap-2">
            <label
              title="Upload Employee Photo"
              className="inline-flex items-center gap-1.5 cursor-pointer bg-[#F4F5FF] hover:bg-[#E5E7FB] border border-[#E5E7FB] rounded-lg px-2 py-1 text-xs font-medium text-[#2F1C6A]"
            >
              <AvatarCircle name={empName || 'E'} image={empImage} size="xs" />
              <span>Photo</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleEmpFileChange}
                className="hidden"
              />
            </label>
            <input
              type="text"
              required
              value={empName}
              onChange={(e) => setEmpName(e.target.value)}
              placeholder="Employee Name"
              className="input input-bordered input-sm w-full sm:w-auto bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-lg"
            />
            <input
              type="text"
              value={empPhone}
              onChange={(e) => setEmpPhone(e.target.value)}
              placeholder="Phone (optional)"
              className="input input-bordered input-sm w-full sm:w-auto bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-lg"
            />
            <button
              type="submit"
              disabled={addingEmp}
              className="btn btn-sm bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-lg"
            >
              {editingEmpId ? <FaEdit size={11} /> : <FaPlus size={11} />}
              {addingEmp ? 'Saving...' : editingEmpId ? 'Update' : 'Add Employee'}
            </button>
            {editingEmpId && (
              <button
                type="button"
                onClick={handleCancelEditEmp}
                className="btn btn-sm btn-ghost text-[#6B7280]"
              >
                Cancel
              </button>
            )}
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead className="text-[#2F1C6A] bg-[#F6F7FE]">
              <tr>
                <th>Employee Name</th>
                <th>Phone</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {employees.length === 0 ? (
                <tr>
                  <td colSpan={3} className="text-center text-[#6B7280] py-5">
                    No shop employees added yet. Add your 3 employees above.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp._id}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <AvatarCircle name={emp.name} image={emp.image} size="sm" />
                        <span className="font-semibold text-[#1D1E20]">{emp.name}</span>
                      </div>
                    </td>
                    <td className="text-xs text-[#6B7280]">{emp.phone || '-'}</td>
                    <td className="text-right space-x-1">
                      <button
                        type="button"
                        onClick={() => handleStartEditEmp(emp)}
                        className="btn btn-ghost btn-xs text-[#673DE6] hover:bg-[#F4F5FF]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveShopEmployee(emp)}
                        className="btn btn-ghost btn-xs text-red-600 hover:bg-red-50"
                      >
                        Remove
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
        <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-5 shadow-sm">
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
                          <div className="flex items-center gap-2.5">
                            <AvatarCircle name={u.name} image={u.image} size="sm" />
                            <div>
                              <div className="font-semibold text-[#1D1E20]">{u.name}</div>
                              <div className="text-xs text-[#6B7280]">{u.email}</div>
                            </div>
                          </div>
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

        <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <h2 className="text-lg font-bold text-[#2F1C6A]">All Shop POS Invoices</h2>
            <select
              value={selectedCashier}
              onChange={(e) => setSelectedCashier(e.target.value)}
              className="select select-bordered select-sm bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-lg sm:w-44"
            >
              <option value="All">All Employees</option>
              {employees.map((emp) => (
                <option key={emp._id} value={emp._id}>
                  {emp.name} (Employee)
                </option>
              ))}
              {users.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name} ({u.role || 'user'})
                </option>
              ))}
            </select>
          </div>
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
                {sales.filter((s) => selectedCashier === 'All' || s.cashierId === selectedCashier)
                  .length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center text-[#6B7280] py-6">
                      No sales recorded for this selection.
                    </td>
                  </tr>
                ) : (
                  sales
                    .filter((s) => selectedCashier === 'All' || s.cashierId === selectedCashier)
                    .map((sale) => (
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
