import Link from 'next/link';
import { FaCashRegister, FaChartLine, FaShieldAlt } from 'react-icons/fa';

export default function Home() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-10 space-y-8">
      {/* Hostinger-style Gradient Banner */}
      <section className="hostinger-gradient rounded-2xl p-6 md:p-10 text-white shadow-md flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="max-w-2xl">
          <span className="inline-block text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full mb-3">
            Medicine Shop &amp; POS Software
          </span>
          <h1 className="text-3xl md:text-4xl font-bold leading-tight">
            Manage your pharmacy inventory &amp; POS billing effortlessly
          </h1>
          <p className="text-white/85 mt-2 text-sm md:text-base">
            Track medicine stock, generate fast customer invoices, and monitor daily sales from a
            clean, light-mode dashboard.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <Link
            href="/pos"
            className="btn bg-white text-[#2F1C6A] hover:bg-[#F4F5FF] border-none rounded-xl font-semibold px-6"
          >
            Open POS Billing
          </Link>
          <Link
            href="/dashboard"
            className="btn bg-white/15 hover:bg-white/25 text-white border border-white/30 rounded-xl font-semibold px-6"
          >
            Dashboard
          </Link>
        </div>
      </section>

      {/* Feature Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="w-11 h-11 rounded-xl bg-[#F4F5FF] text-[#673DE6] flex items-center justify-center mb-4">
            <FaShieldAlt size={20} />
          </div>
          <h2 className="text-lg font-bold text-[#2F1C6A]">1. Secure Shop Account</h2>
          <p className="text-sm text-[#6B7280] mt-1.5">
            Register or sign in to access your personal pharmacy dashboard and protected POS
            counter.
          </p>
        </div>

        <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="w-11 h-11 rounded-xl bg-[#F4F5FF] text-[#673DE6] flex items-center justify-center mb-4">
            <FaChartLine size={20} />
          </div>
          <h2 className="text-lg font-bold text-[#2F1C6A]">2. Smart Stock Control</h2>
          <p className="text-sm text-[#6B7280] mt-1.5">
            Add medicines with generic name, category, unit price, and expiry date with low-stock
            alerts.
          </p>
        </div>

        <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="w-11 h-11 rounded-xl bg-[#F4F5FF] text-[#673DE6] flex items-center justify-center mb-4">
            <FaCashRegister size={20} />
          </div>
          <h2 className="text-lg font-bold text-[#2F1C6A]">3. Instant POS Invoices</h2>
          <p className="text-sm text-[#6B7280] mt-1.5">
            Search medicines, adjust quantities, apply discounts, auto-deduct stock, and print
            receipts.
          </p>
        </div>
      </section>
    </div>
  );
}
