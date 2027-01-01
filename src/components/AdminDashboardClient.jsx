'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  FaBars,
  FaBolt,
  FaBoxOpen,
  FaCamera,
  FaCapsules,
  FaCashRegister,
  FaClock,
  FaComments,
  FaEdit,
  FaExclamationTriangle,
  FaFileInvoiceDollar,
  FaPaperPlane,
  FaPlus,
  FaReceipt,
  FaSearch,
  FaTachometerAlt,
  FaTimes,
  FaTruck,
  FaUsers,
  FaUserShield,
  FaUserTie,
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
import { getAllChatThreads, sendChatMessage } from '@/actions/server/chat';
import { searchProducts } from '@/actions/server/product';
import { updateHomeDeliveryOrderStatus } from '@/actions/server/order';
import { recordDuePayment } from '@/actions/server/sale';
import { matchesBilingual } from '@/lib/banglaSearch';
import AdminSalesCharts from '@/components/AdminSalesCharts';
import HalkhataSection from '@/components/HalkhataSection';
import PrescriptionAdminSection from '@/components/PrescriptionAdminSection';
import AvatarCircle from '@/components/ui/AvatarCircle';
import { useToast } from '@/components/ui/ToastProvider';
import { compressImageToDataUrl } from '@/lib/compressImage';
import {
  formatExpiryMonth,
  getExpiryEndDate,
  normalizeExpiryMonth,
} from '@/lib/expiryFormat';

