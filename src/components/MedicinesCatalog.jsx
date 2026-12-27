 
 
 
 
 
 'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  FaBuilding,
  FaCapsules,
  FaFlask,
  FaInfoCircle,
  FaMoneyBillWave,
  FaPlus,
  FaSearch,
  FaTimes,
} from 'react-icons/fa';
import { addMedicine } from '@/actions/server/medicine';
import { browseOushodhCatalog } from '@/actions/server/oushodh';
import { useToast } from '@/components/ui/ToastProvider';
import { getCategoryBangla } from '@/lib/medicineBangla';

const CATEGORY_FILTERS = [
  { value: '', label: 'সব ধরণ (All)' },
  { value: 'Tablet', label: 'Tablet (ট্যাবলেট)' },
  { value: 'Capsule', label: 'Capsule (ক্যাপসুল)' },
  { value: 'Syrup', label: 'Syrup (সিরাপ)' },
  { value: 'Suspension', label: 'Suspension (সাসপেনশন)' },
  { value: 'Injection', label: 'Injection (ইনজেকশন)' },
  { value: 'Drops', label: 'Drops (ড্রপস)' },
  { value: 'Ointment', label: 'Ointment (মলম)' },
  { value: 'Cream', label: 'Cream (ক্রিম)' },
  { value: 'Inhaler', label: 'Inhaler (ইনহেলার)' },
];

const TOP_COMPANIES = [
  { id: '41968', name: 'Square Pharmaceuticals PLC' },
  { id: '1310', name: 'Square Formulations Ltd.' },
  { id: '39', name: 'Beximco Pharmaceuticals PLC.' },
  { id: '13', name: 'Incepta Pharmaceuticals Ltd.' },
  { id: '40', name: 'Renata PLC' },
  { id: '22', name: 'Opsonin Pharma Limited' },
  { id: '23', name: 'Eskayef Pharmaceuticals Ltd.' },
  { id: '637', name: 'The ACME Laboratories Ltd.' },
  { id: '10', name: 'Healthcare Pharmaceuticals Ltd.' },
];

