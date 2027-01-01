'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  FaCapsules,
  FaClock,
  FaExclamationTriangle,
  FaPrint,
  FaSearch,
  FaShoppingCart,
  FaTrash,
  FaWarehouse,
} from 'react-icons/fa';
import { adjustMedicineStock, removeFromShopStock } from '@/actions/server/medicine';
import { searchProducts } from '@/actions/server/product';
import { createSale } from '@/actions/server/sale';
import AvatarCircle from '@/components/ui/AvatarCircle';
import CustomerPicker from '@/components/CustomerPicker';
import { useToast } from '@/components/ui/ToastProvider';
import { playAddBeep, playSuccessSound } from '@/lib/posSound';
import { printCustomerInvoice } from '@/lib/printInvoice';
import { formatExpiryMonth, getExpiryEndDate } from '@/lib/expiryFormat';

const StockMedicinesClient = ({
  initialMedicines = [],
  staffList = [],
  ledgerCustomers = [],
  currentUser = null,
  shopName = 'Oyon Pharmacy',
}) => {
  const toast = useToast();
  const [medicines, setMedicines] = useState(initialMedicines);
  const [search, setSearch] = useState('');
  const [selectedCompany, setSelectedCompany] = useState('All');
  const [stockFilter, setStockFilter] = useState('all');

  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [ledgerCustomerId, setLedgerCustomerId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [paidInput, setPaidInput] = useState('');
  const [selectedCashierId, setSelectedCashierId] = useState(
    staffList[0]?._id || currentUser?.id || ''
  );
  const [cashierMenuOpen, setCashierMenuOpen] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [processingSale, setProcessingSale] = useState(false);
  const [lastInvoice, setLastInvoice] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const cashierOptions = useMemo(() => {
    if (staffList.length > 0) return staffList;
    if (currentUser?.id) {
      return [{ _id: currentUser.id, name: currentUser.name, role: currentUser.role }];
    }
    return [];
  }, [staffList, currentUser]);

  const selectedCashier = useMemo(
    () => cashierOptions.find((s) => s._id === selectedCashierId) || currentUser,
    [cashierOptions, selectedCashierId, currentUser]
  );

  const companies = useMemo(() => {
    const set = new Set();
    medicines.forEach((m) => {
      if (m.companyName?.trim()) set.add(m.companyName.trim());
    });
    return ['All', ...Array.from(set).sort()];
  }, [medicines]);

  const stats = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const soon = new Date(today);
    soon.setDate(today.getDate() + 30);

    let totalUnits = 0;
    let lowStock = 0;
    let expiring = 0;

    for (const m of medicines) {
      const s = Number(m.stock ?? 0);
      totalUnits += s;
      if (s <= 10) lowStock += 1;
      if (m.expiryDate) {
        const exp = new Date(m.expiryDate);
        if (!Number.isNaN(exp.getTime()) && exp <= soon) {
          expiring += 1;
        }
      }
    }

    return {
      totalProducts: medicines.length,
      totalUnits,
      lowStock,
      expiring,
    };
  }, [medicines]);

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
        onlyShop: true,
        skip: 0,
        limit: 80,
      });
      if (currentReq === searchReqIdRef.current && res?.ok) {
        setSearchedMedicines(res.items || []);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [search, selectedCompany]);

  const filtered = useMemo(() => {
    const sourceList = searchedMedicines !== null ? searchedMedicines : medicines;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const soon = new Date(today);
    soon.setDate(today.getDate() + 30);

    return sourceList.filter((m) => {
      const stock = Number(m.stock ?? 0);
      if (stockFilter === 'in' && stock <= 0) return false;
      if (stockFilter === 'low' && (stock <= 0 || stock > 10)) return false;
      if (stockFilter === 'out' && stock > 0) return false;
      if (stockFilter === 'expiring') {
        if (!m.expiryDate) return false;
        const exp = new Date(m.expiryDate);
        if (Number.isNaN(exp.getTime()) || exp > soon) return false;
      }
      return true;
    });
  }, [medicines, searchedMedicines, stockFilter]);

  const handleStockStep = async (med, delta) => {
    const nextStock = Math.max(0, Number(med.stock ?? 0) + delta);
    const res = await adjustMedicineStock(med._id, nextStock);
    if (res.ok) {
      setMedicines((prev) =>
        prev.map((m) => (m._id === med._id ? { ...m, stock: res.stock } : m))
      );
    } else {
      toast.error('Stock update failed', res.message);
    }
  };

  const handleDelete = async (id) => {
    const res = await removeFromShopStock(id);
    if (res.ok) {
      setMedicines((prev) => prev.filter((m) => m._id !== id));
      setCart((prev) => prev.filter((c) => c.productId !== id));
      toast.info('স্টক থেকে সরানো হয়েছে', 'ওষুধটি ডাটাবেজে সুরক্ষিত আছে, শুধু শপ স্টক থেকে সরানো হয়েছে।');
    } else {
      toast.error('Remove failed', res.message);
    }
  };

  const addToInvoice = (med) => {
    const availableStock = Number(med.stock ?? 0);
    if (availableStock <= 0) return;

    playAddBeep();
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === med._id);
      if (existing) {
        if (existing.qty >= availableStock) return prev;
        return prev.map((item) =>
          item.productId === med._id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      const packSize = Math.max(1, Number(med.packSize) || 1);
      const piecePrice = Number(med.price ?? 0);
      const boxPrice =
        Number(med.boxPrice) > 0 ? Number(med.boxPrice) : Number((piecePrice * packSize).toFixed(2));
      return [
        ...prev,
        {
          productId: med._id,
          name: med.name,
          price: piecePrice,
          piecePrice,
          boxPrice,
          packSize,
          saleMode: 'piece',
          qty: 0,
          maxStock: availableStock,
          totalPieceStock: availableStock,
        },
      ];
    });
    toast.success('ইনভয়েসে যুক্ত হয়েছে', `${med.name}`);
  };

  const updateCartQty = (productId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const nextQty = item.qty + delta;
          if (nextQty < 0) return null;
          if (nextQty > item.maxStock) return item;
          return { ...item, qty: nextQty };
        })
        .filter(Boolean)
    );
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const toggleSaleMode = (productId, nextMode) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.productId !== productId || item.saleMode === nextMode) return item;
        const packSize = Math.max(1, Number(item.packSize) || 1);
        const totalPieceStock = Number(item.totalPieceStock ?? item.maxStock ?? 0);
        const nextMax = nextMode === 'box' ? Math.floor(totalPieceStock / packSize) : totalPieceStock;
        const nextPrice = nextMode === 'box' ? Number(item.boxPrice ?? item.price * packSize) : Number(item.piecePrice ?? item.price);
        return {
          ...item,
          saleMode: nextMode,
          price: nextPrice,
          maxStock: nextMax,
          qty: Math.min(item.qty, nextMax),
        };
      })
    );
  };

  const setCartQtyValue = (productId, rawValue) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        const parsed = Math.floor(Number(rawValue) || 0);
        const nextQty = Math.min(item.maxStock, Math.max(0, parsed));
        if (parsed > item.maxStock) {
          toast.error('স্টক সীমিত', `${item.name} এর স্টক আছে মাত্র ${item.maxStock} টি।`);
        }
        return { ...item, qty: nextQty };
      })
    );
  };

  const soldItems = cart.filter((item) => Number(item.qty) > 0);

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const discountPercent = Math.min(100, Math.max(0, Number(discount) || 0));
  const cleanDiscount = Number(((subtotal * discountPercent) / 100).toFixed(2));
  const total = Math.max(0, subtotal - cleanDiscount);
  const effectivePaid =
    paidInput === '' ? total : Math.min(total, Math.max(0, Number(paidInput) || 0));
  const dueAmount = Number(Math.max(0, total - effectivePaid).toFixed(2));

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    if (soldItems.length === 0) {
      setConfirmOpen(false);
      toast.error('পরিমাণ দিন', 'অন্তত একটি ওষুধের পরিমাণ ০ এর বেশি দিন।');
      return;
    }
    if (dueAmount > 0 && !customerName.trim()) {
      setConfirmOpen(false);
      toast.error('কাস্টমার দিন', 'বাকি রাখতে কাস্টমারের নাম দিন বা লিস্ট থেকে বাছুন।');
      return;
    }
    setProcessingSale(true);
    const res = await createSale({
      items: soldItems,
      customerName,
      customerPhone,
      ledgerCustomerId,
      discount: cleanDiscount,
      paidAmount: paidInput === '' ? total : effectivePaid,
      paymentMethod,
      cashierId: selectedCashier?._id || currentUser?.id,
      cashierName: selectedCashier?.name || currentUser?.name,
    });
    setProcessingSale(false);

    if (!res.ok) {
      setConfirmOpen(false);
      toast.error('Invoice failed', res.message);
      return;
    }

    playSuccessSound();
    setMedicines((prev) =>
      prev.map((m) => {
        const sold = cart.find((c) => c.productId === m._id);
        return sold ? { ...m, stock: Math.max(0, Number(m.stock ?? 0) - sold.qty) } : m;
      })
    );
    setLastInvoice(res.sale);
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setLedgerCustomerId('');
    setPaidInput('');
    setDiscount(0);
    setConfirmOpen(false);
    toast.success('ইনভয়েস তৈরি হয়েছে!', `Invoice: ${res.sale.invoiceNo}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6 text-white">
      <div className="no-print hostinger-gradient rounded-2xl p-6 text-white shadow-xl border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-card">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
            Admin Only • Shop Stock &amp; Invoice
          </span>
          <h1 className="text-2xl font-bold mt-2">
            Stock Medicines ({medicines.length.toLocaleString()})
          </h1>
          <p className="text-sm text-white/80">
            কার্ড থেকে যেকোনো ওষুধ **`+ Add to Invoice`** চাপলেই ডানপাশের ইনভয়েসে যোগ হবে।
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Link
            href="/product"
            className="btn btn-sm bg-white/15 hover:bg-white/25 text-white border-none rounded-xl"
          >
            + Add from Oushodh
          </Link>
          <Link
            href="/dashboard"
            className="btn btn-sm bg-white text-[#2F1C6A] hover:bg-[#F4F5FF] border-none rounded-xl font-semibold"
          >
            Admin Dashboard
          </Link>
        </div>
      </div>

      <div className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="animate-card rounded-2xl bg-gradient-to-br from-[#0D9488] to-[#115E59] p-4 border border-white/10 shadow-md flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase text-white/80">Stocked Products</p>
            <p className="text-2xl font-extrabold mt-1">{stats.totalProducts}</p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
            <FaCapsules size={17} />
          </span>
        </div>

        <div className="animate-card rounded-2xl bg-gradient-to-br from-[#4C2AC2] to-[#2F1C6A] p-4 border border-white/10 shadow-md flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase text-white/80">Total Units</p>
            <p className="text-2xl font-extrabold mt-1">{stats.totalUnits.toLocaleString()}</p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
            <FaWarehouse size={17} />
          </span>
        </div>

        <div className="animate-card rounded-2xl bg-gradient-to-br from-[#C2410C] to-[#7C2D12] p-4 border border-white/10 shadow-md flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase text-white/80">Low Stock (&le;10)</p>
            <p className="text-2xl font-extrabold mt-1">{stats.lowStock}</p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
            <FaExclamationTriangle size={17} />
          </span>
        </div>

        <div className="animate-card rounded-2xl bg-gradient-to-br from-[#BE123C] to-[#881337] p-4 border border-white/10 shadow-md flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase text-white/80">Expiring / Expired</p>
            <p className="text-2xl font-extrabold mt-1">{stats.expiring}</p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
            <FaClock size={17} />
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print animate-card bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-4 shadow-xl flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <FaSearch
            size={13}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="স্টকের ওষুধ খুঁজুন (নাম, কোম্পানি, জেনেরিক)..."
            className="input input-bordered input-sm w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 pl-9 rounded-xl h-10"
          />
        </div>

        <select
          value={selectedCompany}
          onChange={(e) => setSelectedCompany(e.target.value)}
          className="select select-bordered select-sm bg-[#0E0C1D] border-white/15 text-white rounded-xl h-10 md:w-56"
        >
          {companies.map((c) => (
            <option key={c} value={c}>
              {c === 'All' ? 'সব কোম্পানি (All)' : c}
            </option>
          ))}
        </select>

        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value)}
          className="select select-bordered select-sm bg-[#0E0C1D] border-white/15 text-white rounded-xl h-10 md:w-48"
        >
          <option value="all">সব স্টক ({medicines.length})</option>
          <option value="in">স্টকে আছে</option>
          <option value="low">কম স্টক (&le;10)</option>
          <option value="out">স্টক শেষ (0)</option>
          <option value="expiring">মেয়াদ শেষ / শীঘ্রই</option>
        </select>
      </div>

      {/* Main Grid: Stock Cards (Left 8 cols) + Invoice Panel (Right 4 cols) */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          {filtered.length === 0 ? (
            <div className="bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-12 text-center shadow-xl animate-card">
              <h2 className="text-lg font-bold text-white">কোনো স্টককৃত ওষুধ পাওয়া যায়নি</h2>
              <p className="text-sm text-white/60 mt-1">
                `Medicines` পেজ বা `Admin Dashboard` থেকে ওষুধের দাম ও স্টক সেভ করুন।
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filtered.map((med, idx) => {
                const stock = Number(med.stock ?? 0);
                const isExpired = (() => {
                  if (!med.expiryDate) return false;
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  const exp = getExpiryEndDate(med.expiryDate);
                  return Boolean(exp && exp < today);
                })();

                return (
                  <div
                    key={med._id}
                    style={{ animationDelay: `${Math.min(idx, 12) * 35}ms` }}
                    className={`animate-card bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border p-5 shadow-lg hover:shadow-2xl transition-all duration-300 flex flex-col justify-between gap-4 ${
                      isExpired
                        ? 'border-rose-500/40'
                        : 'border-white/10 hover:border-[#8C85FF]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/product/${med._id}`}
                          className="text-lg font-bold text-white hover:text-[#A5B4FC] leading-snug"
                        >
                          {med.name} {med.mg ? `(${med.mg})` : ''}
                        </Link>
                        <span className="badge badge-sm bg-[#673DE6]/30 text-[#C4B5FD] border-none shrink-0">
                          {med.category || 'Tablet'}
                        </span>
                      </div>

                      <p className="text-sm text-white/60 mt-1">{med.genericName || '-'}</p>

                      <div className="mt-3 text-xs text-white/65 space-y-1">
                        <p>
                          <span className="font-semibold text-white/90">Company:</span>{' '}
                          {med.companyName || '-'}
                        </p>
                        {med.batchNo && (
                          <p>
                            <span className="font-semibold text-white/90">Batch No:</span>{' '}
                            <span className="text-[#C4B5FD] font-semibold">{med.batchNo}</span>
                          </p>
                        )}
                        {med.expiryDate && (
                          <p>
                            <span className="font-semibold text-white/90">Expiry:</span>{' '}
                            <span className={isExpired ? 'text-rose-300 font-bold' : ''}>
                              {formatExpiryMonth(med.expiryDate)} {isExpired ? '(Expired)' : ''}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-white/10">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-[10px] text-white/55">দোকানের মূল্য</p>
                          <span className="text-xl font-extrabold text-emerald-300">
                            ৳{Number(med.price ?? 0).toFixed(2)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleStockStep(med, -1)}
                            className="btn btn-xs bg-[#0E0C1D] text-white border-white/15 hover:border-[#8C85FF]"
                          >
                            -
                          </button>
                          <span
                            className={`badge badge-sm font-semibold min-w-[3.5rem] justify-center border-none ${
                              stock > 10
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : stock > 0
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            স্টক: {stock}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleStockStep(med, 10)}
                            className="btn btn-xs bg-[#0E0C1D] text-white border-white/15 hover:border-[#8C85FF]"
                          >
                            +10
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={stock <= 0 || isExpired}
                          onClick={() => addToInvoice(med)}
                          className="btn btn-sm flex-1 bg-gradient-to-r from-[#5025D1] to-[#673DE6] hover:from-[#673DE6] hover:to-[#8C85FF] text-white border-none rounded-xl font-semibold"
                        >
                          {isExpired ? 'মেয়াদ শেষ' : stock <= 0 ? 'স্টক শেষ' : '+ Add to Invoice'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(med._id)}
                          title="শপ স্টক থেকে সরান (ডাটাবেজে থাকবে)"
                          className="btn btn-sm btn-ghost text-rose-400 hover:bg-rose-500/15 rounded-xl px-2.5"
                        >
                          <FaTrash size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Invoice Panel */}
        <div className="lg:col-span-4 bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-5 shadow-xl sticky top-20 space-y-4 animate-card">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-[#673DE6]/25 text-[#A5B4FC] flex items-center justify-center">
                <FaShoppingCart size={14} />
              </span>
              <h2 className="text-lg font-bold text-white">Invoice Bill</h2>
            </div>
            <span className="badge bg-[#673DE6]/30 text-[#C4B5FD] border-none">
              {cart.length} টি
            </span>
          </div>

          <div className="space-y-2.5">
            {cashierOptions.length > 0 && (
              <div>
                <label className="block text-[11px] font-semibold text-white/75 mb-1">
                  Sold By
                </label>
                <div className="flex items-center gap-2">
                  <AvatarCircle
                    name={selectedCashier?.name}
                    image={selectedCashier?.image}
                    size="sm"
                  />
                  <div className="relative flex-1">
                    <button
                      type="button"
                      onClick={() => setCashierMenuOpen((prev) => !prev)}
                      className="w-full h-8 px-3 rounded-lg bg-[#0E0C1D] border border-white/15 text-white text-xs font-medium flex items-center justify-between hover:border-[#8C85FF]"
                    >
                      <span className="truncate">
                        {selectedCashier?.name || 'Select'} ({selectedCashier?.role || 'user'})
                      </span>
                      <span className="text-[10px] text-white/60 ml-2">▼</span>
                    </button>
                    {cashierMenuOpen && (
                      <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-[#1B1734] border border-white/15 rounded-xl shadow-2xl overflow-hidden max-h-48 overflow-y-auto">
                        {cashierOptions.map((staff) => (
                          <button
                            key={staff._id}
                            type="button"
                            onClick={() => {
                              setSelectedCashierId(staff._id);
                              setCashierMenuOpen(false);
                            }}
                            className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-white/10 ${
                              staff._id === selectedCashierId
                                ? 'bg-[#673DE6]/30 text-white font-semibold'
                                : 'text-white/80'
                            }`}
                          >
                            <span className="truncate">
                              {staff.name} ({staff.role || 'user'})
                            </span>
                            {staff._id === selectedCashierId && (
                              <span className="text-[#A5B4FC]">✓</span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            <CustomerPicker
              customers={ledgerCustomers}
              name={customerName}
              phone={customerPhone}
              ledgerCustomerId={ledgerCustomerId}
              onChange={({ name, phone, ledgerCustomerId: lid }) => {
                setCustomerName(name);
                setCustomerPhone(phone);
                setLedgerCustomerId(lid);
              }}
            />
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="select select-bordered select-sm w-full bg-[#0E0C1D] border-white/15 text-white rounded-lg"
            >
              <option value="Cash">Cash</option>
              <option value="Card">Card</option>
              <option value="bKash / Nagad">bKash / Nagad</option>
            </select>
          </div>

          {cart.length === 0 ? (
            <div className="text-center py-8 text-xs text-white/55 border border-dashed border-white/15 rounded-xl bg-[#0E0C1D]/60">
              ইনভয়েস খালি। কার্ড থেকে &quot;+ Add to Invoice&quot; চাপুন।
            </div>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {cart.map((item) => (
                <div
                  key={item.productId}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-white/10 bg-[#1F1B38] text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-white truncate">{item.name}</p>
                    {item.packSize > 1 && (
                      <div className="flex items-center gap-1 mt-1">
                        <button
                          type="button"
                          onClick={() => toggleSaleMode(item.productId, 'piece')}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            item.saleMode !== 'box'
                              ? 'bg-[#673DE6] text-white'
                              : 'bg-white/10 text-white/60 hover:text-white'
                          }`}
                        >
                          Piece
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSaleMode(item.productId, 'box')}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            item.saleMode === 'box'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white/10 text-white/60 hover:text-white'
                          }`}
                        >
                          Box (×{item.packSize})
                        </button>
                      </div>
                    )}
                    <p className="text-white/60 mt-0.5">
                      ৳{Number(item.price).toFixed(2)} × {item.qty} = ৳{(item.price * item.qty).toFixed(2)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.productId, -1)}
                      className="btn btn-xs bg-[#0E0C1D] text-white border-white/15"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={item.maxStock}
                      value={item.qty}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => setCartQtyValue(item.productId, e.target.value)}
                      className="input input-bordered input-xs w-14 text-center font-bold bg-[#0E0C1D] border-white/15 text-white rounded-lg px-1"
                    />
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.productId, 1)}
                      className="btn btn-xs bg-[#0E0C1D] text-white border-white/15"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.productId)}
                      title="ইনভয়েস থেকে সরান"
                      className="btn btn-xs bg-rose-500/15 hover:bg-rose-500 text-rose-300 hover:text-white border-none ml-0.5"
                    >
                      <FaTrash size={10} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-white/10 pt-3 space-y-2 text-xs">
            <div className="flex justify-between text-white/65">
              <span>Subtotal</span>
              <span className="text-white font-medium">৳{subtotal.toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between gap-2 text-white/65">
              <span>
                Discount (%)
                {cleanDiscount > 0 ? (
                  <span className="ml-1 text-[11px] text-emerald-300">
                    (-৳{cleanDiscount.toFixed(2)})
                  </span>
                ) : null}
              </span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="input input-bordered input-xs w-20 text-right bg-[#0E0C1D] border-white/15 text-white rounded-lg"
                />
                <span className="text-xs text-white/60">%</span>
              </div>
            </div>
            <div className="flex justify-between text-base font-bold pt-2 border-t border-white/10 text-white">
              <span>Total</span>
              <span className="text-emerald-300">৳{total.toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between gap-2 text-white/75">
              <span>Paid (৳)</span>
              <input
                type="number"
                min={0}
                max={total}
                step="1"
                value={paidInput}
                onChange={(e) => setPaidInput(e.target.value)}
                placeholder={`Full (${total.toFixed(0)})`}
                className="input input-bordered input-xs w-28 text-right bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 rounded-lg"
              />
            </div>
            {dueAmount > 0 && (
              <div className="flex justify-between text-xs font-bold text-amber-300">
                <span>Due (বাকি)</span>
                <span>৳{dueAmount.toFixed(2)}</span>
              </div>
            )}

            <button
              type="button"
              disabled={cart.length === 0 || processingSale}
              onClick={() => setConfirmOpen(true)}
              className="btn w-full bg-gradient-to-r from-[#5025D1] to-[#673DE6] hover:from-[#673DE6] hover:to-[#8C85FF] text-white border-none rounded-xl font-semibold"
            >
              {processingSale ? 'Processing...' : 'Complete Sale & Print'}
            </button>
          </div>
        </div>
      </div>

      {/* Printable Invoice */}
      {lastInvoice && (
        <div
          id="printable-invoice"
          className="bg-[#17142B] border border-white/10 rounded-2xl p-6 shadow-xl text-white animate-card"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4 pb-3 border-b border-white/10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#A5B4FC]">
                {shopName}
              </p>
              <h3 className="font-bold text-lg text-white">Invoice: {lastInvoice.invoiceNo}</h3>
              <p className="text-xs text-white/60 mt-0.5">
                Customer: {lastInvoice.customerName} • Payment: {lastInvoice.paymentMethod}
                {lastInvoice.cashierName ? ` • Sold By: ${lastInvoice.cashierName}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!printCustomerInvoice(lastInvoice, shopName)) {
                  toast.error('Popup Blocked', 'প্রিন্ট করতে ব্রাউজারে পপআপ অনুমতি দিন।');
                }
              }}
              className="no-print btn btn-sm bg-[#673DE6] text-white hover:bg-[#5025D1] border-none rounded-lg"
            >
              <FaPrint size={13} />
              Print Receipt
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="table table-sm text-white/90">
              <thead className="bg-[#1F1B38] text-white/80">
                <tr>
                  <th>Medicine</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {lastInvoice.items.map((item, idx) => (
                  <tr key={idx} className="border-white/10">
                    <td>{item.name}</td>
                    <td>{item.qty}</td>
                    <td>৳{item.price}</td>
                    <td className="text-right font-medium">৳{item.lineTotal}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="text-right font-bold mt-3 text-[#A5B4FC]">
            Net Paid: ৳{Number(lastInvoice.total).toFixed(2)}
          </div>
        </div>
      )}

      {confirmOpen && (
        <div
          onClick={() => setConfirmOpen(false)}
          className="no-print fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#17142B] border border-white/15 rounded-3xl shadow-2xl p-6 space-y-4 text-white animate-card"
          >
            <h3 className="text-lg font-bold">ইনভয়েস কনফার্ম করবেন?</h3>
            <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 text-xs space-y-1.5">
              <p>
                <span className="text-white/60">মোট আইটেম:</span>{' '}
                <strong className="text-white">{cart.length}</strong>
              </p>
              <p>
                <span className="text-white/60">ক্রেতা:</span>{' '}
                <strong className="text-white">{customerName || 'Walk-in Customer'}</strong>
              </p>
              <p>
                <span className="text-white/60">পেমেন্ট:</span>{' '}
                <strong className="text-white">{paymentMethod}</strong>
              </p>
              <p className="text-sm font-extrabold text-emerald-300 pt-1">
                সর্বমোট বিল: ৳{total.toFixed(2)}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="btn btn-sm bg-white/10 hover:bg-white/20 text-white border-none rounded-xl"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={processingSale}
                onClick={handleCheckout}
                className="btn btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-none rounded-xl font-semibold"
              >
                {processingSale ? 'সেভ হচ্ছে...' : 'কনফার্ম ও সেভ করুন'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StockMedicinesClient;
