import { Suspense } from 'react';
import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { FaCapsules, FaCashRegister, FaHeadset, FaTachometerAlt } from 'react-icons/fa';
import { authOptions } from '@/lib/authOptions';
import AvatarCircle from '@/components/ui/AvatarCircle';
import { DashboardSkeleton } from '@/components/ui/Skeleton';
import LoginForm from '@/layout/LoginForm';

async function HomeContent() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    return <LoginForm />;
  }

  return (
    <div
      style={{
        backgroundImage:
          "linear-gradient(135deg, rgba(19, 17, 41, 0.45) 0%, rgba(103, 61, 230, 0.25) 100%), url('/images/home-bg.jpg')",
      }}
      className="min-h-[calc(100vh-64px)] bg-cover bg-center flex items-center justify-center px-4 py-10"
    >
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-white/60 overflow-hidden">
        <div className="hostinger-gradient px-6 pt-7 pb-10 text-center text-white">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-white/80">
            {session.user.shopName || 'Oyon Pharmacy'}
          </p>
          <h1 className="text-2xl font-bold mt-1">Welcome Back, {session.user.name}</h1>
        </div>

        <div className="flex justify-center -mt-7">
          <div className="p-1 rounded-full bg-white shadow-lg">
            <AvatarCircle name={session.user.name} image={session.user.image} size="lg" />
          </div>
        </div>

        <div className="px-7 pt-4 pb-7 text-center">
          <span className="inline-block text-[11px] font-bold uppercase px-3 py-1 rounded-full bg-[#F4F5FF] text-[#673DE6] mb-4">
            Role: {session.user.role || 'user'}
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link
              href="/pos"
              className="btn bg-gradient-to-r from-[#5025D1] to-[#673DE6] hover:from-[#2F1C6A] hover:to-[#5025D1] text-white border-none rounded-xl h-12 font-semibold shadow-sm"
            >
              <FaCashRegister size={15} />
              Open POS Billing
            </Link>
            <Link
              href="/dashboard"
              className="btn bg-[#F4F5FF] hover:bg-[#E5E7FB] text-[#2F1C6A] border border-[#E5E7FB] rounded-xl h-12 font-semibold"
            >
              <FaTachometerAlt size={15} className="text-[#673DE6]" />
              Open Dashboard
            </Link>
          </div>

          <Link
            href="/product"
            className="btn btn-ghost btn-sm text-[#673DE6] mt-4 inline-flex items-center gap-1.5"
          >
            <FaCapsules size={14} />
            Browse All Medicines
          </Link>

          <div className="mt-5 pt-4 border-t border-[#E5E7FB] flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#6B7280]">
            <span>Powered by Oyon Pharmacy</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4F5FF] text-[#2F1C6A] font-medium">
              <FaHeadset size={11} className="text-[#673DE6]" />
              POS Active
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}
