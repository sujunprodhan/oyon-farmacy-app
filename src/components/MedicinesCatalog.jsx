'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { FaCapsules, FaSearch } from 'react-icons/fa';

const PAGE_SIZE = 60;

const MedicinesCatalog = ({ initialMedicines = [] }) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedCompany, setSelectedCompany] = useState('All');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Build dynamic categories sorted by medicine count
  const { allCategories, topCategories } = useMemo(() => {
    const counts = new Map();
    initialMedicines.forEach((m) => {
      const cat = (m.category || 'Tablet').trim();
      if (cat) counts.set(cat, (counts.get(cat) || 0) + 1);
    });
    const sorted = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
    return {
      allCategories: ['All', ...sorted],
      topCategories: ['All', ...sorted.slice(0, 8)],
    };
  }, [initialMedicines]);

  const companies = useMemo(() => {
    const set = new Set();
    initialMedicines.forEach((m) => {
      if (m.companyName?.trim()) set.add(m.companyName.trim());
    });
    return ['All', ...Array.from(set).sort()];
  }, [initialMedicines]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialMedicines.filter((med) => {
      const matchesCategory =
        selectedCategory === 'All' ||
        (med.category || 'Tablet').trim().toLowerCase() === selectedCategory.toLowerCase();
      if (!matchesCategory) return false;

      const matchesCompany =
        selectedCompany === 'All' ||
        (med.companyName || '').trim().toLowerCase() === selectedCompany.toLowerCase();
      if (!matchesCompany) return false;

      if (!q) return true;
      return (
        med.name?.toLowerCase().includes(q) ||
        med.title?.toLowerCase().includes(q) ||
        med.companyName?.toLowerCase().includes(q) ||
        med.genericName?.toLowerCase().includes(q) ||
        med.mg?.toLowerCase().includes(q)
      );
    });
  }, [initialMedicines, search, selectedCategory, selectedCompany]);

  const visibleMedicines = filtered.slice(0, visibleCount);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Top Hostinger-style Banner */}
      <div className="hostinger-gradient rounded-2xl p-6 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
            Medicine Directory
          </span>
          <h1 className="text-2xl font-bold mt-2">
            All Medicines ({initialMedicines.length.toLocaleString()})
          </h1>
          <p className="text-sm text-white/80">
            Browse all medicines, companies, strengths (MG), prices (৳), and live stock.
          </p>
        </div>
        <Link
          href="/pos"
          className="btn bg-white text-[#2F1C6A] hover:bg-[#F4F5FF] border-none rounded-xl font-semibold px-5 shrink-0"
        >
          Open POS Billing
        </Link>
      </div>

      {/* Search, Company & Dynamic Category Filter */}
      <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-4 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <FaSearch
              size={14}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B7280]"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Search name, company, generic, mg..."
              className="input input-bordered input-sm w-full bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none pl-9 rounded-xl h-10"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            className="select select-bordered select-sm bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-xl h-10 md:w-52"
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
              setVisibleCount(PAGE_SIZE);
            }}
            className="select select-bordered select-sm bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-xl h-10 md:w-56"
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
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`btn btn-xs rounded-lg border-none px-3 h-7 ${
                  active
                    ? 'bg-[#673DE6] text-white'
                    : 'bg-[#F4F5FF] text-[#2F1C6A] hover:bg-[#E5E7FB]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Medicine Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-12 text-center shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-[#F4F5FF] text-[#673DE6] flex items-center justify-center mx-auto mb-3">
            <FaCapsules size={22} />
          </div>
          <h2 className="text-lg font-bold text-[#2F1C6A]">No medicines found</h2>
          <p className="text-sm text-[#6B7280] mt-1">
            Try a different search term, category, or company.
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-xs font-medium text-[#2F1C6A] px-1">
            <span>
              Showing {visibleMedicines.length.toLocaleString()} of{' '}
              {filtered.length.toLocaleString()} matching medicines
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleMedicines.map((med) => {
              const stock = Number(med.stock ?? 0);
              return (
                <div
                  key={med._id}
                  className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-5 shadow-sm hover:shadow-md hover:border-[#8C85FF] transition-all flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-lg font-bold text-[#2F1C6A] leading-snug">
                        {med.name || med.title}
                        {med.mg ? (
                          <span className="ml-1.5 text-xs font-semibold text-[#673DE6] bg-[#F4F5FF] px-2 py-0.5 rounded-full">
                            {med.mg}
                          </span>
                        ) : null}
                      </h2>
                      <span className="badge badge-sm bg-[#F4F5FF] text-[#673DE6] border-none shrink-0">
                        {med.category || 'Tablet'}
                      </span>
                    </div>

                    <p className="text-sm text-[#6B7280] mt-1">
                      {med.genericName || 'Generic not specified'}
                    </p>

                    <div className="mt-3 text-xs text-[#6B7280] space-y-1">
                      {med.companyName && (
                        <p>
                          <span className="font-semibold text-[#2F1C6A]">Company:</span>{' '}
                          {med.companyName}
                        </p>
                      )}
                      {med.expiryDate && (
                        <p>
                          <span className="font-semibold text-[#2F1C6A]">Expiry:</span>{' '}
                          {med.expiryDate}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E5E7FB] flex items-center justify-between">
                    <div>
                      <span className="text-xl font-extrabold text-[#673DE6]">
                        ৳{Number(med.price ?? 0).toFixed(2)}
                      </span>
                      <span className="text-xs text-[#6B7280] ml-1">/ {med.unit || 'Pcs'}</span>
                    </div>

                    <span
                      className={`badge badge-sm border-none font-semibold ${
                        stock > 10
                          ? 'bg-emerald-100 text-emerald-800'
                          : stock > 0
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {stock > 0 ? `In Stock: ${stock}` : 'Out of Stock'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {visibleCount < filtered.length && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="btn bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-xl px-8"
              >
                Load More ({(filtered.length - visibleCount).toLocaleString()} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default MedicinesCatalog;
