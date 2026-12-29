'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FaBuilding,
  FaClipboardList,
  FaDownload,
  FaPlus,
  FaPrint,
  FaSearch,
  FaTrash,
} from 'react-icons/fa';
import { searchProducts } from '@/actions/server/product';

const PAGE_SIZE = 40;

const ShortListClient = ({ initialMedicines = [], initialTotal = 0, catalogMeta }) => {
  const [medicines, setMedicines] = useState(initialMedicines);
  const [totalMatches, setTotalMatches] = useState(initialTotal || initialMedicines.length);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedCompany, setSelectedCompany] = useState('All');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const isFirstRender = useRef(true);
  const reqIdRef = useRef(0);

  const [shortList, setShortList] = useState(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem('oyon_short_list_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [printCompany, setPrintCompany] = useState('All');

  useEffect(() => {
    try {
      localStorage.setItem('oyon_short_list_v1', JSON.stringify(shortList));
    } catch {
      // ignore storage errors
    }
  }, [shortList]);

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

  const totalCatalogCount = catalogMeta?.totalCount ?? totalMatches;
  const topCategories = catalogMeta?.topCategories ?? ['All'];
  const companies = catalogMeta?.companies ?? ['All'];
  const visibleMedicines = medicines;

  const addToShortList = (med) => {
    const key = med._id;
    setShortList((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) => (item.key === key ? { ...item, qty: item.qty + 1 } : item));
      }
      return [
        ...prev,
        {
          key,
          product_name: `${med.name || med.title}${med.mg ? ` (${med.mg})` : ''}`,
          generic_name: med.genericName || 'Not available',
          category: med.category || 'Tablet',
          company: med.companyName || 'Other Company',
          qty: 1,
        },
      ];
    });
  };

  const updateQty = (key, nextQty) => {
    const clean = Math.max(1, Number(nextQty) || 1);
    setShortList((prev) => prev.map((i) => (i.key === key ? { ...i, qty: clean } : i)));
  };

  const removeFromShortList = (key) => {
    setShortList((prev) => prev.filter((i) => i.key !== key));
  };

  const groupedByCompany = useMemo(() => {
    const map = new Map();
    for (const item of shortList) {
      const comp = item.company || 'Other Company';
      if (!map.has(comp)) map.set(comp, []);
      map.get(comp).push(item);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [shortList]);

  const visibleGroups = useMemo(() => {
    if (printCompany === 'All') return groupedByCompany;
    return groupedByCompany.filter(([comp]) => comp === printCompany);
  }, [groupedByCompany, printCompany]);

  const handleDownloadCsv = () => {
    if (visibleGroups.length === 0) return;
    const rows = [['Company', 'Medicine Name', 'Category', 'Generic', 'Order Qty']];
    for (const [company, list] of visibleGroups) {
      for (const item of list) {
        rows.push([
          company,
          item.product_name,
          item.category,
          item.generic_name,
          String(item.qty),
        ]);
      }
    }
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `oyon-pharmacy-short-list-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6 text-white">
      <div className="no-print hostinger-gradient rounded-2xl p-6 text-white shadow-xl border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-card">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
            Company-Wise Order Sheet
          </span>
          <h1 className="text-2xl font-bold mt-2">
            Short Medicine List ({totalCatalogCount.toLocaleString()})
          </h1>
          <p className="text-sm text-white/80">
            ওষুধগুলো শর্ট লিস্টে যোগ করুন — কোম্পানি অনুযায়ী সাজিয়ে প্রিন্ট বা ডাউনলোড করে কোম্পানির
            প্রতিনিধিকে দিন।
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            disabled={visibleGroups.length === 0}
            onClick={() => window.print()}
            className="btn btn-sm bg-white text-[#2F1C6A] hover:bg-[#F4F5FF] border-none rounded-xl font-semibold"
          >
            <FaPrint size={13} />
            Print Short List
          </button>
          <button
            type="button"
            disabled={visibleGroups.length === 0}
            onClick={handleDownloadCsv}
            className="btn btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-none rounded-xl font-semibold"
          >
            <FaDownload size={13} />
            Download CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-4 shadow-xl space-y-3 animate-card">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <FaSearch
              size={14}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
              }}
              placeholder="ওষুধের নাম, কোম্পানি, জেনেরিক বা mg দিয়ে খুঁজুন..."
              className="input input-bordered input-sm w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 pl-9 rounded-xl h-10"
            />
          </div>

          <select
            value={selectedCompany}
            onChange={(e) => {
              setSelectedCompany(e.target.value);
            }}
            className="select select-bordered select-sm bg-[#0E0C1D] border-white/15 text-white rounded-xl h-10 md:w-64"
          >
            {companies.map((c) => (
              <option key={c} value={c}>
                {c === 'All' ? `সব কোম্পানি (${companies.length - 1})` : c}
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="no-print lg:col-span-7 space-y-4">
          {loading ? (
            <div className="bg-[#17142B]/95 rounded-2xl border border-white/10 p-12 text-center text-sm text-white/65">
              <span className="loading loading-spinner loading-md text-[#8C85FF]" />
              <p className="mt-2">ওষুধ খোঁজা হচ্ছে...</p>
            </div>
          ) : visibleMedicines.length === 0 ? (
            <div className="bg-[#17142B]/95 rounded-2xl border border-white/10 p-12 text-center text-sm text-white/65">
              কোনো ওষুধ পাওয়া যায়নি।
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {visibleMedicines.map((med) => (
                  <div
                    key={med._id}
                    className="bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-5 shadow-lg flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-base font-bold text-white leading-snug">
                          {med.name || med.title} {med.mg ? `(${med.mg})` : ''}
                        </h2>
                        <span className="badge badge-sm bg-[#673DE6]/30 text-[#C4B5FD] border-none shrink-0">
                          {med.category || 'Tablet'}
                        </span>
                      </div>
                      <p className="text-xs text-white/60 mt-1">{med.genericName || '-'}</p>
                      <p className="text-xs text-white/75 mt-2">
                        <span className="font-semibold text-white">Company:</span>{' '}
                        {med.companyName || '-'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => addToShortList(med)}
                      className="btn btn-sm w-full bg-gradient-to-r from-[#5025D1] to-[#673DE6] hover:from-[#673DE6] hover:to-[#8C85FF] text-white border-none rounded-xl font-semibold"
                    >
                      <FaPlus size={11} />
                      Add to Short List
                    </button>
                  </div>
                ))}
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
        </div>

        {/* Right: Company-Wise Printable Short List */}
        <div
          id="printable-invoice"
          className="lg:col-span-5 bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-5 shadow-xl space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-[#673DE6]/25 text-[#A5B4FC] flex items-center justify-center no-print">
                <FaClipboardList size={14} />
              </span>
              <div>
                <h2 className="text-lg font-bold text-white">
                  Oyon Pharmacy — Short List ({shortList.length})
                </h2>
                <p className="text-[11px] text-white/60">
                  Date: {new Date().toLocaleDateString('en-GB')} • Company-wise Order
                </p>
              </div>
            </div>

            {shortList.length > 0 && (
              <button
                type="button"
                onClick={() => setShortList([])}
                className="no-print btn btn-xs btn-ghost text-rose-400 hover:bg-rose-500/15"
              >
                Clear All
              </button>
            )}
          </div>

          {groupedByCompany.length > 0 && (
            <div className="no-print flex items-center gap-2">
              <FaBuilding size={12} className="text-white/50 shrink-0" />
              <select
                value={printCompany}
                onChange={(e) => setPrintCompany(e.target.value)}
                className="select select-bordered select-xs w-full bg-[#0E0C1D] border-white/15 text-white rounded-lg"
              >
                <option value="All">সব কোম্পানি প্রিন্ট/ডাউনলোড ({groupedByCompany.length})</option>
                {groupedByCompany.map(([comp, list]) => (
                  <option key={comp} value={comp}>
                    {comp} ({list.length})
                  </option>
                ))}
              </select>
            </div>
          )}

          {visibleGroups.length === 0 ? (
            <div className="text-center py-10 text-xs text-white/55 border border-dashed border-white/15 rounded-xl bg-[#0E0C1D]/60">
              শর্ট লিস্ট খালি। বাম পাশ থেকে &quot;Add to Short List&quot; চাপুন।
            </div>
          ) : (
            <div className="space-y-4">
              {visibleGroups.map(([company, list]) => (
                <div
                  key={company}
                  className="rounded-xl border border-white/10 bg-[#1F1B38] p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <h3 className="text-sm font-extrabold text-[#C4B5FD]">{company}</h3>
                    <span className="text-[11px] text-white/60">{list.length} items</span>
                  </div>

                  <div className="space-y-2">
                    {list.map((item) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-2 text-xs bg-[#0E0C1D]/70 rounded-lg p-2 border border-white/10"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-white truncate">{item.product_name}</p>
                          <p className="text-[10px] text-white/55 truncate">
                            {item.category} • {item.generic_name}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <input
                            type="number"
                            min={1}
                            value={item.qty}
                            onChange={(e) => updateQty(item.key, e.target.value)}
                            className="input input-bordered input-xs w-14 text-center bg-[#17142B] border-white/15 text-white rounded"
                          />
                          <button
                            type="button"
                            onClick={() => removeFromShortList(item.key)}
                            className="no-print btn btn-ghost btn-xs text-rose-400 px-1.5"
                          >
                            <FaTrash size={10} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ShortListClient;
