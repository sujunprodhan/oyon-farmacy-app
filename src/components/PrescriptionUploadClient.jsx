'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  FaCheckCircle,
  FaCloudUploadAlt,
  FaFileMedical,
  FaMapMarkerAlt,
  FaPhoneAlt,
  FaUser,
  FaWhatsapp,
} from 'react-icons/fa';
import { createPrescriptionOrder } from '@/actions/server/prescription';
import { useToast } from '@/components/ui/ToastProvider';
import { compressImageToDataUrl } from '@/lib/compressImage';

const WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '8801711191200';

const PrescriptionUploadClient = () => {
  const toast = useToast();
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [imageName, setImageName] = useState('');
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(null);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('সঠিক ছবি দিন', 'শুধুমাত্র JPG, PNG বা WEBP ছবি আপলোড করুন।');
      return;
    }

    setCompressing(true);
    try {
      const compressed = await compressImageToDataUrl(file, 960, 0.72);
      setImageDataUrl(compressed);
      setImageName(file.name);
    } catch {
      toast.error('ছবি লোড হয়নি', 'অন্য একটি পরিষ্কার ছবি দিয়ে চেষ্টা করুন।');
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!customerName.trim() || !phone.trim() || !address.trim()) {
      toast.error('তথ্য অসম্পূর্ণ', 'নাম, ফোন নম্বর এবং ঠিকানা অবশ্যই দিতে হবে।');
      return;
    }
    if (!imageDataUrl) {
      toast.error('ছবি দিন', 'দয়া করে প্রেসক্রিপশনের ছবি আপলোড করুন।');
      return;
    }

    setSubmitting(true);
    const res = await createPrescriptionOrder({
      customerName,
      phone,
      address,
      note,
      imageDataUrl,
    });
    setSubmitting(false);

    if (!res.ok) {
      toast.error('জমা হয়নি', res.message);
      return;
    }

    setConfirmed(res.order);
    setCustomerName('');
    setPhone('');
    setAddress('');
    setNote('');
    setImageDataUrl('');
    setImageName('');
    toast.success('অর্ডার সম্পন্ন!', `অর্ডার নম্বর: ${res.order.orderNo}`);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6 text-white">
      <div className="hostinger-gradient rounded-2xl p-6 text-white shadow-xl border border-white/10 animate-card">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center">
            <FaFileMedical size={20} />
          </span>
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider bg-white/15 px-2.5 py-0.5 rounded-full">
              লগইন ছাড়াই অর্ডার করুন
            </span>
            <h1 className="text-2xl font-bold mt-1">প্রেসক্রিপশন আপলোড ও অর্ডার</h1>
            <p className="text-sm text-white/80">
              প্রেসক্রিপশনের ছবি আপলোড করুন — আমাদের ফার্মাসিস্ট দেখে দ্রুত আপনার সাথে যোগাযোগ করবেন।
            </p>
          </div>
        </div>
      </div>

      {confirmed ? (
        <div className="animate-card bg-[#17142B]/95 border border-emerald-500/35 rounded-2xl p-8 text-center space-y-4 shadow-xl">
          <FaCheckCircle size={48} className="text-emerald-400 mx-auto" />
          <h2 className="text-2xl font-bold text-white">আপনার প্রেসক্রিপশন অর্ডার জমা হয়েছে!</h2>
          <p className="text-sm text-white/75">
            অর্ডার নম্বর:{' '}
            <span className="font-extrabold text-[#A5B4FC]">{confirmed.orderNo}</span>
          </p>
          <div className="max-w-md mx-auto rounded-xl bg-[#0E0C1D] border border-white/10 p-4 text-left text-xs space-y-1.5 text-white/80">
            <p>
              <strong>নাম:</strong> {confirmed.customerName}
            </p>
            <p>
              <strong>ফোন নম্বর:</strong> {confirmed.phone}
            </p>
            <p>
              <strong>ঠিকানা:</strong> {confirmed.address}
            </p>
            <p>
              <strong>অবস্থা:</strong>{' '}
              <span className="text-amber-300 font-semibold">যাচাইয়ের অপেক্ষায় (Pending)</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setConfirmed(null)}
              className="btn btn-sm bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-xl px-5"
            >
              আরেকটি প্রেসক্রিপশন আপলোড করুন
            </button>
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                `আসসালামু আলাইকুম, আমি প্রেসক্রিপশন অর্ডার করেছি। অর্ডার নম্বর: ${confirmed.orderNo}, নাম: ${confirmed.customerName}, ফোন: ${confirmed.phone}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-none rounded-xl px-5"
            >
              <FaWhatsapp size={14} />
              WhatsApp-এ জানান
            </a>
            <Link
              href="/product"
              className="btn btn-sm bg-white/10 hover:bg-white/20 text-white border-none rounded-xl px-5"
            >
              ওষুধ দেখুন
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="animate-card bg-[#17142B]/95 border border-white/10 rounded-2xl p-6 shadow-xl space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-white/80 mb-1.5">
                <FaUser size={11} className="text-[#A5B4FC]" />
                আপনার নাম (বাংলা / English) *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="যেমন: Rahim Uddin / রহিম উদ্দিন"
                className="input input-bordered w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] rounded-xl"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-white/80 mb-1.5">
                <FaPhoneAlt size={11} className="text-[#A5B4FC]" />
                ফোন নম্বর *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="যেমন: 017XXXXXXXX"
                className="input input-bordered w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-white/80 mb-1.5">
              <FaMapMarkerAlt size={11} className="text-[#A5B4FC]" />
              সম্পূর্ণ ঠিকানা (ডেলিভারির জন্য) *
            </label>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="গ্রাম/রাস্তা, থানা, জেলা (বাংলা বা English)"
              className="input input-bordered w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] rounded-xl"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-white/80 mb-1.5">
              <FaCloudUploadAlt size={13} className="text-[#A5B4FC]" />
              প্রেসক্রিপশনের পরিষ্কার ছবি *
            </label>
            <label className="block border-2 border-dashed border-white/20 hover:border-[#8C85FF] rounded-2xl p-5 text-center cursor-pointer bg-[#0E0C1D]/70 transition-colors">
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              {compressing ? (
                <p className="text-sm text-[#A5B4FC]">ছবি প্রস্তুত করা হচ্ছে...</p>
              ) : imageDataUrl ? (
                <div className="space-y-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageDataUrl}
                    alt="Prescription preview"
                    className="max-h-64 mx-auto rounded-xl border border-white/15 object-contain"
                  />
                  <p className="text-xs text-emerald-300 font-semibold">
                    ✓ {imageName || 'ছবি যুক্ত হয়েছে'} (পরিবর্তন করতে আবার ক্লিক করুন)
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <FaCloudUploadAlt size={32} className="text-[#8C85FF] mx-auto" />
                  <p className="text-sm font-semibold text-white">
                    প্রেসক্রিপশনের ছবি আপলোড করতে এখানে ক্লিক করুন
                  </p>
                  <p className="text-xs text-white/50">JPG, PNG, WEBP বা ফোনের ক্যামেরা থেকে তুলুন</p>
                </div>
              )}
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-white/80 mb-1.5">
              অতিরিক্ত তথ্য / নোট (ঐচ্ছিক)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="কয় দিনের ওষুধ লাগবে বা কোনো বিশেষ নির্দেশনা..."
              className="textarea textarea-bordered w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] rounded-xl"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || compressing}
            className="btn w-full bg-gradient-to-r from-[#5025D1] to-[#673DE6] hover:from-[#673DE6] hover:to-[#8C85FF] text-white border-none rounded-xl font-bold text-base shadow-lg"
          >
            {submitting ? 'অর্ডার জমা হচ্ছে...' : 'প্রেসক্রিপশন অর্ডার কনফার্ম করুন'}
          </button>
        </form>
      )}
    </div>
  );
};

export default PrescriptionUploadClient;