const MedicinesCatalog = ({ shopMedicines = [] }) => {
  const { data: session } = useSession();
  const toast = useToast();
  const isAdmin = session?.user?.role === 'admin';

  const [localShopMedicines, setLocalShopMedicines] = useState(shopMedicines);
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedForm, setSelectedForm] = useState('');
  const [selectedManufacturer, setSelectedManufacturer] = useState('');
  const [knownCompanies, setKnownCompanies] = useState(TOP_COMPANIES);
  const [items, setItems] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [nextOffset, setNextOffset] = useState(null);
  const [catalogTotal, setCatalogTotal] = useState(58891);
  const [matchedTotal, setMatchedTotal] = useState(58891);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedMedicine, setSelectedMedicine] = useState(null);

  const [myPrice, setMyPrice] = useState('');
  const [myStock, setMyStock] = useState('50');
  const [myExpiry, setMyExpiry] = useState('');
  const [savingToShop, setSavingToShop] = useState(false);

  const shopMap = useMemo(() => {
    const byUuid = new Map();
    const byName = new Map();
    for (const m of localShopMedicines) {
      if (m.oushodhUuid) byUuid.set(m.oushodhUuid, m);
      if (m.name) byName.set(m.name.trim().toLowerCase(), m);
    }
    return { byUuid, byName };
  }, [localShopMedicines]);

  const getShopRecord = (med) =>
    (med.uuid && shopMap.byUuid.get(med.uuid)) ||
    shopMap.byName.get((med.product_name || '').trim().toLowerCase()) ||
    null;

  const handleSaveToMyShop = async (e) => {
    e.preventDefault();
    if (!selectedMedicine) return;
    setSavingToShop(true);
    const res = await addMedicine({
      name: selectedMedicine.product_name,
      companyName:
        selectedMedicine.manufacturer_name === 'Not available'
          ? ''
          : selectedMedicine.manufacturer_name,
      genericName:
        selectedMedicine.generic_name === 'Not available'
          ? ''
          : selectedMedicine.generic_name,
      category: selectedMedicine.category || 'Tablet',
      price: myPrice,
      stock: myStock,
      expiryDate: myExpiry,
      oushodhUuid: selectedMedicine.uuid || '',
    });
    setSavingToShop(false);
    if (!res.ok) {
      toast.error('সেভ করা যায়নি', res.message);
      return;
    }
    if (res.medicine) {
      setLocalShopMedicines((prev) => [res.medicine, ...prev]);
    }
    toast.success('দোকানে যুক্ত হয়েছে!', `${selectedMedicine.product_name} (৳${myPrice})`);
    setMyPrice('');
    setMyStock('50');
    setMyExpiry('');
  };

  const loadOushodhPage = async ({
    q = '',
    form = '',
    manufacturer = '',
    cursor = '',
    offset = 0,
    append = false,
  } = {}) => {
    setLoading(true);
    setErrorMsg('');
    const res = await browseOushodhCatalog({ q, form, manufacturer, cursor, offset, pages: 1 });
    setLoading(false);
    if (!res.ok) {
      if (!append) setItems([]);
      setNextCursor(null);
      setNextOffset(null);
      setErrorMsg(res.message || 'Medicine data is not available now.');
      return;
    }
    const newItems = res.items || [];
    setItems((prev) => (append ? [...prev, ...newItems] : newItems));
    setNextCursor(res.next || null);
    setNextOffset(res.nextOffset ?? null);
    if (res.total > 0 || !append) {
      setMatchedTotal(res.total || 0);
      if (!q && !form && !manufacturer && res.total > 0) {
        setCatalogTotal(res.total);
      }
    }

    setKnownCompanies((prev) => {
      const map = new Map(prev.map((c) => [String(c.id), c.name]));
      for (const m of newItems) {
        if (m.manufacturer_id && m.manufacturer_name && m.manufacturer_name !== 'Not available') {
          map.set(String(m.manufacturer_id), m.manufacturer_name);
        }
      }
      return Array.from(map.entries())
        .map(([id, name]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name));
    });
  };

  useEffect(() => {
    const q = search.trim();
    if (q.length === 1) return;
    const timer = setTimeout(() => {
      loadOushodhPage({
        q,
        form: selectedForm,
        manufacturer: selectedManufacturer,
        cursor: '',
        append: false,
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [search, selectedForm, selectedManufacturer]);

  const companyOptions = useMemo(() => knownCompanies, [knownCompanies]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6 text-white">
      <div className="hostinger-gradient rounded-2xl p-6 text-white shadow-xl border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-card">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
            Oushodh Live Directory
          </span>
          <h1 className="text-2xl font-bold mt-2">
            All Medicines ({catalogTotal.toLocaleString()})
          </h1>
          <p className="text-sm text-white/80">
            যেকোনো ওষুধে ক্লিক করলে ছবিসহ বাংলায় বিস্তারিত তথ্য দেখতে পারবেন।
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
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ওষুধের নাম লিখে খুঁজুন (কমপক্ষে ২ অক্ষর, যেমন: napa, seclo)..."
              className="input input-bordered input-sm w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none pl-9 rounded-xl h-10"
            />
          </div>

          <select
            value={selectedManufacturer}
            onChange={(e) => setSelectedManufacturer(e.target.value)}
            className="select select-bordered select-sm bg-[#0E0C1D] border-white/15 text-white focus:border-[#8C85FF] focus:outline-none rounded-xl h-10 md:w-64"
          >
            <option value="">সব কোম্পানি (All Companies)</option>
            {companyOptions.map((comp) => (
              <option key={comp.id} value={comp.id}>
                {comp.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORY_FILTERS.map((cat) => {
            const active = selectedForm === cat.value && !onlyInStock;
            return (
              <button
                key={cat.value || 'all'}
                type="button"
                onClick={() => {
                  setOnlyInStock(false);
                  setSelectedForm(cat.value);
                }}
                className={`btn btn-xs rounded-lg border-none px-3 h-7 ${
                  active
                    ? 'bg-[#673DE6] text-white'
                    : 'bg-white/10 text-white/80 hover:bg-white/20'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setOnlyInStock((prev) => !prev)}
            className={`btn btn-xs rounded-lg border-none px-3 h-7 ml-auto ${
              onlyInStock
                ? 'bg-emerald-600 text-white'
                : 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
            }`}
          >
            আমার দোকানের স্টক ({localShopMedicines.length})
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-amber-500/15 border border-amber-500/30 p-4 text-xs text-amber-300">
          {errorMsg}
        </div>
      )}

      {onlyInStock ? (
        localShopMedicines.length === 0 ? (
          <div className="bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-12 text-center shadow-xl animate-card">
            <h2 className="text-lg font-bold text-white">দোকানের স্টকে এখনো কোনো ওষুধ নেই</h2>
            <p className="text-sm text-white/60 mt-1">
              যেকোনো ওষুধে ক্লিক করে অথবা অ্যাডমিন ড্যাশবোর্ড থেকে দাম ও স্টক সেভ করুন।
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {localShopMedicines
              .filter((m) => {
                const q = search.trim().toLowerCase();
                if (!q) return true;
                return (
                  m.name?.toLowerCase().includes(q) ||
                  m.companyName?.toLowerCase().includes(q) ||
                  m.genericName?.toLowerCase().includes(q)
                );
              })
              .map((med, idx) => {
                const stock = Number(med.stock ?? 0);
                return (
                  <Link
                    key={med._id}
                    href={`/product/${med._id}`}
                    style={{ animationDelay: `${Math.min(idx, 12) * 35}ms` }}
                    className="text-left animate-card bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-5 shadow-lg hover:shadow-2xl hover:border-[#8C85FF] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-lg font-bold text-white leading-snug">{med.name}</h2>
                        <span className="badge badge-sm bg-[#673DE6]/30 text-[#C4B5FD] border-none shrink-0">
                          {med.category || 'Tablet'}
                        </span>
                      </div>
                      <p className="text-sm text-white/60 mt-1">
                        {med.genericName || 'Not available'}
                      </p>
                      <p className="text-xs text-white/65 mt-3">
                        <span className="font-semibold text-white/90">Company:</span>{' '}
                        {med.companyName || 'Not available'}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-white/10 flex items-center justify-between w-full">
                      <div>
                        <p className="text-[10px] text-white/55">আমাদের দোকানের মূল্য</p>
                        <span className="text-lg font-extrabold text-[#A5B4FC]">
                          ৳{Number(med.price ?? 0).toFixed(2)}
                        </span>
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
                  </Link>
                );
              })}
          </div>
        )
      ) : loading && items.length === 0 ? (
        <div className="bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-12 text-center shadow-xl">
          <p className="text-sm text-white/70">ওষুধের তালিকা লোড হচ্ছে...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-12 text-center shadow-xl animate-card">
          <div className="w-12 h-12 rounded-2xl bg-[#673DE6]/25 text-[#A5B4FC] flex items-center justify-center mx-auto mb-3">
            <FaCapsules size={22} />
          </div>
          <h2 className="text-lg font-bold text-white">কোনো ওষুধ পাওয়া যায়নি</h2>
          <p className="text-sm text-white/60 mt-1">
            অনুগ্রহ করে অন্য নামে সার্চ করে দেখুন।
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-xs font-medium text-white/70 px-1">
            <span>
              দেখানো হচ্ছে {items.length.toLocaleString()} / {matchedTotal.toLocaleString()} টি ওষুধ
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((med, idx) => {
              const shopRec = getShopRecord(med);
              const shopStock = shopRec ? Number(shopRec.stock ?? 0) : null;
              return (
                <button
                  key={`${med.uuid}-${idx}`}
                  type="button"
                  onClick={() => setSelectedMedicine(med)}
                  style={{ animationDelay: `${Math.min(idx, 12) * 35}ms` }}
                  className="text-left animate-card bg-[#17142B]/95 backdrop-blur-sm rounded-2xl border border-white/10 p-5 shadow-lg hover:shadow-2xl hover:border-[#8C85FF] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-lg font-bold text-white leading-snug">
                        {med.product_name}
                      </h2>
                      <span className="badge badge-sm bg-[#673DE6]/30 text-[#C4B5FD] border-none shrink-0">
                        {med.category || 'Tablet'}
                      </span>
                    </div>

                    <p className="text-sm text-white/60 mt-1">{med.generic_name}</p>

                    <p className="text-xs text-white/65 mt-3">
                      <span className="font-semibold text-white/90">Company:</span>{' '}
                      {med.manufacturer_name}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between w-full">
                    <div>
                      <p className="text-[10px] text-white/55">
                        {shopRec ? 'আমাদের দোকানের মূল্য' : 'Price from our source'}
                      </p>
                      <span className="text-lg font-extrabold text-[#A5B4FC]">
                        {shopRec
                          ? `৳${Number(shopRec.price ?? 0).toFixed(2)}`
                          : med.unit_price_label}
                      </span>
                    </div>

                    {shopRec ? (
                      <span
                        className={`badge badge-sm border-none font-semibold ${
                          shopStock > 10
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : shopStock > 0
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {shopStock > 0 ? `স্টক: ${shopStock}` : 'স্টক শেষ'}
                      </span>
                    ) : (
                      <span className="badge badge-sm bg-white/10 text-white/75 border-none font-semibold">
                        বিস্তারিত দেখুন
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {(nextCursor || nextOffset !== null) && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  loadOushodhPage({
                    q: search.trim(),
                    form: selectedForm,
                    manufacturer: selectedManufacturer,
                    cursor: nextCursor || '',
                    offset: nextOffset || 0,
                    append: true,
                  })
                }
                className="btn bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-xl px-8 font-semibold"
              >
                {loading ? 'লোড হচ্ছে...' : 'পরবর্তী ১০টি দেখুন'}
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
                <h2 className="text-2xl font-bold mt-2">{selectedMedicine.product_name}</h2>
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
              {selectedMedicine.product_image && (
                <div className="w-full h-52 rounded-2xl overflow-hidden bg-white/5 border border-white/10 p-2">
                  <img
                    src={selectedMedicine.product_image}
                    alt={selectedMedicine.product_name}
                    className="w-full h-full object-contain"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl bg-[#673DE6]/30 text-[#C4B5FD] flex items-center justify-center shrink-0">
                    <FaFlask size={15} />
                  </span>
                  <div>
                    <p className="text-xs text-white/60">জেনেরিক নাম (উপাদান)</p>
                    <p className="text-sm font-bold text-white mt-0.5">
                      {selectedMedicine.generic_name === 'Not available'
                        ? 'পাওয়া যায়নি'
                        : selectedMedicine.generic_name}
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
                      {selectedMedicine.manufacturer_name === 'Not available'
                        ? 'পাওয়া যায়নি'
                        : selectedMedicine.manufacturer_name}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                    <FaMoneyBillWave size={15} />
                  </span>
                  <div>
                    <p className="text-xs text-white/60">Price from our source (একক / পিস)</p>
                    <p className="text-lg font-extrabold text-emerald-300 mt-0.5">
                      {selectedMedicine.unit_price_label === 'Not available'
                        ? 'Not available'
                        : selectedMedicine.unit_price_label}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
                    <FaMoneyBillWave size={15} />
                  </span>
                  <div>
                    <p className="text-xs text-white/60">Price from our source (স্ট্রিপ / পাতা)</p>
                    <p className="text-lg font-extrabold text-amber-300 mt-0.5">
                      {selectedMedicine.strip_price_label === 'Not available'
                        ? 'Not available'
                        : selectedMedicine.strip_price_label}
                    </p>
                  </div>
                </div>
              </div>

              {isAdmin && (
                <form
                  onSubmit={handleSaveToMyShop}
                  className="rounded-2xl bg-[#0E0C1D] border border-[#8C85FF]/30 p-4 space-y-3"
                >
                  <p className="text-xs font-bold text-[#C4B5FD]">
                    আমার দোকানে যুক্ত করুন (নিজের দাম, স্টক ও মেয়াদ সেট করুন)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="number"
                      required
                      min={0}
                      step="0.01"
                      value={myPrice}
                      onChange={(e) => setMyPrice(e.target.value)}
                      placeholder="আপনার দাম (৳) *"
                      className="input input-bordered input-sm bg-[#17142B] border-white/15 text-white placeholder:text-white/40 rounded-xl"
                    />
                    <input
                      type="number"
                      required
                      min={0}
                      value={myStock}
                      onChange={(e) => setMyStock(e.target.value)}
                      placeholder="স্টক সংখ্যা *"
                      className="input input-bordered input-sm bg-[#17142B] border-white/15 text-white placeholder:text-white/40 rounded-xl"
                    />
                    <input
                      type="date"
                      value={myExpiry}
                      onChange={(e) => setMyExpiry(e.target.value)}
                      className="input input-bordered input-sm bg-[#17142B] border-white/15 text-white rounded-xl"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingToShop}
                    className="btn btn-sm bg-gradient-to-r from-[#5025D1] to-[#673DE6] hover:from-[#673DE6] hover:to-[#8C85FF] text-white border-none rounded-xl font-semibold"
                  >
                    <FaPlus size={11} />
                    {savingToShop ? 'সেভ হচ্ছে...' : 'দোকানের স্টকে সেভ করুন'}
                  </button>
                </form>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <Link
                  href="/order"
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