const EMPTY_FORM = {
  name: '',
  companyName: '',
  genericName: '',
  category: 'Tablet',
  mg: '',
  unit: 'Pcs',
  price: '',
  packSize: '1',
  boxPrice: '',
  stock: '',
  batchNo: '',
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

const DEFAULT_COMPANIES = [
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

const AdminDashboardClient = ({
  user,
  initialMedicines = [],
  initialTotalMedicines,
  initialLowStockCount,
  initialExpiringCount,
  initialSales = [],
  initialUsers = [],
  initialEmployees = [],
  initialOrders = [],
  initialChats = [],
  initialLedgers = [],
  initialPrescriptions = [],
}) => {
  const toast = useToast();
  const { update: updateSession } = useSession();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeNav, setActiveNav] = useState('overview');
  const [clockText, setClockText] = useState('');
  const [greeting, setGreeting] = useState('Welcome');

  const [adminImage, setAdminImage] = useState(user.image || '');
  const [medicines, setMedicines] = useState(initialMedicines);
  const [sales, setSales] = useState(initialSales);
  const [dueSearch, setDueSearch] = useState('');
  const [dueFilter, setDueFilter] = useState('all');
  const [duePayInputs, setDuePayInputs] = useState({});
  const [collectingDueId, setCollectingDueId] = useState('');
  const [users, setUsers] = useState(initialUsers);
  const [employees, setEmployees] = useState(initialEmployees);
  const [orders, setOrders] = useState(initialOrders);
  const [chatThreads, setChatThreads] = useState(initialChats);
  const [activeChatKey, setActiveChatKey] = useState(initialChats[0]?.sessionKey || '');
  const [adminReply, setAdminReply] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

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
  const [expiryTab, setExpiryTab] = useState('all');
  const [customCompanies, setCustomCompanies] = useState([]);
  const [addingCompany, setAddingCompany] = useState(false);
  const [newCompany, setNewCompany] = useState('');
  const [customCategories, setCustomCategories] = useState([]);
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [showTopSearchResults, setShowTopSearchResults] = useState(false);
  const topSearchRef = useRef(null);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClockText(
        now.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
      const hr = now.getHours();
      setGreeting(hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening');
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        topSearchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    let active = true;
    const pollChats = async () => {
      const threads = await getAllChatThreads();
      if (!active || !Array.isArray(threads)) return;
      setChatThreads(threads);
      setActiveChatKey((prev) => prev || threads[0]?.sessionKey || '');
    };
    const interval = setInterval(pollChats, 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const totalRevenue = sales.reduce((sum, s) => sum + Number(s.total ?? 0), 0);
  const { totalPaidAmount, totalDueAmount, dueInvoicesCount } = useMemo(() => {
    let paid = 0;
    let due = 0;
    let dueCount = 0;
    for (const s of sales) {
      const t = Number(s.total ?? 0);
      const p = s.paidAmount !== undefined ? Number(s.paidAmount) : t;
      const d = Math.max(0, t - p);
      paid += p;
      due += d;
      if (d > 0) dueCount += 1;
    }
    return { totalPaidAmount: paid, totalDueAmount: due, dueInvoicesCount: dueCount };
  }, [sales]);

  const filteredDueSales = useMemo(() => {
    return sales.filter((s) => {
      const t = Number(s.total ?? 0);
      const p = s.paidAmount !== undefined ? Number(s.paidAmount) : t;
      const d = Math.max(0, t - p);
      if (dueFilter === 'due' && d <= 0) return false;
      if (dueFilter === 'paid' && d > 0) return false;
      return matchesBilingual(dueSearch, s.customerName, s.customerPhone, s.invoiceNo);
    });
  }, [sales, dueSearch, dueFilter]);

  const handleCollectDue = async (sale, customAmount) => {
    const total = Number(sale.total ?? 0);
    const paid = sale.paidAmount !== undefined ? Number(sale.paidAmount) : total;
    const due = Math.max(0, total - paid);
    const amount = customAmount ?? Number(duePayInputs[sale._id] ?? due);
    if (!amount || amount <= 0) {
      toast.error('Invalid amount', 'Enter a valid payment amount.');
      return;
    }
    setCollectingDueId(sale._id);
    const res = await recordDuePayment(sale._id, amount);
    setCollectingDueId('');
    if (!res.ok) {
      toast.error('Payment failed', res.message);
      return;
    }
    setSales((prev) => prev.map((s) => (s._id === sale._id ? res.sale : s)));
    setDuePayInputs((prev) => ({ ...prev, [sale._id]: '' }));
    toast.success('টাকা জমা হয়েছে!', res.message);
  };
  const todaySales = useMemo(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    return sales
      .filter((s) => s.createdAt && new Date(s.createdAt).toISOString().slice(0, 10) === todayKey)
      .reduce((sum, s) => sum + Number(s.total ?? 0), 0);
  }, [sales]);

  const lowStockCount = medicines.filter((m) => Number(m.stock ?? 0) <= 10).length;
  const expiringCount = useMemo(() => {
    const threshold = new Date();
    threshold.setDate(threshold.getDate() + 30);
    return medicines.filter((m) => m.expiryDate && new Date(m.expiryDate) <= threshold).length;
  }, [medicines]);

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

  const companySuggestions = useMemo(
    () =>
      Array.from(
        new Set([...existingCompanies, ...customCompanies, ...DEFAULT_COMPANIES])
      ).sort(),
    [existingCompanies, customCompanies]
  );

  const [searchedMedicines, setSearchedMedicines] = useState(null);
  const searchReqIdRef = useRef(0);

  useEffect(() => {
    const q = search.trim();
    if (!q && selectedCompany === 'All') {
      const resetTimer = setTimeout(() => setSearchedMedicines(null), 0);
      return () => clearTimeout(resetTimer);
    }
    const currentReq = ++searchReqIdRef.current;
    const timer = setTimeout(async () => {
      const res = await searchProducts({
        q,
        company: selectedCompany,
        skip: 0,
        limit: 100,
      });
      if (currentReq === searchReqIdRef.current && res?.ok) {
        setSearchedMedicines(res.items || []);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [search, selectedCompany]);

  const filteredMedicines = useMemo(() => {
    if (searchedMedicines !== null) return searchedMedicines;
    return medicines;
  }, [medicines, searchedMedicines]);

  const { expiredMedicines, expiringSoonMedicines } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const soonLimit = new Date(today);
    soonLimit.setDate(today.getDate() + 30);

    const expired = [];
    const soon = [];

    medicines.forEach((m) => {
      if (!m.expiryDate) return;
      const exp = new Date(m.expiryDate);
      if (Number.isNaN(exp.getTime())) return;
      exp.setHours(0, 0, 0, 0);
      if (exp < today) {
        expired.push({ ...m, expiryStatus: 'expired' });
      } else if (exp <= soonLimit) {
        soon.push({ ...m, expiryStatus: 'soon' });
      }
    });

    return { expiredMedicines: expired, expiringSoonMedicines: soon };
  }, [medicines]);

  const expiryAlerts = useMemo(() => {
    if (expiryTab === 'expired') return expiredMedicines;
    if (expiryTab === 'soon') return expiringSoonMedicines;
    return [...expiredMedicines, ...expiringSoonMedicines];
  }, [expiryTab, expiredMedicines, expiringSoonMedicines]);

  const jumpTo = (id, navKey) => {
    setActiveNav(navKey);
    setSidebarOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleAddCustomCompany = () => {
    const clean = newCompany.trim();
    if (!clean) return;
    setCustomCompanies((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setForm((prev) => ({ ...prev, companyName: clean }));
    setNewCompany('');
    setAddingCompany(false);
  };

  const handleAddCustomCategory = () => {
    const clean = newCategory.trim();
    if (!clean) return;
    setCustomCategories((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setForm((prev) => ({ ...prev, category: clean }));
    setNewCategory('');
    setAddingCategory(false);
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
      packSize: String(med.packSize ?? '1'),
      boxPrice: med.boxPrice ? String(med.boxPrice) : '',
      stock: String(med.stock ?? ''),
      batchNo: med.batchNo || '',
      expiryDate: normalizeExpiryMonth(med.expiryDate || ''),
    });
    setStatusMsg(`Editing "${med.name || med.title}"`);
    jumpTo('sec-add-medicine', 'add-medicine');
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

  const handleOrderStatusChange = async (orderId, nextStatus) => {
    const paymentStatus =
      nextStatus === 'Confirmed' || nextStatus === 'Delivered' ? 'Verified' : undefined;
    const res = await updateHomeDeliveryOrderStatus(orderId, nextStatus, paymentStatus);
    if (!res.ok) {
      toast.error('Order update failed', res.message);
      return;
    }
    setOrders((prev) =>
      prev.map((o) =>
        o._id === orderId
          ? { ...o, status: res.status, paymentStatus: res.paymentStatus || o.paymentStatus }
          : o
      )
    );
    toast.success('Order updated', `Status changed to ${nextStatus}`);
  };

  const handleSendAdminReply = async (e) => {
    e.preventDefault();
    if (!activeChatKey || !adminReply.trim()) return;
    setSendingReply(true);
    const res = await sendChatMessage({
      sessionKey: activeChatKey,
      senderName: user.name,
      message: adminReply,
      isAdminReply: true,
    });
    setSendingReply(false);
    if (!res.ok) {
      toast.error('Reply failed', res.message);
      return;
    }
    setChatThreads((prev) =>
      prev.map((t) =>
        t.sessionKey === activeChatKey
          ? { ...t, messages: [...t.messages, res.chat], lastMessageAt: res.chat.createdAt }
          : t
      )
    );
    setAdminReply('');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('oyon-chat-replied'));
    }
  };

  const kpiCards = [
    {
      label: "TODAY'S SALES",
      value: `৳${todaySales.toFixed(0)}`,
      icon: FaFileInvoiceDollar,
      gradient: 'from-[#4C2AC2] to-[#2F1C6A]',
    },
    {
      label: 'TOTAL SHOP SALES',
      value: `৳${totalRevenue.toFixed(0)}`,
      icon: FaCashRegister,
      gradient: 'from-[#1D4ED8] to-[#1E3A8A]',
    },
    {
      label: 'TOTAL MEDICINES',
      value: (initialTotalMedicines ?? medicines.length).toLocaleString(),
      icon: FaCapsules,
      gradient: 'from-[#0D9488] to-[#115E59]',
    },
    {
      label: 'LOW STOCK ITEMS',
      value: (initialLowStockCount ?? lowStockCount).toLocaleString(),
      icon: FaExclamationTriangle,
      gradient: 'from-[#C2410C] to-[#7C2D12]',
    },
    {
      label: 'EXPIRING / EXPIRED',
      value: (initialExpiringCount ?? expiringCount).toLocaleString(),
      icon: FaClock,
      gradient: 'from-[#BE123C] to-[#881337]',
    },
    {
      label: 'TOTAL INVOICES',
      value: sales.length,
      icon: FaReceipt,
      gradient: 'from-[#6D28D9] to-[#4C1D95]',
    },
    {
      label: 'CUSTOMER DUE (বাকি)',
      value: `৳${totalDueAmount.toFixed(0)}`,
      icon: FaExclamationTriangle,
      gradient: 'from-[#B45309] to-[#78350F]',
    },
    {
      label: 'SHOP EMPLOYEES',
      value: employees.length,
      icon: FaUserTie,
      gradient: 'from-[#0284C7] to-[#075985]',
    },
    {
      label: 'REGISTERED USERS',
      value: users.length,
      icon: FaUsers,
      gradient: 'from-[#4338CA] to-[#312E81]',
    },
  ];

  const navLinks = [
    { key: 'overview', label: 'Main Dashboard', target: 'sec-overview', icon: FaTachometerAlt },
    { key: 'add-medicine', label: 'Add Medicine', target: 'sec-add-medicine', icon: FaBoxOpen },
    { key: 'stocks', label: 'Product Stocks', target: 'sec-stocks', icon: FaCapsules },
    { key: 'expired', label: 'Expired & Expiring', target: 'sec-expired', icon: FaClock },
    { key: 'employees', label: 'Shop Employees', target: 'sec-employees', icon: FaUserTie },
    { key: 'orders', label: 'Home Delivery Orders', target: 'sec-orders', icon: FaTruck },
    { key: 'prescriptions', label: 'Prescription Orders', target: 'sec-prescriptions', icon: FaBoxOpen },
    { key: 'chats', label: 'Customer Live Chat', target: 'sec-chats', icon: FaComments },
    { key: 'invoices', label: 'Sold Invoices', target: 'sec-invoices', icon: FaReceipt },
    { key: 'dues', label: 'Due & Paid হিসাব', target: 'sec-dues', icon: FaFileInvoiceDollar },
    { key: 'halkhata', label: 'Cutomer (বাকি হিসাব)', target: 'sec-halkhata', icon: FaReceipt },
    { key: 'users', label: 'User Management', target: 'sec-users', icon: FaUserShield },
  ];

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#0E0C1D] text-white flex relative">

      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/60 z-30 lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-64 bg-[#131129] border-r border-white/10 flex flex-col justify-between transition-transform duration-200 shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-4 space-y-4 overflow-y-auto">
          <div className="flex items-center justify-between lg:hidden">
            <span className="font-bold text-sm text-white">Navigation</span>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="btn btn-ghost btn-xs text-white"
            >
              <FaTimes size={14} />
            </button>
          </div>

          <div className="rounded-2xl bg-[#1C1838] border border-white/10 p-3.5">
            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                <AvatarCircle
                  name={user.name}
                  image={adminImage}
                  size="md"
                  className="border border-white/30"
                />
                <label
                  title="Change Admin Photo"
                  className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#673DE6] text-white flex items-center justify-center shadow cursor-pointer hover:bg-[#8C85FF]"
                >
                  <FaCamera size={9} />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAdminPhotoChange}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">{user.name}</p>
                <p className="text-[11px] text-emerald-400 font-medium">Owner • Online</p>
              </div>
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[10px] font-bold">
              <span className="px-2 py-0.5 rounded bg-amber-400 text-[#131129]">
                {user.shopName || 'Oyon Pharmacy'}
              </span>
              <span className="px-2 py-0.5 rounded bg-[#673DE6] text-white uppercase">Admin</span>
            </div>
          </div>

          <Link
            href="/pos"
            className="btn btn-sm w-full bg-amber-400 hover:bg-amber-300 text-[#131129] border-none rounded-xl font-bold"
          >
            <FaCashRegister size={13} />
            Sell / POS Billing
          </Link>

          <nav className="space-y-1">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => jumpTo(item.target, item.key)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors text-left ${
                    isActive
                      ? 'bg-[#673DE6] text-white shadow-sm'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon size={14} className={isActive ? 'text-white' : 'text-[#8C85FF]'} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 text-[11px] text-white/50">
          Oyon Pharmacy POS • v2.0
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">

        <div className="sticky top-0 z-20 bg-[#171430]/95 backdrop-blur border-b border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="btn btn-sm btn-ghost text-white lg:hidden px-2"
              aria-label="Open menu"
            >
              <FaBars size={16} />
            </button>
            <Link
              href="/pos"
              className="btn btn-sm bg-amber-400 hover:bg-amber-300 text-[#131129] border-none rounded-lg font-bold px-4"
            >
              <FaCashRegister size={13} />
              Sell
            </Link>
          </div>

          <div className="flex items-center gap-3 flex-1 max-w-md relative">
            <div className="relative w-full">
              <FaSearch
                size={12}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-white/50"
              />
              <input
                ref={topSearchRef}
                type="text"
                value={search}
                onFocus={() => setShowTopSearchResults(true)}
                onBlur={() => setTimeout(() => setShowTopSearchResults(false), 180)}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setShowTopSearchResults(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && search.trim()) {
                    setShowTopSearchResults(false);
                    jumpTo('sec-stocks', 'stocks');
                  }
                }}
                placeholder="Search medicine, company, mg..."
                className="input input-sm w-full bg-white/10 border-white/15 text-white placeholder:text-white/50 pl-8 pr-14 rounded-lg focus:border-[#8C85FF] focus:outline-none"
              />
              <span className="hidden sm:inline-block absolute right-2 top-1/2 -translate-y-1/2 text-[10px] bg-white/10 text-white/70 px-1.5 py-0.5 rounded">
                Ctrl K
              </span>
            </div>

            {showTopSearchResults && search.trim() && (
              <div className="absolute left-0 right-0 top-full mt-2 bg-[#17142B] border border-white/15 rounded-2xl shadow-2xl overflow-hidden z-50">
                <div className="px-3.5 py-2 border-b border-white/10 flex items-center justify-between text-[11px] text-white/70">
                  <span>Found {filteredMedicines.length.toLocaleString()} medicine(s)</span>
                  <button
                    type="button"
                    onMouseDown={() => {
                      setShowTopSearchResults(false);
                      jumpTo('sec-stocks', 'stocks');
                    }}
                    className="text-[#A5B4FC] hover:underline font-semibold"
                  >
                    View in Stock Table →
                  </button>
                </div>
                {filteredMedicines.length === 0 ? (
                  <p className="px-4 py-4 text-xs text-white/55 text-center">
                    No matching medicine found.
                  </p>
                ) : (
                  <div className="max-h-64 overflow-y-auto divide-y divide-white/10">
                    {filteredMedicines.slice(0, 8).map((med) => (
                      <button
                        key={med._id}
                        type="button"
                        onMouseDown={() => {
                          setShowTopSearchResults(false);
                          jumpTo('sec-stocks', 'stocks');
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-white/10 flex items-center justify-between gap-2 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">
                            {med.name || med.title} {med.mg ? `(${med.mg})` : ''}
                          </p>
                          <p className="text-[11px] text-white/60 truncate">
                            {[med.companyName, med.genericName, med.category]
                              .filter(Boolean)
                              .join(' • ')}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs font-bold text-[#A5B4FC]">
                            ৳{Number(med.price ?? 0)}
                          </p>
                          <p className="text-[10px] text-emerald-300">
                            Stock: {med.stock ?? 0}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-xs font-mono font-bold bg-[#1F1B3E] border border-white/10 px-3 py-1.5 rounded-lg text-amber-300">
              {clockText || '--:--:--'}
            </span>
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-3 py-1.5 rounded-lg">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Live Data
            </span>
          </div>
        </div>

        <div className="p-4 md:p-6 space-y-6 max-w-[1440px] w-full mx-auto">

          <div
            id="sec-overview"
            className="animate-card rounded-2xl bg-gradient-to-r from-[#1D1842] via-[#271F57] to-[#1D1842] border border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg"
          >
            <div className="flex items-center gap-3.5">
              <span className="w-11 h-11 rounded-2xl bg-amber-400 text-[#131129] flex items-center justify-center shadow shrink-0">
                <FaBolt size={18} />
              </span>
              <div>
                <h1 className="text-xl md:text-2xl font-bold text-white">
                  {greeting}, {user.shopName || 'Oyon Pharmacy'}
                </h1>
                <p className="text-xs text-white/70">
                  Here&apos;s how your pharmacy inventory and POS sales are performing today.
                </p>
              </div>
            </div>
            <Link
              href="/pos"
              className="btn btn-sm bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-xl px-4 shrink-0"
            >
              Open POS Terminal
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {kpiCards.map((card, idx) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  style={{ animationDelay: `${idx * 65}ms` }}
                  className={`animate-card rounded-2xl bg-gradient-to-br ${card.gradient} p-4 border border-white/10 shadow-md flex items-center justify-between hover:-translate-y-1 transition-transform duration-300`}
                >
                  <div>
                    <p className="text-[11px] font-semibold tracking-wider text-white/80 uppercase">
                      {card.label}
                    </p>
                    <p className="text-2xl font-extrabold text-white mt-1">{card.value}</p>
                  </div>
                  <span className="w-11 h-11 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0">
                    <Icon size={18} />
                  </span>
                </div>
              );
            })}
          </div>

          <AdminSalesCharts sales={sales} users={users} employees={employees} />

          <div
            id="sec-add-medicine"
            className="animate-card bg-[#17142B]/95 backdrop-blur-sm text-white rounded-2xl border border-white/10 p-6 shadow-xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-[#673DE6]/25 text-[#A5B4FC] flex items-center justify-center">
                  {editingId ? <FaEdit size={15} /> : <FaBoxOpen size={15} />}
                </span>
                <h2 className="text-lg font-bold text-white">
                  {editingId ? 'Edit Medicine Product' : 'Add New Medicine Product'}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {!editingId && (
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-white/80 cursor-pointer select-none">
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
                    className="btn btn-sm btn-ghost text-white/60 hover:text-white"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </div>

            {statusMsg && (
              <div className="rounded-xl bg-[#673DE6]/20 border border-[#8C85FF]/30 text-[#C4B5FD] px-4 py-2.5 text-sm mb-4">
                {statusMsg}
              </div>
            )}

            <form
              onSubmit={handleSubmitMedicine}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5"
            >
              <input
                type="text"
                name="name"
                required
                value={form.name}
                onChange={handleChange}
                placeholder="Medicine Name (e.g. Napa)"
                className="input input-bordered bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none rounded-xl"
              />
              {addingCompany ? (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newCompany}
                    onChange={(e) => setNewCompany(e.target.value)}
                    placeholder="New Company (e.g. Acme)"
                    className="input input-bordered w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none rounded-xl"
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
                    className="btn btn-ghost rounded-xl px-2 text-white/60"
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
                    className="select select-bordered w-full bg-[#0E0C1D] border-white/15 text-white focus:border-[#8C85FF] focus:outline-none rounded-xl"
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
                    className="btn bg-[#673DE6]/20 hover:bg-[#673DE6] text-[#C4B5FD] hover:text-white border border-white/15 rounded-xl px-3 shrink-0 font-semibold"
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
                className="input input-bordered bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none rounded-xl"
              />
              {addingCategory ? (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="New Category (e.g. Cream)"
                    className="input input-bordered w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none rounded-xl"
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
                    className="btn btn-ghost rounded-xl px-2 text-white/60"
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
                    className="select select-bordered w-full bg-[#0E0C1D] border-white/15 text-white focus:border-[#8C85FF] focus:outline-none rounded-xl"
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
                    className="btn bg-[#673DE6]/20 hover:bg-[#673DE6] text-[#C4B5FD] hover:text-white border border-white/15 rounded-xl px-3 shrink-0 font-semibold"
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
                className="input input-bordered bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none rounded-xl"
              />
              <input
                type="number"
                name="price"
                required
                min={0}
                step="0.01"
                value={form.price}
                onChange={handleChange}
                placeholder="Single Piece Price (৳)"
                className="input input-bordered bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none rounded-xl"
              />
              <input
                type="number"
                name="packSize"
                min={1}
                value={form.packSize}
                onChange={handleChange}
                placeholder="Pack Size (1 বক্সে পিস)"
                className="input input-bordered bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none rounded-xl"
              />
              <div className="space-y-1">
                <input
                  type="number"
                  name="boxPrice"
                  min={0}
                  step="0.01"
                  value={form.boxPrice}
                  onChange={handleChange}
                  placeholder="Box / Net Price (৳)"
                  className="input input-bordered w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none rounded-xl"
                />
                {Number(form.boxPrice) > 0 && Number(form.packSize) > 1 && (
                  <p className="text-[10px] text-emerald-300 px-1 font-semibold">
                    ১ পিস কেনা দাম: ৳{(Number(form.boxPrice) / Number(form.packSize)).toFixed(2)}
                  </p>
                )}
              </div>
              <input
                type="number"
                name="stock"
                required
                min={0}
                value={form.stock}
                onChange={handleChange}
                placeholder="Stock Quantity"
                className="input input-bordered bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none rounded-xl"
              />
              <input
                type="text"
                name="unit"
                value={form.unit}
                onChange={handleChange}
                placeholder="Unit (Pcs, Box, Strip)"
                className="input input-bordered bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none rounded-xl"
              />
              <input
                type="text"
                name="batchNo"
                value={form.batchNo}
                onChange={handleChange}
                placeholder="Batch No (e.g. B-2026-01)"
                className="input input-bordered bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none rounded-xl"
              />
              <input
                type="month"
                name="expiryDate"
                value={normalizeExpiryMonth(form.expiryDate)}
                onChange={handleChange}
                className="input input-bordered bg-[#0E0C1D] border-white/15 text-white focus:border-[#8C85FF] focus:outline-none rounded-xl"
              />
              <button
                type="submit"
                disabled={saving}
                className="btn bg-gradient-to-r from-[#5025D1] to-[#673DE6] hover:from-[#673DE6] hover:to-[#8C85FF] text-white border-none rounded-xl font-semibold shadow-md"
              >
                {editingId ? <FaEdit size={13} /> : <FaPlus size={13} />}
                {saving ? 'Saving...' : editingId ? 'Update Medicine' : 'Add Medicine'}
              </button>
            </form>
          </div>

          <div
            id="sec-stocks"
            className="animate-card bg-[#17142B]/95 backdrop-blur-sm text-white rounded-2xl border border-white/10 p-5 shadow-xl"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h2 className="text-lg font-bold text-white">
                Stock &amp; Medicine Management ({filteredMedicines.length})
              </h2>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <select
                  value={selectedCompany}
                  onChange={(e) => setSelectedCompany(e.target.value)}
                  className="select select-bordered select-sm bg-[#0E0C1D] border-white/15 text-white focus:border-[#8C85FF] focus:outline-none rounded-lg sm:w-44"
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
                  className="input input-bordered input-sm w-full sm:w-64 bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none rounded-lg"
                />
              </div>
            </div>

            <div className="overflow-x-auto max-h-[420px]">
              <table className="table table-sm text-white/90">
                <thead className="text-white/80 bg-[#1F1B38]">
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
                      <td colSpan={7} className="text-center text-white/50 py-8">
                        No medicines found.
                      </td>
                    </tr>
                  ) : (
                    filteredMedicines.slice(0, 100).map((med) => (
                      <tr key={med._id} className="border-white/10 hover:bg-white/5">
                        <td>
                          <div className="font-semibold text-white">
                            {med.name || med.title}
                          </div>
                          <div className="text-xs text-white/55">{med.genericName || '-'}</div>
                        </td>
                        <td className="text-sm text-white/75">{med.companyName || '-'}</td>
                        <td>
                          <span className="badge badge-sm bg-[#673DE6]/30 text-[#C4B5FD] border-none mr-1">
                            {med.category || 'Tablet'}
                          </span>
                          {med.mg && <span className="text-xs text-white/60">{med.mg}</span>}
                        </td>
                        <td className="font-semibold text-[#A5B4FC]">৳{Number(med.price ?? 0)}</td>
                        <td>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleStockStep(med, -1)}
                              className="btn btn-xs bg-[#0E0C1D] text-white border-white/15 hover:border-[#8C85FF]"
                            >
                              -
                            </button>
                            <span
                              className={`badge badge-sm font-semibold min-w-[3rem] justify-center border-none ${
                                Number(med.stock ?? 0) <= 10
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-emerald-500/20 text-emerald-300'
                              }`}
                            >
                              {med.stock ?? 0}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleStockStep(med, 10)}
                              title="Add 10 to stock"
                              className="btn btn-xs bg-[#0E0C1D] text-white border-white/15 hover:border-[#8C85FF]"
                            >
                              +10
                            </button>
                          </div>
                        </td>
                        <td className="text-xs">
                          {med.batchNo && (
                            <div className="text-[10px] text-[#C4B5FD] font-semibold mb-0.5">
                              Batch: {med.batchNo}
                            </div>
                          )}
                          {med.expiryDate ? (
                            (() => {
                              const today = new Date();
                              today.setHours(0, 0, 0, 0);
                              const exp = getExpiryEndDate(med.expiryDate);
                              const label = formatExpiryMonth(med.expiryDate);
                              const soon = new Date(today);
                              soon.setDate(today.getDate() + 30);
                              if (exp && exp < today) {
                                return (
                                  <span className="badge badge-xs bg-rose-500/20 text-rose-300 border-none font-semibold">
                                    Expired ({label})
                                  </span>
                                );
                              }
                              if (exp && exp <= soon) {
                                return (
                                  <span className="badge badge-xs bg-amber-500/20 text-amber-300 border-none font-semibold">
                                    Soon ({label})
                                  </span>
                                );
                              }
                              return <span className="text-white/65">{label}</span>;
                            })()
                          ) : (
                            <span className="text-white/45">-</span>
                          )}
                        </td>
                        <td className="text-right space-x-1 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(med)}
                            className="btn btn-ghost btn-xs text-[#A5B4FC] hover:bg-white/10"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMedicine(med._id)}
                            className="btn btn-ghost btn-xs text-rose-400 hover:bg-rose-500/15"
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

          <div
            id="sec-expired"
            className="animate-card bg-[#17142B]/95 backdrop-blur-sm text-white rounded-2xl border border-rose-500/30 p-5 shadow-xl"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-300 flex items-center justify-center">
                  <FaClock size={16} />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Expired &amp; Expiring Medicines ({expiredMedicines.length + expiringSoonMedicines.length})
                  </h2>
                  <p className="text-xs text-white/60">
                    Automatically separated by Expiry Date — Expired ({expiredMedicines.length}) • Expiring in 30 days ({expiringSoonMedicines.length})
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setExpiryTab('all')}
                  className={`btn btn-xs rounded-lg border-none ${
                    expiryTab === 'all'
                      ? 'bg-[#673DE6] text-white'
                      : 'bg-white/10 text-white/80 hover:bg-white/15'
                  }`}
                >
                  All ({expiredMedicines.length + expiringSoonMedicines.length})
                </button>
                <button
                  type="button"
                  onClick={() => setExpiryTab('expired')}
                  className={`btn btn-xs rounded-lg border-none ${
                    expiryTab === 'expired'
                      ? 'bg-rose-600 text-white'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  Expired ({expiredMedicines.length})
                </button>
                <button
                  type="button"
                  onClick={() => setExpiryTab('soon')}
                  className={`btn btn-xs rounded-lg border-none ${
                    expiryTab === 'soon'
                      ? 'bg-amber-500 text-white'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  Expiring Soon ({expiringSoonMedicines.length})
                </button>
              </div>
            </div>

            <div className="overflow-x-auto max-h-72">
              <table className="table table-sm text-white/90">
                <thead className="text-white/80 bg-[#1F1B38]">
                  <tr>
                    <th>Medicine</th>
                    <th>Company</th>
                    <th>Stock</th>
                    <th>Expiry Date</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {expiryAlerts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center text-white/50 py-6">
                        No expired or expiring medicines right now.
                      </td>
                    </tr>
                  ) : (
                    expiryAlerts.map((med) => (
                      <tr key={`exp-${med._id}`} className="border-white/10 hover:bg-rose-500/10">
                        <td>
                          <div className="font-semibold text-white">
                            {med.name || med.title} {med.mg ? `(${med.mg})` : ''}
                          </div>
                          <div className="text-xs text-white/55">{med.genericName || '-'}</div>
                        </td>
                        <td className="text-xs text-white/75">{med.companyName || '-'}</td>
                        <td className="font-semibold text-white">{med.stock ?? 0}</td>
                        <td className="text-xs font-semibold text-[#A5B4FC]">
                          {med.batchNo ? <div className="text-[10px] text-[#C4B5FD]">Batch: {med.batchNo}</div> : null}
                          {formatExpiryMonth(med.expiryDate)}
                        </td>
                        <td>
                          <span
                            className={`badge badge-sm border-none font-semibold ${
                              med.expiryStatus === 'expired'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {med.expiryStatus === 'expired' ? 'Expired' : 'Expiring Soon'}
                          </span>
                        </td>
                        <td className="text-right space-x-1">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(med)}
                            className="btn btn-ghost btn-xs text-[#A5B4FC] hover:bg-white/10"
                          >
                            Edit Expiry
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMedicine(med._id)}
                            className="btn btn-ghost btn-xs text-rose-400 hover:bg-rose-500/15"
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

          <div
            id="sec-employees"
            className="animate-card bg-[#17142B]/95 backdrop-blur-sm text-white rounded-2xl border border-white/10 p-5 shadow-xl"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Shop Employees ({employees.length})
                </h2>
                <p className="text-xs text-white/60">
                  Add or edit employees by name &amp; photo (no login needed) to select on POS bills
                </p>
              </div>
              <form onSubmit={handleAddEmployee} className="flex flex-wrap items-center gap-2">
                <label
                  title="Upload Employee Photo"
                  className="inline-flex items-center gap-1.5 cursor-pointer bg-[#1F1B38] hover:bg-white/15 border border-white/15 rounded-lg px-2 py-1 text-xs font-medium text-white"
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
                  className="input input-bordered input-sm w-full sm:w-auto bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none rounded-lg"
                />
                <input
                  type="text"
                  value={empPhone}
                  onChange={(e) => setEmpPhone(e.target.value)}
                  placeholder="Phone (optional)"
                  className="input input-bordered input-sm w-full sm:w-auto bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none rounded-lg"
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
                    className="btn btn-sm btn-ghost text-white/60 hover:text-white"
                  >
                    Cancel
                  </button>
                )}
              </form>
            </div>

            <div className="overflow-x-auto">
              <table className="table table-sm text-white/90">
                <thead className="text-white/80 bg-[#1F1B38]">
                  <tr>
                    <th>Employee Name</th>
                    <th>Phone</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="text-center text-white/50 py-5">
                        No shop employees added yet. Add your 3 employees above.
                      </td>
                    </tr>
                  ) : (
                    employees.map((emp) => (
                      <tr key={emp._id} className="border-white/10 hover:bg-white/5">
                        <td>
                          <div className="flex items-center gap-2.5">
                            <AvatarCircle name={emp.name} image={emp.image} size="sm" />
                            <span className="font-semibold text-white">{emp.name}</span>
                          </div>
                        </td>
                        <td className="text-xs text-white/65">{emp.phone || '-'}</td>
                        <td className="text-right space-x-1">
                          <button
                            type="button"
                            onClick={() => handleStartEditEmp(emp)}
                            className="btn btn-ghost btn-xs text-[#A5B4FC] hover:bg-white/10"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveShopEmployee(emp)}
                            className="btn btn-ghost btn-xs text-rose-400 hover:bg-rose-500/15"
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

          <PrescriptionAdminSection initialPrescriptions={initialPrescriptions} />

          <HalkhataSection
            initialLedgers={initialLedgers}
            shopName={user.shopName || 'Oyon Pharmacy'}
          />

          <div
            id="sec-dues"
            className="animate-card bg-[#17142B]/95 backdrop-blur-sm text-white rounded-2xl border border-white/10 p-5 shadow-xl space-y-4"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Customer Due &amp; Paid হিসাব (বাকি ও পরিশোধ)
                </h2>
                <p className="text-xs text-white/60">
                  মোট আদায়: <span className="text-emerald-300 font-semibold">৳{totalPaidAmount.toFixed(2)}</span> •
                  মোট বাকি: <span className="text-amber-300 font-semibold">৳{totalDueAmount.toFixed(2)}</span> ({dueInvoicesCount} টি ইনভয়েস)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={dueSearch}
                  onChange={(e) => setDueSearch(e.target.value)}
                  placeholder="Customer name, phone, invoice..."
                  className="input input-bordered input-sm bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 rounded-lg w-56"
                />
                <div className="flex gap-1">
                  {[
                    { key: 'all', label: 'All' },
                    { key: 'due', label: `Due (${dueInvoicesCount})` },
                    { key: 'paid', label: 'Paid' },
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setDueFilter(t.key)}
                      className={`btn btn-xs rounded-lg border-none px-3 ${
                        dueFilter === t.key
                          ? 'bg-[#673DE6] text-white'
                          : 'bg-white/10 text-white/80 hover:bg-white/20'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto max-h-80">
              <table className="table table-sm text-white/90">
                <thead className="text-white/80 bg-[#1F1B38]">
                  <tr>
                    <th>Invoice</th>
                    <th>Customer</th>
                    <th>Total</th>
                    <th>Paid</th>
                    <th>Due (বাকি)</th>
                    <th>Status</th>
                    <th className="text-right">Collect Due</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDueSales.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center text-white/50 py-6">
                        কোনো কাস্টমার হিসাব পাওয়া যায়নি।
                      </td>
                    </tr>
                  ) : (
                    filteredDueSales.map((sale) => {
                      const t = Number(sale.total ?? 0);
                      const p = sale.paidAmount !== undefined ? Number(sale.paidAmount) : t;
                      const d = Math.max(0, t - p);
                      const status = d <= 0 ? 'Paid' : p > 0 ? 'Partial' : 'Due';
                      return (
                        <tr key={sale._id} className="border-white/10 hover:bg-white/5">
                          <td className="font-semibold text-[#A5B4FC]">{sale.invoiceNo}</td>
                          <td>
                            <div className="font-medium text-white">
                              {sale.customerName || 'Walk-in Customer'}
                            </div>
                            {sale.customerPhone && (
                              <div className="text-[11px] text-white/55">{sale.customerPhone}</div>
                            )}
                          </td>
                          <td>৳{t.toFixed(2)}</td>
                          <td className="text-emerald-300 font-semibold">৳{p.toFixed(2)}</td>
                          <td className={d > 0 ? 'text-amber-300 font-bold' : 'text-white/45'}>
                            ৳{d.toFixed(2)}
                          </td>
                          <td>
                            <span
                              className={`badge badge-xs border-none font-semibold ${
                                status === 'Paid'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : status === 'Partial'
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : 'bg-rose-500/20 text-rose-300'
                              }`}
                            >
                              {status}
                            </span>
                          </td>
                          <td className="text-right">
                            {d > 0 ? (
                              <div className="flex items-center justify-end gap-1.5">
                                <input
                                  type="number"
                                  min={1}
                                  max={d}
                                  value={duePayInputs[sale._id] ?? ''}
                                  onChange={(e) =>
                                    setDuePayInputs((prev) => ({
                                      ...prev,
                                      [sale._id]: e.target.value,
                                    }))
                                  }
                                  placeholder={d.toFixed(0)}
                                  className="input input-bordered input-xs w-20 text-right bg-[#0E0C1D] border-white/15 text-white rounded-lg"
                                />
                                <button
                                  type="button"
                                  disabled={collectingDueId === sale._id}
                                  onClick={() => handleCollectDue(sale)}
                                  className="btn btn-xs bg-emerald-600 hover:bg-emerald-500 text-white border-none rounded-lg"
                                >
                                  জমা নিন
                                </button>
                                <button
                                  type="button"
                                  disabled={collectingDueId === sale._id}
                                  onClick={() => handleCollectDue(sale, d)}
                                  className="btn btn-xs bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-lg"
                                >
                                  Full
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-emerald-400">পরিশোধিত</span>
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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div
              id="sec-users"
              className="animate-card bg-[#17142B]/95 backdrop-blur-sm text-white rounded-2xl border border-white/10 p-5 shadow-xl"
            >
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-bold text-white">
                  User &amp; Role Management ({users.length})
                </h2>
              </div>
              <div className="overflow-x-auto max-h-72">
                <table className="table table-sm text-white/90">
                  <thead className="text-white/80 bg-[#1F1B38]">
                    <tr>
                      <th>User</th>
                      <th>Role</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="text-center text-white/50 py-6">
                          No users found.
                        </td>
                      </tr>
                    ) : (
                      users.map((u) => {
                        const isSelf = u._id === user.id;
                        const isAdmin = u.role === 'admin';
                        return (
                          <tr key={u._id} className="border-white/10 hover:bg-white/5">
                            <td>
                              <div className="flex items-center gap-2.5">
                                <AvatarCircle name={u.name} image={u.image} size="sm" />
                                <div>
                                  <div className="font-semibold text-white">{u.name}</div>
                                  <div className="text-xs text-white/55">{u.email}</div>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span
                                className={`badge badge-sm border-none font-semibold uppercase ${
                                  isAdmin
                                    ? 'bg-[#673DE6] text-white'
                                    : 'bg-white/10 text-white/80'
                                }`}
                              >
                                {u.role || 'user'}
                              </span>
                            </td>
                            <td className="text-right">
                              {!isSelf ? (
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleRole(u)}
                                    className="btn btn-xs rounded-lg bg-[#673DE6]/25 hover:bg-[#673DE6] text-[#C4B5FD] hover:text-white border-none"
                                  >
                                    {isAdmin ? 'Make User' : 'Make Admin'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveUser(u)}
                                    className="btn btn-xs rounded-lg bg-rose-500/15 hover:bg-rose-500 text-rose-300 hover:text-white border-none"
                                  >
                                    Remove
                                  </button>
                                </div>
                              ) : (
                                <div className="flex justify-end">
                                  <span className="badge badge-sm bg-emerald-500/20 text-emerald-300 border-none font-semibold">
                                    You (Admin)
                                  </span>
                                </div>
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

            <div
              id="sec-invoices"
              className="animate-card bg-[#17142B]/95 backdrop-blur-sm text-white rounded-2xl border border-white/10 p-5 shadow-xl"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                <h2 className="text-lg font-bold text-white">All Shop POS Invoices</h2>
                <select
                  value={selectedCashier}
                  onChange={(e) => setSelectedCashier(e.target.value)}
                  className="select select-bordered select-sm bg-[#0E0C1D] border-white/15 text-white focus:border-[#8C85FF] focus:outline-none rounded-lg sm:w-44"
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
                <table className="table table-sm text-white/90">
                  <thead className="text-white/80 bg-[#1F1B38]">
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
                        <td colSpan={4} className="text-center text-white/50 py-6">
                          No sales recorded for this selection.
                        </td>
                      </tr>
                    ) : (
                      sales
                        .filter((s) => selectedCashier === 'All' || s.cashierId === selectedCashier)
                        .map((sale) => (
                          <tr key={sale._id} className="border-white/10 hover:bg-white/5">
                            <td className="font-semibold text-white">{sale.invoiceNo}</td>
                            <td className="text-xs text-white/75">{sale.cashierName || '-'}</td>
                            <td className="text-xs text-white/60">{sale.customerName}</td>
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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div
              id="sec-orders"
              className="animate-card bg-[#17142B]/95 backdrop-blur-sm text-white rounded-2xl border border-white/10 p-5 shadow-xl"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                    <FaTruck size={14} />
                  </span>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      Home Delivery Orders ({orders.length})
                    </h2>
                    <p className="text-[11px] text-white/60">
                      bKash, Nagad, Upay &amp; Card online orders
                    </p>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto max-h-80">
                <table className="table table-sm text-white/90">
                  <thead className="text-white/80 bg-[#1F1B38]">
                    <tr>
                      <th>Order / Customer</th>
                      <th>Payment</th>
                      <th>Total</th>
                      <th className="text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="text-center text-white/50 py-6">
                          No home delivery orders yet.
                        </td>
                      </tr>
                    ) : (
                      orders.map((ord) => (
                        <tr key={ord._id} className="border-white/10 hover:bg-white/5">
                          <td>
                            <div className="font-bold text-[#A5B4FC]">{ord.orderNo}</div>
                            <div className="text-xs font-semibold text-white">
                              {ord.customerName} ({ord.phone})
                            </div>
                            <div className="text-[11px] text-white/55 truncate max-w-[180px]">
                              {ord.address}
                            </div>
                          </td>
                          <td className="text-xs">
                            <span className="badge badge-xs bg-[#673DE6]/30 text-[#C4B5FD] border-none font-semibold">
                              {ord.paymentMethod}
                            </span>
                            <div className="text-[10px] text-white/60 mt-1">
                              {ord.paymentInfo?.transactionId
                                ? `Trx: ${ord.paymentInfo.transactionId}`
                                : ord.paymentInfo?.cardLast4
                                  ? `${ord.paymentInfo.cardBrand} ****${ord.paymentInfo.cardLast4}`
                                  : '-'}
                            </div>
                          </td>
                          <td className="font-bold text-emerald-300">৳{ord.total}</td>
                          <td className="text-right">
                            <select
                              value={ord.status}
                              onChange={(e) => handleOrderStatusChange(ord._id, e.target.value)}
                              className="select select-bordered select-xs bg-[#0E0C1D] border-white/15 text-white rounded-lg"
                            >
                              <option value="Pending">Pending</option>
                              <option value="Confirmed">Confirmed</option>
                              <option value="Out for Delivery">Out for Delivery</option>
                              <option value="Delivered">Delivered</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div
              id="sec-chats"
              className="animate-card bg-[#17142B]/95 backdrop-blur-sm text-white rounded-2xl border border-white/10 p-5 shadow-xl flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-[#673DE6]/25 text-[#A5B4FC] flex items-center justify-center">
                      <FaComments size={14} />
                    </span>
                    <div>
                      <h2 className="text-lg font-bold text-white">
                        Customer Live Chat ({chatThreads.length})
                      </h2>
                      <p className="text-[11px] text-white/60">
                        Reply directly to customer inquiries
                      </p>
                    </div>
                  </div>
                  {chatThreads.length > 0 && (
                    <select
                      value={activeChatKey}
                      onChange={(e) => setActiveChatKey(e.target.value)}
                      className="select select-bordered select-xs bg-[#0E0C1D] border-white/15 text-white rounded-lg max-w-[160px]"
                    >
                      {chatThreads.map((t) => (
                        <option key={t.sessionKey} value={t.sessionKey}>
                          {t.customerName} {t.customerPhone ? `(${t.customerPhone})` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="h-56 overflow-y-auto bg-[#0E0C1D] border border-white/10 rounded-xl p-3 space-y-2 mb-3">
                  {(() => {
                    const activeThread = chatThreads.find((t) => t.sessionKey === activeChatKey);
                    if (!activeThread) {
                      return (
                        <p className="text-xs text-white/50 text-center py-16">
                          No customer live chat messages yet.
                        </p>
                      );
                    }
                    return (
                      <>
                        <div className="rounded-lg bg-[#1F1B38] border border-white/10 px-3 py-2 text-[11px] text-white/80 flex flex-wrap items-center justify-between gap-2 mb-2">
                          <span>
                            <strong className="text-[#C4B5FD]">Customer:</strong>{' '}
                            {activeThread.customerName}
                            {activeThread.customerPhone ? ` • ${activeThread.customerPhone}` : ''}
                          </span>
                          {activeThread.customerAddress && (
                            <span className="text-white/60">
                              Address: {activeThread.customerAddress}
                            </span>
                          )}
                        </div>
                        {activeThread.messages.length === 0 ? (
                          <p className="text-xs text-white/50 text-center py-10">
                            Customer joined live chat. Send a greeting below!
                          </p>
                        ) : (
                          activeThread.messages.map((m) => {
                            const isAdmin = m.senderRole === 'admin';
                            return (
                              <div
                                key={m._id}
                                className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}
                              >
                                <div
                                  className={`max-w-[85%] rounded-xl px-3 py-1.5 text-xs ${
                                    isAdmin
                                      ? 'bg-[#673DE6] text-white'
                                      : 'bg-[#1F1B38] text-white border border-white/10'
                                  }`}
                                >
                                  <p className="text-[10px] opacity-75 font-semibold">
                                    {isAdmin ? 'You (Admin)' : m.senderName}
                                  </p>
                                  <p>{m.message}</p>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>

              {chatThreads.length > 0 && (
                <form onSubmit={handleSendAdminReply} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={adminReply}
                    onChange={(e) => setAdminReply(e.target.value)}
                    placeholder="Write reply to customer..."
                    className="input input-bordered input-sm flex-1 bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 rounded-xl"
                  />
                  <button
                    type="submit"
                    disabled={sendingReply || !adminReply.trim()}
                    className="btn btn-sm bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-xl"
                  >
                    <FaPaperPlane size={12} />
                    Reply
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboardClient;
