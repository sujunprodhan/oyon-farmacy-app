'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  FaBuilding,
  FaCalendarAlt,
  FaCapsules,
  FaExternalLinkAlt,
  FaFlask,
  FaInfoCircle,
  FaMoneyBillWave,
  FaPlus,
  FaSearch,
  FaShieldAlt,
  FaTimes,
  FaWarehouse,
} from 'react-icons/fa';
import { updateMedicine } from '@/actions/server/medicine';
import { searchProducts } from '@/actions/server/product';
import { useToast } from '@/components/ui/ToastProvider';
import {
  getCategoryBangla,
  getExpiryStatusBangla,
  getStockStatusBangla,
  getUnitBangla,
} from '@/lib/medicineBangla';
import { formatExpiryMonth, normalizeExpiryMonth } from '@/lib/expiryFormat';

const PAGE_SIZE = 60;

const MedicinesCatalog = ({ shopMedicines = [], initialTotal = 0, catalogMeta }) => {
  const { data: session } = useSession();
  const toast = useToast();
  const isAdmin = session?.user?.role === 'admin';

  const [medicines, setMedicines] = useState(shopMedicines);
  const [totalMatches, setTotalMatches] = useState(initialTotal || shopMedicines.length);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedCompany, setSelectedCompany] = useState('All');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedMedicine, setSelectedMedicine] = useState(null);

  const [myPrice, setMyPrice] = useState('');
  const [myPackSize, setMyPackSize] = useState('1');
  const [myBoxPrice, setMyBoxPrice] = useState('');
  const [myStock, setMyStock] = useState('');
  const [myBatchNo, setMyBatchNo] = useState('');
  const [myExpiry, setMyExpiry] = useState('');
  const [saving, setSaving] = useState(false);

  const isFirstRender = useRef(true);
  const reqIdRef = useRef(0);

  const totalCatalogCount = catalogMeta?.totalCount ?? totalMatches;
  const allCategories = catalogMeta?.allCategories ?? ['All'];
  const topCategories = catalogMeta?.topCategories ?? ['All'];
  const companies = catalogMeta?.companies ?? ['All'];

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const currentReq = ++reqIdRef.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchProducts({
          q: search,
          category: selectedCategory,
          company: selectedCompany,
          skip: 0,
          limit: PAGE_SIZE,
        });
        if (currentReq === reqIdRef.current && res?.ok) {
          setMedicines(res.items || []);
          setTotalMatches(res.total || 0);
        }
      } finally {
        if (currentReq === reqIdRef.current) {
          setLoading(false);
        }
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [search, selectedCategory, selectedCompany]);

  const handleLoadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await searchProducts({
        q: search,
        category: selectedCategory,
        company: selectedCompany,
        skip: medicines.length,
        limit: PAGE_SIZE,
      });
      if (res?.ok && res.items?.length) {
        setMedicines((prev) => [...prev, ...res.items]);
        setTotalMatches(res.total || totalMatches);
      }
    } finally {
      setLoadingMore(false);
    }
  };

  const visibleMedicines = medicines;

  const openMedicineModal = (med) => {
    setSelectedMedicine(med);
    setMyPrice(med.price !== undefined && med.price !== null ? String(med.price) : '0');
    setMyPackSize(med.packSize ? String(med.packSize) : '1');
    setMyBoxPrice(med.boxPrice ? String(med.boxPrice) : '');
    setMyStock(med.stock !== undefined && med.stock !== null ? String(med.stock) : '0');
    setMyBatchNo(med.batchNo || '');
    setMyExpiry(normalizeExpiryMonth(med.expiryDate || ''));
  };

  const setExpiryOffsetMonths = (months) => {
    const d = new Date();
    d.setMonth(d.getMonth() + months);
    setMyExpiry(d.toISOString().slice(0, 7));
  };

  const handleUpdateInModal = async (e) => {
    e.preventDefault();
    if (!selectedMedicine) return;
    setSaving(true);
    const res = await updateMedicine(selectedMedicine._id, {
      name: selectedMedicine.name || selectedMedicine.title,
      companyName: selectedMedicine.companyName || '',
      genericName: selectedMedicine.genericName || '',
      category: selectedMedicine.category || 'Tablet',
      mg: selectedMedicine.mg || '',
      unit: selectedMedicine.unit || 'Pcs',
      price: myPrice,
      packSize: myPackSize,
      boxPrice: myBoxPrice,
      stock: myStock,
      batchNo: myBatchNo,
      expiryDate: normalizeExpiryMonth(myExpiry),
    });
    setSaving(false);
    if (!res.ok) {
      toast.error('আপডেট করা যায়নি', res.message);
      return;
    }
    const updatedMed = { ...selectedMedicine, ...res.medicine };
    setMedicines((prev) => prev.map((m) => (m._id === selectedMedicine._id ? updatedMed : m)));
    setSelectedMedicine(updatedMed);
    toast.success('আপডেট হয়েছে!', `${updatedMed.name} (৳${updatedMed.price})`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6 text-white">
      <div className="hostinger-gradient rounded-2xl p-6 text-white shadow-xl border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-card">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
            Medicine Directory
          </span>
          <h1 className="text-2xl font-bold mt-2">
            All Medicines ({totalCatalogCount.toLocaleString()})
          </h1>
          <p className="text-sm text-white/80">
            যেকোনো ওষুধে ক্লিক করলে বাংলায় বিস্তারিত তথ্য দেখতে পারবেন।
          </p>
        </div>
        <Link
          href="/pos"
          className="btn bg-white text-[#2F1C6A] hover:bg-[#F4F5FF] border-none rounded-xl font-semibold px-5 shrink-0"
        >
          Open POS Billing
        </Link>
      </div>

      <div className="bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-4 shadow-xl space-y-3 animate-card">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <FaSearch
              size={14}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45"
            />
            <input
              type="text"
              autoComplete="off"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
              }}
              placeholder="ওষুধের নাম, কোম্পানি, জেনেরিক, mg দিয়ে খুঁজুন..."
              className="input input-bordered input-sm w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none pl-9 rounded-xl h-10"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
            }}
            className="select select-bordered select-sm bg-[#0E0C1D] border-white/15 text-white focus:border-[#8C85FF] focus:outline-none rounded-xl h-10 md:w-52"
          >
            {allCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? `All Categories (${allCategories.length - 1})` : cat}
              </option>
            ))}
          </select>

          <select
            value={selectedCompany}
            onChange={(e) => {
              setSelectedCompany(e.target.value);
            }}
            className="select select-bordered select-sm bg-[#0E0C1D] border-white/15 text-white focus:border-[#8C85FF] focus:outline-none rounded-xl h-10 md:w-56"
          >
            {companies.map((comp) => (
              <option key={comp} value={comp}>
                {comp === 'All' ? `All Companies (${companies.length - 1})` : comp}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {topCategories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                }}
                className={`btn btn-xs rounded-lg border-none px-3 h-7 ${
                  active
                    ? 'bg-[#673DE6] text-white'
                    : 'bg-white/10 text-white/80 hover:bg-white/20'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-12 text-center shadow-xl">
          <span className="loading loading-spinner loading-md text-[#8C85FF]" />
          <p className="text-sm text-white/70 mt-2">ওষুধ খোঁজা হচ্ছে...</p>
        </div>
      ) : visibleMedicines.length === 0 ? (
        <div className="bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-12 text-center shadow-xl animate-card">
          <div className="w-12 h-12 rounded-2xl bg-[#673DE6]/25 text-[#A5B4FC] flex items-center justify-center mx-auto mb-3">
            <FaCapsules size={22} />
          </div>
          <h2 className="text-lg font-bold text-white">কোনো ওষুধ পাওয়া যায়নি</h2>
          <p className="text-sm text-white/60 mt-1">
            অন্য নাম, ক্যাটাগরি বা কোম্পানি দিয়ে খুঁজে দেখুন।
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-xs font-medium text-white/70 px-1">
            <span>
              দেখানো হচ্ছে {visibleMedicines.length.toLocaleString()} /{' '}
              {totalMatches.toLocaleString()} টি ওষুধ
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleMedicines.map((med, idx) => {
              const stock = Number(med.stock ?? 0);
              return (
                <button
                  key={med._id}
                  type="button"
                  onClick={() => openMedicineModal(med)}
                  style={{ animationDelay: `${Math.min(idx, 12) * 35}ms` }}
                  className="text-left animate-card bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-5 shadow-lg hover:shadow-2xl hover:border-[#8C85FF] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-lg font-bold text-white leading-snug">
                        {med.name || med.title}
                        {med.mg ? (
                          <span className="ml-1.5 text-xs font-semibold text-[#C4B5FD] bg-[#673DE6]/30 px-2 py-0.5 rounded-full">
                            {med.mg}
                          </span>
                        ) : null}
                      </h2>
                      <span className="badge badge-sm bg-[#673DE6]/30 text-[#C4B5FD] border-none shrink-0">
                        {med.category || 'Tablet'}
                      </span>
                    </div>

                    <p className="text-sm text-white/60 mt-1">
                      {med.genericName || 'উল্লেখ নেই'}
                    </p>

                    <div className="mt-3 text-xs text-white/65 space-y-1">
                      {med.companyName && (
                        <p>
                          <span className="font-semibold text-white/90">Company:</span>{' '}
                          {med.companyName}
                        </p>
                      )}
                      {med.batchNo && (
                        <p>
                          <span className="font-semibold text-white/90">Batch No:</span>{' '}
                          {med.batchNo}
                        </p>
                      )}
                      {med.expiryDate && (
                        <p>
                          <span className="font-semibold text-white/90">Expiry:</span>{' '}
                          {formatExpiryMonth(med.expiryDate)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between w-full">
                    <div>
                      <span className="text-xl font-extrabold text-[#A5B4FC]">
                        ৳{Number(med.price ?? 0).toFixed(2)}
                      </span>
                      <span className="text-xs text-white/55 ml-1">/ {med.unit || 'Pcs'}</span>
                    </div>

                    <span
                      className={`badge badge-sm border-none font-semibold ${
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
                </button>
              );
            })}
          </div>

          {visibleMedicines.length < totalMatches && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={loadingMore}
                onClick={handleLoadMore}
                className="btn bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-xl px-8 font-semibold"
              >
                {loadingMore
                  ? 'লোড হচ্ছে...'
                  : `আরও দেখুন (${(totalMatches - visibleMedicines.length).toLocaleString()} টি বাকি)`}
              </button>
            </div>
          )}
        </>
      )}

      {selectedMedicine && (
        <div
          onClick={() => setSelectedMedicine(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start sm:items-center justify-center p-4 pt-20 sm:pt-6 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[86vh] overflow-y-auto bg-[#17142B] border border-white/15 rounded-3xl shadow-2xl animate-card text-white my-auto"
          >
            <div className="hostinger-gradient p-6 flex items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold bg-white/15 px-3 py-1 rounded-full">
                  <FaInfoCircle size={12} />
                  ওষুধের বিস্তারিত তথ্য (বাংলা)
                </span>
                <h2 className="text-2xl font-bold mt-2">
                  {selectedMedicine.name || selectedMedicine.title}
                  {selectedMedicine.mg ? (
                    <span className="ml-2 text-sm font-semibold bg-white/20 px-2.5 py-0.5 rounded-full">
                      {selectedMedicine.mg}
                    </span>
                  ) : null}
                </h2>
                <p className="text-sm text-white/80 mt-1">
                  ধরণ: {getCategoryBangla(selectedMedicine.category)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMedicine(null)}
                aria-label="Close"
                className="btn btn-sm btn-circle bg-white/15 hover:bg-white/25 border-none text-white"
              >
                <FaTimes />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {(() => {
                const stockInfo = getStockStatusBangla(selectedMedicine.stock);
                const expiryInfo = getExpiryStatusBangla(selectedMedicine.expiryDate);
                return (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 flex items-start gap-3">
                        <span className="w-9 h-9 rounded-xl bg-[#673DE6]/30 text-[#C4B5FD] flex items-center justify-center shrink-0">
                          <FaFlask size={15} />
                        </span>
                        <div>
                          <p className="text-xs text-white/60">জেনেরিক নাম (উপাদান)</p>
                          <p className="text-sm font-bold text-white mt-0.5">
                            {selectedMedicine.genericName || 'উল্লেখ করা হয়নি'}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 flex items-start gap-3">
                        <span className="w-9 h-9 rounded-xl bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0">
                          <FaBuilding size={15} />
                        </span>
                        <div>
                          <p className="text-xs text-white/60">প্রস্তুতকারক কোম্পানি</p>
                          <p className="text-sm font-bold text-white mt-0.5">
                            {selectedMedicine.companyName || 'উল্লেখ করা হয়নি'}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 flex items-start gap-3">
                        <span className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                          <FaMoneyBillWave size={15} />
                        </span>
                        <div>
                          <p className="text-xs text-white/60">বিক্রয় মূল্য</p>
                          <p className="text-lg font-extrabold text-emerald-300 mt-0.5">
                            ৳{Number(selectedMedicine.price ?? 0).toFixed(2)}{' '}
                            <span className="text-xs font-normal text-white/60">
                              / প্রতি {getUnitBangla(selectedMedicine.unit)}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 flex items-start gap-3">
                        <span className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
                          <FaWarehouse size={15} />
                        </span>
                        <div>
                          <p className="text-xs text-white/60">বর্তমান স্টক অবস্থা</p>
                          <p
                            className={`text-sm font-bold mt-0.5 ${
                              stockInfo.tone === 'ok'
                                ? 'text-emerald-300'
                                : stockInfo.tone === 'low'
                                  ? 'text-amber-300'
                                  : 'text-rose-300'
                            }`}
                          >
                            {stockInfo.label}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-300 flex items-center justify-center shrink-0">
                          <FaCalendarAlt size={15} />
                        </span>
                        <div>
                          <p className="text-xs text-white/60">মেয়াদ উত্তীর্ণের তারিখ</p>
                          <p
                            className={`text-sm font-bold mt-0.5 ${
                              expiryInfo.tone === 'expired'
                                ? 'text-rose-300'
                                : expiryInfo.tone === 'soon'
                                  ? 'text-amber-300'
                                  : 'text-white'
                            }`}
                          >
                            {expiryInfo.label}
                          </p>
                        </div>
                      </div>
                      {selectedMedicine.mg && (
                        <span className="badge bg-[#673DE6]/30 text-[#C4B5FD] border-none font-semibold">
                          মাত্রা: {selectedMedicine.mg}
                        </span>
                      )}
                    </div>

                    {(selectedMedicine.indication || selectedMedicine.drugClass) && (
                      <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {selectedMedicine.drugClass && (
                          <div>
                            <p className="text-white/60">ওষুধের শ্রেণি (Drug Class)</p>
                            <p className="font-bold text-[#C4B5FD] mt-0.5">
                              {selectedMedicine.drugClass}
                            </p>
                          </div>
                        )}
                        {selectedMedicine.indication && (
                          <div>
                            <p className="text-white/60">ব্যবহারের ক্ষেত্র (Indication)</p>
                            <p className="font-bold text-emerald-300 mt-0.5">
                              {selectedMedicine.indication}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="rounded-2xl bg-[#0E0C1D] border border-white/10 p-4 text-xs text-white/75 space-y-1.5">
                      <p className="font-bold text-[#C4B5FD] flex items-center gap-1.5 text-sm">
                        <FaShieldAlt size={13} />
                        ব্যবহারবিধি ও সতর্কতা
                      </p>
                      <p>
                        • এই ওষুধটি ({selectedMedicine.name || selectedMedicine.title}) কেবলমাত্র
                        রেজিস্টার্ড চিকিৎসকের পরামর্শ অনুযায়ী নির্ধারিত মাত্রায় সেবন করুন।
                      </p>
                      <p>
                        • শিশুদের নাগালের বাইরে, আলো ও আর্দ্রতা থেকে দূরে ঠান্ডা ও শুষ্ক স্থানে
                        সংরক্ষণ করুন।
                      </p>
                    </div>

                    {isAdmin && (
                      <form
                        onSubmit={handleUpdateInModal}
                        className="rounded-2xl bg-[#0E0C1D] border border-[#8C85FF]/30 p-4 space-y-3"
                      >
                        <p className="text-xs font-bold text-[#C4B5FD]">
                          দাম, স্টক ও মেয়াদ আপডেট করুন
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className="block text-[10px] text-white/60 mb-1">
                              দাম (৳) *
                            </label>
                            <input
                              type="number"
                              required
                              min={0}
                              step="0.01"
                              value={myPrice}
                              onChange={(e) => setMyPrice(e.target.value)}
                              className="input input-bordered input-sm w-full bg-[#17142B] border-white/15 text-white rounded-xl"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-white/60 mb-1">
                              প্যাক সাইজ (১ বক্সে পিস)
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={myPackSize}
                              onChange={(e) => setMyPackSize(e.target.value)}
                              placeholder="যেমন: 50"
                              className="input input-bordered input-sm w-full bg-[#17142B] border-white/15 text-white rounded-xl"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-white/60 mb-1">
                              বক্স দাম (Box/TP ৳)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={myBoxPrice}
                              onChange={(e) => setMyBoxPrice(e.target.value)}
                              placeholder="ঐচ্ছিক"
                              className="input input-bordered input-sm w-full bg-[#17142B] border-white/15 text-white rounded-xl"
                            />
                            {Number(myBoxPrice) > 0 && Number(myPackSize) > 1 && (
                              <p className="text-[10px] text-emerald-300 mt-1 font-semibold">
                                ১ পিস: ৳{(Number(myBoxPrice) / Number(myPackSize)).toFixed(2)}
                              </p>
                            )}
                          </div>
                          <div>
                            <label className="block text-[10px] text-white/60 mb-1">
                              স্টক সংখ্যা *
                            </label>
                            <input
                              type="number"
                              required
                              min={0}
                              value={myStock}
                              onChange={(e) => setMyStock(e.target.value)}
                              className="input input-bordered input-sm w-full bg-[#17142B] border-white/15 text-white rounded-xl"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-white/60 mb-1">
                              ব্যাচ নং (Batch No)
                            </label>
                            <input
                              type="text"
                              value={myBatchNo}
                              onChange={(e) => setMyBatchNo(e.target.value)}
                              placeholder="যেমন: B-2027-01"
                              className="input input-bordered input-sm w-full bg-[#17142B] border-white/15 text-white placeholder:text-white/35 rounded-xl"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-white/60 mb-1">
                              মেয়াদ (মাস ও বছর)
                            </label>
                            <input
                              type="month"
                              value={normalizeExpiryMonth(myExpiry)}
                              onChange={(e) => setMyExpiry(e.target.value)}
                              className="input input-bordered input-sm w-full bg-[#17142B] border-white/15 text-white rounded-xl"
                            />
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] text-white/55">দ্রুত মেয়াদ:</span>
                            <button
                              type="button"
                              onClick={() => setExpiryOffsetMonths(6)}
                              className="btn btn-xs bg-white/10 hover:bg-white/20 text-white border-none rounded-lg"
                            >
                              +৬ মাস
                            </button>
                            <button
                              type="button"
                              onClick={() => setExpiryOffsetMonths(12)}
                              className="btn btn-xs bg-white/10 hover:bg-white/20 text-white border-none rounded-lg"
                            >
                              +১ বছর
                            </button>
                            <button
                              type="button"
                              onClick={() => setExpiryOffsetMonths(24)}
                              className="btn btn-xs bg-white/10 hover:bg-white/20 text-white border-none rounded-lg"
                            >
                              +২ বছর
                            </button>
                          </div>
                          <button
                            type="submit"
                            disabled={saving}
                            className="btn btn-sm bg-gradient-to-r from-[#5025D1] to-[#673DE6] hover:from-[#673DE6] hover:to-[#8C85FF] text-white border-none rounded-xl font-semibold"
                          >
                            <FaPlus size={11} />
                            {saving ? 'সেভ হচ্ছে...' : 'দাম ও মেয়াদ সেভ করুন'}
                          </button>
                        </div>
                      </form>
                    )}
                  </>
                );
              })()}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <Link
                  href={`/product/${selectedMedicine._id}`}
                  className="btn btn-sm bg-white/10 hover:bg-white/20 text-white border border-white/15 rounded-xl"
                >
                  <FaExternalLinkAlt size={11} />
                  সম্পূর্ণ পেজ দেখুন
                </Link>
                <Link
                  href={`/order?med=${selectedMedicine._id}`}
                  className="btn btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-none rounded-xl"
                >
                  হোম ডেলিভারি অর্ডার করুন
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MedicinesCatalog;
