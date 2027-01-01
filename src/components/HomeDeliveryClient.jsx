'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  FaCheckCircle,
  FaCreditCard,
  FaLock,
  FaMapMarkerAlt,
  FaMobileAlt,
  FaSearch,
  FaShoppingBag,
  FaTrash,
  FaTruck,
  FaWhatsapp,
} from 'react-icons/fa';
import { createHomeDeliveryOrder, trackHomeDeliveryOrder } from '@/actions/server/order';
import { searchProducts } from '@/actions/server/product';
import { useToast } from '@/components/ui/ToastProvider';

const PAYMENT_OPTIONS = [
  {
    id: 'bKash',
    label: 'bKash (বিকাশ)',
    merchant: process.env.NEXT_PUBLIC_BKASH_NUMBER || '01700-000000 (Merchant)',
    gradient: 'from-[#D12053] to-[#9E143B]',
    badge: 'Send Money / Payment',
  },
  {
    id: 'Nagad',
    label: 'Nagad (নগদ)',
    merchant: process.env.NEXT_PUBLIC_NAGAD_NUMBER || '01700-000000 (Merchant)',
    gradient: 'from-[#F7941D] to-[#C85A00]',
    badge: 'Send Money / Payment',
  },
  {
    id: 'Upay',
    label: 'Upay (উপায়)',
    merchant: process.env.NEXT_PUBLIC_UPAY_NUMBER || '01700-000000 (Merchant)',
    gradient: 'from-[#0072BC] to-[#004A80]',
    badge: 'Send Money / Payment',
  },
  {
    id: 'Card',
    label: 'Card (কার্ড)',
    merchant: 'Visa / Mastercard / Amex / NexusPay',
    gradient: 'from-[#5025D1] to-[#2F1C6A]',
    badge: 'Secure Card Checkout',
  },
];

const WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '8801711191200';

