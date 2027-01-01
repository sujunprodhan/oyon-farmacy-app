'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { FaEdit, FaPrint, FaSearch, FaShoppingCart, FaTrash } from 'react-icons/fa';
import { searchProducts } from '@/actions/server/product';
import { createSale, updateSale } from '@/actions/server/sale';
import AvatarCircle from '@/components/ui/AvatarCircle';
import CustomerPicker from '@/components/CustomerPicker';
import { useToast } from '@/components/ui/ToastProvider';
import { playAddBeep, playSuccessSound } from '@/lib/posSound';
import { printCustomerInvoice } from '@/lib/printInvoice';

const PosTerminal = ({
  initialMedicines = [],
  staffList = [],
  ledgerCustomers = [],
  currentUser = null,
  shopName = 'Oyon Pharmacy',
}) => {
  const toast = useToast();
  const [medicines, setMedicines] = useState(initialMedicines);
  const [search, setSearch] = useState('');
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
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [lastInvoice, setLastInvoice] = useState(null);
  const [editingInvoiceId, setEditingInvoiceId] = useState(null);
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

  const [searchedMedicines, setSearchedMedicines] = useState(null);
  const searchReqIdRef = useRef(0);

  useEffect(() => {
    const q = search.trim();
    if (!q) {
      const resetTimer = setTimeout(() => setSearchedMedicines(null), 0);
      return () => clearTimeout(resetTimer);
    }
    const currentReq = ++searchReqIdRef.current;
    const timer = setTimeout(async () => {
      const res = await searchProducts({ q, skip: 0, limit: 80 });
      if (currentReq === searchReqIdRef.current && res?.ok) {
        setSearchedMedicines(res.items || []);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const filteredMedicines = useMemo(() => {
    if (searchedMedicines !== null) return searchedMedicines;
    return medicines;
  }, [medicines, searchedMedicines]);

  const addToCart = (med) => {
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
  };

  const updateQty = (productId, delta) => {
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

  const setQtyValue = (productId, rawValue) => {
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

  const handleEditInvoice = () => {
    if (!lastInvoice) return;
    setEditingInvoiceId(lastInvoice._id);
    setCustomerName(
      lastInvoice.customerName === 'Walk-in Customer' ? '' : lastInvoice.customerName || ''
    );
    setPaymentMethod(lastInvoice.paymentMethod || 'Cash');
    setSelectedCashierId(lastInvoice.cashierId || currentUser?.id || '');
    const restoredPct =
      lastInvoice.discountPercent !== undefined
        ? Number(lastInvoice.discountPercent)
        : Number(lastInvoice.subtotal) > 0
          ? Number(((Number(lastInvoice.discount || 0) / Number(lastInvoice.subtotal)) * 100).toFixed(2))
          : 0;
    setDiscount(restoredPct);
    setCart(
      (lastInvoice.items || []).map((item) => {
        const med = medicines.find((m) => m._id === item.productId);
        const currentStock = Number(med?.stock ?? 0);
        return {
          productId: item.productId,
          name: item.name,
          price: Number(item.price),
          qty: Number(item.qty),
          maxStock: currentStock + Number(item.qty),
        };
      })
    );
    setMessage(
      `Editing Invoice ${lastInvoice.invoiceNo}. Add or adjust medicines, then click Update Invoice.`
    );
  };

  const handleCancelEdit = () => {
    setEditingInvoiceId(null);
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setLedgerCustomerId('');
    setPaidInput('');
    setDiscount(0);
    setMessage('');
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    if (soldItems.length === 0) {
      setConfirmOpen(false);
      toast.error('পরিমাণ দিন', 'অন্তত একটি ওষুধের পরিমাণ ০ এর বেশি দিন।');
      return;
    }
    if (!editingInvoiceId && dueAmount > 0 && !customerName.trim()) {
      setConfirmOpen(false);
      toast.error('কাস্টমার দিন', 'বাকি রাখতে কাস্টমারের নাম দিন বা লিস্ট থেকে বাছুন।');
      return;
    }
    setLoading(true);
    setMessage('');

    if (editingInvoiceId && lastInvoice) {
      const res = await updateSale({
        saleId: editingInvoiceId,
        items: soldItems,
        customerName,
        discount: cleanDiscount,
        paymentMethod,
        cashierId: selectedCashier?.id || selectedCashier?._id,
        cashierName: selectedCashier?.name,
      });

      setLoading(false);

      if (!res.ok) {
        setMessage(res.message);
        toast.error('Update failed', res.message);
        return;
      }

      setMedicines((prev) =>
        prev.map((med) => {
          const prevSold = (lastInvoice.items || []).find((i) => i.productId === med._id);
          const nextSold = cart.find((c) => c.productId === med._id);
          const restored = Number(med.stock ?? 0) + Number(prevSold?.qty ?? 0);
          const finalStock = Math.max(0, restored - Number(nextSold?.qty ?? 0));
          return { ...med, stock: finalStock };
        })
      );

      playSuccessSound();
      setLastInvoice(res.sale);
      setEditingInvoiceId(null);
      setCart([]);
      setCustomerName('');
      setDiscount(0);
      setConfirmOpen(false);
      setMessage('Invoice updated successfully!');
      toast.success('Invoice updated', `Invoice ${res.sale.invoiceNo} updated.`);
      return;
    }

    const res = await createSale({
      items: soldItems,
      customerName,
      customerPhone,
      ledgerCustomerId,
      discount: cleanDiscount,
      paidAmount: paidInput === '' ? total : effectivePaid,
      paymentMethod,
      cashierId: selectedCashier?.id || selectedCashier?._id,
      cashierName: selectedCashier?.name,
    });

    setLoading(false);

    if (!res.ok) {
      setConfirmOpen(false);
      setMessage(res.message);
      toast.error('Checkout failed', res.message);
      return;
    }

    playSuccessSound();
    setConfirmOpen(false);

    setMedicines((prev) =>
      prev.map((med) => {
        const sold = cart.find((c) => c.productId === med._id);
        if (!sold) return med;
        return { ...med, stock: Math.max(0, Number(med.stock ?? 0) - sold.qty) };
      })
    );

    setLastInvoice(res.sale);
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setLedgerCustomerId('');
    setPaidInput('');
    setDiscount(0);
    setMessage('Sale completed! Invoice generated.');
    toast.success('Sale completed', `Invoice ${res.sale.invoiceNo} generated.`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">

      <div className="no-print hostinger-gradient rounded-2xl p-5 text-white shadow-xl border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-card">
        <div>
          <h1 className="text-2xl font-bold">{shopName} — POS Billing</h1>
          <p className="text-sm text-white/80">
            Search medicines, add to bill, and generate customer invoices
          </p>
        </div>
        <Link
          href="/dashboard"
          className="btn bg-white text-[#2F1C6A] hover:bg-[#F4F5FF] border-none rounded-xl font-semibold btn-sm px-4 shrink-0"
        >
          Back to Dashboard
        </Link>
      </div>

      {message && (
        <div className="no-print rounded-xl bg-[#673DE6]/20 border border-[#8C85FF]/30 text-[#C4B5FD] px-4 py-2.5 text-sm font-medium">
          {message}
        </div>
      )}

      <div className="no-print grid grid-cols-1 lg:grid-cols-3 gap-6">

        <div className="lg:col-span-2 bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-5 shadow-xl animate-card">
          <div className="relative mb-4">
            <FaSearch
              size={14}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search medicine by name, generic, or category..."
              className="input input-bordered w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none pl-10 rounded-xl"
            />
          </div>

          {filteredMedicines.length === 0 ? (
            <div className="text-center py-12 text-white/55">
              No medicines found. Add medicines from your Dashboard first.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
              {filteredMedicines.slice(0, 60).map((med) => {
                const stock = Number(med.stock ?? 0);
                const isExpired = (() => {
                  if (!med.expiryDate) return false;
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  const exp = new Date(med.expiryDate);
                  return !Number.isNaN(exp.getTime()) && exp < today;
                })();
                return (
                  <div
                    key={med._id}
                    className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                      isExpired
                        ? 'border-rose-500/30 bg-rose-500/10'
                        : 'border-white/10 bg-[#1F1B38] hover:border-[#8C85FF]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">
                        {med.name || med.title} {med.mg ? `(${med.mg})` : ''}
                      </p>
                      <p className="text-xs text-white/60 truncate">
                        {[med.companyName, med.genericName, med.category]
                          .filter(Boolean)
                          .join(' • ') || 'Medicine'}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-1.5">
                        <span className="font-bold text-[#A5B4FC]">৳{Number(med.price ?? 0)}</span>
                        <span
                          className={`badge badge-sm border-none font-medium ${
                            stock > 10
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : stock > 0
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          Stock: {stock}
                        </span>
                        {isExpired && (
                          <span className="badge badge-sm bg-rose-500/20 text-rose-300 border-none font-semibold">
                            Expired
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={stock <= 0 || isExpired}
                      onClick={() => addToCart(med)}
                      className="btn btn-sm bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-lg shrink-0"
                    >
                      {isExpired ? 'Expired' : '+ Add'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-5 shadow-xl flex flex-col justify-between animate-card">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <span className="w-8 h-8 rounded-lg bg-[#673DE6]/25 text-[#A5B4FC] flex items-center justify-center">
                <FaShoppingCart size={14} />
              </span>
              <h2 className="text-lg font-bold text-white">Current Bill</h2>
            </div>

            <div className="space-y-2.5 mb-4">
              {cashierOptions.length > 0 && (
                <div>
                  <label className="block text-[11px] font-semibold text-white/75 mb-1">
                    Sold By (Employee)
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
                className="select select-bordered select-sm w-full bg-[#0E0C1D] border-white/15 text-white focus:border-[#8C85FF] focus:outline-none rounded-lg"
              >
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
                <option value="bKash / Nagad">bKash / Nagad</option>
              </select>
            </div>

            {cart.length === 0 ? (
              <div className="text-center py-8 text-sm text-white/50 border border-dashed border-white/15 rounded-xl bg-[#0E0C1D]/50">
                Cart is empty. Click &quot;+ Add&quot; on a medicine.
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {cart.map((item) => (
                  <div
                    key={item.productId}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-white/10 bg-[#1F1B38] text-sm"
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
                      <p className="text-xs text-white/60 mt-0.5">
                        ৳{Number(item.price).toFixed(2)} × {item.qty} = ৳{(item.price * item.qty).toFixed(2)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateQty(item.productId, -1)}
                        className="btn btn-xs bg-[#0E0C1D] text-white border-white/15 hover:border-[#8C85FF]"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={item.maxStock}
                        value={item.qty}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => setQtyValue(item.productId, e.target.value)}
                        className="input input-bordered input-xs w-14 text-center font-semibold bg-[#0E0C1D] border-white/15 text-white focus:border-[#8C85FF] focus:outline-none rounded-lg px-1"
                      />
                      <button
                        type="button"
                        onClick={() => updateQty(item.productId, 1)}
                        className="btn btn-xs bg-[#0E0C1D] text-white border-white/15 hover:border-[#8C85FF]"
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
          </div>

          <div className="border-t border-white/10 pt-4 mt-4 space-y-2 text-sm">
            <div className="flex justify-between text-white/65">
              <span>Subtotal</span>
              <span className="font-medium text-white">৳{subtotal.toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between gap-2 text-white/65">
              <span>
                Discount (%)
                {cleanDiscount > 0 ? (
                  <span className="ml-1.5 text-xs text-emerald-300">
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
                  className="input input-bordered input-xs w-20 text-right bg-[#0E0C1D] border-white/15 text-white focus:border-[#8C85FF] focus:outline-none rounded-lg"
                />
                <span className="text-xs text-white/60">%</span>
              </div>
            </div>
            <div className="flex justify-between text-base font-bold pt-2 border-t border-white/10 text-white">
              <span>Total</span>
              <span className="text-[#A5B4FC]">৳{total.toFixed(2)}</span>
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
                className="input input-bordered input-xs w-28 text-right bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none rounded-lg"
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
              disabled={cart.length === 0 || loading}
              onClick={() => setConfirmOpen(true)}
              className="btn w-full mt-2 bg-gradient-to-r from-[#5025D1] to-[#673DE6] hover:from-[#673DE6] hover:to-[#8C85FF] text-white border-none rounded-xl font-semibold shadow-md"
            >
              {loading
                ? 'Processing...'
                : editingInvoiceId
                  ? 'Update Invoice'
                  : 'Complete Sale & Print'}
            </button>

            {editingInvoiceId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="btn btn-sm btn-ghost w-full text-white/60 hover:text-white"
              >
                Cancel Invoice Edit
              </button>
            )}
          </div>
        </div>
      </div>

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
              <h3 className="font-bold text-lg text-white">
                Invoice: {lastInvoice.invoiceNo}
              </h3>
              <p className="text-xs text-white/60 mt-0.5">
                Customer: {lastInvoice.customerName} • Payment: {lastInvoice.paymentMethod}
                {lastInvoice.cashierName ? ` • Employee: ${lastInvoice.cashierName}` : ''}
              </p>
            </div>
            <div className="no-print flex items-center gap-2">
              <button
                type="button"
                onClick={handleEditInvoice}
                className="btn btn-sm bg-white/10 border border-white/15 text-white hover:bg-white/20 rounded-lg"
              >
                <FaEdit size={13} />
                Edit Invoice
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!printCustomerInvoice(lastInvoice, shopName)) {
                    toast.error('Popup Blocked', 'প্রিন্ট করতে ব্রাউজারে পপআপ অনুমতি দিন।');
                  }
                }}
                className="btn btn-sm bg-[#673DE6] text-white hover:bg-[#5025D1] border-none rounded-lg"
              >
                <FaPrint size={13} />
                Print Receipt
              </button>
            </div>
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
          <div className="text-right font-bold mt-3 text-[#A5B4FC] space-y-0.5">
            <div>Total: ৳{Number(lastInvoice.total).toFixed(2)}</div>
            <div className="text-xs text-emerald-300">
              Paid: ৳{Number(lastInvoice.paidAmount ?? lastInvoice.total).toFixed(2)}
            </div>
            {Number(lastInvoice.dueAmount ?? 0) > 0 && (
              <div className="text-xs text-amber-300">
                Due (বাকি): ৳{Number(lastInvoice.dueAmount).toFixed(2)}
              </div>
            )}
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
                disabled={loading}
                onClick={handleCheckout}
                className="btn btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-none rounded-xl font-semibold"
              >
                {loading ? 'সেভ হচ্ছে...' : 'কনফার্ম ও সেভ করুন'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PosTerminal;
