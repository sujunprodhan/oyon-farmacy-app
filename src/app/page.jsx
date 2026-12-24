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
          "linear-gradient(135deg, rgba(14, 12, 29, 0.78) 0%, rgba(47, 28, 106, 0.65) 100%), url('/images/home-bg.jpg')",
      }}
      className="min-h-[calc(100vh-64px)] bg-cover bg-center flex items-center justify-center px-4 py-10"
    >
      <div className="w-full max-w-lg bg-[#17142B]/90 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/15 overflow-hidden animate-card animate-glow">
        <div className="hostinger-gradient px-6 pt-7 pb-11 text-center text-white">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-white/80">
            {session.user.shopName || 'Oyon Pharmacy'}
          </p>
          <h1 className="text-2xl font-bold mt-1">Welcome Back, {session.user.name}</h1>
        </div>

        <div className="flex justify-center -mt-8">
          <div className="p-1 rounded-full bg-[#17142B] shadow-xl ring-2 ring-[#8C85FF]/40">
            <AvatarCircle
              name={session.user.name}
              image={session.user.image}
              size="xl"
              className="border-none"
            />
          </div>
        </div>

        <div className="px-7 pt-4 pb-7 text-center text-white">
          <span className="inline-block text-[11px] font-bold uppercase px-3 py-1 rounded-full bg-[#673DE6]/25 border border-[#8C85FF]/30 text-[#C4B5FD] mb-4">
            Role: {session.user.role || 'user'}
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link
              href="/pos"
              style={{ animationDelay: '100ms' }}
              className="animate-card btn bg-gradient-to-r from-[#5025D1] to-[#673DE6] hover:from-[#673DE6] hover:to-[#8C85FF] text-white border-none rounded-xl h-12 font-semibold shadow-lg hover:-translate-y-0.5 transition-all"
            >
              <FaCashRegister size={15} />
              Open POS Billing
            </Link>
            <Link
              href="/dashboard"
              style={{ animationDelay: '180ms' }}
              className="animate-card btn bg-white/10 hover:bg-white/20 text-white border border-white/15 rounded-xl h-12 font-semibold hover:-translate-y-0.5 transition-all"
            >
              <FaTachometerAlt size={15} className="text-[#8C85FF]" />
              Open Dashboard
            </Link>
          </div>

          <Link
            href="/product"
            style={{ animationDelay: '260ms' }}
            className="animate-card btn btn-ghost btn-sm text-[#C4B5FD] hover:bg-white/10 mt-4 inline-flex items-center gap-1.5"
          >
            <FaCapsules size={14} />
            Browse All Medicines
          </Link>

          <div className="mt-5 pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-white/60">
            <span>Powered by Oyon Pharmacy</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 font-medium">
              <FaHeadset size={11} />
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