const HomeDeliveryClient = ({ initialMedicines = [], preselectedId = '' }) => {
  const { data: session } = useSession();
  const toast = useToast();

  const initialCart = useMemo(() => {
    if (!preselectedId) return [];
    const med = initialMedicines.find((m) => m._id === preselectedId && Number(m.stock ?? 0) > 0);
    if (!med) return [];
    return [
      {
        productId: med._id,
        name: med.name || med.title,
        mg: med.mg || '',
        price: Number(med.price ?? 0),
        qty: 1,
        maxStock: Number(med.stock ?? 0),
      },
    ];
  }, [initialMedicines, preselectedId]);

  const [activeTab, setActiveTab] = useState('order');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState(initialCart);

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const [paymentMethod, setPaymentMethod] = useState('bKash');
  const [senderNumber, setSenderNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [cardBrand, setCardBrand] = useState('Visa');
  const [cardHolderName, setCardHolderName] = useState('');
  const [cardLast4, setCardLast4] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  const [trackOrderNo, setTrackOrderNo] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [tracking, setTracking] = useState(false);
  const [trackedOrder, setTrackedOrder] = useState(null);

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
    return initialMedicines;
  }, [initialMedicines, searchedMedicines]);

  const addToCart = (med) => {
    if (!session?.user) {
      toast.error('লগইন প্রয়োজন', 'ওষুধ কার্টে যোগ করতে অনুগ্রহ করে আগে লগইন করুন।');
      return;
    }
    const stock = Number(med.stock ?? 0);
    if (stock <= 0) {
      toast.error('স্টক শেষ', 'এই ওষুধটি বর্তমানে স্টকে নেই।');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === med._id);
      if (existing) {
        if (existing.qty >= stock) {
          toast.error('স্টক সীমিত', `${med.name || med.title} এর স্টক আছে ${stock} টি।`);
          return prev;
        }
        return prev.map((i) => (i.productId === med._id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [
        ...prev,
        {
          productId: med._id,
          name: med.name || med.title,
          mg: med.mg || '',
          price: Number(med.price ?? 0),
          qty: 1,
          maxStock: stock,
        },
      ];
    });
    toast.success('কার্টে যোগ হয়েছে', `${med.name || med.title}`);
  };

  const updateQty = (productId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const next = item.qty + delta;
          if (next <= 0) return null;
          if (next > item.maxStock) return item;
          return { ...item, qty: next };
        })
        .filter(Boolean)
    );
  };

  const setQtyValue = (productId, rawValue) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        const parsed = Math.floor(Number(rawValue) || 0);
        const nextQty = Math.min(item.maxStock, Math.max(1, parsed));
        if (parsed > item.maxStock) {
          toast.error('স্টক সীমিত', `${item.name} এর স্টক আছে মাত্র ${item.maxStock} টি।`);
        }
        return { ...item, qty: nextQty };
      })
    );
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
    toast.info('বাদ দেওয়া হয়েছে', 'ওষুধটি কার্ট থেকে সরানো হয়েছে।');
  };

  const subtotal = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  const deliveryFee = cart.length === 0 ? 0 : subtotal >= 1000 ? 0 : 60;
  const total = subtotal + deliveryFee;

  const selectedPayObj = PAYMENT_OPTIONS.find((p) => p.id === paymentMethod) || PAYMENT_OPTIONS[0];

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error('কার্ট খালি', 'অর্ডার করতে অন্তত একটি ওষুধ যোগ করুন।');
      return;
    }

    setSubmitting(true);
    const res = await createHomeDeliveryOrder({
      items: cart.map((i) => ({ productId: i.productId, qty: i.qty })),
      customerName,
      phone,
      address,
      notes,
      paymentMethod,
      senderNumber,
      transactionId,
      cardBrand,
      cardHolderName,
      cardLast4,
    });
    setSubmitting(false);

    if (!res.ok) {
      toast.error('অর্ডার ব্যর্থ হয়েছে', res.message);
      return;
    }

    setConfirmedOrder(res.order);
    setCart([]);
    setTransactionId('');
    setCardLast4('');
    toast.success('অর্ডার সফল হয়েছে!', `অর্ডার নম্বর: ${res.order.orderNo}`);
  };

  const handleTrackOrder = async (e) => {
    e.preventDefault();
    setTracking(true);
    const res = await trackHomeDeliveryOrder(trackOrderNo, trackPhone);
    setTracking(false);
    if (!res.ok) {
      setTrackedOrder(null);
      toast.error('খুঁজে পাওয়া যায়নি', res.message);
      return;
    }
    setTrackedOrder(res.order);
  };

  const whatsappOrderHelp = `https://wa.me/${WHATSAPP_NUMBER.replace(/\D/g, '')}?text=${encodeURIComponent(
    confirmedOrder
      ? `আসসালামু আলাইকুম, আমার হোম ডেলিভারি অর্ডার নম্বর: ${confirmedOrder.orderNo}। পেমেন্ট: ${confirmedOrder.paymentMethod}, মোট: ৳${confirmedOrder.total}`
      : 'আসসালামু আলাইকুম, আমি হোম ডেলিভারিতে ওষুধ অর্ডার করতে চাই।'
  )}`;

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6 text-white">

      <div className="hostinger-gradient rounded-2xl p-6 text-white shadow-xl border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-card">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
            <FaLock size={11} />
            100% Secure Home Delivery
          </span>
          <h1 className="text-2xl font-bold mt-2">
            হোম ডেলিভারি ওষুধ অর্ডার (bKash, Nagad, Upay, Card)
          </h1>
          <p className="text-sm text-white/80 mt-0.5">
            সার্ভার-ভেরিফাইড দাম ও স্টক • ৳১,০০০+ অর্ডারে ফ্রি ডেলিভারি • লাইভ অর্ডার ট্র্যাকিং
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('order')}
            className={`btn btn-sm rounded-xl border-none ${
              activeTab === 'order'
                ? 'bg-white text-[#2F1C6A] font-bold'
                : 'bg-white/15 text-white hover:bg-white/25'
            }`}
          >
            <FaShoppingBag size={13} />
            নতুন অর্ডার
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('track')}
            className={`btn btn-sm rounded-xl border-none ${
              activeTab === 'track'
                ? 'bg-white text-[#2F1C6A] font-bold'
                : 'bg-white/15 text-white hover:bg-white/25'
            }`}
          >
            <FaTruck size={13} />
            অর্ডার ট্র্যাক করুন
          </button>
        </div>
      </div>

      {activeTab === 'track' ? (
        <div className="max-w-2xl mx-auto bg-[#17142B]/95 border border-white/10 rounded-3xl p-6 shadow-xl space-y-5 animate-card">
          <h2 className="text-xl font-bold">আপনার হোম ডেলিভারি অর্ডার ট্র্যাক করুন</h2>
          <form onSubmit={handleTrackOrder} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={trackOrderNo}
              onChange={(e) => setTrackOrderNo(e.target.value)}
              placeholder="Order No (e.g. ORD-123456)"
              className="input input-bordered bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 rounded-xl"
            />
            <input
              type="text"
              required
              value={trackPhone}
              onChange={(e) => setTrackPhone(e.target.value)}
              placeholder="Phone (e.g. 017XXXXXXXX)"
              className="input input-bordered bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 rounded-xl"
            />
            <button
              type="submit"
              disabled={tracking}
              className="btn bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-xl"
            >
              {tracking ? 'খোঁজা হচ্ছে...' : 'ট্র্যাক করুন'}
            </button>
          </form>

          {trackedOrder && (
            <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-white/60">অর্ডার নম্বর</p>
                  <p className="text-lg font-extrabold text-[#A5B4FC]">{trackedOrder.orderNo}</p>
                </div>
                <span className="badge bg-[#673DE6] text-white border-none font-bold px-3 py-3">
                  {trackedOrder.status}
                </span>
              </div>
              <p className="text-xs text-white/75">
                ক্রেতা: {trackedOrder.customerName} • ঠিকানা: {trackedOrder.address}
              </p>
              <p className="text-xs text-white/75">
                পেমেন্ট: <span className="font-bold text-white">{trackedOrder.paymentMethod}</span> (
                {trackedOrder.paymentStatus}) • মোট:{' '}
                <span className="font-bold text-emerald-300">৳{trackedOrder.total}</span>
              </p>
            </div>
          )}
        </div>
      ) : (
        <>

          {confirmedOrder && (
            <div className="bg-gradient-to-r from-emerald-900/60 to-[#17142B] border border-emerald-400/30 rounded-2xl p-6 shadow-xl animate-card space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-2xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                    <FaCheckCircle size={22} />
                  </span>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      অর্ডার সফল হয়েছে! অর্ডার নম্বর: {confirmedOrder.orderNo}
                    </h2>
                    <p className="text-xs text-white/75">
                      পেমেন্ট: {confirmedOrder.paymentMethod} • মোট বিল: ৳{confirmedOrder.total} •
                      অবস্থা: {confirmedOrder.status}
                    </p>
                  </div>
                </div>
                <a
                  href={whatsappOrderHelp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-none rounded-xl shrink-0"
                >
                  <FaWhatsapp size={15} />
                  WhatsApp-এ কনফার্মেশন পাঠান
                </a>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

            <div className="lg:col-span-7 bg-[#17142B]/95 border border-white/10 rounded-2xl p-5 shadow-xl space-y-4 animate-card">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="text-lg font-bold">ওষুধ নির্বাচন করুন</h2>
                <Link href="/product" className="text-xs text-[#A5B4FC] hover:underline">
                  সব ওষুধের বিস্তারিত দেখুন →
                </Link>
              </div>

              <div className="relative">
                <FaSearch
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ওষুধের নাম, জেনেরিক বা কোম্পানি লিখুন..."
                  className="input input-bordered w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] pl-10 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[580px] overflow-y-auto pr-1">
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
                      className="p-3.5 rounded-xl border border-white/10 bg-[#1F1B38] hover:border-[#8C85FF] transition-all flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">
                          {med.name || med.title} {med.mg ? `(${med.mg})` : ''}
                        </p>
                        <p className="text-xs text-white/60 truncate">
                          {med.companyName || med.genericName || 'Medicine'}
                        </p>
                        <div className="flex items-center gap-2 mt-1.5">
                          <span className="font-bold text-[#A5B4FC]">৳{Number(med.price ?? 0)}</span>
                          <span
                            className={`badge badge-xs border-none font-semibold ${
                              stock > 10
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : stock > 0
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {stock > 0 ? `স্টক: ${stock}` : 'স্টক শেষ'}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={stock <= 0 || isExpired}
                        onClick={() => addToCart(med)}
                        className="btn btn-sm bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-lg shrink-0"
                      >
                        {isExpired ? 'মেয়াদ শেষ' : '+ যোগ করুন'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#17142B]/95 border border-white/10 rounded-2xl p-5 shadow-xl space-y-5 animate-card">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <FaTruck className="text-[#A5B4FC]" />
                  ডেলিভারি কার্ট ও পেমেন্ট
                </h2>
                <span className="badge bg-[#673DE6]/30 text-[#C4B5FD] border-none">
                  {cart.length} আইটেম
                </span>
              </div>

              {cart.length === 0 ? (
                <div className="text-center py-6 text-xs text-white/55 border border-dashed border-white/15 rounded-xl bg-[#0E0C1D]/60">
                  কার্ট খালি আছে। বাম পাশ থেকে ওষুধ যোগ করুন।
                </div>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {cart.map((item) => (
                    <div
                      key={item.productId}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#1F1B38] border border-white/10 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-white truncate">
                          {item.name} {item.mg ? `(${item.mg})` : ''}
                        </p>
                        <p className="text-white/60">
                          ৳{Number(item.price).toFixed(2)} × {item.qty} = ৳
                          {(item.price * item.qty).toFixed(2)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => updateQty(item.productId, -1)}
                          className="btn btn-xs bg-[#0E0C1D] text-white border-white/15"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={item.maxStock}
                          value={item.qty}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => setQtyValue(item.productId, e.target.value)}
                          className="input input-bordered input-xs w-12 text-center font-bold bg-[#0E0C1D] border-white/15 text-white rounded-lg px-1"
                        />
                        <button
                          type="button"
                          onClick={() => updateQty(item.productId, 1)}
                          className="btn btn-xs bg-[#0E0C1D] text-white border-white/15"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.productId)}
                          title="কার্ট থেকে বাদ দিন"
                          className="btn btn-xs bg-rose-500/15 hover:bg-rose-500 text-rose-300 hover:text-white border-none ml-0.5"
                        >
                          <FaTrash size={10} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-xl bg-[#0E0C1D] border border-white/10 p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between text-white/70">
                  <span>ওষুধের মূল্য</span>
                  <span>৳{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-white/70">
                  <span>হোম ডেলিভারি চার্জ</span>
                  <span>{deliveryFee === 0 ? 'ফ্রি' : `৳${deliveryFee.toFixed(2)}`}</span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-white pt-1.5 border-t border-white/10">
                  <span>সর্বমোট</span>
                  <span className="text-emerald-300">৳{total.toFixed(2)}</span>
                </div>
              </div>

              <form onSubmit={handleSubmitOrder} className="space-y-3">
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="আপনার পূর্ণ নাম *"
                  className="input input-bordered input-sm w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 rounded-xl h-10"
                />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="মোবাইল নম্বর (e.g. 017XXXXXXXX) *"
                  className="input input-bordered input-sm w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 rounded-xl h-10"
                />
                <div className="relative">
                  <FaMapMarkerAlt
                    size={13}
                    className="absolute left-3.5 top-3 text-white/45"
                  />
                  <textarea
                    required
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="বিস্তারিত ডেলিভারি ঠিকানা (বাসা/রোড/এলাকা) *"
                    className="textarea textarea-bordered w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 rounded-xl pl-9 text-xs"
                  />
                </div>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="বিশেষ নির্দেশনা (ঐচ্ছিক)"
                  className="input input-bordered input-sm w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 rounded-xl h-9"
                />

                <div className="space-y-2 pt-1">
                  <p className="text-xs font-bold text-white/85">
                    পেমেন্ট মেথড নির্বাচন করুন (Secure Payment):
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {PAYMENT_OPTIONS.map((opt) => {
                      const active = paymentMethod === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPaymentMethod(opt.id)}
                          className={`p-2.5 rounded-xl bg-gradient-to-br ${opt.gradient} text-left border transition-all ${
                            active
                              ? 'border-white ring-2 ring-white/50 scale-[1.02]'
                              : 'border-white/15 opacity-75 hover:opacity-100'
                          }`}
                        >
                          <p className="text-xs font-extrabold text-white">{opt.label}</p>
                          <p className="text-[10px] text-white/80">{opt.badge}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#1F1B38] border border-white/15 p-3.5 space-y-2.5">
                  {paymentMethod === 'Card' ? (
                    <>
                      <p className="text-xs font-semibold text-[#C4B5FD] flex items-center gap-1.5">
                        <FaCreditCard size={13} />
                        নিরাপদ কার্ড পেমেন্ট (CVV বা পুরো কার্ড নম্বর সেভ করা হয় না)
                      </p>
                      <select
                        value={cardBrand}
                        onChange={(e) => setCardBrand(e.target.value)}
                        className="select select-bordered select-sm w-full bg-[#0E0C1D] border-white/15 text-white rounded-xl"
                      >
                        <option value="Visa">Visa Card</option>
                        <option value="Mastercard">Mastercard</option>
                        <option value="Amex">American Express</option>
                        <option value="NexusPay">DBBL NexusPay</option>
                      </select>
                      <input
                        type="text"
                        required
                        value={cardHolderName}
                        onChange={(e) => setCardHolderName(e.target.value)}
                        placeholder="কার্ড হোল্ডারের নাম *"
                        className="input input-bordered input-sm w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 rounded-xl"
                      />
                      <input
                        type="text"
                        required
                        maxLength={4}
                        value={cardLast4}
                        onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="কার্ডের শেষ ৪ সংখ্যা (e.g. 4242) *"
                        className="input input-bordered input-sm w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 rounded-xl"
                      />
                    </>
                  ) : (
                    <>
                      <div className="text-xs text-white/85 space-y-0.5">
                        <p className="font-bold text-[#C4B5FD] flex items-center gap-1.5">
                          <FaMobileAlt size={13} />
                          {selectedPayObj.label} নম্বর: {selectedPayObj.merchant}
                        </p>
                        <p className="text-[11px] text-white/65">
                          উপরের নম্বরে মোট <span className="font-bold text-white">৳{total}</span>{' '}
                          পাঠিয়ে নিচে সেন্ডার নম্বর ও Transaction ID দিন।
                        </p>
                      </div>
                      <input
                        type="tel"
                        required
                        value={senderNumber}
                        onChange={(e) => setSenderNumber(e.target.value)}
                        placeholder={`আপনার ${paymentMethod} নম্বর (e.g. 017XXXXXXXX) *`}
                        className="input input-bordered input-sm w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 rounded-xl"
                      />
                      <input
                        type="text"
                        required
                        value={transactionId}
                        onChange={(e) => setTransactionId(e.target.value)}
                        placeholder={`${paymentMethod} Transaction ID (TrxID) *`}
                        className="input input-bordered input-sm w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 rounded-xl uppercase"
                      />
                    </>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting || cart.length === 0}
                  className="btn w-full bg-gradient-to-r from-[#5025D1] to-[#673DE6] hover:from-[#673DE6] hover:to-[#8C85FF] text-white border-none rounded-xl font-bold shadow-lg"
                >
                  <FaLock size={13} />
                  {submitting ? 'অর্ডার প্রসেস হচ্ছে...' : `নিরাপদে অর্ডার কনফার্ম করুন (৳${total})`}
                </button>
              </form>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default HomeDeliveryClient;
