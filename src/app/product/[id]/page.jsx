import Link from 'next/link';
import { ObjectId } from 'mongodb';
import {
  FaArrowLeft,
  FaBuilding,
  FaCalendarAlt,
  FaCapsules,
  FaFlask,
  FaMoneyBillWave,
  FaWarehouse,
} from 'react-icons/fa';
import { getSingleProduct } from '@/actions/server/product';
import { collection, dbConnect } from '@/lib/dbConnect';
import { getOushodhClient } from '@/lib/oushodhClient';
import { formatOushodhMedicine } from '@/lib/oushodhDisplay';
import {
  getCategoryBangla,
  getExpiryStatusBangla,
  getStockStatusBangla,
  getUnitBangla,
} from '@/lib/medicineBangla';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const medicine = await getSingleProduct(id);

  if (!medicine) {
    return {
      title: 'Medicine Not Found',
      robots: { index: false, follow: false },
    };
  }

  const medName = `${medicine.name || medicine.title}${medicine.mg ? ` ${medicine.mg}` : ''}`;
  const desc = [
    medName,
    medicine.genericName ? `Generic: ${medicine.genericName}` : '',
    medicine.companyName ? `Company: ${medicine.companyName}` : '',
    `Price: ৳${Number(medicine.price ?? 0).toFixed(2)}`,
  ]
    .filter(Boolean)
    .join(' • ');

  return {
    title: `${medName} (${getCategoryBangla(medicine.category)})`,
    description: desc,
    alternates: {
      canonical: `/product/${id}`,
    },
    openGraph: {
      title: `${medName} | Oyon Pharmacy`,
      description: desc,
    },
  };
}

async function fetchOushodhWithBudget(uuid, productId) {
  if (!uuid) return { oushodh: null, unavailable: false };

  const client = getOushodhClient();
  const timeoutPromise = new Promise((resolve) =>
    setTimeout(() => resolve({ ok: false, timedOut: true, unavailable: true }), 5000)
  );

  const res = await Promise.race([
    client.getMedicineByUuid(uuid, { timeoutMs: 5000 }),
    timeoutPromise,
  ]);

  if (!res?.ok || !res.data) {
    return { oushodh: null, unavailable: Boolean(res?.unavailable) };
  }

  if (res.data.uuid && res.data.uuid !== uuid && productId?.length === 24) {
    try {
      await dbConnect(collection.PRODUCT).updateOne(
        { _id: new ObjectId(productId) },
        { $set: { oushodhUuid: res.data.uuid, updatedAt: new Date() } }
      );
    } catch {
      // Non-fatal if canonical UUID update fails
    }
  }

  return {
    oushodh: formatOushodhMedicine(res.data),
    unavailable: false,
  };
}

