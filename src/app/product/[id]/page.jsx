import Link from 'next/link';
import {
  FaArrowLeft,
  FaBuilding,
  FaCalendarAlt,
  FaCapsules,
  FaFlask,
  FaMoneyBillWave,
  FaShieldAlt,
  FaWarehouse,
} from 'react-icons/fa';
import { getSingleProduct } from '@/actions/server/product';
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
    medicine.indication ? `Indication: ${medicine.indication}` : '',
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
        <div className="hostinger-gradient p-7">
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

        <div className="p-7 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#673DE6]/30 text-[#C4B5FD] flex items-center justify-center shrink-0">
                <FaFlask size={16} />
              </span>
              <div>
                <p className="text-xs text-white/60">জেনেরিক নাম (উপাদান)</p>
                <p className="text-base font-bold text-white mt-0.5">
                  {medicine.genericName || 'উল্লেখ করা হয়নি'}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0">
                <FaBuilding size={16} />
              </span>
              <div>
                <p className="text-xs text-white/60">প্রস্তুতকারক কোম্পানি</p>
                <p className="text-base font-bold text-white mt-0.5">
                  {medicine.companyName || 'উল্লেখ করা হয়নি'}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                <FaMoneyBillWave size={16} />
              </span>
              <div>
                <p className="text-xs text-white/60">বিক্রয় মূল্য</p>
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
          </div>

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

          {(medicine.drugClass || medicine.indication) && (
            <div className="rounded-2xl bg-[#1F1B38] border border-white/10 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              {medicine.drugClass && (
                <div>
                  <p className="text-xs text-white/60">ওষুধের শ্রেণি (Drug Class)</p>
                  <p className="font-bold text-[#C4B5FD] mt-0.5">{medicine.drugClass}</p>
                </div>
              )}
              {medicine.indication && (
                <div>
                  <p className="text-xs text-white/60">ব্যবহারের ক্ষেত্র (Indication)</p>
                  <p className="font-bold text-emerald-300 mt-0.5">{medicine.indication}</p>
                </div>
              )}
            </div>
          )}

          <div className="rounded-2xl bg-[#0E0C1D] border border-white/10 p-5 text-sm text-white/75 space-y-2">
            <p className="font-bold text-[#C4B5FD] flex items-center gap-2">
              <FaShieldAlt size={14} />
              ব্যবহারবিধি ও সতর্কতা
            </p>
            <p>
              • এই ওষুধটি ({medicine.name || medicine.title}) কেবলমাত্র রেজিস্টার্ড চিকিৎসকের
              পরামর্শ অনুযায়ী নির্ধারিত মাত্রায় সেবন করুন।
            </p>
            <p>
              • শিশুদের নাগালের বাইরে, সরাসরি সূর্যালোক ও আর্দ্রতা থেকে দূরে শুষ্ক স্থানে সংরক্ষণ
              করুন।
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetailsPage;
