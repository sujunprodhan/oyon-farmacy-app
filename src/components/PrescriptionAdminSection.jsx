'use client';

import { useEffect, useState } from 'react';
import {
  FaFileMedical,
  FaMapMarkerAlt,
  FaPhoneAlt,
  FaSyncAlt,
  FaTimes,
  FaTrash,
} from 'react-icons/fa';
import {
  deletePrescriptionOrder,
  getAllPrescriptions,
  updatePrescriptionOrder,
} from '@/actions/server/prescription';
import { useToast } from '@/components/ui/ToastProvider';

const STATUS_COLORS = {
  Pending: 'bg-amber-500/20 text-amber-300',
  Reviewed: 'bg-sky-500/20 text-sky-300',
  Confirmed: 'bg-indigo-500/20 text-indigo-300',
  'Out for Delivery': 'bg-purple-500/20 text-purple-300',
  Delivered: 'bg-emerald-500/20 text-emerald-300',
  Cancelled: 'bg-rose-500/20 text-rose-300',
};

const PrescriptionAdminSection = ({ initialPrescriptions = [] }) => {
  const toast = useToast();
  const [orders, setOrders] = useState(initialPrescriptions);
  const [previewOrder, setPreviewOrder] = useState(null);
  const [noteDrafts, setNoteDrafts] = useState({});
  const [refreshing, setRefreshing] = useState(false);

  const pendingCount = orders.filter((o) => o.status === 'Pending').length;

  const refresh = async () => {
    setRefreshing(true);
    try {
      const fresh = await getAllPrescriptions();
      if (Array.isArray(fresh)) setOrders(fresh);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let active = true;
    const onFocus = async () => {
      const fresh = await getAllPrescriptions();
      if (active && Array.isArray(fresh)) setOrders(fresh);
    };
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const handleStatusChange = async (ord, nextStatus) => {
    const res = await updatePrescriptionOrder(ord._id, { status: nextStatus });
    if (!res.ok) {
      toast.error('আপডেট হয়নি', res.message);
      return;
    }
    setOrders((prev) =>
      prev.map((o) => (o._id === ord._id ? { ...o, status: nextStatus } : o))
    );
    window.dispatchEvent(new Event('oyon-prescription-updated'));
    toast.success('স্ট্যাটাস আপডেট হয়েছে', `${ord.orderNo} → ${nextStatus}`);
  };

  const handleSaveNote = async (ord) => {
    const draft = noteDrafts[ord._id] ?? ord.adminNote ?? '';
    const res = await updatePrescriptionOrder(ord._id, { adminNote: draft });
    if (!res.ok) {
      toast.error('নোট সেভ হয়নি', res.message);
      return;
    }
    setOrders((prev) =>
      prev.map((o) => (o._id === ord._id ? { ...o, adminNote: draft } : o))
    );
    toast.success('মন্তব্য সেভ হয়েছে', ord.orderNo);
  };

  const handleDelete = async (ord) => {
    const res = await deletePrescriptionOrder(ord._id);
    if (!res.ok) {
      toast.error('ডিলিট হয়নি', res.message);
      return;
    }
    setOrders((prev) => prev.filter((o) => o._id !== ord._id));
    window.dispatchEvent(new Event('oyon-prescription-updated'));
    toast.info('মুছে ফেলা হয়েছে', ord.orderNo);
  };

  return (
    <div
      id="sec-prescriptions"
      className="animate-card bg-[#17142B]/95 backdrop-blur-sm text-white rounded-2xl border border-white/10 p-5 shadow-xl space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-[#673DE6]/25 text-[#A5B4FC] flex items-center justify-center">
            <FaFileMedical size={18} />
          </span>
          <div>
            <h2 className="text-lg font-bold text-white">
              প্রেসক্রিপশন অর্ডার ({orders.length})
              {pendingCount > 0 && (
                <span className="ml-2 badge badge-sm bg-amber-500 text-black border-none font-bold">
                  {pendingCount} নতুন
                </span>
              )}
            </h2>
            <p className="text-xs text-white/60">
              প্রেসক্রিপশনের ছবি দেখে ওষুধ কনফার্ম করুন বা মন্তব্য লিখুন
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={refreshing}
          className="btn btn-xs bg-white/10 hover:bg-white/20 text-white border-none rounded-lg gap-1.5"
        >
          <FaSyncAlt size={10} className={refreshing ? 'animate-spin' : ''} />
          রিফ্রেশ
        </button>
      </div>

      {orders.length === 0 ? (
        <div className="text-center py-8 text-sm text-white/50 bg-[#0E0C1D]/60 rounded-xl border border-white/10">
          এখনো কোনো প্রেসক্রিপশন অর্ডার আসেনি।
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {orders.map((ord) => (
            <div
              key={ord._id}
              className="rounded-2xl bg-[#0E0C1D]/85 border border-white/10 p-4 space-y-3"
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => setPreviewOrder(ord)}
                  className="shrink-0 rounded-xl overflow-hidden border border-white/15 hover:border-[#8C85FF] transition-colors"
                  title="বড় করে দেখতে ক্লিক করুন"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={ord.imageDataUrl}
                    alt={ord.orderNo}
                    className="w-20 h-20 object-cover"
                  />
                </button>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#A5B4FC]">{ord.orderNo}</span>
                    <span
                      className={`badge badge-xs border-none font-semibold ${
                        STATUS_COLORS[ord.status] || 'bg-white/10 text-white'
                      }`}
                    >
                      {ord.status}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-white truncate">{ord.customerName}</div>
                  <div className="text-xs text-white/65 flex items-center gap-1.5">
                    <FaPhoneAlt size={10} className="text-emerald-300" />
                    <a href={`tel:${ord.phone}`} className="hover:underline">
                      {ord.phone}
                    </a>
                  </div>
                  <div className="text-xs text-white/60 flex items-start gap-1.5">
                    <FaMapMarkerAlt size={10} className="text-[#A5B4FC] mt-0.5 shrink-0" />
                    <span>{ord.address}</span>
                  </div>
                  {ord.note && (
                    <div className="text-[11px] text-amber-200/85 bg-amber-500/10 rounded-lg px-2 py-1">
                      নোট: {ord.note}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={noteDrafts[ord._id] ?? ord.adminNote ?? ''}
                  onChange={(e) =>
                    setNoteDrafts((prev) => ({ ...prev, [ord._id]: e.target.value }))
                  }
                  placeholder="মন্তব্য (কোন ওষুধ আছে/নেই/দাম)..."
                  className="input input-bordered input-xs flex-1 bg-[#17142B] border-white/15 text-white rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => handleSaveNote(ord)}
                  className="btn btn-xs bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-lg"
                >
                  সেভ
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                <select
                  value={ord.status}
                  onChange={(e) => handleStatusChange(ord, e.target.value)}
                  className="select select-bordered select-xs bg-[#17142B] border-white/15 text-white rounded-lg"
                >
                  <option value="Pending">Pending</option>
                  <option value="Reviewed">Reviewed</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Out for Delivery">Out for Delivery</option>
                  <option value="Delivered">Delivered</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewOrder(ord)}
                    className="btn btn-xs bg-white/10 hover:bg-white/20 text-white border-none rounded-lg"
                  >
                    ছবি বড় করুন
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(ord)}
                    className="btn btn-xs btn-ghost text-rose-400 hover:bg-rose-500/15 rounded-lg"
                    title="Delete"
                  >
                    <FaTrash size={11} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {previewOrder && (
        <div
          onClick={() => setPreviewOrder(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl w-full bg-[#17142B] border border-white/15 rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-white">
                  {previewOrder.orderNo} — {previewOrder.customerName}
                </h3>
                <p className="text-xs text-white/60">
                  {previewOrder.phone} • {previewOrder.address}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOrder(null)}
                className="btn btn-sm btn-circle bg-white/10 hover:bg-white/20 text-white border-none"
              >
                <FaTimes />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewOrder.imageDataUrl}
              alt={previewOrder.orderNo}
              className="max-h-[75vh] w-full object-contain rounded-xl bg-black/40"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default PrescriptionAdminSection;