const ProductDetailsPage = async ({ params }) => {
  const { id } = await params;
  const medicine = await getSingleProduct(id);

  if (!medicine) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center text-white">
        <div className="bg-[#17142B]/95 border border-white/10 rounded-3xl p-10 shadow-2xl animate-card">
          <div className="w-14 h-14 rounded-2xl bg-[#673DE6]/30 text-[#C4B5FD] flex items-center justify-center mx-auto mb-4">
            <FaCapsules size={24} />
          </div>
          <h1 className="text-2xl font-bold">ওষুধটি খুঁজে পাওয়া যায়নি</h1>
          <p className="text-sm text-white/60 mt-2">
            দুঃখিত, এই ওষুধের তথ্য ডাটাবেজে পাওয়া যায়নি অথবা মুছে ফেলা হয়েছে।
          </p>
          <Link
            href="/product"
            className="btn bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-xl mt-6"
          >
            <FaArrowLeft size={13} />
            সব ওষুধে ফিরে যান
          </Link>
        </div>
      </div>
    );
  }

  const { oushodh, unavailable } = await fetchOushodhWithBudget(
    medicine.oushodhUuid,
    medicine._id
  );

  const stockInfo = getStockStatusBangla(medicine.stock);
  const expiryInfo = getExpiryStatusBangla(medicine.expiryDate);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 text-white space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/product"
          className="btn btn-sm bg-white/10 hover:bg-white/20 text-white border border-white/15 rounded-xl"
        >
          <FaArrowLeft size={12} />
          তালিকায় ফিরে যান
        </Link>
        <Link
          href={`/order?med=${medicine._id}`}
          className="btn btn-sm bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-xl"
        >
          হোম ডেলিভারি অর্ডার করুন
        </Link>
      </div>

      <div className="bg-[#17142B]/95 border border-white/15 rounded-3xl shadow-2xl overflow-hidden animate-card">
        <div className="hostinger-gradient p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold bg-white/15 px-3 py-1 rounded-full">
              ওষুধের সম্পূর্ণ তথ্য
            </span>
            <h1 className="text-3xl font-extrabold mt-3">
              {medicine.name || medicine.title}
              {medicine.mg ? (
                <span className="ml-2.5 text-sm font-semibold bg-white/20 px-3 py-1 rounded-full">
                  {medicine.mg}
                </span>
              ) : null}
            </h1>
            <p className="text-sm text-white/85 mt-1">
              ধরণ: {getCategoryBangla(medicine.category)} • একক: {getUnitBangla(medicine.unit)}
            </p>
          </div>

          {oushodh?.product_image && (
            <div className="w-28 h-28 rounded-2xl overflow-hidden bg-white/10 border border-white/20 shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={oushodh.product_image}
                alt={oushodh.product_name}
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </div>

        <div className="p-7 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                <FaMoneyBillWave size={16} />
              </span>
              <div>
                <p className="text-xs text-white/60">আমাদের দোকানের মূল্য</p>
                <p className="text-xl font-extrabold text-emerald-300 mt-0.5">
                  ৳{Number(medicine.price ?? 0).toFixed(2)}{' '}
                  <span className="text-xs font-normal text-white/60">
                    / প্রতি {getUnitBangla(medicine.unit)}
                  </span>
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
                <FaWarehouse size={16} />
              </span>
              <div>
                <p className="text-xs text-white/60">মজুদ / স্টক অবস্থা</p>
                <p
                  className={`text-base font-bold mt-0.5 ${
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

            <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#673DE6]/30 text-[#C4B5FD] flex items-center justify-center shrink-0">
                <FaFlask size={16} />
              </span>
              <div>
                <p className="text-xs text-white/60">জেনেরিক নাম (Generic)</p>
                <p className="text-base font-bold text-white mt-0.5">
                  {oushodh ? oushodh.generic_name : medicine.genericName || 'Not available'}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0">
                <FaBuilding size={16} />
              </span>
              <div>
                <p className="text-xs text-white/60">প্রস্তুতকারক কোম্পানি (Manufacturer)</p>
                <p className="text-base font-bold text-white mt-0.5">
                  {oushodh ? oushodh.manufacturer_name : medicine.companyName || 'Not available'}
                </p>
              </div>
            </div>
          </div>

          {oushodh ? (
            <div className="rounded-2xl bg-[#1F1B38] border border-[#8C85FF]/30 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#C4B5FD]">
                  {oushodh.product_name} — Price from our source (BDT)
                </h2>
                <span className="text-[11px] bg-[#673DE6]/30 text-[#C4B5FD] px-2.5 py-0.5 rounded-full">
                  Oushodh Live Data
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-[#0E0C1D] border border-white/10 p-3">
                  <p className="text-xs text-white/60">Price from our source (Unit)</p>
                  <p className="font-bold text-white mt-0.5">{oushodh.unit_price_label}</p>
                </div>
                <div className="rounded-xl bg-[#0E0C1D] border border-white/10 p-3">
                  <p className="text-xs text-white/60">Price from our source (Strip)</p>
                  <p className="font-bold text-white mt-0.5">{oushodh.strip_price_label}</p>
                </div>
              </div>
            </div>
          ) : (
            medicine.oushodhUuid &&
            unavailable && (
              <div className="rounded-2xl bg-amber-500/15 border border-amber-500/30 p-4 text-xs text-amber-300">
                Medicine data is not available now.
              </div>
            )
          )}

          <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-300 flex items-center justify-center shrink-0">
              <FaCalendarAlt size={16} />
            </span>
            <div>
              <p className="text-xs text-white/60">মেয়াদ উত্তীর্ণের তারিখ</p>
              <p
                className={`text-base font-bold mt-0.5 ${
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
        </div>
      </div>
    </div>
  );
};

export default ProductDetailsPage;
